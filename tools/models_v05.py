"""
6 New Minecraft 1.21–1.21.5+ v0.5 Pre-release Models built via Blender 5.2.5 LTS (PBR Normal + MR + Emissive):
  breeze, pillager, vindicator, evoker, horse, creaking
"""

from __future__ import annotations

import math
from models_blender_core import (
    BlenderModelBuilder,
    RNG,
    box_uv_rects,
    hex_rgba,
    paint_box_net,
    paint_gradient_net,
    shift_rgb,
)


# ---------------------------------------------------------------------------
# 31. BREEZE (height ~1.78, storm-lavender head, glowing yellow eyes, swirling wind vortex + rods)
# ---------------------------------------------------------------------------

def build_breeze(out_path: str):
    b = BlenderModelBuilder("breeze", 64, 64, has_emissive=True, translucent_outer=True)
    cv, em = b.cv, b.em
    rng = RNG(3131)

    head_pal = [hex_rgba("#9ca8cc"), hex_rgba("#8896be"), hex_rgba("#b0bce0"), hex_rgba("#7684ac")]
    brow_pal = [hex_rgba("#525e84"), hex_rgba("#3e486a")]
    eye_glow = hex_rgba("#ffe464")
    vortex_top = hex_rgba("#d8f4ff", 165)
    vortex_bot = hex_rgba("#7eb6e6", 130)
    rod_top = hex_rgba("#e2f4ff")
    rod_bot = hex_rgba("#7698cc")

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, head_pal, rng)
    # Iconic thick Breeze storm eyebrows & glowing yellow eyes on front (8,8,8,8)
    cv.rect(8, 10, 8, 2, brow_pal[0])
    cv.rect(9, 12, 2, 1, eye_glow);  em.rect(9, 12, 2, 1, eye_glow)
    cv.rect(13, 12, 2, 1, eye_glow); em.rect(13, 12, 2, 1, eye_glow)
    cv.rect(11, 14, 2, 1, brow_pal[1])

    # Swirling Wind Funnel (translucent tiers) 10x6x10 at (0,20)
    paint_gradient_net(cv, 0, 20, 10, 6, 10, vortex_top, vortex_bot, rng, amp=12)
    # Crisp wind swirl streaks
    for rx in (0, 10, 20, 30):
        cv.rect(rx + 2, 31, 6, 1, hex_rgba("#ffffff", 210))
        cv.rect(rx + 1, 34, 7, 1, hex_rgba("#c8ecff", 195))

    # Orbiting Breeze Wind Rods 2x6x2 at (44,0)
    paint_gradient_net(cv, 44, 0, 2, 6, 2, rod_top, rod_bot, rng, amp=8)
    paint_gradient_net(em, 44, 0, 2, 6, 2, hex_rgba("#a8e4ff"), hex_rgba("#34629c"), rng, amp=4)

    head_p = b.pivot("HeadPivot", (0, 23, 0))
    b.add_boxes_mesh("Head", [{"size": (8, 8, 8), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=head_p)

    # Tornado vortex body (3 stacked tapering translucent wind rings)
    body_p = b.pivot("Body", (0, 12, 0))
    b.add_boxes_mesh("WindVortex", [
        {"size": (13, 5, 13), "center": (0, 4.5, 0), "uv": box_uv_rects(0, 20, 10, 6, 10)},
        {"size": (9.5, 5, 9.5), "center": (0, -0.5, 0), "uv": box_uv_rects(0, 20, 10, 6, 10)},
        {"size": (5.5, 5, 5.5), "center": (0, -5.5, 0), "uv": box_uv_rects(0, 20, 10, 6, 10)},
    ], parent=body_p, material_key="translucent")

    # 4 orbiting breeze rods (reuses rig.rods animation cleanly!)
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0
        rp = b.pivot(f"Rod{i}", (math.cos(ang) * 7.5, 2.0, math.sin(ang) * 7.5), parent=body_p, rot_rad=(0.18, ang, 0.0))
        b.add_boxes_mesh(f"RodMesh{i}", [{"size": (2.2, 7.5, 2.2), "center": (0, 0, 0), "uv": box_uv_rects(44, 0, 2, 6, 2)}], parent=rp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 32. PILLAGER (height 2.06, grey illager, brown leather jacket, emerald eyes, Crossbow)
# ---------------------------------------------------------------------------

def build_pillager(out_path: str):
    b = BlenderModelBuilder("pillager", 64, 64)
    cv = b.cv
    rng = RNG(3232)

    skin = [hex_rgba("#929896"), hex_rgba("#828886"), hex_rgba("#a2a8a6")]
    jacket = [hex_rgba("#4e342a"), hex_rgba("#3e2820"), hex_rgba("#5e4034")]
    pants = [hex_rgba("#3c464e"), hex_rgba("#303840")]
    brow = hex_rgba("#242224")
    emerald = hex_rgba("#2ca038")
    white = hex_rgba("#f0f0f0")
    wood = [hex_rgba("#6e4622"), hex_rgba("#583618")]
    steel = [hex_rgba("#b0b8c0"), hex_rgba("#828a92")]

    # Head 8x10x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 10, 8, skin, rng)
    cv.rect(9, 11, 6, 1, brow)
    cv.set(9, 12, white);  cv.set(10, 12, emerald)
    cv.set(14, 12, white); cv.set(13, 12, emerald)
    cv.rect(10, 16, 4, 1, shift_rgb(skin[1], -28))

    # Nose 2x4x2 at (24,0)
    paint_box_net(cv, 24, 0, 2, 4, 2, skin, rng)

    # Torso coat 8x14x6 at (16,20)
    paint_box_net(cv, 16, 20, 8, 14, 6, jacket, rng)
    cv.rect(22, 32, 8, 2, hex_rgba("#2a1c16"))  # belt
    cv.rect(25, 32, 2, 2, hex_rgba("#d0a030"))  # brass buckle

    # Arms 4x12x4 at (44,22)
    paint_box_net(cv, 44, 22, 4, 12, 4, jacket, rng)
    for rx in (44, 48, 52, 56):
        cv.noise_rect(rx, 34, 4, 4, skin, rng)

    # Legs 4x12x4 at (0,22)
    paint_box_net(cv, 0, 22, 4, 12, 4, pants, rng)

    # Crossbow wood & bowstring at (0,44) and (16,44)
    paint_box_net(cv, 0, 44, 2, 2, 8, wood, rng)
    paint_box_net(cv, 20, 44, 8, 1, 2, steel, rng)

    b.add_boxes_mesh("Torso", [{"size": (8, 14, 5.5), "center": (0, 17, 0), "uv": box_uv_rects(16, 20, 8, 14, 6)}])

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [
        {"size": (8, 10, 8), "center": (0, 5, 0), "uv": box_uv_rects(0, 0, 8, 10, 8)},
        {"size": (2, 4, 2), "center": (0, 2, 5), "uv": box_uv_rects(24, 0, 2, 4, 2)},
    ], parent=head_p)

    arm_l = b.pivot("ArmLPivot", (-6, 22, 0), rot_rad=(-0.85, 0.25, 0.0))
    b.add_boxes_mesh("ArmL", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(44, 22, 4, 12, 4)}], parent=arm_l)

    arm_r = b.pivot("ArmRPivot", (6, 22, 0), rot_rad=(-0.92, -0.15, 0.0))
    b.add_boxes_mesh("ArmR", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(44, 22, 4, 12, 4)}], parent=arm_r)
    cb_p = b.pivot("Crossbow", (0, -9, 3.5), parent=arm_r)
    b.add_boxes_mesh("CrossbowMesh", [
        {"size": (1.6, 1.8, 9.5), "center": (0, 0, 2.5), "uv": box_uv_rects(0, 44, 2, 2, 8)},
        {"size": (10.5, 1.4, 2.0), "center": (0, 0.3, 6.2), "uv": box_uv_rects(20, 44, 8, 1, 2)},
    ], parent=cb_p)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 12, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(0, 22, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 33. VINDICATOR (height 2.06, slate-blue tunic, fierce brow, gleaming Iron Axe)
# ---------------------------------------------------------------------------

def build_vindicator(out_path: str):
    b = BlenderModelBuilder("vindicator", 64, 64)
    cv = b.cv
    rng = RNG(3333)

    skin = [hex_rgba("#909694"), hex_rgba("#808684"), hex_rgba("#a0a6a4")]
    tunic = [hex_rgba("#2f3c48"), hex_rgba("#24303a"), hex_rgba("#3b4a58")]
    trim = hex_rgba("#526878")
    brow = hex_rgba("#1c1c20")
    eye = hex_rgba("#3484c8")
    white = hex_rgba("#f0f0f0")
    wood = [hex_rgba("#6a4420"), hex_rgba("#543416")]
    iron = [hex_rgba("#dce2e8"), hex_rgba("#bcc4cc"), hex_rgba("#eef4fa")]

    paint_box_net(cv, 0, 0, 8, 10, 8, skin, rng)
    cv.rect(9, 11, 6, 1, brow)
    cv.set(9, 12, white);  cv.set(10, 12, eye)
    cv.set(14, 12, white); cv.set(13, 12, eye)
    paint_box_net(cv, 24, 0, 2, 4, 2, skin, rng)

    paint_box_net(cv, 16, 20, 8, 15, 6, tunic, rng)
    cv.rect(22, 26, 8, 2, trim)
    paint_box_net(cv, 44, 22, 4, 12, 4, tunic, rng)
    for rx in (44, 48, 52, 56):
        cv.noise_rect(rx, 34, 4, 4, skin, rng)
    paint_box_net(cv, 0, 22, 4, 12, 4, [hex_rgba("#2a2c32"), hex_rgba("#1e2024")], rng)
    paint_box_net(cv, 0, 44, 1, 10, 1, wood, rng)
    paint_box_net(cv, 10, 44, 1, 5, 4, iron, rng)

    b.add_boxes_mesh("Torso", [{"size": (8, 15, 5.5), "center": (0, 16.5, 0), "uv": box_uv_rects(16, 20, 8, 15, 6)}])
    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [
        {"size": (8, 10, 8), "center": (0, 5, 0), "uv": box_uv_rects(0, 0, 8, 10, 8)},
        {"size": (2, 4, 2), "center": (0, 2, 5), "uv": box_uv_rects(24, 0, 2, 4, 2)},
    ], parent=head_p)

    arm_l = b.pivot("ArmLPivot", (-6, 22, 0))
    b.add_boxes_mesh("ArmL", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(44, 22, 4, 12, 4)}], parent=arm_l)

    arm_r = b.pivot("ArmRPivot", (6, 22, 0), rot_rad=(-0.85, 0.0, 0.0))
    b.add_boxes_mesh("ArmR", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(44, 22, 4, 12, 4)}], parent=arm_r)
    axe_p = b.pivot("IronAxe", (0, -9, 3), parent=arm_r, rot_rad=(0.55, 0.0, 0.0))
    b.add_boxes_mesh("IronAxeMesh", [
        {"size": (1.0, 10.5, 1.2), "center": (0, 4.0, 0), "uv": box_uv_rects(0, 44, 1, 10, 1)},
        {"size": (1.2, 5.2, 4.2), "center": (0, 7.6, 1.8), "uv": box_uv_rects(10, 44, 1, 5, 4)},
    ], parent=axe_p)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 12, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(0, 22, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 34. EVOKER (height 2.06, black royal robe with golden trim, emerald eyes)
# ---------------------------------------------------------------------------

def build_evoker(out_path: str):
    b = BlenderModelBuilder("evoker", 64, 64)
    cv = b.cv
    rng = RNG(3434)

    skin = [hex_rgba("#929896"), hex_rgba("#828886"), hex_rgba("#a2a8a6")]
    robe = [hex_rgba("#1e1c22"), hex_rgba("#28262e"), hex_rgba("#16141a")]
    gold = [hex_rgba("#f0c230"), hex_rgba("#d8a61c"), hex_rgba("#ffe060")]
    brow = hex_rgba("#18181c")
    emerald = hex_rgba("#2eb848")
    white = hex_rgba("#f0f0f0")

    paint_box_net(cv, 0, 0, 8, 10, 8, skin, rng)
    cv.rect(9, 11, 6, 1, brow)
    cv.set(9, 12, white);  cv.set(10, 12, emerald)
    cv.set(14, 12, white); cv.set(13, 12, emerald)
    paint_box_net(cv, 24, 0, 2, 4, 2, skin, rng)

    # Royal black robe with gleaming gold front trim & hem
    paint_box_net(cv, 16, 20, 8, 18, 6, robe, rng)
    cv.rect(22, 26, 1, 16, gold[0]); cv.rect(29, 26, 1, 16, gold[0])
    for rx in (16, 22, 30, 36):
        cv.rect(rx, 42, 8, 2, gold[0])

    paint_box_net(cv, 44, 22, 4, 12, 4, robe, rng)
    for rx in (44, 48, 52, 56):
        cv.rect(rx, 32, 4, 2, gold[0])
        cv.noise_rect(rx, 34, 4, 4, skin, rng)

    paint_box_net(cv, 0, 22, 4, 12, 4, robe, rng)

    b.add_boxes_mesh("Torso", [{"size": (8.4, 18, 6), "center": (0, 15, 0), "uv": box_uv_rects(16, 20, 8, 18, 6)}])
    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [
        {"size": (8, 10, 8), "center": (0, 5, 0), "uv": box_uv_rects(0, 0, 8, 10, 8)},
        {"size": (2, 4, 2), "center": (0, 2, 5), "uv": box_uv_rects(24, 0, 2, 4, 2)},
    ], parent=head_p)

    # Raised spellcasting Evoker arms!
    arm_l = b.pivot("ArmLPivot", (-6, 22, 0), rot_rad=(-0.55, 0.0, 0.35))
    b.add_boxes_mesh("ArmL", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(44, 22, 4, 12, 4)}], parent=arm_l)
    arm_r = b.pivot("ArmRPivot", (6, 22, 0), rot_rad=(-0.55, 0.0, -0.35))
    b.add_boxes_mesh("ArmR", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(44, 22, 4, 12, 4)}], parent=arm_r)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 12, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(0, 22, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 35. HORSE (height ~1.72, chestnut coat, white blaze & socks, mane, TailPivot, toggleable Saddle)
# ---------------------------------------------------------------------------

def build_horse(out_path: str):
    b = BlenderModelBuilder("horse", 64, 64)
    cv = b.cv
    rng = RNG(3535)

    coat = [hex_rgba("#8e4c24"), hex_rgba("#7c401c"), hex_rgba("#a0582c"), hex_rgba("#6e3616")]
    mane = [hex_rgba("#2a180e"), hex_rgba("#382214"), hex_rgba("#1e1008")]
    white = [hex_rgba("#f2eee8"), hex_rgba("#e0dad2")]
    saddle_c = [hex_rgba("#6c3214"), hex_rgba("#56240c"), hex_rgba("#823e1a")]
    iron = hex_rgba("#c8ced6")
    hoof = hex_rgba("#26201c")
    black = hex_rgba("#121010")

    # Body 10x10x22 at (0,30)
    paint_box_net(cv, 0, 30, 10, 10, 22, coat, rng)

    # Neck 4x12x6 at (0,0)
    paint_box_net(cv, 0, 0, 4, 12, 6, coat, rng)

    # Head 6x5x7 at (24,0)
    paint_box_net(cv, 24, 0, 6, 5, 7, coat, rng)
    # White forehead blaze & dark horse eyes on sides
    cv.noise_rect(33, 7, 2, 4, white, rng)
    cv.set(27, 8, black); cv.set(39, 8, black)

    # Snout 4x4x5 at (24,14)
    paint_box_net(cv, 24, 14, 4, 4, 5, [shift_rgb(c, -12) for c in coat], rng)
    cv.set(30, 20, black); cv.set(31, 20, black)

    # Mane & Tail 2x12x2 at (52,0)
    paint_box_net(cv, 52, 0, 2, 12, 2, mane, rng)

    # Legs 3x13x3 at (46,16)
    paint_box_net(cv, 46, 16, 3, 13, 3, coat, rng)
    for rx in (46, 49, 52, 55):
        cv.noise_rect(rx, 27, 3, 3, white, rng)
        cv.rect(rx, 30, 3, 2, hoof)

    # Saddle 11x3x9 at (0,18? -> place at 0,18 no overlap with neck y=0..18)
    paint_box_net(cv, 40, 36, 6, 2, 6, saddle_c, rng)
    cv.rect(47, 42, 4, 1, iron)

    b.add_boxes_mesh("Body", [{"size": (10, 10, 22), "center": (0, 17, 0), "uv": box_uv_rects(0, 30, 10, 10, 22)}])

    # Toggleable Saddle node on horse's back!
    b.add_boxes_mesh("Saddle", [
        {"size": (10.8, 2.2, 9.5), "center": (0, 22.0, 0), "uv": box_uv_rects(40, 36, 6, 2, 6)},
        {"size": (11.2, 4.5, 2.0), "center": (0, 19.2, 0.5), "uv": box_uv_rects(40, 36, 6, 2, 6)},
    ])

    head_p = b.pivot("HeadPivot", (0, 21, 9.5), rot_rad=(0.25, 0.0, 0.0))
    b.add_boxes_mesh("Head", [
        {"size": (4.5, 11.5, 6.0), "center": (0, 4.5, 1.5), "uv": box_uv_rects(0, 0, 4, 12, 6)},
        {"size": (2.2, 11.0, 2.5), "center": (0, 5.2, -2.0), "uv": box_uv_rects(52, 0, 2, 12, 2)},  # mane
        {"size": (6.0, 5.2, 7.0), "center": (0, 10.5, 4.0), "uv": box_uv_rects(24, 0, 6, 5, 7)},
        {"size": (4.2, 4.0, 5.2), "center": (0, 9.6, 9.2), "uv": box_uv_rects(24, 14, 4, 4, 5)},
        {"size": (1.6, 3.0, 1.2), "center": (-2.0, 14.2, 2.5), "uv": box_uv_rects(24, 0, 6, 5, 7)},
        {"size": (1.6, 3.0, 1.2), "center": (2.0, 14.2, 2.5), "uv": box_uv_rects(24, 0, 6, 5, 7)},
    ], parent=head_p)

    tail_p = b.pivot("TailPivot", (0, 20.5, -11), rot_rad=(-0.45, 0.0, 0.0))
    b.add_boxes_mesh("Tail", [{"size": (3.0, 12.5, 3.0), "center": (0, -6.2, 0), "uv": box_uv_rects(52, 0, 2, 12, 2)}], parent=tail_p)

    for lname, lx, lz in [("LegFLPivot", -3.2, 8), ("LegFRPivot", 3.2, 8), ("LegBLPivot", -3.2, -8), ("LegBRPivot", 3.2, -8)]:
        lp = b.pivot(lname, (lx, 13, lz))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (3.2, 13, 3.2), "center": (0, -6.5, 0), "uv": box_uv_rects(46, 16, 3, 13, 3)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 36. CREAKING (height ~2.75, Pale Garden 1.21.4 twisted bark horror + 3 glowing orange eyes!)
# ---------------------------------------------------------------------------

def build_creaking(out_path: str):
    b = BlenderModelBuilder("creaking", 64, 64, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(3636)

    bark = [hex_rgba("#4e4c4a"), hex_rgba("#3e3c3a"), hex_rgba("#5e5b58"), hex_rgba("#2e2c2a")]
    inner = hex_rgba("#241e1c")
    orange = hex_rgba("#ff8218")
    orange_hi = hex_rgba("#ffd048")

    # Head 8x10x6 at (0,0) — asymmetric horror branch crown + 3 glowing orange eyes!
    paint_box_net(cv, 0, 0, 8, 10, 6, bark, rng)
    # 3 glowing orange eyes on front (6,6,8,10): left, right, third upper-right
    for ex, ey in [(7, 10), (8, 10), (11, 10), (12, 10), (10, 8), (11, 8)]:
        cv.set(ex, ey, orange); em.set(ex, ey, orange_hi)
    # Vertical bark fissures
    cv.rect(9, 12, 2, 3, inner)

    # Torso 10x14x6 at (0,20)
    paint_box_net(cv, 0, 20, 10, 14, 6, bark, rng)
    # Faint orange Creaking Heart slit inside torso chest
    cv.rect(10, 29, 2, 6, orange); em.rect(10, 29, 2, 6, orange)

    # Long gnarled Arms 3x22x3 at (36,0)
    paint_box_net(cv, 36, 0, 3, 22, 3, bark, rng)

    # Long gnarled Legs 3x18x3 at (48,0)
    paint_box_net(cv, 48, 0, 3, 18, 3, bark, rng)

    b.add_boxes_mesh("Torso", [
        {"size": (10, 14, 5.5), "center": (0, 25, 0), "uv": box_uv_rects(0, 20, 10, 14, 6)},
        # Asymmetric wooden shoulder branch spikes
        {"size": (4, 5, 4), "center": (-6.5, 33, 0), "uv": box_uv_rects(36, 0, 3, 22, 3)},
        {"size": (3, 7, 3), "center": (6.0, 34, 0), "uv": box_uv_rects(36, 0, 3, 22, 3)},
    ])

    head_p = b.pivot("HeadPivot", (0, 32, 0))
    b.add_boxes_mesh("Head", [
        {"size": (8, 10, 6), "center": (0, 5, 0), "uv": box_uv_rects(0, 0, 8, 10, 6)},
        {"size": (2.5, 5, 2.5), "center": (-3.5, 11.5, 0), "uv": box_uv_rects(36, 0, 3, 22, 3)},
        {"size": (2.0, 4, 2.0), "center": (3.2, 11.0, 0), "uv": box_uv_rects(36, 0, 3, 22, 3)},
    ], parent=head_p)

    for aname, ax in [("ArmLPivot", -7.0), ("ArmRPivot", 7.0)]:
        ap = b.pivot(aname, (ax, 30, 0))
        b.add_boxes_mesh(aname.replace("Pivot", ""), [
            {"size": (3.2, 22, 3.2), "center": (0, -10.5, 0), "uv": box_uv_rects(36, 0, 3, 22, 3)},
        ], parent=ap)

    for lname, lx in [("LegLPivot", -3.0), ("LegRPivot", 3.0)]:
        lp = b.pivot(lname, (lx, 18, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (3.2, 18, 3.2), "center": (0, -9, 0), "uv": box_uv_rects(48, 0, 3, 18, 3)},
        ], parent=lp)

    b.export_glb(out_path)


V05_BUILDERS = {
    "breeze": build_breeze,
    "pillager": build_pillager,
    "vindicator": build_vindicator,
    "evoker": build_evoker,
    "horse": build_horse,
    "creaking": build_creaking,
}
