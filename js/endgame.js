/**
 * Pure Endgame logic module (ZERO `three` dependency — runs in browser, Node tests & workers).
 * Handles:
 * - Smithing Table Netherite upgrades (preserves enchants, customName & scaled durability)
 * - Wither Boss T-shape summoning pattern detection (X-aligned and Z-aligned)
 * - Beacon pyramid evaluation (tiers 0..4, sky visibility, radius)
 */
import { BLOCK, CHUNK_HEIGHT, ITEM } from './constants.js';
import { BLOCK_DEFS, getDef, isTransparent } from './blocks.js';

export const NETHERITE_UPGRADE_MAP = Object.freeze({
  [ITEM.DIAMOND_PICKAXE]: ITEM.NETHERITE_PICKAXE,
  [ITEM.DIAMOND_AXE]: ITEM.NETHERITE_AXE,
  [ITEM.DIAMOND_SHOVEL]: ITEM.NETHERITE_SHOVEL,
  [ITEM.DIAMOND_HOE]: ITEM.NETHERITE_HOE,
  [ITEM.DIAMOND_SWORD]: ITEM.NETHERITE_SWORD,
  [ITEM.DIAMOND_HELMET]: ITEM.NETHERITE_HELMET,
  [ITEM.DIAMOND_CHESTPLATE]: ITEM.NETHERITE_CHESTPLATE,
  [ITEM.DIAMOND_LEGGINGS]: ITEM.NETHERITE_LEGGINGS,
  [ITEM.DIAMOND_BOOTS]: ITEM.NETHERITE_BOOTS,
});

export function computeSmithingResult(template, base, addition) {
  if (!template || !base || !addition) return null;
  if (template.id !== ITEM.NETHERITE_UPGRADE) return null;
  if (addition.id !== ITEM.NETHERITE_INGOT) return null;
  const targetId = NETHERITE_UPGRADE_MAP[base.id];
  if (!targetId) return null;

  const oldDef = getDef(base.id);
  const newDef = getDef(targetId);
  const out = { id: targetId, count: 1 };
  if (newDef?.maxDurability != null) {
    const oldMax = oldDef?.maxDurability || newDef.maxDurability;
    const curDur = base.durability != null ? base.durability : oldMax;
    out.durability = Math.max(1, Math.min(newDef.maxDurability, Math.round((curDur / oldMax) * newDef.maxDurability)));
  }
  if (base.enchants && Object.keys(base.enchants).length > 0) {
    out.enchants = { ...base.enchants };
  }
  if (base.customName) {
    out.customName = base.customName;
  }
  return { output: out };
}

export function detectWitherSummonPattern(world, wx, wy, wz) {
  if (!world || wy < 2 || wy >= CHUNK_HEIGHT) return { matched: false, clearBlocks: [] };
  if (world.getBlock(wx, wy, wz) !== BLOCK.WITHER_SKULL) return { matched: false, clearBlocks: [] };

  // Test both X-aligned and Z-aligned vertical T-shapes across the 3 top skull positions (-1, 0, +1)
  for (const [dx, dz] of [[1, 0], [0, 1]]) {
    for (let shift = -1; shift <= 1; shift++) {
      const cx = wx - dx * shift;
      const cz = wz - dz * shift;
      const leftX = cx - dx, leftZ = cz - dz;
      const rightX = cx + dx, rightZ = cz + dz;

      if (
        world.getBlock(leftX, wy, leftZ) === BLOCK.WITHER_SKULL &&
        world.getBlock(cx, wy, cz) === BLOCK.WITHER_SKULL &&
        world.getBlock(rightX, wy, rightZ) === BLOCK.WITHER_SKULL &&
        world.getBlock(leftX, wy - 1, leftZ) === BLOCK.SOUL_SAND &&
        world.getBlock(cx, wy - 1, cz) === BLOCK.SOUL_SAND &&
        world.getBlock(rightX, wy - 1, rightZ) === BLOCK.SOUL_SAND &&
        world.getBlock(cx, wy - 2, cz) === BLOCK.SOUL_SAND
      ) {
        return {
          matched: true,
          center: { x: cx + 0.5, y: wy - 0.5, z: cz + 0.5 },
          clearBlocks: [
            { x: leftX, y: wy, z: leftZ },
            { x: cx, y: wy, z: cz },
            { x: rightX, y: wy, z: rightZ },
            { x: leftX, y: wy - 1, z: leftZ },
            { x: cx, y: wy - 1, z: cz },
            { x: rightX, y: wy - 1, z: rightZ },
            { x: cx, y: wy - 2, z: cz },
          ],
        };
      }
    }
  }
  return { matched: false, clearBlocks: [] };
}

export const BEACON_PAYMENT_IDS = Object.freeze([
  ITEM.IRON_INGOT,
  ITEM.GOLD_INGOT,
  ITEM.DIAMOND,
  ITEM.EMERALD,
  ITEM.NETHERITE_INGOT,
]);

export const BEACON_POWERS = Object.freeze([
  { id: 'speed', name: 'Speed', minLevel: 1 },
  { id: 'haste', name: 'Haste', minLevel: 1 },
  { id: 'resistance', name: 'Resistance', minLevel: 2 },
  { id: 'jump_boost', name: 'Jump Boost', minLevel: 2 },
  { id: 'strength', name: 'Strength', minLevel: 3 },
]);

export function evaluateBeaconPyramid(world, bx, by, bz) {
  if (!world) return { level: 0, skyClear: false, radius: 0 };

  let skyClear = true;
  for (let y = by + 1; y < CHUNK_HEIGHT; y++) {
    const id = world.getBlock(bx, y, bz);
    if (id !== BLOCK.AIR && !isTransparent(id)) {
      skyClear = false;
      break;
    }
  }

  let level = 0;
  for (let tier = 1; tier <= 4; tier++) {
    const y = by - tier;
    if (y < 0) break;
    let ok = true;
    for (let dz = -tier; dz <= tier && ok; dz++) {
      for (let dx = -tier; dx <= tier; dx++) {
        const id = world.getBlock(bx + dx, y, bz + dz);
        if (!BLOCK_DEFS[id]?.beaconBase) {
          ok = false;
          break;
        }
      }
    }
    if (!ok) break;
    level = tier;
  }

  const radius = level > 0 && skyClear ? 20 + level * 10 : 0;
  return { level, skyClear, radius };
}
