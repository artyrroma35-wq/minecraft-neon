#!/usr/bin/env python3
"""
Blender 5.2.5 LTS Cinema Showcase Renderer (Cycles + Intel OIDN 2.5.1 Albedo+Normal).
Imports our real 30 PBR .glb models into a Mojang-trailer-style voxel diorama
and renders 16:9 key art, 9:16 portrait title background, and 360-degree turntable frames.
"""

from __future__ import annotations

import math
import os
import sys
import time

import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
MODELS_DIR = os.path.join(REPO_ROOT, "assets", "models")


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.75, metallic=0.0, emission=None, emission_str=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_str
    return mat


def add_voxel_block(col, loc, size, mat, name="Block"):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (size[0], size[1], size[2])
    obj.data.materials.append(mat)
    return obj


def import_mob(name: str, loc: tuple, rot_z_deg: float = 0.0, scale: float = 1.0):
    path = os.path.join(MODELS_DIR, f"{name}.glb")
    if not os.path.exists(path):
        print(f"WARN: missing {path}")
        return None
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    after = set(bpy.context.scene.objects)
    new_objs = list(after - before)
    roots = [o for o in new_objs if o.parent is None]
    holder = bpy.data.objects.new(f"Holder_{name}", None)
    bpy.context.scene.collection.objects.link(holder)
    for r in roots:
        r.parent = holder
    holder.location = loc
    holder.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
    holder.scale = (scale, scale, scale)
    return holder


