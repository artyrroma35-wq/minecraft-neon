import * as THREE from 'three';
import { BLOCK, ITEM } from './constants.js';
import { BLOCK_DEFS, ITEM_DEFS, isBlock } from './blocks.js';

const TILE_SIZE = 16;
const ATLAS_GRID = 16; // 16x16 = 256 tile slots
const ATLAS_PX = TILE_SIZE * ATLAS_GRID; // 256x256

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rgb(r, g, b, a = 1) {
  return `rgba(${Math.max(0, Math.min(255, Math.round(r)))},${Math.max(0, Math.min(255, Math.round(g)))},${Math.max(0, Math.min(255, Math.round(b)))},${a})`;
}

function fillNoise(ctx, ox, oy, baseRGB, variance, seed, alpha = 1) {
  const rng = seededRand(seed);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = (rng() - 0.5) * 2 * variance;
      ctx.fillStyle = rgb(baseRGB[0] + d, baseRGB[1] + d, baseRGB[2] + d, alpha);
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function drawOre(ctx, ox, oy, colorRGB, seed) {
  fillNoise(ctx, ox, oy, [126, 126, 126], 18, seed);
  const rng = seededRand(seed + 77);
  const clusters = [
    [3, 4], [4, 4], [4, 5], [10, 3], [11, 3], [11, 4],
    [6, 10], [7, 10], [7, 11], [12, 11], [13, 12],
  ];
  for (const [cx, cy] of clusters) {
    const shade = (rng() - 0.3) * 38;
    ctx.fillStyle = rgb(colorRGB[0] + shade, colorRGB[1] + shade, colorRGB[2] + shade);
    ctx.fillRect(ox + cx, oy + cy, 1, 1);
  }
}

function drawPlanks(ctx, ox, oy, baseRGB, seamRGB, seed) {
  const rng = seededRand(seed);
  for (let y = 0; y < 16; y++) {
    const isSeam = y === 3 || y === 7 || y === 11 || y === 15;
    for (let x = 0; x < 16; x++) {
      const vSeam = (y < 4 && x === 9) || (y >= 4 && y < 8 && x === 3) || (y >= 8 && y < 12 && x === 12) || (y >= 12 && x === 6);
      const d = (rng() - 0.5) * 18;
      if (isSeam || vSeam) {
        ctx.fillStyle = rgb(seamRGB[0] + d * 0.4, seamRGB[1] + d * 0.4, seamRGB[2] + d * 0.4);
      } else {
        ctx.fillStyle = rgb(baseRGB[0] + d, baseRGB[1] + d, baseRGB[2] + d);
      }
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function drawLogTop(ctx, ox, oy, barkRGB, ringRGB, seed) {
  fillNoise(ctx, ox, oy, barkRGB, 14, seed);
  for (let y = 2; y < 14; y++) {
    for (let x = 2; x < 14; x++) {
      const dist = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      const stripe = dist > 4.5 || (dist > 2.2 && dist < 3.2) ? -22 : 6;
      ctx.fillStyle = rgb(ringRGB[0] + stripe, ringRGB[1] + stripe, ringRGB[2] + stripe);
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function drawLeaves(ctx, ox, oy, baseGray, seed) {
  const rng = seededRand(seed);
  ctx.clearRect(ox, oy, 16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = rng();
      if (r < 0.22) continue; // cutout transparency holes
      const v = baseGray + (r - 0.55) * 58;
      ctx.fillStyle = rgb(v, v, v, 1);
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function drawTile(ctx, ox, oy, name) {
  ctx.clearRect(ox, oy, 16, 16);
  switch (name) {
    case 'bedrock':
      fillNoise(ctx, ox, oy, [70, 70, 74], 42, 11);
      break;
    case 'stone':
      fillNoise(ctx, ox, oy, [126, 126, 128], 16, 12);
      break;
    case 'cobblestone': {
      fillNoise(ctx, ox, oy, [118, 118, 118], 20, 13);
      ctx.fillStyle = rgb(72, 72, 74);
      for (let x = 0; x < 16; x++) {
        ctx.fillRect(ox + x, oy + 4, 1, 1);
        ctx.fillRect(ox + x, oy + 10, 1, 1);
        ctx.fillRect(ox + x, oy + 15, 1, 1);
      }
      ctx.fillRect(ox + 5, oy, 1, 5);
      ctx.fillRect(ox + 11, oy + 4, 1, 7);
      ctx.fillRect(ox + 3, oy + 10, 1, 6);
      ctx.fillRect(ox + 12, oy + 10, 1, 6);
      break;
    }
    case 'dirt':
      fillNoise(ctx, ox, oy, [134, 96, 67], 20, 14);
      break;
    case 'grass_top':
      // Grayscale base so biome vertex tint colors it cleanly
      fillNoise(ctx, ox, oy, [215, 215, 215], 24, 15);
      break;
    case 'grass_side': {
      fillNoise(ctx, ox, oy, [134, 96, 67], 20, 14);
      const rng = seededRand(16);
      for (let x = 0; x < 16; x++) {
        const overhang = 2 + Math.floor(rng() * 3);
        for (let y = 0; y < overhang; y++) {
          const d = (rng() - 0.5) * 26;
          ctx.fillStyle = rgb(104 + d, 168 + d, 68 + d);
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;
    }
    case 'sand':
      fillNoise(ctx, ox, oy, [220, 206, 154], 14, 17);
      break;
    case 'sandstone_top':
      fillNoise(ctx, ox, oy, [214, 198, 142], 12, 18);
      break;
    case 'sandstone_side':
      fillNoise(ctx, ox, oy, [214, 198, 142], 12, 19);
      ctx.fillStyle = rgb(186, 168, 114);
      ctx.fillRect(ox, oy + 3, 16, 1);
      ctx.fillRect(ox, oy + 11, 16, 1);
      break;
    case 'gravel':
      fillNoise(ctx, ox, oy, [132, 128, 124], 34, 20);
      break;
    case 'water': {
      const rng = seededRand(21);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const wave = Math.sin((x + y * 0.5) * 0.8) * 14 + (rng() - 0.5) * 10;
          ctx.fillStyle = rgb(210 + wave, 232 + wave, 255, 0.78);
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;
    }
    case 'lava': {
      const rng = seededRand(22);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const v = rng();
          if (v > 0.72) ctx.fillStyle = rgb(255, 224, 62);
          else if (v > 0.35) ctx.fillStyle = rgb(246, 118, 22);
          else ctx.fillStyle = rgb(198, 52, 14);
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;
    }
    case 'oak_log_side': {
      const rng = seededRand(23);
      for (let x = 0; x < 16; x++) {
        const stripe = x % 3 === 0 ? -18 : (x % 2 === 0 ? 6 : 0);
        for (let y = 0; y < 16; y++) {
          const d = (rng() - 0.5) * 18 + stripe;
          ctx.fillStyle = rgb(108 + d, 84 + d, 52 + d);
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;
    }
    case 'oak_log_top':
      drawLogTop(ctx, ox, oy, [104, 80, 48], [176, 144, 96], 24);
      break;
    case 'oak_planks':
      drawPlanks(ctx, ox, oy, [172, 136, 86], [116, 88, 52], 25);
      break;
    case 'oak_leaves':
      drawLeaves(ctx, ox, oy, 200, 26);
      break;
    case 'birch_log_side': {
      fillNoise(ctx, ox, oy, [222, 218, 210], 14, 27);
      const rng = seededRand(28);
      for (let i = 0; i < 10; i++) {
        const px = Math.floor(rng() * 13);
        const py = Math.floor(rng() * 16);
        const pw = 2 + Math.floor(rng() * 3);
        ctx.fillStyle = rgb(58, 54, 52);
        ctx.fillRect(ox + px, oy + py, pw, 1);
      }
      break;
    }
    case 'birch_log_top':
      drawLogTop(ctx, ox, oy, [215, 212, 206], [186, 168, 128], 29);
      break;
    case 'birch_planks':
      drawPlanks(ctx, ox, oy, [202, 184, 136], [148, 132, 92], 30);
      break;
    case 'birch_leaves':
      drawLeaves(ctx, ox, oy, 212, 31);
      break;
    case 'spruce_log_side': {
      const rng = seededRand(32);
      for (let x = 0; x < 16; x++) {
        const stripe = x % 3 === 0 ? -12 : 4;
        for (let y = 0; y < 16; y++) {
          const d = (rng() - 0.5) * 14 + stripe;
          ctx.fillStyle = rgb(62 + d, 44 + d, 28 + d);
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;
    }
    case 'spruce_log_top':
      drawLogTop(ctx, ox, oy, [58, 42, 26], [126, 98, 66], 33);
      break;
    case 'spruce_planks':
      drawPlanks(ctx, ox, oy, [118, 86, 52], [74, 52, 30], 34);
      break;
    case 'spruce_leaves':
      drawLeaves(ctx, ox, oy, 182, 35);
      break;
    case 'glass':
      ctx.fillStyle = rgb(225, 244, 255, 0.22);
      ctx.fillRect(ox, oy, 16, 16);
      ctx.fillStyle = rgb(210, 236, 250, 0.92);
      ctx.fillRect(ox, oy, 16, 1);
      ctx.fillRect(ox, oy + 15, 16, 1);
      ctx.fillRect(ox, oy, 1, 16);
      ctx.fillRect(ox + 15, oy, 1, 16);
      ctx.fillStyle = rgb(255, 255, 255, 0.8);
      ctx.fillRect(ox + 3, oy + 3, 2, 1);
      ctx.fillRect(ox + 4, oy + 2, 2, 1);
      ctx.fillRect(ox + 11, oy + 11, 2, 1);
      ctx.fillRect(ox + 10, oy + 12, 2, 1);
      break;
    case 'bricks':
      fillNoise(ctx, ox, oy, [186, 180, 174], 10, 36);
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        const offset = (row % 2) * 4;
        for (let bx = -offset; bx < 16; bx += 8) {
          ctx.fillStyle = row % 2 === 0 ? rgb(156, 76, 58) : rgb(146, 68, 52);
          ctx.fillRect(ox + Math.max(0, bx), oy + y, Math.min(7, 16 - Math.max(0, bx)), 3);
        }
      }
      break;
    case 'coal_ore': drawOre(ctx, ox, oy, [34, 34, 36], 37); break;
    case 'iron_ore': drawOre(ctx, ox, oy, [206, 168, 138], 38); break;
    case 'gold_ore': drawOre(ctx, ox, oy, [242, 208, 64], 39); break;
    case 'diamond_ore': drawOre(ctx, ox, oy, [84, 236, 232], 40); break;
    case 'redstone_ore': drawOre(ctx, ox, oy, [224, 36, 36], 41); break;
    case 'emerald_ore': drawOre(ctx, ox, oy, [48, 218, 92], 42); break;
    case 'coal_block': fillNoise(ctx, ox, oy, [28, 28, 32], 14, 43); break;
    case 'iron_block':
      fillNoise(ctx, ox, oy, [220, 222, 226], 10, 44);
      ctx.strokeStyle = rgb(164, 168, 174);
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
      break;
    case 'gold_block':
      fillNoise(ctx, ox, oy, [246, 210, 56], 14, 45);
      ctx.strokeStyle = rgb(198, 152, 24);
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
      break;
    case 'diamond_block':
      fillNoise(ctx, ox, oy, [86, 230, 224], 16, 46);
      ctx.strokeStyle = rgb(44, 174, 178);
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
      break;
    case 'crafting_top':
      drawPlanks(ctx, ox, oy, [162, 118, 72], [96, 66, 38], 47);
      ctx.fillStyle = rgb(62, 42, 24);
      ctx.fillRect(ox + 2, oy + 2, 12, 1);
      ctx.fillRect(ox + 2, oy + 13, 12, 1);
      ctx.fillRect(ox + 2, oy + 2, 1, 12);
      ctx.fillRect(ox + 13, oy + 2, 1, 12);
      ctx.fillRect(ox + 5, oy + 2, 1, 12);
      ctx.fillRect(ox + 9, oy + 2, 1, 12);
      ctx.fillRect(ox + 2, oy + 5, 12, 1);
      ctx.fillRect(ox + 2, oy + 9, 12, 1);
      break;
    case 'crafting_side':
    case 'crafting_front':
      drawPlanks(ctx, ox, oy, [154, 112, 68], [94, 64, 34], 48);
      ctx.fillStyle = rgb(78, 50, 26);
      ctx.fillRect(ox, oy, 16, 2);
      ctx.fillStyle = rgb(198, 200, 204);
      ctx.fillRect(ox + 3, oy + 5, 3, 5);
      ctx.fillRect(ox + 10, oy + 5, 2, 6);
      ctx.fillStyle = rgb(120, 82, 42);
      ctx.fillRect(ox + 4, oy + 10, 1, 4);
      break;
    case 'furnace_top':
      fillNoise(ctx, ox, oy, [118, 118, 120], 18, 49);
      ctx.strokeStyle = rgb(78, 78, 80);
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
      break;
    case 'furnace_side':
      fillNoise(ctx, ox, oy, [112, 112, 114], 18, 50);
      break;
    case 'furnace_front':
    case 'furnace_front_lit':
      fillNoise(ctx, ox, oy, [118, 118, 120], 16, 51);
      ctx.fillStyle = rgb(32, 32, 34);
      ctx.fillRect(ox + 3, oy + 3, 10, 3);
      ctx.fillRect(ox + 3, oy + 8, 10, 6);
      if (name === 'furnace_front_lit') {
        ctx.fillStyle = rgb(255, 128, 22);
        ctx.fillRect(ox + 4, oy + 9, 8, 5);
        ctx.fillStyle = rgb(255, 228, 76);
        ctx.fillRect(ox + 5, oy + 10, 6, 3);
      } else {
        ctx.fillStyle = rgb(54, 54, 58);
        ctx.fillRect(ox + 4, oy + 9, 8, 5);
      }
      break;
    case 'chest_top':
      fillNoise(ctx, ox, oy, [170, 118, 52], 14, 52);
      ctx.strokeStyle = rgb(72, 48, 20);
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
      break;
    case 'chest_side':
    case 'chest_front':
      fillNoise(ctx, ox, oy, [164, 114, 50], 14, 53);
      ctx.strokeStyle = rgb(72, 48, 20);
      ctx.strokeRect(ox + 0.5, oy + 0.5, 15, 15);
      ctx.fillStyle = rgb(62, 40, 16);
      ctx.fillRect(ox, oy + 5, 16, 1);
      if (name === 'chest_front') {
        ctx.fillStyle = rgb(232, 232, 236);
        ctx.fillRect(ox + 7, oy + 4, 2, 4);
      }
      break;
    case 'tnt_top':
    case 'tnt_bottom':
      fillNoise(ctx, ox, oy, [188, 52, 42], 16, 54);
      ctx.fillStyle = rgb(58, 52, 48);
      ctx.fillRect(ox + 4, oy + 4, 8, 8);
      break;
    case 'tnt_side':
      fillNoise(ctx, ox, oy, [196, 48, 38], 14, 55);
      ctx.fillStyle = rgb(232, 232, 232);
      ctx.fillRect(ox, oy + 5, 16, 6);
      ctx.fillStyle = rgb(24, 24, 24);
      // Pixel "TNT"
      ctx.fillRect(ox + 2, oy + 6, 3, 1); ctx.fillRect(ox + 3, oy + 7, 1, 3);
      ctx.fillRect(ox + 6, oy + 6, 1, 4); ctx.fillRect(ox + 7, oy + 7, 1, 1); ctx.fillRect(ox + 8, oy + 8, 1, 1); ctx.fillRect(ox + 9, oy + 6, 1, 4);
      ctx.fillRect(ox + 11, oy + 6, 3, 1); ctx.fillRect(ox + 12, oy + 7, 1, 3);
      break;
    case 'obsidian':
      fillNoise(ctx, ox, oy, [28, 18, 44], 16, 56);
      ctx.fillStyle = rgb(78, 42, 118);
      ctx.fillRect(ox + 3, oy + 4, 2, 2);
      ctx.fillRect(ox + 10, oy + 10, 2, 1);
      break;
    case 'netherrack':
      fillNoise(ctx, ox, oy, [112, 42, 42], 24, 57);
      break;
    case 'glowstone':
      fillNoise(ctx, ox, oy, [238, 196, 98], 38, 58);
      ctx.fillStyle = rgb(255, 244, 178);
      ctx.fillRect(ox + 2, oy + 2, 4, 3);
      ctx.fillRect(ox + 9, oy + 7, 4, 4);
      break;
    case 'snow':
      fillNoise(ctx, ox, oy, [240, 246, 252], 8, 59);
      break;
    case 'ice':
      fillNoise(ctx, ox, oy, [152, 206, 248], 16, 60, 0.78);
      ctx.fillStyle = rgb(225, 248, 255, 0.9);
      ctx.fillRect(ox + 2, oy + 3, 5, 1);
      ctx.fillRect(ox + 9, oy + 10, 4, 1);
      break;
    case 'clay':
      fillNoise(ctx, ox, oy, [158, 166, 180], 14, 61);
      break;
    case 'cactus_top':
    case 'cactus_side':
      fillNoise(ctx, ox, oy, [66, 134, 44], 18, 62);
      ctx.fillStyle = rgb(40, 92, 24);
      for (let x = 2; x < 16; x += 4) ctx.fillRect(ox + x, oy, 1, 16);
      ctx.fillStyle = rgb(196, 224, 146);
      ctx.fillRect(ox + 1, oy + 3, 1, 1);
      ctx.fillRect(ox + 14, oy + 9, 1, 1);
      break;
    case 'sugar_cane':
      for (let x of [3, 4, 8, 9, 12, 13]) {
        for (let y = 0; y < 16; y++) {
          ctx.fillStyle = y % 5 === 0 ? rgb(120, 178, 72) : rgb(156, 212, 92);
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;
    case 'tall_grass': {
      const blades = [[2, 5], [4, 3], [6, 4], [8, 2], [10, 4], [12, 3], [14, 6]];
      for (const [bx, top] of blades) {
        for (let y = top; y < 16; y++) {
          const g = 205 + (16 - y) * 3;
          ctx.fillStyle = rgb(g, g, g);
          ctx.fillRect(ox + bx, oy + y, 1, 1);
          if (y > top + 2 && bx + 1 < 16) ctx.fillRect(ox + bx + 1, oy + y, 1, 1);
        }
      }
      break;
    }
    case 'poppy':
      ctx.fillStyle = rgb(46, 138, 36);
      ctx.fillRect(ox + 7, oy + 8, 2, 8);
      ctx.fillRect(ox + 5, oy + 11, 2, 2);
      ctx.fillStyle = rgb(224, 34, 34);
      ctx.fillRect(ox + 5, oy + 4, 6, 4);
      ctx.fillRect(ox + 6, oy + 3, 4, 6);
      ctx.fillStyle = rgb(36, 16, 16);
      ctx.fillRect(ox + 7, oy + 5, 2, 2);
      break;
    case 'dandelion':
      ctx.fillStyle = rgb(58, 150, 38);
      ctx.fillRect(ox + 7, oy + 8, 2, 8);
      ctx.fillStyle = rgb(252, 224, 46);
      ctx.fillRect(ox + 5, oy + 4, 6, 4);
      ctx.fillRect(ox + 6, oy + 3, 4, 6);
      break;
    case 'bookshelf': {
      drawPlanks(ctx, ox, oy, [164, 128, 82], [96, 70, 40], 63);
      ctx.fillStyle = rgb(52, 34, 20);
      ctx.fillRect(ox + 1, oy + 2, 14, 5);
      ctx.fillRect(ox + 1, oy + 9, 14, 5);
      const colors = [[192, 48, 42], [44, 108, 186], [52, 156, 72], [218, 178, 52], [134, 64, 158]];
      for (let i = 0; i < 6; i++) {
        const c1 = colors[i % colors.length];
        const c2 = colors[(i + 2) % colors.length];
        ctx.fillStyle = rgb(c1[0], c1[1], c1[2]);
        ctx.fillRect(ox + 2 + i * 2, oy + 2, 2, 5);
        ctx.fillStyle = rgb(c2[0], c2[1], c2[2]);
        ctx.fillRect(ox + 2 + i * 2, oy + 9, 2, 5);
      }
      break;
    }
    case 'wool_white': fillNoise(ctx, ox, oy, [236, 236, 236], 14, 64); break;
    case 'wool_red': fillNoise(ctx, ox, oy, [186, 46, 46], 16, 65); break;
    case 'wool_blue': fillNoise(ctx, ox, oy, [48, 88, 188], 16, 66); break;
    case 'farmland_top':
      fillNoise(ctx, ox, oy, [96, 64, 38], 14, 67);
      ctx.fillStyle = rgb(62, 40, 22);
      for (let y = 2; y < 16; y += 4) ctx.fillRect(ox, oy + y, 16, 1);
      break;
    case 'ladder':
      ctx.fillStyle = rgb(146, 108, 62);
      ctx.fillRect(ox + 2, oy, 2, 16);
      ctx.fillRect(ox + 12, oy, 2, 16);
      for (const ry of [2, 6, 10, 14]) {
        ctx.fillRect(ox + 2, oy + ry, 12, 2);
      }
      break;
    case 'torch':
      ctx.fillStyle = rgb(124, 88, 48);
      ctx.fillRect(ox + 7, oy + 6, 2, 10);
      ctx.fillStyle = rgb(255, 168, 36);
      ctx.fillRect(ox + 6, oy + 4, 4, 3);
      ctx.fillStyle = rgb(255, 240, 130);
      ctx.fillRect(ox + 7, oy + 3, 2, 3);
      break;
    default:
      // Distinct magenta debug checker so missing tiles stand out immediately
      ctx.fillStyle = '#ff00ff';
      ctx.fillRect(ox, oy, 8, 8);
      ctx.fillRect(ox + 8, oy + 8, 8, 8);
      ctx.fillStyle = '#111111';
      ctx.fillRect(ox + 8, oy, 8, 8);
      ctx.fillRect(ox, oy + 8, 8, 8);
      break;
  }
}

export function collectAllTileNames() {
  const names = new Set();
  for (const def of Object.values(BLOCK_DEFS)) {
    if (!def.textures) continue;
    for (const v of Object.values(def.textures)) {
      if (v) names.add(v);
    }
  }
  return Array.from(names);
}

export function createTextureAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_PX;
  canvas.height = ATLAS_PX;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const tileNames = collectAllTileNames();
  const tileMap = new Map();

  tileNames.forEach((name, idx) => {
    const col = idx % ATLAS_GRID;
    const row = Math.floor(idx / ATLAS_GRID);
    drawTile(ctx, col * TILE_SIZE, row * TILE_SIZE, name);
    tileMap.set(name, { col, row });
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const inset = 0.0008;
  function tileUV(name) {
    const pos = tileMap.get(name);
    if (!pos) return { u0: 0, v0: 0, u1: 1 / ATLAS_GRID, v1: 1 / ATLAS_GRID };
    const u0 = pos.col / ATLAS_GRID + inset;
    const u1 = (pos.col + 1) / ATLAS_GRID - inset;
    const v1 = 1 - pos.row / ATLAS_GRID - inset;
    const v0 = 1 - (pos.row + 1) / ATLAS_GRID + inset;
    return { u0, v0, u1, v1 };
  }

  // Generate 10 progressive block-breaking crack overlays
  const crackTextures = [];
  for (let stage = 0; stage < 10; stage++) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const cctx = c.getContext('2d');
    const rng = seededRand(900 + stage * 13);
    cctx.fillStyle = 'rgba(0,0,0,0.72)';
    const lines = 2 + stage * 3;
    for (let i = 0; i < lines; i++) {
      let px = 7 + Math.floor((rng() - 0.5) * 4);
      let py = 7 + Math.floor((rng() - 0.5) * 4);
      const len = 2 + Math.floor(rng() * (stage + 2));
      for (let step = 0; step < len; step++) {
        cctx.fillRect(Math.max(0, Math.min(15, px)), Math.max(0, Math.min(15, py)), 1, 1);
        px += Math.floor(rng() * 3) - 1;
        py += Math.floor(rng() * 3) - 1;
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    crackTextures.push(tex);
  }

  // Cached 32x32 pixel-art icons for Hotbar / Inventory / Crafting / Creative
  const iconCache = new Map();

  function drawMiniTile(targetCtx, tileName, dx, dy, w, h, tint = null) {
    const pos = tileMap.get(tileName);
    if (!pos) return;
    targetCtx.imageSmoothingEnabled = false;
    targetCtx.drawImage(canvas, pos.col * TILE_SIZE, pos.row * TILE_SIZE, TILE_SIZE, TILE_SIZE, dx, dy, w, h);
    if (tint) {
      targetCtx.globalCompositeOperation = 'multiply';
      targetCtx.fillStyle = tint;
      targetCtx.fillRect(dx, dy, w, h);
      targetCtx.globalCompositeOperation = 'source-over';
    }
  }

  function drawIsoBlockIcon(ictx, def) {
    const t = def.textures || {};
    const topName = t.top || t.all;
    const leftName = t.front || t.side || t.all;
    const rightName = t.side || t.all;
    const tmp = document.createElement('canvas');
    tmp.width = 16; tmp.height = 16;
    const tctx = tmp.getContext('2d');
    tctx.imageSmoothingEnabled = false;

    const topTint = def.biomeTint === 'grass' ? '#8cc956' : def.biomeTint === 'foliage' ? '#6db83a' : def.biomeTint === 'water' ? '#3d82ea' : null;

    // Top diamond
    ictx.save();
    ictx.beginPath();
    ictx.moveTo(16, 3); ictx.lineTo(29, 10); ictx.lineTo(16, 17); ictx.lineTo(3, 10);
    ictx.closePath();
    ictx.clip();
    drawMiniTile(tctx, topName, 0, 0, 16, 16, topTint);
    ictx.transform(0.82, 0.44, -0.82, 0.44, 16, 3);
    ictx.drawImage(tmp, 0, 0, 16, 16);
    ictx.restore();

    // Left face
    tctx.clearRect(0, 0, 16, 16);
    drawMiniTile(tctx, leftName, 0, 0, 16, 16, def.biomeTint === 'foliage' ? '#62a434' : null);
    ictx.save();
    ictx.beginPath();
    ictx.moveTo(3, 10); ictx.lineTo(16, 17); ictx.lineTo(16, 30); ictx.lineTo(3, 23);
    ictx.closePath();
    ictx.clip();
    ictx.transform(0.82, 0.44, 0, 0.82, 3, 10);
    ictx.drawImage(tmp, 0, 0, 16, 16);
    ictx.fillStyle = 'rgba(0,0,0,0.16)';
    ictx.fillRect(0, 0, 16, 16);
    ictx.restore();

    // Right face
    tctx.clearRect(0, 0, 16, 16);
    drawMiniTile(tctx, rightName, 0, 0, 16, 16, def.biomeTint === 'foliage' ? '#508c28' : null);
    ictx.save();
    ictx.beginPath();
    ictx.moveTo(16, 17); ictx.lineTo(29, 10); ictx.lineTo(29, 23); ictx.lineTo(16, 30);
    ictx.closePath();
    ictx.clip();
    ictx.transform(0.82, -0.44, 0, 0.82, 16, 17);
    ictx.drawImage(tmp, 0, 0, 16, 16);
    ictx.fillStyle = 'rgba(0,0,0,0.3)';
    ictx.fillRect(0, 0, 16, 16);
    ictx.restore();
  }

  function drawItemSprite(ictx, id) {
    const px = (x, y, w, h, color) => {
      ictx.fillStyle = color;
      ictx.fillRect(x * 2, y * 2, w * 2, h * 2);
    };

    const matColors = {
      wood: '#a87d48',
      stone: '#8b8d92',
      iron: '#dfe3e8',
      diamond: '#4de4dd',
    };

    const drawTool = (type, mat) => {
      const head = matColors[mat];
      // Diagonal stick handle
      for (let i = 3; i <= 10; i++) {
        px(i, 15 - i, 1, 1, i % 2 === 0 ? '#6e4c28' : '#8a6234');
      }
      if (type === 'pickaxe') {
        px(6, 2, 7, 2, head);
        px(11, 3, 2, 7, head);
        px(5, 3, 2, 1, head);
      } else if (type === 'axe') {
        px(7, 2, 5, 4, head);
        px(8, 6, 4, 2, head);
        px(11, 3, 2, 3, head);
      } else if (type === 'shovel') {
        px(10, 2, 4, 4, head);
        px(11, 1, 2, 1, head);
      } else if (type === 'sword') {
        for (let i = 6; i <= 13; i++) {
          px(i, 15 - i, 2, 2, head);
        }
        px(5, 9, 4, 1, '#5d4120');
        px(6, 10, 1, 3, '#5d4120');
      }
    };

    const name = ITEM_DEFS[id]?.name || '';
    if (name.includes('Pickaxe')) {
      const mat = name.startsWith('Wood') ? 'wood' : name.startsWith('Stone') ? 'stone' : name.startsWith('Iron') ? 'iron' : 'diamond';
      return drawTool('pickaxe', mat);
    }
    if (name.includes('Axe')) {
      const mat = name.startsWith('Wood') ? 'wood' : name.startsWith('Stone') ? 'stone' : name.startsWith('Iron') ? 'iron' : 'diamond';
      return drawTool('axe', mat);
    }
    if (name.includes('Shovel')) {
      const mat = name.startsWith('Wood') ? 'wood' : name.startsWith('Stone') ? 'stone' : name.startsWith('Iron') ? 'iron' : 'diamond';
      return drawTool('shovel', mat);
    }
    if (name.includes('Sword')) {
      const mat = name.startsWith('Wood') ? 'wood' : name.startsWith('Stone') ? 'stone' : name.startsWith('Iron') ? 'iron' : 'diamond';
      return drawTool('sword', mat);
    }

    if (name.includes('Helmet') || name.includes('Chestplate') || name.includes('Leggings') || name.includes('Boots')) {
      const col = name.startsWith('Iron') ? '#d8dce2' : '#4ce6df';
      const dark = name.startsWith('Iron') ? '#8c929a' : '#249894';
      if (name.includes('Helmet')) {
        px(3, 4, 10, 5, col); px(4, 3, 8, 2, col); px(3, 8, 3, 3, col); px(10, 8, 3, 3, col); px(5, 7, 6, 2, dark);
      } else if (name.includes('Chestplate')) {
        px(2, 3, 4, 4, col); px(10, 3, 4, 4, col); px(4, 5, 8, 8, col); px(6, 5, 4, 2, dark);
      } else if (name.includes('Leggings')) {
        px(4, 3, 8, 4, col); px(4, 7, 3, 6, col); px(9, 7, 3, 6, col); px(4, 3, 8, 1, dark);
      } else {
        px(3, 7, 4, 6, col); px(9, 7, 4, 6, col); px(2, 11, 5, 2, dark); px(9, 11, 5, 2, dark);
      }
      return;
    }

    switch (id) {
      case ITEM.STICK:
        for (let i = 3; i <= 12; i++) px(i, 15 - i, 1, 1, i % 2 === 0 ? '#745028' : '#9c6e38');
        break;
      case ITEM.COAL:
      case ITEM.CHARCOAL:
        px(4, 4, 8, 8, '#26262a'); px(5, 3, 6, 10, '#36363d'); px(6, 5, 2, 2, '#5a5a64');
        break;
      case ITEM.IRON_INGOT:
        px(3, 6, 10, 5, '#d8dce0'); px(4, 5, 8, 2, '#ffffff'); px(3, 10, 10, 1, '#8c9096');
        break;
      case ITEM.GOLD_INGOT:
        px(3, 6, 10, 5, '#f2c232'); px(4, 5, 8, 2, '#fff08a'); px(3, 10, 10, 1, '#b88214');
        break;
      case ITEM.DIAMOND:
        px(5, 3, 6, 10, '#4beae4'); px(3, 5, 10, 6, '#38c8c4'); px(6, 4, 3, 3, '#c8ffff');
        break;
      case ITEM.EMERALD:
        px(5, 3, 6, 10, '#32d85a'); px(4, 5, 8, 6, '#1fa644'); px(6, 4, 2, 3, '#b8ffca');
        break;
      case ITEM.REDSTONE:
      case ITEM.GLOWSTONE_DUST:
        px(5, 6, 6, 6, id === ITEM.REDSTONE ? '#d82222' : '#f4cf4a');
        px(4, 8, 8, 3, id === ITEM.REDSTONE ? '#ff4444' : '#fff08e');
        break;
      case ITEM.APPLE:
        px(7, 2, 2, 2, '#624420'); px(4, 4, 8, 8, '#d82626'); px(5, 5, 2, 2, '#ff8888');
        break;
      case ITEM.BREAD:
        px(2, 6, 12, 5, '#c68a32'); px(4, 5, 8, 2, '#e2a64c'); px(5, 6, 1, 2, '#7c5018'); px(9, 6, 1, 2, '#7c5018');
        break;
      case ITEM.RAW_PORK:
      case ITEM.COOKED_PORK:
      case ITEM.RAW_BEEF:
      case ITEM.COOKED_BEEF:
      case ITEM.RAW_CHICKEN:
      case ITEM.COOKED_CHICKEN:
      case ITEM.ROTTEN_FLESH: {
        const col = id === ITEM.RAW_PORK ? '#f29ea0' : id === ITEM.COOKED_PORK ? '#b66e46' : id === ITEM.RAW_BEEF ? '#c23e3e' : id === ITEM.COOKED_BEEF ? '#6c3e26' : id === ITEM.ROTTEN_FLESH ? '#6c7c32' : '#f2c89c';
        px(3, 5, 10, 6, col); px(5, 4, 6, 8, col); px(6, 6, 2, 2, '#ffffff88');
        break;
      }
      case ITEM.BUCKET:
      case ITEM.WATER_BUCKET:
      case ITEM.LAVA_BUCKET:
        px(3, 4, 10, 9, '#b2b8c0'); px(4, 5, 8, 7, '#7e848c');
        if (id === ITEM.WATER_BUCKET) px(4, 5, 8, 4, '#2c7cf0');
        if (id === ITEM.LAVA_BUCKET) px(4, 5, 8, 4, '#f86814');
        break;
      case ITEM.WHEAT:
        for (let i = 3; i < 13; i += 3) { px(i, 4, 2, 8, '#e6b834'); px(i + 1, 3, 1, 2, '#fce268'); }
        break;
      case ITEM.GUNPOWDER:
        px(4, 7, 8, 5, '#525256'); px(6, 5, 4, 2, '#78787e');
        break;
      case ITEM.BONE:
        px(4, 7, 8, 2, '#e6e4d8'); px(3, 6, 2, 4, '#f4f2e8'); px(11, 6, 2, 4, '#f4f2e8');
        break;
      case ITEM.STRING:
        px(5, 4, 6, 2, '#e4e4e4'); px(4, 6, 2, 5, '#d2d2d2'); px(6, 9, 5, 2, '#ececec');
        break;
      case ITEM.FEATHER:
        px(4, 11, 2, 2, '#d8d8d2'); px(6, 7, 4, 4, '#f4f4f0'); px(8, 3, 4, 5, '#e8e8e2');
        break;
      case ITEM.FLINT:
        px(5, 4, 6, 8, '#38383c'); px(4, 7, 8, 4, '#505056');
        break;
      case ITEM.FLINT_AND_STEEL:
        px(4, 5, 4, 6, '#505056'); px(9, 4, 4, 7, '#cfd4da'); px(10, 5, 2, 5, '#f0f4f8');
        break;
      case ITEM.BRICK:
        px(2, 5, 12, 6, '#a44a38'); px(3, 6, 10, 2, '#be5c48');
        break;
      case ITEM.CLAY_BALL:
        px(4, 4, 8, 8, '#9aa2b2'); px(5, 5, 3, 3, '#c2c9d8');
        break;
      case ITEM.BOOK:
        px(4, 3, 8, 10, '#6e3c24'); px(5, 4, 6, 8, '#eae4d2'); px(4, 3, 2, 10, '#502818');
        break;
      case ITEM.PAPER:
        px(4, 3, 8, 10, '#f0eee8'); px(5, 5, 6, 1, '#c8c4bc'); px(5, 8, 6, 1, '#c8c4bc');
        break;
      case ITEM.DYE_RED:
        px(5, 5, 6, 7, '#dc2c2c');
        break;
      case ITEM.DYE_BLUE:
        px(5, 5, 6, 7, '#2c68dc');
        break;
      default:
        px(4, 4, 8, 8, '#ff00ff');
        break;
    }
  }

  function getItemIcon(id) {
    if (!id) return '';
    if (iconCache.has(id)) return iconCache.get(id);

    const ic = document.createElement('canvas');
    ic.width = 32;
    ic.height = 32;
    const ictx = ic.getContext('2d');
    ictx.imageSmoothingEnabled = false;

    if (isBlock(id)) {
      const def = BLOCK_DEFS[id];
      if (def.cross || def.model === 'torch' || def.model === 'ladder') {
        drawMiniTile(ictx, def.textures.all, 2, 2, 28, 28, def.biomeTint === 'grass' ? '#82c44a' : null);
      } else {
        drawIsoBlockIcon(ictx, def);
      }
    } else {
      drawItemSprite(ictx, id);
    }

    const url = ic.toDataURL();
    iconCache.set(id, url);
    return url;
  }

  const cubeMatCache = new Map();
  function _makeFaceMat(tileName, tint = null, shade = 1.0, transparent = false) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const fctx = c.getContext('2d');
    fctx.imageSmoothingEnabled = false;
    drawMiniTile(fctx, tileName, 0, 0, 16, 16, tint);
    if (shade < 0.999) {
      fctx.globalCompositeOperation = 'source-atop';
      fctx.fillStyle = `rgba(0,0,0,${(1 - shade).toFixed(2)})`;
      fctx.fillRect(0, 0, 16, 16);
      fctx.globalCompositeOperation = 'source-over';
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: tex, transparent, side: transparent ? THREE.DoubleSide : THREE.FrontSide });
  }

  function getBlockCubeMaterials(id) {
    if (!isBlock(id)) return null;
    if (cubeMatCache.has(id)) return cubeMatCache.get(id);
    const def = BLOCK_DEFS[id];
    const t = def.textures || {};
    const topName = t.top || t.all;
    const botName = t.bottom || t.all;
    const frontName = t.front || t.side || t.all;
    const sideName = t.side || t.all;
    const topTint = def.biomeTint === 'grass' ? '#8cc956' : def.biomeTint === 'foliage' ? '#6db83a' : def.biomeTint === 'water' ? '#3d82ea' : null;
    const sideTint = def.biomeTint === 'foliage' ? '#62a434' : def.biomeTint === 'water' ? '#3d82ea' : null;
    const trans = Boolean(def.transparent);
    // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z
    const mats = [
      _makeFaceMat(sideName, sideTint, 0.86, trans),
      _makeFaceMat(sideName, sideTint, 0.82, trans),
      _makeFaceMat(topName, topTint, 1.0, trans),
      _makeFaceMat(botName, sideTint, 0.68, trans),
      _makeFaceMat(frontName, sideTint, 0.94, trans),
      _makeFaceMat(sideName, sideTint, 0.80, trans),
    ];
    cubeMatCache.set(id, mats);
    return mats;
  }

  return { canvas, texture, tileMap, tileUV, crackTextures, getItemIcon, getBlockCubeMaterials };
}
