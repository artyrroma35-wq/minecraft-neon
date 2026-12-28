"""
Core Blender 5.2.5 LTS (bpy + bmesh) voxel-accurate GLB builder for Minecraft Neon.

Conventions:
  - Minecraft coordinates: +X = left (model right when facing +Z), +Y = up, +Z = forward, ground = Y=0
  - Scale: 1 Minecraft pixel = 1/16 = 0.0625 world units (PX)
  - Blender Z-up mapping: MC (mx, my, mz) -> Blender (mx, -mz, my)
    With export_yup=True, Blender (bx, by, bz) -> glTF (bx, bz, -by) == MC (mx, my, mz)
  - Exact sRGB PNG textures written via pure Python zlib (zero gamma shift)
  - Strict NEAREST texture sampling (magFilter=9728, minFilter=9728, CLAMP_TO_EDGE)
"""

from __future__ import annotations

import json
import math
import os
import struct
import tempfile
import zlib
from typing import Dict, List, Optional, Tuple

import bpy
import bmesh
from mathutils import Euler, Vector

PX = 1.0 / 16.0


# ---------------------------------------------------------------------------
# Color & deterministic RNG helpers
# ---------------------------------------------------------------------------

def hex_rgba(h: str, a: int = 255) -> Tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def clamp_u8(v: float) -> int:
    return max(0, min(255, int(round(v))))


def shift_rgb(
    c: Tuple[int, int, int, int],
    dr: int,
    dg: Optional[int] = None,
    db: Optional[int] = None,
) -> Tuple[int, int, int, int]:
    if dg is None:
        dg = dr
    if db is None:
        db = dr
    return (clamp_u8(c[0] + dr), clamp_u8(c[1] + dg), clamp_u8(c[2] + db), c[3])


def blend_rgba(
    c1: Tuple[int, int, int, int],
    c2: Tuple[int, int, int, int],
    t: float,
) -> Tuple[int, int, int, int]:
    u = 1.0 - t
    return (
        clamp_u8(c1[0] * u + c2[0] * t),
        clamp_u8(c1[1] * u + c2[1] * t),
        clamp_u8(c1[2] * u + c2[2] * t),
        clamp_u8(c1[3] * u + c2[3] * t),
    )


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


# ---------------------------------------------------------------------------
# Pure-Python RGBA Canvas & PNG encoder (zero external deps inside Blender)
# ---------------------------------------------------------------------------

def _png_chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