def build_diorama():
    clear_scene()
    scene = bpy.context.scene
    col = scene.collection

    # Rich twilight-horizon sky gradient (Mojang trailer mood: deep indigo zenith + warm amber horizon)
    world = bpy.data.worlds.new("CinemaWorld")
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 1.15
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.04, 0.06, 0.12, 1.0)
    e1 = ramp.color_ramp.elements.new(0.08)
    e1.color = (0.72, 0.36, 0.16, 1.0)  # golden sunset band at horizon
    e2 = ramp.color_ramp.elements.new(0.24)
    e2.color = (0.14, 0.22, 0.42, 1.0)
    ramp.color_ramp.elements[1].position = 0.70
    ramp.color_ramp.elements[1].color = (0.03, 0.06, 0.16, 1.0)
    nt.links.new(tex_coord.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    scene.world = world

    # Voxel diorama materials
    grass_top = make_mat("GrassTop", (0.28, 0.56, 0.16), roughness=0.88)
    dirt_mat = make_mat("Dirt", (0.36, 0.23, 0.14), roughness=0.92)
    deepslate = make_mat("Deepslate", (0.12, 0.14, 0.18), roughness=0.86)
    sculk = make_mat("Sculk", (0.03, 0.12, 0.16), roughness=0.45, emission=(0.06, 0.65, 0.72), emission_str=0.45)
    water = make_mat("Water", (0.06, 0.36, 0.64), roughness=0.08, metallic=0.1)
    netherrack = make_mat("Netherrack", (0.34, 0.11, 0.10), roughness=0.88)
    magma = make_mat("Magma", (0.85, 0.28, 0.04), roughness=0.4, emission=(1.0, 0.32, 0.04), emission_str=3.5)
    oak_log = make_mat("OakLog", (0.28, 0.18, 0.10), roughness=0.90)
    cherry = make_mat("CherryLeaves", (0.86, 0.48, 0.64), roughness=0.85)
    gold_blk = make_mat("GoldBlock", (0.94, 0.74, 0.14), roughness=0.22, metallic=0.85)

    # Stepped floating voxel island (X: -7..+7, Y: -5..+5, top at Z=0)
    for ix in range(-6, 7):
        for iy in range(-4, 5):
            dist = math.hypot(ix * 0.75, iy)
            if dist > 5.2:
                continue
            # Left = Overworld lush grass/cherry, Right = Deep Dark sculk, Back-center = Nether magma rim
            if ix >= 3:
                top_m = sculk if (ix + iy) % 2 == 0 else deepslate
                sub_m = deepslate
            elif iy >= 2 and ix >= -1:
                top_m = magma if (ix == 1 and iy == 3) else netherrack
                sub_m = netherrack
            elif ix <= -3 and iy <= -1:
                top_m = water
                sub_m = dirt_mat
            else:
                top_m = grass_top
                sub_m = dirt_mat
            add_voxel_block(col, (ix, iy, -0.5), (0.995, 0.995, 1.0), top_m, f"Tile_{ix}_{iy}")
            if dist < 4.3:
                add_voxel_block(col, (ix, iy, -1.5), (0.995, 0.995, 1.0), sub_m, f"Sub_{ix}_{iy}")

    # Stylized Cherry Tree on far left-back (-4.5, 2.5)
    for tz in range(4):
        add_voxel_block(col, (-4.5, 2.5, 0.5 + tz), (0.85, 0.85, 1.0), oak_log, f"Trunk_{tz}")
    for lx, ly, lz in [(-4.5, 2.5, 4.5), (-5.4, 2.5, 3.8), (-3.6, 2.5, 3.8), (-4.5, 1.6, 3.8), (-4.5, 3.4, 3.8), (-5.2, 1.8, 4.2)]:
        add_voxel_block(col, (lx, ly, lz), (1.1, 1.1, 1.0), cherry, "CherryCrown")

    # Ancient City gilded deepslate pillar on far right-back (+4.8, 2.5)
    for pz in range(4):
        add_voxel_block(col, (4.8, 2.5, 0.5 + pz), (0.95, 0.95, 1.0), gold_blk if pz == 3 else deepslate, f"Pillar_{pz}")

    # === HERO CAST: OUR REAL 36 BLENDER PBR .GLB MODELS (incl. v0.5 Breeze, Creaking, Horse, Evoker!) ===
    # Remember: glTF +Z (front) imports as Blender -Y, so rot_z_deg=0 faces camera at -Y!
    import_mob("player", (0.0, -1.2, 0.0), rot_z_deg=12)
    import_mob("warden", (3.2, 0.6, 0.0), rot_z_deg=-26)
    import_mob("creaking", (4.5, 1.8, 0.0), rot_z_deg=-32)
    import_mob("iron_golem", (-2.9, 0.7, 0.0), rot_z_deg=26)
    import_mob("horse", (-4.3, -0.4, 0.0), rot_z_deg=40)
    import_mob("breeze", (-1.5, 2.3, 1.3), rot_z_deg=18)
    import_mob("piglin_brute", (1.6, 1.6, 0.0), rot_z_deg=-15)
    import_mob("evoker", (2.2, -1.3, 0.0), rot_z_deg=-24)
    import_mob("blaze", (1.2, 3.0, 1.5), rot_z_deg=-10)
    import_mob("creeper", (-1.3, 1.5, 0.0), rot_z_deg=16)
    import_mob("wolf", (-1.5, -1.7, 0.0), rot_z_deg=28)
    import_mob("fox", (-0.6, -2.4, 0.0), rot_z_deg=35)
    import_mob("slime", (1.2, -2.0, 0.0), rot_z_deg=-22)
    import_mob("axolotl", (-3.4, -2.0, 0.0), rot_z_deg=30)
    import_mob("shulker", (4.2, -1.2, 0.0), rot_z_deg=-35)
    # Sky bosses soaring dramatically overhead!
    import_mob("ender_dragon", (-0.6, 4.6, 4.7), rot_z_deg=165, scale=0.62)
    import_mob("wither", (3.7, 3.8, 3.8), rot_z_deg=-22, scale=0.72)
    import_mob("ghast", (-4.3, 4.2, 4.0), rot_z_deg=25, scale=0.55)

    # Cinematic 3-point + thematic rim lighting
    def add_sun(name, energy, rot_deg, color):
        ld = bpy.data.lights.new(name, type="SUN")
        ld.energy = energy
        ld.color = color
        ld.angle = math.radians(2.5)
        lo = bpy.data.objects.new(name, ld)
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        col.objects.link(lo)

    def add_point(name, loc, energy, color, radius=0.6):
        ld = bpy.data.lights.new(name, type="POINT")
        ld.energy = energy
        ld.color = color
        ld.shadow_soft_size = radius
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        col.objects.link(lo)

    add_sun("SunsetKey", 3.8, (58, 12, -38), (1.0, 0.84, 0.64))
    add_sun("SkyFill", 1.1, (65, -25, 145), (0.58, 0.74, 1.0))
    # Deep Dark cyan glow near Warden
    add_point("SculkGlow", (3.2, -0.6, 1.8), 120.0, (0.14, 0.94, 0.96), 0.8)
    # Warm Nether fire glow near Blaze & Piglin Brute
    add_point("BlazeGlow", (1.2, 2.2, 2.0), 140.0, (1.0, 0.48, 0.12), 0.7)
    # Soft magenta End rim glow near Ender Dragon
    add_point("DragonRim", (-0.5, 3.2, 5.4), 220.0, (0.88, 0.32, 1.0), 1.4)

    # Cycles + Intel Open Image Denoise 2.5.1 (Albedo + Normal AOV) + AgX
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 6
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.15

    # Camera setup
    cam_data = bpy.data.cameras.new("CinemaCam")
    cam_data.lens = 36.0
    cam_data.clip_start = 0.05
    cam_data.clip_end = 200.0
    cam_obj = bpy.data.objects.new("CinemaCam", cam_data)
    col.objects.link(cam_obj)
    scene.camera = cam_obj
    return scene, cam_obj


def aim_camera(cam_obj, pos, target):
    cam_obj.location = Vector(pos)
    cam_obj.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    mode = argv[0] if argv else "stills"
    out_dir = argv[1] if len(argv) > 1 else "/data/user/0/com.agy/files/usr/tmp/cinema_045"
    os.makedirs(out_dir, exist_ok=True)

    scene, cam = build_diorama()

    if mode == "stills":
        # 1) 16:9 Hero Key Art & Desktop Title BG (640x360 -> Real-ESRGAN 4x -> 2560x1440!)
        t0 = time.time()
        scene.cycles.samples = 36
        scene.render.resolution_x = 640
        scene.render.resolution_y = 360
        scene.render.image_settings.file_format = "PNG"
        cam.data.lens = 29.0
        aim_camera(cam, (-0.3, -13.6, 3.6), (0.0, 0.8, 2.35))
        p16 = os.path.join(out_dir, "hero_16x9_base.png")
        scene.render.filepath = p16
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_16X9: {p16} ({time.time() - t0:.1f}s)")

        if len(argv) > 2 and argv[2] == "16x9-only":
            return

        # 2) 9:16 Portrait Mobile Title BG (360x640 -> Real-ESRGAN 4x -> 1440x2560!)
        t1 = time.time()
        cam.data.lens = 32.0
        scene.render.resolution_x = 360
        scene.render.resolution_y = 640
        aim_camera(cam, (0.2, -11.4, 3.4), (0.2, 0.8, 2.2))
        p9 = os.path.join(out_dir, "hero_9x16_base.png")
        scene.render.filepath = p9
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_9X16: {p9} ({time.time() - t1:.1f}s)")

    elif mode == "turntable":
        # 36 smooth 360-degree orbit frames -> 30fps -> RIFE 2x -> 60fps showcase video!
        n_frames = int(argv[2]) if len(argv) > 2 else 36
        scene.cycles.samples = 16
        scene.render.resolution_x = 640
        scene.render.resolution_y = 360
        scene.render.image_settings.file_format = "PNG"
        target = (0.0, 0.6, 1.75)
        radius = 10.6
        t0 = time.time()
        for f in range(n_frames):
            ang = (f / n_frames) * math.pi * 2.0 - math.pi * 0.5
            cx = math.cos(ang) * radius
            cy = math.sin(ang) * radius + 0.6
            cz = 3.2 + math.sin(ang * 2.0) * 0.35
            aim_camera(cam, (cx, cy, cz), target)
            fp = os.path.join(out_dir, f"frame_{f:04d}.png")
            scene.render.filepath = fp
            bpy.ops.render.render(write_still=True)
        print(f"RENDERED_TURNTABLE: {n_frames} frames in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
