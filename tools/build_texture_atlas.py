#!/usr/bin/env python3
"""
Master 16x16 Minecraft 1.21.5-1.21.6+ (Jappa / Vibrant Visuals) PBR Texture Atlas Generator.

Generates 5 deterministic files in assets/textures/:
  - atlas_albedo.png   (256x256 RGBA, lossless pixel art)
  - atlas_normal.png   (256x256 opaque RGB tangent-space normal map, A=255 always)
  - atlas_height.png   (256x256 opaque grayscale L/RGB heightmap 0..255 for bevel & micro-shadowing)
  - atlas_pbr.png      (256x256 RGBA: R=roughness, G=emissive, B=special [>180 SSS, 80..175 metal/gem], A=micro-AO)
  - atlas_manifest.json

Also writes 8x zoomed labeled preview sheets if --preview-dir <dir> is passed.
Zero third-party dependencies beyond Pillow.
"""
import argparse
import json
import math
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "textures"
TILE = 16
GRID = 32
PX = TILE * GRID  # 512 (1024 tile slots)


# ---------------------------------------------------------------------------
# Color & Noise Helpers
# ---------------------------------------------------------------------------

def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


def c255(v):
    return int(max(0, min(255, round(v))))


def hex_rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def lerp_rgb(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def shift_rgb(c, d):
    return (clamp(c[0] + d, 0, 255), clamp(c[1] + d, 0, 255), clamp(c[2] + d, 0, 255))


class RNG:
    def __init__(self, seed):
        self.s = seed & 0xFFFFFFFF

    def next(self):
        self.s = (self.s * 1664525 + 1013904223) & 0xFFFFFFFF
        return self.s / 4294967296.0

    def randint(self, a, b):
        return a + int(self.next() * (b - a + 1))

    def choice(self, seq):
        return seq[int(self.next() * len(seq)) % len(seq)]


def hash2(x, y, seed, p=16):
    wx = int(math.floor(x)) % p
    wy = int(math.floor(y)) % p
    h = (wx * 374761393 + wy * 668265263 + int(seed) * 1442695041) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 4294967296.0


def vnoise(x, y, seed, freq=4):
    p = max(1, int(round(freq)))
    fx = (x / 16.0) * p
    fy = (y / 16.0) * p
    ix = math.floor(fx)
    iy = math.floor(fy)
    tx = fx - ix
    ty = fy - iy
    sx = tx * tx * (3 - 2 * tx)
    sy = ty * ty * (3 - 2 * ty)
    v00 = hash2(ix, iy, seed, p)
    v10 = hash2(ix + 1, iy, seed, p)
    v01 = hash2(ix, iy + 1, seed, p)
    v11 = hash2(ix + 1, iy + 1, seed, p)
    return (v00 + (v10 - v00) * sx) * (1 - sy) + (v01 + (v11 - v01) * sx) * sy


def fbm(x, y, seed, base=4):
    return vnoise(x, y, seed, base) * 0.56 + vnoise(x, y, seed + 31, base * 2) * 0.30 + hash2(x, y, seed + 73, 16) * 0.14


# ---------------------------------------------------------------------------
# 16x16 Tile Buffer
# ---------------------------------------------------------------------------

class Tile:
    def __init__(self, default_h=0.5, default_rough=218, default_spec=0):
        # Store as flat lists of length 256 for speed and simplicity
        self.r = [0] * 256
        self.g = [0] * 256
        self.b = [0] * 256
        self.a = [0] * 256
        self.h = [default_h] * 256
        self.rough = [default_rough] * 256
        self.em = [0] * 256
        self.spec = [default_spec] * 256
        self.ao = [255] * 256

    def px(self, x, y, rgb, a=255, h=None, rough=None, em=None, spec=None, ao=None):
        if x < 0 or x >= 16 or y < 0 or y >= 16:
            return
        i = y * 16 + x
        self.r[i] = c255(rgb[0])
        self.g[i] = c255(rgb[1])
        self.b[i] = c255(rgb[2])
        self.a[i] = c255(a)
        if h is not None:
            self.h[i] = clamp(h, 0.0, 1.0)
        if rough is not None:
            self.rough[i] = c255(rough)
        if em is not None:
            self.em[i] = c255(em)
        if spec is not None:
            self.spec[i] = c255(spec)
        if ao is not None:
            self.ao[i] = c255(ao)

    def get_a(self, x, y):
        if x < 0 or x >= 16 or y < 0 or y >= 16:
            return 0
        return self.a[y * 16 + x]

    def get_rgb(self, x, y):
        i = (y % 16) * 16 + (x % 16)
        return (self.r[i], self.g[i], self.b[i])

    def blend(self, x, y, rgb, factor, h=None, ao_mult=None, rough=None, em=None):
        if x < 0 or x >= 16 or y < 0 or y >= 16:
            return
        i = y * 16 + x
        self.r[i] = c255(self.r[i] * (1 - factor) + rgb[0] * factor)
        self.g[i] = c255(self.g[i] * (1 - factor) + rgb[1] * factor)
        self.b[i] = c255(self.b[i] * (1 - factor) + rgb[2] * factor)
        if h is not None:
            self.h[i] = clamp(h, 0.0, 1.0)
        if ao_mult is not None:
            self.ao[i] = c255(self.ao[i] * ao_mult)
        if rough is not None:
            self.rough[i] = c255(rough)
        if em is not None:
            self.em[i] = c255(em)

    def rect(self, x, y, w, h_sz, rgb, a=255, elev=None, rough=None, em=None, spec=None, ao=None):
        for dy in range(h_sz):
            for dx in range(w):
                self.px(x + dx, y + dy, rgb, a, elev, rough, em, spec, ao)

    def fill(self, rgb, a=255, h=0.5, rough=218, em=0, spec=0, ao=255):
        self.rect(0, 0, 16, 16, rgb, a, h, rough, em, spec, ao)

    def draw_map(self, rows, palette, rough=218, spec=0, ao_map=None, h_map=None, em_map=None):
        for y, row in enumerate(rows[:16]):
            for x, ch in enumerate(row[:16]):
                if ch in (" ", "."):
                    continue
                val = palette.get(ch)
                if val is None:
                    continue
                if len(val) == 4:
                    rgb, a = (val[0], val[1], val[2]), val[3]
                else:
                    rgb, a = val, 255
                h = h_map.get(ch, 0.55) if h_map else 0.55
                ao = ao_map.get(ch, 255) if ao_map else 255
                em = em_map.get(ch, 0) if em_map else 0
                self.px(x, y, rgb, a, h, rough, em, spec, ao)


# ---------------------------------------------------------------------------
# Reusable Authentic 1.21.5+ Jappa Surface Builders
# ---------------------------------------------------------------------------

STONE_PAL = [
    hex_rgb("#686868"),
    hex_rgb("#747474"),
    hex_rgb("#7d7d7d"),
    hex_rgb("#868686"),
    hex_rgb("#8f8f8f"),
]

DEEPSLATE_PAL = [
    hex_rgb("#35353a"),
    hex_rgb("#434349"),
    hex_rgb("#515158"),
    hex_rgb("#5e5e66"),
    hex_rgb("#6b6b73"),
]

DIRT_PAL = [
    hex_rgb("#593d29"),
    hex_rgb("#6a4a31"),
    hex_rgb("#7c573b"),
    hex_rgb("#8d6445"),
    hex_rgb("#a07350"),
]


def paint_stone(t, seed=12, pal=None, rough=220, height_base=0.44, height_span=0.16, horizontal=True):
    """Authentic seamless 1.21.5 Jappa stone: subtle neutral gray clusters, zero horizontal slate bars."""
    p = pal or [hex_rgb("#707073"), hex_rgb("#78787b"), hex_rgb("#808083"), hex_rgb("#88888b"), hex_rgb("#909093")]
    for y in range(16):
        for x in range(16):
            n_macro = vnoise(x, y, seed, 3)
            n_mid = vnoise(x, y, seed + 19, 6)
            n_fine = hash2(x, y, seed + 53, 16)
            n = clamp(n_macro * 0.48 + n_mid * 0.34 + n_fine * 0.18, 0.0, 1.0)
            idx = min(len(p) - 1, int(n * len(p)))
            c = p[idx]
            h = height_base + n * height_span
            ao = 228 + int(n * 27)
            t.px(x, y, c, 255, h, rough - (idx * 2), 0, 0, ao)


def paint_deepslate_side(t, seed=401):
    """Authentic Jappa organically layered, jagged deepslate plates (zero uniform stripes)."""
    p = DEEPSLATE_PAL
    for y in range(16):
        for x in range(16):
            n_mac = vnoise(x * 0.55, y * 1.45, seed, 4)
            n_mid = vnoise(x * 0.85, y * 1.2, seed + 17, 6)
            n_fin = hash2(x, y, seed + 41, 16)
            n = clamp(n_mac * 0.52 + n_mid * 0.30 + n_fin * 0.18, 0.0, 1.0)
            idx = min(4, int(n * 4.8))
            h = 0.28 + idx * 0.13
            t.px(x, y, p[idx], 255, h, 214, 0, 0, 198 + idx * 14)
    # Irregular chipped horizontal ridges (asymmetric lengths & staggered Y)
    chips = [
        (0, 1, 5), (8, 2, 6), (2, 5, 7), (12, 6, 4),
        (0, 8, 4), (6, 9, 6), (11, 11, 5), (1, 13, 6), (9, 14, 5),
    ]
    for cx, cy, cw in chips:
        for dx in range(cw):
            px = (cx + dx) % 16
            t.blend(px, cy, shift_rgb(p[4], 12), 0.55, h=0.80)
            t.blend(px, (cy + 1) % 16, p[0], 0.62, h=0.20, ao_mult=0.82)


def paint_deepslate_top(t, seed=402):
    """Authentic swirling concentric deepslate top face."""
    p = DEEPSLATE_PAL
    for y in range(16):
        for x in range(16):
            dx = x - 7.5
            dy = y - 7.5
            ring = math.sin(math.hypot(dx, dy) * 1.45 + vnoise(x, y, seed, 4) * 1.6)
            n = clamp(ring * 0.35 + 0.5 + (hash2(x, y, seed + 9, 16) - 0.5) * 0.28, 0.0, 1.0)
            idx = min(4, int(n * 5))
            h = 0.30 + idx * 0.11
            t.px(x, y, p[idx], 255, h, 214, 0, 0, 200 + idx * 14)


def paint_dirt(t, seed=14):
    """Authentic 1.21.5 Jappa dirt: warm rich earth clods + subtle earthy pebbles."""
    p = [hex_rgb("#5e412c"), hex_rgb("#6e4d34"), hex_rgb("#7e593d"), hex_rgb("#8e6647"), hex_rgb("#9f7350")]
    for y in range(16):
        for x in range(16):
            n = fbm(x, y, seed, 5)
            idx = min(4, int(n * 5))
            h = 0.34 + idx * 0.09
            ao = 216 if idx == 0 else (236 if idx == 1 else 255)
            t.px(x, y, p[idx], 255, h, 238, 0, 0, ao)
    pebbles = [
        (2, 2, "#8c7f74", "#583d2a"),
        (11, 1, "#968a7e", "#563b28"),
        (6, 6, "#85786e", "#543926"),
        (13, 8, "#a29280", "#583d2a"),
        (3, 11, "#8f8276", "#533825"),
        (9, 13, "#887c72", "#563b28"),
        (14, 14, "#9e8d78", "#583d2a"),
        (0, 7, "#8d8074", "#543926"),
    ]
    for px, py, col, sh in pebbles:
        t.px(px, py, hex_rgb(col), 255, 0.76, 222, 0, 0, 255)
        t.px(px, (py + 1) % 16, hex_rgb(sh), 255, 0.28, 242, 0, 0, 198)
        if (px + py) % 2 == 0:
            t.px((px + 1) % 16, py, shift_rgb(hex_rgb(col), -14), 255, 0.66, 226, 0, 0, 248)
    for hx, hy in [(4, 3), (8, 4), (1, 13), (12, 5), (7, 10), (14, 3)]:
        t.px(hx, hy, hex_rgb("#ab7e58"), 255, 0.70, 230, 0, 0, 255)


def paint_cobblestone(t, seed=13, mossy=False):
    """Soft, natural Jappa 1.21.5 cobblestone (medium contrast, rounded gray stones)."""
    stones = [
        (2, 2, 0), (7, 1, 1), (13, 2, -1),
        (1, 6, 1), (6, 6, -1), (11, 6, 0), (15, 7, 1),
        (3, 11, -1), (8, 11, 1), (13, 12, 0),
        (1, 15, 0), (6, 14, 1), (11, 15, -1),
    ]
    base_gray = [hex_rgb("#666668"), hex_rgb("#747477"), hex_rgb("#818184"), hex_rgb("#8e8e91"), hex_rgb("#9a9a9d")]
    for y in range(16):
        for x in range(16):
            d1, d2, best = 999.0, 999.0, stones[0]
            for st in stones:
                dx = abs(x - st[0])
                if dx > 8: dx = 16 - dx
                dy = abs(y - st[1])
                if dy > 8: dy = 16 - dy
                d = math.hypot(dx * 0.92, dy * 1.15)
                if d < d1:
                    d2 = d1; d1 = d; best = st
                elif d < d2:
                    d2 = d
            edge = d2 - d1
            micro = (hash2(x, y, seed, 16) - 0.5) * 10
            if edge < 0.44:
                if mossy and fbm(x, y, seed + 77, 4) > 0.44:
                    t.px(x, y, (60 + micro * 0.3, 92 + micro * 0.3, 46), 255, 0.28, 232, 0, 195, 206)
                else:
                    t.px(x, y, (88 + micro * 0.4, 88 + micro * 0.4, 90 + micro * 0.4), 255, 0.24, 240, 0, 0, 186)
            else:
                dx = x - best[0]
                if dx > 8: dx -= 16
                if dx < -8: dx += 16
                dy = y - best[1]
                if dy > 8: dy -= 16
                if dy < -8: dy += 16
                bevel = 16 if (dx <= 0 and dy <= -1) else (-14 if dy >= 1 else 4)
                lum_idx = clamp(2 + best[2] + (1 if bevel > 10 else (-1 if bevel < -8 else 0)), 0, 4)
                c = shift_rgb(base_gray[int(lum_idx)], micro * 0.65)
                h = clamp(0.42 + min(edge, 2.2) * 0.22 - dy * 0.04, 0.28, 0.95)
                ao = 212 if edge < 0.85 else 255
                if mossy and fbm(x, y, seed + 77, 4) > 0.57:
                    c = lerp_rgb(c, hex_rgb("#5a8c3c") if bevel >= 0 else hex_rgb("#42692b"), 0.82)
                    t.px(x, y, c, 255, h + 0.04, 224, 0, 200, ao)
                else:
                    t.px(x, y, c, 255, h, 214, 0, 0, ao)


def paint_planks(t, pal_hex, seed=25):
    """Authentic Jappa 4-board horizontal planks with crisp beveled tops and dark grooves."""
    dark, mid_lo, mid, hi, groove = [hex_rgb(c) for c in pal_hex]
    seams = [12, 5, 10, 2]
    board_tone = [0, 1, -1, 0]
    for y in range(16):
        board = y // 4
        ry = y % 4
        sx = seams[board]
        bt = board_tone[board]
        for x in range(16):
            grain = (vnoise(x * 0.45, y * 1.8 + board * 5, seed, 5) - 0.5) * 16
            fine = (hash2(x, y, seed + 19, 16) - 0.5) * 6
            if ry == 3:
                # Recessed horizontal board seam
                t.px(x, y, shift_rgb(groove, fine * 0.5), 255, 0.16, 238, 0, 0, 168)
            elif x == sx:
                # Vertical butt-joint seam
                t.px(x, y, shift_rgb(groove, fine * 0.6), 255, 0.22, 234, 0, 0, 178)
            elif ry == 0:
                # Sunlit top bevel lip
                c = shift_rgb(hi, grain * 0.5 + fine + bt * 5)
                t.px(x, y, c, 255, 0.84, 196, 0, 0, 255)
            elif ry == 1:
                c = shift_rgb(mid, grain + fine + bt * 6)
                near_j = -10 if x == (sx + 1) % 16 else (8 if x == (sx - 1) % 16 else 0)
                t.px(x, y, shift_rgb(c, near_j), 255, 0.72 + grain * 0.004, 206, 0, 0, 252)
            else:  # ry == 2
                c = shift_rgb(mid_lo if bt <= 0 else dark, grain * 0.7 + fine + bt * 4)
                t.px(x, y, c, 255, 0.58 + grain * 0.004, 214, 0, 0, 232)


def paint_log_side(t, pal_hex, seed=23, plates=4):
    """Authentic fissured vertical tree bark."""
    groove, lo, mid, hi = [hex_rgb(c) for c in pal_hex]
    for y in range(16):
        for x in range(16):
            warp = math.sin(y * 0.42 + hash2(x // 2, 0, seed, 8) * 3.0) * 0.45
            ridge_n = vnoise(x * 1.6 + warp, y * 0.45, seed, 6)
            wave = math.sin(((x + (ridge_n - 0.5) * 1.2) / 16.0) * math.pi * 2 * plates)
            bark = wave * 0.5 + 0.5
            fine = (hash2(x, y, seed + 29, 16) - 0.5) * 10
            if bark < 0.22:
                t.px(x, y, shift_rgb(groove, fine * 0.4), 255, 0.18, 244, 0, 0, 168)
            elif bark < 0.46:
                t.px(x, y, shift_rgb(lo, fine * 0.6), 255, 0.44, 232, 0, 0, 214)
            elif bark > 0.78 and ridge_n > 0.42:
                t.px(x, y, shift_rgb(hi, fine * 0.5), 255, 0.90, 208, 0, 0, 255)
            else:
                t.px(x, y, shift_rgb(mid, fine * 0.7), 255, 0.68, 222, 0, 0, 242)


def paint_log_top(t, bark_c, cambium_c, heart_c, ring_c, seed=24):
    for y in range(16):
        for x in range(16):
            dx = abs(x - 7.5)
            dy = abs(y - 7.5)
            cheb = max(dx, dy)
            rad = math.hypot(dx, dy)
            n = (hash2(x, y, seed, 16) - 0.5) * 12
            if cheb >= 6.4:
                d = -10 if (x + y) % 3 == 0 else 8
                t.px(x, y, shift_rgb(bark_c, d + n * 0.5), 255, 0.88, 234, 0, 0, 232)
            elif cheb >= 5.3:
                t.px(x, y, shift_rgb(cambium_c, n * 0.5), 255, 0.34, 222, 0, 0, 192)
            else:
                is_ring = (rad > 1.4 and rad < 2.2) or (rad > 3.5 and rad < 4.3)
                c = ring_c if is_ring else heart_c
                boost = 10 if rad < 1.3 else 0
                t.px(x, y, shift_rgb(c, boost + n * 0.4), 255, 0.46 if is_ring else 0.68, 206, 0, 0, 218 if is_ring else 255)


def paint_leaves(t, seed=26, style="oak", colored_pal=None):
    """
    True layered Jappa leaf clusters with crisp alpha cutouts (12-18% holes).
    Neutral grayscale when colored_pal is None (for biomeTint='foliage' blocks!).
    """
    rng = RNG(seed)
    # 16x16 authentic hole templates (seamless clustered silhouettes)
    hole_mask = set()
    hole_thresh = 0.17 if style in ("birch", "acacia") else (0.12 if style == "spruce" else 0.14)
    for y in range(16):
        for x in range(16):
            n = vnoise(x, y, seed + 17, 6)
            if n < hole_thresh and hash2(x, y, seed + 93, 16) > 0.25:
                hole_mask.add((x, y))
    # Guarantee airy organic look without empty gaps
    for y in range(16):
        for x in range(16):
            if (x, y) in hole_mask:
                t.px(x, y, (0, 0, 0), 0, 0.08, 200, 0, 240, 255)
            else:
                n = vnoise(x, y, seed + 3, 5)
                if colored_pal:
                    idx = min(len(colored_pal) - 1, int(n * len(colored_pal) * 0.65))
                    t.px(x, y, colored_pal[idx], 255, 0.30 + n * 0.18, 206, 0, 236, 178 + int(n * 32))
                else:
                    lum = 128 + int(n * 42)
                    t.px(x, y, (lum, lum, lum), 255, 0.30 + n * 0.18, 206, 0, 236, 178 + int(n * 32))

    # Crisp layered overlapping leaf clusters (3x3 rounded stamps)
    stamps = {
        "oak": [(0, 0), (1, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (0, 2), (1, 2)],
        "birch": [(0, 0), (1, 0), (2, 0), (0, 1), (1, 1), (2, 1), (1, 2)],
        "spruce": [(1, 0), (0, 1), (1, 1), (2, 1), (-1, 2), (0, 2), (1, 2), (2, 2)],
        "jungle": [(0, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (0, 2), (1, 2), (2, 2)],
        "acacia": [(0, 0), (1, 0), (2, 0), (3, 0), (1, 1), (2, 1), (0, 1)],
        "cherry": [(0, 0), (1, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (0, 2), (1, 2)],
        "pale_oak": [(0, 0), (1, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (0, 2), (1, 2)],
    }[style]

    centers = [
        (1, 1), (6, 0), (11, 2), (3, 5), (9, 4), (14, 6),
        (0, 9), (5, 9), (11, 10), (3, 13), (8, 13), (13, 14),
    ]
    for cx, cy in centers:
        base_tone = rng.randint(184, 218)
        for dx, dy in stamps:
            px = (cx + dx) % 16
            py = (cy + dy) % 16
            if t.get_a(px, py) == 0:
                continue
            is_hi = dy == 0 and dx <= 1
            is_lo = dy >= 2
            if colored_pal:
                if is_hi:
                    c = colored_pal[-1]
                elif is_lo:
                    c = colored_pal[0]
                else:
                    c = colored_pal[len(colored_pal) // 2 + rng.randint(-1, 1) % 2]
                t.px(px, py, c, 255, 0.92 if is_hi else (0.34 if is_lo else 0.66), 192, 0, 240, 255 if is_hi else (182 if is_lo else 232))
            else:
                lum = clamp(base_tone + (32 if is_hi else (-42 if is_lo else 4)) + rng.randint(-8, 8), 122, 248)
                t.px(px, py, (lum, lum, lum), 255, 0.92 if is_hi else (0.34 if is_lo else 0.66), 192, 0, 240, 255 if is_hi else (182 if is_lo else 232))


# Distinct Minecraft 1.17+ Jappa Ore Silhouettes (16x16 coordinate lists per ore)
ORE_SPECS = {
    "coal": {
        "hi": "#484a50", "mid": "#2b2b2f", "lo": "#161619", "rough": 222, "em": 0, "spec": 0,
        "veins": [
            [(2, 2), (3, 2), (4, 2), (3, 3), (4, 3), (5, 3)],
            [(10, 2), (11, 2), (12, 2), (10, 3), (11, 3)],
            [(1, 8), (2, 8), (3, 8), (2, 9), (3, 9), (4, 9)],
            [(7, 6), (8, 6), (8, 7)],
            [(7, 11), (8, 11), (9, 11), (8, 12), (9, 12), (10, 12)],
            [(12, 8), (13, 8), (13, 9)],
        ],
    },
    "iron": {
        "hi": "#f0d3b6", "mid": "#d8af8c", "lo": "#9c6d4e", "rough": 134, "em": 0, "spec": 138,
        "veins": [
            [(2, 2), (3, 2), (4, 2), (4, 3), (5, 3)],
            [(10, 2), (11, 2), (12, 3), (11, 3)],
            [(7, 6), (8, 6), (9, 6), (8, 7)],
            [(2, 8), (3, 8), (2, 9), (3, 9), (4, 9)],
            [(11, 9), (12, 9), (13, 9), (12, 10)],
            [(4, 12), (5, 12), (6, 13), (5, 13)],
            [(9, 12), (10, 12), (10, 13)],
        ],
    },
    "gold": {
        "hi": "#fff39c", "mid": "#f5c733", "lo": "#b87c14", "rough": 76, "em": 18, "spec": 175,
        "veins": [
            [(3, 2), (4, 2), (4, 3), (5, 3)],
            [(10, 2), (11, 2), (12, 2), (11, 3), (12, 3)],
            [(6, 6), (7, 6), (7, 7), (8, 7)],
            [(2, 9), (3, 9), (3, 10), (4, 10)],
            [(11, 8), (12, 8), (12, 9), (13, 9)],
            [(7, 11), (8, 11), (8, 12), (9, 12), (8, 13)],
        ],
    },
    "diamond": {
        "hi": "#d4ffff", "mid": "#4be6df", "lo": "#1e97a3", "rough": 34, "em": 42, "spec": 176,
        "veins": [
            [(2, 2), (3, 2), (2, 3), (3, 3), (4, 3)],
            [(10, 3), (11, 3), (11, 4), (12, 4)],
            [(6, 7), (7, 7), (6, 8), (7, 8)],
            [(11, 9), (12, 9), (11, 10), (12, 10), (13, 10)],
            [(3, 11), (4, 11), (3, 12), (4, 12), (5, 12)],
        ],
    },
    "redstone": {
        "hi": "#ff9e8a", "mid": "#df2020", "lo": "#8a0c0c", "rough": 106, "em": 148, "spec": 100,
        "veins": [
            [(2, 2), (3, 2), (3, 3)],
            [(9, 1), (10, 2), (11, 2), (10, 3)],
            [(5, 6), (6, 6), (6, 7), (7, 7)],
            [(12, 7), (13, 7), (12, 8), (13, 8)],
            [(2, 10), (3, 10), (3, 11), (4, 11)],
            [(8, 12), (9, 12), (10, 12), (9, 13)],
            [(13, 12), (14, 13)],
        ],
    },
    "emerald": {
        "hi": "#c0ffd2", "mid": "#1ec856", "lo": "#0d7432", "rough": 36, "em": 40, "spec": 172,
        "veins": [
            [(3, 1), (3, 2), (4, 2), (3, 3), (4, 3), (3, 4)],
            [(11, 2), (11, 3), (12, 3), (11, 4), (12, 4)],
            [(7, 6), (7, 7), (8, 7), (7, 8), (8, 8), (7, 9)],
            [(2, 9), (3, 9), (2, 10), (3, 10)],
            [(11, 10), (12, 10), (11, 11), (12, 11), (12, 12)],
        ],
    },
    "lapis": {
        "hi": "#7ca8ff", "mid": "#2652cc", "lo": "#112878", "rough": 92, "em": 20, "spec": 128,
        "veins": [
            [(2, 2), (3, 2), (4, 2), (3, 3)],
            [(9, 2), (10, 2), (10, 3), (11, 3), (11, 4)],
            [(5, 6), (6, 6), (7, 6), (6, 7), (7, 7)],
            [(1, 10), (2, 10), (3, 10), (2, 11), (3, 11)],
            [(10, 9), (11, 9), (12, 10), (11, 10), (10, 11)],
            [(6, 12), (7, 12), (8, 12), (7, 13)],
        ],
    },
    "quartz": {
        "hi": "#ffffff", "mid": "#ebe3d5", "lo": "#b8aa99", "rough": 96, "em": 12, "spec": 120,
        "veins": [
            [(2, 2), (3, 2), (4, 2), (3, 3)],
            [(9, 3), (10, 2), (11, 3), (10, 4)],
            [(6, 6), (7, 6), (6, 7), (7, 7), (8, 7)],
            [(2, 10), (3, 9), (4, 10), (3, 11)],
            [(10, 10), (11, 10), (12, 11), (11, 12)],
        ],
    },
}


def paint_ore(t, ore_key, seed, deepslate=False, nether=False):
    if nether:
        paint_netherrack(t, seed)
    elif deepslate:
        paint_deepslate_side(t, seed)
    else:
        paint_stone(t, seed)

    sp = ORE_SPECS[ore_key]
    hi, mid, lo = hex_rgb(sp["hi"]), hex_rgb(sp["mid"]), hex_rgb(sp["lo"])
    shadow_col = (18, 16, 20) if deepslate else ((52, 18, 18) if nether else (64, 64, 68))
    for vein in sp["veins"]:
        # Recessed rim shadow underneath each vein for true 3D inset feel
        for vx, vy in vein:
            if (vx, (vy + 1) % 16) not in vein:
                t.blend(vx, (vy + 1) % 16, shadow_col, 0.45, h=0.26, ao_mult=0.80)
        # Raised crystalline / metallic vein pixels
        for i, (vx, vy) in enumerate(vein):
            is_hi = i == 0 or (len(vein) >= 5 and i == 1 and vy == vein[0][1])
            is_lo = i == len(vein) - 1
            c = hi if is_hi else (lo if is_lo else mid)
            h = 0.94 if is_hi else (0.72 if is_lo else 0.85)
            em = min(255, sp["em"] + (24 if is_hi else 0)) if sp["em"] > 0 else 0
            r = max(20, sp["rough"] - (24 if is_hi else 0))
            t.px(vx, vy, c, 255, h, r, em, sp["spec"], 224 if is_lo else 255)


def paint_netherrack(t, seed=90):
    pal = [hex_rgb("#481d1d"), hex_rgb("#5d2424"), hex_rgb("#6e2c2b"), hex_rgb("#7c3432"), hex_rgb("#8e3e3b")]
    for y in range(16):
        for x in range(16):
            n = fbm(x * 1.1, y * 1.1, seed, 5)
            idx = min(4, int(n * 5))
            c = pal[idx]
            h = 0.24 + idx * 0.14
            t.px(x, y, c, 255, h, 236, 0, 0, 185 + idx * 17)


def paint_metal_gem_block(t, pal_hex, seed=50, is_gem=False, is_netherite=False):
    rim, lo, mid, hi = [hex_rgb(c) for c in pal_hex]
    for y in range(16):
        for x in range(16):
            edge = min(x, y, 15 - x, 15 - y)
            n = (hash2(x, y, seed, 16) - 0.5) * 10
            tl = (x == edge or y == edge)
            if edge == 0:
                c = shift_rgb(hi if tl else rim, n * 0.35)
                t.px(x, y, c, 255, 0.96 if tl else 0.26, 26 if is_gem else 66, 24 if is_gem else 0, 174 if is_gem else 184, 255 if tl else 186)
            elif edge == 1:
                c = shift_rgb(mid if tl else lo, n * 0.4)
                t.px(x, y, c, 255, 0.80 if tl else 0.48, 34 if is_gem else 74, 16 if is_gem else 0, 170 if is_gem else 180, 242)
            else:
                sheen = ((x >= 3 and x <= 5 and y >= 3 and y <= 5) or (x == 2 and y == 6) or (x == 12 and y == 12)) if is_gem else (x + y >= 6 and x + y <= 9)
                if is_netherite:
                    c = shift_rgb(mid if (x + y) % 5 != 0 else lo, n * 0.7)
                    if (x == 3 and y == 3) or (x == 12 and y == 3) or (x == 3 and y == 12) or (x == 12 and y == 12):
                        c = rim
                else:
                    c = shift_rgb(hi if sheen else (mid if x + y < 16 else lo), n * 0.6)
                t.px(x, y, c, 255, 0.92 if sheen else 0.70, 18 if (is_gem and sheen) else (44 if sheen else 76), 28 if (is_gem and sheen) else 0, 174 if is_gem else 185, 255)


def paint_brick_grid(t, mortar_hex, pal_hex, seed=60, brick_h=4, brick_w=8, stagger=4):
    mortar = hex_rgb(mortar_hex)
    bricks = [hex_rgb(c) for c in pal_hex]
    for y in range(16):
        row = y // brick_h
        ry = y % brick_h
        off = stagger if row % 2 == 1 else 0
        for x in range(16):
            rx = (x + off) % brick_w
            bx = ((x + off) // brick_w) % 4
            if ry == brick_h - 1 or rx == 0:
                m = (hash2(x, y, seed, 16) - 0.5) * 10
                t.px(x, y, shift_rgb(mortar, m), 255, 0.14, 246, 0, 0, 158)
            else:
                bcol = bricks[(row * 3 + bx) % len(bricks)]
                n = (hash2(x, y, seed + 17, 16) - 0.5) * 12
                if ry == 0:
                    c = shift_rgb(bcol, 16 + n * 0.5)
                    h, ao = 0.88, 255
                elif rx == 1:
                    c = shift_rgb(bcol, 10 + n * 0.5)
                    h, ao = 0.80, 252
                elif ry == brick_h - 2:
                    c = shift_rgb(bcol, -12 + n * 0.5)
                    h, ao = 0.58, 224
                else:
                    c = shift_rgb(bcol, n * 0.7)
                    h, ao = 0.72, 246
                t.px(x, y, c, 255, h, 218, 0, 0, ao)


def paint_cross_flower(t, stem_hex, petal_hex, petal_hi, petal_lo, center_hex=None):
    stem = hex_rgb(stem_hex)
    stem_hi = shift_rgb(stem, 24)
    p = hex_rgb(petal_hex)
    phi = hex_rgb(petal_hi)
    plo = hex_rgb(petal_lo)
    for y in range(9, 16):
        t.px(7, y, stem if y % 2 else stem_hi, 255, 0.55, 215, 0, 225, 220 + (15 - y) * 5)
    t.px(6, 13, stem, 255, 0.62, 210, 0, 230, 235)
    t.px(5, 12, stem_hi, 255, 0.70, 205, 0, 235, 250)
    t.px(8, 12, stem, 255, 0.62, 210, 0, 230, 235)
    t.px(9, 11, stem_hi, 255, 0.70, 205, 0, 235, 250)
    # Blossoms
    t.rect(5, 5, 5, 4, p, 255, 0.72, 200, 0, 225, 245)
    t.px(6, 4, phi, 255, 0.85, 192, 0, 230, 255)
    t.px(7, 4, phi, 255, 0.85, 192, 0, 230, 255)
    t.px(8, 4, p, 255, 0.76, 196, 0, 225, 250)
    t.px(5, 8, plo, 255, 0.56, 212, 0, 215, 215)
    t.px(9, 8, plo, 255, 0.56, 212, 0, 215, 215)
    t.px(6, 9, plo, 255, 0.52, 215, 0, 215, 210)
    t.px(8, 9, plo, 255, 0.52, 215, 0, 215, 210)
    if center_hex:
        t.rect(6, 6, 3, 2, hex_rgb(center_hex), 255, 0.88, 190, 0, 225, 255)
        t.px(7, 6, shift_rgb(hex_rgb(center_hex), 36), 255, 0.94, 185, 0, 225, 255)


def paint_sapling(t, bark_hex, leaf_pal, seed=70):
    rng = RNG(seed)
    bark = hex_rgb(bark_hex)
    for y in range(9, 16):
        t.px(7, y, bark, 255, 0.58, 228, 0, 0, 230)
        if y >= 13:
            t.px(8, y, shift_rgb(bark, -18), 255, 0.50, 232, 0, 0, 200)
    for y in range(2, 11):
        for x in range(3, 13):
            dist = math.hypot((x - 7.5) * 0.9, (y - 6.0) * 1.1)
            if dist < 4.3 + (rng.next() - 0.5) * 1.3:
                hi = y < 5 and x < 9
                lo = y > 8
                c = leaf_pal[-1] if hi else (leaf_pal[0] if lo else leaf_pal[len(leaf_pal) // 2])
                t.px(x, y, c, 255, 0.86 if hi else (0.40 if lo else 0.65), 198, 0, 235, 255 if hi else (190 if lo else 235))


def paint_coral_block(t, pal_hex, seed=635):
    pal = [hex_rgb(c) for c in pal_hex]
    for y in range(16):
        for x in range(16):
            n = fbm(x, y, seed, 6)
            idx = min(len(pal) - 1, int(n * len(pal)))
            pore = (hash2(x, y, seed + 41, 16) < 0.16 and n < 0.55)
            if pore:
                t.px(x, y, shift_rgb(pal[0], -32), 255, 0.18, 242, 0, 0, 152)
            else:
                t.px(x, y, pal[idx], 255, 0.44 + idx * 0.12, 212, 0, 0, 205 + idx * 12)


# ---------------------------------------------------------------------------
# All 207 Tile Definitions
# ---------------------------------------------------------------------------

def generate_tile(name):
    t = Tile()
    s = t

    # --- Terrain & Natural ---
    if name == "bedrock":
        pal = [hex_rgb("#1c1c1e"), hex_rgb("#2f2f34"), hex_rgb("#484850"), hex_rgb("#64646c"), hex_rgb("#888890")]
        for y in range(16):
            for x in range(16):
                n = clamp(vnoise(x, y, 11, 6) * 0.55 + hash2(x, y, 12, 16) * 0.45, 0, 1)
                idx = min(4, int(n * 5))
                t.px(x, y, pal[idx], 255, 0.12 + idx * 0.20, 236, 0, 0, 168 + idx * 21)

    elif name == "stone":
        paint_stone(t, 12)

    elif name == "cobblestone":
        paint_cobblestone(t, 13, mossy=False)

    elif name == "mossy_cobblestone":
        paint_cobblestone(t, 13, mossy=True)

    elif name == "dirt":
        paint_dirt(t, 14)

    elif name == "grass_top":
        # Neutral grayscale calibrated for biomeTint='grass' (smooth lush 1.21.5 turf)
        for y in range(16):
            for x in range(16):
                n1 = vnoise(x, y, 15, 4)
                n2 = vnoise(x, y, 151, 8)
                g = hash2(x, y, 159, 16)
                v = clamp(n1 * 0.48 + n2 * 0.34 + g * 0.18, 0.0, 1.0)
                lum = int(152 + v * 56)
                h = 0.40 + v * 0.36
                ao = 216 + int(v * 39)
                t.px(x, y, (lum, lum, lum), 255, h, 224, 0, 224, ao)
        rng = RNG(152)
        for _ in range(14):
            bx, by = rng.randint(0, 15), rng.randint(0, 15)
            t.px(bx, by, (220, 220, 220), 255, 0.80, 214, 0, 230, 255)
            t.px(bx, (by + 1) % 16, (162, 162, 162), 255, 0.40, 230, 0, 218, 218)

    elif name == "grass_side":
        paint_dirt(t, 14)
        # Matching drop shadow directly underneath grass_side_overlay tongues
        overhang = [2, 3, 2, 2, 3, 4, 3, 2, 3, 4, 3, 2, 2, 3, 3, 2]
        for x, d in enumerate(overhang):
            t.blend(x, d, (48, 30, 18), 0.58, h=0.20, ao_mult=0.72)

    elif name == "grass_side_overlay":
        t = Tile(default_h=0.5, default_rough=220, default_spec=225)
        overhang = [2, 3, 2, 2, 3, 4, 3, 2, 3, 4, 3, 2, 2, 3, 3, 2]
        for x, d in enumerate(overhang):
            for y in range(d):
                g = (hash2(x, y, 166, 16) - 0.5) * 26
                if y == 0:
                    lum, h, ao = 232 + g * 0.5, 0.92, 255
                elif y == d - 1:
                    lum, h, ao = 166 + g * 0.7, 0.72, 212
                else:
                    lum, h, ao = 204 + g, 0.84, 246
                t.px(x, y, (lum, lum, lum), 255, h, 216, 0, 228, ao)

    elif name == "sand":
        # Authentic Minecraft 1.21.5 creamy desert sand (fine wind-dithered grain, ZERO sine waves!)
        pal = [hex_rgb("#cfc38b"), hex_rgb("#d6cb96"), hex_rgb("#ddd3a3"), hex_rgb("#e3dbb0"), hex_rgb("#ebe3be")]
        for y in range(16):
            for x in range(16):
                n = clamp(vnoise(x, y, 17, 3) * 0.45 + vnoise(x, y, 173, 6) * 0.30 + hash2(x, y, 171, 16) * 0.25, 0, 1)
                idx = min(4, int(n * 5))
                t.px(x, y, pal[idx], 255, 0.40 + n * 0.20, 232, 0, 0, 228 + idx * 7)
        # Subtle fine flecks
        rng = RNG(179)
        for _ in range(12):
            fx, fy = rng.randint(0, 15), rng.randint(0, 15)
            t.px(fx, fy, hex_rgb("#c4b47c"), 255, 0.34, 236, 0, 0, 218)

    elif name == "red_sand":
        pal = [hex_rgb("#9e4a14"), hex_rgb("#af561a"), hex_rgb("#be6621"), hex_rgb("#cc7229"), hex_rgb("#d88035")]
        for y in range(16):
            for x in range(16):
                n = clamp(vnoise(x, y, 665, 3) * 0.46 + vnoise(x, y, 666, 6) * 0.30 + hash2(x, y, 667, 16) * 0.24, 0, 1)
                idx = min(4, int(n * 5))
                t.px(x, y, pal[idx], 255, 0.40 + n * 0.20, 234, 0, 0, 226 + idx * 7)

    elif name == "sandstone_top":
        pal = [hex_rgb("#c8ba84"), hex_rgb("#d8cb9a"), hex_rgb("#e1d6aa"), hex_rgb("#e8dfb8")]
        for y in range(16):
            for x in range(16):
                edge = min(x, y, 15 - x, 15 - y)
                n = fbm(x, y, 18, 5)
                if edge == 0:
                    t.px(x, y, shift_rgb(pal[0], -12), 255, 0.34, 232, 0, 0, 198)
                elif edge == 1:
                    t.px(x, y, pal[3], 255, 0.80, 218, 0, 0, 255)
                else:
                    idx = min(3, int(n * 4))
                    t.px(x, y, pal[idx], 255, 0.56 + n * 0.16, 224, 0, 0, 240 + idx * 5)

    elif name == "sandstone_side":
        # Authentic Minecraft 1.21.5 desert village sandstone (smooth top cap + subtle recessed lip + soft rock below)
        pal = [hex_rgb("#c3b57f"), hex_rgb("#d0c38e"), hex_rgb("#dbd09f"), hex_rgb("#e5dcaf")]
        for y in range(16):
            for x in range(16):
                n = vnoise(x * 0.7, y * 1.1, 19, 4) * 0.55 + hash2(x, y, 191, 16) * 0.45
                if y == 0:
                    t.px(x, y, pal[3], 255, 0.84, 216, 0, 0, 255)
                elif y == 1 or y == 2:
                    t.px(x, y, lerp_rgb(pal[2], pal[3], n), 255, 0.74, 220, 0, 0, 252)
                elif y == 3:
                    t.px(x, y, shift_rgb(pal[0], -14), 255, 0.24, 238, 0, 0, 178)
                elif y == 4:
                    t.px(x, y, lerp_rgb(pal[1], pal[2], n), 255, 0.62, 226, 0, 0, 244)
                else:
                    # Organic soft blocky lower strata (no corrugated waves!)
                    strata = math.floor(n * 3.2) / 3.2
                    idx = min(3, int(strata * 3.6))
                    # Subtle horizontal notch breaks
                    is_seam = (y == 10 and x in (2, 3, 4, 11, 12)) or (y == 14 and x in (6, 7, 8, 9))
                    if is_seam:
                        t.px(x, y, shift_rgb(pal[0], -10), 255, 0.30, 236, 0, 0, 196)
                    else:
                        t.px(x, y, pal[idx], 255, 0.44 + strata * 0.22, 228, 0, 0, 224 + idx * 10)

    elif name == "chiseled_sandstone":
        c_hi = hex_rgb("#e7dfb8")
        c_mid = hex_rgb("#d8cb99")
        c_lo = hex_rgb("#b2a26d")
        c_dark = hex_rgb("#8f7f4f")
        t.fill(c_mid, h=0.68, rough=222)
        for i in range(16):
            t.px(i, 0, c_hi, h=0.86); t.px(i, 15, c_lo, h=0.30, ao=190)
            t.px(0, i, c_hi, h=0.82); t.px(15, i, c_lo, h=0.30, ao=190)
        for i in range(1, 15):
            t.px(i, 2, c_dark, h=0.22, ao=170)
            t.px(i, 13, c_dark, h=0.22, ao=170)
        # Carved Creeper face glyph
        glyph = [
            (4, 5, 3, 3), (9, 5, 3, 3),
            (6, 7, 4, 2), (5, 9, 6, 2), (5, 11, 2, 1), (9, 11, 2, 1),
        ]
        for gx, gy, gw, gh in glyph:
            t.rect(gx, gy, gw, gh, c_dark, elev=0.18, rough=238, ao=162)

    elif name == "gravel":
        stones = [
            (2, 2, "#9a948f"), (7, 1, "#6f6b69"), (12, 2, "#a8a098"),
            (4, 6, "#858285"), (10, 6, "#69605c"), (14, 7, "#9e9690"),
            (1, 11, "#767270"), (6, 11, "#aca49c"), (12, 11, "#7e7a7c"),
            (3, 14, "#908882"), (9, 14, "#6c6a6e"), (14, 14, "#948e8a"),
        ]
        for y in range(16):
            for x in range(16):
                d1, d2, best = 999.0, 999.0, stones[0]
                for st in stones:
                    dx = abs(x - st[0]); dx = min(dx, 16 - dx)
                    dy = abs(y - st[1]); dy = min(dy, 16 - dy)
                    d = math.hypot(dx, dy)
                    if d < d1: d2 = d1; d1 = d; best = st
                    elif d < d2: d2 = d
                edge = d2 - d1
                m = (hash2(x, y, 20, 16) - 0.5) * 16
                if edge < 0.45:
                    t.px(x, y, (68 + m * 0.3, 64 + m * 0.3, 62 + m * 0.3), 255, 0.14, 246, 0, 0, 158)
                else:
                    dy = y - best[1]
                    if dy > 8: dy -= 16
                    if dy < -8: dy += 16
                    b = clamp(-dy * 9 + 6, -16, 18)
                    t.px(x, y, shift_rgb(hex_rgb(best[2]), b + m * 0.5), 255, clamp(0.42 + edge * 0.24 - dy * 0.04, 0.24, 0.94), 228, 0, 0, 210 if edge < 0.85 else 255)

    elif name == "clay":
        paint_stone(t, 43, [hex_rgb("#8f95a6"), hex_rgb("#9aa1b2"), hex_rgb("#a4abbd"), hex_rgb("#adb5c6"), hex_rgb("#b6bed0")], rough=228)

    elif name == "snow":
        pal = [hex_rgb("#e0eaf2"), hex_rgb("#e9f1f7"), hex_rgb("#f2f7fb"), hex_rgb("#f8fbfd"), hex_rgb("#ffffff")]
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 41, 4)
                idx = min(4, int(n * 5))
                t.px(x, y, pal[idx], 255, 0.48 + n * 0.24, 188, 0, 0, 238 + idx * 4)

    elif name == "ice":
        pal = [hex_rgb("#7fb3f5"), hex_rgb("#91c0fa"), hex_rgb("#a3cdfc"), hex_rgb("#b9dcff")]
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 42, 4)
                diag = ((x + y) % 16 in (3, 4)) or ((x + y) % 16 == 11)
                c = hex_rgb("#e4f4ff") if diag else pal[min(3, int(n * 4))]
                a = 212 if diag else 174
                t.px(x, y, c, a, 0.72 if diag else 0.52, 18, 0, 0, 255)

    elif name in ("farmland_top", "farmland_wet"):
        is_wet = name == "farmland_wet"
        hi = hex_rgb("#472b14") if is_wet else hex_rgb("#8e623c")
        mid = hex_rgb("#3c2410") if is_wet else hex_rgb("#7c5330")
        lo = hex_rgb("#2a1809") if is_wet else hex_rgb("#58381d")
        for y in range(16):
            for x in range(16):
                fy = y % 4
                n = (hash2(x, y, 53 + (1 if is_wet else 0), 16) - 0.5) * 14
                if fy == 0:
                    t.px(x, y, shift_rgb(lo, n * 0.5), 255, 0.16, 178 if is_wet else 242, 0, 0, 172)
                elif fy == 1:
                    t.px(x, y, shift_rgb(hi, n * 0.6), 255, 0.86, 148 if is_wet else 232, 0, 0, 255)
                else:
                    t.px(x, y, shift_rgb(mid, n * 0.7), 255, 0.64, 158 if is_wet else 238, 0, 0, 232)

    elif name == "water":
        # Calibrated bright neutral-blue grayscale tile (tinted by biome water color + animated in GLSL)
        for y in range(16):
            for x in range(16):
                w1 = math.sin((x + y * 0.6) * math.pi * 2 / 8) * 0.5 + 0.5
                w2 = math.cos((x * 0.65 - y) * math.pi * 2 / 10) * 0.5 + 0.5
                c = w1 * 0.55 + w2 * 0.45
                lum = 196 + int(c * 52)
                t.px(x, y, (lum, lum, min(255, lum + 8)), 194, 0.35 + c * 0.40, 12, 0, 0, 255)

    elif name == "lava":
        # Deep fiery magma rivers with dark basalt cooling crusts (never blows out to white!)
        for y in range(16):
            for x in range(16):
                flow = fbm(x, y, 22, 5)
                if flow > 0.76:
                    t.px(x, y, hex_rgb("#ffb830"), 255, 0.80, 96, 175, 0, 255)
                elif flow > 0.54:
                    t.px(x, y, hex_rgb("#e66614"), 255, 0.64, 128, 130, 0, 255)
                elif flow > 0.36:
                    t.px(x, y, hex_rgb("#a8290d"), 255, 0.44, 174, 80, 0, 255)
                else:
                    t.px(x, y, hex_rgb("#54120a"), 255, 0.22, 228, 22, 0, 210)

    # --- All 7 Wood Families ---
    elif name == "oak_log_side":
        paint_log_side(t, ["#523e25", "#654c2c", "#7a5e38", "#917348"], 23, 4)
    elif name == "oak_log_top":
        paint_log_top(t, hex_rgb("#644c2b"), hex_rgb("#8e7045"), hex_rgb("#b8955f"), hex_rgb("#947244"), 24)
    elif name == "oak_planks":
        paint_planks(t, ["#8f6a3f", "#a07a49", "#b28a54", "#c6a066", "#7b5830"], 25)
    elif name == "oak_leaves":
        paint_leaves(t, 26, "oak")

    elif name == "birch_log_side":
        for y in range(16):
            for x in range(16):
                g = (vnoise(x * 0.55, y * 1.6, 27, 5) - 0.5) * 14
                t.px(x, y, (232 + g, 229 + g, 222 + g), 255, 0.72, 214, 0, 0, 252)
        marks = [(2, 1, 4, 1), (11, 2, 3, 1), (4, 5, 3, 1), (0, 7, 2, 1), (9, 8, 4, 1), (3, 10, 2, 1), (11, 12, 3, 1), (6, 14, 4, 1), (1, 4, 2, 1), (13, 6, 2, 1), (6, 11, 2, 1)]
        for mx, my, mw, mh in marks:
            for dx in range(-1, mw + 1):
                t.blend((mx + dx) % 16, (my - 1) % 16, (168, 164, 156), 0.48, h=0.52)
            for dy in range(mh):
                for dx in range(mw):
                    dark = 68 if (dx == 0 or dx == mw - 1) else 36
                    t.px((mx + dx) % 16, (my + dy) % 16, (dark, dark - 2, dark - 4), 255, 0.22, 244, 0, 0, 174)
    elif name == "birch_log_top":
        paint_log_top(t, hex_rgb("#dcd8cf"), hex_rgb("#b0a488"), hex_rgb("#d2be8d"), hex_rgb("#a89262"), 29)
    elif name == "birch_planks":
        paint_planks(t, ["#ad9b6d", "#bea978", "#ceb987", "#ded09c", "#98855c"], 30)
    elif name == "birch_leaves":
        paint_leaves(t, 31, "birch")

    elif name == "spruce_log_side":
        paint_log_side(t, ["#1f140b", "#302013", "#402b19", "#553b24"], 32, 5)
    elif name == "spruce_log_top":
        paint_log_top(t, hex_rgb("#392615"), hex_rgb("#5a3e24"), hex_rgb("#825c39"), hex_rgb("#624227"), 33)
    elif name == "spruce_planks":
        paint_planks(t, ["#604426", "#6e4f2d", "#7d5b36", "#8f6940", "#51371f"], 34)
    elif name == "spruce_leaves":
        paint_leaves(t, 35, "spruce")

    elif name == "jungle_log_side":
        paint_log_side(t, ["#382e18", "#4d3e20", "#614e2a", "#786036"], 659, 4)
        # Characteristic horizontal green moss strips on jungle bark
        for my, mx, mw in [(3, 2, 5), (8, 9, 4), (13, 4, 6)]:
            for dx in range(mw):
                t.blend((mx + dx) % 16, my, hex_rgb("#5c7828"), 0.52, h=0.80)
    elif name == "jungle_log_top":
        paint_log_top(t, hex_rgb("#584724"), hex_rgb("#8e6c3f"), hex_rgb("#b08652"), hex_rgb("#8c653a"), 658)
    elif name == "jungle_leaves":
        paint_leaves(t, 660, "jungle")

    elif name == "acacia_log_side":
        paint_log_side(t, ["#423f3a", "#58544d", "#6c675e", "#817b70"], 663, 4)
    elif name == "acacia_log_top":
        paint_log_top(t, hex_rgb("#676158"), hex_rgb("#8f5638"), hex_rgb("#ba6d43"), hex_rgb("#96502d"), 662)
    elif name == "acacia_leaves":
        paint_leaves(t, 664, "acacia")

    elif name == "cherry_log_side":
        paint_log_side(t, ["#24161b", "#322026", "#422a32", "#553640"], 671, 4)
        # Iconic pink-tan horizontal cherry bark lenticels
        for mx, my, mw in [(2, 2, 4), (10, 4, 3), (4, 8, 5), (1, 11, 3), (9, 13, 4)]:
            t.rect(mx, my, mw, 1, hex_rgb("#b88284"), elev=0.82, rough=214, ao=255)
            if my + 1 < 16:
                t.blend(mx + 1, my + 1, hex_rgb("#1c1014"), 0.5, h=0.28)
    elif name == "cherry_log_top":
        paint_log_top(t, hex_rgb("#3e2830"), hex_rgb("#b87c78"), hex_rgb("#e5aba8"), hex_rgb("#c88a87"), 670)
    elif name == "cherry_leaves":
        # NO biomeTint on cherry leaves — full iconic pastel pink blossom clusters!
        paint_leaves(t, 672, "cherry", [hex_rgb("#bd6088"), hex_rgb("#dc80a8"), hex_rgb("#f2a6c6"), hex_rgb("#fac2da"), hex_rgb("#ffe0ee")])
    elif name == "cherry_planks":
        paint_planks(t, ["#cb9692", "#dba5a1", "#e5b4b0", "#f2cbc8", "#aa7472"], 673)

    elif name == "pale_oak_log_side":
        paint_log_side(t, ["#383635", "#4c4a48", "#5f5d5a", "#75726f"], 681, 4)
    elif name == "pale_oak_log_top":
        paint_log_top(t, hex_rgb("#585552"), hex_rgb("#b0a49a"), hex_rgb("#e2d6cc"), hex_rgb("#c4b6aa"), 680)
    elif name == "pale_oak_leaves":
        paint_leaves(t, 682, "pale_oak")

    # --- All 14 Ores (1.17+ Jappa Silhouettes!) ---
    elif name == "coal_ore": paint_ore(t, "coal", 22)
    elif name == "iron_ore": paint_ore(t, "iron", 23)
    elif name == "gold_ore": paint_ore(t, "gold", 24)
    elif name == "diamond_ore": paint_ore(t, "diamond", 25)
    elif name == "redstone_ore": paint_ore(t, "redstone", 26)
    elif name == "emerald_ore": paint_ore(t, "emerald", 27)
    elif name == "lapis_ore": paint_ore(t, "lapis", 83)
    elif name == "nether_quartz_ore": paint_ore(t, "quartz", 102, nether=True)
    elif name == "deepslate_coal_ore": paint_ore(t, "coal", 126, deepslate=True)
    elif name == "deepslate_iron_ore": paint_ore(t, "iron", 127, deepslate=True)
    elif name == "deepslate_gold_ore": paint_ore(t, "gold", 128, deepslate=True)
    elif name == "deepslate_diamond_ore": paint_ore(t, "diamond", 129, deepslate=True)
    elif name == "deepslate_redstone_ore": paint_ore(t, "redstone", 130, deepslate=True)
    elif name == "deepslate_lapis_ore": paint_ore(t, "lapis", 131, deepslate=True)

    # --- Masonry, Deepslate, Nether, End & Mineral Blocks ---
    elif name == "deepslate_side": paint_deepslate_side(t, 401)
    elif name == "deepslate_top": paint_deepslate_top(t, 402)
    elif name == "deepslate_bricks":
        paint_brick_grid(t, "#222226", ["#3d3d44", "#484850", "#52525a", "#43434a"], 403, brick_h=4, brick_w=8, stagger=4)
    elif name == "reinforced_deepslate_side":
        paint_deepslate_side(t, 405)
        bone = hex_rgb("#9c9d8b"); bone_hi = hex_rgb("#c5c6b4"); dark = hex_rgb("#1c2428")
        for x in range(16):
            t.px(x, 0, bone_hi, h=0.92, rough=190); t.px(x, 1, bone, h=0.84)
            t.px(x, 15, bone, h=0.82); t.px(x, 14, dark, h=0.22, ao=170)
        for y in range(16):
            t.px(0, y, bone_hi, h=0.90); t.px(15, y, bone, h=0.84)
        for rx in (4, 11):
            t.rect(rx, 4, 2, 8, hex_rgb("#266064"), elev=0.35, rough=140, em=52)
    elif name == "reinforced_deepslate_top":
        t.fill(hex_rgb("#122428"), h=0.20, rough=190, ao=175)
        bone = hex_rgb("#b0b29e"); bone_hi = hex_rgb("#d2d4c2")
        for i in range(16):
            t.rect(i, 0, 1, 3, bone_hi if i < 14 else bone, elev=0.88)
            t.rect(i, 13, 1, 3, bone, elev=0.80)
            t.rect(0, i, 3, 1, bone_hi if i < 14 else bone, elev=0.88)
            t.rect(13, i, 3, 1, bone, elev=0.80)
        t.rect(5, 5, 6, 6, hex_rgb("#1b4c50"), elev=0.32, em=48)

    elif name == "bricks":
        paint_brick_grid(t, "#c6bfb3", ["#8a3d31", "#9e493b", "#ad5343", "#7e352a", "#954235"], 21, brick_h=4, brick_w=8, stagger=4)
    elif name == "nether_bricks":
        paint_brick_grid(t, "#180b0e", ["#2c151a", "#351b20", "#3e1f26", "#271217"], 101, brick_h=4, brick_w=8, stagger=4)
    elif name == "end_stone_bricks":
        paint_brick_grid(t, "#9e9c68", ["#d2d49a", "#dfe1a9", "#c8ca90", "#e6e7b4"], 110, brick_h=8, brick_w=8, stagger=4)

    elif name == "stone_slab_top":
        paint_stone(t, 63, [hex_rgb("#939393"), hex_rgb("#9e9e9e"), hex_rgb("#a8a8a8"), hex_rgb("#b0b0b0"), hex_rgb("#b8b8b8")], rough=206)
        for i in range(16):
            t.px(i, 0, hex_rgb("#c6c6c6"), h=0.88); t.px(0, i, hex_rgb("#c6c6c6"), h=0.88)
            t.px(i, 15, hex_rgb("#747474"), h=0.26, ao=180); t.px(15, i, hex_rgb("#747474"), h=0.26, ao=180)
    elif name == "stone_slab_side":
        paint_stone(t, 64, [hex_rgb("#909090"), hex_rgb("#9d9d9d"), hex_rgb("#a8a8a8"), hex_rgb("#b2b2b2")], rough=208)
        for x in range(16):
            t.px(x, 0, hex_rgb("#c4c4c4"), h=0.86)
            t.px(x, 7, hex_rgb("#686868"), h=0.20, ao=168)
            t.px(x, 8, hex_rgb("#bcbcbc"), h=0.82)
            t.px(x, 15, hex_rgb("#686868"), h=0.22, ao=176)

    elif name == "coal_block":
        paint_metal_gem_block(t, ["#0d0d0f", "#18181b", "#242429", "#383840"], 28, is_gem=False)
    elif name == "iron_block":
        paint_metal_gem_block(t, ["#9ca2a8", "#cfd4d9", "#e4e8ec", "#ffffff"], 29, is_gem=False)
    elif name == "gold_block":
        paint_metal_gem_block(t, ["#b87b12", "#e8b422", "#f9d649", "#fff5a8"], 30, is_gem=False)
    elif name == "diamond_block":
        paint_metal_gem_block(t, ["#1ea0a8", "#3fd2cc", "#6cf4ee", "#d8ffff"], 31, is_gem=True)
    elif name == "emerald_block":
        paint_metal_gem_block(t, ["#0f7d36", "#22b856", "#42df74", "#b8ffd0"], 117, is_gem=True)
    elif name == "netherite_block":
        paint_metal_gem_block(t, ["#231e24", "#362f37", "#484049", "#625864"], 116, is_gem=False, is_netherite=True)

    elif name == "ancient_debris_side":
        pal = [hex_rgb("#3c2620"), hex_rgb("#4e332b"), hex_rgb("#66443a"), hex_rgb("#7e5548"), hex_rgb("#966a58")]
        for y in range(16):
            for x in range(16):
                band = abs(math.sin(y * 0.55 + vnoise(x, y, 115, 4) * 1.4))
                idx = min(4, int(band * 4.5))
                t.px(x, y, pal[idx], 255, 0.30 + idx * 0.14, 214, 0, 100, 185 + idx * 17)
    elif name == "ancient_debris_top":
        pal = [hex_rgb("#3b2620"), hex_rgb("#543830"), hex_rgb("#734f44"), hex_rgb("#946958")]
        for y in range(16):
            for x in range(16):
                r = math.hypot(x - 7.5, y - 7.5)
                ring = (math.sin(r * 1.9) * 0.5 + 0.5)
                idx = min(3, int(ring * 3.8))
                t.px(x, y, pal[idx], 255, 0.34 + idx * 0.16, 210, 0, 105, 190 + idx * 21)

    elif name == "obsidian":
        pal = [hex_rgb("#0c0914"), hex_rgb("#161024"), hex_rgb("#241838"), hex_rgb("#3b2658"), hex_rgb("#563a7c")]
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 38, 6)
                idx = min(4, int(n * 5))
                t.px(x, y, pal[idx], 255, 0.32 + idx * 0.13, 120, 14 if idx == 4 else 0, 90, 190 + idx * 16)

    elif name == "amethyst_block":
        pal = [hex_rgb("#533488"), hex_rgb("#6e48b0"), hex_rgb("#8b62cc"), hex_rgb("#ab82e2"), hex_rgb("#d6b4ff")]
        for y in range(16):
            for x in range(16):
                facet = abs(((x * 2 + y) % 10) - 5) / 5.0
                n = vnoise(x, y, 56, 5)
                v = clamp(facet * 0.65 + n * 0.35, 0, 1)
                idx = min(4, int(v * 5))
                t.px(x, y, pal[idx], 255, 0.36 + idx * 0.15, 78 - idx * 10, 48 if idx == 4 else 16, 165, 200 + idx * 14)

    elif name == "quartz_block":
        t.fill(hex_rgb("#ede9df"), h=0.68, rough=128)
        for i in range(16):
            t.px(i, 0, hex_rgb("#faf8f2"), h=0.86); t.px(0, i, hex_rgb("#faf8f2"), h=0.86)
            t.px(i, 15, hex_rgb("#cfc6b8"), h=0.34, ao=206); t.px(15, i, hex_rgb("#cfc6b8"), h=0.34, ao=206)
        for y in range(1, 15):
            for x in range(1, 15):
                n = vnoise(x, y, 103, 4)
                t.blend(x, y, hex_rgb("#dcd4c6"), (1 - n) * 0.25, h=0.64 + n * 0.10)

    elif name == "purpur_block":
        paint_brick_grid(t, "#6c486c", ["#a678a6", "#b284b2", "#9c6d9c", "#bc8ebc"], 111, brick_h=8, brick_w=8, stagger=0)

    elif name == "end_stone":
        pal = [hex_rgb("#b8ba86"), hex_rgb("#c8ca93"), hex_rgb("#d6d8a2"), hex_rgb("#e2e3b0"), hex_rgb("#ececc2")]
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 109, 5)
                idx = min(4, int(n * 5))
                t.px(x, y, pal[idx], 255, 0.32 + (4 - idx) * 0.12, 224, 0, 0, 198 + idx * 14)

    elif name == "blackstone":
        paint_stone(t, 654, [hex_rgb("#1c191f"), hex_rgb("#26222a"), hex_rgb("#312c36"), hex_rgb("#3e3844"), hex_rgb("#4c4552")], rough=224)

    elif name == "gilded_blackstone":
        paint_stone(t, 655, [hex_rgb("#1c191f"), hex_rgb("#26222a"), hex_rgb("#312c36"), hex_rgb("#3e3844"), hex_rgb("#4c4552")], rough=220)
        for gx, gy in [(2, 2), (3, 2), (3, 3), (10, 1), (11, 2), (5, 7), (6, 7), (6, 8), (12, 8), (13, 8), (2, 12), (3, 13), (9, 13), (10, 12)]:
            hi = (gx + gy) % 3 == 0
            t.px(gx, gy, hex_rgb("#ffea82") if hi else hex_rgb("#e8b024"), 255, 0.88, 76, 32, 176, 255)

    elif name == "basalt_side":
        paint_log_side(t, ["#34333a", "#46464e", "#565660", "#6c6c76"], 104, 5)
    elif name == "basalt_top":
        for y in range(16):
            for x in range(16):
                edge = min(x, y, 15 - x, 15 - y)
                if edge <= 1:
                    c = hex_rgb("#38373e") if edge == 0 else hex_rgb("#4c4c54")
                    t.px(x, y, c, 255, 0.34 if edge == 0 else 0.72, 218, 0, 0, 188 if edge == 0 else 242)
                else:
                    n = fbm(x, y, 105, 5)
                    lum = 82 + int(n * 38)
                    t.px(x, y, (lum, lum, lum + 6), 255, 0.56 + n * 0.24, 210, 0, 0, 232)

    elif name == "netherrack":
        paint_netherrack(t, 39)

    elif name == "soul_sand":
        base = [hex_rgb("#3b2d24"), hex_rgb("#4b392e"), hex_rgb("#5a4538"), hex_rgb("#685042")]
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 59, 5)
                t.px(x, y, base[min(3, int(n * 4))], 255, 0.38 + n * 0.26, 240, 0, 0, 200 + int(n * 55))
        # Iconic spooky carved faces
        for fx, fy in [(2, 3), (9, 8), (3, 11)]:
            t.px(fx, fy, hex_rgb("#241a14"), h=0.14, ao=136)
            t.px(fx + 2, fy, hex_rgb("#241a14"), h=0.14, ao=136)
            t.rect(fx, fy + 2, 3, 2, hex_rgb("#241a14"), elev=0.12, ao=130)

    elif name == "soul_soil":
        paint_stone(t, 653, [hex_rgb("#34261e"), hex_rgb("#423127"), hex_rgb("#513c31"), hex_rgb("#5f483b"), hex_rgb("#6d5446")], rough=242)

    elif name == "magma_block":
        # Dark cooled basalt crusts split by bright glowing molten veins
        for y in range(16):
            for x in range(16):
                seam = abs(math.sin((x + math.sin(y * 0.7) * 1.6) * 0.9) * math.cos((y + math.cos(x * 0.7) * 1.5) * 0.9))
                if seam < 0.16:
                    t.px(x, y, hex_rgb("#ffe048"), 255, 0.26, 86, 255, 0, 255)
                elif seam < 0.30:
                    t.px(x, y, hex_rgb("#e86c14"), 255, 0.38, 128, 210, 0, 242)
                else:
                    n = fbm(x, y, 60, 5)
                    t.px(x, y, lerp_rgb(hex_rgb("#2a1c19"), hex_rgb("#4e2c22"), n), 255, 0.76 + n * 0.16, 232, 18, 0, 218)

    elif name == "glowstone":
        pal = [hex_rgb("#6d5324"), hex_rgb("#a88234"), hex_rgb("#dca940"), hex_rgb("#f7d56a"), hex_rgb("#fff4b0")]
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 40, 6)
                idx = min(4, int(n * 5))
                t.px(x, y, pal[idx], 255, 0.30 + idx * 0.16, 120 if idx >= 3 else 220, 40 + idx * 54, 0, 255)

    elif name == "sea_lantern":
        t.fill(hex_rgb("#e6fbf8"), h=0.78, rough=84, em=248)
        frame = hex_rgb("#96bdb6"); mid = hex_rgb("#b8dcd5")
        for i in range(16):
            t.px(i, 0, frame, h=0.88, rough=168, em=80); t.px(i, 15, frame, h=0.82, rough=168, em=80)
            t.px(0, i, frame, h=0.88, rough=168, em=80); t.px(15, i, frame, h=0.82, rough=168, em=80)
            t.px(i, 1, mid, h=0.80, em=130); t.px(i, 14, mid, h=0.76, em=130)
            t.px(1, i, mid, h=0.80, em=130); t.px(14, i, mid, h=0.76, em=130)
        t.rect(4, 4, 8, 8, hex_rgb("#ffffff"), elev=0.86, rough=64, em=255)

    elif name == "prismarine":
        pal = [hex_rgb("#487e78"), hex_rgb("#5a9b92"), hex_rgb("#6db3a6"), hex_rgb("#88cbc0")]
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 640, 5)
                cr = (x % 6 == 0 and y % 5 < 3) or (y % 6 == 0 and x % 5 < 3)
                t.px(x, y, hex_rgb("#35615c") if cr else pal[min(3, int(n * 4))], 255, 0.24 if cr else 0.56 + n * 0.24, 198, 0, 0, 178 if cr else 248)

    elif name == "dark_prismarine":
        paint_brick_grid(t, "#182d2b", ["#284b47", "#325c57", "#3a6963", "#2d534f"], 641, brick_h=4, brick_w=4, stagger=2)

    elif name == "sponge":
        paint_coral_block(t, ["#9c942a", "#bab036", "#d2c844", "#e3da5a"], 642)

    elif name == "slime_block":
        t.fill(hex_rgb("#78c958"), a=185, h=0.58, rough=36)
        for i in range(16):
            t.px(i, 0, hex_rgb("#a8f084"), a=215, h=0.80)
            t.px(0, i, hex_rgb("#a8f084"), a=215, h=0.80)
            t.px(i, 15, hex_rgb("#529936"), a=215, h=0.35)
            t.px(15, i, hex_rgb("#529936"), a=215, h=0.35)
        t.rect(4, 4, 8, 8, hex_rgb("#489c2d"), a=245, elev=0.82, rough=28)
        t.rect(5, 5, 3, 3, hex_rgb("#88e862"), a=245, elev=0.90, rough=22)

    elif name == "glass":
        for y in range(16):
            for x in range(16):
                if x == 0 or y == 0 or x == 15 or y == 15:
                    hi = x == 0 or y == 0
                    t.px(x, y, hex_rgb("#e8f8ff") if hi else hex_rgb("#a8ccd8"), 238, 0.90 if hi else 0.56, 20, 0, 0, 255)
                else:
                    t.px(x, y, hex_rgb("#dff5ff"), 32, 0.50, 10, 0, 0, 255)
        for x, y in [(2, 4), (3, 3), (4, 2), (11, 13), (12, 12), (13, 11)]:
            t.px(x, y, hex_rgb("#ffffff"), 225, 0.85, 8, 0, 0, 255)

    # --- Terracotta & Wool ---
    elif name == "terracotta":
        paint_stone(t, 666, [hex_rgb("#874e38"), hex_rgb("#93563f"), hex_rgb("#9e5d45"), hex_rgb("#a8654b"), hex_rgb("#b06d53")], rough=226)
    elif name == "orange_terracotta":
        paint_stone(t, 667, [hex_rgb("#92471d"), hex_rgb("#a15022"), hex_rgb("#b05a28"), hex_rgb("#bc632d"), hex_rgb("#c76d35")], rough=226)
    elif name == "yellow_terracotta":
        paint_stone(t, 668, [hex_rgb("#aa781b"), hex_rgb("#b88420"), hex_rgb("#c69026"), hex_rgb("#d29b2d"), hex_rgb("#dda738")], rough=226)
    elif name == "red_terracotta":
        paint_stone(t, 669, [hex_rgb("#7e3429"), hex_rgb("#8b3b2f"), hex_rgb("#974235"), hex_rgb("#a2493b"), hex_rgb("#ae5243")], rough=226)

    elif name.startswith("wool_"):
        wmap = {
            "wool_white": ["#d4d6d8", "#e0e2e4", "#eaeced", "#f4f6f7"],
            "wool_red": ["#8c201d", "#a42722", "#b8312b", "#ca3d36"],
            "wool_blue": ["#28307e", "#313c98", "#3a47b0", "#4655c6"],
            "wool_orange": ["#d06816", "#e4781e", "#f28828", "#ff983a"],
        }
        pal = [hex_rgb(c) for c in wmap[name]]
        for y in range(16):
            for x in range(16):
                weave = ((x ^ y) & 1) * 0.25 + fbm(x, y, 50 + len(name), 6) * 0.75
                idx = min(3, int(weave * 4))
                t.px(x, y, pal[idx], 255, 0.44 + idx * 0.14, 246, 0, 0, 212 + idx * 14)

    elif name == "hay_side":
        pal = [hex_rgb("#8c6c18"), hex_rgb("#a6861e"), hex_rgb("#bd9b28"), hex_rgb("#d2b034")]
        for y in range(16):
            for x in range(16):
                if y in (4, 5, 11, 12):
                    t.px(x, y, hex_rgb("#a82c24") if y in (4, 11) else hex_rgb("#7e1d16"), 255, 0.88, 224, 0, 0, 255 if y in (4, 11) else 208)
                else:
                    n = hash2(x, y // 2, 57, 16)
                    idx = min(3, int(n * 4))
                    t.px(x, y, pal[idx], 255, 0.44 + idx * 0.12, 232, 0, 0, 218 + idx * 12)
    elif name == "hay_top":
        pal = [hex_rgb("#8e6f18"), hex_rgb("#ac8d22"), hex_rgb("#c4a32e"), hex_rgb("#d8b83c")]
        for y in range(16):
            for x in range(16):
                n = fbm(x * 1.4, y * 1.4, 58, 6)
                idx = min(3, int(n * 4))
                t.px(x, y, pal[idx], 255, 0.42 + idx * 0.14, 232, 0, 0, 216 + idx * 12)

    elif name == "bone_block_side":
        pal = [hex_rgb("#bdb79b"), hex_rgb("#cbc5aa"), hex_rgb("#d8d2b8"), hex_rgb("#e5e0c8")]
        for y in range(16):
            for x in range(16):
                if x in (4, 11):
                    t.px(x, y, hex_rgb("#9e987c"), 255, 0.30, 228, 0, 0, 188)
                else:
                    n = vnoise(x, y, 657, 4)
                    t.px(x, y, pal[min(3, int(n * 4))], 255, 0.62 + n * 0.2, 214, 0, 0, 245)
    elif name == "bone_block_top":
        paint_log_top(t, hex_rgb("#c8c2a6"), hex_rgb("#9e977b"), hex_rgb("#e2dcc2"), hex_rgb("#c0b99e"), 656)

    # --- 1.18-1.21 Caves, Deep Dark, Oceans & Nether Biomes ---
    elif name == "moss_block":
        pal = [hex_rgb("#3e5c24"), hex_rgb("#4f712c"), hex_rgb("#5e8433"), hex_rgb("#6f963d"), hex_rgb("#82a84a")]
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 132, 6)
                idx = min(4, int(n * 5))
                t.px(x, y, pal[idx], 255, 0.34 + idx * 0.14, 234, 0, 210, 192 + idx * 15)

    elif name == "glow_berries_vine":
        for y in range(16):
            sx = 7 + int(round(math.sin(y * 0.55)))
            t.px(sx, y, hex_rgb("#3f7328"), 255, 0.60, 210, 0, 225, 230)
            if y % 3 == 0:
                t.px(sx - 1, y, hex_rgb("#569638"), 255, 0.72, 200, 0, 230, 250)
                t.px(sx + 1, y, hex_rgb("#569638"), 255, 0.72, 200, 0, 230, 250)
        for bx, by in [(6, 4), (9, 8), (6, 12)]:
            t.rect(bx, by, 2, 2, hex_rgb("#f5a623"), elev=0.88, rough=90, em=240)
            t.px(bx, by, hex_rgb("#fff298"), h=0.95, rough=60, em=255)

    elif name == "dripstone_block":
        paint_stone(t, 134, [hex_rgb("#634f42"), hex_rgb("#745e4e"), hex_rgb("#866d5b"), hex_rgb("#967b67"), hex_rgb("#a68a75")], rough=228)

    elif name == "pointed_dripstone":
        pal = [hex_rgb("#695346"), hex_rgb("#7f6656"), hex_rgb("#967b68"), hex_rgb("#ab8f7b")]
        for y in range(16):
            hw = max(1, int(round((15 - y) * 0.28 + 1)))
            for x in range(8 - hw, 8 + hw):
                side = -1 if x < 8 else 1
                c = pal[3] if x == 8 - hw else (pal[0] if x == 8 + hw - 1 else pal[2 if side < 0 else 1])
                t.px(x, y, c, 255, 0.85 if x < 8 else 0.55, 224, 0, 0, 255 if x < 8 else 210)

    elif name == "sculk":
        pal = [hex_rgb("#061318"), hex_rgb("#0a1d24"), hex_rgb("#0e2b33"), hex_rgb("#14414a")]
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 136, 5)
                idx = min(3, int(n * 4))
                t.px(x, y, pal[idx], 255, 0.34 + idx * 0.14, 168, 12 if idx == 3 else 0, 0, 195 + idx * 20)
        # Glowing cyan bioluminescent stars/flecks
        for sx, sy in [(2, 3), (11, 2), (6, 7), (13, 9), (3, 12), (9, 13), (7, 1), (1, 8)]:
            t.px(sx, sy, hex_rgb("#26d8dc"), 255, 0.86, 80, 235, 0, 255)
            t.blend((sx + 1) % 16, sy, hex_rgb("#0d6c74"), 0.65, em=120)

    elif name == "sculk_vein":
        for x, y in [(1, 14), (2, 13), (3, 12), (4, 11), (5, 11), (6, 10), (7, 9), (8, 9), (9, 8), (11, 13), (12, 12), (13, 11), (4, 5), (5, 6), (6, 7), (10, 4), (11, 5), (12, 6), (9, 7)]:
            t.px(x, y, hex_rgb("#13424c"), 255, 0.68, 150, 90, 0, 240)
        for x, y in [(3, 12), (7, 9), (12, 12), (5, 6), (11, 5)]:
            t.px(x, y, hex_rgb("#2ae8ec"), 255, 0.86, 80, 220, 0, 255)

    elif name == "sculk_sensor":
        t.fill(hex_rgb("#082028"), h=0.45, rough=168)
        for i in range(16):
            t.px(i, 0, hex_rgb("#1d7b85"), h=0.78, em=150); t.px(i, 15, hex_rgb("#1d7b85"), h=0.78, em=150)
            t.px(0, i, hex_rgb("#1d7b85"), h=0.78, em=150); t.px(15, i, hex_rgb("#1d7b85"), h=0.78, em=150)
        for x in range(2, 14):
            t.px(x, 2, hex_rgb("#2be6eb"), h=0.86, em=230); t.px(x, 13, hex_rgb("#2be6eb"), h=0.86, em=230)
        t.rect(5, 5, 6, 6, hex_rgb("#3cf6fa"), elev=0.90, rough=70, em=255)

    elif name == "sculk_shrieker":
        paint_stone(t, 139, [hex_rgb("#08161c"), hex_rgb("#0f2830"), hex_rgb("#183e48"), hex_rgb("#245a64"), hex_rgb("#d2d6c4")], rough=188)
        t.rect(4, 4, 8, 8, hex_rgb("#1e9ca8"), elev=0.38, rough=110, em=190)
        t.rect(6, 6, 4, 4, hex_rgb("#081a22"), elev=0.14, rough=160, em=90)

    elif name == "kelp":
        for y in range(16):
            sx = 6 + int(round(math.sin(y * 0.65) * 1.4))
            t.rect(sx, y, 4, 1, hex_rgb("#3f762a") if y % 3 == 0 else hex_rgb("#519136"), elev=0.58, rough=210, spec=215)
            t.px(sx, y, hex_rgb("#68ae46"), h=0.76, spec=225)

    elif name == "seagrass":
        for bx, bh in [(3, 9), (6, 12), (9, 11), (12, 8)]:
            for y in range(15, 15 - bh, -1):
                sw = (y >> 2) & 1
                c = hex_rgb("#58a846") if y < 15 - bh + 3 else hex_rgb("#2f7e32")
                t.px(bx + sw, y, c, 255, 0.62, 208, 0, 225, 255 if y < 8 else 210)

    elif name == "coral_pink": paint_coral_block(t, ["#9c386e", "#bf4a89", "#d662a0", "#ea80b8"], 635)
    elif name == "coral_blue": paint_coral_block(t, ["#2146a8", "#2d5bc8", "#3f72e2", "#5e92f5"], 636)
    elif name == "coral_yellow": paint_coral_block(t, ["#b4921c", "#cfac28", "#e8c83c", "#f8df66"], 637)
    elif name == "coral_red": paint_coral_block(t, ["#8f2228", "#b42e35", "#cf3f46", "#e85c62"], 638)

    elif name == "coral_fan":
        for x, bh in [(2, 7), (4, 10), (6, 12), (9, 12), (11, 10), (13, 7)]:
            for k in range(bh):
                t.px(x, 15 - k, hex_rgb("#eb72b2") if k > bh - 3 else hex_rgb("#c84c8e"), 255, 0.68, 204, 0, 190, 255 if k > 4 else 210)
        t.rect(3, 12, 10, 3, hex_rgb("#b03a7a"), elev=0.52)

    elif name == "crimson_nylium_top":
        paint_stone(t, 645, [hex_rgb("#5a1a1c"), hex_rgb("#782022"), hex_rgb("#94282c"), hex_rgb("#ae3336"), hex_rgb("#c94644")], rough=220)
    elif name == "crimson_nylium_side":
        paint_netherrack(t, 646)
        for x in range(16):
            d = 2 + ((x * 5 + 3) % 4)
            t.blend(x, d, (40, 12, 12), 0.55, h=0.22, ao_mult=0.72)
            for y in range(d):
                t.px(x, y, hex_rgb("#b82f34") if y == 0 else hex_rgb("#8f2124"), 255, 0.84 if y == 0 else 0.72, 214, 0, 0, 255 if y == 0 else 224)

    elif name == "warped_nylium_top":
        paint_stone(t, 647, [hex_rgb("#165858"), hex_rgb("#1d706c"), hex_rgb("#248c86"), hex_rgb("#2ea69c"), hex_rgb("#42bfb2")], rough=220)
    elif name == "warped_nylium_side":
        paint_netherrack(t, 648)
        for x in range(16):
            d = 2 + ((x * 7 + 1) % 4)
            t.blend(x, d, (40, 12, 12), 0.55, h=0.22, ao_mult=0.72)
            for y in range(d):
                t.px(x, y, hex_rgb("#2fb3a8") if y == 0 else hex_rgb("#1e7e78"), 255, 0.84 if y == 0 else 0.72, 214, 0, 0, 255 if y == 0 else 224)

    elif name == "crimson_stem_top":
        paint_log_top(t, hex_rgb("#5a2030"), hex_rgb("#7c2c40"), hex_rgb("#9e3e52"), hex_rgb("#702436"), 649)
    elif name == "crimson_stem_side":
        paint_log_side(t, ["#341118", "#581d2a", "#7e293c", "#b83a50"], 649, 5)
        for sx, sy in [(2, 3), (6, 9), (11, 5), (14, 12), (4, 14)]:
            t.rect(sx, sy, 1, 3, hex_rgb("#de5066"), elev=0.88, rough=180, em=68)
    elif name == "warped_stem_top":
        paint_log_top(t, hex_rgb("#1e625e"), hex_rgb("#28827c"), hex_rgb("#38a49c"), hex_rgb("#22706b"), 650)
    elif name == "warped_stem_side":
        paint_log_side(t, ["#0f3332", "#1c5856", "#257874", "#3cbab0"], 650, 5)
        for sx, sy in [(3, 2), (7, 8), (12, 4), (1, 11), (10, 13)]:
            t.rect(sx, sy, 1, 3, hex_rgb("#52e0d4"), elev=0.88, rough=180, em=68)

    elif name == "warped_wart_block":
        paint_coral_block(t, ["#0f5b5d", "#147575", "#1b9290", "#28b2ac"], 651)

    elif name == "shroomlight":
        for y in range(16):
            for x in range(16):
                n = fbm(x, y, 652, 5)
                pal = [hex_rgb("#c85a1c"), hex_rgb("#e47d2a"), hex_rgb("#f7ab42"), hex_rgb("#ffd66b"), hex_rgb("#fff0a8")]
                idx = min(4, int(n * 5))
                t.px(x, y, pal[idx], 255, 0.42 + idx * 0.12, 120, 210 + idx * 11, 0, 255)

    elif name == "nether_wart":
        for x, y in [(4, 15), (4, 14), (4, 13), (7, 15), (7, 14), (7, 13), (7, 12), (11, 15), (11, 14), (11, 13)]:
            t.px(x, y, hex_rgb("#78181e"), h=0.58)
        for bx, by in [(3, 10), (6, 8), (10, 10)]:
            t.rect(bx, by, 3, 3, hex_rgb("#b02028"), elev=0.80)
            t.px(bx, by, hex_rgb("#e8424a"), h=0.92)

    elif name == "nether_wart_block":
        # Solid deep-crimson organic bumpy wart block (matches 1.21.5 Crimson Forest canopy!)
        paint_coral_block(t, ["#520b12", "#6d1018", "#84151e", "#9e1e26"], 653)

    elif name == "bamboo":
        for y in range(16):
            is_node = y in (4, 10, 15)
            c = hex_rgb("#3e641c") if is_node else hex_rgb("#68a432")
            t.rect(5, y, 6, 1, c, elev=0.82 if is_node else 0.68, rough=196)
            t.px(5, y, hex_rgb("#8ad048") if not is_node else hex_rgb("#507e26"), h=0.88)
            t.px(10, y, hex_rgb("#487520"), h=0.45, ao=200)

    elif name == "pink_petals":
        petals = [(2, 11), (5, 9), (9, 12), (12, 10), (4, 13), (11, 13)]
        for px, py in petals:
            t.rect(px, py, 2, 2, hex_rgb("#f7a4cb"), elev=0.68, rough=200, spec=225)
            t.px(px, py, hex_rgb("#ffd6ea"), h=0.82, spec=235)
            t.px(px + 1, py + 1, hex_rgb("#e07ca8"), h=0.56)

    # --- Workstations, Containers, Decor & Redstone ---
    elif name == "crafting_top":
        t.fill(hex_rgb("#b3844e"), h=0.72, rough=206)
        for i in range(16):
            t.px(i, 0, hex_rgb("#6e4622"), h=0.84); t.px(i, 15, hex_rgb("#4c2e14"), h=0.38, ao=190)
            t.px(0, i, hex_rgb("#6e4622"), h=0.84); t.px(15, i, hex_rgb("#4c2e14"), h=0.38, ao=190)
        for i in (5, 10):
            for k in range(1, 15):
                t.px(k, i, hex_rgb("#6a4220"), h=0.22, ao=165)
                t.px(i, k, hex_rgb("#6a4220"), h=0.22, ao=165)
        for r in range(3):
            for c in range(3):
                t.px(2 + c * 5, 2 + r * 5, hex_rgb("#d4a86c"), h=0.82)

    elif name in ("crafting_side", "crafting_front"):
        paint_planks(t, ["#88643a", "#9c7646", "#af8852", "#c6a066", "#684926"], 32)
        for x in range(16):
            t.px(x, 0, hex_rgb("#5a3b1e"), h=0.84); t.px(x, 1, hex_rgb("#4a3016"), h=0.32, ao=186)
        for y in range(16):
            t.px(0, y, hex_rgb("#5a3b1e"), h=0.82); t.px(15, y, hex_rgb("#4a3016"), h=0.40, ao=190)
        if name == "crafting_front":
            # Saw & hammer tools on dark leather apron/panel
            t.rect(3, 5, 2, 7, hex_rgb("#3e2612"), elev=0.78)
            t.rect(2, 4, 4, 2, hex_rgb("#b0b8c0"), elev=0.92, rough=86, spec=170)
            t.rect(9, 4, 3, 2, hex_rgb("#d4dce4"), elev=0.92, rough=86, spec=170)
            t.rect(10, 6, 1, 6, hex_rgb("#785228"), elev=0.78)
        else:
            # Shears & pliers
            t.rect(4, 5, 2, 6, hex_rgb("#b0b8c0"), elev=0.88, rough=90, spec=165)
            t.rect(10, 4, 2, 8, hex_rgb("#a0a8b0"), elev=0.88, rough=90, spec=165)
            t.rect(9, 5, 4, 2, hex_rgb("#5c3d20"), elev=0.76)

    elif name in ("furnace_top", "furnace_side"):
        paint_cobblestone(t, 33)
        for i in range(16):
            t.px(i, 0, hex_rgb("#8e8e92"), h=0.86); t.px(i, 15, hex_rgb("#4e4e52"), h=0.30, ao=176)
            t.px(0, i, hex_rgb("#8e8e92"), h=0.84); t.px(15, i, hex_rgb("#4e4e52"), h=0.30, ao=176)

    elif name in ("furnace_front", "furnace_front_lit"):
        paint_cobblestone(t, 33)
        is_lit = name == "furnace_front_lit"
        # Upper stone slot
        t.rect(3, 3, 10, 3, hex_rgb("#242428"), elev=0.14, rough=238, ao=145)
        t.rect(4, 4, 8, 1, hex_rgb("#3e3e44"), elev=0.28)
        # Lower hearth cavity
        t.rect(3, 8, 10, 6, hex_rgb("#1c1c20"), elev=0.12, rough=236, ao=140)
        if is_lit:
            t.rect(4, 9, 8, 4, hex_rgb("#ff6e14"), elev=0.42, rough=100, em=225)
            t.rect(5, 10, 6, 3, hex_rgb("#ffcf34"), elev=0.52, rough=80, em=255)
            t.rect(6, 11, 4, 2, hex_rgb("#fff8a8"), elev=0.60, rough=60, em=255)
        else:
            t.rect(4, 12, 8, 1, hex_rgb("#323236"), elev=0.26)

    elif name in ("chest_top", "chest_side", "chest_front"):
        t.fill(hex_rgb("#a67028"), h=0.74, rough=204)
        for y in range(16):
            for x in range(16):
                if x < 1 or y < 1 or x > 14 or y > 14:
                    t.px(x, y, hex_rgb("#422810"), h=0.88, rough=180, ao=210)
                elif x in (1, 14) or y in (1, 14):
                    t.px(x, y, hex_rgb("#684218"), h=0.80)
                else:
                    n = (hash2(x, y, 35, 16) - 0.5) * 14
                    t.px(x, y, shift_rgb(hex_rgb("#ad742a"), n), 255, 0.70, 206, 0, 0, 248)
        if name == "chest_front":
            for x in range(1, 15):
                t.px(x, 5, hex_rgb("#2e1c0a"), h=0.22, ao=160)
            t.rect(6, 4, 4, 4, hex_rgb("#cfd4da"), elev=0.96, rough=64, spec=182)
            t.px(7, 5, hex_rgb("#ffffff"), h=0.98, rough=42, spec=185)
            t.px(7, 7, hex_rgb("#525860"), h=0.70)

    elif name == "bookshelf":
        paint_planks(t, ["#88643a", "#9c7646", "#af8852", "#c6a066", "#684926"], 49)
        book_cols = ["#9e2b2b", "#2b5d9e", "#3a7d3a", "#b88a28", "#6f3a8e", "#8e4a2b", "#2b8888"]
        for row_y in (2, 9):
            t.rect(1, row_y, 14, 5, hex_rgb("#20140a"), elev=0.14, ao=150)
            for bx in range(1, 15):
                bc = hex_rgb(book_cols[(bx * 3 + row_y) % len(book_cols)])
                bh = 4 if bx % 4 == 0 else 5
                by = row_y + (5 - bh)
                for y in range(by, row_y + 5):
                    stripe = y == by + 1 or y == row_y + 3
                    t.px(bx, y, hex_rgb("#e6d8b0") if stripe else bc, 255, 0.74 if (bx % 2) else 0.62, 212, 0, 0, 248 if not stripe else 255)

    elif name in ("tnt_top", "tnt_bottom"):
        t.fill(hex_rgb("#a82c24"), h=0.66, rough=224)
        for y in range(1, 15, 3):
            for x in range(1, 15, 3):
                t.rect(x, y, 2, 2, hex_rgb("#c83e32"), elev=0.80)
                t.px(x + 1, y + 1, hex_rgb("#5e1612"), h=0.30, ao=180)
        if name == "tnt_top":
            t.rect(6, 6, 4, 4, hex_rgb("#3e3e42"), elev=0.90)
            t.rect(7, 7, 2, 2, hex_rgb("#cfcdc4"), elev=0.96)

    elif name == "tnt_side":
        for x in range(16):
            c = hex_rgb("#b02e25") if x % 2 == 0 else hex_rgb("#d63d30")
            for y in range(16):
                if y in (0, 15):
                    t.px(x, y, hex_rgb("#6e1a14"), h=0.40, ao=186)
                elif 5 <= y <= 10:
                    t.px(x, y, hex_rgb("#eceae4"), h=0.78, rough=218)
                else:
                    t.px(x, y, c, 255, 0.68 if x % 2 else 0.56, 224, 0, 0, 242)
        # Readable crisp "TNT" pixel lettering centered on white band
        tnt_glyphs = [
            " XXX X  X XXX   ",
            "  X  XX X  X    ",
            "  X  X XX  X    ",
            "  X  X  X  X    ",
        ]
        for dy, row in enumerate(tnt_glyphs):
            for dx, ch in enumerate(row):
                if ch == "X":
                    t.px(1 + dx, 6 + dy, hex_rgb("#1c1c1e"), h=0.86, rough=210)

    elif name in ("enchant_top", "enchant_side", "enchant_bottom"):
        t.fill(hex_rgb("#150f24"), h=0.62, rough=120)
        if name == "enchant_bottom":
            paint_stone(t, 80, [hex_rgb("#0c0914"), hex_rgb("#161024"), hex_rgb("#241838"), hex_rgb("#3b2658"), hex_rgb("#48326a")], rough=130)
        elif name == "enchant_top":
            t.rect(2, 2, 12, 12, hex_rgb("#a61c24"), elev=0.78, rough=220)
            t.rect(3, 3, 10, 10, hex_rgb("#c82630"), elev=0.82, rough=216)
            for cx, cy in [(1, 1), (13, 1), (1, 13), (13, 13)]:
                t.rect(cx, cy, 2, 2, hex_rgb("#4ce6e0"), elev=0.92, rough=40, em=68, spec=176)
        else:
            t.rect(0, 0, 16, 4, hex_rgb("#a61c24"), elev=0.78, rough=218)
            for x in range(16):
                t.px(x, 3, hex_rgb("#f0c432") if x % 3 == 0 else hex_rgb("#7c141a"), h=0.84)
            for cx in (0, 14):
                t.rect(cx, 0, 2, 3, hex_rgb("#4ce6e0"), elev=0.92, rough=40, em=60, spec=176)

    elif name == "anvil":
        t.fill(hex_rgb("#36383e"), h=0.70, rough=136, spec=165)
        for i in range(16):
            t.px(i, 0, hex_rgb("#5e626c"), h=0.90, spec=175)
            t.px(i, 15, hex_rgb("#222428"), h=0.28, ao=176)
        t.rect(3, 3, 10, 10, hex_rgb("#4a4d55"), elev=0.80, rough=128, spec=168)

    elif name == "brewing_stand":
        t.rect(3, 13, 10, 3, hex_rgb("#626268"), elev=0.55)
        t.rect(7, 2, 2, 12, hex_rgb("#f5bc28"), elev=0.86, rough=80, em=120, spec=170)
        t.rect(3, 5, 10, 2, hex_rgb("#d2961c"), elev=0.76)

    elif name in ("smithing_table_top", "smithing_table_side", "smithing_table_front"):
        if name == "smithing_table_top":
            t.fill(hex_rgb("#32343c"), h=0.72, rough=126, spec=170)
            for i in range(16):
                t.px(i, 0, hex_rgb("#525560"), h=0.86); t.px(0, i, hex_rgb("#525560"), h=0.86)
                t.px(i, 15, hex_rgb("#1e2026"), h=0.30, ao=172); t.px(15, i, hex_rgb("#1e2026"), h=0.30, ao=172)
            t.rect(3, 4, 10, 8, hex_rgb("#484b56"), elev=0.82, spec=174)
        else:
            paint_planks(t, ["#382026", "#462830", "#54323b", "#643e48", "#261419"], 118)
            t.rect(0, 0, 16, 4, hex_rgb("#363842"), elev=0.86, rough=120, spec=170)
            t.rect(3, 6, 3, 5, hex_rgb("#b0b8c2"), elev=0.88, rough=86, spec=172)
            t.rect(10, 6, 3, 5, hex_rgb("#969ea8"), elev=0.88, rough=86, spec=172)

    elif name in ("shulker_box_top", "shulker_box_side"):
        t.fill(hex_rgb("#946296"), h=0.70, rough=196)
        for i in range(16):
            t.px(i, 0, hex_rgb("#ba84bc"), h=0.88); t.px(0, i, hex_rgb("#ba84bc"), h=0.86)
            t.px(i, 15, hex_rgb("#68406a"), h=0.30, ao=180); t.px(15, i, hex_rgb("#68406a"), h=0.30, ao=180)
        if name == "shulker_box_side":
            for x in range(16):
                t.px(x, 7, hex_rgb("#543056"), h=0.22, ao=164)
            t.rect(5, 5, 6, 4, hex_rgb("#d29ed4"), elev=0.82)
        else:
            t.rect(4, 4, 8, 8, hex_rgb("#a872aa"), elev=0.82)

    elif name == "beacon":
        t.fill(hex_rgb("#48e4e0"), h=0.82, rough=48, em=255)
        for i in range(16):
            t.px(i, 0, hex_rgb("#bcefff"), h=0.90, em=120); t.px(i, 15, hex_rgb("#1c1c28"), h=0.82)
            t.px(0, i, hex_rgb("#bcefff"), h=0.90, em=120); t.px(15, i, hex_rgb("#bcefff"), h=0.90, em=120)
        t.rect(2, 12, 12, 3, hex_rgb("#1b1428"), elev=0.86, rough=120)
        t.rect(5, 5, 6, 6, hex_rgb("#e8ffff"), elev=0.96, em=255)

    elif name == "spawner":
        t.fill((0, 0, 0), a=0, h=0.1, rough=200)
        bar = hex_rgb("#26303c"); hi = hex_rgb("#3e4c5e")
        for i in range(16):
            t.rect(i, 0, 1, 2, hi if i % 2 else bar, elev=0.88, spec=140)
            t.rect(i, 14, 1, 2, bar, elev=0.80, spec=140)
            t.rect(0, i, 2, 1, hi if i % 2 else bar, elev=0.88, spec=140)
            t.rect(14, i, 2, 1, bar, elev=0.80, spec=140)
        for k in (5, 10):
            for i in range(16):
                t.px(k, i, bar, 255, 0.78, 120, 0, 140)
                t.px(i, k, bar, 255, 0.78, 120, 0, 140)
        t.rect(7, 7, 2, 2, hex_rgb("#ff8a1e"), elev=0.80, em=210)

    elif name in ("bed_top", "bed_side"):
        if name == "bed_top":
            t.fill(hex_rgb("#b82824"), h=0.72, rough=238)
            t.rect(0, 0, 16, 5, hex_rgb("#f4f2ee"), elev=0.84, rough=242)
            t.rect(1, 5, 14, 2, hex_rgb("#e8e4dc"), elev=0.78, rough=240)
            for y in range(7, 16):
                for x in range(16):
                    t.px(x, y, hex_rgb("#cf342e") if (x + y) % 3 else hex_rgb("#a8201c"), 255, 0.70, 238, 0, 0, 240)
        else:
            t.rect(0, 0, 16, 7, hex_rgb("#b82824"), elev=0.74, rough=236)
            t.rect(0, 7, 16, 4, hex_rgb("#a87840"), elev=0.70, rough=218)
            t.rect(0, 11, 3, 5, hex_rgb("#6e4c24"), elev=0.72)
            t.rect(13, 11, 3, 5, hex_rgb("#6e4c24"), elev=0.72)

    elif name == "oak_door":
        paint_planks(t, ["#7c582e", "#906838", "#a47a44", "#b88c52", "#5a3d1e"], 64)
        for rx, ry in [(3, 2), (9, 2)]:
            t.rect(rx, ry, 4, 4, (0, 0, 0), a=0, elev=0.15)
        t.rect(12, 8, 2, 2, hex_rgb("#f0d466"), elev=0.95, rough=68, spec=180)

    elif name == "ladder":
        for x in (2, 3, 12, 13):
            for y in range(16):
                t.px(x, y, hex_rgb("#a67840") if x in (2, 12) else hex_rgb("#785228"), 255, 0.76, 214)
        for ry in (1, 5, 9, 13):
            t.rect(2, ry, 12, 2, hex_rgb("#bd8c50"), elev=0.84, rough=210)
            t.rect(2, ry + 1, 12, 1, hex_rgb("#8c6230"), elev=0.66)

    elif name == "campfire_log":
        paint_log_side(t, ["#382414", "#50351e", "#664428", "#7c5432"], 61, 3)
        t.rect(4, 11, 8, 3, hex_rgb("#ff6e14"), elev=0.62, em=225)
    elif name == "campfire_fire":
        for y in range(16):
            for x in range(16):
                dist = abs(x - 7.5) + max(0, 8 - y) * 0.65
                if dist < 5.5 and y > 2:
                    t.px(x, y, hex_rgb("#fff6a8") if dist < 2.2 else (hex_rgb("#ffc82c") if dist < 3.8 else hex_rgb("#ff6214")), 255, 0.72, 60, 255)

    elif name in ("torch", "redstone_torch", "redstone_torch_off"):
        t.rect(7, 5, 2, 11, hex_rgb("#8c6132"), elev=0.72, rough=220)
        if name == "torch":
            t.rect(7, 2, 2, 3, hex_rgb("#ff9a1c"), elev=0.88, em=255)
            t.rect(7, 3, 2, 2, hex_rgb("#fff4a0"), elev=0.95, em=255)
        elif name == "redstone_torch":
            t.rect(7, 2, 2, 3, hex_rgb("#ff281e"), elev=0.88, em=255)
            t.px(7, 3, hex_rgb("#ffba9c"), h=0.95, em=255)
        else:
            t.rect(7, 2, 2, 3, hex_rgb("#521414"), elev=0.82, rough=220)

    elif name in ("lantern", "soul_lantern"):
        is_soul = name == "soul_lantern"
        t.rect(6, 1, 4, 2, hex_rgb("#484c56"), elev=0.80, rough=120, spec=150)
        t.rect(4, 3, 8, 10, hex_rgb("#343842"), elev=0.76, rough=124, spec=150)
        core = hex_rgb("#5aeef6") if is_soul else hex_rgb("#ffb836")
        hi = hex_rgb("#d4ffff") if is_soul else hex_rgb("#fff8bc")
        t.rect(5, 4, 6, 8, core, elev=0.86, rough=70, em=255)
        t.rect(6, 6, 4, 4, hi, elev=0.92, rough=50, em=255)

    elif name == "dragon_egg":
        paint_stone(t, 112, [hex_rgb("#09080c"), hex_rgb("#120e18"), hex_rgb("#1e1626"), hex_rgb("#2e2038"), hex_rgb("#56286e")], rough=168)

    elif name in ("end_frame_top", "end_frame_side"):
        t.fill(hex_rgb("#58968a"), h=0.74, rough=182)
        if name == "end_frame_top":
            t.rect(2, 2, 12, 12, hex_rgb("#387066"), elev=0.58)
            t.rect(5, 5, 6, 6, hex_rgb("#c4c890"), elev=0.78)
        else:
            t.rect(0, 0, 16, 4, hex_rgb("#4e8e82"), elev=0.82)
            t.rect(0, 4, 16, 12, hex_rgb("#cfd198"), elev=0.68)
            t.rect(3, 6, 4, 5, hex_rgb("#2c6258"), elev=0.35)
            t.rect(9, 6, 4, 5, hex_rgb("#2c6258"), elev=0.35)

    elif name == "end_portal":
        for y in range(16):
            for x in range(16):
                star = hash2(x, y, 108, 16) > 0.90
                t.px(x, y, hex_rgb("#88fff8") if star else hex_rgb("#07080f"), 255, 0.5, 40, 255 if star else 40)

    elif name == "nether_portal":
        # Seamless organic diagonal swirling plasma (NO bullseye concentric rings!)
        pal = [hex_rgb("#4a0b8a"), hex_rgb("#7c1cd6"), hex_rgb("#b446ff"), hex_rgb("#d884ff")]
        for y in range(16):
            for x in range(16):
                tx = (x / 16.0) * math.pi * 2.0
                ty = (y / 16.0) * math.pi * 2.0
                warp = math.sin(tx + ty) * 0.25 + math.cos(tx * 2.0 - ty) * 0.18
                n = fbm(x, y, 108, 4)
                v = clamp(n * 0.65 + (warp * 0.5 + 0.5) * 0.35, 0.0, 1.0)
                idx = min(3, int(v * 4))
                c = lerp_rgb(pal[idx], pal[min(3, idx + 1)], (v * 4) % 1.0)
                t.px(x, y, c, 205, 0.5, 50, 165 + int(v * 80))

    elif name == "end_rod":
        t.rect(6, 0, 4, 14, hex_rgb("#f6f2ec"), elev=0.86, rough=68, em=225)
        t.rect(5, 13, 6, 3, hex_rgb("#9a729c"), elev=0.90, rough=168)

    elif name == "wither_skull":
        t.fill(hex_rgb("#28282c"), h=0.72, rough=218)
        t.rect(3, 6, 3, 2, hex_rgb("#52545c"), elev=0.40)
        t.rect(10, 6, 3, 2, hex_rgb("#52545c"), elev=0.40)
        t.rect(6, 11, 4, 2, hex_rgb("#18181b"), elev=0.30)

    # --- Redstone & Pistons ---
    elif name in ("piston_top", "piston_sticky_top"):
        paint_planks(t, ["#987442", "#ad8650", "#be9860", "#d4ae72", "#6e5028"], 95)
        for i in range(16):
            t.px(i, 0, hex_rgb("#7c7c84"), h=0.88); t.px(i, 15, hex_rgb("#525258"), h=0.38)
            t.px(0, i, hex_rgb("#7c7c84"), h=0.88); t.px(15, i, hex_rgb("#525258"), h=0.38)
        if name == "piston_sticky_top":
            t.rect(3, 3, 10, 10, hex_rgb("#74ba4c"), elev=0.92, rough=44, spec=0)
            t.rect(4, 4, 3, 2, hex_rgb("#a8e87c"), elev=0.96, rough=30)

    elif name == "piston_side":
        paint_cobblestone(t, 96)
        paint_planks_band = [hex_rgb("#b08852"), hex_rgb("#8e6a3a")]
        for x in range(16):
            t.rect(x, 0, 1, 3, paint_planks_band[0] if x % 3 else paint_planks_band[1], elev=0.88, rough=204)
            t.px(x, 3, hex_rgb("#48484e"), h=0.20, ao=156)
            t.px(x, 4, hex_rgb("#8c8c94"), h=0.80)

    elif name == "piston_bottom":
        paint_cobblestone(t, 97)

    elif name == "redstone_wire":
        t.rect(6, 0, 4, 16, hex_rgb("#b81818"), elev=0.72, rough=140, em=120)
        t.rect(0, 6, 16, 4, hex_rgb("#b81818"), elev=0.72, rough=140, em=120)
        t.rect(7, 0, 2, 16, hex_rgb("#ff3a28"), elev=0.82, rough=110, em=180)
        t.rect(0, 7, 16, 2, hex_rgb("#ff3a28"), elev=0.82, rough=110, em=180)

    elif name == "lever":
        t.rect(5, 11, 6, 5, hex_rgb("#7c7c82"), elev=0.68)
        for i in range(6):
            t.rect(7, 5 + i, 2, 1, hex_rgb("#9a6e38"), elev=0.80)
        t.rect(6, 4, 4, 2, hex_rgb("#c8322c"), elev=0.88)

    elif name == "repeater":
        paint_stone(t, 92, [hex_rgb("#8e8e94"), hex_rgb("#9e9ea4"), hex_rgb("#aeaeb4"), hex_rgb("#babac0")], rough=212)
        t.rect(6, 1, 4, 14, hex_rgb("#b81c1c"), elev=0.78, em=110)
        t.rect(5, 2, 6, 3, hex_rgb("#ff3a24"), elev=0.90, em=220)
        t.rect(5, 11, 6, 3, hex_rgb("#ff3a24"), elev=0.90, em=220)

    elif name in ("redstone_lamp", "redstone_lamp_lit"):
        is_lit = name == "redstone_lamp_lit"
        pal = [hex_rgb("#e89a2c"), hex_rgb("#ffca52"), hex_rgb("#fff4a8")] if is_lit else [hex_rgb("#482816"), hex_rgb("#683e22"), hex_rgb("#84502c")]
        t.fill(pal[1], h=0.68, rough=110 if is_lit else 196, em=230 if is_lit else 0)
        for i in range(16):
            t.px(i, 0, hex_rgb("#3e2414"), h=0.86); t.px(i, 15, hex_rgb("#3e2414"), h=0.82)
            t.px(0, i, hex_rgb("#3e2414"), h=0.86); t.px(15, i, hex_rgb("#3e2414"), h=0.82)
        t.rect(4, 4, 8, 8, pal[2], elev=0.78, rough=90 if is_lit else 188, em=255 if is_lit else 0)

    elif name in ("rail", "powered_rail"):
        is_pow = name == "powered_rail"
        for y in (1, 5, 9, 13):
            t.rect(2, y, 12, 2, hex_rgb("#8c6232"), elev=0.45, rough=220)
        for x in (3, 11):
            t.rect(x, 0, 2, 16, hex_rgb("#e8bc2e") if is_pow else hex_rgb("#b0b6be"), elev=0.84, rough=72, spec=176)
        if is_pow:
            t.rect(7, 0, 2, 16, hex_rgb("#df2424"), elev=0.78, em=120)

    # --- Flora & Crops ---
    elif name == "cactus_top":
        t.fill(hex_rgb("#51802c"), h=0.72, rough=224, spec=215)
        for i in range(16):
            t.px(i, 0, hex_rgb("#36591c"), h=0.84); t.px(i, 15, hex_rgb("#36591c"), h=0.84)
            t.px(0, i, hex_rgb("#36591c"), h=0.84); t.px(15, i, hex_rgb("#36591c"), h=0.84)
        for x in (3, 7, 11):
            t.rect(x, 1, 2, 14, hex_rgb("#6ca03c"), elev=0.84)
    elif name == "cactus_side":
        for y in range(16):
            for x in range(16):
                rib = x % 4
                if rib == 0: c = hex_rgb("#395e1d")
                elif rib == 1: c = hex_rgb("#639634")
                elif rib == 2: c = hex_rgb("#51802c")
                else: c = hex_rgb("#436c24")
                t.px(x, y, c, 255, 0.42 if rib == 0 else (0.86 if rib == 1 else 0.68), 220, 0, 215, 200 if rib == 0 else 255)
        for sx, sy in [(1, 2), (5, 5), (9, 3), (13, 7), (1, 10), (5, 13), (9, 11), (13, 14)]:
            t.px(sx, sy, hex_rgb("#1c2b10"), h=0.95, ao=255)

    elif name == "sugar_cane":
        for bx in (2, 7, 12):
            for y in range(16):
                t.rect(bx, y, 2, 1, hex_rgb("#7ab842") if y % 4 else hex_rgb("#5e942e"), elev=0.72, spec=225)
                if y % 5 == 2:
                    t.px(bx - 1, y, hex_rgb("#88cc4e"), h=0.78, spec=230)

    elif name == "tall_grass":
        # Neutral grayscale delicate blades (biomeTint='grass' applies exact biome color!)
        blades = [(2, 9), (4, 13), (6, 11), (8, 14), (10, 10), (12, 12), (14, 8)]
        for bx, bh in blades:
            for k in range(bh):
                y = 15 - k
                sw = int(round(math.sin(k * 0.4 + bx) * 0.6))
                lum = int(146 + (k / max(bh, 1)) * 96)
                t.px(bx + sw, y, (lum, lum, lum), 255, 0.50 + k * 0.03, 206, 0, 232, 190 + int((k / max(bh, 1)) * 65))

    elif name == "poppy":
        paint_cross_flower(t, "#387824", "#dc2828", "#ff5248", "#9a1414", "#221818")
    elif name == "dandelion":
        paint_cross_flower(t, "#3c7e26", "#f5cf24", "#fff06a", "#c89e10", "#f8e252")

    elif name in ("wheat_0", "wheat_1", "wheat_2", "wheat_3"):
        stage = int(name[-1])
        heights = [4, 8, 12, 15]
        stem_col = [hex_rgb("#488222"), hex_rgb("#5a982a"), hex_rgb("#7e9e28"), hex_rgb("#b89c28")][stage]
        head_col = [hex_rgb("#62a832"), hex_rgb("#7cc23c"), hex_rgb("#c4b838"), hex_rgb("#e8c840")][stage]
        hi = shift_rgb(head_col, 26)
        for bx in (1, 4, 7, 10, 13):
            h_len = heights[stage] - (bx % 2)
            for k in range(h_len):
                y = 15 - k
                is_head = k >= max(1, h_len - (3 if stage >= 2 else 2))
                c = hi if (is_head and k == h_len - 1) else (head_col if is_head else stem_col)
                t.px(bx, y, c, 255, 0.65, 210, 0, 225, 255 if is_head else 208)
                if is_head and stage >= 2:
                    t.px(bx + 1, y, head_col if k % 2 else hi, 255, 0.72, 204, 0, 230, 245)

    elif name == "oak_sapling":
        paint_sapling(t, "#6e4e2a", [hex_rgb("#2e5c1a"), hex_rgb("#468228"), hex_rgb("#62a838")], 75)
    elif name == "birch_sapling":
        paint_sapling(t, "#d6d0c6", [hex_rgb("#4c7830"), hex_rgb("#66983e"), hex_rgb("#88bc52")], 76)
    elif name == "spruce_sapling":
        paint_sapling(t, "#4a321e", [hex_rgb("#1c3820"), hex_rgb("#284e2c"), hex_rgb("#3c6e3c")], 77)

    elif name == "cobweb":
        c = hex_rgb("#e8ecf0")
        for i in range(16):
            t.px(i, i, c, 210, 0.6, 236)
            t.px(i, 15 - i, c, 210, 0.6, 236)
            t.px(7, i, c, 190, 0.5, 236)
            t.px(i, 7, c, 190, 0.5, 236)
        for x, y in [(3, 4), (4, 3), (11, 4), (12, 3), (3, 11), (4, 12), (11, 11), (12, 12)]:
            t.px(x, y, c, 200, 0.55, 236)

    # --- 0.5 pre-release: Tricky Trials, Copper Age & Redstone+ ---
    elif name in ("copper_ore", "deepslate_copper_ore"):
        is_ds = name.startswith("deepslate_")
        if is_ds:
            paint_stone(t, 177, [hex_rgb("#363840"), hex_rgb("#42444d"), hex_rgb("#4e515c"), hex_rgb("#5a5d68")], rough=214)
        else:
            paint_stone(t, 176, [hex_rgb("#6e6e72"), hex_rgb("#7c7c80"), hex_rgb("#88888c"), hex_rgb("#949498")], rough=210)
        # Signature orange copper + verdigris teal ore flecks
        blobs = [(3, 3), (4, 3), (4, 4), (5, 4), (10, 2), (11, 2), (11, 3), (2, 10), (3, 10), (3, 11), (9, 9), (10, 9), (10, 10), (11, 10), (12, 12), (6, 13)]
        for idx, (bx, by) in enumerate(blobs):
            c = hex_rgb("#52b898") if idx % 3 == 0 else (hex_rgb("#e88652") if idx % 2 == 0 else hex_rgb("#c46236"))
            t.px(bx, by, c, h=0.86, rough=128, spec=120)
            if by + 1 < 16:
                t.px(bx, by + 1, hex_rgb("#2c2c30") if is_ds else hex_rgb("#56565a"), h=0.34, ao=168)

    elif name in ("copper_block", "exposed_copper", "weathered_copper", "oxidized_copper"):
        pals = {
            "copper_block":     ["#b05434", "#c86842", "#dc7c52", "#ec966a"],
            "exposed_copper":   ["#8a6c58", "#a2785c", "#74927c", "#b88a68"],
            "weathered_copper": ["#548870", "#649c82", "#78ae92", "#8e7c64"],
            "oxidized_copper":  ["#3c7e6c", "#4c9884", "#5eb29a", "#72c6ae"],
        }
        pal = [hex_rgb(c) for c in pals[name]]
        paint_stone(t, 178 + list(pals).index(name), pal, rough=118 if name == "copper_block" else 164)
        # Riveted copper plate frame + center seam
        for i in range(16):
            t.px(i, 0, shift_rgb(pal[3], 12), h=0.88, spec=135); t.px(i, 15, shift_rgb(pal[0], -18), h=0.28, ao=156)
            t.px(0, i, shift_rgb(pal[3], 8), h=0.84, spec=135);  t.px(15, i, shift_rgb(pal[0], -18), h=0.28, ao=156)
        for rx, ry in [(2, 2), (13, 2), (2, 13), (13, 13)]:
            t.px(rx, ry, shift_rgb(pal[0], -22), h=0.42, ao=165)
            t.px(rx, max(0, ry - 1), shift_rgb(pal[3], 18), h=0.92, spec=150)

    elif name == "cut_copper":
        pal = [hex_rgb("#b05434"), hex_rgb("#c86842"), hex_rgb("#dc7c52"), hex_rgb("#ec966a")]
        paint_stone(t, 182, pal, rough=124)
        for i in range(16):
            t.px(i, 7, hex_rgb("#7a341e"), h=0.20, ao=148); t.px(i, 8, hex_rgb("#f09e72"), h=0.88, spec=140)
            t.px(7, i, hex_rgb("#7a341e"), h=0.20, ao=148); t.px(8, i, hex_rgb("#f09e72"), h=0.88, spec=140)
            t.px(i, 15, hex_rgb("#7a341e"), h=0.22, ao=152); t.px(15, i, hex_rgb("#7a341e"), h=0.22, ao=152)

    elif name in ("copper_bulb", "copper_bulb_lit"):
        is_lit = name == "copper_bulb_lit"
        pal = [hex_rgb("#a85030"), hex_rgb("#c46640"), hex_rgb("#dc7c54")]
        paint_stone(t, 183, pal, rough=130)
        for i in range(16):
            t.px(i, 0, hex_rgb("#dc865c"), h=0.86, spec=140); t.px(i, 15, hex_rgb("#6e301c"), h=0.28)
            t.px(0, i, hex_rgb("#dc865c"), h=0.86, spec=140); t.px(15, i, hex_rgb("#6e301c"), h=0.28)
        # Inner lantern window
        t.rect(3, 3, 10, 10, hex_rgb("#4c2818"), elev=0.35, rough=180)
        if is_lit:
            t.rect(4, 4, 8, 8, hex_rgb("#ffaa36"), elev=0.76, rough=68, em=240)
            t.rect(6, 6, 4, 4, hex_rgb("#fff6b4"), elev=0.88, rough=48, em=255)
        else:
            t.rect(4, 4, 8, 8, hex_rgb("#32221a"), elev=0.45, rough=180)
            t.rect(6, 6, 4, 4, hex_rgb("#523a2c"), elev=0.58, rough=165)

    elif name == "copper_grate":
        # Industrial hollow copper grate with transparent holes
        t.fill(hex_rgb("#000000"), a=0, h=0.0, rough=200)
        frame = hex_rgb("#cc6e46")
        hi = hex_rgb("#e89266")
        dk = hex_rgb("#7c3820")
        for i in range(16):
            for band in (0, 1, 7, 8, 14, 15):
                t.px(i, band, hi if band in (0, 7, 14) else frame, 255, 0.84, 128, spec=135)
                t.px(band, i, frame if band in (0, 7, 14) else dk, 255, 0.80, 134, spec=130)

    elif name == "tuff":
        paint_stone(t, 186, [hex_rgb("#585a54"), hex_rgb("#666860"), hex_rgb("#72746c"), hex_rgb("#7e8076"), hex_rgb("#4c4e48")], rough=222)

    elif name == "tuff_bricks":
        pal = [hex_rgb("#52544e"), hex_rgb("#60625b"), hex_rgb("#6e7068"), hex_rgb("#7a7c72")]
        paint_stone(t, 187, pal, rough=214)
        for y in (0, 4, 8, 12):
            for x in range(16):
                t.px(x, y, hex_rgb("#3a3c38"), h=0.22, ao=156)
                if y + 1 < 16:
                    t.px(x, y + 1, hex_rgb("#82847a"), h=0.84)
        for row_idx, y0 in enumerate((0, 4, 8, 12)):
            for vx in ((0, 8) if row_idx % 2 == 0 else (4, 12)):
                for dy in range(4):
                    t.px(vx, y0 + dy, hex_rgb("#3a3c38"), h=0.24, ao=158)

    elif name in ("trial_spawner_top", "trial_spawner_side"):
        paint_stone(t, 188, [hex_rgb("#34444a"), hex_rgb("#42565c"), hex_rgb("#526870")], rough=168)
        # Oxidized copper frame + fiery orange core
        for i in range(16):
            t.px(i, 0, hex_rgb("#c86e42"), h=0.88, spec=135); t.px(i, 15, hex_rgb("#7c3e22"), h=0.30)
            t.px(0, i, hex_rgb("#c86e42"), h=0.88, spec=135); t.px(15, i, hex_rgb("#7c3e22"), h=0.30)
        if name == "trial_spawner_top":
            t.rect(4, 4, 8, 8, hex_rgb("#1c2428"), elev=0.28)
            t.rect(5, 5, 6, 6, hex_rgb("#ff8a24"), elev=0.68, em=225)
            t.rect(7, 7, 2, 2, hex_rgb("#fff2a0"), elev=0.84, em=255)
        else:
            t.rect(3, 4, 3, 8, hex_rgb("#ff8822"), elev=0.66, em=215)
            t.rect(10, 4, 3, 8, hex_rgb("#ff8822"), elev=0.66, em=215)
            t.rect(6, 5, 4, 6, hex_rgb("#242c30"), elev=0.40)

    elif name in ("vault_top", "vault_front", "vault_side"):
        paint_stone(t, 189, [hex_rgb("#2e3842"), hex_rgb("#3c4854"), hex_rgb("#4a5866")], rough=158)
        for i in range(16):
            t.px(i, 0, hex_rgb("#d47444"), h=0.88, spec=140); t.px(i, 15, hex_rgb("#5c2e1c"), h=0.30)
            t.px(0, i, hex_rgb("#d47444"), h=0.88, spec=140); t.px(15, i, hex_rgb("#5c2e1c"), h=0.30)
        if name == "vault_front":
            # Iconic glowing skull keyhole vault lock
            t.rect(3, 3, 10, 10, hex_rgb("#1a2028"), elev=0.34)
            t.rect(4, 4, 3, 3, hex_rgb("#ff9c2a"), elev=0.80, em=235)
            t.rect(9, 4, 3, 3, hex_rgb("#ff9c2a"), elev=0.80, em=235)
            t.rect(7, 8, 2, 4, hex_rgb("#ffca48"), elev=0.84, em=245)
        elif name == "vault_top":
            t.rect(4, 4, 8, 8, hex_rgb("#52a892"), elev=0.72, spec=120)
            t.rect(6, 6, 4, 4, hex_rgb("#ff9c2a"), elev=0.84, em=220)
        else:
            t.rect(3, 5, 10, 6, hex_rgb("#222a32"), elev=0.38)
            t.rect(5, 6, 6, 4, hex_rgb("#489c86"), elev=0.68, em=90)

    elif name == "lightning_rod":
        t.rect(6, 3, 4, 13, hex_rgb("#d47448"), elev=0.82, rough=112, spec=145)
        t.rect(5, 0, 6, 4, hex_rgb("#ec9668"), elev=0.92, rough=96, spec=165)

    elif name in ("observer_front", "observer_back", "observer_side"):
        paint_cobblestone(t, 191)
        if name == "observer_front":
            # Iconic scowling stone face!
            t.rect(2, 4, 12, 2, hex_rgb("#2c2c30"), elev=0.40)
            t.rect(3, 6, 3, 2, hex_rgb("#18181c"), elev=0.25)
            t.rect(10, 6, 3, 2, hex_rgb("#18181c"), elev=0.25)
            t.rect(5, 11, 6, 2, hex_rgb("#222226"), elev=0.30)
        elif name == "observer_back":
            t.rect(5, 5, 6, 6, hex_rgb("#3e3e44"), elev=0.52)
            t.rect(6, 6, 4, 4, hex_rgb("#e0241c"), elev=0.86, em=215)
        else:
            t.rect(6, 2, 4, 12, hex_rgb("#4a4a50"), elev=0.64)
            t.rect(4, 5, 8, 2, hex_rgb("#3c3c42"), elev=0.70)

    elif name == "comparator":
        paint_stone(t, 192, [hex_rgb("#8e8e94"), hex_rgb("#9e9ea4"), hex_rgb("#aeaeb4")], rough=210)
        t.rect(2, 11, 3, 3, hex_rgb("#ff3a24"), elev=0.88, em=220)
        t.rect(11, 11, 3, 3, hex_rgb("#ff3a24"), elev=0.88, em=220)
        t.rect(6, 2, 4, 4, hex_rgb("#f4efe8"), elev=0.90, em=120)
        t.rect(7, 6, 2, 6, hex_rgb("#b81c1c"), elev=0.76, em=110)

    elif name == "dispenser_front":
        paint_cobblestone(t, 193)
        t.rect(4, 4, 8, 7, hex_rgb("#222226"), elev=0.25, ao=130)
        t.rect(5, 5, 6, 5, hex_rgb("#121216"), elev=0.15, ao=110)
        t.rect(6, 12, 4, 2, hex_rgb("#38383e"), elev=0.35)

    elif name in ("hopper_top", "hopper_side"):
        paint_stone(t, 194, [hex_rgb("#3c3e44"), hex_rgb("#484a52"), hex_rgb("#54565e")], rough=138)
        if name == "hopper_top":
            t.rect(2, 2, 12, 12, hex_rgb("#222428"), elev=0.24, ao=128)
            t.rect(5, 5, 6, 6, hex_rgb("#14161a"), elev=0.10, ao=105)
        else:
            for i in range(16):
                t.px(i, 0, hex_rgb("#686a74"), h=0.88, spec=130)
                t.px(i, 9, hex_rgb("#282a30"), h=0.30)
            t.rect(5, 10, 6, 6, hex_rgb("#32343a"), elev=0.58)

    elif name in ("stonecutter_top", "stonecutter_side"):
        paint_stone(t, 195, [hex_rgb("#7e7e84"), hex_rgb("#8e8e94"), hex_rgb("#9c9ca2")], rough=204)
        if name == "stonecutter_top":
            t.rect(2, 7, 12, 2, hex_rgb("#222428"), elev=0.20)
            t.rect(4, 6, 8, 4, hex_rgb("#ced4dc"), elev=0.92, rough=88, spec=165)
        else:
            t.rect(0, 0, 16, 4, hex_rgb("#9e9ea4"), elev=0.84)
            t.rect(2, 5, 12, 9, hex_rgb("#6c6c72"), elev=0.64)
            t.rect(4, 7, 8, 5, hex_rgb("#4a4a50"), elev=0.45)

    # --- 1.0 Flagship 32x32 PBR Tiles ---
    elif name == "mangrove_log_side":
        paint_stone(t, 400, [hex_rgb("#4a382c"), hex_rgb("#584234"), hex_rgb("#664e3e")], rough=228)
        for x in range(16):
            if x % 3 == 0:
                for y in range(16):
                    t.px(x, y, hex_rgb("#3a2a20"), h=0.32, ao=175)
    elif name == "mangrove_log_top":
        paint_stone(t, 401, [hex_rgb("#6d3a36"), hex_rgb("#7c443e"), hex_rgb("#582e2a")], rough=218)
        for i in range(16):
            for j in range(16):
                d = max(abs(i - 7.5), abs(j - 7.5))
                if d >= 6.5:
                    t.px(i, j, hex_rgb("#4a382c"), h=0.72)
                elif int(d) % 2 == 0:
                    t.px(i, j, hex_rgb("#5a2f2b"), h=0.46)
    elif name == "mangrove_planks":
        paint_stone(t, 402, [hex_rgb("#783630"), hex_rgb("#863e36"), hex_rgb("#6a2e28")], rough=205)
        for y in (0, 4, 8, 12):
            for x in range(16):
                t.px(x, y, hex_rgb("#4f221d"), h=0.25, ao=165)
    elif name == "mangrove_leaves":
        for y in range(16):
            for x in range(16):
                if ((x * 7 + y * 13) & 7) != 0:
                    v = 198 if ((x + y) & 1) == 0 else 166
                    t.px(x, y, (v, v, v), a=255, h=0.65, rough=215, spec=210)
                else:
                    t.px(x, y, (0, 0, 0), a=0, h=0.1)
    elif name == "mangrove_roots":
        for y in range(16):
            for x in range(16):
                if (x in (2, 3, 7, 8, 12, 13)) or (y in (3, 9, 14) and ((x + y) & 1) == 0):
                    t.px(x, y, hex_rgb("#4b392a") if ((x + y) & 1) else hex_rgb("#3b2c20"), a=255, h=0.72, rough=230)
                else:
                    t.px(x, y, (0, 0, 0), a=0, h=0.1)
    elif name == "mud":
        paint_stone(t, 404, [hex_rgb("#36333a"), hex_rgb("#3e3a42"), hex_rgb("#46424a")], rough=170)
    elif name == "packed_mud":
        paint_stone(t, 405, [hex_rgb("#7e6650"), hex_rgb("#8c735c"), hex_rgb("#9a8068")], rough=220)
        for k in range(18):
            t.px((k * 5) % 16, (k * 7) % 16, hex_rgb("#b89e78"), h=0.72)
    elif name == "mud_bricks":
        paint_stone(t, 406, [hex_rgb("#866d59"), hex_rgb("#947a66"), hex_rgb("#78604d")], rough=212)
        for y in (0, 4, 8, 12):
            for x in range(16):
                t.px(x, y, hex_rgb("#524034"), h=0.22, ao=150)
        for row in range(4):
            off = 4 if (row & 1) else 0
            for vx in (off, (off + 8) % 16):
                for dy in range(4):
                    t.px(vx, row * 4 + dy, hex_rgb("#524034"), h=0.24, ao=155)
    elif name == "packed_ice":
        paint_stone(t, 407, [hex_rgb("#88b4ea"), hex_rgb("#9cc4f4"), hex_rgb("#7aa6de")], rough=68)
        for i in range(16):
            t.px(i, (i + 3) % 16, hex_rgb("#c6e0ff"), h=0.80, rough=42, spec=120)
    elif name == "blue_ice":
        paint_stone(t, 408, [hex_rgb("#68a4f4"), hex_rgb("#7cb4ff"), hex_rgb("#5492e8")], rough=48)
        for i in range(16):
            t.px(i, (15 - i) % 16, hex_rgb("#b8e4ff"), h=0.86, rough=30, em=48, spec=140)
    elif name == "smooth_basalt":
        paint_stone(t, 409, [hex_rgb("#42424a"), hex_rgb("#4c4c56"), hex_rgb("#383840")], rough=168)
    elif name == "calcite":
        paint_stone(t, 410, [hex_rgb("#dfe0dc"), hex_rgb("#ebece8"), hex_rgb("#cfd1cc")], rough=196)
    elif name == "budding_amethyst":
        paint_stone(t, 411, [hex_rgb("#7c56b8"), hex_rgb("#966cd8"), hex_rgb("#64429a")], rough=90)
        for i in range(16):
            t.px(i, i, hex_rgb("#d6b2ff"), h=0.92, em=90, spec=150)
            t.px(15 - i, i, hex_rgb("#c296ff"), h=0.88, em=80, spec=140)
    elif name in ("small_amethyst_bud", "medium_amethyst_bud", "large_amethyst_bud", "amethyst_cluster"):
        for y in range(16):
            for x in range(16):
                t.px(x, y, (0, 0, 0), a=0, h=0.0)
        h_map = {"small_amethyst_bud": 5, "medium_amethyst_bud": 8, "large_amethyst_bud": 11, "amethyst_cluster": 14}
        ch = h_map[name]
        for y in range(16 - ch, 16):
            w = max(2, int((y - (16 - ch) + 2) * 0.65))
            for x in range(max(1, 8 - w), min(15, 8 + w)):
                c = hex_rgb("#d8b0ff") if y < 16 - ch + 3 else (hex_rgb("#a86ef4") if ((x + y) & 1) else hex_rgb("#7f48c8"))
                t.px(x, y, c, a=255, h=0.90, rough=65, em=130 if name == "amethyst_cluster" else 75, spec=160)
    elif name in ("crafter_top", "crafter_front", "crafter_side"):
        paint_stone(t, 416, [hex_rgb("#787a82"), hex_rgb("#8a8c94"), hex_rgb("#686a72")], rough=182)
        if name == "crafter_top":
            t.rect(2, 2, 12, 12, hex_rgb("#4a4c54"), elev=0.38)
            for gy in (5, 9):
                for gx in range(2, 14):
                    t.px(gx, gy, hex_rgb("#2c2e34"), h=0.22)
            for gx in (5, 9):
                for gy in range(2, 14):
                    t.px(gx, gy, hex_rgb("#2c2e34"), h=0.22)
            t.rect(0, 0, 16, 2, hex_rgb("#b83a2c"), elev=0.80, em=90)
        elif name == "crafter_front":
            t.rect(3, 5, 10, 6, hex_rgb("#22242a"), elev=0.18, ao=115)
            t.rect(4, 2, 3, 2, hex_rgb("#d83828"), elev=0.85, em=150)
            t.rect(9, 2, 3, 2, hex_rgb("#d83828"), elev=0.85, em=150)
        else:
            t.rect(2, 3, 12, 10, hex_rgb("#5e6068"), elev=0.58)
            t.rect(5, 6, 6, 4, hex_rgb("#b83a2c"), elev=0.78, em=80)
    elif name == "conduit":
        for y in range(16):
            for x in range(16):
                if 3 <= x <= 12 and 3 <= y <= 12:
                    c = hex_rgb("#4cf4f4") if (5 <= x <= 10 and 5 <= y <= 10) else hex_rgb("#967a58")
                    t.px(x, y, c, a=255, h=0.92, rough=70, em=220 if (5 <= x <= 10 and 5 <= y <= 10) else 40, spec=150)
                else:
                    t.px(x, y, (0, 0, 0), a=0, h=0.0)
    elif name in ("respawn_anchor_top", "respawn_anchor_side"):
        paint_stone(t, 418, [hex_rgb("#1c1628"), hex_rgb("#2a203c"), hex_rgb("#140f1e")], rough=130)
        if name == "respawn_anchor_top":
            t.rect(2, 2, 12, 12, hex_rgb("#7c3aed"), elev=0.45, em=180)
            t.rect(4, 4, 8, 8, hex_rgb("#f5c242"), elev=0.68, em=220)
        else:
            t.rect(3, 2, 10, 4, hex_rgb("#9c58ff"), elev=0.82, em=170)
            t.rect(2, 10, 12, 4, hex_rgb("#5c28b4"), elev=0.70, em=110)
    elif name == "soul_campfire_top":
        paint_stone(t, 419, [hex_rgb("#3e2b1d"), hex_rgb("#4e3726"), hex_rgb("#2c1e14")], rough=220)
        t.rect(3, 3, 10, 10, hex_rgb("#28d8e8"), elev=0.88, em=240)
        t.rect(5, 5, 6, 6, hex_rgb("#aef8ff"), elev=0.96, em=255)
    elif name == "campfire_side":
        paint_stone(t, 4191, [hex_rgb("#5a3e28"), hex_rgb("#6c4c32"), hex_rgb("#48301e")], rough=222)
        t.rect(0, 10, 16, 4, hex_rgb("#422a18"), elev=0.76)
        t.rect(3, 6, 10, 4, hex_rgb("#e86c1c"), elev=0.84, em=190)
    elif name in ("loom_top", "loom_front", "loom_side"):
        paint_stone(t, 420, [hex_rgb("#a88656"), hex_rgb("#b89664"), hex_rgb("#967648")], rough=208)
        if name == "loom_front":
            t.rect(2, 2, 12, 9, hex_rgb("#544028"), elev=0.32)
            for x in range(3, 13, 2):
                for y in range(3, 10):
                    t.px(x, y, hex_rgb("#ebe6dc"), h=0.72)
        elif name == "loom_top":
            t.rect(2, 2, 12, 12, hex_rgb("#7c623d"), elev=0.44)
    elif name in ("cartography_top", "cartography_side"):
        paint_stone(t, 421, [hex_rgb("#5c422c"), hex_rgb("#6c4e34"), hex_rgb("#4c3624")], rough=210)
        if name == "cartography_top":
            t.rect(2, 2, 12, 12, hex_rgb("#dfd2aa"), elev=0.72, rough=218)
            t.rect(4, 4, 5, 4, hex_rgb("#64964c"), elev=0.74)
            t.rect(8, 8, 4, 4, hex_rgb("#4c82c4"), elev=0.74)
    elif name == "bell":
        for y in range(16):
            for x in range(16):
                if 3 <= x <= 12 and 2 <= y <= 13:
                    t.px(x, y, hex_rgb("#f0c438") if x < 9 else hex_rgb("#c89820"), a=255, h=0.88, rough=72, spec=165)
                else:
                    t.px(x, y, (0, 0, 0), a=0, h=0.0)
    elif name in ("cauldron_top", "cauldron_side"):
        paint_stone(t, 423, [hex_rgb("#3e4046"), hex_rgb("#4c4e56"), hex_rgb("#32343a")], rough=132)
        if name == "cauldron_top":
            t.rect(2, 2, 12, 12, hex_rgb("#1c1e24"), elev=0.18, ao=110)
        else:
            t.rect(0, 12, 16, 2, hex_rgb("#26282e"), elev=0.40)
            t.rect(4, 14, 8, 2, hex_rgb("#1e2026"), elev=0.22)
    elif name in ("composter_top", "composter_side"):
        paint_stone(t, 424, [hex_rgb("#886238"), hex_rgb("#9a7042"), hex_rgb("#76522e")], rough=215)
        if name == "composter_top":
            t.rect(2, 2, 12, 12, hex_rgb("#48341c"), elev=0.22, ao=125)
        else:
            for y in (3, 11):
                t.rect(0, y, 16, 2, hex_rgb("#5a3e22"), elev=0.82)
    elif name in ("lectern_top", "lectern_side"):
        paint_stone(t, 425, [hex_rgb("#a8824e"), hex_rgb("#b8925a"), hex_rgb("#926e40")], rough=204)
        if name == "lectern_top":
            t.rect(2, 2, 12, 12, hex_rgb("#f0ead8"), elev=0.84)
            t.rect(7, 2, 2, 12, hex_rgb("#8c3828"), elev=0.86)
    elif name in ("fletching_top", "fletching_side"):
        paint_stone(t, 426, [hex_rgb("#c8b88c"), hex_rgb("#d6c69c"), hex_rgb("#b6a67c")], rough=204)
        if name == "fletching_side":
            t.rect(3, 3, 10, 10, hex_rgb("#ece4d2"), elev=0.72)
            t.rect(6, 6, 4, 4, hex_rgb("#c8362a"), elev=0.78)
    elif name in ("blast_furnace_top", "blast_furnace_front", "blast_furnace_side"):
        paint_stone(t, 427, [hex_rgb("#52545c"), hex_rgb("#62646e"), hex_rgb("#42444c")], rough=148)
        if name == "blast_furnace_front":
            t.rect(2, 8, 12, 6, hex_rgb("#1c1c22"), elev=0.18, ao=105)
            t.rect(3, 3, 10, 3, hex_rgb("#34363e"), elev=0.45)
    elif name in ("smoker_top", "smoker_front", "smoker_side"):
        paint_stone(t, 428, [hex_rgb("#5a4430"), hex_rgb("#6c523a"), hex_rgb("#483626")], rough=200)
        if name == "smoker_front":
            t.rect(3, 6, 10, 8, hex_rgb("#1e1c1a"), elev=0.20, ao=110)
    elif name in ("jukebox_top", "note_block"):
        paint_stone(t, 429, [hex_rgb("#684232"), hex_rgb("#784e3c"), hex_rgb("#563628")], rough=196)
        if name == "jukebox_top":
            t.rect(4, 7, 8, 2, hex_rgb("#141216"), elev=0.12, ao=100)
        else:
            t.rect(3, 3, 10, 10, hex_rgb("#4e3024"), elev=0.48)
    elif name == "fire":
        for y in range(16):
            for x in range(16):
                dist = abs(x - 7.5) + max(0, 11 - y) * 0.55
                if dist < 5.5 and y >= 2:
                    c = hex_rgb("#fff278") if y > 10 else (hex_rgb("#ff9422") if y > 6 else hex_rgb("#e84214"))
                    t.px(x, y, c, a=240, h=0.9, rough=120, em=255)
                else:
                    t.px(x, y, (0, 0, 0), a=0, h=0.0)
    elif name == "concrete_powder_white":
        paint_stone(t, 432, [hex_rgb("#dcdfe2"), hex_rgb("#e8ebee"), hex_rgb("#cfd4d8")], rough=235)
    elif name == "concrete_white":
        paint_stone(t, 433, [hex_rgb("#e4e8ec"), hex_rgb("#eceff2"), hex_rgb("#dce0e4")], rough=182)
    elif name == "concrete_powder_cyan":
        paint_stone(t, 434, [hex_rgb("#248894"), hex_rgb("#2e9ca8"), hex_rgb("#1c7682")], rough=235)
    elif name == "concrete_cyan":
        paint_stone(t, 435, [hex_rgb("#187c8a"), hex_rgb("#1e8a98"), hex_rgb("#146c7a")], rough=178)
    elif name == "sign_oak":
        paint_stone(t, 436, [hex_rgb("#b08c54"), hex_rgb("#be9a60"), hex_rgb("#9c7a46")], rough=206)
        t.rect(2, 4, 12, 2, hex_rgb("#4a3620"), elev=0.42)
        t.rect(2, 8, 10, 2, hex_rgb("#4a3620"), elev=0.42)
    elif name == "item_frame":
        paint_stone(t, 437, [hex_rgb("#8c4a2c"), hex_rgb("#9c5636"), hex_rgb("#783e24")], rough=198)
        for i in range(16):
            for w in (0, 1, 14, 15):
                t.px(i, w, hex_rgb("#b08c54"), h=0.86)
                t.px(w, i, hex_rgb("#b08c54"), h=0.86)
    elif name == "armor_stand":
        for y in range(16):
            for x in range(16):
                if (6 <= x <= 9 and 2 <= y <= 14) or (3 <= x <= 12 and 4 <= y <= 6) or (4 <= x <= 11 and 14 <= y <= 15):
                    c = hex_rgb("#888a90") if y >= 14 else hex_rgb("#b69058")
                    t.px(x, y, c, a=255, h=0.78, rough=196)
                else:
                    t.px(x, y, (0, 0, 0), a=0, h=0.0)
    elif name in ("bubble_up", "bubble_down"):
        base_c = hex_rgb("#2c84d8") if name == "bubble_up" else hex_rgb("#3468b4")
        bub_c = hex_rgb("#aef4ff") if name == "bubble_up" else hex_rgb("#ffae6e")
        for y in range(16):
            for x in range(16):
                t.px(x, y, base_c, a=175, h=0.5, rough=42)
        for bx, by in ((3, 3), (10, 5), (6, 10), (12, 12), (4, 13)):
            t.rect(bx, by, 2, 2, bub_c, elev=0.92, em=110)

    else:
        raise ValueError(f"Unimplemented tile: {name}")

    return t


# ---------------------------------------------------------------------------
# Atlas Assembly, Normal Derivation & Preview Sheets
# ---------------------------------------------------------------------------

def get_tile_list():
    cmd = [
        "node", "-e",
        'import("./js/blocks.js").then(({BLOCK_DEFS})=>{const s=new Set();for(const d of Object.values(BLOCK_DEFS)){if(d&&d.textures)for(const v of Object.values(d.textures))if(v)s.add(v);}s.add("grass_side_overlay");console.log(JSON.stringify(Array.from(s)));});'
    ]
    out = subprocess.check_output(cmd, cwd=ROOT, text=True)
    return json.loads(out.strip())


def build_normal_tile(h_arr, strength=2.6):
    """Right-handed tangent-space Sobel normal map, strictly tile-wrapped & OPAQUE (A=255)."""
    out = [(128, 128, 255)] * 256
    for y in range(16):
        ym = (y - 1) % 16
        yp = (y + 1) % 16
        for x in range(16):
            xm = (x - 1) % 16
            xp = (x + 1) % 16
            tl = h_arr[ym * 16 + xm]; tc = h_arr[ym * 16 + x]; tr = h_arr[ym * 16 + xp]
            ml = h_arr[y * 16 + xm];  mr = h_arr[y * 16 + xp]
            bl = h_arr[yp * 16 + xm]; bc = h_arr[yp * 16 + x]; br = h_arr[yp * 16 + xp]
            dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl)
            dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr)
            nx = -dx * strength
            ny = dy * strength
            nz = 1.0
            ln = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
            out[y * 16 + x] = (
                c255((nx / ln * 0.5 + 0.5) * 255),
                c255((ny / ln * 0.5 + 0.5) * 255),
                c255((nz / ln * 0.5 + 0.5) * 255),
            )
    return out


def make_preview_sheet(img, names, out_path, scale=5):
    cell = TILE * scale + 18
    cols, rows = GRID, math.ceil(len(names) / GRID)
    sheet = Image.new("RGB", (cols * cell, rows * cell), (18, 20, 24))
    draw = ImageDraw.Draw(sheet)
    rgb = img.convert("RGB")
    for idx, name in enumerate(names):
        col = idx % GRID
        row = idx // GRID
        tile = rgb.crop((col * TILE, row * TILE, (col + 1) * TILE, (row + 1) * TILE))
        tile = tile.resize((TILE * scale, TILE * scale), Image.Resampling.NEAREST)
        x0 = col * cell + 9
        y0 = row * cell + 2
        sheet.paste(tile, (x0, y0))
        draw.text((x0 - 4, y0 + TILE * scale + 1), name[:11], fill=(210, 218, 228))
    sheet.save(out_path, "PNG")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview-dir", type=str, default=None)
    args = ap.parse_args()

    names = get_tile_list()
    if len(names) > GRID * GRID:
        raise RuntimeError(f"Tile count {len(names)} exceeds {GRID*GRID} atlas slots")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    albedo = Image.new("RGBA", (PX, PX), (0, 0, 0, 0))
    normal = Image.new("RGBA", (PX, PX), (128, 128, 255, 255))
    height = Image.new("RGBA", (PX, PX), (128, 128, 128, 255))
    pbr = Image.new("RGBA", (PX, PX), (218, 0, 0, 255))

    a_px = albedo.load()
    n_px = normal.load()
    h_px = height.load()
    p_px = pbr.load()

    manifest_tiles = {}
    for idx, name in enumerate(names):
        col = idx % GRID
        row = idx // GRID
        ox = col * TILE
        oy = row * TILE
        tile = generate_tile(name)
        strength = 1.6 if name in ("sand", "red_sand", "snow", "water", "glass") else (2.1 if name in ("stone", "dirt", "sandstone_side") else 2.8)
        n_arr = build_normal_tile(tile.h, strength)

        for y in range(16):
            for x in range(16):
                i = y * 16 + x
                a_px[ox + x, oy + y] = (tile.r[i], tile.g[i], tile.b[i], tile.a[i])
                nr, ng, nb = n_arr[i]
                n_px[ox + x, oy + y] = (nr, ng, nb, 255)  # ALWAYS opaque!
                hv = c255(tile.h[i] * 255)
                h_px[ox + x, oy + y] = (hv, hv, hv, 255)
                p_px[ox + x, oy + y] = (tile.rough[i], tile.em[i], tile.spec[i], tile.ao[i])

        manifest_tiles[name] = {"idx": idx, "col": col, "row": row}

    albedo.save(OUT_DIR / "atlas_albedo.png", "PNG", optimize=True)
    normal.save(OUT_DIR / "atlas_normal.png", "PNG", optimize=True)
    height.save(OUT_DIR / "atlas_height.png", "PNG", optimize=True)
    pbr.save(OUT_DIR / "atlas_pbr.png", "PNG", optimize=True)
    manifest = {
        "tileSize": TILE,
        "grid": GRID,
        "atlasPx": PX,
        "count": len(names),
        "tiles": manifest_tiles,
    }
    (OUT_DIR / "atlas_manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    sizes = {f: (OUT_DIR / f).stat().st_size for f in ("atlas_albedo.png", "atlas_normal.png", "atlas_height.png", "atlas_pbr.png", "atlas_manifest.json")}
    print(f"Built {len(names)} tiles -> {OUT_DIR}")
    for k, v in sizes.items():
        print(f"  {k:22s}: {v/1024:6.1f} KB")

    if args.preview_dir:
        pdir = Path(args.preview_dir)
        pdir.mkdir(parents=True, exist_ok=True)
        make_preview_sheet(albedo, names, pdir / "albedo_grid.png", scale=4)
        make_preview_sheet(height, names, pdir / "height_grid.png", scale=4)
        make_preview_sheet(normal, names, pdir / "normal_grid.png", scale=4)
        make_preview_sheet(pbr, names, pdir / "pbr_grid.png", scale=4)
        print(f"Wrote preview sheets -> {pdir}")


if __name__ == "__main__":
    main()