class Canvas:
    def __init__(self, w: int, h: int, fill: Tuple[int, int, int, int] = (0, 0, 0, 0)):
        self.w = w
        self.h = h
        self.data = bytearray(w * h * 4)
        if fill != (0, 0, 0, 0):
            row = bytes(fill) * w
            for y in range(h):
                self.data[y * w * 4 : (y + 1) * w * 4] = row

    def set(self, x: int, y: int, col: Tuple[int, int, int, int]):
        if 0 <= x < self.w and 0 <= y < self.h:
            i = (y * self.w + x) * 4
            self.data[i] = col[0]
            self.data[i + 1] = col[1]
            self.data[i + 2] = col[2]
            self.data[i + 3] = col[3]

    def get(self, x: int, y: int) -> Tuple[int, int, int, int]:
        if 0 <= x < self.w and 0 <= y < self.h:
            i = (y * self.w + x) * 4
            return (self.data[i], self.data[i + 1], self.data[i + 2], self.data[i + 3])
        return (0, 0, 0, 0)

    def rect(self, x: int, y: int, w: int, h: int, col: Tuple[int, int, int, int]):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set(xx, yy, col)

    def noise_rect(
        self,
        x: int,
        y: int,
        w: int,
        h: int,
        palette: List[Tuple[int, int, int, int]],
        rng: RNG,
        weights: Optional[List[float]] = None,
    ):
        total = sum(weights) if weights else 0.0
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                if weights is None:
                    c = rng.choice(palette)
                else:
                    r = rng.rand() * total
                    acc = 0.0
                    c = palette[-1]
                    for col, wt in zip(palette, weights):
                        acc += wt
                        if r <= acc:
                            c = col
                            break
                self.set(xx, yy, c)

    def shade_jitter(
        self,
        x: int,
        y: int,
        w: int,
        h: int,
        base: Tuple[int, int, int, int],
        amp: int,
        rng: RNG,
    ):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                d = int((rng.rand() - 0.5) * 2.0 * amp)
                self.set(xx, yy, shift_rgb(base, d))

    def copy_rect(self, sx: int, sy: int, w: int, h: int, dx: int, dy: int, flip_x: bool = False):
        buf = [[self.get(sx + xx, sy + yy) for xx in range(w)] for yy in range(h)]
        for yy in range(h):
            for xx in range(w):
                tx = (w - 1 - xx) if flip_x else xx
                self.set(dx + tx, dy + yy, buf[yy][xx])

    def has_non_black(self) -> bool:
        d = self.data
        for i in range(0, len(d), 4):
            if d[i + 3] > 0 and (d[i] > 0 or d[i + 1] > 0 or d[i + 2] > 0):
                return True
        return False

    def to_png_bytes(self) -> bytes:
        raw = bytearray()
        stride = self.w * 4
        for y in range(self.h):
            raw.append(0)  # Filter type 0 (None)
            raw.extend(self.data[y * stride : (y + 1) * stride])
        ihdr = struct.pack(">IIBBBBB", self.w, self.h, 8, 6, 0, 0, 0)
        idat = zlib.compress(bytes(raw), level=6)
        return (
            b"\x89PNG\r\n\x1a\n"
            + _png_chunk(b"IHDR", ihdr)
            + _png_chunk(b"IDAT", idat)
            + _png_chunk(b"IEND", b"")
        )

    def save_png(self, path: str):
        with open(path, "wb") as f:
            f.write(self.to_png_bytes())


# ---------------------------------------------------------------------------
# Minecraft box net UV layout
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


def paint_box_net(
    cv: Canvas,
    u: int,
    v: int,
    w: int,
    h: int,
    d: int,
    palette: List[Tuple[int, int, int, int]],
    rng: RNG,
    face_tint: Optional[Dict[str, int]] = None,
    weights: Optional[List[float]] = None,
):
    rects = box_uv_rects(u, v, w, h, d)
    default_tints = {"top": 6, "bottom": -12, "front": 0, "back": -4, "left": -3, "right": -3}
    tints = face_tint if face_tint is not None else default_tints
    for face, (rx, ry, rw, rh) in rects.items():
        dt = tints.get(face, 0)
        pal = [shift_rgb(c, dt) for c in palette] if dt else palette
        cv.noise_rect(rx, ry, rw, rh, pal, rng, weights)


def paint_gradient_net(
    cv: Canvas,
    u: int,
    v: int,
    w: int,
    h: int,
    d: int,
    top_col: Tuple[int, int, int, int],
    bot_col: Tuple[int, int, int, int],
    rng: RNG,
    amp: int = 8,
):
    rects = box_uv_rects(u, v, w, h, d)
    for face, (rx, ry, rw, rh) in rects.items():
        if face == "top":
            cv.shade_jitter(rx, ry, rw, rh, top_col, amp, rng)
        elif face == "bottom":
            cv.shade_jitter(rx, ry, rw, rh, bot_col, amp, rng)
        else:
            for yy in range(rh):
                t = yy / max(1, rh - 1)
                c = blend_rgba(top_col, bot_col, t)
                for xx in range(rw):
                    jit = int((rng.rand() - 0.5) * 2 * amp)
                    cv.set(rx + xx, ry + yy, shift_rgb(c, jit))


# ---------------------------------------------------------------------------
# Coordinate conversion & GLB sampler normalizer
# ---------------------------------------------------------------------------

def mc_to_bl_vec(x: float, y: float, z: float) -> Tuple[float, float, float]:
    """Convert Minecraft (X, Y=up, Z=forward) -> Blender (X, Y=-Z, Z=Y)."""
    return (x, -z, y)


