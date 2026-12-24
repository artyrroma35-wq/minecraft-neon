#!/usr/bin/env python3
"""
Procedural glTF 2.0 binary (.glb) asset generator for Minecraft Neon.
Produces 9 articulated voxel-accurate mob & player models in assets/models/:
  pig.glb, cow.glb, sheep.glb, chicken.glb, zombie.glb,
  skeleton.glb, creeper.glb, spider.glb, player.glb

Conventions:
  - Right-handed Y-up, forward = +Z, ground = y=0.0
  - Scale: 1 Minecraft pixel = 1/16 = 0.0625 world units
  - Nearest-neighbor sampling (magFilter=9728, minFilter=9728, clamp-to-edge)
  - Separate named pivot nodes for clean runtime limb/head/wing animation
  - Author-made procedural pixel-art textures (no proprietary PNG assets)
"""

from __future__ import annotations

import base64
import io
import json
import math
import os
import struct
from typing import Dict, List, Optional, Tuple

from PIL import Image

PX = 1.0 / 16.0
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "models")


# ---------------------------------------------------------------------------
# Color & deterministic RNG helpers
# ---------------------------------------------------------------------------

def hex_rgba(h: str, a: int = 255) -> Tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def clamp_u8(v: float) -> int:
    return max(0, min(255, int(round(v))))


def shift_rgb(c: Tuple[int, int, int, int], dr: int, dg: Optional[int] = None, db: Optional[int] = None) -> Tuple[int, int, int, int]:
    if dg is None:
        dg = dr
    if db is None:
        db = dr
    return (clamp_u8(c[0] + dr), clamp_u8(c[1] + dg), clamp_u8(c[2] + db), c[3])


class RNG:
    def __init__(self, seed: int):
        self.s = seed & 0xFFFFFFFF

    def rand(self) -> float:
        self.s = (self.s * 1664525 + 1013904223) & 0xFFFFFFFF
        return self.s / 4294967296.0

    def randint(self, lo: int, hi: int) -> int:
        return lo + int(self.rand() * (hi - lo + 1))

    def choice(self, seq):
        return seq[int(self.rand() * len(seq)) % len(seq)]


class Canvas:
    def __init__(self, w: int, h: int, fill=(0, 0, 0, 0)):
        self.w = w
        self.h = h
        self.img = Image.new("RGBA", (w, h), fill)
        self.px = self.img.load()

    def set(self, x: int, y: int, col: Tuple[int, int, int, int]):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = col

    def get(self, x: int, y: int) -> Tuple[int, int, int, int]:
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[x, y]
        return (0, 0, 0, 0)

    def rect(self, x: int, y: int, w: int, h: int, col: Tuple[int, int, int, int]):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set(xx, yy, col)

    def noise_rect(self, x: int, y: int, w: int, h: int, palette: List[Tuple[int, int, int, int]], rng: RNG, weights=None):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                if weights is None:
                    c = rng.choice(palette)
                else:
                    r = rng.rand() * sum(weights)
                    acc = 0.0
                    c = palette[-1]
                    for col, wt in zip(palette, weights):
                        acc += wt
                        if r <= acc:
                            c = col
                            break
                self.set(xx, yy, c)

    def shade_jitter(self, x: int, y: int, w: int, h: int, base: Tuple[int, int, int, int], amp: int, rng: RNG):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                d = int((rng.rand() - 0.5) * 2.0 * amp)
                self.set(xx, yy, shift_rgb(base, d))

    def to_png_bytes(self) -> bytes:
        buf = io.BytesIO()
        self.img.save(buf, format="PNG", optimize=True)
        return buf.getvalue()


# ---------------------------------------------------------------------------
# Minimal box-mesh & glTF 2.0 binary (.glb) writer
# ---------------------------------------------------------------------------

def box_uv_rects(u: int, v: int, w: int, h: int, d: int) -> Dict[str, Tuple[int, int, int, int]]:
    """
    Standard Minecraft box net layout anchored at (u, v):
      Top    (+Y): (u + d,         v,     w, d)
      Bottom (-Y): (u + d + w,     v,     w, d)
      Right  (-X): (u,             v + d, d, h)
      Front  (+Z): (u + d,         v + d, w, h)
      Left   (+X): (u + d + w,     v + d, d, h)
      Back   (-Z): (u + d + w + d, v + d, w, h)
    """
    return {
        "top":    (u + d,         v,     w, d),
        "bottom": (u + d + w,     v,     w, d),
        "right":  (u,             v + d, d, h),
        "front":  (u + d,         v + d, w, h),
        "left":   (u + d + w,     v + d, d, h),
        "back":   (u + d + w + d, v + d, w, h),
    }


def make_box_geometry(
    size_px: Tuple[float, float, float],
    center_px: Tuple[float, float, float],
    uv_rects: Dict[str, Tuple[float, float, float, float]],
    tex_w: int,
    tex_h: int,
    faces: Optional[List[str]] = None,
    eps: float = 0.002,
):
    """
    Creates vertices/normals/uvs/indices for a box in local node space.
    Forward = +Z, Up = +Y, Right (mob's right side) = -X, Left = +X.
    Viewer facing the mob (looking toward -Z) sees mob's right on screen-left (-X).
    glTF UV origin is top-left: v=0 is top of PNG, v=1 is bottom.
    All face windings are strictly outward CCW.
    """
    sx, sy, sz = size_px[0] * PX * 0.5, size_px[1] * PX * 0.5, size_px[2] * PX * 0.5
    cx, cy, cz = center_px[0] * PX, center_px[1] * PX, center_px[2] * PX
    x0, x1 = cx - sx, cx + sx
    y0, y1 = cy - sy, cy + sy
    z0, z1 = cz - sz, cz + sz

    def uv_box(rect, flip_u=False, flip_v=False):
        rx, ry, rw, rh = rect
        u0 = (rx + eps) / tex_w
        u1 = (rx + rw - eps) / tex_w
        v0 = (ry + eps) / tex_h
        v1 = (ry + rh - eps) / tex_h
        if flip_u:
            u0, u1 = u1, u0
        if flip_v:
            v0, v1 = v1, v0
        return u0, v0, u1, v1

    # Quad vertex order: [BL, BR, TR, TL] viewed from outside looking at the face.
    # For outward CCW: (BL -> BR -> TR -> TL), tris = (0,1,2), (0,2,3).
    # Normal check via cross(BR - BL, TL - BL):
    defs = {
        # +Z front: looking from +Z toward origin: right is +X, left is -X, up is +Y
        "front": (
            (0.0, 0.0, 1.0),
            [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
            uv_box(uv_rects["front"]),
        ),
        # -Z back: looking from -Z toward origin: right is -X, left is +X, up is +Y
        "back": (
            (0.0, 0.0, -1.0),
            [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)],
            uv_box(uv_rects["back"]),
        ),
        # +X left side of mob: looking from +X toward origin: right is -Z, left is +Z, up is +Y
        "left": (
            (1.0, 0.0, 0.0),
            [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)],
            uv_box(uv_rects["left"]),
        ),
        # -X right side of mob: looking from -X toward origin: right is +Z, left is -Z, up is +Y
        "right": (
            (-1.0, 0.0, 0.0),
            [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)],
            uv_box(uv_rects["right"]),
        ),
        # +Y top: looking from +Y down: toward front (+Z) is bottom of texture (v1), back (-Z) is top (v0)
        "top": (
            (0.0, 1.0, 0.0),
            [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)],
            uv_box(uv_rects["top"]),
        ),
        # -Y bottom: looking from -Y up: right is +X, up is +Z
        "bottom": (
            (0.0, -1.0, 0.0),
            [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)],
            uv_box(uv_rects["bottom"]),
        ),
    }

    pos: List[float] = []
    nrm: List[float] = []
    uvs: List[float] = []
    idx: List[int] = []
    face_list = faces if faces is not None else ["front", "back", "left", "right", "top", "bottom"]

    for fname in face_list:
        normal, quad, (u0, v0, u1, v1) = defs[fname]
        base = len(pos) // 3
        # BL -> (u0, v1), BR -> (u1, v1), TR -> (u1, v0), TL -> (u0, v0)
        q_uv = [(u0, v1), (u1, v1), (u1, v0), (u0, v0)]
        for (vx, vy, vz), (tu, tv) in zip(quad, q_uv):
            pos.extend((vx, vy, vz))
            nrm.extend(normal)
            uvs.extend((tu, tv))
        idx.extend((base, base + 1, base + 2, base, base + 2, base + 3))

    return pos, nrm, uvs, idx


class MeshBuilder:
    def __init__(self, tex_w: int, tex_h: int):
        self.tex_w = tex_w
        self.tex_h = tex_h
        self.pos: List[float] = []
        self.nrm: List[float] = []
        self.uvs: List[float] = []
        self.idx: List[int] = []

    def add_box(
        self,
        size_px: Tuple[float, float, float],
        center_px: Tuple[float, float, float],
        uv_rects: Dict[str, Tuple[float, float, float, float]],
        faces: Optional[List[str]] = None,
        eps: float = 0.002,
    ):
        p, n, u, i = make_box_geometry(size_px, center_px, uv_rects, self.tex_w, self.tex_h, faces=faces, eps=eps)
        base = len(self.pos) // 3
        self.pos.extend(p)
        self.nrm.extend(n)
        self.uvs.extend(u)
        self.idx.extend(k + base for k in i)

    def add_mc_box(
        self,
        size_px: Tuple[float, float, float],
        center_px: Tuple[float, float, float],
        u: int, v: int,
        tex_size_px: Optional[Tuple[int, int, int]] = None,
        faces: Optional[List[str]] = None,
        inflate_px: float = 0.0,
    ):
        if tex_size_px is None:
            tw, th, td = int(round(size_px[0])), int(round(size_px[1])), int(round(size_px[2]))
        else:
            tw, th, td = tex_size_px
        sx, sy, sz = size_px[0] + inflate_px * 2, size_px[1] + inflate_px * 2, size_px[2] + inflate_px * 2
        rects = box_uv_rects(u, v, tw, th, td)
        self.add_box((sx, sy, sz), center_px, rects, faces=faces)

    def add_flat_box(
        self,
        size_px: Tuple[float, float, float],
        center_px: Tuple[float, float, float],
        rect: Tuple[int, int, int, int],
        faces: Optional[List[str]] = None,
    ):
        rects = {k: rect for k in ("front", "back", "left", "right", "top", "bottom")}
        self.add_box(size_px, center_px, rects, faces=faces)

    def add_plane_y(
        self,
        w_px: float,
        d_px: float,
        center_px: Tuple[float, float, float],
        rect: Tuple[int, int, int, int],
        double_sided: bool = True,
        eps: float = 0.002,
    ):
        cx, cy, cz = center_px[0] * PX, center_px[1] * PX, center_px[2] * PX
        hw, hd = w_px * PX * 0.5, d_px * PX * 0.5
        rx, ry, rw, rh = rect
        u0 = (rx + eps) / self.tex_w
        u1 = (rx + rw - eps) / self.tex_w
        v0 = (ry + eps) / self.tex_h
        v1 = (ry + rh - eps) / self.tex_h
        # Top face (+Y)
        base = len(self.pos) // 3
        self.pos.extend([cx - hw, cy, cz + hd, cx + hw, cy, cz + hd, cx + hw, cy, cz - hd, cx - hw, cy, cz - hd])
        self.nrm.extend([0, 1, 0] * 4)
        self.uvs.extend([u0, v1, u1, v1, u1, v0, u0, v0])
        self.idx.extend([base, base + 1, base + 2, base, base + 2, base + 3])
        if double_sided:
            base2 = len(self.pos) // 3
            self.pos.extend([cx - hw, cy, cz - hd, cx + hw, cy, cz - hd, cx + hw, cy, cz + hd, cx - hw, cy, cz + hd])
            self.nrm.extend([0, -1, 0] * 4)
            self.uvs.extend([u0, v0, u1, v0, u1, v1, u0, v1])
            self.idx.extend([base2, base2 + 1, base2 + 2, base2, base2 + 2, base2 + 3])


class GlbNode:
    def __init__(self, name: str, translation_px=(0.0, 0.0, 0.0), rotation_quat=None, primitives=None):
        self.name = name
        self.translation = (translation_px[0] * PX, translation_px[1] * PX, translation_px[2] * PX)
        self.rotation = rotation_quat  # (x, y, z, w) or None
        # list of (MeshBuilder, mat_index)
        self.primitives: List[Tuple[MeshBuilder, int]] = primitives if primitives else []
        self.children: List[GlbNode] = []

    def add_child(self, node: "GlbNode") -> "GlbNode":
        self.children.append(node)
        return node


def euler_xyz_to_quat(rx: float, ry: float, rz: float) -> Tuple[float, float, float, float]:
    cx, sx = math.cos(rx * 0.5), math.sin(rx * 0.5)
    cy, sy = math.cos(ry * 0.5), math.sin(ry * 0.5)
    cz, sz = math.cos(rz * 0.5), math.sin(rz * 0.5)
    w = cx * cy * cz - sx * sy * sz
    x = sx * cy * cz + cx * sy * sz
    y = cx * sy * cz - sx * cy * sz
    z = cx * cy * sz + sx * sy * cz
    return (x, y, z, w)


