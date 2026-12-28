"""
15 classic Minecraft 1.21.5+ Overworld & Player models built via Blender 5.2.5 LTS:
  pig, cow, sheep, chicken, zombie, skeleton, creeper, spider,
  wolf, villager, enderman, slime, fox, iron_golem, player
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
# 1. PIG (height ~0.94, exact JE3/BE2 proportions)
# ---------------------------------------------------------------------------

def build_pig(out_path: str):
    b = BlenderModelBuilder("pig", 64, 32)
    cv = b.cv
    rng = RNG(101)

    pink = [hex_rgba("#f0a5a2"), hex_rgba("#ea9794"), hex_rgba("#f4b2af"), hex_rgba("#e28a87")]
    pink_dark = hex_rgba("#c96e6b")
    snout_col = [hex_rgba("#f2a6a3"), hex_rgba("#e48d8a")]
    nostril = hex_rgba("#6b3332")
    hoof = hex_rgba("#8e4c4a")
    white = hex_rgba("#ffffff")
    black = hex_rgba("#181414")

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, pink, rng)
    # Eyes (white inner, black outer) on front (8,8,8,8)
    cv.set(9, 11, white);  cv.set(8, 11, black)
    cv.set(14, 11, white); cv.set(15, 11, black)
    # Subtle brow shadow
    cv.rect(8, 10, 8, 1, shift_rgb(pink[1], -10))

    # Snout 4x3x1 at (16,16)
    paint_box_net(cv, 16, 16, 4, 3, 1, snout_col, rng)
    cv.set(17, 18, nostril)
    cv.set(20, 18, nostril)
    cv.rect(17, 17, 4, 1, shift_rgb(snout_col[0], 8))

    # Body 10x8x16 at (28,8)
    paint_box_net(cv, 28, 8, 10, 8, 16, pink, rng)
    # Subtle warm back highlight & belly shadow
    cv.rect(44, 8, 10, 16, shift_rgb(pink[2], 4))
    cv.noise_rect(44, 8, 10, 16, [pink[0], pink[2], shift_rgb(pink[2], 6)], rng)

    # Legs 4x6x4 at (0,16)
    paint_box_net(cv, 0, 16, 4, 6, 4, pink, rng)
    for rx in (0, 4, 8, 12):
        cv.rect(rx, 24, 4, 2, pink_dark)
        cv.set(rx + 1, 25, hoof)
        cv.set(rx + 2, 25, hoof)

    b.add_boxes_mesh("Body", [{"size": (10, 8, 16), "center": (0, 10, 0), "uv": box_uv_rects(28, 8, 10, 8, 16)}])

    head_p = b.pivot("HeadPivot", (0, 12, 8))
    b.add_boxes_mesh("Head", [
        {"size": (8, 8, 8), "center": (0, 0, 3), "uv": box_uv_rects(0, 0, 8, 8, 8)},
        {"size": (4, 3, 1), "center": (0, -1.5, 7.5), "uv": box_uv_rects(16, 16, 4, 3, 1)},
    ], parent=head_p)

    for lname, lx, lz in [("LegFLPivot", -3, 5), ("LegFRPivot", 3, 5), ("LegBLPivot", -3, -6), ("LegBRPivot", 3, -6)]:
        lp = b.pivot(lname, (lx, 6, lz))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 6, 4), "center": (0, -3, 0), "uv": box_uv_rects(0, 16, 4, 6, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 2. COW (height ~1.44, exact JE5/BE2 dark brown + crisp white patches + horns + udder)
# ---------------------------------------------------------------------------

def build_cow(out_path: str):
    b = BlenderModelBuilder("cow", 64, 64)
    cv = b.cv
    rng = RNG(202)

    brown = [hex_rgba("#443626"), hex_rgba("#3b2e20"), hex_rgba("#4e3e2c"), hex_rgba("#34281b")]
    cream = [hex_rgba("#d8d4cc"), hex_rgba("#cac5bc"), hex_rgba("#e2dfd8")]
    horn_col = [hex_rgba("#9c9890"), hex_rgba("#827e78")]
    muzzle = hex_rgba("#2a221c")
    udder_col = [hex_rgba("#e2a6a6"), hex_rgba("#d49292")]
    white = hex_rgba("#ffffff")
    black = hex_rgba("#141212")
    hoof = hex_rgba("#221b15")

    # Head 8x8x6 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 6, brown, rng)
    # White forehead blaze
    cv.noise_rect(8, 6, 4, 4, cream, rng)
    cv.noise_rect(9, 10, 2, 2, cream, rng)
    # Eyes (white inner, black outer)
    cv.set(7, 9, white);  cv.set(6, 9, black)
    cv.set(12, 9, white); cv.set(13, 9, black)
    # Dark muzzle bottom of head front
    cv.rect(7, 11, 6, 3, shift_rgb(brown[1], -10))
    cv.set(8, 12, muzzle); cv.set(11, 12, muzzle)

    # Horns 1x3x1 at (22,0)
    paint_box_net(cv, 22, 0, 1, 3, 1, horn_col, rng)

    # Body 12x10x18 at (0,24)
    paint_box_net(cv, 0, 24, 12, 10, 18, brown, rng)
    # Crisp white cow patches on top (+Y: x=18..30, y=24..42) and sides
    cv.noise_rect(19, 26, 6, 6, cream, rng)
    cv.noise_rect(23, 33, 6, 7, cream, rng)
    cv.noise_rect(4, 43, 8, 6, cream, rng)   # right side
    cv.noise_rect(32, 44, 7, 5, cream, rng)  # left side
    cv.noise_rect(48, 43, 5, 5, cream, rng)  # back

    # Udder 4x2x6 at (46,0)
    paint_box_net(cv, 46, 0, 4, 2, 6, udder_col, rng)

    # Legs 4x12x4 at (0,52? -> place at 44,12)
    paint_box_net(cv, 44, 12, 4, 12, 4, brown, rng)
    # White socks on upper leg + dark hooves
    cv.noise_rect(48, 16, 4, 4, cream, rng)
    for rx in (44, 48, 52, 56):
        cv.rect(rx, 26, 4, 2, hoof)

    b.add_boxes_mesh("Body", [
        {"size": (12, 10, 18), "center": (0, 17, 0), "uv": box_uv_rects(0, 24, 12, 10, 18)},
        {"size": (4, 2, 6), "center": (0, 11, -3), "uv": box_uv_rects(46, 0, 4, 2, 6)},
    ])

    head_p = b.pivot("HeadPivot", (0, 20, 9))
    b.add_boxes_mesh("Head", [
        {"size": (8, 8, 6), "center": (0, 0, 3), "uv": box_uv_rects(0, 0, 8, 8, 6)},
        {"size": (1, 3, 1), "center": (-4.5, 4.5, 2), "uv": box_uv_rects(22, 0, 1, 3, 1)},
        {"size": (1, 3, 1), "center": (4.5, 4.5, 2), "uv": box_uv_rects(22, 0, 1, 3, 1)},
    ], parent=head_p)

    for lname, lx, lz in [("LegFLPivot", -4, 6), ("LegFRPivot", 4, 6), ("LegBLPivot", -4, -6), ("LegBRPivot", 4, -6)]:
        lp = b.pivot(lname, (lx, 12, lz))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(44, 12, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 3. SHEEP (height ~1.35, 3D fluffy wool overcoat + beige face & lower legs)
# ---------------------------------------------------------------------------

def build_sheep(out_path: str):
    b = BlenderModelBuilder("sheep", 64, 64)
    cv = b.cv
    rng = RNG(303)

    wool = [hex_rgba("#f0f0f0"), hex_rgba("#e2e2e2"), hex_rgba("#d5d5d5"), hex_rgba("#f7f7f7")]
    skin = [hex_rgba("#c8a892"), hex_rgba("#ba9982"), hex_rgba("#d2b49e")]
    nose = hex_rgba("#e8a8a8")
    hoof = hex_rgba("#524640")
    white = hex_rgba("#ffffff")
    black = hex_rgba("#1c1a1a")

    # Head skin 6x6x8 at (0,0)
    paint_box_net(cv, 0, 0, 6, 6, 8, skin, rng)
    # Cute sheep eyes on front (8,8,6,6)
    cv.set(8, 10, black);  cv.set(9, 10, white)
    cv.set(13, 10, black); cv.set(12, 10, white)
    # Pink nose
    cv.rect(10, 12, 2, 2, nose)

    # Head wool cap 6x6x6 at (0,16)
    paint_box_net(cv, 0, 16, 6, 6, 6, wool, rng)

    # Body wool 10x9x16 at (0,32)
    paint_box_net(cv, 0, 32, 10, 9, 16, wool, rng)

    # Leg skin 4x12x4 at (36,0)
    paint_box_net(cv, 36, 0, 4, 12, 4, skin, rng)
    for rx in (36, 40, 44, 48):
        cv.rect(rx, 14, 4, 2, hoof)

    # Upper leg wool cuff 4x6x4 at (36,18)
    paint_box_net(cv, 36, 18, 4, 6, 4, wool, rng)

    b.add_boxes_mesh("Body", [
        {"size": (10, 9, 16), "center": (0, 16.5, 0), "uv": box_uv_rects(0, 32, 10, 9, 16), "inflate": 0.45},
    ])

    head_p = b.pivot("HeadPivot", (0, 18, 8))
    b.add_boxes_mesh("Head", [
        {"size": (6, 6, 8), "center": (0, 0, 3), "uv": box_uv_rects(0, 0, 6, 6, 8)},
        {"size": (6, 6, 6), "center": (0, 0.2, 1.5), "uv": box_uv_rects(0, 16, 6, 6, 6), "inflate": 0.65},
    ], parent=head_p)

    for lname, lx, lz in [("LegFLPivot", -3, 5), ("LegFRPivot", 3, 5), ("LegBLPivot", -3, -6), ("LegBRPivot", 3, -6)]:
        lp = b.pivot(lname, (lx, 12, lz))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(36, 0, 4, 12, 4)},
            {"size": (4, 6, 4), "center": (0, -3, 0), "uv": box_uv_rects(36, 18, 4, 6, 4), "inflate": 0.50},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 4. CHICKEN (height ~0.88, crisp white feathers, yellow beak, red wattle, webbed feet)
# ---------------------------------------------------------------------------

def build_chicken(out_path: str):
    b = BlenderModelBuilder("chicken", 64, 32)
    cv = b.cv
    rng = RNG(404)

    white_f = [hex_rgba("#f2f2f2"), hex_rgba("#e5e5e5"), hex_rgba("#d8d8d8"), hex_rgba("#ffffff")]
    beak_col = [hex_rgba("#d6a438"), hex_rgba("#c28e26")]
    wattle_col = [hex_rgba("#d41c1c"), hex_rgba("#b21414")]
    foot_col = [hex_rgba("#e0be3e"), hex_rgba("#caa62e")]
    black = hex_rgba("#121212")

    # Head 4x6x3 at (0,0)
    paint_box_net(cv, 0, 0, 4, 6, 3, white_f, rng)
    cv.set(3, 5, black)
    cv.set(6, 5, black)

    # Beak 4x2x2 at (14,0)
    paint_box_net(cv, 14, 0, 4, 2, 2, beak_col, rng)

    # Wattle 2x2x2 at (14,6)
    paint_box_net(cv, 14, 6, 2, 2, 2, wattle_col, rng)

    # Body 6x6x8 at (0,12)
    paint_box_net(cv, 0, 12, 6, 6, 8, white_f, rng)

    # Wing 1x4x6 at (28,12)
    paint_box_net(cv, 28, 12, 1, 4, 6, [shift_rgb(c, -8) for c in white_f], rng)

    # Leg 3x5x3 at (26,0)
    paint_box_net(cv, 26, 0, 3, 5, 3, foot_col, rng)

    b.add_boxes_mesh("Body", [{"size": (6, 6, 8), "center": (0, 8, 0), "uv": box_uv_rects(0, 12, 6, 6, 8)}])

    head_p = b.pivot("HeadPivot", (0, 9.5, 4))
    b.add_boxes_mesh("Head", [
        {"size": (4, 6, 3), "center": (0, 2, 0.5), "uv": box_uv_rects(0, 0, 4, 6, 3)},
        {"size": (4, 2, 2), "center": (0, 1.5, 3), "uv": box_uv_rects(14, 0, 4, 2, 2)},
        {"size": (2, 2, 2), "center": (0, -0.5, 2.5), "uv": box_uv_rects(14, 6, 2, 2, 2)},
    ], parent=head_p)

    for wname, wx in [("WingLPivot", -3.5), ("WingRPivot", 3.5)]:
        wp = b.pivot(wname, (wx, 10.5, 0))
        b.add_boxes_mesh(wname.replace("Pivot", ""), [
            {"size": (1, 4, 6), "center": (0, -2, 0), "uv": box_uv_rects(28, 12, 1, 4, 6)},
        ], parent=wp)

    for lname, lx in [("LegLPivot", -1.5), ("LegRPivot", 1.5)]:
        lp = b.pivot(lname, (lx, 5, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (1, 5, 1), "center": (0, -2.5, 0), "uv": box_uv_rects(26, 0, 3, 5, 3)},
            {"size": (3, 0.6, 3), "center": (0, -4.7, 0.8), "uv": box_uv_rects(26, 0, 3, 5, 3)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 5. ZOMBIE (height 2.00, mottled olive-green skin, cyan tattered tunic, indigo pants)
# ---------------------------------------------------------------------------

def build_zombie(out_path: str):
    b = BlenderModelBuilder("zombie", 64, 64)
    cv = b.cv
    rng = RNG(505)

    skin = [hex_rgba("#5a7f42"), hex_rgba("#4d7038"), hex_rgba("#668d4b"), hex_rgba("#42622e")]
    eye = hex_rgba("#161d12")
    mouth = hex_rgba("#324a24")
    shirt = [hex_rgba("#00a6a6"), hex_rgba("#009494"), hex_rgba("#08b2b2"), hex_rgba("#008282")]
    pants = [hex_rgba("#3d3596"), hex_rgba("#332c82"), hex_rgba("#463da8")]
    shoe = hex_rgba("#5a5a60")

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, skin, rng)
    # Darker hair-line on top
    cv.noise_rect(8, 0, 8, 8, [shift_rgb(c, -14) for c in skin], rng)
    cv.rect(8, 8, 8, 2, shift_rgb(skin[3], -8))
    # Hollow dark zombie eyes + nose + grimace
    cv.rect(9, 11, 2, 1, eye)
    cv.rect(13, 11, 2, 1, eye)
    cv.rect(11, 12, 2, 1, mouth)
    cv.rect(10, 14, 4, 1, mouth)

    # Torso 8x12x4 at (16,16)
    paint_box_net(cv, 16, 16, 8, 12, 4, shirt, rng)
    # Tattered hem & neck cutout
    cv.rect(22, 20, 4, 1, skin[1])
    cv.set(21, 31, pants[0]); cv.set(25, 31, pants[1]); cv.set(26, 30, pants[0])

    # Arms 4x12x4 at (40,16)
    paint_box_net(cv, 40, 16, 4, 12, 4, skin, rng)
    # Short cyan sleeves on top 4px
    for rx in (40, 44, 48, 52):
        cv.noise_rect(rx, 20, 4, 4, shirt, rng)
    cv.noise_rect(44, 16, 4, 4, shirt, rng)

    # Legs 4x12x4 at (0,16)
    paint_box_net(cv, 0, 16, 4, 12, 4, pants, rng)
    for rx in (0, 4, 8, 12):
        cv.rect(rx, 30, 4, 2, shoe)

    b.add_boxes_mesh("Torso", [{"size": (8, 12, 4), "center": (0, 18, 0), "uv": box_uv_rects(16, 16, 8, 12, 4)}])

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [{"size": (8, 8, 8), "center": (0, 4, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=head_p)

    for aname, ax in [("ArmLPivot", -6), ("ArmRPivot", 6)]:
        ap = b.pivot(aname, (ax, 22, 0))
        b.add_boxes_mesh(aname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 4, 12, 4)},
        ], parent=ap)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 12, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(0, 16, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 6. SKELETON (height 2.00, weathered bone, ribcage, thin 2px limbs, wooden Bow)
# ---------------------------------------------------------------------------

def build_skeleton(out_path: str):
    b = BlenderModelBuilder("skeleton", 64, 32)
    cv = b.cv
    rng = RNG(606)

    bone = [hex_rgba("#cfcfcf"), hex_rgba("#bcbcbc"), hex_rgba("#dadada"), hex_rgba("#a8a8a8")]
    dark = hex_rgba("#222222")
    rib_gap = hex_rgba("#4a4a4a")
    wood = [hex_rgba("#6e4824"), hex_rgba("#58381b"), hex_rgba("#82562c")]
    string_col = [hex_rgba("#dcdcdc"), hex_rgba("#c4c4c4")]

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, bone, rng)
    cv.rect(9, 11, 2, 2, dark)
    cv.rect(13, 11, 2, 2, dark)
    cv.rect(11, 13, 2, 1, shift_rgb(dark, 25))
    cv.rect(9, 14, 6, 1, dark)

    # Torso 8x12x4 at (16,16)
    paint_box_net(cv, 16, 16, 8, 12, 4, bone, rng)
    # Ribcage dark gaps on front (20,20,8,12) and back
    for ry in (22, 24, 26, 28):
        cv.rect(21, ry, 2, 1, rib_gap)
        cv.rect(25, ry, 2, 1, rib_gap)

    # Thin limbs 2x12x2 at (40,16)
    paint_box_net(cv, 40, 16, 2, 12, 2, bone, rng)

    # Bow wood & string blocks at (48,0) and (54,0)
    paint_box_net(cv, 48, 0, 1, 4, 1, wood, rng)
    paint_box_net(cv, 54, 0, 1, 8, 1, string_col, rng)

    b.add_boxes_mesh("Torso", [{"size": (8, 12, 4), "center": (0, 18, 0), "uv": box_uv_rects(16, 16, 8, 12, 4)}])

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [{"size": (8, 8, 8), "center": (0, 4, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=head_p)

    arm_l = b.pivot("ArmLPivot", (-5, 22, 0))
    b.add_boxes_mesh("ArmL", [{"size": (2, 12, 2), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 2, 12, 2)}], parent=arm_l)

    arm_r = b.pivot("ArmRPivot", (5, 22, 0))
    b.add_boxes_mesh("ArmR", [{"size": (2, 12, 2), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 2, 12, 2)}], parent=arm_r)

    # Detailed curved Bow attached to ArmRPivot
    bow_p = b.pivot("Bow", (0, -9, 3), parent=arm_r)
    b.add_boxes_mesh("BowMesh", [
        {"size": (1.2, 4.5, 1.2), "center": (0, 0, 2.2), "uv": box_uv_rects(48, 0, 1, 4, 1)},
        {"size": (1.2, 3.5, 1.2), "center": (0, 3.6, 1.2), "uv": box_uv_rects(48, 0, 1, 4, 1)},
        {"size": (1.2, 3.5, 1.2), "center": (0, -3.6, 1.2), "uv": box_uv_rects(48, 0, 1, 4, 1)},
        {"size": (0.5, 10.2, 0.5), "center": (0, 0, 0.2), "uv": box_uv_rects(54, 0, 1, 8, 1)},
    ], parent=bow_p)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 12, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (2, 12, 2), "center": (0, -6, 0), "uv": box_uv_rects(40, 16, 2, 12, 2)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 7. CREEPER (height 1.625, iconic high-contrast speckled green camo + black frown)
# ---------------------------------------------------------------------------

def build_creeper(out_path: str):
    b = BlenderModelBuilder("creeper", 64, 32)
    cv = b.cv
    rng = RNG(707)

    camo = [
        hex_rgba("#4eb842"), hex_rgba("#64d255"), hex_rgba("#389c2e"),
        hex_rgba("#8ce07c"), hex_rgba("#287822"), hex_rgba("#b8f0ab"),
    ]
    weights = [0.30, 0.22, 0.20, 0.12, 0.10, 0.06]
    black = hex_rgba("#0d120c")
    toe = hex_rgba("#162014")

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, camo, rng, weights=weights)
    # Iconic Creeper face on front (8,8,8,8)
    cv.rect(9, 10, 2, 2, black)
    cv.rect(13, 10, 2, 2, black)
    cv.rect(11, 12, 2, 3, black)
    cv.rect(10, 13, 4, 2, black)
    cv.rect(10, 15, 1, 1, black)
    cv.rect(13, 15, 1, 1, black)

    # Torso 8x12x4 at (16,16)
    paint_box_net(cv, 16, 16, 8, 12, 4, camo, rng, weights=weights)

    # Feet 4x6x4 at (0,16)
    paint_box_net(cv, 0, 16, 4, 6, 4, camo, rng, weights=weights)
    for rx in (0, 4, 8, 12):
        cv.set(rx, 25, toe); cv.set(rx + 2, 25, toe); cv.set(rx + 3, 25, toe)

    b.add_boxes_mesh("Torso", [{"size": (8, 12, 4), "center": (0, 12, 0), "uv": box_uv_rects(16, 16, 8, 12, 4)}])

    head_p = b.pivot("HeadPivot", (0, 18, 0))
    b.add_boxes_mesh("Head", [{"size": (8, 8, 8), "center": (0, 4, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=head_p)

    for lname, lx, lz in [("LegFLPivot", -2, 4), ("LegFRPivot", 2, 4), ("LegBLPivot", -2, -4), ("LegBRPivot", 2, -4)]:
        lp = b.pivot(lname, (lx, 6, lz))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 6, 4), "center": (0, -3, 0), "uv": box_uv_rects(0, 16, 4, 6, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 8. SPIDER (height ~0.88, charcoal-brown fur, 8 glowing crimson eyes, 8 jointed legs)
# ---------------------------------------------------------------------------

def build_spider(out_path: str):
    b = BlenderModelBuilder("spider", 64, 32, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(808)

    fur = [hex_rgba("#342c28"), hex_rgba("#28211e"), hex_rgba("#423832"), hex_rgba("#1e1917")]
    red = hex_rgba("#e81818")
    red_bright = hex_rgba("#ff3628")
    fang = hex_rgba("#645a54")

    # Head 8x8x8 at (32,4)
    paint_box_net(cv, 32, 4, 8, 8, 8, fur, rng)
    # 8 glowing crimson eyes on front (40,12,8,8)
    eye_coords = [(41, 15), (42, 15), (45, 15), (46, 15), (41, 14), (46, 14), (43, 16), (44, 16)]
    for ex, ey in eye_coords:
        cv.set(ex, ey, red)
        em.set(ex, ey, red_bright)
    # Fangs
    cv.set(42, 18, fang); cv.set(45, 18, fang)

    # Neck/Cephalothorax 6x6x6 at (0,0)
    paint_box_net(cv, 0, 0, 6, 6, 6, fur, rng)

    # Abdomen 10x8x12 at (0,12)
    paint_box_net(cv, 0, 12, 10, 8, 12, fur, rng)
    # Subtle spider back markings
    cv.rect(14, 15, 4, 6, shift_rgb(fur[2], 12))

    # Leg 16x2x2 at (18,0)
    paint_box_net(cv, 18, 0, 16, 2, 2, fur, rng)
    # Subtle leg band highlights
    for bx in (22, 28, 34):
        cv.rect(bx, 2, 2, 2, shift_rgb(fur[2], 10))

    b.add_boxes_mesh("Body", [
        {"size": (6, 6, 6), "center": (0, 8, 0), "uv": box_uv_rects(0, 0, 6, 6, 6)},
        {"size": (10, 8, 12), "center": (0, 9, -9), "uv": box_uv_rects(0, 12, 10, 8, 12)},
    ])

    head_p = b.pivot("HeadPivot", (0, 8, 3))
    b.add_boxes_mesh("Head", [{"size": (8, 8, 8), "center": (0, 0, 4), "uv": box_uv_rects(32, 4, 8, 8, 8)}], parent=head_p)

    # 8 angled legs (grounded at y=0 via rz=±0.52)
    yaw_angles = [0.68, 0.24, -0.24, -0.68]
    for i, yaw in enumerate(yaw_angles):
        lp = b.pivot(f"LegL{i}Pivot", (-3.5, 8, 2 - i * 2.0), rot_rad=(0.0, yaw, 0.52))
        b.add_boxes_mesh(f"LegL{i}", [{"size": (16, 2, 2), "center": (-8, 0, 0), "uv": box_uv_rects(18, 0, 16, 2, 2)}], parent=lp)

        rp = b.pivot(f"LegR{i}Pivot", (3.5, 8, 2 - i * 2.0), rot_rad=(0.0, -yaw, -0.52))
        b.add_boxes_mesh(f"LegR{i}", [{"size": (16, 2, 2), "center": (8, 0, 0), "uv": box_uv_rects(18, 0, 16, 2, 2)}], parent=rp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 9. WOLF (height ~0.86, pale grey fur, thick mane, pointy ears, snout, Collar, TailPivot)
# ---------------------------------------------------------------------------

def build_wolf(out_path: str):
    b = BlenderModelBuilder("wolf", 64, 32)
    cv = b.cv
    rng = RNG(909)

    fur = [hex_rgba("#d8d6d2"), hex_rgba("#c8c6c2"), hex_rgba("#e4e2de"), hex_rgba("#b4b2ae")]
    mane = [hex_rgba("#c8c4be"), hex_rgba("#b8b4ae"), hex_rgba("#d6d2cc")]
    snout_c = [hex_rgba("#d4c8b8"), hex_rgba("#c2b4a2")]
    collar_c = [hex_rgba("#cc2424"), hex_rgba("#a81a1a")]
    black = hex_rgba("#181616")
    white = hex_rgba("#ffffff")

    # Head 6x6x4 at (0,0)
    paint_box_net(cv, 0, 0, 6, 6, 4, fur, rng)
    cv.set(5, 6, black); cv.set(4, 6, white)
    cv.set(8, 6, black); cv.set(9, 6, white)

    # Snout 3x3x4 at (0,10)
    paint_box_net(cv, 0, 10, 3, 3, 4, snout_c, rng)
    cv.rect(4, 14, 3, 1, black)

    # Ears 2x2x1 at (16,14)
    paint_box_net(cv, 16, 14, 2, 2, 1, fur, rng)
    cv.set(17, 15, shift_rgb(fur[3], -40))

    # Mane 8x6x7 at (21,0)
    paint_box_net(cv, 21, 0, 8, 6, 7, mane, rng)

    # Body 6x6x9 at (18,14)
    paint_box_net(cv, 18, 14, 6, 6, 9, fur, rng)

    # Collar 7x2x7 at (40,14)
    paint_box_net(cv, 40, 14, 7, 2, 7, collar_c, rng)

    # Legs 2x8x2 at (0,18)
    paint_box_net(cv, 0, 18, 2, 8, 2, fur, rng)

    # Tail 2x8x2 at (9,18)
    paint_box_net(cv, 9, 18, 2, 8, 2, mane, rng)

    b.add_boxes_mesh("Body", [
        {"size": (8, 6.5, 6), "center": (0, 10, 3), "uv": box_uv_rects(21, 0, 8, 6, 7)},
        {"size": (6, 6, 9), "center": (0, 10, -4), "uv": box_uv_rects(18, 14, 6, 6, 9)},
    ])
    b.add_boxes_mesh("Collar", [
        {"size": (6.6, 1.8, 6.6), "center": (0, 10.2, 6.2), "uv": box_uv_rects(40, 14, 7, 2, 7)},
    ])

    head_p = b.pivot("HeadPivot", (0, 10.5, 6.5))
    b.add_boxes_mesh("Head", [
        {"size": (6, 6, 4), "center": (0, 0, 2), "uv": box_uv_rects(0, 0, 6, 6, 4)},
        {"size": (3, 3, 4), "center": (0, -1.5, 5.5), "uv": box_uv_rects(0, 10, 3, 3, 4)},
        {"size": (2, 2, 1), "center": (-2, 4, 1.5), "uv": box_uv_rects(16, 14, 2, 2, 1)},
        {"size": (2, 2, 1), "center": (2, 4, 1.5), "uv": box_uv_rects(16, 14, 2, 2, 1)},
    ], parent=head_p)

    tail_p = b.pivot("TailPivot", (0, 11, -8.5), rot_rad=(-0.65, 0.0, 0.0))
    b.add_boxes_mesh("Tail", [{"size": (2, 8, 2), "center": (0, -4, 0), "uv": box_uv_rects(9, 18, 2, 8, 2)}], parent=tail_p)

    for lname, lx, lz in [("LegFLPivot", -1.8, 4), ("LegFRPivot", 1.8, 4), ("LegBLPivot", -1.8, -6.5), ("LegBRPivot", 1.8, -6.5)]:
        lp = b.pivot(lname, (lx, 8, lz))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (2, 8, 2), "center": (0, -4, 0), "uv": box_uv_rects(0, 18, 2, 8, 2)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 10. VILLAGER (height 2.00, tall head, unibrow, emerald eyes, 2x4x2 nose, folded arms, robe)
# ---------------------------------------------------------------------------

def build_villager(out_path: str):
    b = BlenderModelBuilder("villager", 64, 64)
    cv = b.cv
    rng = RNG(1010)

    skin = [hex_rgba("#c6947a"), hex_rgba("#ba876e"), hex_rgba("#d2a288")]
    robe = [hex_rgba("#6c4932"), hex_rgba("#5b3d28"), hex_rgba("#7a543a")]
    belt = hex_rgba("#3a2618")
    brow = hex_rgba("#462d1e")
    emerald = hex_rgba("#2c9632")
    white = hex_rgba("#ffffff")
    shoe = hex_rgba("#3e2b20")

    # Head 8x10x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 10, 8, skin, rng)
    # Dark unibrow on front (8,8,8,10)
    cv.rect(9, 11, 6, 1, brow)
    # Emerald eyes with white sclera
    cv.set(9, 12, white);  cv.set(10, 12, emerald)
    cv.set(14, 12, white); cv.set(13, 12, emerald)
    # Subtle mouth
    cv.rect(11, 16, 2, 1, shift_rgb(skin[1], -24))

    # Nose 2x4x2 at (24,0)
    paint_box_net(cv, 24, 0, 2, 4, 2, skin, rng)

    # Robe torso 8x18x6 at (16,20)
    paint_box_net(cv, 16, 20, 8, 18, 6, robe, rng)
    # Belt band
    for rx in (16, 22, 30, 36):
        cv.rect(rx, 35, 8, 2, belt)

    # Arms 4x8x4 at (44,22)
    paint_box_net(cv, 44, 22, 4, 8, 4, robe, rng)

    # Legs 4x12x4 at (0,22)
    paint_box_net(cv, 0, 22, 4, 12, 4, [shift_rgb(c, -10) for c in robe], rng)
    for rx in (0, 4, 8, 12):
        cv.rect(rx, 36, 4, 2, shoe)

    b.add_boxes_mesh("Torso", [{"size": (8, 18, 6), "center": (0, 15, 0), "uv": box_uv_rects(16, 20, 8, 18, 6)}])

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [
        {"size": (8, 10, 8), "center": (0, 5, 0), "uv": box_uv_rects(0, 0, 8, 10, 8)},
        {"size": (2, 4, 2), "center": (0, 2, 5), "uv": box_uv_rects(24, 0, 2, 4, 2)},
    ], parent=head_p)

    # Classic folded villager arms
    arm_l = b.pivot("ArmLPivot", (-6, 21, 0), rot_rad=(-0.75, 0.0, 0.15))
    b.add_boxes_mesh("ArmL", [{"size": (4, 8, 4), "center": (0, -3, 0), "uv": box_uv_rects(44, 22, 4, 8, 4)}], parent=arm_l)

    arm_r = b.pivot("ArmRPivot", (6, 21, 0), rot_rad=(-0.75, 0.0, -0.15))
    b.add_boxes_mesh("ArmR", [{"size": (4, 8, 4), "center": (0, -3, 0), "uv": box_uv_rects(44, 22, 4, 8, 4)}], parent=arm_r)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 12, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(0, 22, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 11. ENDERMAN (height 2.90, pitch-black, super-tall thin limbs, glowing violet eyes)
# ---------------------------------------------------------------------------

def build_enderman(out_path: str):
    b = BlenderModelBuilder("enderman", 64, 32, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(1111)

    void = [hex_rgba("#141418"), hex_rgba("#1c1c22"), hex_rgba("#0e0e12"), hex_rgba("#22202a")]
    eye_outer = hex_rgba("#d86cff")
    eye_center = hex_rgba("#ffb8ff")

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, void, rng)
    # Glowing 3px wide magenta eyes on front (8,8,8,8)
    for ex, col in [(8, eye_outer), (9, eye_center), (10, eye_outer), (13, eye_outer), (14, eye_center), (15, eye_outer)]:
        cv.set(ex, 12, col)
        em.set(ex, 12, col)

    # Torso 8x12x4 at (32,16)
    paint_box_net(cv, 32, 16, 8, 12, 4, void, rng)

    # Thin super-long limbs 2x28x2 at (56,0)
    paint_box_net(cv, 56, 0, 2, 28, 2, void, rng)

    b.add_boxes_mesh("Torso", [{"size": (8, 12, 4), "center": (0, 32, 0), "uv": box_uv_rects(32, 16, 8, 12, 4)}])

    head_p = b.pivot("HeadPivot", (0, 38, 0))
    b.add_boxes_mesh("Head", [{"size": (8, 8, 8), "center": (0, 4, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=head_p)

    for aname, ax in [("ArmLPivot", -5), ("ArmRPivot", 5)]:
        ap = b.pivot(aname, (ax, 36, 0))
        b.add_boxes_mesh(aname.replace("Pivot", ""), [
            {"size": (2, 28, 2), "center": (0, -14, 0), "uv": box_uv_rects(56, 0, 2, 28, 2)},
        ], parent=ap)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 26, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (2, 26, 2), "center": (0, -13, 0), "uv": box_uv_rects(56, 0, 2, 28, 2)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 12. SLIME (height 0.90, translucent lime jelly outer cube + opaque inner core & face)
# ---------------------------------------------------------------------------

def build_slime(out_path: str):
    b = BlenderModelBuilder("slime", 64, 32, translucent_outer=True)
    cv = b.cv
    rng = RNG(1212)

    jelly = [hex_rgba("#76d45e", 108), hex_rgba("#68c452", 108), hex_rgba("#86de6e", 108)]
    core = [hex_rgba("#5ab046", 255), hex_rgba("#4e9e3c", 255), hex_rgba("#66be50", 255)]
    face_dark = hex_rgba("#1e4818", 255)

    # Outer jelly 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, jelly, rng)

    # Inner core 6x6x6 at (0,16)
    paint_box_net(cv, 0, 16, 6, 6, 6, core, rng)
    # Recessed eyes & mouth on front (6,22,6,6)
    cv.rect(6, 23, 2, 2, face_dark)
    cv.rect(10, 23, 2, 2, face_dark)
    cv.set(9, 26, face_dark)

    b.add_boxes_mesh("Body", [
        {"size": (14.4, 14.4, 14.4), "center": (0, 7.2, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)},
    ], material_key="translucent")

    head_p = b.pivot("HeadPivot", (0, 7.2, 0))
    b.add_boxes_mesh("Core", [
        {"size": (11.2, 11.2, 11.2), "center": (0, 0, 0), "uv": box_uv_rects(0, 16, 6, 6, 6)},
    ], parent=head_p, material_key="main")

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 13. FOX (height ~0.68, burnt orange, white cheeks/tail-tip, black socks & ear-backs)
# ---------------------------------------------------------------------------

def build_fox(out_path: str):
    b = BlenderModelBuilder("fox", 64, 32)
    cv = b.cv
    rng = RNG(1313)

    orange = [hex_rgba("#e26b1e"), hex_rgba("#d25d14"), hex_rgba("#f07c2c"), hex_rgba("#c45210")]
    white = [hex_rgba("#f4f2ee"), hex_rgba("#e6e2dc")]
    dark = hex_rgba("#1e1a18")

    # Head 8x6x6 at (1,5)
    paint_box_net(cv, 1, 5, 8, 6, 6, orange, rng)
    # White cheeks & chin on front (7,11,8,6)
    cv.noise_rect(7, 15, 8, 2, white, rng)
    cv.set(7, 14, white[0]); cv.set(14, 14, white[0])
    # Cute fox eyes (white outer, black inner)
    cv.set(8, 13, dark);  cv.set(7, 13, white[0])
    cv.set(13, 13, dark); cv.set(14, 13, white[0])

    # Snout 4x2x3 at (6,18)
    paint_box_net(cv, 6, 18, 4, 2, 3, orange, rng)
    cv.rect(9, 22, 4, 1, white[0])
    cv.rect(10, 21, 2, 1, dark)

    # Ears 2x2x1 at (15,1)
    paint_box_net(cv, 15, 1, 2, 2, 1, [dark, shift_rgb(dark, 14)], rng)
    cv.set(16, 2, white[0])

    # Body 6x6x11 at (24,15)
    paint_box_net(cv, 24, 15, 6, 6, 11, orange, rng)

    # Legs 2x6x2 at (4,24)
    paint_box_net(cv, 4, 24, 2, 6, 2, [dark, shift_rgb(dark, 18)], rng)

    # Tail 4x5x9 at (30,0)
    paint_box_net(cv, 30, 0, 4, 5, 9, orange, rng)
    # Crisp white tail tip on back & rear 3px
    cv.noise_rect(48, 9, 4, 5, white, rng)
    cv.noise_rect(30, 9, 3, 5, white, rng)
    cv.noise_rect(45, 9, 3, 5, white, rng)
    cv.noise_rect(39, 0, 4, 3, white, rng)

    b.add_boxes_mesh("Body", [{"size": (6, 6, 11), "center": (0, 8, 0), "uv": box_uv_rects(24, 15, 6, 6, 11)}])

    head_p = b.pivot("HeadPivot", (0, 8, 5.5))
    b.add_boxes_mesh("Head", [
        {"size": (8, 6, 6), "center": (0, 0, 3), "uv": box_uv_rects(1, 5, 8, 6, 6)},
        {"size": (4, 2, 3), "center": (0, -2, 7.5), "uv": box_uv_rects(6, 18, 4, 2, 3)},
        {"size": (2, 2, 1), "center": (-3, 4, 2), "uv": box_uv_rects(15, 1, 2, 2, 1)},
        {"size": (2, 2, 1), "center": (3, 4, 2), "uv": box_uv_rects(15, 1, 2, 2, 1)},
    ], parent=head_p)

    tail_p = b.pivot("TailPivot", (0, 8, -5.5))
    b.add_boxes_mesh("Tail", [{"size": (4, 5, 9), "center": (0, 0, -4.5), "uv": box_uv_rects(30, 0, 4, 5, 9)}], parent=tail_p)

    for lname, lx, lz in [("LegFLPivot", -2, 3.5), ("LegFRPivot", 2, 3.5), ("LegBLPivot", -2, -3.5), ("LegBRPivot", 2, -3.5)]:
        lp = b.pivot(lname, (lx, 6, lz))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (2, 6, 2), "center": (0, -3, 0), "uv": box_uv_rects(4, 24, 2, 6, 2)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 14. IRON GOLEM (height 2.75, forged pale iron, vines/moss + yellow flowers, glowing eyes)
# ---------------------------------------------------------------------------

def build_iron_golem(out_path: str):
    b = BlenderModelBuilder("iron_golem", 128, 128, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(1414)

    iron = [hex_rgba("#d8d2ca"), hex_rgba("#c6bfb6"), hex_rgba("#e4dfd8"), hex_rgba("#b2aba2")]
    crack = hex_rgba("#6e6862")
    vine = [hex_rgba("#52862e"), hex_rgba("#6aa03c"), hex_rgba("#3e6a22")]
    flower = hex_rgba("#e8d044")
    eye_red = hex_rgba("#d83020")
    eye_glow = hex_rgba("#ff4828")
    brow = hex_rgba("#7a726a")

    # Head 8x10x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 10, 8, iron, rng)
    cv.rect(8, 11, 8, 2, brow)
    cv.set(9, 13, eye_red);  em.set(9, 13, eye_glow)
    cv.set(14, 13, eye_red); em.set(14, 13, eye_glow)
    # Forehead iron seam
    cv.rect(11, 8, 2, 3, crack)

    # Nose 2x4x2 at (24,0)
    paint_box_net(cv, 24, 0, 2, 4, 2, iron, rng)

    # Broad chest 18x12x11 at (0,40)
    paint_box_net(cv, 0, 40, 18, 12, 11, iron, rng)
    # Lush vine drapes across chest & shoulder (matching JE2/BE2)
    for vx, vy in [
        (12, 51), (13, 51), (13, 52), (14, 52), (14, 53), (14, 54), (15, 54), (15, 55), (15, 56), (16, 56), (16, 57),
        (23, 51), (24, 51), (24, 52), (25, 52), (25, 53), (26, 53), (26, 54), (27, 55),
    ]:
        cv.set(vx, vy, rng.choice(vine))
    cv.set(14, 53, flower); cv.set(25, 52, flower); cv.set(15, 56, flower)

    # Narrow waist 9x5x6 at (0,70) — warm forged iron (no black gap)
    paint_box_net(cv, 0, 70, 9, 5, 6, [shift_rgb(c, -6) for c in iron], rng)

    # Massive Arms 4x30x6 at (60,21)
    paint_box_net(cv, 60, 21, 4, 30, 6, iron, rng)
    for vy in range(27, 54):
        if vy % 2 == 0:
            cv.set(66 + (vy % 3), vy, rng.choice(vine))
            cv.set(67 + ((vy + 1) % 2), vy, rng.choice(vine))
        if vy in (31, 39, 47):
            cv.set(67, vy, flower)

    # Legs 6x16x5 at (37,0)
    paint_box_net(cv, 37, 0, 6, 16, 5, iron, rng)
    for vy in range(6, 20, 2):
        cv.set(43, vy, rng.choice(vine))
        cv.set(44, vy + 1, rng.choice(vine))

    b.add_boxes_mesh("Torso", [
        {"size": (18, 12, 11), "center": (0, 27, 0), "uv": box_uv_rects(0, 40, 18, 12, 11)},
        {"size": (10, 6, 7), "center": (0, 18.5, 0), "uv": box_uv_rects(0, 70, 9, 5, 6)},
    ])

    head_p = b.pivot("HeadPivot", (0, 33, 2))
    b.add_boxes_mesh("Head", [
        {"size": (8, 10, 8), "center": (0, 5, 0), "uv": box_uv_rects(0, 0, 8, 10, 8)},
        {"size": (2, 4, 2), "center": (0, 2, 5), "uv": box_uv_rects(24, 0, 2, 4, 2)},
    ], parent=head_p)

    for aname, ax in [("ArmLPivot", -11), ("ArmRPivot", 11)]:
        ap = b.pivot(aname, (ax, 32, 0))
        b.add_boxes_mesh(aname.replace("Pivot", ""), [
            {"size": (4, 30, 6), "center": (0, -14, 0), "uv": box_uv_rects(60, 21, 4, 30, 6)},
        ], parent=ap)

    for lname, lx in [("LegLPivot", -4.5), ("LegRPivot", 4.5)]:
        lp = b.pivot(lname, (lx, 16, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (6, 16, 5), "center": (0, -8, 0), "uv": box_uv_rects(37, 0, 6, 16, 5)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 15. PLAYER (Steve JE6, height 2.00, 3D hair/sleeve/shirt-hem layers + HeldAnchor)
# ---------------------------------------------------------------------------

def build_player(out_path: str):
    b = BlenderModelBuilder("player", 64, 64)
    cv = b.cv
    rng = RNG(1515)

    skin = [hex_rgba("#c69072"), hex_rgba("#ba8366"), hex_rgba("#d09b7c")]
    hair = [hex_rgba("#3e2616"), hex_rgba("#4c301c"), hex_rgba("#321e10")]
    shirt = [hex_rgba("#00a8a8"), hex_rgba("#009898"), hex_rgba("#0cb4b4")]
    pants = [hex_rgba("#3b44a8"), hex_rgba("#323a94"), hex_rgba("#444eb8")]
    shoe = hex_rgba("#525258")
    white = hex_rgba("#ffffff")
    eye_blue = hex_rgba("#4a4098")
    beard = hex_rgba("#5a3822")
    nose = hex_rgba("#a87054")

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, skin, rng)
    # Hair on top, back, sides, and bangs
    cv.noise_rect(8, 0, 8, 8, hair, rng)
    cv.noise_rect(24, 8, 8, 6, hair, rng)
    cv.noise_rect(0, 8, 8, 3, hair, rng); cv.noise_rect(0, 11, 2, 2, hair, rng)
    cv.noise_rect(16, 8, 8, 3, hair, rng); cv.noise_rect(22, 11, 2, 2, hair, rng)
    cv.noise_rect(8, 8, 8, 2, hair, rng); cv.set(8, 10, hair[0]); cv.set(15, 10, hair[0])
    # Iconic Steve eyes, nose & subtle beard
    cv.set(9, 12, white);  cv.set(10, 12, eye_blue)
    cv.set(14, 12, white); cv.set(13, 12, eye_blue)
    cv.rect(11, 13, 2, 1, nose)
    cv.rect(10, 14, 4, 2, beard)
    cv.rect(11, 14, 2, 1, shift_rgb(skin[1], -14))

    # Torso 8x12x4 at (16,16)
    paint_box_net(cv, 16, 16, 8, 12, 4, shirt, rng)
    # V-neck skin
    cv.rect(22, 20, 4, 1, skin[0]); cv.rect(23, 21, 2, 1, skin[1])
    # Untucked hem accent
    cv.rect(20, 31, 3, 1, pants[0])

    # Arms 4x12x4 at (40,16)
    paint_box_net(cv, 40, 16, 4, 12, 4, skin, rng)
    for rx in (40, 44, 48, 52):
        cv.noise_rect(rx, 20, 4, 4, shirt, rng)
    cv.noise_rect(44, 16, 4, 4, shirt, rng)

    # Legs 4x12x4 at (0,16)
    paint_box_net(cv, 0, 16, 4, 12, 4, pants, rng)
    for rx in (0, 4, 8, 12):
        cv.rect(rx, 30, 4, 2, shoe)

    body_root = b.pivot("BodyRoot", (0, 0, 0))
    b.add_boxes_mesh("Torso", [{"size": (8, 12, 4), "center": (0, 18, 0), "uv": box_uv_rects(16, 16, 8, 12, 4)}], parent=body_root)

    head_p = b.pivot("HeadPivot", (0, 24, 0), parent=body_root)
    b.add_boxes_mesh("Head", [{"size": (8, 8, 8), "center": (0, 4, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=head_p)

    arm_l = b.pivot("ArmLPivot", (-6, 22, 0), parent=body_root)
    b.add_boxes_mesh("ArmL", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 4, 12, 4)}], parent=arm_l)

    arm_r = b.pivot("ArmRPivot", (6, 22, 0), parent=body_root)
    b.add_boxes_mesh("ArmR", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 4, 12, 4)}], parent=arm_r)
    b.pivot("HeldAnchor", (0, -9.5, 2.5), parent=arm_r)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 12, 0), parent=body_root)
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(0, 16, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


OVERWORLD_BUILDERS = {
    "pig": build_pig,
    "cow": build_cow,
    "sheep": build_sheep,
    "chicken": build_chicken,
    "zombie": build_zombie,
    "skeleton": build_skeleton,
    "creeper": build_creeper,
    "spider": build_spider,
    "wolf": build_wolf,
    "villager": build_villager,
    "enderman": build_enderman,
    "slime": build_slime,
    "fox": build_fox,
    "iron_golem": build_iron_golem,
    "player": build_player,
}
