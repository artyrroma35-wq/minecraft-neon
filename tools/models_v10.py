"""
12 New Minecraft 1.21.5+ v1.0 Flagship Models built via Blender 5.2.5 LTS (PBR Normal + MR + Emissive):
  witch, ravager, strider, hoglin, cat, cave_spider, turtle, pufferfish,
  wandering_trader, llama, phantom, allay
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
# 37. WITCH (height ~2.35, purple robe, tall crooked black-green hat, wart nose)
# ---------------------------------------------------------------------------

def build_witch(out_path: str):
    b = BlenderModelBuilder("witch", 64, 64, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(3701)

    skin = [hex_rgba("#c8a88e"), hex_rgba("#ba9a80"), hex_rgba("#d4b69c")]
    robe = [hex_rgba("#4c2672"), hex_rgba("#3e1e5e"), hex_rgba("#5a2e86")]
    hat = [hex_rgba("#1e2024"), hex_rgba("#2a2c32"), hex_rgba("#16181c")]
    band = [hex_rgba("#388e3c"), hex_rgba("#2e7d32")]
    eye_purple = hex_rgba("#9c38e8")

    paint_box_net(cv, 0, 0, 8, 10, 8, skin, rng)
    cv.rect(9, 11, 2, 1, hex_rgba("#241e20"))
    cv.rect(13, 11, 2, 1, hex_rgba("#241e20"))
    cv.set(9, 12, hex_rgba("#f0f0f0")); cv.set(10, 12, eye_purple); em.set(10, 12, eye_purple)
    cv.set(14, 12, hex_rgba("#f0f0f0")); cv.set(13, 12, eye_purple); em.set(13, 12, eye_purple)
    paint_box_net(cv, 0, 20, 8, 14, 6, robe, rng)
    paint_box_net(cv, 32, 0, 10, 2, 10, hat, rng)
    paint_box_net(cv, 32, 14, 6, 6, 6, hat, rng)
    cv.rect(38, 22, 6, 2, band[0])
    paint_box_net(cv, 0, 42, 4, 10, 4, robe, rng)
    paint_box_net(cv, 20, 42, 2, 4, 2, [hex_rgba("#c09878"), hex_rgba("#9e785c")], rng)

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [
        {"size": (8, 10, 8), "center": (0, 5, 0), "uv": box_uv_rects(0, 0, 8, 10, 8)},
        {"size": (2, 4, 2), "center": (0, 2.5, 4.8), "uv": box_uv_rects(20, 42, 2, 4, 2)},
        {"size": (10.5, 2, 10.5), "center": (0, 10.5, 0), "uv": box_uv_rects(32, 0, 10, 2, 10)},
        {"size": (6.5, 5, 6.5), "center": (0, 14, -0.4), "uv": box_uv_rects(32, 14, 6, 6, 6)},
        {"size": (3.8, 4.2, 3.8), "center": (0.3, 18.2, -1.2), "uv": box_uv_rects(32, 14, 6, 6, 6)},
    ], parent=head_p)

    body_p = b.pivot("Body", (0, 14, 0))
    b.add_boxes_mesh("Torso", [{"size": (8, 14, 6), "center": (0, 3, 0), "uv": box_uv_rects(0, 20, 8, 14, 6)}], parent=body_p)

    for side, sgn in (("L", -1), ("R", 1)):
        ap = b.pivot(f"Arm{side}Pivot", (sgn * 6, 22, 0))
        b.add_boxes_mesh(f"Arm{side}", [{"size": (4, 10, 4), "center": (0, -4, 0), "uv": box_uv_rects(0, 42, 4, 10, 4)}], parent=ap)
        lp = b.pivot(f"Leg{side}Pivot", (sgn * 2, 10, 0))
        b.add_boxes_mesh(f"Leg{side}", [{"size": (4, 10, 4), "center": (0, -5, 0), "uv": box_uv_rects(0, 42, 4, 10, 4)}], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 38. RAVAGER (massive armored raid beast, height ~2.25, curved horns, iron saddle)
# ---------------------------------------------------------------------------

def build_ravager(out_path: str):
    b = BlenderModelBuilder("ravager", 64, 64, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(3802)

    hide = [hex_rgba("#585a60"), hex_rgba("#4c4e54"), hex_rgba("#686a72")]
    armor = [hex_rgba("#7c808a"), hex_rgba("#9296a0"), hex_rgba("#525660")]
    horn = [hex_rgba("#d8d4c6"), hex_rgba("#c0bba8")]
    saddle = [hex_rgba("#6c3e26"), hex_rgba("#542e1a")]
    eye = hex_rgba("#e83a28")

    paint_box_net(cv, 0, 0, 12, 10, 12, hide, rng)
    cv.rect(14, 14, 2, 2, eye); em.rect(14, 14, 2, 2, eye)
    cv.rect(20, 14, 2, 2, eye); em.rect(20, 14, 2, 2, eye)
    cv.rect(13, 12, 10, 2, armor[0])
    paint_box_net(cv, 0, 24, 16, 14, 14, hide, rng)
    cv.rect(18, 38, 12, 6, saddle[0])
    paint_box_net(cv, 44, 0, 4, 10, 4, horn, rng)
    paint_box_net(cv, 0, 50, 6, 10, 6, armor, rng)

    body_p = b.pivot("Body", (0, 18, 0))
    b.add_boxes_mesh("Torso", [
        {"size": (18, 16, 22), "center": (0, 2, -2), "uv": box_uv_rects(0, 24, 16, 14, 14)},
    ], parent=body_p)

    head_p = b.pivot("HeadPivot", (0, 21, 13))
    b.add_boxes_mesh("Head", [
        {"size": (14, 14, 14), "center": (0, 0, 4), "uv": box_uv_rects(0, 0, 12, 10, 12)},
        {"size": (3.2, 11, 3.2), "center": (-8, 5, 6), "uv": box_uv_rects(44, 0, 4, 10, 4)},
        {"size": (3.2, 11, 3.2), "center": (8, 5, 6), "uv": box_uv_rects(44, 0, 4, 10, 4)},
    ], parent=head_p)

    for idx, (lx, lz) in enumerate(((-7, 7), (7, 7), (-7, -10), (7, -10))):
        lp = b.pivot(f"Leg{idx}Pivot", (lx, 12, lz))
        b.add_boxes_mesh(f"Leg{idx}", [{"size": (6, 12, 6), "center": (0, -6, 0), "uv": box_uv_rects(0, 50, 6, 10, 6)}], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 39. STRIDER (Nether lava walker, height ~1.72, warm crimson head-body, wispy bristles)
# ---------------------------------------------------------------------------

def build_strider(out_path: str):
    b = BlenderModelBuilder("strider", 64, 64)
    cv = b.cv
    rng = RNG(3903)

    body_pal = [hex_rgba("#a83842"), hex_rgba("#922e38"), hex_rgba("#bc444e")]
    leg_pal = [hex_rgba("#5c3a44"), hex_rgba("#4c2e38")]
    bristle = [hex_rgba("#e2dce4"), hex_rgba("#c8c0cc")]

    paint_box_net(cv, 0, 0, 14, 12, 14, body_pal, rng)
    cv.rect(16, 18, 2, 2, hex_rgba("#1e1a1e"))
    cv.rect(24, 18, 2, 2, hex_rgba("#1e1a1e"))
    cv.rect(18, 21, 6, 2, hex_rgba("#6e2028"))
    paint_box_net(cv, 0, 30, 4, 14, 4, leg_pal, rng)
    paint_box_net(cv, 20, 30, 6, 2, 10, bristle, rng)

    body_p = b.pivot("Body", (0, 19, 0))
    b.add_boxes_mesh("HeadBody", [
        {"size": (16, 14, 16), "center": (0, 1, 0), "uv": box_uv_rects(0, 0, 14, 12, 14)},
        {"size": (5, 1.5, 12), "center": (-10, 4.5, 0), "uv": box_uv_rects(20, 30, 6, 2, 10)},
        {"size": (5, 1.5, 12), "center": (10, 4.5, 0), "uv": box_uv_rects(20, 30, 6, 2, 10)},
        {"size": (5, 1.5, 12), "center": (-10, 0.5, 0), "uv": box_uv_rects(20, 30, 6, 2, 10)},
        {"size": (5, 1.5, 12), "center": (10, 0.5, 0), "uv": box_uv_rects(20, 30, 6, 2, 10)},
    ], parent=body_p)

    for side, sgn in (("L", -1), ("R", 1)):
        lp = b.pivot(f"Leg{side}Pivot", (sgn * 4.5, 14, 0))
        b.add_boxes_mesh(f"Leg{side}", [{"size": (4, 14, 4), "center": (0, -7, 0), "uv": box_uv_rects(0, 30, 4, 14, 4)}], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 40. HOGLIN (Nether boar, height ~1.45, curved white tusks, bristled mane)
# ---------------------------------------------------------------------------

def build_hoglin(out_path: str):
    b = BlenderModelBuilder("hoglin", 64, 64)
    cv = b.cv
    rng = RNG(4004)

    skin = [hex_rgba("#b86c58"), hex_rgba("#a45c4a"), hex_rgba("#c87c66")]
    mane = [hex_rgba("#eae0d4"), hex_rgba("#d4c8ba")]
    tusk = [hex_rgba("#f4f0e4"), hex_rgba("#dcd6c4")]
    hoof = [hex_rgba("#4e342c"), hex_rgba("#3e2820")]

    paint_box_net(cv, 0, 0, 12, 10, 14, skin, rng)
    paint_box_net(cv, 0, 26, 12, 8, 10, skin, rng)
    cv.rect(12, 34, 2, 2, hex_rgba("#ffffff"))
    cv.rect(20, 34, 2, 2, hex_rgba("#ffffff"))
    paint_box_net(cv, 44, 0, 2, 8, 2, tusk, rng)
    paint_box_net(cv, 44, 16, 4, 10, 4, hoof, rng)
    paint_box_net(cv, 44, 34, 4, 5, 10, mane, rng)

    body_p = b.pivot("Body", (0, 14, 0))
    b.add_boxes_mesh("Torso", [
        {"size": (14, 12, 20), "center": (0, 1, 0), "uv": box_uv_rects(0, 0, 12, 10, 14)},
        {"size": (3.5, 4.5, 16), "center": (0, 8.5, 0), "uv": box_uv_rects(44, 34, 4, 5, 10)},
    ], parent=body_p)

    head_p = b.pivot("HeadPivot", (0, 15, 11))
    b.add_boxes_mesh("Head", [
        {"size": (14, 8, 11), "center": (0, 0, 4.5), "uv": box_uv_rects(0, 26, 12, 8, 10)},
        {"size": (2.2, 7.5, 2.2), "center": (-7.5, 2, 7.5), "uv": box_uv_rects(44, 0, 2, 8, 2)},
        {"size": (2.2, 7.5, 2.2), "center": (7.5, 2, 7.5), "uv": box_uv_rects(44, 0, 2, 8, 2)},
    ], parent=head_p)

    for idx, (lx, lz) in enumerate(((-5, 6), (5, 6), (-5, -7), (5, -7))):
        lp = b.pivot(f"Leg{idx}Pivot", (lx, 10, lz))
        b.add_boxes_mesh(f"Leg{idx}", [{"size": (4.5, 10, 4.5), "center": (0, -5, 0), "uv": box_uv_rects(44, 16, 4, 10, 4)}], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 41. CAT (sleek tameable feline, height ~0.72, tuxedo/tabby fur, red collar, upright tail)
# ---------------------------------------------------------------------------

def build_cat(out_path: str):
    b = BlenderModelBuilder("cat", 64, 64)
    cv = b.cv
    rng = RNG(4105)

    fur = [hex_rgba("#d8964c"), hex_rgba("#c4823a"), hex_rgba("#e8aa62")]
    belly = [hex_rgba("#f2eadc"), hex_rgba("#e2d8c8")]
    collar = [hex_rgba("#d83028"), hex_rgba("#b8241e")]
    eye = hex_rgba("#46c846")

    paint_box_net(cv, 0, 0, 6, 5, 6, fur, rng)
    cv.set(7, 8, eye); cv.set(10, 8, eye)
    cv.rect(8, 9, 2, 1, hex_rgba("#f0a8a8"))
    paint_box_net(cv, 0, 14, 6, 6, 12, fur, rng)
    cv.rect(6, 22, 6, 2, collar[0])
    paint_box_net(cv, 0, 36, 2, 6, 2, belly, rng)

    body_p = b.pivot("Body", (0, 7, 0))
    b.add_boxes_mesh("Torso", [{"size": (5.5, 5.5, 12), "center": (0, 0, 0), "uv": box_uv_rects(0, 14, 6, 6, 12)}], parent=body_p)

    head_p = b.pivot("HeadPivot", (0, 8.5, 7))
    b.add_boxes_mesh("Head", [
        {"size": (5.5, 4.5, 5.5), "center": (0, 0.5, 1.5), "uv": box_uv_rects(0, 0, 6, 5, 6)},
        {"size": (1.4, 1.6, 1.2), "center": (-1.8, 3.2, 1.0), "uv": box_uv_rects(0, 0, 6, 5, 6)},
        {"size": (1.4, 1.6, 1.2), "center": (1.8, 3.2, 1.0), "uv": box_uv_rects(0, 0, 6, 5, 6)},
    ], parent=head_p)

    tail_p = b.pivot("TailPivot", (0, 8, -6), rot_rad=(0.55, 0, 0))
    b.add_boxes_mesh("Tail", [{"size": (1.5, 7, 1.5), "center": (0, 3.5, 0), "uv": box_uv_rects(0, 36, 2, 6, 2)}], parent=tail_p)

    for idx, (lx, lz) in enumerate(((-1.8, 4.5), (1.8, 4.5), (-1.8, -4.5), (1.8, -4.5))):
        lp = b.pivot(f"Leg{idx}Pivot", (lx, 5.5, lz))
        b.add_boxes_mesh(f"Leg{idx}", [{"size": (1.8, 5.5, 1.8), "center": (0, -2.75, 0), "uv": box_uv_rects(0, 36, 2, 6, 2)}], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 42. CAVE SPIDER (compact venomous mineshaft arachnid, deep teal-blue, glowing red eyes)
# ---------------------------------------------------------------------------

def build_cave_spider(out_path: str):
    b = BlenderModelBuilder("cave_spider", 64, 64, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(4206)

    shell = [hex_rgba("#163646"), hex_rgba("#1e485c"), hex_rgba("#102834")]
    leg_pal = [hex_rgba("#1a3e50"), hex_rgba("#122c3a")]
    eye = hex_rgba("#ff2222")

    paint_box_net(cv, 0, 0, 6, 6, 6, shell, rng)
    for ex, ey in ((7, 8), (8, 9), (10, 9), (11, 8), (7, 10), (11, 10)):
        cv.set(ex, ey, eye); em.set(ex, ey, eye)
    paint_box_net(cv, 0, 14, 8, 6, 9, shell, rng)
    paint_box_net(cv, 0, 32, 10, 2, 2, leg_pal, rng)

    body_p = b.pivot("Body", (0, 5.5, 0))
    b.add_boxes_mesh("SpiderBody", [
        {"size": (5.5, 5, 5.5), "center": (0, 0, 5.5), "uv": box_uv_rects(0, 0, 6, 6, 6)},
        {"size": (4.5, 4, 4.5), "center": (0, 0, 0.5), "uv": box_uv_rects(0, 0, 6, 6, 6)},
        {"size": (7.5, 6, 9), "center": (0, 0.8, -6.5), "uv": box_uv_rects(0, 14, 8, 6, 9)},
    ], parent=body_p)

    for i in range(4):
        z_off = 3.0 - i * 2.2
        for side, sgn in (("L", -1), ("R", 1)):
            lp = b.pivot(f"Leg{side}{i}", (sgn * 2.6, 5.2, z_off), rot_rad=(0, sgn * (0.45 - i * 0.30), sgn * 0.42))
            b.add_boxes_mesh(f"LegMesh{side}{i}", [{"size": (10, 1.6, 1.6), "center": (sgn * 5.0, 0, 0), "uv": box_uv_rects(0, 32, 10, 2, 2)}], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 43. TURTLE (sea turtle, height ~0.58, hexagonal emerald shell, flippers)
# ---------------------------------------------------------------------------

def build_turtle(out_path: str):
    b = BlenderModelBuilder("turtle", 64, 64)
    cv = b.cv
    rng = RNG(4307)

    shell = [hex_rgba("#2f7a38"), hex_rgba("#3c9244"), hex_rgba("#24602c")]
    belly = [hex_rgba("#d8cf98"), hex_rgba("#c4ba84")]
    skin = [hex_rgba("#4ca848"), hex_rgba("#3c9238")]

    paint_box_net(cv, 0, 0, 14, 5, 16, shell, rng)
    paint_box_net(cv, 0, 24, 6, 5, 6, skin, rng)
    cv.set(7, 32, hex_rgba("#181c18")); cv.set(10, 32, hex_rgba("#181c18"))
    paint_box_net(cv, 26, 24, 10, 2, 4, skin, rng)
    paint_box_net(cv, 26, 34, 10, 2, 10, belly, rng)

    body_p = b.pivot("Body", (0, 3.8, 0))
    b.add_boxes_mesh("Shell", [
        {"size": (14, 4.5, 16), "center": (0, 1.2, 0), "uv": box_uv_rects(0, 0, 14, 5, 16)},
        {"size": (11, 2.2, 13), "center": (0, -1.6, 0), "uv": box_uv_rects(26, 34, 10, 2, 10)},
    ], parent=body_p)

    head_p = b.pivot("HeadPivot", (0, 4.2, 9.5))
    b.add_boxes_mesh("Head", [{"size": (5.5, 4.5, 5.5), "center": (0, 0, 1.5), "uv": box_uv_rects(0, 24, 6, 5, 6)}], parent=head_p)

    for side, sgn in (("L", -1), ("R", 1)):
        fp = b.pivot(f"FlipperF{side}", (sgn * 7.5, 3.0, 5.0))
        b.add_boxes_mesh(f"FlipperFMesh{side}", [{"size": (9, 1.5, 4), "center": (sgn * 4.2, 0, 0), "uv": box_uv_rects(26, 24, 10, 2, 4)}], parent=fp)
        bp = b.pivot(f"FlipperB{side}", (sgn * 5.0, 2.5, -7.5))
        b.add_boxes_mesh(f"FlipperBMesh{side}", [{"size": (4, 1.4, 6), "center": (0, 0, -2.5), "uv": box_uv_rects(26, 24, 10, 2, 4)}], parent=bp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 44. PUFFERFISH (puffed golden-yellow spiky globe fish, height ~0.72)
# ---------------------------------------------------------------------------

def build_pufferfish(out_path: str):
    b = BlenderModelBuilder("pufferfish", 64, 64)
    cv = b.cv
    rng = RNG(4408)

    body_pal = [hex_rgba("#e8be3c"), hex_rgba("#d8aa2c"), hex_rgba("#f4cf54")]
    belly = [hex_rgba("#f4ecd0"), hex_rgba("#e6dcba")]
    spike = [hex_rgba("#a87e1c"), hex_rgba("#8e6814")]

    paint_box_net(cv, 0, 0, 8, 8, 8, body_pal, rng)
    cv.rect(8, 12, 8, 4, belly[0])
    cv.set(9, 10, hex_rgba("#14161a")); cv.set(14, 10, hex_rgba("#14161a"))
    paint_box_net(cv, 36, 0, 2, 2, 2, spike, rng)

    body_p = b.pivot("Body", (0, 6, 0))
    boxes = [{"size": (9, 9, 9), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}]
    for sx, sy, sz in (
        (-5.2, 2, 2), (5.2, 2, 2), (-5.2, -2, -2), (5.2, -2, -2),
        (0, 5.2, 0), (0, -5.2, 0), (2.5, 2.5, -5.2), (-2.5, -2.5, -5.2),
    ):
        boxes.append({"size": (1.8, 1.8, 1.8), "center": (sx, sy, sz), "uv": box_uv_rects(36, 0, 2, 2, 2)})
    b.add_boxes_mesh("PufferBody", boxes, parent=body_p)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 45. WANDERING TRADER (blue & gold hooded cloak, height ~2.12)
# ---------------------------------------------------------------------------

def build_wandering_trader(out_path: str):
    b = BlenderModelBuilder("wandering_trader", 64, 64)
    cv = b.cv
    rng = RNG(4509)

    skin = [hex_rgba("#c89e7c"), hex_rgba("#b88e6e")]
    cloak = [hex_rgba("#244c8e"), hex_rgba("#1c3e78"), hex_rgba("#2e5ca8")]
    gold = [hex_rgba("#e8bc38"), hex_rgba("#d0a224")]

    paint_box_net(cv, 0, 0, 8, 10, 8, skin, rng)
    cv.set(9, 12, hex_rgba("#184e24")); cv.set(14, 12, hex_rgba("#184e24"))
    paint_box_net(cv, 32, 0, 9, 10, 9, cloak, rng)
    cv.rect(41, 10, 9, 2, gold[0])
    paint_box_net(cv, 0, 20, 8, 14, 6, cloak, rng)
    cv.rect(6, 26, 8, 2, gold[0])
    paint_box_net(cv, 0, 42, 4, 10, 4, cloak, rng)

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [
        {"size": (8, 10, 8), "center": (0, 5, 0), "uv": box_uv_rects(0, 0, 8, 10, 8)},
        # Open-front blue-and-gold hood panels (top, back, left & right sides — face & eyes clearly visible!)
        {"size": (9.4, 1.4, 9.4), "center": (0, 10.4, -0.2), "uv": box_uv_rects(32, 0, 9, 10, 9)},
        {"size": (9.4, 10.4, 1.2), "center": (0, 5.2, -4.3), "uv": box_uv_rects(32, 0, 9, 10, 9)},
        {"size": (1.2, 10.4, 8.8), "center": (-4.3, 5.2, -0.2), "uv": box_uv_rects(32, 0, 9, 10, 9)},
        {"size": (1.2, 10.4, 8.8), "center": (4.3, 5.2, -0.2), "uv": box_uv_rects(32, 0, 9, 10, 9)},
        {"size": (2, 3.6, 2), "center": (0, 2.6, 4.6), "uv": box_uv_rects(0, 0, 8, 10, 8)},
    ], parent=head_p)

    body_p = b.pivot("Body", (0, 14, 0))
    b.add_boxes_mesh("Torso", [{"size": (8.4, 14, 6.4), "center": (0, 3, 0), "uv": box_uv_rects(0, 20, 8, 14, 6)}], parent=body_p)

    for side, sgn in (("L", -1), ("R", 1)):
        ap = b.pivot(f"Arm{side}Pivot", (sgn * 6, 22, 0))
        b.add_boxes_mesh(f"Arm{side}", [{"size": (4, 10, 4), "center": (0, -4, 0), "uv": box_uv_rects(0, 42, 4, 10, 4)}], parent=ap)
        lp = b.pivot(f"Leg{side}Pivot", (sgn * 2, 10, 0))
        b.add_boxes_mesh(f"Leg{side}", [{"size": (4, 10, 4), "center": (0, -5, 0), "uv": box_uv_rects(0, 42, 4, 10, 4)}], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 46. LLAMA (tall cream-wool trader llama with blue-gold carpet, height ~2.18)
# ---------------------------------------------------------------------------

def build_llama(out_path: str):
    b = BlenderModelBuilder("llama", 64, 64)
    cv = b.cv
    rng = RNG(4610)

    wool = [hex_rgba("#e6dcc6"), hex_rgba("#d8ccb4"), hex_rgba("#f0e8d6")]
    carpet = [hex_rgba("#244c8e"), hex_rgba("#e8bc38"), hex_rgba("#1c3e78")]

    paint_box_net(cv, 0, 0, 8, 14, 6, wool, rng)
    cv.set(7, 10, hex_rgba("#201c1a")); cv.set(11, 10, hex_rgba("#201c1a"))
    paint_box_net(cv, 0, 22, 12, 10, 16, wool, rng)
    cv.rect(16, 38, 12, 6, carpet[0])
    cv.rect(18, 40, 8, 2, carpet[1])
    paint_box_net(cv, 44, 0, 4, 14, 4, wool, rng)

    body_p = b.pivot("Body", (0, 17, 0))
    b.add_boxes_mesh("Torso", [{"size": (12, 11, 18), "center": (0, 1, 0), "uv": box_uv_rects(0, 22, 12, 10, 16)}], parent=body_p)

    head_p = b.pivot("HeadPivot", (0, 24, 9))
    b.add_boxes_mesh("NeckHead", [
        {"size": (7.5, 14, 6), "center": (0, 5, 0), "uv": box_uv_rects(0, 0, 8, 14, 6)},
        {"size": (4.5, 3.6, 4.5), "center": (0, 8.5, 4.2), "uv": box_uv_rects(0, 0, 8, 14, 6)},
        {"size": (1.8, 3.2, 1.5), "center": (-2.4, 13.4, -0.5), "uv": box_uv_rects(0, 0, 8, 14, 6)},
        {"size": (1.8, 3.2, 1.5), "center": (2.4, 13.4, -0.5), "uv": box_uv_rects(0, 0, 8, 14, 6)},
    ], parent=head_p)

    for idx, (lx, lz) in enumerate(((-4, 6), (4, 6), (-4, -6), (4, -6))):
        lp = b.pivot(f"Leg{idx}Pivot", (lx, 13, lz))
        b.add_boxes_mesh(f"Leg{idx}", [{"size": (4, 13, 4), "center": (0, -6.5, 0), "uv": box_uv_rects(44, 0, 4, 14, 4)}], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 47. PHANTOM (nocturnal sky manta, midnight-blue wings, glowing emerald eyes)
# ---------------------------------------------------------------------------

def build_phantom(out_path: str):
    b = BlenderModelBuilder("phantom", 64, 64, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(4711)

    skin = [hex_rgba("#384c82"), hex_rgba("#2a3a68"), hex_rgba("#48609c")]
    bone = [hex_rgba("#cad2dc"), hex_rgba("#aeb8c6")]
    eye = hex_rgba("#46ff68")

    paint_box_net(cv, 0, 0, 7, 3, 7, skin, rng)
    cv.rect(8, 8, 2, 1, eye); em.rect(8, 8, 2, 1, eye)
    cv.rect(11, 8, 2, 1, eye); em.rect(11, 8, 2, 1, eye)
    paint_box_net(cv, 0, 14, 6, 3, 10, skin, rng)
    cv.rect(10, 14, 6, 2, bone[0])
    paint_box_net(cv, 0, 30, 12, 1, 8, skin, rng)

    body_p = b.pivot("Body", (0, 7, 0))
    b.add_boxes_mesh("PhantomCore", [
        {"size": (7, 3, 7), "center": (0, 0, 8.5), "uv": box_uv_rects(0, 0, 7, 3, 7)},
        {"size": (5.5, 3.2, 10), "center": (0, 0, 0), "uv": box_uv_rects(0, 14, 6, 3, 10)},
        {"size": (3, 2, 7), "center": (0, 0, -8.5), "uv": box_uv_rects(0, 14, 6, 3, 10)},
    ], parent=body_p)

    for side, sgn in (("L", -1), ("R", 1)):
        wp = b.pivot(f"Wing{side}Pivot", (sgn * 3, 7.2, 1))
        b.add_boxes_mesh(f"Wing{side}", [
            {"size": (12, 1.2, 8.5), "center": (sgn * 6, 0, 0), "uv": box_uv_rects(0, 30, 12, 1, 8)},
        ], parent=wp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 48. ALLAY (glowing cyan fairy spirit, translucent wings, height ~0.78)
# ---------------------------------------------------------------------------

def build_allay(out_path: str):
    b = BlenderModelBuilder("allay", 64, 64, has_emissive=True, translucent_outer=True)
    cv, em = b.cv, b.em
    rng = RNG(4812)

    body_pal = [hex_rgba("#44e8ff"), hex_rgba("#28d2f4"), hex_rgba("#7ef4ff")]
    wing_pal = [hex_rgba("#aef8ff", 175), hex_rgba("#64e4ff", 140)]
    eye = hex_rgba("#ffffff")

    paint_box_net(cv, 0, 0, 5, 5, 5, body_pal, rng)
    paint_box_net(em, 0, 0, 5, 5, 5, [hex_rgba("#1888a8")], rng)
    cv.set(6, 7, eye); em.set(6, 7, eye)
    cv.set(8, 7, eye); em.set(8, 7, eye)
    paint_box_net(cv, 0, 14, 4, 5, 3, body_pal, rng)
    paint_box_net(em, 0, 14, 4, 5, 3, [hex_rgba("#1888a8")], rng)
    paint_box_net(cv, 20, 0, 1, 5, 7, wing_pal, rng)

    body_p = b.pivot("Body", (0, 6.5, 0))
    b.add_boxes_mesh("AllayBody", [
        {"size": (5, 5, 5), "center": (0, 3.8, 0), "uv": box_uv_rects(0, 0, 5, 5, 5)},
        {"size": (3.6, 5.2, 2.8), "center": (0, -1.2, 0), "uv": box_uv_rects(0, 14, 4, 5, 3)},
    ], parent=body_p)

    for side, sgn in (("L", -1), ("R", 1)):
        wp = b.pivot(f"Wing{side}Pivot", (sgn * 1.4, 7.2, -1.8), rot_rad=(0, sgn * 0.45, 0))
        b.add_boxes_mesh(f"Wing{side}", [
            {"size": (0.8, 5, 7), "center": (0, 0, -3.5), "uv": box_uv_rects(20, 0, 1, 5, 7)},
        ], parent=wp, material_key="translucent")

    b.export_glb(out_path)


V10_BUILDERS = {
    "witch": build_witch,
    "ravager": build_ravager,
    "strider": build_strider,
    "hoglin": build_hoglin,
    "cat": build_cat,
    "cave_spider": build_cave_spider,
    "turtle": build_turtle,
    "pufferfish": build_pufferfish,
    "wandering_trader": build_wandering_trader,
    "llama": build_llama,
    "phantom": build_phantom,
    "allay": build_allay,
}