def mc_to_bl_euler(rx: float, ry: float, rz: float) -> Euler:
    """
    Convert Minecraft XYZ radians (around +X, +Y=up, +Z=forward) to Blender Euler.
    Since Blender (bx, by, bz) = (mx, -mz, my):
      rot around MC +X -> Blender +X (rx)
      rot around MC +Y -> Blender +Z (ry)
      rot around MC +Z -> Blender -Y (-rz)
    """
    return Euler((rx, -rz, ry), "XYZ")


def normalize_glb_samplers(glb_path: str):
    """
    Ensure every glTF sampler uses strict NEAREST (magFilter=9728, minFilter=9728)
    and CLAMP_TO_EDGE (33071) so Three.js never mipmap-blurs pixel art textures.
    """
    with open(glb_path, "rb") as f:
        data = f.read()
    magic, version, total_len = struct.unpack_from("<III", data, 0)
    if magic != 0x46546C67:
        raise ValueError(f"Not a GLB file: {glb_path}")
    json_len, json_type = struct.unpack_from("<II", data, 12)
    gltf = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    bin_off = 20 + json_len
    bin_chunk = data[bin_off:]

    changed = False
    for s in gltf.get("samplers", []):
        if s.get("magFilter") != 9728 or s.get("minFilter") != 9728:
            s["magFilter"] = 9728
            s["minFilter"] = 9728
            s["wrapS"] = 33071
            s["wrapT"] = 33071
            changed = True

    if not changed:
        return

    new_json = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    pad = (4 - (len(new_json) % 4)) % 4
    new_json += b" " * pad
    new_total = 12 + 8 + len(new_json) + len(bin_chunk)
    out = (
        struct.pack("<III", magic, version, new_total)
        + struct.pack("<II", len(new_json), 0x4E4F534A)
        + new_json
        + bin_chunk
    )
    with open(glb_path, "wb") as f:
        f.write(out)


# ---------------------------------------------------------------------------
# Blender 5.2.5 LTS Articulated Voxel Model Builder
# ---------------------------------------------------------------------------