class GlbBuilder:
    def __init__(self, name: str):
        self.name = name
        self.images_bytes: List[bytes] = []
        self.materials: List[dict] = []
        self.root_nodes: List[GlbNode] = []

    def add_image(self, png_bytes: bytes) -> int:
        idx = len(self.images_bytes)
        self.images_bytes.append(png_bytes)
        return idx

    def add_material(
        self,
        name: str,
        base_image_idx: Optional[int],
        emissive_image_idx: Optional[int] = None,
        emissive_factor=(1.0, 1.0, 1.0),
        base_color_factor=None,
        alpha_mode: Optional[str] = None,
        alpha_cutoff: float = 0.5,
        double_sided: bool = False,
        roughness: float = 0.92,
    ) -> int:
        pbr = {
            "metallicFactor": 0.0,
            "roughnessFactor": roughness,
        }
        if base_image_idx is not None:
            pbr["baseColorTexture"] = {"index": base_image_idx}
        if base_color_factor is not None:
            pbr["baseColorFactor"] = list(base_color_factor)
        mat = {
            "name": name,
            "pbrMetallicRoughness": pbr,
        }
        if emissive_image_idx is not None:
            mat["emissiveTexture"] = {"index": emissive_image_idx}
            mat["emissiveFactor"] = list(emissive_factor)
        if alpha_mode:
            mat["alphaMode"] = alpha_mode
            if alpha_mode == "MASK":
                mat["alphaCutoff"] = alpha_cutoff
        if double_sided:
            mat["doubleSided"] = True
        idx = len(self.materials)
        self.materials.append(mat)
        return idx

    def add_root(self, node: GlbNode) -> GlbNode:
        self.root_nodes.append(node)
        return node

    def write(self, filepath: str):
        bin_buf = bytearray()
        buffer_views: List[dict] = []
        accessors: List[dict] = []
        images: List[dict] = []
        textures: List[dict] = []
        meshes: List[dict] = []
        nodes: List[dict] = []

        def align4(pad_byte: bytes = b"\x00"):
            rem = len(bin_buf) % 4
            if rem:
                bin_buf.extend(pad_byte * (4 - rem))

        def add_view(data: bytes, target: Optional[int] = None) -> int:
            align4()
            offset = len(bin_buf)
            bin_buf.extend(data)
            bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
            if target is not None:
                bv["target"] = target
            idx = len(buffer_views)
            buffer_views.append(bv)
            return idx

        def add_accessor_f32(values: List[float], acc_type: str, comps: int, compute_minmax=False) -> int:
            raw = struct.pack(f"<{len(values)}f", *values)
            bv = add_view(raw, target=34962)  # ARRAY_BUFFER
            count = len(values) // comps
            acc = {
                "bufferView": bv,
                "componentType": 5126,  # FLOAT
                "count": count,
                "type": acc_type,
            }
            if compute_minmax and count > 0:
                mins = [min(values[i * comps + c] for i in range(count)) for c in range(comps)]
                maxs = [max(values[i * comps + c] for i in range(count)) for c in range(comps)]
                acc["min"] = [round(v, 6) for v in mins]
                acc["max"] = [round(v, 6) for v in maxs]
            idx = len(accessors)
            accessors.append(acc)
            return idx

        def add_accessor_u16(values: List[int]) -> int:
            raw = struct.pack(f"<{len(values)}H", *values)
            bv = add_view(raw, target=34963)  # ELEMENT_ARRAY_BUFFER
            acc = {
                "bufferView": bv,
                "componentType": 5123,  # UNSIGNED_SHORT
                "count": len(values),
                "type": "SCALAR",
                "min": [min(values)],
                "max": [max(values)],
            }
            idx = len(accessors)
            accessors.append(acc)
            return idx

        for i, png in enumerate(self.images_bytes):
            bv = add_view(png)
            images.append({"bufferView": bv, "mimeType": "image/png", "name": f"{self.name}_img_{i}"})
            textures.append({"sampler": 0, "source": i})

        def visit_node(n: GlbNode) -> int:
            nd: dict = {"name": n.name}
            if n.translation != (0.0, 0.0, 0.0):
                nd["translation"] = [round(v, 6) for v in n.translation]
            if n.rotation is not None:
                nd["rotation"] = [round(v, 6) for v in n.rotation]
            if n.primitives:
                gl_prims = []
                for mb, mat_idx in n.primitives:
                    if not mb.idx:
                        continue
                    p_acc = add_accessor_f32(mb.pos, "VEC3", 3, compute_minmax=True)
                    n_acc = add_accessor_f32(mb.nrm, "VEC3", 3)
                    u_acc = add_accessor_f32(mb.uvs, "VEC2", 2)
                    i_acc = add_accessor_u16(mb.idx)
                    gl_prims.append({
                        "attributes": {"POSITION": p_acc, "NORMAL": n_acc, "TEXCOORD_0": u_acc},
                        "indices": i_acc,
                        "material": mat_idx,
                    })
                if gl_prims:
                    m_idx = len(meshes)
                    meshes.append({"name": f"{n.name}_mesh", "primitives": gl_prims})
                    nd["mesh"] = m_idx
            child_ids = [visit_node(ch) for ch in n.children]
            if child_ids:
                nd["children"] = child_ids
            node_idx = len(nodes)
            nodes.append(nd)
            return node_idx

        scene_roots = [visit_node(rn) for rn in self.root_nodes]
        align4(b"\x00")

        gltf = {
            "asset": {"version": "2.0", "generator": "minecraft-neon generate_mob_glbs.py"},
            "scene": 0,
            "scenes": [{"name": self.name, "nodes": scene_roots}],
            "nodes": nodes,
            "meshes": meshes,
            "materials": self.materials,
            "textures": textures,
            "images": images,
            "samplers": [{
                "magFilter": 9728,  # NEAREST
                "minFilter": 9728,  # NEAREST
                "wrapS": 33071,     # CLAMP_TO_EDGE
                "wrapT": 33071,
            }],
            "accessors": accessors,
            "bufferViews": buffer_views,
            "buffers": [{"byteLength": len(bin_buf)}],
        }

        json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        json_pad = (4 - (len(json_bytes) % 4)) % 4
        json_bytes += b" " * json_pad

        total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        with open(filepath, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, total_len))
            f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
            f.write(json_bytes)
            f.write(struct.pack("<II", len(bin_buf), 0x004E4942))
            f.write(bin_buf)


# ---------------------------------------------------------------------------
# Painting utilities for Minecraft box nets
# ---------------------------------------------------------------------------

def paint_box_net(cv: Canvas, u: int, v: int, w: int, h: int, d: int, palette: List[Tuple[int, int, int, int]], rng: RNG, face_tint=None, weights=None):
    rects = box_uv_rects(u, v, w, h, d)
    for fname, (rx, ry, rw, rh) in rects.items():
        tint = face_tint.get(fname, (0, 0, 0)) if face_tint else (0, 0, 0)
        pal = [shift_rgb(c, tint[0], tint[1], tint[2]) for c in palette]
        cv.noise_rect(rx, ry, rw, rh, pal, rng, weights=weights)
    return rects


# ---------------------------------------------------------------------------
# 1. PIG (64x32) — matching 01_pig_temperate.png
# ---------------------------------------------------------------------------

