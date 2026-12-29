#!/usr/bin/env python3
"""
Blender 5.2.5 LTS Master 3D Model Generator & Visual Audit Renderer for Minecraft Neon.

Builds all 30 articulated voxel-accurate .glb models in assets/models/:
  - 15 Overworld & Player models (tools/models_overworld.py)
  - 12 Nether / Ocean / Cave mobs + 3 Bosses (tools/models_extended.py)

Usage:
  blender --background --factory-startup --python tools/build_models_blender.py
  blender --background --factory-startup --python tools/build_models_blender.py -- --only pig,warden
  blender --background --factory-startup --python tools/build_models_blender.py -- --render-only /path/to/audit_dir
"""

from __future__ import annotations

import math
import os
import sys
import time

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
OUT_DIR = os.path.join(REPO_ROOT, "assets", "models")

if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
from mathutils import Vector

from models_overworld import OVERWORLD_BUILDERS
from models_extended import EXTENDED_BUILDERS
from models_v05 import V05_BUILDERS
from models_v10 import V10_BUILDERS

ALL_BUILDERS = {}
ALL_BUILDERS.update(OVERWORLD_BUILDERS)
ALL_BUILDERS.update(EXTENDED_BUILDERS)
ALL_BUILDERS.update(V05_BUILDERS)
ALL_BUILDERS.update(V10_BUILDERS)


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    only = None
    render_dir = None
    render_only = False
    i = 0
    while i < len(argv):
        if argv[i] == "--only" and i + 1 < len(argv):
            only = [s.strip() for s in argv[i + 1].split(",") if s.strip()]
            i += 2
        elif argv[i] == "--render-audit" and i + 1 < len(argv):
            render_dir = argv[i + 1]
            i += 2
        elif argv[i] == "--render-only" and i + 1 < len(argv):
            render_dir = argv[i + 1]
            render_only = True
            i += 2
        else:
            i += 1
    return only, render_dir, render_only


def render_glb_preview(glb_path: str, out_png: str, model_name: str):
    """Render a crisp 3/4 isometric studio preview of a GLB inside Blender 5.2.5 LTS."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # Import the exact exported GLB to verify real round-trip geometry & textures
    bpy.ops.import_scene.gltf(filepath=glb_path)

    # Compute world-space bounding box of all meshes
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for obj in scene.objects:
        if obj.type == "MESH":
            for corner in obj.bound_box:
                wc = obj.matrix_world @ Vector(corner)
                min_v.x = min(min_v.x, wc.x)
                min_v.y = min(min_v.y, wc.y)
                min_v.z = min(min_v.z, wc.z)
                max_v.x = max(max_v.x, wc.x)
                max_v.y = max(max_v.y, wc.y)
                max_v.z = max(max_v.z, wc.z)

    center = (min_v + max_v) * 0.5
    size = max_v - min_v
    radius = max(size.length * 0.52, 0.35)

    # Note: glTF +Z (front) imports into Blender as -Y (except ender_dragon which faces -Z -> +Y)
    cam_dir = Vector((-0.72, 0.72, 0.48)).normalized() if model_name == "ender_dragon" else Vector((-0.72, -0.78, 0.48)).normalized()
    cam_pos = center + cam_dir * (radius * 2.85)

    cam_data = bpy.data.cameras.new("AuditCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = max(size.x, size.y, size.z) * 1.48
    cam_data.clip_start = 0.01
    cam_data.clip_end = 200.0
    cam_obj = bpy.data.objects.new("AuditCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = cam_pos
    cam_obj.rotation_euler = (center - cam_pos).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    # Clean neutral studio world + key/fill sun lights
    world = bpy.data.worlds.new("AuditWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.045, 0.050, 0.065, 1.0)
        bg.inputs["Strength"].default_value = 0.85
    scene.world = world

    def add_sun(name, energy, rot_deg, color=(1.0, 1.0, 1.0)):
        ld = bpy.data.lights.new(name, type="SUN")
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        scene.collection.objects.link(lo)

    add_sun("KeySun", 2.4, (45, 15, -35), (1.0, 0.98, 0.95))
    add_sun("FillSun", 1.1, (55, -20, 135), (0.85, 0.92, 1.0))

    # Fast Cycles CPU (8 Oryon cores) with 12 samples — crisp, deterministic, zero EGL/display dependency
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 1
    scene.cycles.transparent_max_bounces = 4
    scene.render.resolution_x = 220
    scene.render.resolution_y = 220
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = out_png
    scene.view_settings.view_transform = "Standard"

    bpy.ops.render.render(write_still=True)


def main():
    only, render_dir, render_only = parse_args()
    names = only if only else list(ALL_BUILDERS.keys())
    os.makedirs(OUT_DIR, exist_ok=True)

    t0 = time.time()
    if not render_only:
        print(f"=== Blender {bpy.app.version_string} GLB Builder ({len(names)} models) ===")
        for name in names:
            if name not in ALL_BUILDERS:
                print(f"WARN: unknown model '{name}'", file=sys.stderr)
                continue
            out_path = os.path.join(OUT_DIR, f"{name}.glb")
            t1 = time.time()
            ALL_BUILDERS[name](out_path)
            sz = os.path.getsize(out_path)
            print(f"  BUILT {name:16s} -> {sz:6d} B ({time.time() - t1:.2f}s)")
        print(f"ALL_BUILT: {len(names)} models in {time.time() - t0:.1f}s")

    if render_dir:
        os.makedirs(render_dir, exist_ok=True)
        print(f"=== Blender {bpy.app.version_string} Visual Audit Render ({len(names)} models) ===")
        t_r = time.time()
        for name in names:
            glb_path = os.path.join(OUT_DIR, f"{name}.glb")
            out_png = os.path.join(render_dir, f"{name}.png")
            if not os.path.exists(glb_path):
                continue
            render_glb_preview(glb_path, out_png, name)
            print(f"  RENDERED {name:16s} -> {out_png}")
        print(f"ALL_RENDERED: {len(names)} previews in {time.time() - t_r:.1f}s")


if __name__ == "__main__":
    main()