class BlenderModelBuilder:
    def __init__(
        self,
        name: str,
        tex_w: int = 64,
        tex_h: int = 64,
        has_emissive: bool = False,
        translucent_outer: bool = False,
        double_sided: bool = False,
    ):
        self.name = name
        self.tex_w = tex_w
        self.tex_h = tex_h
        self.has_emissive = has_emissive
        self.translucent_outer = translucent_outer
        self.double_sided = double_sided

        self.cv = Canvas(tex_w, tex_h, (0, 0, 0, 0))
        self.em = Canvas(tex_w, tex_h, (0, 0, 0, 255)) if has_emissive else None

        # Reset Blender to a completely clean empty scene
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self.collection = self.scene.collection

        self._objects: Dict[str, bpy.types.Object] = {}
        self._materials: Dict[str, bpy.types.Material] = {}
        self._mesh_counter = 0

    def _build_pbr_maps(self):
        """
        Derive crisp per-texel tangent-space Normal Map (A=255) and glTF
        Metallic-Roughness Map (G=roughness, B=metalness) from the pixel-art albedo.
        """
        w, h = self.tex_w, self.tex_h
        nm = Canvas(w, h, (128, 128, 255, 255))
        mr = Canvas(w, h, (255, 224, 0, 255))

        def luma(x: int, y: int) -> float:
            r, g, b, a = self.cv.get(max(0, min(w - 1, x)), max(0, min(h - 1, y)))
            if a < 16:
                return 0.5
            return (0.299 * r + 0.587 * g + 0.114 * b) / 255.0

        for y in range(h):
            for x in range(w):
                r, g, b, a = self.cv.get(x, y)
                if a < 16:
                    continue
                # Sobel gradient for subtle tactile pixel-art relief
                gx = (luma(x + 1, y) - luma(x - 1, y)) * 1.65
                gy = (luma(x, y + 1) - luma(x, y - 1)) * 1.65
                nz = 1.0
                inv = 1.0 / math.sqrt(gx * gx + gy * gy + nz * nz)
                nx, ny, nz = -gx * inv, gy * inv, nz * inv
                nm.set(x, y, (
                    clamp_u8((nx * 0.5 + 0.5) * 255.0),
                    clamp_u8((ny * 0.5 + 0.5) * 255.0),
                    clamp_u8((nz * 0.5 + 0.5) * 255.0),
                    255,
                ))

                # Detect metallic gold / iron / diamond / trident highlights vs matte organic
                is_gold = (r > 205 and g > 155 and b < 95)
                is_cyan_metal = (b > 195 and g > 195 and r < 140)
                is_iron = (abs(r - g) < 14 and abs(g - b) < 14 and 170 <= r <= 235 and self.name == "iron_golem")
                if is_gold:
                    rough, metal = 92, 185   # gleaming gold sword/axe/belt/bracer
                elif is_cyan_metal:
                    rough, metal = 105, 140  # glowing trident / sculk core sheen
                elif is_iron:
                    rough, metal = 148, 115  # forged iron golem plates
                else:
                    # Subtle micro-roughness variation tied to pixel luminance
                    lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
                    rough = clamp_u8(215 + (0.5 - lum) * 32)
                    metal = 0
                mr.set(x, y, (255, rough, metal, 255))
        return nm, mr

    def _create_materials(self, tmp_dir: str):
        albedo_path = os.path.join(tmp_dir, f"{self.name}_albedo.png")
        self.cv.save_png(albedo_path)
        albedo_img = bpy.data.images.load(albedo_path)
        albedo_img.name = f"{self.name}_albedo"
        albedo_img.pack()

        nm_cv, mr_cv = self._build_pbr_maps()
        nm_path = os.path.join(tmp_dir, f"{self.name}_normal.png")
        nm_cv.save_png(nm_path)
        nm_img = bpy.data.images.load(nm_path)
        nm_img.name = f"{self.name}_normal"
        nm_img.colorspace_settings.name = "Non-Color"
        nm_img.pack()

        mr_path = os.path.join(tmp_dir, f"{self.name}_mr.png")
        mr_cv.save_png(mr_path)
        mr_img = bpy.data.images.load(mr_path)
        mr_img.name = f"{self.name}_mr"
        mr_img.colorspace_settings.name = "Non-Color"
        mr_img.pack()

        em_img = None
        if self.em is not None:
            em_path = os.path.join(tmp_dir, f"{self.name}_emissive.png")
            self.em.save_png(em_path)
            em_img = bpy.data.images.load(em_path)
            em_img.name = f"{self.name}_emissive"
            em_img.pack()

        def make_mat(mat_name: str, blend_mode: str = "OPAQUE", alpha_clip: bool = False, double_sided: bool = False):
            mat = bpy.data.materials.new(mat_name)
            mat.use_nodes = True
            mat.use_backface_culling = not (double_sided or self.double_sided)
            nt = mat.node_tree
            bsdf = nt.nodes["Principled BSDF"]
            if "Specular IOR Level" in bsdf.inputs:
                bsdf.inputs["Specular IOR Level"].default_value = 0.25

            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = albedo_img
            tex.interpolation = "Closest"
            tex.extension = "EXTEND"
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

            # Packed glTF Metallic-Roughness (G=Roughness, B=Metallic)
            mr_tex = nt.nodes.new("ShaderNodeTexImage")
            mr_tex.image = mr_img
            mr_tex.interpolation = "Closest"
            mr_tex.extension = "EXTEND"
            sep = nt.nodes.new("ShaderNodeSeparateColor")
            nt.links.new(mr_tex.outputs["Color"], sep.inputs["Color"])
            nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
            nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

            # Tangent-space pixel-bevel Normal Map
            nm_tex = nt.nodes.new("ShaderNodeTexImage")
            nm_tex.image = nm_img
            nm_tex.interpolation = "Closest"
            nm_tex.extension = "EXTEND"
            nm_node = nt.nodes.new("ShaderNodeNormalMap")
            nm_node.inputs["Strength"].default_value = 0.55
            nt.links.new(nm_tex.outputs["Color"], nm_node.inputs["Color"])
            nt.links.new(nm_node.outputs["Normal"], bsdf.inputs["Normal"])

            if blend_mode == "BLEND":
                nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
                if hasattr(mat, "blend_method"):
                    mat.blend_method = "BLEND"
                mat.surface_render_method = "BLENDED" if hasattr(mat, "surface_render_method") else "DITHERED"
            elif alpha_clip:
                nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
                if hasattr(mat, "blend_method"):
                    mat.blend_method = "CLIP"
                if hasattr(mat, "alpha_threshold"):
                    mat.alpha_threshold = 0.5

            if em_img is not None:
                em_tex = nt.nodes.new("ShaderNodeTexImage")
                em_tex.image = em_img
                em_tex.interpolation = "Closest"
                em_tex.extension = "EXTEND"
                nt.links.new(em_tex.outputs["Color"], bsdf.inputs["Emission Color"])
                bsdf.inputs["Emission Strength"].default_value = 1.0

            return mat

        self._materials["main"] = make_mat(f"{self.name}_mat", blend_mode="OPAQUE")
        self._materials["cutout"] = make_mat(f"{self.name}_cutout", blend_mode="OPAQUE", alpha_clip=True, double_sided=True)
        if self.translucent_outer:
            self._materials["translucent"] = make_mat(f"{self.name}_translucent", blend_mode="BLEND", double_sided=True)

    def pivot(
        self,
        name: str,
        pos_px: Tuple[float, float, float] = (0.0, 0.0, 0.0),
        parent: Optional[bpy.types.Object] = None,
        rot_rad: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    ) -> bpy.types.Object:
        empty = bpy.data.objects.new(name, None)
        empty.empty_display_type = "PLAIN_AXES"
        empty.empty_display_size = 0.1
        empty.location = mc_to_bl_vec(pos_px[0] * PX, pos_px[1] * PX, pos_px[2] * PX)
        empty.rotation_mode = "XYZ"
        empty.rotation_euler = mc_to_bl_euler(*rot_rad)
        self.collection.objects.link(empty)
        if parent is not None:
            empty.parent = parent
        self._objects[name] = empty
        return empty

    def add_boxes_mesh(
        self,
        name: str,
        boxes: List[dict],
        parent: Optional[bpy.types.Object] = None,
        pos_px: Tuple[float, float, float] = (0.0, 0.0, 0.0),
        rot_rad: Tuple[float, float, float] = (0.0, 0.0, 0.0),
        material_key: str = "main",
    ) -> bpy.types.Object:
        """
        Build a single Blender Mesh object from one or more Minecraft pixel boxes.
        Each box dict:
          size: (w, h, d) in Minecraft pixels
          center: (cx, cy, cz) in Minecraft pixels relative to this object's origin
          uv: box_uv_rects(u, v, uw, uh, ud)
          inflate: optional float in pixels (default 0.0)
          faces: optional list of face names (default all 6)
        """
        self._mesh_counter += 1
        mesh = bpy.data.meshes.new(f"{name}_mesh_{self._mesh_counter}")
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        eps = 0.002

        for b in boxes:
            sw, sh, sd = b["size"]
            inf = b.get("inflate", 0.0)
            cx, cy, cz = b.get("center", (0.0, 0.0, 0.0))
            uv_rects = b["uv"]
            allowed_faces = set(b.get("faces", ["front", "back", "left", "right", "top", "bottom"]))

            hx = (sw * 0.5 + inf) * PX
            hy = (sh * 0.5 + inf) * PX
            hz = (sd * 0.5 + inf) * PX
            ox, oy, oz = cx * PX, cy * PX, cz * PX

            # Face definitions in Minecraft coordinates (counter-clockwise outward normal):
            #   Corner order: (bottom-left, bottom-right, top-right, top-left) when looking AT the face
            face_defs = {
                "front": [  # +Z
                    (ox - hx, oy - hy, oz + hz),
                    (ox + hx, oy - hy, oz + hz),
                    (ox + hx, oy + hy, oz + hz),
                    (ox - hx, oy + hy, oz + hz),
                ],
                "back": [  # -Z
                    (ox + hx, oy - hy, oz - hz),
                    (ox - hx, oy - hy, oz - hz),
                    (ox - hx, oy + hy, oz - hz),
                    (ox + hx, oy + hy, oz - hz),
                ],
                "left": [  # +X
                    (ox + hx, oy - hy, oz + hz),
                    (ox + hx, oy - hy, oz - hz),
                    (ox + hx, oy + hy, oz - hz),
                    (ox + hx, oy + hy, oz + hz),
                ],
                "right": [  # -X
                    (ox - hx, oy - hy, oz - hz),
                    (ox - hx, oy - hy, oz + hz),
                    (ox - hx, oy + hy, oz + hz),
                    (ox - hx, oy + hy, oz - hz),
                ],
                "top": [  # +Y
                    (ox - hx, oy + hy, oz + hz),
                    (ox + hx, oy + hy, oz + hz),
                    (ox + hx, oy + hy, oz - hz),
                    (ox - hx, oy + hy, oz - hz),
                ],
                "bottom": [  # -Y
                    (ox - hx, oy - hy, oz - hz),
                    (ox + hx, oy - hy, oz - hz),
                    (ox + hx, oy - hy, oz + hz),
                    (ox - hx, oy - hy, oz + hz),
                ],
            }

            for fname, corners_mc in face_defs.items():
                if fname not in allowed_faces or fname not in uv_rects:
                    continue
                rx, ry, rw, rh = uv_rects[fname]
                if rw <= 0 or rh <= 0:
                    continue
                # Convert MC pixel rect (top-left origin) to Blender UV (bottom-left origin: v = 1 - y/H)
                u0 = (rx + eps) / self.tex_w
                u1 = (rx + rw - eps) / self.tex_w
                v_top = 1.0 - (ry + eps) / self.tex_h
                v_bot = 1.0 - (ry + rh - eps) / self.tex_h

                uvs = [
                    (u0, v_bot),  # bottom-left
                    (u1, v_bot),  # bottom-right
                    (u1, v_top),  # top-right
                    (u0, v_top),  # top-left
                ]

                verts = [bm.verts.new(mc_to_bl_vec(*pt)) for pt in corners_mc]
                face = bm.faces.new(verts)
                for loop, uv in zip(face.loops, uvs):
                    loop[uv_layer].uv = uv

        bm.normal_update()
        bm.to_mesh(mesh)
        bm.free()

        obj = bpy.data.objects.new(name, mesh)
        obj.location = mc_to_bl_vec(pos_px[0] * PX, pos_px[1] * PX, pos_px[2] * PX)
        obj.rotation_mode = "XYZ"
        obj.rotation_euler = mc_to_bl_euler(*rot_rad)
        obj["_mat_key"] = material_key
        self.collection.objects.link(obj)
        if parent is not None:
            obj.parent = parent
        self._objects[name] = obj
        return obj

    def export_glb(self, out_path: str):
        os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="mc_bl_") as tmp_dir:
            self._create_materials(tmp_dir)
            for obj in self.collection.objects:
                if obj.type == "MESH":
                    mk = obj.get("_mat_key", "main")
                    mat = self._materials.get(mk, self._materials["main"])
                    obj.data.materials.append(mat)
                    if "_mat_key" in obj:
                        del obj["_mat_key"]

            bpy.ops.export_scene.gltf(
                filepath=out_path,
                export_format="GLB",
                export_yup=True,
                export_apply=False,
                export_texcoords=True,
                export_normals=True,
                export_materials="EXPORT",
                export_image_format="AUTO",
                export_cameras=False,
                export_lights=False,
            )

        normalize_glb_samplers(out_path)
