import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Lightweight stub so pure buildChunkMeshData inside js/mesher.js can be imported directly in Node
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') {
      return {
        shortCircuit: true,
        url: 'data:text/javascript,' + encodeURIComponent(`
          export class Color { constructor(){} }
          export class ShaderMaterial { constructor(){} }
          export class BufferGeometry { setAttribute(){} setIndex(){} computeBoundingSphere(){} }
          export class Float32BufferAttribute { constructor(){} }
          export class Mesh { constructor(){} }
          export const FrontSide = 0;
          export const DoubleSide = 2;
        `),
      };
    }
    return nextResolve(specifier, context);
  },
});

const { BLOCK, ITEM, CHUNK_SIZE, CHUNK_HEIGHT, BIOME } = await import('../js/constants.js');
const { getDef, getBreakTime, canHarvest, getBlockDrop, isSolid, getAllPlaceableAndItems } = await import('../js/blocks.js');
const { World, chunkCoord, localCoord } = await import('../js/world.js');
const { buildChunkMeshData } = await import('../js/mesher.js');
const { Inventory } = await import('../js/inventory.js');
const { matchRecipe, getCraftableRecipes, craftFromInventory, RECIPES } = await import('../js/crafting.js');
const { stepPlayerPhysics, raycastVoxel, aabbIntersectsBlock } = await import('../js/physics.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

console.log('=== Minecraft Neon Core Unit Tests ===');

test('Constants & negative modulo chunk math', () => {
  assert.equal(chunkCoord(0), 0);
  assert.equal(chunkCoord(15), 0);
  assert.equal(chunkCoord(16), 1);
  assert.equal(chunkCoord(-1), -1);
  assert.equal(chunkCoord(-16), -1);
  assert.equal(chunkCoord(-17), -2);
  assert.equal(localCoord(-1), 15);
  assert.equal(localCoord(-16), 0);
  assert.equal(localCoord(-17), 15);
});

test('Block definitions, harvest tiers, and tool speed scaling', () => {
  assert.equal(getDef(BLOCK.BEDROCK).hardness, Infinity);
  assert.equal(getBreakTime(BLOCK.BEDROCK, ITEM.DIAMOND_PICKAXE, false), Infinity);
  assert.equal(canHarvest(BLOCK.DIAMOND_ORE, ITEM.WOOD_PICKAXE), false);
  assert.equal(canHarvest(BLOCK.DIAMOND_ORE, ITEM.IRON_PICKAXE), true);
  assert.equal(canHarvest(BLOCK.IRON_ORE, ITEM.STONE_PICKAXE), true);
  assert.equal(canHarvest(BLOCK.OBSIDIAN, ITEM.IRON_PICKAXE), false);
  assert.equal(canHarvest(BLOCK.OBSIDIAN, ITEM.DIAMOND_PICKAXE), true);

  const handTime = getBreakTime(BLOCK.STONE, 0, false);
  const woodTime = getBreakTime(BLOCK.STONE, ITEM.WOOD_PICKAXE, false);
  const diaTime = getBreakTime(BLOCK.STONE, ITEM.DIAMOND_PICKAXE, false);
  assert.ok(diaTime < woodTime && woodTime < handTime, `Expected ${diaTime} < ${woodTime} < ${handTime}`);
  assert.deepEqual(getBlockDrop(BLOCK.DIAMOND_ORE, ITEM.IRON_PICKAXE), { id: ITEM.DIAMOND, count: 1 });
  assert.ok(getAllPlaceableAndItems().length >= 80);
});

test('World deterministic seeded generation & bedrock floor', () => {
  const w1 = new World({ seed: 4242, worldType: 'default' });
  const w2 = new World({ seed: 4242, worldType: 'default' });
  const c1 = w1.ensureChunk(0, 0);
  const c2 = w2.ensureChunk(0, 0);
  assert.equal(c1.blocks.length, CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
  assert.deepEqual(c1.blocks, c2.blocks, 'Same seed must produce identical blocks');
  for (let lz = 0; lz < CHUNK_SIZE; lz++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      assert.equal(c1.getBlock(lx, 0, lz), BLOCK.BEDROCK);
    }
  }
  const biomes = new Set();
  for (let x = -400; x <= 400; x += 64) {
    for (let z = -400; z <= 400; z += 64) {
      biomes.add(w1.noise.getBiome(x, z));
    }
  }
  assert.ok(biomes.size >= 3, `Expected >=3 biomes, got ${Array.from(biomes).join(', ')}`);
});

test('World border neighbor dirty marking, lighting, and delta round-trip', () => {
  const w = new World({ seed: 99, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  const neighbor = w.ensureChunk(-1, 0);
  neighbor.dirty = false;
  w.setBlock(0, 6, 4, BLOCK.TORCH, true);
  assert.equal(neighbor.dirty, true, 'Setting block on lx=0 must dirty chunk (-1, 0)');
  assert.equal(w.getBlockLight(0, 6, 4), 14, 'Torch must emit blocklight 14');
  assert.equal(w.getBlockLight(1, 6, 4), 13, 'Adjacent block must receive blocklight 13');

  const exported = w.exportDeltas();
  const w2 = new World({ seed: 99, worldType: 'superflat' });
  w2.importDeltas(exported);
  w2.ensureChunk(0, 0);
  assert.equal(w2.getBlock(0, 6, 4), BLOCK.TORCH, 'Delta round-trip must preserve torch');
});

test('World furnace smelting ticks & lit state light update', () => {
  const w = new World({ seed: 10, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  w.setBlock(4, 5, 4, BLOCK.FURNACE, true);
  const f = w.getOrCreateFurnace(4, 5, 4);
  f.input = { id: BLOCK.IRON_ORE, count: 1 };
  f.fuel = { id: ITEM.COAL, count: 1 };
  for (let i = 0; i < 60; i++) w.tick(0.1);
  assert.equal(f.output?.id, ITEM.IRON_INGOT);
  assert.equal(f.output?.count, 1);
  assert.equal(w.getBlock(4, 5, 4), BLOCK.FURNACE_LIT);
  assert.equal(w.getBlockLight(4, 5, 4), 13);
});

test('World TNT explosion crater & chain reaction', () => {
  const w = new World({ seed: 7, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  w.setBlock(6, 5, 6, BLOCK.TNT, true);
  w.setBlock(8, 5, 6, BLOCK.TNT, true);
  const { chain } = w.explode(6, 5, 6, 3.0);
  assert.equal(w.getBlock(6, 5, 6), BLOCK.AIR);
  assert.equal(w.getBlock(8, 5, 6), BLOCK.AIR);
  assert.equal(w.getBlock(6, 0, 6), BLOCK.BEDROCK, 'Bedrock must survive explosion');
  assert.ok(chain.length >= 1, 'Adjacent TNT should chain react');
});

test('Mesher face culling across chunk borders & water-to-water culling', () => {
  const w = new World({ seed: 12, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  w.ensureChunk(1, 0);
  const mockUV = () => ({ u0: 0, v0: 0, u1: 0.0625, v1: 0.0625 });
  const m1 = buildChunkMeshData(w, 0, 0, mockUV);
  const topQuadsWithoutWall = m1.opaque.idx.length / 6;

  // Put two adjacent water blocks; internal shared face must be culled
  w.setBlock(4, 5, 4, BLOCK.WATER, true);
  w.setBlock(5, 5, 4, BLOCK.WATER, true);
  const m2 = buildChunkMeshData(w, 0, 0, mockUV);
  const waterQuads = m2.trans.idx.length / 6;
  // 2 water blocks share 1 face -> 12 - 2 = 10 faces max (even less due to dirt underneath)
  assert.equal(waterQuads, 8, `Expected 8 visible water faces (2 bottom occluded + 2 shared internal culled), got ${waterQuads}`);
  assert.ok(topQuadsWithoutWall > 0);
});

test('Crafting recipes: offset shaped, mirrored, shapeless, and recipe book', () => {
  assert.ok(RECIPES.length >= 45, `Expected >=45 recipes, got ${RECIPES.length}`);

  // Shapeless oak log -> 4 oak planks
  const g2Log = [{ id: BLOCK.OAK_LOG, count: 1 }, null, null, null];
  assert.deepEqual(matchRecipe(g2Log, 2)?.output, { id: BLOCK.OAK_PLANKS, count: 4 });

  // Offset sticks in right column of 2x2
  const g2Sticks = [null, { id: BLOCK.OAK_PLANKS, count: 1 }, null, { id: BLOCK.BIRCH_PLANKS, count: 1 }];
  assert.deepEqual(matchRecipe(g2Sticks, 2)?.output, { id: ITEM.STICK, count: 4 });

  // 3x3 diamond pickaxe
  const g3Pick = [
    { id: ITEM.DIAMOND, count: 1 }, { id: ITEM.DIAMOND, count: 1 }, { id: ITEM.DIAMOND, count: 1 },
    null, { id: ITEM.STICK, count: 1 }, null,
    null, { id: ITEM.STICK, count: 1 }, null,
  ];
  const pickMatch = matchRecipe(g3Pick, 3);
  assert.equal(pickMatch?.output.id, ITEM.DIAMOND_PICKAXE);
  assert.equal(pickMatch?.output.durability, 1561);

  // Recipe book + craftFromInventory
  const inv = new Inventory();
  inv.addItem(BLOCK.OAK_LOG, 2);
  const list = getCraftableRecipes(inv, 2);
  assert.ok(list.some((r) => r.id === 'oak_planks'));
  assert.equal(craftFromInventory(list.find((r) => r.id === 'oak_planks'), inv, 2), true);
  assert.equal(inv.countItem(BLOCK.OAK_PLANKS), 4);
  assert.equal(inv.countItem(BLOCK.OAK_LOG), 1);
});

test('Inventory stack merging, overflow, durability, armor defense, serialize', () => {
  const inv = new Inventory();
  assert.equal(inv.addItem(BLOCK.STONE, 60), 0);
  assert.equal(inv.addItem(BLOCK.STONE, 10), 0);
  assert.equal(inv.slots[0].count, 64);
  assert.equal(inv.slots[1].count, 6);

  inv.addItem(ITEM.WOOD_PICKAXE, 1);
  inv.setSelectedSlot(2);
  const dur0 = inv.getSelected().durability;
  assert.equal(dur0, 59);
  assert.equal(inv.damageSelectedTool(10), false);
  assert.equal(inv.getSelected().durability, 49);

  inv.armor.chestplate = { id: ITEM.DIAMOND_CHESTPLATE, count: 1, durability: 528 };
  inv.armor.boots = { id: ITEM.IRON_BOOTS, count: 1, durability: 195 };
  assert.equal(inv.getArmorDefense(), 10);

  const ser = inv.serialize();
  const inv2 = new Inventory();
  inv2.deserialize(ser);
  assert.equal(inv2.countItem(BLOCK.STONE), 70);
  assert.equal(inv2.getArmorDefense(), 10);
});

test('Physics gravity, wall collision, fall damage, sneak edge stop, and raycast', () => {
  const w = new World({ seed: 1, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  const p = {
    pos: { x: 4.5, y: 12, z: 4.5 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0, pitch: 0,
    onGround: false, flying: false, sneaking: false, sprinting: false,
    mode: 'survival', health: 20, hunger: 20, air: 10, fallStartY: null,
  };
  let totalFallDmg = 0;
  for (let i = 0; i < 60; i++) {
    const ev = stepPlayerPhysics(p, { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false }, w, 1 / 60);
    totalFallDmg += ev.fallDamage;
  }
  assert.equal(p.onGround, true, 'Player should land on superflat ground');
  assert.equal(Math.round(p.pos.y), 5, 'Ground surface y=4 -> player feet y=5');
  assert.ok(totalFallDmg >= 3, `Expected fall damage >=3 from 7-block drop, got ${totalFallDmg}`);

  // Wall collision stop
  w.setBlock(4, 5, 2, BLOCK.STONE, true);
  w.setBlock(4, 6, 2, BLOCK.STONE, true);
  for (let i = 0; i < 50; i++) {
    stepPlayerPhysics(p, { forward: 1, strafe: 0, jump: false, sneak: false, sprint: false }, w, 1 / 60);
  }
  assert.ok(p.pos.z >= 3.25, `Player should stop against wall at z=2..3, got ${p.pos.z}`);

  // Raycast hit
  const hit = raycastVoxel(w, { x: 4.5, y: 6.2, z: 4.5 }, { x: 0, y: 0, z: -1 }, 5.2);
  assert.equal(hit.hit, true);
  assert.equal(hit.blockId, BLOCK.STONE);
  assert.equal(hit.x, 4);
  assert.equal(hit.z, 2);
  assert.equal(hit.nz, 1);

  assert.equal(aabbIntersectsBlock({ x: 4.5, y: 5, z: 4.5 }, 4, 5, 4), true);
  assert.equal(aabbIntersectsBlock({ x: 4.5, y: 5, z: 4.5 }, 8, 5, 8), false);
});

const { BuilderTools } = await import('../js/builder.js');

test('v3.0 RGB colored lighting propagation (amber vs cyan vs violet)', () => {
  const w = new World({ seed: 300, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  w.setBlock(2, 6, 2, BLOCK.SEA_LANTERN, true);
  w.setBlock(12, 6, 12, BLOCK.AMETHYST_BLOCK, true);
  const cyan = w.getLightRGB(2, 6, 2);
  const cyanN = w.getLightRGB(3, 6, 2);
  const violet = w.getLightRGB(12, 6, 12);
  assert.ok(cyan[2] === 15 && cyan[1] === 15 && cyan[0] < 10, `Expected cyan Sea Lantern RGB, got ${cyan}`);
  assert.ok(cyanN[2] === 14 && cyanN[1] === 14, `Expected propagated cyan RGB, got ${cyanN}`);
  assert.ok(violet[2] === 15 && violet[0] >= 10 && violet[1] < 8, `Expected violet Amethyst RGB, got ${violet}`);
});

test('v3.0 Block physics: slab collision, hay cushion, slime bounce, cobweb MLG', () => {
  const w = new World({ seed: 301, worldType: 'superflat' });
  w.ensureChunk(0, 0);

  // Hay Bale reduces fall damage by 80%
  w.setBlock(4, 4, 4, BLOCK.HAY_BALE, true);
  const pHay = {
    pos: { x: 4.5, y: 14, z: 4.5 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0,
    onGround: false, flying: false, mode: 'survival', health: 20, hunger: 20, air: 10, fallStartY: null,
  };
  let hayDmg = 0;
  for (let i = 0; i < 80; i++) hayDmg += stepPlayerPhysics(pHay, { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false }, w, 1 / 60).fallDamage;
  assert.ok(hayDmg <= 2, `Expected hay bale fall damage <=2 from 9-block drop, got ${hayDmg}`);

  // Slime Block bounces player upward with 0 fall damage
  w.setBlock(6, 4, 4, BLOCK.SLIME_BLOCK, true);
  const pSlime = {
    pos: { x: 6.5, y: 12, z: 4.5 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0,
    onGround: false, flying: false, mode: 'survival', health: 20, hunger: 20, air: 10, fallStartY: null,
  };
  let bounced = false;
  let slimeDmg = 0;
  for (let i = 0; i < 70; i++) {
    const ev = stepPlayerPhysics(pSlime, { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false }, w, 1 / 60);
    if (ev.bounced) bounced = true;
    slimeDmg += ev.fallDamage;
  }
  assert.equal(bounced, true, 'Slime block must bounce player');
  assert.equal(slimeDmg, 0, 'Slime block must prevent fall damage');

  // Cobweb cancels fall damage
  w.setBlock(8, 5, 4, BLOCK.COBWEB, true);
  const pWeb = {
    pos: { x: 8.5, y: 12, z: 4.5 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0,
    onGround: false, flying: false, mode: 'survival', health: 20, hunger: 20, air: 10, fallStartY: null,
  };
  let webDmg = 0;
  for (let i = 0; i < 120; i++) webDmg += stepPlayerPhysics(pWeb, { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false }, w, 1 / 60).fallDamage;
  assert.equal(webDmg, 0, 'Cobweb must cancel fall damage');
});

test('v3.0 World presets (skyblock, amplified, islands) & Builder undo', () => {
  const sky = new World({ seed: 77, worldType: 'skyblock' });
  sky.ensureChunk(0, 0);
  sky.ensureChunk(2, 2);
  assert.equal(sky.getBlock(3, 46, 3), BLOCK.BEDROCK);
  assert.equal(sky.getBlock(3, 48, 3), BLOCK.GRASS);
  assert.equal(sky.getBlock(2, 49, 2), BLOCK.CHEST);
  assert.equal(sky.getBlock(35, 48, 35), BLOCK.AIR, 'Outside skyblock island must be void');

  const amp = new World({ seed: 42, worldType: 'amplified' });
  const def = new World({ seed: 42, worldType: 'default' });
  let maxAmp = 0, maxDef = 0;
  for (let x = -120; x <= 120; x += 24) {
    maxAmp = Math.max(maxAmp, amp.noise.getHeight(x, 0));
    maxDef = Math.max(maxDef, def.noise.getHeight(x, 0));
  }
  assert.ok(maxAmp >= maxDef, `Expected amplified max ${maxAmp} >= default ${maxDef}`);

  const w = new World({ seed: 5, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  const b = new BuilderTools();
  const res = b.fillBox(w, 2, 5, 2, 4, 6, 4, BLOCK.AMETHYST_BLOCK);
  assert.equal(res.ok, true);
  assert.equal(res.count, 18);
  assert.equal(w.getBlock(3, 5, 3), BLOCK.AMETHYST_BLOCK);
  const u = b.undo(w);
  assert.equal(u.ok, true);
  assert.equal(u.count, 18);
  assert.equal(w.getBlock(3, 5, 3), BLOCK.AIR);
});

test('v3.0 New crafting recipes (mace, spyglass, sea lantern, campfire, oak door)', () => {
  assert.ok(RECIPES.some((r) => r.id === 'mace'));
  assert.ok(RECIPES.some((r) => r.id === 'spyglass'));
  assert.ok(RECIPES.some((r) => r.id === 'sea_lantern'));
  assert.ok(RECIPES.some((r) => r.id === 'campfire'));
  assert.ok(RECIPES.some((r) => r.id === 'oak_door'));
  assert.ok(RECIPES.some((r) => r.id === 'golden_apple'));
  assert.ok(RECIPES.length >= 60, `Expected >=60 recipes, got ${RECIPES.length}`);
});

console.log(`ALL_TESTS_PASSED: ${passed}/${passed}`);