def build_pig(out_path: str):
    W, H = 64, 32
    cv = Canvas(W, H)
    rng = RNG(101)
    skin = [
        hex_rgba("#f4aeb2"),
        hex_rgba("#ef9fa5"),
        hex_rgba("#e8939a"),
        hex_rgba("#f6babd"),
        hex_rgba("#dd858d"),
    ]
    wts = [3, 3, 2, 1.8, 1.2]
    # Subtle warm top, slightly shaded belly/sides (official JE3 pig look)
    tint = {
        "top": (6, 4, 4),
        "front": (2, 0, 0),
        "back": (-6, -8, -8),
        "left": (-10, -12, -12),
        "right": (-10, -12, -12),
        "bottom": (-18, -20, -20),
    }

    # Body: 10w x 8h x 16d at UV (28, 8) -> right (28..44), front (44..54), left (54..70 -> wrap!).
    # Use clean non-overlapping UV layout in 64x32:
    # Body (10x8x16): u=10, v=12? Width = 10+16+10+16 = 52 <= 64, Height = 16+8 = 24 <= 32!
    b_rects = paint_box_net(cv, 0, 8, 10, 8, 16, skin, rng, tint, wts)
    # Subtle longitudinal muscle streaks on back (like official JE3 pig top!)
    tx, ty, tw, td = b_rects["top"]
    for yy in range(ty + 1, ty + td - 1):
        cv.set(tx + 2, yy, hex_rgba("#e9959c"))
        cv.set(tx + 7, yy, hex_rgba("#e9959c"))
        if yy % 3 != 0:
            cv.set(tx + 4, yy, hex_rgba("#f8c1c4"))
            cv.set(tx + 5, yy, hex_rgba("#f3aeb2"))
    # Darker rosy rump & subtle tail pixel curl on back face
    bx, by, bw, bh = b_rects["back"]
    cv.rect(bx + 4, by + 2, 2, 1, hex_rgba("#d97e86"))
    cv.set(bx + 5, by + 3, hex_rgba("#c86b74"))
    cv.set(bx + 4, by + 4, hex_rgba("#d97e86"))

    # Head (8x8x8) at UV (0, 0) -> width = 32, height = 16 (wait overlaps y=8..16!).
    # Let's use 64x64 for super clean non-overlapping UVs on every mob (still tiny ~1 KB PNG!).
    cv = Canvas(64, 64)
    b_rects = paint_box_net(cv, 0, 18, 10, 8, 16, skin, rng, tint, wts)
    tx, ty, tw, td = b_rects["top"]
    for yy in range(ty + 1, ty + td - 1):
        cv.set(tx + 2, yy, hex_rgba("#e79299"))
        cv.set(tx + 7, yy, hex_rgba("#e79299"))
        if yy % 3 != 0:
            cv.set(tx + 4, yy, hex_rgba("#f8c2c5"))
            cv.set(tx + 5, yy, hex_rgba("#f2acb1"))
    # Warm shaded creases under flank
    for sname in ("left", "right"):
        sx, sy, sw, sh = b_rects[sname]
        for xx in range(sx, sx + sw):
            cv.set(xx, sy + sh - 1, shift_rgb(cv.get(xx, sy + sh - 1), -14, -18, -18))
            if (xx - sx) in (2, 3, 12, 13):
                cv.set(xx, sy + sh - 2, shift_rgb(cv.get(xx, sy + sh - 2), -10, -14, -14))
    # Subtle rear shading + tail
    bx, by, bw, bh = b_rects["back"]
    cv.rect(bx + 4, by + 2, 2, 1, hex_rgba("#cd7078"))
    cv.set(bx + 5, by + 3, hex_rgba("#bf6169"))

    # Head (8x8x8) at UV (0, 0)
    h_rects = paint_box_net(cv, 0, 0, 8, 8, 8, skin, rng, tint, wts)
    # Subtle warm forehead highlight & cheeks + darker eye socket contrast (JE3 pig)
    htx, hty, _, _ = h_rects["top"]
    cv.rect(htx + 2, hty + 2, 4, 4, hex_rgba("#f7bec1"))
    cv.set(htx + 3, hty + 3, hex_rgba("#f9c9cb"))
    # Ears hint on left/right sides near back-top
    for sname in ("left", "right"):
        sx, sy, sw, sh = h_rects[sname]
        cv.rect(sx + 1, sy + 2, 2, 3, hex_rgba("#c96b73"))
        cv.set(sx + 2, sy + 3, hex_rgba("#b55861"))
    # Eyes on outer edges of front face (authentic Pig JE3: row y=3, cols 0..1 and 6..7)
    fx, fy, fw, fh = h_rects["front"]
    cv.set(fx + 0, fy + 3, hex_rgba("#181313"))
    cv.set(fx + 1, fy + 3, hex_rgba("#f4f2f2"))
    cv.set(fx + 6, fy + 3, hex_rgba("#f4f2f2"))
    cv.set(fx + 7, fy + 3, hex_rgba("#181313"))
    # Slight darker brow pixel right above sclera (matching 01_pig_temperate.png)
    cv.set(fx + 0, fy + 2, hex_rgba("#df8c93"))
    cv.set(fx + 7, fy + 2, hex_rgba("#df8c93"))
    # Rosy shadow right under snout area
    cv.rect(fx + 2, fy + 6, 4, 2, hex_rgba("#dc8289"))

    # Snout (4x3x1) at UV (36, 0)
    sn_rects = paint_box_net(cv, 36, 0, 4, 3, 1, [hex_rgba("#f09aa1"), hex_rgba("#e58a92"), hex_rgba("#f5aeb4")], rng)
    sfx, sfy, _, _ = sn_rects["front"]
    cv.rect(sfx, sfy, 4, 3, hex_rgba("#e98f97"))
    cv.rect(sfx, sfy, 4, 1, hex_rgba("#f3a7ad"))
    cv.set(sfx + 0, sfy + 1, hex_rgba("#6e2c32"))
    cv.set(sfx + 3, sfy + 1, hex_rgba("#6e2c32"))
    cv.rect(sfx + 1, sfy + 2, 2, 1, hex_rgba("#dc7e86"))

    # Legs (4x6x4) at UV (0, 44)
    l_rects = paint_box_net(cv, 0, 44, 4, 6, 4, skin, rng, tint, wts)
    # Dark brown-burgundy split hooves on bottom row of front/back/sides (seen in 01_pig_temperate.png)
    for fname in ("front", "back", "left", "right"):
        lx, ly, lw, lh = l_rects[fname]
        cv.rect(lx, ly + lh - 1, lw, 1, hex_rgba("#df8d94"))
    lfx, lfy, _, _ = l_rects["front"]
    cv.set(lfx + 0, lfy + 5, hex_rgba("#6a3b3e"))
    cv.set(lfx + 3, lfy + 5, hex_rgba("#6a3b3e"))
    cv.set(lfx + 1, lfy + 5, hex_rgba("#e8979e"))
    cv.set(lfx + 2, lfy + 5, hex_rgba("#e8979e"))
    # Top shadow where leg tucks under torso
    for fname in ("front", "back", "left", "right"):
        lx, ly, lw, lh = l_rects[fname]
        for xx in range(lx, lx + lw):
            cv.set(xx, ly, shift_rgb(cv.get(xx, ly), -14, -18, -18))

    # Build hierarchy (matches 01_pig_temperate.png: chunky body, head slightly overlapped, protruding snout)
    body_mb = MeshBuilder(64, 64)
    body_mb.add_box((10, 8, 16), (0, 10, 0), b_rects)

    head_mb = MeshBuilder(64, 64)
    head_mb.add_box((8, 8, 8), (0, 0, 2), h_rects)
    head_mb.add_box((4, 3, 1), (0, -1.5, 6.5), sn_rects)

    leg_mb = MeshBuilder(64, 64)
    leg_mb.add_box((4, 6, 4), (0, -3, 0), l_rects)

    g = GlbBuilder("pig")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("pig_mat", img)

    root = g.add_root(GlbNode("PigRoot"))
    root.add_child(GlbNode("Body", primitives=[(body_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 12, 6), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("LegFLPivot", translation_px=(3, 6, 5), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegFRPivot", translation_px=(-3, 6, 5), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegBLPivot", translation_px=(3, 6, -5), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegBRPivot", translation_px=(-3, 6, -5), primitives=[(leg_mb, mat)]))
    g.write(out_path)


# ---------------------------------------------------------------------------
# 2. COW (64x64) — matching 04_cow_je7.png & 05_cow_temperate.png
# ---------------------------------------------------------------------------

def build_cow(out_path: str):
    W, H = 64, 64
    cv = Canvas(W, H)
    rng = RNG(202)
    brown = [
        hex_rgba("#48372b"),
        hex_rgba("#3e2e23"),
        hex_rgba("#523e30"),
        hex_rgba("#36281e"),
    ]
    white = [hex_rgba("#c8c6c2"), hex_rgba("#b5b3ae"), hex_rgba("#d5d3cf")]
    hoof = hex_rgba("#1e1b18")
    tint = {"top": (8, 6, 4), "bottom": (-12, -10, -8)}

    # Body: 12x10x18 at UV (0, 16) -> w=60, h=28 (16..44)
    b_rects = paint_box_net(cv, 0, 16, 12, 10, 18, brown, rng, tint)
    # Iconic asymmetric cream-grey blotches across top, sides, front, back (04_cow_je7.png)
    tx, ty, _, _ = b_rects["top"]
    cv.noise_rect(tx + 2, ty + 3, 6, 7, white, rng)
    cv.noise_rect(tx + 4, ty + 1, 4, 3, white, rng)
    cv.noise_rect(tx + 0, ty + 11, 5, 5, white, rng)
    cv.noise_rect(tx + 7, ty + 12, 5, 6, white, rng)
    # Left & Right flanks
    lx, ly, _, _ = b_rects["left"]
    cv.noise_rect(lx + 2, ly + 1, 6, 5, white, rng)
    cv.noise_rect(lx + 3, ly + 4, 4, 4, white, rng)
    cv.noise_rect(lx + 11, ly + 2, 5, 6, white, rng)
    cv.noise_rect(lx + 12, ly + 6, 3, 3, white, rng)
    rx, ry, _, _ = b_rects["right"]
    cv.noise_rect(rx + 1, ry + 2, 5, 6, white, rng)
    cv.noise_rect(rx + 9, ry + 0, 6, 5, white, rng)
    cv.noise_rect(rx + 11, ry + 4, 5, 4, white, rng)
    # Front chest patch
    fx, fy, _, _ = b_rects["front"]
    cv.noise_rect(fx + 2, fy + 4, 5, 4, white, rng)
    cv.noise_rect(fx + 6, fy + 6, 4, 3, white, rng)
    # Back rump patch
    bx, by, _, _ = b_rects["back"]
    cv.noise_rect(bx + 1, by + 1, 5, 5, white, rng)
    cv.noise_rect(bx + 7, by + 4, 4, 4, white, rng)

    # Head: 8x8x6 at UV (0, 0) -> w=28, h=14
    h_rects = paint_box_net(cv, 0, 0, 8, 8, 6, brown, rng, tint)
    # White blaze on forehead & top (04_cow_je7.png)
    htx, hty, _, _ = h_rects["top"]
    cv.noise_rect(htx + 2, hty + 2, 4, 4, white, rng)
    hfx, hfy, _, _ = h_rects["front"]
    cv.noise_rect(hfx + 2, hfy + 0, 4, 2, white, rng)
    cv.noise_rect(hfx + 3, hfy + 2, 2, 3, white, rng)
    # Pink inner ear flecks on left & right sides (04_cow_je7.png)
    for sname in ("left", "right"):
        sx, sy, _, _ = h_rects[sname]
        cv.rect(sx + 2, sy + 1, 2, 2, hex_rgba("#b07f7d"))
        cv.set(sx + 3, sy + 2, hex_rgba("#8c5e5c"))
    # Authentic JE7 cow eyes: 2x1 row y=3 -> outer black pupil, inner white sclera
    # White blaze stops above/between eyes so eyes read crystal-clear!
    cv.set(hfx + 0, hfy + 3, hex_rgba("#141210"))
    cv.set(hfx + 1, hfy + 3, hex_rgba("#f0eeeb"))
    cv.set(hfx + 6, hfy + 3, hex_rgba("#f0eeeb"))
    cv.set(hfx + 7, hfy + 3, hex_rgba("#141210"))
    # Extra lower brown brow directly beneath eyes so they match Cow JE7 cleanly
    cv.set(hfx + 0, hfy + 4, hex_rgba("#2f231b"))
    cv.set(hfx + 1, hfy + 4, hex_rgba("#382a20"))
    cv.set(hfx + 6, hfy + 4, hex_rgba("#382a20"))
    cv.set(hfx + 7, hfy + 4, hex_rgba("#2f231b"))
    # Taupe-grey lower jaw framing snout
    cv.rect(hfx + 1, hfy + 5, 6, 3, hex_rgba("#52453c"))

    # Protruding Snout: 6x3x1 at UV (32, 0) (new JE7 cow feature!)
    sn_rects = paint_box_net(cv, 32, 0, 6, 3, 1, [hex_rgba("#9c9a96"), hex_rgba("#8a8884"), hex_rgba("#adaba6")], rng)
    sfx, sfy, _, _ = sn_rects["front"]
    cv.rect(sfx, sfy, 6, 3, hex_rgba("#8c8a86"))
    cv.rect(sfx + 1, sfy, 4, 1, hex_rgba("#b4b2ad"))
    cv.rect(sfx + 1, sfy + 1, 1, 1, hex_rgba("#1f1d1b"))
    cv.rect(sfx + 4, sfy + 1, 1, 1, hex_rgba("#1f1d1b"))
    cv.rect(sfx + 1, sfy + 2, 4, 1, hex_rgba("#5f5d5a"))

    # Horns: 1x3x1 at UV (48, 0) — warm dark grey-brown horn like Cow JE7
    hn_rects = paint_box_net(cv, 48, 0, 1, 3, 1, [hex_rgba("#6e6961"), hex_rgba("#59554e"), hex_rgba("#858077")], rng)

    # Udder: 4x1x6 at UV (20, 46)
    ud_rects = paint_box_net(cv, 20, 46, 4, 1, 6, [hex_rgba("#e2aeb2"), hex_rgba("#d2989e")], rng)
    ux, uy, _, _ = ud_rects["bottom"]
    cv.set(ux + 0, uy + 1, hex_rgba("#b66c74"))
    cv.set(ux + 3, uy + 1, hex_rgba("#b66c74"))
    cv.set(ux + 0, uy + 4, hex_rgba("#b66c74"))
    cv.set(ux + 3, uy + 4, hex_rgba("#b66c74"))

    # Legs: 4x12x4 at UV (0, 46)
    l_rects = paint_box_net(cv, 0, 46, 4, 12, 4, brown, rng, tint)
    for fname in ("front", "left", "right", "back"):
        lx, ly, lw, lh = l_rects[fname]
        # White patches down legs
        if fname in ("front", "left"):
            cv.noise_rect(lx + 1, ly + 3, 2, 4, white, rng)
        # Charcoal hooves on bottom 2px
        cv.rect(lx, ly + lh - 2, lw, 2, hoof)
        cv.set(lx + 1, ly + lh - 2, hex_rgba("#2b2723"))

    body_mb = MeshBuilder(64, 64)
    body_mb.add_box((12, 10, 18), (0, 17, 0), b_rects)
    body_mb.add_box((4, 1, 6), (0, 11.5, -4), ud_rects)

    head_mb = MeshBuilder(64, 64)
    head_mb.add_box((8, 8, 6), (0, 0, 3), h_rects)
    head_mb.add_box((6, 3, 1), (0, -2.0, 6.5), sn_rects)
    # Horns tucked right on top outer corners of skull (matching 04_cow_je7.png!)
    head_mb.add_box((1, 3, 1), (4.5, 3.6, 2.5), hn_rects)
    head_mb.add_box((1, 3, 1), (-4.5, 3.6, 2.5), hn_rects)

    leg_mb = MeshBuilder(64, 64)
    leg_mb.add_box((4, 12, 4), (0, -6, 0), l_rects)

    g = GlbBuilder("cow")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("cow_mat", img)

    root = g.add_root(GlbNode("CowRoot"))
    root.add_child(GlbNode("Body", primitives=[(body_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 20, 8), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("LegFLPivot", translation_px=(4, 12, 7), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegFRPivot", translation_px=(-4, 12, 7), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegBLPivot", translation_px=(4, 12, -7), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegBRPivot", translation_px=(-4, 12, -7), primitives=[(leg_mb, mat)]))
    g.write(out_path)


# ---------------------------------------------------------------------------
# 3. SHEEP (64x64) — matching 07_sheep_white.png
# ---------------------------------------------------------------------------

def build_sheep(out_path: str):
    W, H = 64, 64
    cv = Canvas(W, H)
    rng = RNG(303)
    wool = [
        hex_rgba("#f4f4f1"),
        hex_rgba("#ecebe7"),
        hex_rgba("#e2e1dc"),
        hex_rgba("#fafaf8"),
        hex_rgba("#d7d6d0"),
    ]
    wool_wts = [4, 3, 2, 3, 1.5]
    skin = [
        hex_rgba("#b89d86"),
        hex_rgba("#aa8f79"),
        hex_rgba("#c4aa94"),
        hex_rgba("#9c826c"),
    ]
    tint_wool = {"top": (4, 4, 4), "bottom": (-18, -18, -18), "left": (-6, -6, -6), "right": (-6, -6, -6), "back": (-8, -8, -8)}
    tint_skin = {"bottom": (-12, -10, -8)}

    # Outer Wool Body: 12x10x18 at UV (0, 20)
    wb_rects = paint_box_net(cv, 0, 20, 12, 10, 18, wool, rng, tint_wool, wool_wts)
    # Soft curly fleece cluster bumps along flanks/top
    for fname in ("top", "left", "right", "front", "back"):
        fx, fy, fw, fh = wb_rects[fname]
        for _ in range(max(3, (fw * fh) // 18)):
            cx = fx + rng.randint(0, max(0, fw - 2))
            cy = fy + rng.randint(0, max(0, fh - 2))
            cv.rect(cx, cy, 2, 2, shift_rgb(hex_rgba("#e9e8e3"), -10 if fname != "top" else -4))

    # Inner Head Face: 6x6x8 at UV (0, 0)
    hf_rects = paint_box_net(cv, 0, 0, 6, 6, 8, skin, rng, tint_skin)
    fx, fy, _, _ = hf_rects["front"]
    # Official Sheep JE5 face: outer eyes (black outer, white inner) + pink mouth/nose!
    cv.set(fx + 0, fy + 2, hex_rgba("#141210"))
    cv.set(fx + 1, fy + 2, hex_rgba("#f0eeeb"))
    cv.set(fx + 4, fy + 2, hex_rgba("#f0eeeb"))
    cv.set(fx + 5, fy + 2, hex_rgba("#141210"))
    # Pink nose/snout patch centered on rows 4..5
    cv.rect(fx + 2, fy + 4, 2, 2, hex_rgba("#e6a2a8"))
    cv.rect(fx + 2, fy + 4, 2, 1, hex_rgba("#ecafb4"))
    cv.set(fx + 0, fy + 0, hex_rgba("#f0efeb"))  # slight wool fringe
    cv.set(fx + 5, fy + 0, hex_rgba("#f0efeb"))

    # Outer Head Wool Hood: 8x8x6 at UV (30, 0)
    wh_rects = paint_box_net(cv, 30, 0, 8, 8, 6, wool, rng, tint_wool, wool_wts)
    # Keep wool hood textures completely solid & opaque on top/sides/back/bangs (no accidental alpha holes!)

    # Legs inner beige: 4x12x4 at UV (0, 48)
    l_rects = paint_box_net(cv, 0, 48, 4, 12, 4, skin, rng, tint_skin)
    for fname in ("front", "back", "left", "right"):
        lx, ly, lw, lh = l_rects[fname]
        cv.rect(lx, ly + lh - 2, lw, 2, hex_rgba("#463930"))
        cv.rect(lx, ly + lh - 1, lw, 1, hex_rgba("#2f261f"))

    # Leg Wool Cuffs (upper half): 5x6x5 (approx 4x6x4 tex) at UV (20, 48)
    lc_rects = paint_box_net(cv, 20, 48, 4, 6, 4, wool, rng, tint_wool, wool_wts)

    body_mb = MeshBuilder(64, 64)
    body_mb.add_box((12, 10, 18), (0, 15, 0), wb_rects)

    head_mb = MeshBuilder(64, 64)
    head_mb.add_box((6, 6, 8), (0, 0, 2.0), hf_rects)
    # Outer wool hood wrapping back/top/sides — use box_uv_rects cleanly without stray bangs edge
    head_mb.add_box((7.8, 7.8, 6.2), (0, 0.25, 0.8), wh_rects, faces=["top", "bottom", "left", "right", "back"])
    # Solid wool bangs & cheek frame flush against outer rim (zero gap, matches 07_sheep_white.png)
    bang_rects = {k: wh_rects["top"] for k in ("front", "back", "top", "left", "right", "bottom")}
    head_mb.add_box((7.8, 1.5, 1.8), (0, 3.35, 4.6), bang_rects, faces=["front", "top", "left", "right", "bottom"])
    side_rects = {k: wh_rects["left"] for k in ("front", "back", "top", "left", "right", "bottom")}
    head_mb.add_box((1.0, 5.2, 1.8), (3.4, -0.05, 4.6), side_rects, faces=["front", "left", "bottom"])
    head_mb.add_box((1.0, 5.2, 1.8), (-3.4, -0.05, 4.6), side_rects, faces=["front", "right", "bottom"])

    leg_mb = MeshBuilder(64, 64)
    leg_mb.add_box((4, 12, 4), (0, -6, 0), l_rects)
    leg_mb.add_box((5.1, 6.2, 5.1), (0, -2.9, 0), lc_rects)

    g = GlbBuilder("sheep")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("sheep_mat", img)

    root = g.add_root(GlbNode("SheepRoot"))
    root.add_child(GlbNode("Body", primitives=[(body_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 18, 8), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("LegFLPivot", translation_px=(3, 12, 6), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegFRPivot", translation_px=(-3, 12, 6), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegBLPivot", translation_px=(3, 12, -6), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegBRPivot", translation_px=(-3, 12, -6), primitives=[(leg_mb, mat)]))
    g.write(out_path)


# ---------------------------------------------------------------------------
# 4. CHICKEN (64x64) — matching 08_chicken.png
# ---------------------------------------------------------------------------

def build_chicken(out_path: str):
    W, H = 64, 64
    cv = Canvas(W, H)
    rng = RNG(404)
    feathers = [
        hex_rgba("#f8f8f6"),
        hex_rgba("#efefef"),
        hex_rgba("#e4e4e0"),
        hex_rgba("#ffffff"),
    ]
    tint_f = {"top": (4, 4, 4), "bottom": (-22, -22, -22), "left": (-10, -10, -10), "right": (-10, -10, -10), "back": (-14, -14, -14)}

    # Body: 6x6x8 at UV (0, 16)
    b_rects = paint_box_net(cv, 0, 16, 6, 6, 8, feathers, rng, tint_f)
    # Soft belly feathers shading
    for fname in ("left", "right"):
        lx, ly, lw, lh = b_rects[fname]
        cv.rect(lx, ly + lh - 1, lw, 1, hex_rgba("#d5d5d0"))

    # Head: 4x6x3 at UV (0, 0)
    h_rects = paint_box_net(cv, 0, 0, 4, 6, 3, feathers, rng, tint_f)
    hfx, hfy, _, _ = h_rects["front"]
    # Crisp 1x1 black eyes on outer top-mid corners (matching 08_chicken.png)
    cv.set(hfx + 0, hfy + 2, hex_rgba("#0d0d0d"))
    cv.set(hfx + 3, hfy + 2, hex_rgba("#0d0d0d"))
    # Slight grey feather tufts on crown
    htx, hty, _, _ = h_rects["top"]
    cv.set(htx + 1, hty + 1, hex_rgba("#dfdfd9"))

    # Beak: 4x2x2 at UV (18, 0) — golden amber with dark nostril corners
    bk_rects = paint_box_net(cv, 18, 0, 4, 2, 2, [hex_rgba("#d4a846"), hex_rgba("#c09234"), hex_rgba("#e0b858")], rng)
    bkt_x, bkt_y, _, _ = bk_rects["top"]
    cv.set(bkt_x + 0, bkt_y + 0, hex_rgba("#6e5326"))
    cv.set(bkt_x + 3, bkt_y + 0, hex_rgba("#6e5326"))
    bkf_x, bkf_y, _, _ = bk_rects["front"]
    cv.rect(bkf_x, bkf_y + 1, 4, 1, hex_rgba("#a87d28"))

    # Wattle: 2x2x2 at UV (32, 0) — crimson red
    wt_rects = paint_box_net(cv, 32, 0, 2, 2, 2, [hex_rgba("#d61e1e"), hex_rgba("#be1616"), hex_rgba("#e62c2c")], rng)

    # Wings: 1x4x6 at UV (0, 34)
    wg_rects = paint_box_net(cv, 0, 34, 1, 4, 6, feathers, rng, {"left": (-8, -8, -8), "right": (-8, -8, -8), "bottom": (-28, -28, -28)})
    for sname in ("left", "right"):
        sx, sy, sw, sh = wg_rects[sname]
        cv.rect(sx, sy + sh - 1, sw, 1, hex_rgba("#cfcfca"))

    # Solid yellow leg/foot palette rect at (24, 36, 4, 4)
    yellow_rect = (24, 36, 4, 4)
    cv.noise_rect(24, 36, 4, 4, [hex_rgba("#e6ca5c"), hex_rgba("#d8bc4a"), hex_rgba("#eed46e")], rng)
    # Foot darker middle toe rect at (30, 36, 4, 4)
    foot_dark_rect = (30, 36, 4, 4)
    cv.rect(30, 36, 4, 4, hex_rgba("#c8a642"))

    # Geometry (grounded at y=0, body bottom y=5, head rises clearly above body)
    body_mb = MeshBuilder(64, 64)
    body_mb.add_box((6, 6, 8), (0, 8, 0), b_rects)

    wing_l_mb = MeshBuilder(64, 64)
    wing_l_mb.add_box((1, 4, 6), (0.5, -2, 0), wg_rects)
    wing_r_mb = MeshBuilder(64, 64)
    wing_r_mb.add_box((1, 4, 6), (-0.5, -2, 0), wg_rects)

    head_mb = MeshBuilder(64, 64)
    head_mb.add_box((4, 6, 3), (0, 3, 0.5), h_rects)
    head_mb.add_box((4, 2, 2), (0, 2.0, 3.0), bk_rects)
    head_mb.add_box((2, 2, 2), (0, 0.2, 2.6), wt_rects)

    # Forked 3-toe chicken foot geometry (matches 08_chicken.png!)
    leg_mb = MeshBuilder(64, 64)
    leg_mb.add_flat_box((1, 5, 1), (0, -2.5, 0), yellow_rect)
    leg_mb.add_flat_box((1, 0.6, 2.6), (0, -4.7, 1.3), foot_dark_rect)
    leg_mb.add_flat_box((0.9, 0.6, 2.2), (1.05, -4.7, 0.9), yellow_rect)
    leg_mb.add_flat_box((0.9, 0.6, 2.2), (-1.05, -4.7, 0.9), yellow_rect)

    g = GlbBuilder("chicken")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("chicken_mat", img)

    root = g.add_root(GlbNode("ChickenRoot"))
    root.add_child(GlbNode("Body", primitives=[(body_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 9, 4), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("WingLPivot", translation_px=(3, 11, 0), primitives=[(wing_l_mb, mat)]))
    root.add_child(GlbNode("WingRPivot", translation_px=(-3, 11, 0), primitives=[(wing_r_mb, mat)]))
    root.add_child(GlbNode("LegLPivot", translation_px=(1.5, 5, 0.5), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegRPivot", translation_px=(-1.5, 5, 0.5), primitives=[(leg_mb, mat)]))
    g.write(out_path)


# ---------------------------------------------------------------------------
# 5. ZOMBIE (64x64) — matching 10_zombie.png & 11_zombie_attacking.png
# ---------------------------------------------------------------------------

def build_zombie(out_path: str):
    W, H = 64, 64
    cv = Canvas(W, H)
    rng = RNG(505)
    skin = [hex_rgba("#5b8444"), hex_rgba("#4e7439"), hex_rgba("#699351"), hex_rgba("#446631")]
    hair = [hex_rgba("#385828"), hex_rgba("#2f4b21"), hex_rgba("#426630")]
    shirt = [hex_rgba("#00a8a8"), hex_rgba("#009494"), hex_rgba("#008080"), hex_rgba("#00b8b8")]
    pants = [hex_rgba("#3d338a"), hex_rgba("#342b78"), hex_rgba("#463b9c")]
    boots = [hex_rgba("#585858"), hex_rgba("#4a4a4a"), hex_rgba("#686868")]

    # Head: 8x8x8 at UV (0, 0)
    h_rects = paint_box_net(cv, 0, 0, 8, 8, 8, skin, rng)
    # Dark moss hair cap & sideburns
    htx, hty, _, _ = h_rects["top"]
    cv.noise_rect(htx, hty, 8, 8, hair, rng)
    hbx, hby, _, _ = h_rects["back"]
    cv.noise_rect(hbx, hby, 8, 4, hair, rng)
    for sname in ("left", "right"):
        sx, sy, _, _ = h_rects[sname]
        cv.noise_rect(sx, sy, 8, 2, hair, rng)
        cv.noise_rect(sx + (0 if sname == "left" else 5), sy + 2, 3, 2, hair, rng)
    hfx, hfy, _, _ = h_rects["front"]
    cv.noise_rect(hfx, hfy, 8, 2, hair, rng)
    # Hollow dark rectangular eyes (2x1 at row 4, cols 1..2 and 5..6)
    cv.rect(hfx + 1, hfy + 4, 2, 1, hex_rgba("#121a10"))
    cv.rect(hfx + 5, hfy + 4, 2, 1, hex_rgba("#121a10"))
    # Darker nose bridge & subtle jaw shading
    cv.rect(hfx + 3, hfy + 5, 2, 1, hex_rgba("#436630"))
    cv.rect(hfx + 2, hfy + 6, 4, 1, hex_rgba("#3a5929"))

    # Torso: 8x12x4 at UV (0, 18)
    t_rects = paint_box_net(cv, 0, 18, 8, 12, 4, shirt, rng)
    tfx, tfy, _, _ = t_rects["front"]
    # V-neck cutout exposing rotten green skin!
    cv.rect(tfx + 2, tfy + 0, 4, 1, hex_rgba("#4f7439"))
    cv.rect(tfx + 3, tfy + 1, 2, 1, hex_rgba("#456731"))
    # Tattered hem revealing indigo trousers edge
    cv.rect(tfx + 0, tfy + 10, 2, 2, hex_rgba("#3b3186"))
    cv.rect(tfx + 4, tfy + 11, 2, 1, hex_rgba("#3b3186"))
    tbx, tby, _, _ = t_rects["back"]
    cv.rect(tbx + 1, tby + 11, 2, 1, hex_rgba("#382f7e"))
    cv.rect(tbx + 5, tby + 10, 2, 2, hex_rgba("#382f7e"))

    # Arm: 4x12x4 at UV (28, 18) — top 4px cyan sleeve, bottom 8px green skin!
    a_rects = paint_box_net(cv, 28, 18, 4, 12, 4, skin, rng)
    atx, aty, _, _ = a_rects["top"]
    cv.noise_rect(atx, aty, 4, 4, shirt, rng)
    for fname in ("front", "back", "left", "right"):
        ax, ay, aw, ah = a_rects[fname]
        cv.noise_rect(ax, ay, aw, 4, shirt, rng)
        cv.rect(ax, ay + 3, aw, 1, hex_rgba("#007272"))

    # Leg: 4x12x4 at UV (0, 36) — indigo pants + grey boots
    l_rects = paint_box_net(cv, 0, 36, 4, 12, 4, pants, rng)
    for fname in ("front", "back", "left", "right"):
        lx, ly, lw, lh = l_rects[fname]
        cv.noise_rect(lx, ly + lh - 2, lw, 2, boots, rng)
        cv.rect(lx, ly + 6, 1, 1, hex_rgba("#2a2264"))
        cv.rect(lx + 2, ly + 7, 1, 1, hex_rgba("#2a2264"))

    head_mb = MeshBuilder(64, 64)
    head_mb.add_box((8, 8, 8), (0, 4, 0), h_rects)
    torso_mb = MeshBuilder(64, 64)
    torso_mb.add_box((8, 12, 4), (0, 18, 0), t_rects)
    arm_mb = MeshBuilder(64, 64)
    arm_mb.add_box((4, 12, 4), (0, -4, 0), a_rects)
    leg_mb = MeshBuilder(64, 64)
    leg_mb.add_box((4, 12, 4), (0, -6, 0), l_rects)

    g = GlbBuilder("zombie")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("zombie_mat", img)

    root = g.add_root(GlbNode("ZombieRoot"))
    root.add_child(GlbNode("Torso", primitives=[(torso_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 24, 0), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("ArmLPivot", translation_px=(6, 22, 0), primitives=[(arm_mb, mat)]))
    root.add_child(GlbNode("ArmRPivot", translation_px=(-6, 22, 0), primitives=[(arm_mb, mat)]))
    root.add_child(GlbNode("LegLPivot", translation_px=(2, 12, 0), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegRPivot", translation_px=(-2, 12, 0), primitives=[(leg_mb, mat)]))
    g.write(out_path)


# ---------------------------------------------------------------------------
# 6. SKELETON (64x64) — matching 12_skeleton.png & 13_skeleton_aiming.png
# ---------------------------------------------------------------------------

def build_skeleton(out_path: str):
    W, H = 64, 64
    cv = Canvas(W, H)
    rng = RNG(606)
    bone = [hex_rgba("#c8c8c4"), hex_rgba("#b9b9b4"), hex_rgba("#d4d4cf"), hex_rgba("#a8a8a3")]
    rib_gap = (0, 0, 0, 0)  # alpha-cutout ribcage gap (true 3D see-through skeleton ribs!)

    # Skull: 8x8x8 at UV (0, 0)
    h_rects = paint_box_net(cv, 0, 0, 8, 8, 8, bone, rng)
    hfx, hfy, _, _ = h_rects["front"]
    # Classic hollow skull eyes (2x1 at row 4, cols 1..2 & 5..6), triangle-ish nose, wide grim mouth!
    cv.rect(hfx + 1, hfy + 4, 2, 1, hex_rgba("#383838"))
    cv.rect(hfx + 5, hfy + 4, 2, 1, hex_rgba("#383838"))
    cv.rect(hfx + 3, hfy + 5, 2, 1, hex_rgba("#5a5a58"))
    cv.rect(hfx + 1, hfy + 6, 6, 1, hex_rgba("#383838"))
    # Slight bone highlight brow & cracks on top
    htx, hty, _, _ = h_rects["top"]
    cv.set(htx + 2, hty + 2, hex_rgba("#9c9c98"))
    cv.set(htx + 5, hty + 4, hex_rgba("#9c9c98"))

    # Torso / Ribcage: 8x12x4 at UV (0, 18) — real alpha-cutout gaps between ribs!
    t_rects = paint_box_net(cv, 0, 18, 8, 12, 4, bone, rng)
    tfx, tfy, _, _ = t_rects["front"]
    tbx, tby, _, _ = t_rects["back"]
    # Hollow front/back between rib bars (rows 2, 4, 6, 8)
    for r in (2, 4, 6, 8):
        cv.rect(tfx + 1, tfy + r, 2, 1, rib_gap)
        cv.rect(tfx + 5, tfy + r, 2, 1, rib_gap)
        cv.rect(tbx + 1, tby + r, 2, 1, rib_gap)
        cv.rect(tbx + 5, tby + r, 2, 1, rib_gap)
    # Waist cutout above pelvis (rows 8..9 on sides, leaving spine solid)
    cv.rect(tfx + 1, tfy + 8, 2, 2, rib_gap)
    cv.rect(tfx + 5, tfy + 8, 2, 2, rib_gap)
    for sname in ("left", "right"):
        sx, sy, sw, _ = t_rects[sname]
        cv.rect(sx, sy + 2, sw, 1, rib_gap)
        cv.rect(sx, sy + 4, sw, 1, rib_gap)
        cv.rect(sx, sy + 6, sw, 1, rib_gap)
        cv.rect(sx, sy + 8, sw, 2, rib_gap)
    # Solid dark spine hint on back
    cv.rect(tbx + 3, tby + 0, 2, 11, hex_rgba("#b0b0ac"))

    # Slim 2x12x2 arms & legs at UV (30, 18) and (42, 18)
    a_rects = paint_box_net(cv, 30, 18, 2, 12, 2, bone, rng)
    l_rects = paint_box_net(cv, 42, 18, 2, 12, 2, bone, rng)

    # Bow palette pixels at (0, 42..50)
    wood_rect = (0, 42, 4, 4)
    cv.noise_rect(0, 42, 4, 4, [hex_rgba("#6b4c28"), hex_rgba("#583d1e"), hex_rgba("#7d5b32")], rng)
    str_rect = (6, 42, 4, 4)
    cv.rect(6, 42, 4, 4, hex_rgba("#9a9a9a"))

    head_mb = MeshBuilder(64, 64)
    head_mb.add_box((8, 8, 8), (0, 4, 0), h_rects)
    torso_mb = MeshBuilder(64, 64)
    torso_mb.add_box((8, 12, 4), (0, 18, 0), t_rects)
    arm_mb = MeshBuilder(64, 64)
    arm_mb.add_box((2, 12, 2), (0, -5, 0), a_rects)
    leg_mb = MeshBuilder(64, 64)
    leg_mb.add_box((2, 12, 2), (0, -6, 0), l_rects)

    # 3D voxel Bow held in right hand (curved stave + straight string)
    # Note: ArmRPivot hangs downward in rest pose and rotates -80deg on X to aim forward,
    # so bow stave runs along local -Y (arm length) curving outward along +Z -> becomes vertical bow aimed forward!
    bow_mb = MeshBuilder(64, 64)
    stave = [
        (0, -10.5, 3.4, 1.0, 1.5, 1.0),
        (0, -10.5, 5.2, 1.0, 1.6, 1.0),
        (0, -10.5, 6.8, 1.0, 1.5, 1.0),
        (0, -10.5, 8.2, 1.0, 1.4, 1.0),
        (0, -10.5, 2.0, 1.0, 1.4, 1.0),
        (0, -10.5, 0.8, 1.0, 1.4, 1.0),
    ]
    # 3D voxel Bow held in right hand (curved stave + straight string)
    # Rotating -80deg on X aims local -Y forward (+Z) and local +Z upward (+Y).
    # Rotate bow slightly inward on Z or leave vertical in local Z/Y plane!
    # Also fix Spider eyes below: separate lower pair with 1px dark chitin? Wait in 16_spider.png,
    # inner eyes are rows 4..5 cols 2..5 (a 4x2 glowing red mouth-like cluster!). Keep mv2 red eyes!
    bow_mb = MeshBuilder(64, 64)
    arc = [
        (0, -12.6,  0.0, 1.0, 1.1, 2.0),  # center grip (farthest forward)
        (0, -12.1,  1.6, 1.0, 1.1, 1.5),
        (0, -11.3,  3.0, 1.0, 1.1, 1.4),
        (0, -10.2,  4.1, 1.0, 1.1, 1.3),
        (0,  -8.9,  4.9, 1.0, 1.2, 1.2),  # top tip
        (0, -12.1, -1.6, 1.0, 1.1, 1.5),
        (0, -11.3, -3.0, 1.0, 1.1, 1.4),
        (0, -10.2, -4.1, 1.0, 1.1, 1.3),
        (0,  -8.9, -4.9, 1.0, 1.2, 1.2),  # bottom tip
    ]
    for cx, cy, cz, sx, sy, sz in arc:
        bow_mb.add_flat_box((sx, sy, sz), (cx, cy, cz), wood_rect)
    # Taut grey bowstring vertically connecting top tip & bottom tip (local Z)
    bow_mb.add_flat_box((0.35, 0.35, 9.8), (0, -8.8, 0.0), str_rect)

    g = GlbBuilder("skeleton")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("skeleton_mat", img, alpha_mode="MASK", double_sided=True)

    root = g.add_root(GlbNode("SkeletonRoot"))
    root.add_child(GlbNode("Torso", primitives=[(torso_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 24, 0), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("ArmLPivot", translation_px=(5, 22, 0), primitives=[(arm_mb, mat)]))
    arm_r = root.add_child(GlbNode("ArmRPivot", translation_px=(-5, 22, 0), primitives=[(arm_mb, mat)]))
    arm_r.add_child(GlbNode("Bow", primitives=[(bow_mb, mat)]))
    root.add_child(GlbNode("LegLPivot", translation_px=(2, 12, 0), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegRPivot", translation_px=(-2, 12, 0), primitives=[(leg_mb, mat)]))
    g.write(out_path)


# ---------------------------------------------------------------------------
# 7. CREEPER (64x64) — matching 14_creeper.png
# ---------------------------------------------------------------------------

def build_creeper(out_path: str):
    W, H = 64, 64
    cv = Canvas(W, H)
    rng = RNG(707)
    camo = [
        hex_rgba("#52b346"),
        hex_rgba("#3a9430"),
        hex_rgba("#76cf68"),
        hex_rgba("#27751f"),
        hex_rgba("#a8e29f"),
        hex_rgba("#7c877c"),
        hex_rgba("#419b36"),
    ]
    camo_wts = [4.0, 3.5, 3.0, 2.5, 1.4, 1.0, 3.0]

    # Head: 8x8x8 at UV (0, 0)
    h_rects = paint_box_net(cv, 0, 0, 8, 8, 8, camo, rng, weights=camo_wts)
    # Iconic Creeper face (pure black with crisp green contrast around eyes/mouth)
    hfx, hfy, _, _ = h_rects["front"]
    black = hex_rgba("#090b08")
    # Eyes (2x2)
    cv.rect(hfx + 1, hfy + 2, 2, 2, black)
    cv.rect(hfx + 5, hfy + 2, 2, 2, black)
    # Nose (2x1) + mouth (4x2) + fangs/sides (1x2)
    cv.rect(hfx + 3, hfy + 4, 2, 1, black)
    cv.rect(hfx + 2, hfy + 5, 4, 2, black)
    cv.rect(hfx + 2, hfy + 7, 1, 1, black)
    cv.rect(hfx + 5, hfy + 7, 1, 1, black)
    # Subtle soft green highlight under eyes to make face pop like JE3
    cv.set(hfx + 1, hfy + 4, hex_rgba("#82dc74"))
    cv.set(hfx + 6, hfy + 4, hex_rgba("#82dc74"))

    # Torso: 8x12x4 at UV (0, 18)
    t_rects = paint_box_net(cv, 0, 18, 8, 12, 4, camo, rng, weights=camo_wts)

    # Feet: 4x6x4 at UV (28, 18)
    l_rects = paint_box_net(cv, 28, 18, 4, 6, 4, camo, rng, weights=camo_wts)
    # Checkerboard black claw/toe row on bottom of feet (authentic 14_creeper.png!)
    for fname in ("front", "back", "left", "right"):
        lx, ly, lw, lh = l_rects[fname]
        for xx in range(lw):
            if (xx + (0 if fname in ("front", "back") else 1)) % 2 == 0:
                cv.set(lx + xx, ly + lh - 1, hex_rgba("#0c0f0a"))
            else:
                cv.set(lx + xx, ly + lh - 2, hex_rgba("#0c0f0a"))

    head_mb = MeshBuilder(64, 64)
    head_mb.add_box((8, 8, 8), (0, 4, 0), h_rects)
    torso_mb = MeshBuilder(64, 64)
    torso_mb.add_box((8, 12, 4), (0, 12, 0), t_rects)
    leg_mb = MeshBuilder(64, 64)
    leg_mb.add_box((4, 6, 4), (0, -3, 0), l_rects)

    g = GlbBuilder("creeper")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("creeper_mat", img)

    root = g.add_root(GlbNode("CreeperRoot"))
    root.add_child(GlbNode("Torso", primitives=[(torso_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 18, 0), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("LegFLPivot", translation_px=(2, 6, 4), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegFRPivot", translation_px=(-2, 6, 4), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegBLPivot", translation_px=(2, 6, -4), primitives=[(leg_mb, mat)]))
    root.add_child(GlbNode("LegBRPivot", translation_px=(-2, 6, -4), primitives=[(leg_mb, mat)]))
    g.write(out_path)


# ---------------------------------------------------------------------------
# 8. SPIDER (64x64 albedo + 64x64 emissive eyes) — matching 16_spider.png
# ---------------------------------------------------------------------------

def build_spider(out_path: str):
    W, H = 64, 64
    cv = Canvas(W, H)
    em = Canvas(W, H, fill=(0, 0, 0, 255))
    rng = RNG(808)
    chitin = [
        hex_rgba("#38322c"),
        hex_rgba("#2f2a25"),
        hex_rgba("#423a33"),
        hex_rgba("#26221d"),
        hex_rgba("#4c433b"),
    ]
    wts = [4, 3, 2.5, 2, 1]

    # Head: 8x8x8 at UV (0, 0)
    h_rects = paint_box_net(cv, 0, 0, 8, 8, 8, chitin, rng, weights=wts)
    hfx, hfy, _, _ = h_rects["front"]
    # 8-eye cluster matching official 16_spider.png exactly!
    # Small distinct red eye pixels separated by dark chitin (NOT a solid red bar!)
    red_hi = hex_rgba("#e81818")
    red_mid = hex_rgba("#b81010")
    eye_pixels = [
        # Center lower pair (separated slightly with dark shading on bottom!)
        (2, 4, red_mid), (3, 4, red_hi), (4, 4, red_hi), (5, 4, red_mid),
        (3, 5, red_mid), (4, 5, red_mid),
        # Lower outer pair
        (0, 4, red_hi), (0, 5, red_mid),
        (7, 4, red_hi), (7, 5, red_mid),
        # Upper outer pair & inner upper pair (distinct separated 1x1 eyes!)
        (0, 2, red_hi), (1, 3, red_mid),
        (2, 2, red_hi), (5, 2, red_hi),
        (6, 3, red_mid), (7, 2, red_hi),
    ]
    for ex, ey, col in eye_pixels:
        cv.set(hfx + ex, hfy + ey, col)
        em.set(hfx + ex, hfy + ey, col)
    # Dark chelicerae / fangs at bottom corners of front face
    cv.rect(hfx + 1, hfy + 6, 1, 2, hex_rgba("#524d47"))
    cv.rect(hfx + 6, hfy + 6, 1, 2, hex_rgba("#524d47"))
    cv.rect(hfx + 2, hfy + 6, 1, 2, hex_rgba("#120f0d"))
    cv.rect(hfx + 5, hfy + 6, 1, 2, hex_rgba("#120f0d"))
    cv.set(hfx + 3, hfy + 7, hex_rgba("#1c1815"))
    cv.set(hfx + 4, hfy + 7, hex_rgba("#1c1815"))
    # Side outer wrap eye pixels (visible from 3/4 side view like 16_spider.png!)
    hlx, hly, _, _ = h_rects["left"]
    hrx, hry, _, _ = h_rects["right"]
    cv.set(hlx + 0, hly + 4, red_hi); em.set(hlx + 0, hly + 4, red_hi)
    cv.set(hlx + 0, hly + 5, red_mid); em.set(hlx + 0, hly + 5, red_mid)
    cv.set(hrx + 7, hry + 4, red_hi); em.set(hrx + 7, hry + 4, red_hi)
    cv.set(hrx + 7, hry + 5, red_mid); em.set(hrx + 7, hry + 5, red_mid)

    # Thorax (neck/body connector): 6x6x6 at UV (34, 0)
    th_rects = paint_box_net(cv, 34, 0, 6, 6, 6, chitin, rng, weights=wts)

    # Abdomen: 10x8x12 at UV (0, 20)
    ab_rects = paint_box_net(cv, 0, 20, 10, 8, 12, chitin, rng, weights=wts)
    # Subtle darker chevron pattern on dorsal surface
    atx, aty, _, _ = ab_rects["top"]
    cv.set(atx + 4, aty + 3, hex_rgba("#221e1a"))
    cv.set(atx + 5, aty + 3, hex_rgba("#221e1a"))
    cv.set(atx + 3, aty + 6, hex_rgba("#221e1a"))
    cv.set(atx + 6, aty + 6, hex_rgba("#221e1a"))

    # Banded chitin leg: 16w x 2h x 2d at UV (0, 46)
    lg_rects = paint_box_net(cv, 0, 46, 16, 2, 2, chitin, rng, weights=wts)
    # Authentic dark segment stripes across legs (visible in 16_spider.png)
    for fname in ("front", "back", "top", "bottom"):
        lx, ly, lw, lh = lg_rects[fname]
        for bx in (3, 7, 11):
            cv.rect(lx + bx, ly, 1, lh, hex_rgba("#1e1a16"))
            cv.rect(lx + bx + 1, ly, 1, lh, hex_rgba("#4c4239"))

    # Outer edges of eye cluster stay super crisp; center lower row gets slight darker highlight for depth
    # (verified in 16_spider.png: inner center pair is solid 4x2 bright red with slight shading on outer 2!)
    # Bake slight darker brown stripe above legs & crisp front banding!
    head_mb = MeshBuilder(64, 64)
    head_mb.add_box((8, 8, 8), (0, 0, 4), h_rects)

    body_mb = MeshBuilder(64, 64)
    body_mb.add_box((6, 6, 6), (0, 9, 0), th_rects)
    body_mb.add_box((10, 8, 12), (0, 9, -9), ab_rects)

    # Legs extend along +X (Left) and -X (Right) from thorax center (y=9 px)
    leg_l_mb = MeshBuilder(64, 64)
    leg_l_mb.add_box((16, 2, 2), (8, 0, 0), lg_rects)
    leg_r_mb = MeshBuilder(64, 64)
    leg_r_mb.add_box((16, 2, 2), (-8, 0, 0), lg_rects)

    g = GlbBuilder("spider")
    albedo_img = g.add_image(cv.to_png_bytes())
    emissive_img = g.add_image(em.to_png_bytes())
    mat = g.add_material(
        "spider_mat", albedo_img,
        emissive_image_idx=emissive_img,
        emissive_factor=(1.0, 1.0, 1.0),
        roughness=0.88,
    )

    root = g.add_root(GlbNode("SpiderRoot"))
    root.add_child(GlbNode("Body", primitives=[(body_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 9, 3), primitives=[(head_mb, mat)]))

    # Bake resting outward splay angles so tips rest right at y=0 even before runtime animation!
    # Vertical drop ~9 px over 16 px leg -> angle ~0.58 rad downward
    # Slightly narrower Z-offsets & larger Y-spread so all 8 splayed legs stay clearly separated like 16_spider.png!
    z_offsets = [2.4, 0.8, -0.8, -2.4]
    y_spreads = [0.62, 0.20, -0.22, -0.62]  # forward fan (+Z) to backward fan (-Z)
    for i in range(4):
        z = z_offsets[i]
        ql = euler_xyz_to_quat(0.0, -y_spreads[i], -0.58)
        qr = euler_xyz_to_quat(0.0, y_spreads[i], 0.58)
        root.add_child(GlbNode(f"LegL{i}Pivot", translation_px=(2.8, 9, z), rotation_quat=ql, primitives=[(leg_l_mb, mat)]))
        root.add_child(GlbNode(f"LegR{i}Pivot", translation_px=(-2.8, 9, z), rotation_quat=qr, primitives=[(leg_r_mb, mat)]))

    g.write(out_path)


# ---------------------------------------------------------------------------
# 9. PLAYER (64x64 standard Minecraft skin layout) — matching 19_steve.png
# ---------------------------------------------------------------------------

def build_player_steve_skin() -> Canvas:
    cv = Canvas(64, 64)
    rng = RNG(909)
    skin = [hex_rgba("#b88264"), hex_rgba("#ac775a"), hex_rgba("#c28d6e"), hex_rgba("#9f6c50")]
    hair = [hex_rgba("#382414"), hex_rgba("#2f1d10"), hex_rgba("#442d1a")]
    shirt = [hex_rgba("#00a6aa"), hex_rgba("#009498"), hex_rgba("#008488"), hex_rgba("#00b2b6")]
    pants = [hex_rgba("#3e3896"), hex_rgba("#342f82"), hex_rgba("#4640a6")]
    shoes = [hex_rgba("#525252"), hex_rgba("#444444"), hex_rgba("#626262")]

    # Standard 64x64 Steve skin UV regions:
    # Head (0, 0) 8x8x8
    hr = paint_box_net(cv, 0, 0, 8, 8, 8, skin, rng)
    htx, hty, _, _ = hr["top"]
    cv.noise_rect(htx, hty, 8, 8, hair, rng)
    hbx, hby, _, _ = hr["back"]
    cv.noise_rect(hbx, hby, 8, 6, hair, rng)
    cv.noise_rect(hbx + 1, hby + 6, 6, 1, hair, rng)
    for sname in ("left", "right"):
        sx, sy, _, _ = hr[sname]
        cv.noise_rect(sx, sy, 8, 3, hair, rng)
        cv.noise_rect(sx + (0 if sname == "left" else 5), sy + 3, 3, 2, hair, rng)
    hfx, hfy, _, _ = hr["front"]
    cv.noise_rect(hfx, hfy, 8, 2, hair, rng)
    cv.set(hfx + 0, hfy + 2, hex_rgba("#382414"))
    cv.set(hfx + 7, hfy + 2, hex_rgba("#382414"))
    # Steve eyes (white sclera outer, indigo pupil inner)
    cv.set(hfx + 1, hfy + 4, hex_rgba("#f4f4f2"))
    cv.set(hfx + 2, hfy + 4, hex_rgba("#4e3f98"))
    cv.set(hfx + 5, hfy + 4, hex_rgba("#4e3f98"))
    cv.set(hfx + 6, hfy + 4, hex_rgba("#f4f4f2"))
    # Nose & iconic beard/smile
    cv.rect(hfx + 3, hfy + 5, 2, 1, hex_rgba("#9a664a"))
    cv.rect(hfx + 2, hfy + 6, 4, 1, hex_rgba("#4c2e1c"))
    cv.rect(hfx + 2, hfy + 7, 1, 1, hex_rgba("#4c2e1c"))
    cv.rect(hfx + 5, hfy + 7, 1, 1, hex_rgba("#4c2e1c"))
    cv.rect(hfx + 3, hfy + 7, 2, 1, hex_rgba("#8a5840"))

    # Torso (16, 16) 8x12x4
    tr = paint_box_net(cv, 16, 16, 8, 12, 4, shirt, rng)
    tfx, tfy, _, _ = tr["front"]
    cv.rect(tfx + 2, tfy, 4, 1, hex_rgba("#b07a5c"))
    cv.rect(tfx + 3, tfy + 1, 2, 1, hex_rgba("#9f6c50"))
    # Belt/tuck shading
    cv.rect(tfx, tfy + 11, 8, 1, hex_rgba("#007c80"))
    # Rolled cuffs overlay at jacket layer (16, 32) left transparent except sleeve band

    # Right Arm (40, 16) 4x12x4 & Left Arm (32, 48) 4x12x4
    for u, v in ((40, 16), (32, 48)):
        ar = paint_box_net(cv, u, v, 4, 12, 4, skin, rng)
        atx, aty, _, _ = ar["top"]
        cv.noise_rect(atx, aty, 4, 4, shirt, rng)
        for fn in ("front", "back", "left", "right"):
            ax, ay, aw, _ = ar[fn]
            cv.noise_rect(ax, ay, aw, 4, shirt, rng)
            cv.rect(ax, ay + 3, aw, 1, hex_rgba("#007a7e"))
    # Slight sleeve lip on Arm overlay (40, 32) & (48, 48)
    for u, v in ((40, 32), (48, 48)):
        sr = box_uv_rects(u, v, 4, 12, 4)
        for fn in ("front", "back", "left", "right"):
            ax, ay, aw, _ = sr[fn]
            cv.noise_rect(ax, ay + 3, aw, 1, shirt, rng)

    # Right Leg (0, 16) 4x12x4 & Left Leg (16, 48) 4x12x4
    for u, v in ((0, 16), (16, 48)):
        lr = paint_box_net(cv, u, v, 4, 12, 4, pants, rng)
        for fn in ("front", "back", "left", "right"):
            lx, ly, lw, lh = lr[fn]
            cv.noise_rect(lx, ly + lh - 2, lw, 2, shoes, rng)
            cv.rect(lx, ly + lh - 1, lw, 1, hex_rgba("#383838"))

    return cv


def build_player(out_path: str):
    cv = build_player_steve_skin()

    head_mb = MeshBuilder(64, 64)
    head_mb.add_mc_box((8, 8, 8), (0, 4, 0), 0, 0)
    head_ov_mb = MeshBuilder(64, 64)
    head_ov_mb.add_mc_box((8, 8, 8), (0, 4, 0), 32, 0, inflate_px=0.35)

    torso_mb = MeshBuilder(64, 64)
    torso_mb.add_mc_box((8, 12, 4), (0, 18, 0), 16, 16)
    torso_ov_mb = MeshBuilder(64, 64)
    torso_ov_mb.add_mc_box((8, 12, 4), (0, 18, 0), 16, 32, inflate_px=0.25)

    arm_l_mb = MeshBuilder(64, 64)
    arm_l_mb.add_mc_box((4, 12, 4), (0, -4, 0), 32, 48)
    arm_l_ov_mb = MeshBuilder(64, 64)
    arm_l_ov_mb.add_mc_box((4, 12, 4), (0, -4, 0), 48, 48, inflate_px=0.25)

    arm_r_mb = MeshBuilder(64, 64)
    arm_r_mb.add_mc_box((4, 12, 4), (0, -4, 0), 40, 16)
    arm_r_ov_mb = MeshBuilder(64, 64)
    arm_r_ov_mb.add_mc_box((4, 12, 4), (0, -4, 0), 40, 32, inflate_px=0.25)

    leg_l_mb = MeshBuilder(64, 64)
    leg_l_mb.add_mc_box((4, 12, 4), (0, -6, 0), 16, 48)
    leg_r_mb = MeshBuilder(64, 64)
    leg_r_mb.add_mc_box((4, 12, 4), (0, -6, 0), 0, 16)

    g = GlbBuilder("player")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("player_mat", img, alpha_mode="MASK")

    root = g.add_root(GlbNode("PlayerRoot"))
    body_root = root.add_child(GlbNode("BodyRoot"))
    torso = body_root.add_child(GlbNode("Torso", primitives=[(torso_mb, mat)]))
    torso.add_child(GlbNode("TorsoOverlay", primitives=[(torso_ov_mb, mat)]))

    head = body_root.add_child(GlbNode("HeadPivot", translation_px=(0, 24, 0), primitives=[(head_mb, mat)]))
    head.add_child(GlbNode("HeadOverlay", primitives=[(head_ov_mb, mat)]))

    arm_l = body_root.add_child(GlbNode("ArmLPivot", translation_px=(6, 22, 0), primitives=[(arm_l_mb, mat)]))
    arm_l.add_child(GlbNode("ArmLOverlay", primitives=[(arm_l_ov_mb, mat)]))

    arm_r = body_root.add_child(GlbNode("ArmRPivot", translation_px=(-6, 22, 0), primitives=[(arm_r_mb, mat)]))
    arm_r.add_child(GlbNode("ArmROverlay", primitives=[(arm_r_ov_mb, mat)]))
    arm_r.add_child(GlbNode("HeldAnchor", translation_px=(0, -9.5, 3.0)))

    body_root.add_child(GlbNode("LegLPivot", translation_px=(2, 12, 0), primitives=[(leg_l_mb, mat)]))
    body_root.add_child(GlbNode("LegRPivot", translation_px=(-2, 12, 0), primitives=[(leg_r_mb, mat)]))
    g.write(out_path)


def build_wolf(out_path: str):
    """Articulated Minecraft Wolf (~0.85m tall) with snout, pointed ears, collar & tail."""
    rng = RNG(1101)
    cv = Canvas(64, 32)
    fur = [hex_rgba("#d8d8d6"), hex_rgba("#cbc9c6"), hex_rgba("#b8b5b2"), hex_rgba("#e4e2df")]
    fur_dark = [hex_rgba("#8e8c88"), hex_rgba("#767470"), hex_rgba("#a4a29e")]
    snout_c = [hex_rgba("#e6e4e0"), hex_rgba("#d6d3cf")]
    collar_c = [hex_rgba("#d02e2e"), hex_rgba("#e8423e"), hex_rgba("#a82222")]

    # Head (0, 0) 6x6x4
    hr = paint_box_net(cv, 0, 0, 6, 6, 4, fur, rng)
    hfx, hfy, _, _ = hr["front"]
    cv.rect(hfx, hfy, 6, 2, fur_dark[0])
    cv.set(hfx + 1, hfy + 2, hex_rgba("#f4f4f4"))
    cv.set(hfx + 2, hfy + 2, hex_rgba("#222222"))
    cv.set(hfx + 4, hfy + 2, hex_rgba("#f4f4f4"))
    cv.set(hfx + 3, hfy + 2, hex_rgba("#222222"))
    # Snout (0, 10) 3x3x4
    sr = paint_box_net(cv, 0, 10, 3, 3, 4, snout_c, rng)
    sfx, sfy, _, _ = sr["front"]
    cv.rect(sfx, sfy, 3, 1, hex_rgba("#282424"))
    cv.set(sfx + 1, sfy + 1, hex_rgba("#282424"))
    cv.rect(sfx, sfy + 2, 3, 1, hex_rgba("#524844"))
    # Ears (16, 14) 2x2x1
    paint_box_net(cv, 16, 14, 2, 2, 1, fur_dark, rng)
    # Body (18, 14) 6x9x6 rotated horizontally
    paint_box_net(cv, 18, 14, 6, 6, 9, fur, rng)
    # Mane / Collar (21, 0) 8x7x6
    paint_box_net(cv, 21, 0, 8, 7, 6, fur_dark, rng)
    # Legs (0, 18) 2x8x2
    paint_box_net(cv, 0, 18, 2, 8, 2, fur, rng)
    # Tail (9, 18) 2x8x2
    paint_box_net(cv, 9, 18, 2, 8, 2, fur_dark, rng)
    # Collar red strip (50, 0) 8x2x6
    paint_box_net(cv, 50, 0, 8, 2, 2, collar_c, rng)

    body_mb = MeshBuilder(64, 32)
    body_mb.add_mc_box((6, 6, 9), (0, 10.5, -1.5), 18, 14)
    body_mb.add_mc_box((8, 7, 6), (0, 10.5, 4.5), 21, 0)
    # Optional visible red collar ring (tamed vibe)
    collar_mb = MeshBuilder(64, 32)
    collar_mb.add_mc_box((8.3, 1.8, 1.5), (0, 10.5, 7.6), 50, 0, tex_size_px=(8, 2, 2))

    head_mb = MeshBuilder(64, 32)
    head_mb.add_mc_box((6, 6, 4), (0, 0, 2), 0, 0)
    head_mb.add_mc_box((3, 3, 4), (0, -1.5, 5.5), 0, 10)
    head_mb.add_mc_box((2, 2, 1), (2.0, 4.0, 1.5), 16, 14)
    head_mb.add_mc_box((2, 2, 1), (-2.0, 4.0, 1.5), 16, 14)

    tail_mb = MeshBuilder(64, 32)
    tail_mb.add_mc_box((2, 2, 8), (0, -0.5, -4), 9, 18, tex_size_px=(2, 8, 2))

    def leg_mb():
        m = MeshBuilder(64, 32)
        m.add_mc_box((2, 8, 2), (0, -4, 0), 0, 18)
        return m

    g = GlbBuilder("wolf")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("wolf_mat", img)

    root = g.add_root(GlbNode("WolfRoot"))
    body = root.add_child(GlbNode("Body", primitives=[(body_mb, mat)]))
    body.add_child(GlbNode("Collar", primitives=[(collar_mb, mat)]))
    body.add_child(GlbNode("HeadPivot", translation_px=(0, 10.5, 7.5), primitives=[(head_mb, mat)]))
    body.add_child(GlbNode("TailPivot", translation_px=(0, 12.0, -6.0), rotation_quat=euler_xyz_to_quat(0.35, 0, 0), primitives=[(tail_mb, mat)]))
    root.add_child(GlbNode("LegFLPivot", translation_px=(1.9, 8.0, 5.5), primitives=[(leg_mb(), mat)]))
    root.add_child(GlbNode("LegFRPivot", translation_px=(-1.9, 8.0, 5.5), primitives=[(leg_mb(), mat)]))
    root.add_child(GlbNode("LegBLPivot", translation_px=(1.9, 8.0, -4.5), primitives=[(leg_mb(), mat)]))
    root.add_child(GlbNode("LegBRPivot", translation_px=(-1.9, 8.0, -4.5), primitives=[(leg_mb(), mat)]))
    g.write(out_path)


def build_villager(out_path: str):
    """Articulated Minecraft Villager (~2.0m tall) with iconic nose, robe & crossed arms."""
    rng = RNG(1202)
    cv = Canvas(64, 64)
    skin = [hex_rgba("#bc8b6c"), hex_rgba("#b07f60"), hex_rgba("#c69778")]
    robe = [hex_rgba("#6d462f"), hex_rgba("#5c3a26"), hex_rgba("#7a5036")]
    trim = [hex_rgba("#4e3120"), hex_rgba("#422818")]
    pants = [hex_rgba("#3e362e"), hex_rgba("#322c26")]

    # Head (0, 0) 8x10x8
    hr = paint_box_net(cv, 0, 0, 8, 10, 8, skin, rng)
    hfx, hfy, _, _ = hr["front"]
    cv.rect(hfx + 1, hfy + 4, 6, 1, hex_rgba("#4c3222"))  # unibrow
    cv.set(hfx + 2, hfy + 5, hex_rgba("#f0f0f0"))
    cv.set(hfx + 1, hfy + 5, hex_rgba("#3e7c3e"))
    cv.set(hfx + 5, hfy + 5, hex_rgba("#f0f0f0"))
    cv.set(hfx + 6, hfy + 5, hex_rgba("#3e7c3e"))
    # Nose (24, 0) 2x4x2
    paint_box_net(cv, 24, 0, 2, 4, 2, skin, rng)
    # Torso / Robe (16, 20) 8x18x6
    tr = paint_box_net(cv, 16, 20, 8, 18, 6, robe, rng)
    tfx, tfy, _, _ = tr["front"]
    cv.rect(tfx, tfy + 8, 8, 2, trim[0])
    cv.rect(tfx + 3, tfy + 7, 2, 4, hex_rgba("#c69c3c"))  # gold buckle
    # Arms (44, 22) 4x8x4
    paint_box_net(cv, 44, 22, 4, 8, 4, robe, rng)
    # Folded forearm bridge (40, 38) 8x4x4
    paint_box_net(cv, 40, 38, 8, 4, 4, trim, rng)
    # Legs (0, 22) 4x12x4
    paint_box_net(cv, 0, 22, 4, 12, 4, pants, rng)

    torso_mb = MeshBuilder(64, 64)
    torso_mb.add_mc_box((8, 18, 6), (0, 15, 0), 16, 20)
    head_mb = MeshBuilder(64, 64)
    head_mb.add_mc_box((8, 10, 8), (0, 5, 0), 0, 0)
    head_mb.add_mc_box((2, 4, 2), (0, 1, 5), 24, 0)

    arm_l_mb = MeshBuilder(64, 64)
    arm_l_mb.add_mc_box((4, 8, 4), (0, -3, 0), 44, 22)
    arm_r_mb = MeshBuilder(64, 64)
    arm_r_mb.add_mc_box((4, 8, 4), (0, -3, 0), 44, 22)
    arm_r_mb.add_mc_box((8, 4, 4), (6, -5, 1.5), 40, 38)

    leg_l_mb = MeshBuilder(64, 64)
    leg_l_mb.add_mc_box((4, 12, 4), (0, -6, 0), 0, 22)
    leg_r_mb = MeshBuilder(64, 64)
    leg_r_mb.add_mc_box((4, 12, 4), (0, -6, 0), 0, 22)

    g = GlbBuilder("villager")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("villager_mat", img)

    root = g.add_root(GlbNode("VillagerRoot"))
    root.add_child(GlbNode("Torso", primitives=[(torso_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 24, 0), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("ArmLPivot", translation_px=(6, 22, 0), rotation_quat=euler_xyz_to_quat(-0.75, 0, 0), primitives=[(arm_l_mb, mat)]))
    root.add_child(GlbNode("ArmRPivot", translation_px=(-6, 22, 0), rotation_quat=euler_xyz_to_quat(-0.75, 0, 0), primitives=[(arm_r_mb, mat)]))
    root.add_child(GlbNode("LegLPivot", translation_px=(2, 12, 0), primitives=[(leg_l_mb, mat)]))
    root.add_child(GlbNode("LegRPivot", translation_px=(-2, 12, 0), primitives=[(leg_r_mb, mat)]))
    g.write(out_path)


def build_enderman(out_path: str):
    """Articulated Enderman (~2.9m tall) with glowing purple emissive eyes."""
    rng = RNG(1303)
    cv = Canvas(64, 32)
    em = Canvas(64, 32, fill=(0, 0, 0, 255))
    body_c = [hex_rgba("#141418"), hex_rgba("#1c1a22"), hex_rgba("#0d0d10"), hex_rgba("#24202c")]

    hr = paint_box_net(cv, 0, 0, 8, 8, 8, body_c, rng)
    hfx, hfy, _, _ = hr["front"]
    # Glowing magenta-violet eyes
    cv.rect(hfx + 1, hfy + 4, 2, 1, hex_rgba("#e2a8ff"))
    cv.set(hfx + 2, hfy + 4, hex_rgba("#cc33ff"))
    cv.rect(hfx + 5, hfy + 4, 2, 1, hex_rgba("#e2a8ff"))
    cv.set(hfx + 5, hfy + 4, hex_rgba("#cc33ff"))
    em.rect(hfx + 1, hfy + 4, 2, 1, hex_rgba("#d866ff"))
    em.set(hfx + 2, hfy + 4, hex_rgba("#b822ff"))
    em.rect(hfx + 5, hfy + 4, 2, 1, hex_rgba("#d866ff"))
    em.set(hfx + 5, hfy + 4, hex_rgba("#b822ff"))

    paint_box_net(cv, 32, 16, 8, 12, 4, body_c, rng)
    paint_box_net(cv, 56, 0, 2, 30, 2, body_c, rng)

    head_mb = MeshBuilder(64, 32)
    head_mb.add_mc_box((8, 8, 8), (0, 4, 0), 0, 0)
    torso_mb = MeshBuilder(64, 32)
    torso_mb.add_mc_box((8, 12, 4), (0, 34, 0), 32, 16)
    arm_l_mb = MeshBuilder(64, 32)
    arm_l_mb.add_mc_box((2, 30, 2), (0, -14, 0), 56, 0)
    arm_r_mb = MeshBuilder(64, 32)
    arm_r_mb.add_mc_box((2, 30, 2), (0, -14, 0), 56, 0)
    leg_l_mb = MeshBuilder(64, 32)
    leg_l_mb.add_mc_box((2, 28, 2), (0, -14, 0), 56, 0, tex_size_px=(2, 28, 2))
    leg_r_mb = MeshBuilder(64, 32)
    leg_r_mb.add_mc_box((2, 28, 2), (0, -14, 0), 56, 0, tex_size_px=(2, 28, 2))

    g = GlbBuilder("enderman")
    img = g.add_image(cv.to_png_bytes())
    em_img = g.add_image(em.to_png_bytes())
    mat = g.add_material("enderman_mat", img, emissive_image_idx=em_img, emissive_factor=(1.8, 0.7, 2.0))

    root = g.add_root(GlbNode("EndermanRoot"))
    root.add_child(GlbNode("Torso", primitives=[(torso_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 40, 0), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("ArmLPivot", translation_px=(5, 38, 0), primitives=[(arm_l_mb, mat)]))
    root.add_child(GlbNode("ArmRPivot", translation_px=(-5, 38, 0), primitives=[(arm_r_mb, mat)]))
    root.add_child(GlbNode("LegLPivot", translation_px=(2, 28, 0), primitives=[(leg_l_mb, mat)]))
    root.add_child(GlbNode("LegRPivot", translation_px=(-2, 28, 0), primitives=[(leg_r_mb, mat)]))
    g.write(out_path)


def build_slime(out_path: str):
    """Articulated Minecraft Slime (~0.9m tall) with opaque inner core & translucent jelly shell."""
    rng = RNG(1404)
    cv = Canvas(64, 32)
    core_c = [hex_rgba("#58b646"), hex_rgba("#64c450"), hex_rgba("#4ca23c")]
    cr = paint_box_net(cv, 0, 16, 6, 6, 6, core_c, rng)
    cfx, cfy, _, _ = cr["front"]
    cv.rect(cfx + 1, cfy + 1, 2, 2, hex_rgba("#244c1c"))
    cv.rect(cfx + 4, cfy + 1, 2, 2, hex_rgba("#244c1c"))
    cv.rect(cfx + 2, cfy + 4, 2, 1, hex_rgba("#244c1c"))

    shell_c = [hex_rgba("#76e05e", 170), hex_rgba("#88ee6e", 160), hex_rgba("#66cc52", 180)]
    paint_box_net(cv, 0, 0, 8, 8, 8, shell_c, rng)

    core_mb = MeshBuilder(64, 32)
    core_mb.add_mc_box((9, 9, 9), (0, 6.5, 0), 0, 16, tex_size_px=(6, 6, 6))
    shell_mb = MeshBuilder(64, 32)
    shell_mb.add_mc_box((13, 13, 13), (0, 6.5, 0), 0, 0, tex_size_px=(8, 8, 8))

    g = GlbBuilder("slime")
    img = g.add_image(cv.to_png_bytes())
    core_mat = g.add_material("slime_core", img, roughness=0.72)
    shell_mat = g.add_material(
        "slime_shell", None,
        base_color_factor=(0.46, 0.90, 0.38, 0.56),
        alpha_mode="BLEND",
        roughness=0.25,
    )

    root = g.add_root(GlbNode("SlimeRoot"))
    body = root.add_child(GlbNode("Body", primitives=[(core_mb, core_mat), (shell_mb, shell_mat)]))
    body.add_child(GlbNode("HeadPivot", translation_px=(0, 8, 0)))
    g.write(out_path)


def build_fox(out_path: str):
    """Articulated Minecraft Fox (~0.70m tall) with pointed ears, snout & fluffy white-tipped tail."""
    rng = RNG(1505)
    cv = Canvas(48, 32)
    orange = [hex_rgba("#df7624"), hex_rgba("#ec842c"), hex_rgba("#cc661c")]
    cream = [hex_rgba("#f0ebe2"), hex_rgba("#e2dad0")]
    dark = [hex_rgba("#2b2420"), hex_rgba("#382f28")]

    hr = paint_box_net(cv, 1, 5, 8, 6, 6, orange, rng)
    hfx, hfy, _, _ = hr["front"]
    cv.rect(hfx, hfy + 4, 8, 2, cream[0])
    cv.set(hfx + 1, hfy + 3, hex_rgba("#181818"))
    cv.set(hfx + 6, hfy + 3, hex_rgba("#181818"))
    sr = paint_box_net(cv, 6, 18, 4, 2, 3, cream, rng)
    sfx, sfy, _, _ = sr["front"]
    cv.rect(sfx + 1, sfy, 2, 1, dark[0])
    paint_box_net(cv, 8, 1, 2, 2, 1, dark, rng)
    paint_box_net(cv, 24, 15, 6, 6, 11, orange, rng)
    paint_box_net(cv, 4, 24, 2, 6, 2, dark, rng)
    tr = paint_box_net(cv, 30, 0, 4, 9, 5, orange, rng)
    for fn in ("front", "back", "left", "right"):
        tx, ty, tw, th = tr[fn]
        cv.noise_rect(tx, ty + th - 3, tw, 3, cream, rng)

    body_mb = MeshBuilder(48, 32)
    body_mb.add_mc_box((6, 6, 11), (0, 8, 0), 24, 15)
    head_mb = MeshBuilder(48, 32)
    head_mb.add_mc_box((8, 6, 6), (0, 0, 3), 1, 5)
    head_mb.add_mc_box((4, 2, 3), (0, -2, 7.5), 6, 18)
    head_mb.add_mc_box((2, 2, 1), (2.8, 3.8, 2.5), 8, 1)
    head_mb.add_mc_box((2, 2, 1), (-2.8, 3.8, 2.5), 8, 1)
    tail_mb = MeshBuilder(48, 32)
    tail_mb.add_mc_box((4, 5, 9), (0, -0.5, -4.5), 30, 0, tex_size_px=(4, 9, 5))

    def leg_mb():
        m = MeshBuilder(48, 32)
        m.add_mc_box((2, 5, 2), (0, -2.5, 0), 4, 24, tex_size_px=(2, 6, 2))
        return m

    g = GlbBuilder("fox")
    img = g.add_image(cv.to_png_bytes())
    mat = g.add_material("fox_mat", img)

    root = g.add_root(GlbNode("FoxRoot"))
    body = root.add_child(GlbNode("Body", primitives=[(body_mb, mat)]))
    body.add_child(GlbNode("HeadPivot", translation_px=(0, 8, 5.5), primitives=[(head_mb, mat)]))
    body.add_child(GlbNode("TailPivot", translation_px=(0, 8.5, -5.5), primitives=[(tail_mb, mat)]))
    root.add_child(GlbNode("LegFLPivot", translation_px=(2, 5, 4), primitives=[(leg_mb(), mat)]))
    root.add_child(GlbNode("LegFRPivot", translation_px=(-2, 5, 4), primitives=[(leg_mb(), mat)]))
    root.add_child(GlbNode("LegBLPivot", translation_px=(2, 5, -3.5), primitives=[(leg_mb(), mat)]))
    root.add_child(GlbNode("LegBRPivot", translation_px=(-2, 5, -3.5), primitives=[(leg_mb(), mat)]))
    g.write(out_path)


def build_iron_golem(out_path: str):
    """Articulated Iron Golem (~2.75m tall) with vine accents & glowing crimson eyes."""
    rng = RNG(1606)
    cv = Canvas(128, 128)
    em = Canvas(128, 128, fill=(0, 0, 0, 255))
    iron = [hex_rgba("#d8d6d0"), hex_rgba("#c8c5be"), hex_rgba("#e4e2dc"), hex_rgba("#b4b0a8")]
    iron_dark = [hex_rgba("#9c9890"), hex_rgba("#827e76")]
    vine = [hex_rgba("#4e7c2e"), hex_rgba("#3e6424"), hex_rgba("#62963c")]

    hr = paint_box_net(cv, 0, 0, 8, 10, 8, iron, rng)
    hfx, hfy, _, _ = hr["front"]
    cv.rect(hfx, hfy + 4, 8, 1, iron_dark[1])
    cv.rect(hfx + 1, hfy + 5, 2, 1, hex_rgba("#c62424"))
    cv.rect(hfx + 5, hfy + 5, 2, 1, hex_rgba("#c62424"))
    em.rect(hfx + 1, hfy + 5, 2, 1, hex_rgba("#ff3824"))
    em.rect(hfx + 5, hfy + 5, 2, 1, hex_rgba("#ff3824"))
    paint_box_net(cv, 24, 0, 2, 4, 2, iron_dark, rng)

    tr = paint_box_net(cv, 0, 40, 18, 12, 11, iron, rng)
    tfx, tfy, _, _ = tr["front"]
    cv.noise_rect(tfx + 2, tfy + 2, 5, 6, vine, rng)
    cv.noise_rect(tfx + 12, tfy + 1, 4, 8, vine, rng)
    paint_box_net(cv, 0, 70, 9, 5, 6, iron_dark, rng)
    paint_box_net(cv, 60, 21, 4, 30, 6, iron, rng)
    paint_box_net(cv, 37, 0, 6, 16, 5, iron, rng)

    torso_mb = MeshBuilder(128, 128)
    torso_mb.add_mc_box((18, 12, 11), (0, 27, 0), 0, 40)
    torso_mb.add_mc_box((9, 5, 6), (0, 18.5, 0), 0, 70)
    head_mb = MeshBuilder(128, 128)
    head_mb.add_mc_box((8, 10, 8), (0, 5, 1.5), 0, 0)
    head_mb.add_mc_box((2, 4, 2), (0, 1, 6.2), 24, 0)
    arm_l_mb = MeshBuilder(128, 128)
    arm_l_mb.add_mc_box((4, 30, 6), (0, -13, 0), 60, 21)
    arm_r_mb = MeshBuilder(128, 128)
    arm_r_mb.add_mc_box((4, 30, 6), (0, -13, 0), 60, 21)
    leg_l_mb = MeshBuilder(128, 128)
    leg_l_mb.add_mc_box((6, 16, 5), (0, -8, 0), 37, 0)
    leg_r_mb = MeshBuilder(128, 128)
    leg_r_mb.add_mc_box((6, 16, 5), (0, -8, 0), 37, 0)

    g = GlbBuilder("iron_golem")
    img = g.add_image(cv.to_png_bytes())
    em_img = g.add_image(em.to_png_bytes())
    mat = g.add_material("iron_golem_mat", img, emissive_image_idx=em_img, emissive_factor=(1.4, 0.4, 0.3), roughness=0.72)

    root = g.add_root(GlbNode("IronGolemRoot"))
    root.add_child(GlbNode("Torso", primitives=[(torso_mb, mat)]))
    root.add_child(GlbNode("HeadPivot", translation_px=(0, 33, 0), primitives=[(head_mb, mat)]))
    root.add_child(GlbNode("ArmLPivot", translation_px=(11, 31, 0), primitives=[(arm_l_mb, mat)]))
    root.add_child(GlbNode("ArmRPivot", translation_px=(-11, 31, 0), primitives=[(arm_r_mb, mat)]))
    root.add_child(GlbNode("LegLPivot", translation_px=(4.5, 16, 0), primitives=[(leg_l_mb, mat)]))
    root.add_child(GlbNode("LegRPivot", translation_px=(-4.5, 16, 0), primitives=[(leg_r_mb, mat)]))
    g.write(out_path)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    builders = {
        "pig.glb": build_pig,
        "cow.glb": build_cow,
        "sheep.glb": build_sheep,
        "chicken.glb": build_chicken,
        "zombie.glb": build_zombie,
        "skeleton.glb": build_skeleton,
        "creeper.glb": build_creeper,
        "spider.glb": build_spider,
        "player.glb": build_player,
        "wolf.glb": build_wolf,
        "villager.glb": build_villager,
        "enderman.glb": build_enderman,
        "slime.glb": build_slime,
        "fox.glb": build_fox,
        "iron_golem.glb": build_iron_golem,
    }
    for fname, fn in builders.items():
        path = os.path.join(OUT_DIR, fname)
        fn(path)
        size = os.path.getsize(path)
        print(f"WROTE {fname}: {size} bytes")


if __name__ == "__main__":
    main()
