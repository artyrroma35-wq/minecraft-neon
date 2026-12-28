"""
15 Extended Minecraft 1.21.5+ Nether, Ocean, Cave & Boss models built via Blender 5.2.5 LTS:
  blaze, ghast, piglin, piglin_brute, wither_skeleton, shulker,
  axolotl, drowned, squid, dolphin, guardian, elder_guardian,
  ender_dragon, wither, warden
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
# 16. BLAZE (height ~1.75, golden glowing head + 8 blazing gradient rods)
# ---------------------------------------------------------------------------

def build_blaze(out_path: str):
    b = BlenderModelBuilder("blaze", 64, 32, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(1616)

    gold_top = hex_rgba("#fff066")
    gold_bot = hex_rgba("#d8680e")
    eye_glow = hex_rgba("#ffffff")
    brow = hex_rgba("#4c1e04")

    # Head 8x8x8 at (0,0)
    paint_gradient_net(cv, 0, 0, 8, 8, 8, gold_top, gold_bot, rng, amp=10)
    paint_gradient_net(em, 0, 0, 8, 8, 8, hex_rgba("#ffdf44"), hex_rgba("#b84804"), rng, amp=6)
    # Iconic stern Blaze brow & bright white-yellow eyes on front (8,8,8,8)
    cv.rect(8, 11, 8, 1, brow); em.rect(8, 11, 8, 1, hex_rgba("#000000"))
    cv.rect(9, 12, 2, 1, eye_glow);  em.rect(9, 12, 2, 1, eye_glow)
    cv.rect(13, 12, 2, 1, eye_glow); em.rect(13, 12, 2, 1, eye_glow)

    # Rod 2x8x2 at (32,0)
    paint_gradient_net(cv, 32, 0, 2, 8, 2, hex_rgba("#fff27a"), hex_rgba("#7a2204"), rng, amp=8)
    paint_gradient_net(em, 32, 0, 2, 8, 2, hex_rgba("#ffe048"), hex_rgba("#902804"), rng, amp=6)

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [{"size": (8, 8, 8), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=head_p)

    body_p = b.pivot("Body", (0, 14, 0))
    for i in range(8):
        ang = (i / 8.0) * math.pi * 2.0
        rad = 8.2 if i % 2 == 0 else 5.6
        ry = 3.5 if i % 2 == 0 else -4.5
        rp = b.pivot(f"Rod{i}", (math.cos(ang) * rad, ry, math.sin(ang) * rad), parent=body_p)
        b.add_boxes_mesh(f"RodMesh{i}", [{"size": (2, 9, 2), "center": (0, 0, 0), "uv": box_uv_rects(32, 0, 2, 8, 2)}], parent=rp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 17. GHAST (height ~4.1, pale off-white cube with tear streaks + 9 tentacles)
# ---------------------------------------------------------------------------

def build_ghast(out_path: str):
    b = BlenderModelBuilder("ghast", 64, 32)
    cv = b.cv
    rng = RNG(1717)

    pale = [hex_rgba("#f2f2f2"), hex_rgba("#e8e8e8"), hex_rgba("#fafafa"), hex_rgba("#dcdcdc")]
    tear = hex_rgba("#b8b8be")
    slit = hex_rgba("#3c363a")
    mouth = hex_rgba("#462c2e")

    # Body 16x16x16 at (0,0) -> scaled to 40x40x40 px (2.5 blocks)
    paint_box_net(cv, 0, 0, 16, 16, 16, pale, rng)
    # Iconic sad Ghast face on front (16,16,16,16)
    cv.rect(18, 22, 4, 1, slit)
    cv.rect(26, 22, 4, 1, slit)
    # Vertical grey tear streaks under eyes
    cv.rect(19, 23, 1, 3, tear); cv.rect(28, 23, 1, 3, tear)
    # Small solemn mouth
    cv.rect(22, 27, 4, 2, mouth)
    # Subtle side creases
    for y in (20, 24, 28):
        cv.rect(3, y, 4, 1, tear)
        cv.rect(40, y, 4, 1, tear)

    # Tentacle 2x12x2 at (0,0) -> place at (52,0)
    paint_box_net(cv, 52, 0, 2, 12, 2, [hex_rgba("#e2e2e4"), hex_rgba("#d2d2d6")], rng)

    body_p = b.pivot("Body", (0, 38, 0))
    b.add_boxes_mesh("BodyMesh", [{"size": (40, 40, 40), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 16, 16, 16)}], parent=body_p)

    # 9 dangling tentacles grounded cleanly (minY ~ 0)
    for i in range(9):
        tx = ((i % 3) - 1) * 11.5
        tz = ((i // 3) - 1) * 11.5
        t_len = 16.0 + (i % 3) * 1.0
        tp = b.pivot(f"Tentacle{i}", (tx, -20.0, tz), parent=body_p)
        b.add_boxes_mesh(f"TentacleMesh{i}", [
            {"size": (4.0, t_len, 4.0), "center": (0, -t_len * 0.5, 0), "uv": box_uv_rects(52, 0, 2, 12, 2)},
        ], parent=tp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 18. PIGLIN (height 2.00, peach-pink, floppy 3D ears, tusks, brown tunic + gold belt & Golden Sword)
# ---------------------------------------------------------------------------

def build_piglin(out_path: str):
    b = BlenderModelBuilder("piglin", 64, 64)
    cv = b.cv
    rng = RNG(1818)

    skin = [hex_rgba("#e8a888"), hex_rgba("#dc9878"), hex_rgba("#f0b494")]
    tunic = [hex_rgba("#623c28"), hex_rgba("#523120"), hex_rgba("#704630")]
    gold = [hex_rgba("#f4c830"), hex_rgba("#e0ac1c"), hex_rgba("#ffe060")]
    white = hex_rgba("#f4f2ea")
    dark = hex_rgba("#241410")
    hoof = hex_rgba("#38241a")

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, skin, rng)
    # Piglin white eyes with dark pupils
    cv.set(9, 11, white);  cv.set(10, 11, dark)
    cv.set(14, 11, white); cv.set(13, 11, dark)

    # Snout 4x4x1 at (31,1)
    paint_box_net(cv, 31, 1, 4, 4, 1, skin, rng)
    cv.set(32, 3, dark); cv.set(35, 3, dark)
    cv.set(32, 5, white); cv.set(35, 5, white)  # tusks!

    # Floppy Ears 1x5x4 at (39,6)
    paint_box_net(cv, 39, 6, 1, 5, 4, skin, rng)

    # Torso 8x12x4 at (16,16)
    paint_box_net(cv, 16, 16, 8, 12, 4, tunic, rng)
    # Gold belt & buckle across front (20,20,8,12)
    for rx in (16, 20, 28, 32):
        cv.rect(rx, 28, 8, 2, dark)
    cv.rect(22, 28, 4, 2, gold[0])
    cv.rect(23, 28, 2, 1, dark)

    # Arms 4x12x4 at (40,16)
    paint_box_net(cv, 40, 16, 4, 12, 4, skin, rng)
    for rx in (40, 44, 48, 52):
        cv.noise_rect(rx, 20, 4, 5, tunic, rng)

    # Legs 4x12x4 at (0,16)
    paint_box_net(cv, 0, 16, 4, 12, 4, skin, rng)
    for rx in (0, 4, 8, 12):
        cv.noise_rect(rx, 20, 4, 5, tunic, rng)
        cv.rect(rx, 30, 4, 2, hoof)

    # Golden sword blade & hilt at (0,40)
    paint_box_net(cv, 0, 40, 1, 10, 2, gold, rng)
    paint_box_net(cv, 12, 40, 1, 3, 4, [hex_rgba("#52341c"), hex_rgba("#3e2612")], rng)

    b.add_boxes_mesh("Torso", [{"size": (8, 12, 4), "center": (0, 18, 0), "uv": box_uv_rects(16, 16, 8, 12, 4)}])

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [
        {"size": (8, 8, 8), "center": (0, 4, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)},
        {"size": (4, 4, 1.5), "center": (0, 2.2, 4.7), "uv": box_uv_rects(31, 1, 4, 4, 1)},
    ], parent=head_p)
    # Floppy angled ears
    ear_l = b.pivot("EarL", (-4.2, 6, 0), parent=head_p, rot_rad=(0.0, 0.0, 0.42))
    b.add_boxes_mesh("EarLMesh", [{"size": (1, 5, 4), "center": (0, -2.5, 0), "uv": box_uv_rects(39, 6, 1, 5, 4)}], parent=ear_l)
    ear_r = b.pivot("EarR", (4.2, 6, 0), parent=head_p, rot_rad=(0.0, 0.0, -0.42))
    b.add_boxes_mesh("EarRMesh", [{"size": (1, 5, 4), "center": (0, -2.5, 0), "uv": box_uv_rects(39, 6, 1, 5, 4)}], parent=ear_r)

    arm_l = b.pivot("ArmLPivot", (-6, 22, 0))
    b.add_boxes_mesh("ArmL", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 4, 12, 4)}], parent=arm_l)

    arm_r = b.pivot("ArmRPivot", (6, 22, 0))
    b.add_boxes_mesh("ArmR", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 4, 12, 4)}], parent=arm_r)
    sword_p = b.pivot("GoldSword", (0, -9, 3), parent=arm_r, rot_rad=(0.55, 0.0, 0.0))
    b.add_boxes_mesh("GoldSwordMesh", [
        {"size": (1.0, 11.0, 2.0), "center": (0, 5.5, 0), "uv": box_uv_rects(0, 40, 1, 10, 2)},
        {"size": (1.2, 1.5, 4.5), "center": (0, 0.5, 0), "uv": box_uv_rects(12, 40, 1, 3, 4)},
        {"size": (1.0, 3.0, 1.2), "center": (0, -1.5, 0), "uv": box_uv_rects(12, 40, 1, 3, 4)},
    ], parent=sword_p)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 12, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(0, 16, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 19. PIGLIN BRUTE (height 2.00, scarred face, black armor vest, striped gold arm bracer, Golden Axe)
# ---------------------------------------------------------------------------

def build_piglin_brute(out_path: str):
    b = BlenderModelBuilder("piglin_brute", 64, 64)
    cv = b.cv
    rng = RNG(1919)

    skin = [hex_rgba("#e29e7e"), hex_rgba("#d48e6e"), hex_rgba("#ecac8c")]
    armor = [hex_rgba("#242024"), hex_rgba("#302c32"), hex_rgba("#1a181c")]
    gold = [hex_rgba("#f6c828"), hex_rgba("#dfa616"), hex_rgba("#ffe45c")]
    scar = hex_rgba("#9c4c44")
    white = hex_rgba("#f4f2ea")
    dark = hex_rgba("#1e100c")

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, skin, rng)
    cv.set(9, 11, white);  cv.set(10, 11, dark)
    cv.set(14, 11, scar);  cv.set(13, 11, scar)  # scarred left eye!
    cv.set(14, 10, scar);  cv.set(14, 12, scar)

    # Snout 4x4x1 at (31,1)
    paint_box_net(cv, 31, 1, 4, 4, 1, skin, rng)
    cv.set(32, 3, dark); cv.set(35, 3, dark)
    cv.set(32, 5, white); cv.set(35, 5, white)

    # Ears 1x5x4 at (39,6)
    paint_box_net(cv, 39, 6, 1, 5, 4, skin, rng)

    # Black armor vest Torso 8x12x4 at (16,16)
    paint_box_net(cv, 16, 16, 8, 12, 4, armor, rng)
    # Huge gold belt & buckle
    for rx in (16, 20, 28, 32):
        cv.rect(rx, 27, 8, 3, gold[1])
    cv.rect(22, 26, 4, 4, gold[0])
    cv.rect(23, 27, 2, 2, armor[0])

    # Right Arm (black pauldron + skin) at (40,16)
    paint_box_net(cv, 40, 16, 4, 12, 4, skin, rng)
    for rx in (40, 44, 48, 52):
        cv.noise_rect(rx, 20, 4, 4, armor, rng)

    # Left Arm (iconic striped gold bracer!) at (40,36)
    paint_box_net(cv, 40, 36, 4, 12, 4, skin, rng)
    for rx in (40, 44, 48, 52):
        cv.noise_rect(rx, 40, 4, 4, armor, rng)
        cv.rect(rx, 44, 4, 2, gold[0])
        cv.rect(rx, 46, 4, 1, armor[0])
        cv.rect(rx, 47, 4, 2, gold[0])
        cv.rect(rx, 49, 4, 1, gold[1])

    # Legs 4x12x4 at (0,16)
    paint_box_net(cv, 0, 16, 4, 12, 4, skin, rng)
    for rx in (0, 4, 8, 12):
        cv.noise_rect(rx, 20, 4, 6, armor, rng)
        cv.rect(rx, 30, 4, 2, armor[2])

    # Golden Axe head & handle at (0,40)
    paint_box_net(cv, 0, 40, 1, 10, 1, [hex_rgba("#5a381e"), hex_rgba("#462a14")], rng)
    paint_box_net(cv, 10, 40, 1, 5, 4, gold, rng)

    b.add_boxes_mesh("Torso", [{"size": (8.5, 12, 4.5), "center": (0, 18, 0), "uv": box_uv_rects(16, 16, 8, 12, 4)}])

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [
        {"size": (8, 8, 8), "center": (0, 4, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)},
        {"size": (4, 4, 1.5), "center": (0, 2.2, 4.7), "uv": box_uv_rects(31, 1, 4, 4, 1)},
    ], parent=head_p)
    ear_l = b.pivot("EarL", (-4.2, 6, 0), parent=head_p, rot_rad=(0.0, 0.0, 0.42))
    b.add_boxes_mesh("EarLMesh", [{"size": (1, 5, 4), "center": (0, -2.5, 0), "uv": box_uv_rects(39, 6, 1, 5, 4)}], parent=ear_l)
    ear_r = b.pivot("EarR", (4.2, 6, 0), parent=head_p, rot_rad=(0.0, 0.0, -0.42))
    b.add_boxes_mesh("EarRMesh", [{"size": (1, 5, 4), "center": (0, -2.5, 0), "uv": box_uv_rects(39, 6, 1, 5, 4)}], parent=ear_r)

    arm_l = b.pivot("ArmLPivot", (-6.2, 22, 0))
    b.add_boxes_mesh("ArmL", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(40, 36, 4, 12, 4)}], parent=arm_l)

    arm_r = b.pivot("ArmRPivot", (6.2, 22, 0))
    b.add_boxes_mesh("ArmR", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 4, 12, 4)}], parent=arm_r)
    axe_p = b.pivot("GoldAxe", (0, -9, 3), parent=arm_r, rot_rad=(0.55, 0.0, 0.0))
    b.add_boxes_mesh("GoldAxeMesh", [
        {"size": (1.0, 10.5, 1.2), "center": (0, 4.0, 0), "uv": box_uv_rects(0, 40, 1, 10, 1)},
        {"size": (1.2, 5.0, 4.0), "center": (0, 7.5, 1.8), "uv": box_uv_rects(10, 40, 1, 5, 4)},
    ], parent=axe_p)

    for lname, lx in [("LegLPivot", -2.2), ("LegRPivot", 2.2)]:
        lp = b.pivot(lname, (lx, 12, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(0, 16, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 20. WITHER SKELETON (height 2.40, tall charred black skeleton + Stone Sword)
# ---------------------------------------------------------------------------

def build_wither_skeleton(out_path: str):
    b = BlenderModelBuilder("wither_skeleton", 64, 32)
    cv = b.cv
    rng = RNG(2020)

    soot = [hex_rgba("#2c2a2e"), hex_rgba("#222024"), hex_rgba("#38363c"), hex_rgba("#1a181c")]
    eye = hex_rgba("#76747c")
    rib = hex_rgba("#100e12")
    stone = [hex_rgba("#8e9094"), hex_rgba("#76787c"), hex_rgba("#a4a6aa")]
    hilt = [hex_rgba("#52361c"), hex_rgba("#3c2612")]

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, soot, rng)
    cv.rect(9, 11, 2, 2, rib);  cv.set(10, 11, eye)
    cv.rect(13, 11, 2, 2, rib); cv.set(13, 11, eye)
    cv.rect(9, 14, 6, 1, rib)

    # Torso 8x12x4 at (16,16)
    paint_box_net(cv, 16, 16, 8, 12, 4, soot, rng)
    for ry in (22, 24, 26, 28):
        cv.rect(21, ry, 2, 1, rib)
        cv.rect(25, ry, 2, 1, rib)

    # Thin limbs 2x12x2 at (40,16)
    paint_box_net(cv, 40, 16, 2, 12, 2, soot, rng)

    # Stone sword at (48,0) & (56,0)
    paint_box_net(cv, 48, 0, 1, 10, 2, stone, rng)
    paint_box_net(cv, 56, 0, 1, 3, 2, hilt, rng)

    # Scale 1.2x taller than normal skeleton (2.40 blocks!)
    b.add_boxes_mesh("Torso", [{"size": (9.6, 14.4, 4.8), "center": (0, 21.6, 0), "uv": box_uv_rects(16, 16, 8, 12, 4)}])

    head_p = b.pivot("HeadPivot", (0, 28.8, 0))
    b.add_boxes_mesh("Head", [{"size": (9.6, 9.6, 9.6), "center": (0, 4.8, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=head_p)

    arm_l = b.pivot("ArmLPivot", (-6.0, 26.4, 0))
    b.add_boxes_mesh("ArmL", [{"size": (2.4, 14.4, 2.4), "center": (0, -5.0, 0), "uv": box_uv_rects(40, 16, 2, 12, 2)}], parent=arm_l)

    arm_r = b.pivot("ArmRPivot", (6.0, 26.4, 0))
    b.add_boxes_mesh("ArmR", [{"size": (2.4, 14.4, 2.4), "center": (0, -5.0, 0), "uv": box_uv_rects(40, 16, 2, 12, 2)}], parent=arm_r)
    sw_p = b.pivot("StoneSword", (0, -11.0, 3.5), parent=arm_r, rot_rad=(0.95, 0.0, 0.0))
    b.add_boxes_mesh("StoneSwordMesh", [
        {"size": (1.1, 13.0, 2.2), "center": (0, 6.5, 0), "uv": box_uv_rects(48, 0, 1, 10, 2)},
        {"size": (1.3, 1.6, 4.8), "center": (0, 0.5, 0), "uv": box_uv_rects(56, 0, 1, 3, 2)},
        {"size": (1.0, 3.2, 1.3), "center": (0, -1.6, 0), "uv": box_uv_rects(56, 0, 1, 3, 2)},
    ], parent=sw_p)

    for lname, lx in [("LegLPivot", -2.4), ("LegRPivot", 2.4)]:
        lp = b.pivot(lname, (lx, 14.4, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (2.4, 14.4, 2.4), "center": (0, -7.2, 0), "uv": box_uv_rects(40, 16, 2, 12, 2)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 21. SHULKER (height 1.00, purple patterned split shell + LidPivot + pale cream HeadPivot)
# ---------------------------------------------------------------------------

def build_shulker(out_path: str):
    b = BlenderModelBuilder("shulker", 64, 64)
    cv = b.cv
    rng = RNG(2121)

    shell = [hex_rgba("#926498"), hex_rgba("#805286"), hex_rgba("#a476aa"), hex_rgba("#6e4474")]
    groove = hex_rgba("#523058")
    head_c = [hex_rgba("#efe8c8"), hex_rgba("#e0d8b6"), hex_rgba("#f6f0d6")]
    black = hex_rgba("#161218")

    # Bottom shell 16x8x16 at (0,28)
    paint_box_net(cv, 0, 28, 16, 8, 16, shell, rng)
    # Iconic decorative purpur-style shell frame grooves
    for rx in (0, 16, 32, 48):
        cv.rect(rx, 44, 16, 1, groove)
        cv.rect(rx + 2, 46, 12, 1, groove)

    # Top lid shell 16x10x16 at (0,0)
    paint_box_net(cv, 0, 0, 16, 10, 16, shell, rng)
    for rx in (0, 16, 32, 48):
        cv.rect(rx, 16, 16, 1, groove)
        cv.rect(rx + 3, 22, 10, 2, groove)

    # Peeking pale cream head 6x6x6 at (0,52)
    paint_box_net(cv, 0, 52, 6, 6, 6, head_c, rng)
    cv.set(7, 60, black)
    cv.set(10, 60, black)

    b.add_boxes_mesh("Body", [{"size": (16, 8, 16), "center": (0, 4, 0), "uv": box_uv_rects(0, 28, 16, 8, 16)}])

    head_p = b.pivot("HeadPivot", (0, 8, 0))
    b.add_boxes_mesh("Head", [{"size": (6, 6, 6), "center": (0, 0, 0), "uv": box_uv_rects(0, 52, 6, 6, 6)}], parent=head_p)

    lid_p = b.pivot("LidPivot", (0, 8.3, 0))
    b.add_boxes_mesh("Lid", [{"size": (16.4, 8.2, 16.4), "center": (0, 3.8, 0), "uv": box_uv_rects(0, 0, 16, 10, 16)}], parent=lid_p)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 22. AXOLOTL (height ~0.48, pink leucistic, 3D feathery magenta gills, dorsal & tail fin)
# ---------------------------------------------------------------------------

def build_axolotl(out_path: str):
    b = BlenderModelBuilder("axolotl", 64, 64)
    cv = b.cv
    rng = RNG(2222)

    pink = [hex_rgba("#f8bcd8"), hex_rgba("#f0a4ca"), hex_rgba("#ffd0e6"), hex_rgba("#e690bc")]
    gill = [hex_rgba("#d83882"), hex_rgba("#c0266e"), hex_rgba("#eb5098")]
    eye = hex_rgba("#241226")
    mouth = hex_rgba("#c45888")

    # Head 8x5x5 at (0,1)
    paint_box_net(cv, 0, 1, 8, 5, 5, pink, rng)
    cv.set(6, 7, eye); cv.set(11, 7, eye)
    cv.rect(7, 9, 4, 1, mouth)

    # Body 8x4x10 at (0,11)
    paint_box_net(cv, 0, 11, 8, 4, 10, pink, rng)

    # Gills 3x5x1 at (0,40)
    paint_box_net(cv, 0, 40, 3, 5, 1, gill, rng)

    # Tail & dorsal fin 1x5x10 at (2,26)
    paint_box_net(cv, 2, 26, 1, 5, 10, [gill[0], pink[1], gill[2]], rng)

    # Tiny legs 2x3x1 at (36,0)
    paint_box_net(cv, 36, 0, 2, 3, 1, [pink[1], gill[2]], rng)

    b.add_boxes_mesh("Body", [
        {"size": (8, 4, 10), "center": (0, 4, 0), "uv": box_uv_rects(0, 11, 8, 4, 10)},
        {"size": (0.8, 2.5, 9), "center": (0, 7, -0.5), "uv": box_uv_rects(2, 26, 1, 5, 10)},
    ])

    head_p = b.pivot("HeadPivot", (0, 4.5, 5))
    b.add_boxes_mesh("Head", [
        {"size": (8, 5, 5), "center": (0, 0, 2.5), "uv": box_uv_rects(0, 1, 8, 5, 5)},
        {"size": (3, 5, 0.8), "center": (-5.5, 0.3, 1.0), "uv": box_uv_rects(0, 40, 3, 5, 1)},
        {"size": (3, 5, 0.8), "center": (5.5, 0.3, 1.0), "uv": box_uv_rects(0, 40, 3, 5, 1)},
        {"size": (7, 2.5, 0.8), "center": (0, 3.6, 1.0), "uv": box_uv_rects(0, 40, 3, 5, 1)},
    ], parent=head_p)

    tail_p = b.pivot("TailPivot", (0, 4.2, -5))
    b.add_boxes_mesh("Tail", [{"size": (1.0, 5, 11), "center": (0, 0.4, -5.5), "uv": box_uv_rects(2, 26, 1, 5, 10)}], parent=tail_p)

    for lname, lx, lz in [("LegFLPivot", -4.2, 3), ("LegFRPivot", 4.2, 3), ("LegBLPivot", -4.2, -3.5), ("LegBRPivot", 4.2, -3.5)]:
        lp = b.pivot(lname, (lx, 3, lz), rot_rad=(0.0, 0.0, 0.35 if lx < 0 else -0.35))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (2, 3.2, 1.2), "center": (0, -1.6, 0), "uv": box_uv_rects(36, 0, 2, 3, 1)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 23. DROWNED (height 2.00, sea-teal skin, green moss cap, glowing cyan eyes/veins, Trident)
# ---------------------------------------------------------------------------

def build_drowned(out_path: str):
    b = BlenderModelBuilder("drowned", 64, 64, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(2323)

    skin = [hex_rgba("#5aa698"), hex_rgba("#488c82"), hex_rgba("#6cb6a8"), hex_rgba("#3d766e")]
    moss = [hex_rgba("#3c8c32"), hex_rgba("#4fa83e"), hex_rgba("#2c6c24")]
    rag = [hex_rgba("#5a4430"), hex_rgba("#463424"), hex_rgba("#345c5c")]
    glow = hex_rgba("#76ffff")
    tri = [hex_rgba("#58e0d8"), hex_rgba("#3cb8b2"), hex_rgba("#82f4ee")]

    # Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, skin, rng)
    # Lush green seaweed/moss cap on top & forehead
    cv.noise_rect(8, 0, 8, 8, moss, rng)
    cv.noise_rect(8, 8, 8, 2, moss, rng)
    # Glowing cyan eyes & eerie mouth
    for ex, ey in [(9, 11), (10, 11), (13, 11), (14, 11), (10, 14), (11, 14), (12, 14), (13, 14)]:
        cv.set(ex, ey, glow)
        em.set(ex, ey, glow)

    # Torso 8x12x4 at (16,16)
    paint_box_net(cv, 16, 16, 8, 12, 4, rag, rng)
    # Glowing cyan chest cracks
    for gx, gy in [(22, 23), (23, 24), (24, 24), (25, 25), (23, 27)]:
        cv.set(gx, gy, glow)
        em.set(gx, gy, glow)

    # Arms 4x12x4 at (40,16)
    paint_box_net(cv, 40, 16, 4, 12, 4, skin, rng)
    for rx in (40, 44, 48, 52):
        cv.noise_rect(rx, 20, 4, 4, rag, rng)
        cv.set(rx + 1, 26, glow); em.set(rx + 1, 26, glow)

    # Legs 4x12x4 at (0,16)
    paint_box_net(cv, 0, 16, 4, 12, 4, rag, rng)
    for rx in (0, 4, 8, 12):
        cv.noise_rect(rx, 27, 4, 5, skin, rng)

    # Trident at (0,40)
    paint_box_net(cv, 0, 40, 1, 16, 1, tri, rng)

    b.add_boxes_mesh("Torso", [{"size": (8, 12, 4), "center": (0, 18, 0), "uv": box_uv_rects(16, 16, 8, 12, 4)}])

    head_p = b.pivot("HeadPivot", (0, 24, 0))
    b.add_boxes_mesh("Head", [{"size": (8, 8, 8), "center": (0, 4, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=head_p)

    arm_l = b.pivot("ArmLPivot", (-6, 22, 0))
    b.add_boxes_mesh("ArmL", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 4, 12, 4)}], parent=arm_l)

    arm_r = b.pivot("ArmRPivot", (6, 22, 0))
    b.add_boxes_mesh("ArmR", [{"size": (4, 12, 4), "center": (0, -4, 0), "uv": box_uv_rects(40, 16, 4, 12, 4)}], parent=arm_r)

    tri_p = b.pivot("Trident", (0, -9, 3), parent=arm_r, rot_rad=(1.1, 0.0, 0.0))
    b.add_boxes_mesh("TridentMesh", [
        {"size": (1.0, 18.0, 1.0), "center": (0, 5.0, 0), "uv": box_uv_rects(0, 40, 1, 16, 1)},
        {"size": (4.6, 1.2, 1.0), "center": (0, 14.0, 0), "uv": box_uv_rects(0, 40, 1, 16, 1)},
        {"size": (0.9, 4.2, 0.9), "center": (-1.8, 16.5, 0), "uv": box_uv_rects(0, 40, 1, 16, 1)},
        {"size": (0.9, 5.0, 0.9), "center": (0.0, 17.0, 0), "uv": box_uv_rects(0, 40, 1, 16, 1)},
        {"size": (0.9, 4.2, 0.9), "center": (1.8, 16.5, 0), "uv": box_uv_rects(0, 40, 1, 16, 1)},
    ], parent=tri_p)

    for lname, lx in [("LegLPivot", -2), ("LegRPivot", 2)]:
        lp = b.pivot(lname, (lx, 12, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (4, 12, 4), "center": (0, -6, 0), "uv": box_uv_rects(0, 16, 4, 12, 4)},
        ], parent=lp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 24. SQUID (height ~1.88, deep navy mantle, lighter ovals, big square eyes, 8 tentacles)
# ---------------------------------------------------------------------------

def build_squid(out_path: str):
    b = BlenderModelBuilder("squid", 64, 32)
    cv = b.cv
    rng = RNG(2424)

    navy = [hex_rgba("#243b5c"), hex_rgba("#1c2e4a"), hex_rgba("#2e486e")]
    panel = [hex_rgba("#466488"), hex_rgba("#3a5678")]
    white = hex_rgba("#eef2f6")
    black = hex_rgba("#12161e")

    # Mantle 12x16x12 at (0,0)
    paint_box_net(cv, 0, 0, 12, 16, 12, navy, rng)
    # Lighter oval side panels & eyes on front (12,12,12,16)
    for rx in (0, 12, 24, 36):
        cv.noise_rect(rx + 2, 14, 8, 10, panel, rng)
    cv.rect(14, 18, 2, 2, white); cv.set(14, 18, black)
    cv.rect(20, 18, 2, 2, white); cv.set(21, 18, black)

    # Tentacle 2x14x2 at (48,0)
    paint_box_net(cv, 48, 0, 2, 14, 2, [hex_rgba("#1c304c"), hex_rgba("#263f62")], rng)

    body_p = b.pivot("Body", (0, 22, 0))
    b.add_boxes_mesh("Mantle", [{"size": (12, 16, 12), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 12, 16, 12)}], parent=body_p)

    for i in range(8):
        ang = (i / 8.0) * math.pi * 2.0
        tp = b.pivot(f"Tentacle{i}", (math.cos(ang) * 4.2, -8, math.sin(ang) * 4.2), parent=body_p)
        b.add_boxes_mesh(f"TentacleMesh{i}", [
            {"size": (2, 14, 2), "center": (0, -7, 0), "uv": box_uv_rects(48, 0, 2, 14, 2)},
        ], parent=tp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 25. DOLPHIN (height ~0.68, sleek silver-blue, white belly, snout, dorsal fin, flippers, TailPivot)
# ---------------------------------------------------------------------------

def build_dolphin(out_path: str):
    b = BlenderModelBuilder("dolphin", 64, 64)
    cv = b.cv
    rng = RNG(2525)

    back = [hex_rgba("#9cb0c2"), hex_rgba("#8aa0b4"), hex_rgba("#aec2d4")]
    belly = [hex_rgba("#dde6ee"), hex_rgba("#ced9e4")]
    fin = [hex_rgba("#768ca0"), hex_rgba("#647a8e")]
    eye = hex_rgba("#161c24")

    # Body 8x7x13 at (22,0)
    paint_box_net(cv, 22, 0, 8, 7, 13, back, rng)
    # Crisp white belly bottom & lower sides
    cv.noise_rect(43, 0, 8, 13, belly, rng)
    for rx in (22, 43):
        cv.noise_rect(rx, 17, 13, 3, belly, rng)

    # Head 8x7x6 at (0,0)
    paint_box_net(cv, 0, 0, 8, 7, 6, back, rng)
    cv.set(6, 10, eye); cv.set(13, 10, eye)
    cv.noise_rect(6, 11, 8, 2, belly, rng)

    # Snout 4x2x4 at (0,14)
    paint_box_net(cv, 0, 14, 4, 2, 4, back, rng)

    # Fins 1x4x5 at (48,20)
    paint_box_net(cv, 48, 20, 1, 4, 5, fin, rng)

    # Tail stem 4x5x11 at (0,24)
    paint_box_net(cv, 0, 24, 4, 5, 11, back, rng)

    # Tail fluke 12x1x6 at (19,40)
    paint_box_net(cv, 19, 40, 12, 1, 6, fin, rng)

    body_p = b.pivot("Body", (0, 5, 0))
    b.add_boxes_mesh("BodyMesh", [
        {"size": (8, 7, 13), "center": (0, 0, 0), "uv": box_uv_rects(22, 0, 8, 7, 13)},
        {"size": (8, 7, 6), "center": (0, 0, 9.5), "uv": box_uv_rects(0, 0, 8, 7, 6)},
        {"size": (4, 2.2, 4), "center": (0, -2.0, 14.5), "uv": box_uv_rects(0, 14, 4, 2, 4)},
    ], parent=body_p)
    # Dorsal fin & pectoral flippers
    df = b.pivot("DorsalFin", (0, 3.5, 0), parent=body_p, rot_rad=(-0.55, 0.0, 0.0))
    b.add_boxes_mesh("DorsalFinMesh", [{"size": (1.2, 5.5, 4.5), "center": (0, 2.5, 0), "uv": box_uv_rects(48, 20, 1, 4, 5)}], parent=df)
    fl = b.pivot("FlipperL", (-4.0, -1.8, 3.5), parent=body_p, rot_rad=(0.0, 0.35, 0.45))
    b.add_boxes_mesh("FlipperLMesh", [{"size": (6.5, 1.0, 3.5), "center": (-3.0, 0, 0), "uv": box_uv_rects(48, 20, 1, 4, 5)}], parent=fl)
    fr = b.pivot("FlipperR", (4.0, -1.8, 3.5), parent=body_p, rot_rad=(0.0, -0.35, -0.45))
    b.add_boxes_mesh("FlipperRMesh", [{"size": (6.5, 1.0, 3.5), "center": (3.0, 0, 0), "uv": box_uv_rects(48, 20, 1, 4, 5)}], parent=fr)

    tail_p = b.pivot("TailPivot", (0, 0, -6.5), parent=body_p)
    b.add_boxes_mesh("TailMesh", [
        {"size": (4, 4.8, 10), "center": (0, 0, -5), "uv": box_uv_rects(0, 24, 4, 5, 11)},
        {"size": (12, 1.0, 5.5), "center": (0, 0, -11.5), "uv": box_uv_rects(19, 40, 12, 1, 6)},
    ], parent=tail_p)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 26 & 27. GUARDIAN & ELDER GUARDIAN (prismarine / ancient pale-stone + 12 spikes + glowing eye)
# ---------------------------------------------------------------------------

def _build_guardian_common(out_path: str, elder: bool):
    name = "elder_guardian" if elder else "guardian"
    sc = 1.85 if elder else 1.0
    b = BlenderModelBuilder(name, 64, 64, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(2727 if elder else 2626)

    if elder:
        shell = [hex_rgba("#cccac0"), hex_rgba("#bab6ac"), hex_rgba("#dcdad0"), hex_rgba("#a4a096")]
        spike = [hex_rgba("#4e5e7c"), hex_rgba("#3e4c66"), hex_rgba("#647698")]
        pupil = hex_rgba("#3a72e8")
        pupil_glow = hex_rgba("#5296ff")
    else:
        shell = [hex_rgba("#5da698"), hex_rgba("#4c8e82"), hex_rgba("#70bab0"), hex_rgba("#3e7a70")]
        spike = [hex_rgba("#e27024"), hex_rgba("#c85a18"), hex_rgba("#f48c3a")]
        pupil = hex_rgba("#e83818")
        pupil_glow = hex_rgba("#ff5420")
    sclera = hex_rgba("#f4f0dc")

    # Cube body 12x12x12 at (0,0)
    paint_box_net(cv, 0, 0, 12, 12, 12, shell, rng)
    # Recessed big cyclops eye on front (12,12,12,12)
    cv.rect(15, 15, 6, 6, sclera)
    cv.rect(17, 16, 2, 4, pupil)
    em.rect(17, 16, 2, 4, pupil_glow)

    # Spike 2x7x2 at (0,28)
    paint_box_net(cv, 0, 28, 2, 7, 2, spike, rng)

    # Tail 4x4x8 at (12,28)
    paint_box_net(cv, 12, 28, 4, 4, 8, shell, rng)

    # Tail fin 1x8x6 at (40,28)
    paint_box_net(cv, 40, 28, 1, 8, 6, spike, rng)

    body_p = b.pivot("Body", (0, 8.5 * sc, 0))
    b.add_boxes_mesh("BodyMesh", [
        {"size": (12 * sc, 12 * sc, 12 * sc), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 12, 12, 12)},
        # Slight side cheek plates like vanilla Guardian
        {"size": (14 * sc, 10 * sc, 10 * sc), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 12, 12, 12)},
        {"size": (10 * sc, 14 * sc, 10 * sc), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 12, 12, 12)},
    ], parent=body_p)

    # 12 iconic angled spikes around edges
    spike_specs = [
        ( 6.5,  6.5,  0.0, ( 0.0, 0.0, -0.78)),
        (-6.5,  6.5,  0.0, ( 0.0, 0.0,  0.78)),
        ( 6.5, -6.5,  0.0, ( 0.0, 0.0, -2.36)),
        (-6.5, -6.5,  0.0, ( 0.0, 0.0,  2.36)),
        ( 0.0,  6.5,  6.5, ( 0.78, 0.0, 0.0)),
        ( 0.0,  6.5, -6.5, (-0.78, 0.0, 0.0)),
        ( 0.0, -6.5,  6.5, ( 2.36, 0.0, 0.0)),
        ( 0.0, -6.5, -6.5, (-2.36, 0.0, 0.0)),
        ( 6.5,  0.0,  6.5, ( 0.0, -0.78, -1.57)),
        (-6.5,  0.0,  6.5, ( 0.0,  0.78,  1.57)),
        ( 6.5,  0.0, -6.5, ( 0.0,  0.78, -1.57)),
        (-6.5,  0.0, -6.5, ( 0.0, -0.78,  1.57)),
    ]
    for idx, (sx, sy, sz, rot) in enumerate(spike_specs):
        sp = b.pivot(f"Spike{idx}", (sx * sc, sy * sc, sz * sc), parent=body_p, rot_rad=rot)
        b.add_boxes_mesh(f"SpikeMesh{idx}", [
            {"size": (1.8 * sc, 6.2 * sc, 1.8 * sc), "center": (0, 2.2 * sc, 0), "uv": box_uv_rects(0, 28, 2, 7, 2)},
        ], parent=sp)

    tail_p = b.pivot("TailPivot", (0, 0, -6.5 * sc), parent=body_p)
    b.add_boxes_mesh("TailMesh", [
        {"size": (4.2 * sc, 4.2 * sc, 7.0 * sc), "center": (0, 0, -3.5 * sc), "uv": box_uv_rects(12, 28, 4, 4, 8)},
        {"size": (2.8 * sc, 2.8 * sc, 5.5 * sc), "center": (0, 0, -9.5 * sc), "uv": box_uv_rects(12, 28, 4, 4, 8)},
        {"size": (1.0 * sc, 8.0 * sc, 5.5 * sc), "center": (0, 0, -14.5 * sc), "uv": box_uv_rects(40, 28, 1, 8, 6)},
    ], parent=tail_p)

    b.export_glb(out_path)


def build_guardian(out_path: str):
    _build_guardian_common(out_path, elder=False)


def build_elder_guardian(out_path: str):
    _build_guardian_common(out_path, elder=True)


# ---------------------------------------------------------------------------
# 28. ENDER DRAGON (Boss #1 — faces -Z to match EndBossManager lookAt + rotateY(PI))
# ---------------------------------------------------------------------------

def build_ender_dragon(out_path: str):
    b = BlenderModelBuilder("ender_dragon", 128, 128, has_emissive=True, double_sided=True)
    cv, em = b.cv, b.em
    rng = RNG(2828)

    scale_blk = [hex_rgba("#18161e"), hex_rgba("#22202a"), hex_rgba("#121016"), hex_rgba("#2c2a36")]
    plate = [hex_rgba("#585664"), hex_rgba("#464452"), hex_rgba("#6a6876")]
    wing_mem = [hex_rgba("#262430"), hex_rgba("#1e1c26"), hex_rgba("#302e3c")]
    eye_outer = hex_rgba("#c84cff")
    eye_mid = hex_rgba("#ff9cff")

    # Body 16x14x32 at (0,0)
    paint_box_net(cv, 0, 0, 16, 14, 32, scale_blk, rng)
    # Dorsal plate 4x4x8 at (0,50)
    paint_box_net(cv, 0, 50, 4, 4, 8, plate, rng)
    # Head 12x10x12 at (32,50)
    paint_box_net(cv, 32, 50, 12, 10, 12, scale_blk, rng)
    # Glowing magenta dragon eyes on BACK face (-Z = forward for dragon! back rect = u+d+w+d = 32+12+12+12=68, v+d=62)
    for ex, col in [(69, eye_outer), (70, eye_mid), (71, eye_outer), (76, eye_outer), (77, eye_mid), (78, eye_outer)]:
        cv.set(ex, 65, col); em.set(ex, 65, col)
    # Also paint on front just in case of side glimpse
    # Wing membrane 24x2x16 at (0,80)
    paint_box_net(cv, 0, 80, 24, 2, 16, wing_mem, rng)
    # Wing rib stripes
    for wx in (20, 28, 36):
        cv.rect(wx, 80, 2, 16, plate[1])

    # Grounded at Y=0 (body sits around Y=16px = 1.0, wings & legs above 0)
    b.add_boxes_mesh("Body", [
        {"size": (32, 24, 68), "center": (0, 22, 0), "uv": box_uv_rects(0, 0, 16, 14, 32)},
        {"size": (6, 6, 12), "center": (0, 36, -16), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (6, 6, 12), "center": (0, 36, 0), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (6, 6, 12), "center": (0, 36, 16), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        # Folded hind & front legs reaching near Y=0
        {"size": (8, 18, 10), "center": (-16, 10, -18), "uv": box_uv_rects(0, 0, 16, 14, 32)},
        {"size": (8, 18, 10), "center": (16, 10, -18), "uv": box_uv_rects(0, 0, 16, 14, 32)},
        {"size": (10, 20, 12), "center": (-18, 10, 18), "uv": box_uv_rects(0, 0, 16, 14, 32)},
        {"size": (10, 20, 12), "center": (18, 10, 18), "uv": box_uv_rects(0, 0, 16, 14, 32)},
    ])

    # Neck + Head + Articulated Jaw extending toward -Z
    head_p = b.pivot("HeadPivot", (0, 26, -34))
    b.add_boxes_mesh("HeadMesh", [
        {"size": (14, 14, 34), "center": (0, 0, -16), "uv": box_uv_rects(0, 0, 16, 14, 32)},
        {"size": (4, 5, 8), "center": (0, 9, -10), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (4, 5, 8), "center": (0, 9, -22), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (22, 18, 24), "center": (0, 3, -42), "uv": box_uv_rects(32, 50, 12, 10, 12)},
        {"size": (15, 10, 18), "center": (0, 0, -60), "uv": box_uv_rects(0, 0, 16, 14, 32)},
        # Nostril bumps + twin horns
        {"size": (3, 3, 4), "center": (-4, 6, -64), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (3, 3, 4), "center": (4, 6, -64), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (4, 6, 10), "center": (-7, 13, -36), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (4, 6, 10), "center": (7, 13, -36), "uv": box_uv_rects(0, 50, 4, 4, 8)},
    ], parent=head_p)

    jaw_p = b.pivot("JawPivot", (0, -4, -50), parent=head_p)
    b.add_boxes_mesh("JawMesh", [
        {"size": (14, 4.5, 17), "center": (0, -2, -9), "uv": box_uv_rects(0, 50, 4, 4, 8)},
    ], parent=jaw_p)

    # Huge bat-like 2-segment wings with bone leading spar & rib fingers
    wing_l = b.pivot("WingLPivot", (-16, 30, -12))
    b.add_boxes_mesh("WingLMesh", [
        {"size": (64, 5.5, 6.5), "center": (-32, 3, -18), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (62, 2.2, 48), "center": (-31, 1, 6), "uv": box_uv_rects(0, 80, 24, 2, 16)},
        # Outer swept bat wing tip & rib fingers
        {"size": (56, 4.5, 5.0), "center": (-88, 1, -10), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (54, 2.0, 38), "center": (-87, -0.5, 10), "uv": box_uv_rects(0, 80, 24, 2, 16)},
        {"size": (4.0, 3.0, 44), "center": (-62, 1.5, 6), "uv": box_uv_rects(0, 50, 4, 4, 8)},
    ], parent=wing_l)

    wing_r = b.pivot("WingRPivot", (16, 30, -12))
    b.add_boxes_mesh("WingRMesh", [
        {"size": (64, 5.5, 6.5), "center": (32, 3, -18), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (62, 2.2, 48), "center": (31, 1, 6), "uv": box_uv_rects(0, 80, 24, 2, 16)},
        # Outer swept bat wing tip & rib fingers
        {"size": (56, 4.5, 5.0), "center": (88, 1, -10), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        {"size": (54, 2.0, 38), "center": (87, -0.5, 10), "uv": box_uv_rects(0, 80, 24, 2, 16)},
        {"size": (4.0, 3.0, 44), "center": (62, 1.5, 6), "uv": box_uv_rects(0, 50, 4, 4, 8)},
    ], parent=wing_r)

    # 5 undulating tail segments extending toward +Z
    for i in range(5):
        s = 14 - i * 1.6
        tp = b.pivot(f"Tail{i}", (0, 22, 42 + i * 20))
        b.add_boxes_mesh(f"TailMesh{i}", [
            {"size": (s, s, 18), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 16, 14, 32)},
            {"size": (3.5, 4.5, 9), "center": (0, s * 0.5 + 2, 0), "uv": box_uv_rects(0, 50, 4, 4, 8)},
        ], parent=tp)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 29. WITHER (Boss #2 — height ~3.4, charred ribcage + 3 glowing-eyed Wither skulls)
# ---------------------------------------------------------------------------

def build_wither(out_path: str):
    b = BlenderModelBuilder("wither", 64, 64, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(2929)

    char = [hex_rgba("#242228"), hex_rgba("#1c1a20"), hex_rgba("#302d36"), hex_rgba("#16141a")]
    rib_c = [hex_rgba("#3e3a46"), hex_rgba("#302c36"), hex_rgba("#4c4856")]
    eye_glow = hex_rgba("#b8f8ff")
    mouth = hex_rgba("#0d0c10")

    # Wither Head 8x8x8 at (0,0)
    paint_box_net(cv, 0, 0, 8, 8, 8, char, rng)
    # Glowing pale cyan-white eyes & grimacing mouth on front (8,8,8,8)
    cv.rect(9, 11, 2, 1, eye_glow);  em.rect(9, 11, 2, 1, eye_glow)
    cv.rect(13, 11, 2, 1, eye_glow); em.rect(13, 11, 2, 1, eye_glow)
    cv.rect(9, 14, 6, 2, mouth)
    cv.set(10, 14, rib_c[2]); cv.set(12, 14, rib_c[2]); cv.set(14, 14, rib_c[2])

    # Spine & Ribs 6x14x4 at (0,20)
    paint_box_net(cv, 0, 20, 6, 14, 4, rib_c, rng)

    b.add_boxes_mesh("Body", [
        # Shoulder crossbar
        {"size": (36, 6, 6), "center": (0, 36, 0), "uv": box_uv_rects(0, 20, 6, 14, 4)},
        # Vertical spine
        {"size": (5.5, 24, 5.5), "center": (0, 22, 0), "uv": box_uv_rects(0, 20, 6, 14, 4)},
        # 3 rib pairs
        {"size": (18, 3, 5), "center": (0, 28, 0.5), "uv": box_uv_rects(0, 20, 6, 14, 4)},
        {"size": (16, 3, 5), "center": (0, 22, 0.5), "uv": box_uv_rects(0, 20, 6, 14, 4)},
        {"size": (14, 3, 5), "center": (0, 16, 0.5), "uv": box_uv_rects(0, 20, 6, 14, 4)},
        # Curved tail grounded near Y=0
        {"size": (5, 11, 5), "center": (0, 5.5, -2.5), "uv": box_uv_rects(0, 20, 6, 14, 4)},
    ])

    h_main = b.pivot("HeadMainPivot", (0, 44, 2))
    b.add_boxes_mesh("HeadMain", [{"size": (12.5, 12.5, 12.5), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=h_main)

    h_l = b.pivot("HeadLPivot", (-16, 41, 2))
    b.add_boxes_mesh("HeadL", [{"size": (9.2, 9.2, 9.2), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=h_l)

    h_r = b.pivot("HeadRPivot", (16, 41, 2))
    b.add_boxes_mesh("HeadR", [{"size": (9.2, 9.2, 9.2), "center": (0, 0, 0), "uv": box_uv_rects(0, 0, 8, 8, 8)}], parent=h_r)

    b.export_glb(out_path)


# ---------------------------------------------------------------------------
# 30. WARDEN (Boss #3 — height 2.90, Deep Dark colossus, pale bone plates, glowing soul Heart + Tendrils)
# ---------------------------------------------------------------------------

def build_warden(out_path: str):
    b = BlenderModelBuilder("warden", 128, 128, has_emissive=True)
    cv, em = b.cv, b.em
    rng = RNG(3030)

    sculk = [hex_rgba("#0c222a"), hex_rgba("#143440"), hex_rgba("#081820"), hex_rgba("#1a4250")]
    bone = [hex_rgba("#c6c8b4"), hex_rgba("#b0b29e"), hex_rgba("#d8dac6")]
    cyan = hex_rgba("#2cf2ec")
    cyan_bright = hex_rgba("#68ffff")
    mouth_dark = hex_rgba("#060c10")

    # Head 16x12x10 at (0,0)
    paint_box_net(cv, 0, 0, 16, 12, 10, sculk, rng)
    # Pale bone brow & gaping mouth on front (10,10,16,12)
    cv.noise_rect(11, 11, 14, 3, bone, rng)
    cv.rect(12, 15, 12, 5, mouth_dark)
    # Glowing cyan sculk speckles on crown
    for sx, sy in [(14, 4), (18, 6), (22, 3), (12, 7)]:
        cv.set(sx, sy, cyan); em.set(sx, sy, cyan)

    # Tendrils 6x10x1 at (58,0)
    paint_box_net(cv, 58, 0, 6, 10, 1, [hex_rgba("#144854"), cyan], rng)
    paint_box_net(em, 58, 0, 6, 10, 1, [hex_rgba("#000000"), cyan_bright], rng)

    # Massive Torso 18x21x11 at (0,32)
    paint_box_net(cv, 0, 32, 18, 21, 11, sculk, rng)
    # Bone shoulder plates & ribcage frame on front (11,43,18,21)
    cv.noise_rect(11, 43, 18, 4, bone, rng)
    # Glowing soul heart ribcage in center
    cv.rect(15, 49, 10, 10, mouth_dark)
    for ry in (50, 53, 56):
        cv.rect(16, ry, 8, 2, cyan); em.rect(16, ry, 8, 2, cyan_bright)
    cv.rect(19, 49, 2, 10, bone[0])

    # Heart 8x9x2 at (80,0) — glowing cyan soul core framed by 3 dark-bone ribcage bars!
    paint_box_net(cv, 80, 0, 8, 9, 2, [cyan, cyan_bright], rng)
    paint_box_net(em, 80, 0, 8, 9, 2, [cyan, cyan_bright], rng)
    # Front rect of Heart (u+d=82, v+d=2, w=8, h=9): add dark border + 3 rib bars
    cv.rect(82, 2, 8, 1, sculk[0]); em.rect(82, 2, 8, 1, hex_rgba("#000000"))
    cv.rect(82, 10, 8, 1, sculk[0]); em.rect(82, 10, 8, 1, hex_rgba("#000000"))
    cv.rect(85, 2, 2, 9, bone[0]); em.rect(85, 2, 2, 9, hex_rgba("#000000"))
    for rby in (4, 6, 8):
        cv.rect(82, rby, 8, 1, bone[1]); em.rect(82, rby, 8, 1, hex_rgba("#000000"))

    # Heavy Arms 8x26x8 at (60,32)
    paint_box_net(cv, 60, 32, 8, 26, 8, sculk, rng)
    # Pale bone upper-arm & forearm plates
    for rx in (60, 68, 76, 84):
        cv.noise_rect(rx, 46, 8, 9, bone, rng)
        cv.set(rx + 3, 59, cyan); em.set(rx + 3, 59, cyan)

    # Thick Legs 7x16x7 at (0,76)
    paint_box_net(cv, 0, 76, 7, 16, 7, sculk, rng)
    for rx in (0, 7, 14, 21):
        cv.noise_rect(rx, 86, 7, 6, bone, rng)

    b.add_boxes_mesh("Torso", [{"size": (18, 21, 11), "center": (0, 26.5, 0), "uv": box_uv_rects(0, 32, 18, 21, 11)}])
    b.add_boxes_mesh("Heart", [{"size": (8.5, 9.5, 11.6), "center": (0, 26.0, 0), "uv": box_uv_rects(80, 0, 8, 9, 2)}])

    head_p = b.pivot("HeadPivot", (0, 37, 0))
    b.add_boxes_mesh("Head", [{"size": (15.5, 11.5, 10), "center": (0, 5.5, 0), "uv": box_uv_rects(0, 0, 16, 12, 10)}], parent=head_p)

    t_l = b.pivot("TendrilLPivot", (-8.2, 8.0, 0), parent=head_p)
    b.add_boxes_mesh("TendrilL", [{"size": (6, 9.5, 1.2), "center": (-3, 3.5, 0), "uv": box_uv_rects(58, 0, 6, 10, 1)}], parent=t_l)

    t_r = b.pivot("TendrilRPivot", (8.2, 8.0, 0), parent=head_p)
    b.add_boxes_mesh("TendrilR", [{"size": (6, 9.5, 1.2), "center": (3, 3.5, 0), "uv": box_uv_rects(58, 0, 6, 10, 1)}], parent=t_r)

    for aname, ax in [("ArmLPivot", -13), ("ArmRPivot", 13)]:
        ap = b.pivot(aname, (ax, 34, 0))
        b.add_boxes_mesh(aname.replace("Pivot", ""), [
            {"size": (7.5, 26, 7.5), "center": (0, -11, 0), "uv": box_uv_rects(60, 32, 8, 26, 8)},
        ], parent=ap)

    for lname, lx in [("LegLPivot", -5.2), ("LegRPivot", 5.2)]:
        lp = b.pivot(lname, (lx, 16, 0))
        b.add_boxes_mesh(lname.replace("Pivot", ""), [
            {"size": (7, 16, 7), "center": (0, -8, 0), "uv": box_uv_rects(0, 76, 7, 16, 7)},
        ], parent=lp)

    b.export_glb(out_path)


EXTENDED_BUILDERS = {
    "blaze": build_blaze,
    "ghast": build_ghast,
    "piglin": build_piglin,
    "piglin_brute": build_piglin_brute,
    "wither_skeleton": build_wither_skeleton,
    "shulker": build_shulker,
    "axolotl": build_axolotl,
    "drowned": build_drowned,
    "squid": build_squid,
    "dolphin": build_dolphin,
    "guardian": build_guardian,
    "elder_guardian": build_elder_guardian,
    "ender_dragon": build_ender_dragon,
    "wither": build_wither,
    "warden": build_warden,
}
