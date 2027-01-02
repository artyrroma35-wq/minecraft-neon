import assert from 'node:assert/strict';

const { BLOCK, ITEM, CHUNK_SIZE, CHUNK_HEIGHT, BIOME, HARDWARE_TIERS, detectHardwareProfile } = await import('../js/constants.js');
const { getDef, getBreakTime, canHarvest, getBlockDrop, isSolid, getAllPlaceableAndItems } = await import('../js/blocks.js');
const { World, chunkCoord, localCoord } = await import('../js/world.js');
const { buildChunkMeshData, buildChunkMeshDataFromVolume, packAccForGPU, packChunkVolume } = await import('../js/mesher-core.js');
const { Inventory } = await import('../js/inventory.js');
const { matchRecipe, getCraftableRecipes, craftFromInventory, RECIPES } = await import('../js/crafting.js');
const { stepPlayerPhysics, raycastVoxel, aabbIntersectsBlock } = await import('../js/physics.js');
const { CreakingHeartManager, TrialSpawnerManager, stepHorseMount, tryWaxCopper: tryWaxCopperIntegration } = await import('../js/trails-trials.js');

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

test('Beta 0.1 RGB colored lighting propagation (amber vs cyan vs violet)', () => {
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

test('Beta 0.1 Block physics: slab collision, hay cushion, slime bounce, cobweb MLG', () => {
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

test('Beta 0.1 World presets (skyblock, amplified, islands) & Builder undo', () => {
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

test('Beta 0.1 New crafting recipes (mace, spyglass, sea lantern, campfire, oak door)', () => {
  assert.ok(RECIPES.some((r) => r.id === 'mace'));
  assert.ok(RECIPES.some((r) => r.id === 'spyglass'));
  assert.ok(RECIPES.some((r) => r.id === 'sea_lantern'));
  assert.ok(RECIPES.some((r) => r.id === 'campfire'));
  assert.ok(RECIPES.some((r) => r.id === 'oak_door'));
  assert.ok(RECIPES.some((r) => r.id === 'golden_apple'));
  assert.ok(RECIPES.length >= 100, `Expected >=100 recipes, got ${RECIPES.length}`);
});

const { ENCHANTS, countNearbyBookshelves, generateEnchantOffers, applyEnchantOffer, computeAnvilResult, tickBrewingStand } = await import('../js/enchanting.js');
const { validateAndLightNetherPortal, checkAndActivateEndPortal, DimensionManager } = await import('../js/dimensions.js');
const { updateRedstoneNetwork, tickRedstone } = await import('../js/redstone.js');
const { getBlockDrops, getAttackDamage } = await import('../js/blocks.js');

test('Beta 0.2 Cross-chunk lighting propagation & smooth per-vertex mesher', () => {
  const w = new World({ seed: 400, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  w.ensureChunk(1, 0);
  // Place torch near chunk border (15, 6, 4) -> must bleed across to (16, 6, 4) in chunk (1,0)
  w.setBlock(15, 6, 4, BLOCK.TORCH, true);
  assert.equal(w.getBlockLight(15, 6, 4), 14);
  assert.equal(w.getBlockLight(16, 6, 4), 13, 'Torch light must cross chunk border to chunk (1,0)');

  const mockUV = () => ({ u0: 0, v0: 0, u1: 0.0625, v1: 0.0625 });
  const m = buildChunkMeshData(w, 0, 0, mockUV, { smoothAO: true });
  assert.ok(m.opaque.light.length > 0 && m.opaque.lightRgb.length > 0);
});

test('Beta 0.2 Flowing water levels, infinite source, decay & lava reaction', () => {
  const w = new World({ seed: 401, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  // Enclosed 3x1 channel -> 2 water sources promote center to infinite source
  w.setBlockWithMeta(4, 5, 4, BLOCK.WATER, 0, true);
  w.setBlockWithMeta(6, 5, 4, BLOCK.WATER, 0, true);
  for (let i = 0; i < 40; i++) w.tick(0.05);
  assert.equal(w.getBlock(5, 5, 4), BLOCK.WATER);
  assert.equal(w.getMeta(5, 5, 4), 0, 'Center between 2 sources must become infinite water source (meta 0)');

  // Water + Lava source -> Obsidian
  w.setBlockWithMeta(10, 5, 10, BLOCK.LAVA, 0, true);
  w.setBlockWithMeta(10, 5, 11, BLOCK.WATER, 0, true);
  for (let i = 0; i < 30; i++) w.tick(0.05);
  assert.equal(w.getBlock(10, 5, 10), BLOCK.OBSIDIAN, 'Water meeting lava source must form Obsidian');
});

test('Beta 0.2 Farming, enchant-scaled mining/drops/combat & Brewing Stand', () => {
  const w = new World({ seed: 402, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  // Mature wheat yields BOTH Wheat and Wheat Seeds
  const wheatDrops = getBlockDrops(BLOCK.WHEAT_3, 0, () => 0.5);
  assert.ok(wheatDrops.some((d) => d.id === ITEM.WHEAT), 'Mature wheat must drop Wheat');
  assert.ok(wheatDrops.some((d) => d.id === ITEM.WHEAT_SEEDS), 'Mature wheat must drop Seeds');

  // Enchantment bonuses & backwards compat with numeric ID
  const baseBreak = getBreakTime(BLOCK.STONE, ITEM.DIAMOND_PICKAXE, false);
  const effBreak = getBreakTime(BLOCK.STONE, { id: ITEM.DIAMOND_PICKAXE, enchants: { efficiency: 5 } }, false);
  assert.ok(effBreak < baseBreak * 0.4, `Efficiency V must speed mining dramatically: ${effBreak} vs ${baseBreak}`);
  assert.ok(getAttackDamage({ id: ITEM.DIAMOND_SWORD, enchants: { sharpness: 5 } }) > getAttackDamage(ITEM.DIAMOND_SWORD));

  // Bookshelf count + Enchant offers + Anvil merge
  w.setBlock(8, 5, 8, BLOCK.ENCHANTING_TABLE, true);
  w.setBlock(6, 5, 8, BLOCK.BOOKSHELF, true);
  w.setBlock(10, 5, 8, BLOCK.BOOKSHELF, true);
  assert.equal(countNearbyBookshelves(w, 8, 5, 8), 2);
  const offers = generateEnchantOffers(ITEM.DIAMOND_SWORD, 15, 7);
  assert.equal(offers.length, 3);
  const s1 = applyEnchantOffer({ id: ITEM.DIAMOND_SWORD, count: 1, durability: 1000 }, { enchants: { sharpness: 2 } });
  const s2 = { id: ITEM.DIAMOND_SWORD, count: 1, durability: 800, enchants: { sharpness: 2 } };
  const merged = computeAnvilResult(s1, s2, 'Excalibur');
  assert.equal(merged.output.enchants.sharpness, 3, 'Anvil must combine Sharpness II + II -> III');
  assert.equal(merged.output.customName, 'Excalibur');

  // Brewing Stand: Water -> Awkward -> Healing
  const stand = { ingredient: { id: ITEM.NETHER_WART, count: 1 }, fuel: { id: ITEM.BLAZE_POWDER, count: 1 }, bottles: [{ id: ITEM.WATER_BOTTLE, count: 1 }, null, null], brewTime: 0, brewTotal: 4.0, fuelCharges: 0 };
  for (let i = 0; i < 45; i++) tickBrewingStand(stand, 0.1);
  assert.equal(stand.bottles[0].id, ITEM.AWKWARD_POTION);
  stand.ingredient = { id: ITEM.GOLDEN_APPLE, count: 1 };
  for (let i = 0; i < 45; i++) tickBrewingStand(stand, 0.1);
  assert.equal(stand.bottles[0].id, ITEM.POTION_HEALING);
});

test('Beta 0.2 Redstone circuit: Lever -> Wire decay -> Lamp + Sticky Piston', () => {
  const w = new World({ seed: 403, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  w.setBlock(2, 5, 2, BLOCK.LEVER, true);
  w.setBlock(3, 5, 2, BLOCK.REDSTONE_WIRE, true);
  w.setBlock(4, 5, 2, BLOCK.REDSTONE_WIRE, true);
  w.setBlock(5, 5, 2, BLOCK.REDSTONE_LAMP, true);
  w.setBlockWithMeta(3, 5, 3, BLOCK.STICKY_PISTON, 2, true); // facing +Z
  w.setBlock(3, 5, 4, BLOCK.STONE, true);

  // Flip lever ON
  w.setMeta(2, 5, 2, 1, true);
  updateRedstoneNetwork(w, 2, 5, 2);
  assert.equal(w.getPower(3, 5, 2), 15);
  assert.equal(w.getPower(4, 5, 2), 14);
  assert.equal(w.getBlock(5, 5, 2), BLOCK.REDSTONE_LAMP_LIT, 'Powered Redstone Lamp must light up');
  assert.equal(w.getBlock(3, 5, 4), BLOCK.PISTON_HEAD, 'Sticky Piston must extend head');
  assert.equal(w.getBlock(3, 5, 5), BLOCK.STONE, 'Sticky Piston must push Stone forward');

  // Flip lever OFF -> lamp off & sticky piston retracts stone!
  w.setMeta(2, 5, 2, 0, true);
  updateRedstoneNetwork(w, 2, 5, 2);
  tickRedstone(w, 0.2);
  assert.equal(w.getBlock(5, 5, 2), BLOCK.REDSTONE_LAMP, 'Lamp must turn off');
  assert.equal(w.getBlock(3, 5, 4), BLOCK.STONE, 'Sticky Piston must pull Stone back');
});

test('Beta 0.2 Portals, Nether ceiling/lava, End island & DimensionManager round-trip', () => {
  const dm = new DimensionManager({ seed: 404, worldType: 'superflat' });
  const ow = dm.activeWorld;
  ow.ensureChunk(0, 0);

  // Build valid 4x5 Obsidian frame at x=2..5, y=5..9, z=2
  for (let y = 5; y <= 9; y++) {
    for (let x = 2; x <= 5; x++) {
      if (x === 2 || x === 5 || y === 5 || y === 9) ow.setBlock(x, y, 2, BLOCK.OBSIDIAN, true);
    }
  }
  const lit = validateAndLightNetherPortal(ow, 3, 6, 2);
  assert.equal(lit.ok, true, 'Closed 4x5 obsidian frame must ignite Nether Portal');
  assert.equal(ow.getBlock(3, 6, 2), BLOCK.NETHER_PORTAL);

  // End Portal activation
  const ring = [
    [7, 6], [8, 6], [9, 6], [7, 10], [8, 10], [9, 10],
    [6, 7], [6, 8], [6, 9], [10, 7], [10, 8], [10, 9],
  ];
  for (const [rx, rz] of ring) ow.setBlock(rx, 5, rz, BLOCK.END_PORTAL_FRAME_EYE, true);
  assert.equal(checkAndActivateEndPortal(ow, 8, 5, 6), true, '12 Eye frames must activate End Portal');
  assert.equal(ow.getBlock(8, 5, 8), BLOCK.END_PORTAL);

  // Nether & End generation
  const nether = dm.getWorld('nether');
  const nc = nether.ensureChunk(0, 0);
  assert.equal(nc.getBlock(0, 87, 0), BLOCK.BEDROCK, 'Nether must have bedrock ceiling at y=87');
  const netherSurface = nether.getSurfaceY(0, 0);
  assert.ok(netherSurface < 87, `Nether getSurfaceY must stay below bedrock roof (got ${netherSurface})`);
  assert.ok(nc.getSkyLight(0, 50, 0) > 0, 'Open Nether cavern air cell must have ambient skyLight > 0');
  const end = dm.getWorld('end');
  const ec = end.ensureChunk(0, 0);
  assert.ok(ec.getBlock(0, 46, 0) === BLOCK.BEDROCK, 'End fountain bedrock must exist');
  assert.ok(end.endCrystals.length === 8, 'End must spawn 8 End Crystal pillar coords');

  // Multi-dimension export/import
  const dump = dm.exportAll();
  const dm2 = new DimensionManager({ seed: 404, worldType: 'superflat' });
  dm2.importAll(dump);
  dm2.activeWorld.ensureChunk(0, 0);
  assert.equal(dm2.activeWorld.getBlock(3, 6, 2), BLOCK.NETHER_PORTAL);
});

test('Beta 0.2.1 Performance: sampleColumn parity, lossless greedy meshing & worker volume parity', () => {
  const w = new World({ seed: 421988, worldType: 'default' });
  for (const [x, z] of [[0, 0], [17, -9], [-42, 63], [128, -201]]) {
    const col = w.noise.sampleColumn(x, z);
    assert.equal(col.biome, w.noise.getBiome(x, z), 'sampleColumn biome must match getBiome');
    assert.equal(col.height, w.noise.getHeight(x, z), 'sampleColumn height must match getHeight');
  }

  // Greedy meshing on superflat 16x16 uniform Grass top must collapse 256 faces to <= 16 quads
  const sf = new World({ seed: 77, worldType: 'superflat' });
  sf.ensureChunk(0, 0);
  sf.ensureChunk(1, 0);
  sf.ensureChunk(-1, 0);
  sf.ensureChunk(0, 1);
  sf.ensureChunk(0, -1);
  const uvMap = new Map();
  let nextI = 0;
  const tileUV = (name) => {
    if (!uvMap.has(name)) {
      const idx = nextI++;
      uvMap.set(name, { u0: 0, v0: 0, u1: 0.0625, v1: 0.0625, idx });
    }
    return uvMap.get(name);
  };
  const gMesh = buildChunkMeshData(sf, 0, 0, tileUV, { smoothAO: true });
  const topQuads = gMesh.opaque.idx.length / 6;
  assert.ok(topQuads <= 16, `Expected greedy superflat chunk <= 16 quads total (got ${topQuads})`);

  // Place a block on flat grass -> surrounding faces with AO gradients remain unmerged (strictly more quads!)
  sf.setBlock(8, 5, 8, BLOCK.STONE, true);
  const gMeshAO = buildChunkMeshData(sf, 0, 0, tileUV, { smoothAO: true });
  assert.ok(gMeshAO.opaque.idx.length / 6 > topQuads, 'AO-gradient faces around Stone must remain unmerged');

  // packChunkVolume + buildChunkMeshDataFromVolume must match buildChunkMeshData exactly
  const vol = packChunkVolume(sf, 0, 0);
  const table = Object.fromEntries(uvMap.entries());
  const vMesh = buildChunkMeshDataFromVolume(vol, table, { smoothAO: true });
  assert.equal(vMesh.opaque.vertCount, gMeshAO.opaque.vertCount, 'Worker volume vertCount must match main-thread');
  assert.equal(vMesh.opaque.idx.length, gMeshAO.opaque.idx.length, 'Worker volume idx length must match main-thread');
  assert.equal(vMesh.trans.idx.length, gMeshAO.trans.idx.length, 'Worker volume trans idx length must match main-thread');
});

const {
  computeSmithingResult,
  detectWitherSummonPattern,
  evaluateBeaconPyramid,
} = await import('../js/endgame.js');

test('Beta 0.2.5 Endgame: Offhand, Shulker metadata, Smithing, Wither pattern, Beacon, Elytra & Outer End', () => {
  // 1. Offhand swap + serialize/deserialize + Shulker Box item retention
  const inv = new Inventory();
  inv.slots[0] = { id: ITEM.DIAMOND_SWORD, count: 1, durability: 1000, enchants: { sharpness: 4 }, customName: 'Neon Blade' };
  inv.setOffhand({ id: ITEM.SHIELD, count: 1, durability: 336 });
  inv.swapMainAndOffhand();
  assert.equal(inv.getSelected().id, ITEM.SHIELD);
  assert.equal(inv.getOffhand().id, ITEM.DIAMOND_SWORD);
  inv.addItem(BLOCK.SHULKER_BOX, 1, null, null, null, [{ id: ITEM.DIAMOND, count: 7 }]);
  const serialized = inv.serialize();
  const inv2 = new Inventory();
  inv2.deserialize(serialized);
  assert.equal(inv2.getOffhand().id, ITEM.DIAMOND_SWORD);
  const shulkerSlot = inv2.slots.find((s) => s?.id === BLOCK.SHULKER_BOX);
  assert.ok(shulkerSlot?.shulkerItems?.[0]?.id === ITEM.DIAMOND && shulkerSlot.shulkerItems[0].count === 7, 'Shulker Box must retain items across serialize/deserialize');

  // 2. Smithing Table Netherite upgrade preserves enchants, name & scaled durability
  const smRes = computeSmithingResult(
    { id: ITEM.NETHERITE_UPGRADE, count: 1 },
    { id: ITEM.DIAMOND_SWORD, count: 1, durability: 780, enchants: { sharpness: 5, looting: 3 }, customName: 'Excalibur' },
    { id: ITEM.NETHERITE_INGOT, count: 1 }
  );
  assert.ok(smRes && smRes.output.id === ITEM.NETHERITE_SWORD, 'Smithing must upgrade Diamond Sword -> Netherite Sword');
  assert.equal(smRes.output.enchants.sharpness, 5);
  assert.equal(smRes.output.enchants.looting, 3);
  assert.equal(smRes.output.customName, 'Excalibur');
  assert.ok(smRes.output.durability > 900 && smRes.output.durability < 1200, `Scaled Netherite durability expected ~1015, got ${smRes.output.durability}`);

  // 3. Wither summoning T-pattern (X-aligned & Z-aligned + rejection)
  const sf = new World({ seed: 500, worldType: 'superflat' });
  sf.ensureChunk(0, 0);
  sf.setBlock(5, 5, 5, BLOCK.SOUL_SAND, true);
  sf.setBlock(4, 6, 5, BLOCK.SOUL_SAND, true);
  sf.setBlock(5, 6, 5, BLOCK.SOUL_SAND, true);
  sf.setBlock(6, 6, 5, BLOCK.SOUL_SAND, true);
  sf.setBlock(4, 7, 5, BLOCK.WITHER_SKULL, true);
  sf.setBlock(5, 7, 5, BLOCK.WITHER_SKULL, true);
  assert.equal(detectWitherSummonPattern(sf, 5, 7, 5).matched, false, '2 skulls must not match Wither pattern');
  sf.setBlock(6, 7, 5, BLOCK.WITHER_SKULL, true);
  const wPatX = detectWitherSummonPattern(sf, 6, 7, 5);
  assert.equal(wPatX.matched, true, '3 skulls + T Soul Sand on X-axis must summon Wither');
  assert.equal(wPatX.clearBlocks.length, 7);

  // 4. Beacon pyramid evaluation (0, 1, sky-blocked, 4)
  sf.setBlock(10, 10, 10, BLOCK.BEACON, true);
  assert.equal(evaluateBeaconPyramid(sf, 10, 10, 10).level, 0);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) sf.setBlock(10 + dx, 9, 10 + dz, BLOCK.IRON_BLOCK, true);
  }
  const bL1 = evaluateBeaconPyramid(sf, 10, 10, 10);
  assert.equal(bL1.level, 1);
  assert.equal(bL1.skyClear, true);
  assert.equal(bL1.radius, 30);
  sf.setBlock(10, 15, 10, BLOCK.STONE, true);
  assert.equal(evaluateBeaconPyramid(sf, 10, 10, 10).skyClear, false);
  sf.setBlock(10, 15, 10, BLOCK.AIR, true);

  // 5. Elytra glide physics (pitch down accelerates, soft touchdown = 0 fall dmg)
  const pGlide = {
    pos: { x: 8.5, y: 36, z: 8.5 }, vel: { x: 0, y: -2.0, z: 0 }, yaw: 0, pitch: -0.45,
    onGround: false, flying: false, hasElytra: true, gliding: false, mode: 'survival',
    health: 20, hunger: 20, air: 10, fallStartY: 36, _prevJump: false,
  };
  const evStart = stepPlayerPhysics(pGlide, { forward: 0, strafe: 0, jump: true, sneak: false, sprint: false }, sf, 1 / 60);
  assert.equal(evStart.startedGlide, true, 'Mid-air jump while falling with Elytra must start gliding');
  assert.equal(pGlide.gliding, true);
  for (let i = 0; i < 40; i++) {
    stepPlayerPhysics(pGlide, { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false }, sf, 1 / 60);
  }
  const hSpeed = Math.hypot(pGlide.vel.x, pGlide.vel.z);
  assert.ok(hSpeed > 4.0, `Elytra dive pitch must accelerate horizontally (got ${hSpeed.toFixed(2)} m/s)`);

  // Soft landing cancels fall damage
  pGlide.pos.x = 8.5;
  pGlide.pos.z = 8.5;
  pGlide.pos.y = 5.02;
  pGlide.vel.y = -4.0;
  const evLand = stepPlayerPhysics(pGlide, { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false }, sf, 1 / 60);
  assert.equal(evLand.gliding, false, 'Landing must exit Elytra glide');
  assert.equal(evLand.fallDamage, 0, 'Soft Elytra landing must deal 0 fall damage');

  // 6. Nether Ancient Debris & Outer End City / Ship / Elytra Chest
  const dm = new DimensionManager({ seed: 1337, worldType: 'default' });
  const nether = dm.getWorld('nether');
  let foundDebris = false;
  for (let cx = -1; cx <= 1 && !foundDebris; cx++) {
    for (let cz = -1; cz <= 1 && !foundDebris; cz++) {
      const ch = nether.ensureChunk(cx, cz);
      for (let i = 0; i < ch.blocks.length; i++) {
        if (ch.blocks[i] === BLOCK.ANCIENT_DEBRIS) { foundDebris = true; break; }
      }
    }
  }
  assert.equal(foundDebris, true, 'Nether must generate Ancient Debris veins');

  const end = dm.getWorld('end');
  for (let cx = 12; cx <= 14; cx++) {
    for (let cz = -1; cz <= 1; cz++) end.ensureChunk(cx, cz);
  }
  assert.equal(end.getBlock(200, 51, 0), BLOCK.END_GATEWAY, 'Outer End must place return End Gateway at (200,51,0)');
  const shipChest = end.chests.get('214,61,16');
  assert.ok(shipChest && shipChest[0]?.id === ITEM.ELYTRA, 'End Ship chest must contain Elytra');
  assert.ok(shipChest.some((it) => it?.id === ITEM.FIREWORK_ROCKET), 'End Ship chest must contain Firework Rockets');

  // 7. Key Beta 0.2.5 crafting recipes
  const recipeIds = new Set(RECIPES.map((r) => r.id));
  for (const rid of ['netherite_ingot', 'smithing_table', 'shulker_box', 'beacon', 'firework_rocket', 'end_rod']) {
    assert.ok(recipeIds.has(rid), `Missing recipe: ${rid}`);
  }
});

const {
  isWearingGoldArmor,
  rollPiglinBarter,
  isVibrationSilent,
  detectSculkTrigger,
  getTridentDamage,
  ensureBuriedTreasureChest,
  locateFeature,
} = await import('../js/living-world.js');
const { SEA_LEVEL } = await import('../js/constants.js');
const { WATERLOGGED_LUT } = await import('../js/blocks.js');

test('0.3 pre-release Living World: Height 256, Deepslate, Biomes, Structures, Waterlogged Kelp, Stealth & Barter', () => {
  // 1. World height & sea level expansion (upgraded to H=256 / SEA_LEVEL=96 in v1.0)
  assert.equal(CHUNK_HEIGHT, 256, 'CHUNK_HEIGHT must be 256');
  assert.equal(SEA_LEVEL, 96, 'SEA_LEVEL must be 96');

  // 2. Deepslate layer & Deepslate ores in Overworld
  const ow = new World({ seed: 1337, worldType: 'default' });
  const c0 = ow.ensureChunk(0, 0);
  let deepslateCount = 0;
  let deepslateOreCount = 0;
  for (let y = 2; y <= 20; y++) {
    for (let lz = 0; lz < 16; lz++) {
      for (let lx = 0; lx < 16; lx++) {
        const b = c0.getBlock(lx, y, lz);
        if (b === BLOCK.DEEPSLATE) deepslateCount++;
        if (b >= BLOCK.DEEPSLATE_COAL_ORE && b <= BLOCK.DEEPSLATE_LAPIS_ORE) deepslateOreCount++;
      }
    }
  }
  assert.ok(deepslateCount > 2000, `Expected Deepslate layer below y=24, got ${deepslateCount}`);
  assert.ok(deepslateOreCount > 40, `Expected Deepslate ores below y=24, got ${deepslateOreCount}`);

  // 3. All 4 new Overworld biomes & 5 Nether biomes reachable across noise field
  const owBiomes = new Set();
  const nBiomes = new Set();
  for (let x = -1200; x <= 1200; x += 48) {
    for (let z = -1200; z <= 1200; z += 48) {
      owBiomes.add(ow.noise.getBiome(x, z));
      nBiomes.add(ow.noise.getNetherBiome(x, z));
    }
  }
  for (const req of ['jungle', 'savanna', 'badlands', 'cherry_grove', 'ocean', 'mangrove_swamp', 'ice_spikes']) {
    assert.ok(owBiomes.has(req), `Missing Overworld biome ${req}; saw ${[...owBiomes].join(',')}`);
  }
  for (const req of ['crimson_forest', 'warped_forest', 'soul_sand_valley', 'basalt_deltas', 'nether_wastes']) {
    assert.ok(nBiomes.has(req), `Missing Nether biome ${req}; saw ${[...nBiomes].join(',')}`);
  }

  // 4. Guaranteed Ancient City at chunk (-5, 6)
  ow.ensureChunk(-5, 6);
  let reinforced = 0;
  let shrieker = 0;
  for (let y = 6; y <= 20; y++) {
    for (let lz = 0; lz < 16; lz++) {
      for (let lx = 0; lx < 16; lx++) {
        const b = ow.getBlock(-5 * 16 + lx, y, 6 * 16 + lz);
        if (b === BLOCK.REINFORCED_DEEPSLATE) reinforced++;
        if (b === BLOCK.SCULK_SHRIEKER) shrieker++;
      }
    }
  }
  assert.ok(reinforced >= 10, `Ancient City must have Reinforced Deepslate portal frame (got ${reinforced})`);
  assert.ok(shrieker >= 1, 'Ancient City must have Sculk Shrieker');

  // 5. Waterlogged Kelp mesher face culling (zero underwater air pockets!)
  assert.equal(WATERLOGGED_LUT[BLOCK.KELP], 1, 'KELP must be waterlogged');
  assert.equal(WATERLOGGED_LUT[BLOCK.SEAGRASS], 1, 'SEAGRASS must be waterlogged');
  const sf = new World({ seed: 601, worldType: 'superflat' });
  sf.ensureChunk(0, 0);
  sf.setBlock(5, 5, 5, BLOCK.WATER, true);
  sf.setBlock(6, 5, 5, BLOCK.KELP, true);
  sf.setBlock(7, 5, 5, BLOCK.WATER, true);
  const uv = () => ({ u0: 0, v0: 0, u1: 0.0625, v1: 0.0625 });
  const mWater = buildChunkMeshData(sf, 0, 0, uv);
  // Two water blocks adjacent to waterlogged Kelp: neither renders a side face into Kelp!
  assert.ok(mWater.trans.idx.length / 6 > 0 && mWater.trans.idx.length / 6 < 18, `Expected culled Kelp-water boundary, got ${mWater.trans.idx.length / 6} quads`);

  // 6. Gold Armor neutrality, Piglin Barter, Vibration Stealth, Sculk Trigger & Trident Impaling
  const inv = new Inventory();
  assert.equal(isWearingGoldArmor(inv), false);
  inv.armor.helmet = { id: ITEM.GOLD_HELMET, count: 1, durability: 77 };
  assert.equal(isWearingGoldArmor(inv), true);
  assert.equal(inv.isWearingGoldArmor(), true);
  const barter = rollPiglinBarter(() => 0.01);
  assert.ok(barter.id && barter.count >= 1, 'Piglin barter must return valid loot stack');

  sf.setBlock(10, 5, 10, BLOCK.WOOL_BLUE, true);
  sf.setBlock(11, 6, 10, BLOCK.SCULK_SENSOR, true);
  sf.setBlock(13, 6, 10, BLOCK.SCULK_SHRIEKER, true);
  assert.equal(isVibrationSilent(sf, 10.5, 6, 10.5, false), true, 'Wool floor must silence vibrations');
  assert.equal(isVibrationSilent(sf, 4.5, 6, 4.5, true), true, 'Sneaking must silence vibrations');
  assert.equal(isVibrationSilent(sf, 4.5, 6, 4.5, false), false);
  const trig = detectSculkTrigger(sf, 11, 6, 9, 8);
  assert.ok(trig.sensor && trig.shrieker, 'Sculk Sensor + linked Shrieker must detect nearby vibration');

  assert.equal(getTridentDamage({ impaling: 3 }, true, false), 16.5);
  assert.equal(getTridentDamage({ impaling: 3 }, false, false), 9);

  // 7. Buried Treasure & /locate
  const chestPos = ensureBuriedTreasureChest(ow, 40, 40);
  assert.equal(ow.chests.get(`${chestPos.x},${chestPos.y},${chestPos.z}`)?.[0]?.id, ITEM.HEART_OF_THE_SEA);
  const locCity = locateFeature(ow, 'ancient_city', 0, 0);
  assert.ok(locCity && locCity.x === -72 && locCity.z === 104);
  const locCherry = locateFeature(ow, 'cherry_grove', 0, 0);
  assert.ok(locCherry, 'locateFeature must find Cherry Grove biome');

  // 8. Key 0.3 pre-release crafting recipes
  const recipeIds = new Set(RECIPES.map((r) => r.id));
  for (const rid of ['deepslate_bricks', 'prismarine', 'dark_prismarine', 'soul_lantern', 'recovery_compass', 'gold_helmet']) {
    assert.ok(recipeIds.has(rid), `Missing 0.3 pre-release recipe: ${rid}`);
  }
});

test('Engine Regression Guards: metadata, pistons, redstone_wire, Elytra, treasure non-dupe, physics substep', () => {
  // splitSlot preserves stack metadata
  const inv = new Inventory();
  inv.slots[0] = { id: BLOCK.STONE, count: 4, customName: 'Relic' };
  const half = inv.splitSlot(inv.slots, 0);
  assert.equal(half.count, 2);
  assert.equal(half.customName, 'Relic');

  // damageArmor never destroys Elytra
  inv.armor.chestplate = { id: ITEM.ELYTRA, count: 1, durability: 1 };
  inv.damageArmor(5);
  assert.equal(inv.armor.chestplate?.durability, 1);

  // computeAnvilResult preserves shulkerItems
  const shulker = { id: BLOCK.SHULKER_BOX, count: 1, shulkerItems: [{ id: ITEM.DIAMOND, count: 3 }] };
  const anvilOut = computeAnvilResult(shulker, null, 'Vault');
  assert.equal(anvilOut.output.shulkerItems?.[0]?.id, ITEM.DIAMOND);
  assert.equal(anvilOut.output.shulkerItems?.[0]?.count, 3);
  assert.notEqual(anvilOut.output.shulkerItems, shulker.shulkerItems);

  // PISTON / STICKY_PISTON render vertices & redstone_wire requests 'redstone_wire'
  const w = new World({ seed: 99, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  w.setBlock(4, 5, 4, BLOCK.PISTON, true);
  w.setBlock(6, 5, 4, BLOCK.REDSTONE_WIRE, true);
  const requestedTiles = [];
  const mesh = buildChunkMeshData(w, 0, 0, (name) => {
    requestedTiles.push(name);
    return { u0: 0, v0: 0, u1: 1 / 16, v1: 1 / 16 };
  });
  assert.ok(mesh.opaque.vertCount > 0, 'Piston chunk must emit opaque vertices');
  assert.ok(requestedTiles.includes('piston_top'), 'Piston must render piston_top');
  assert.ok(requestedTiles.includes('redstone_wire'), 'Redstone wire must request redstone_wire tile');
  assert.ok(!requestedTiles.includes('redstone_dust'), 'Missing redstone_dust tile must not be requested');

  // ensureBuriedTreasureChest does not overwrite looted chest (G-M)
  const cp = ensureBuriedTreasureChest(w, 12, 12);
  const key = `${cp.x},${cp.y},${cp.z}`;
  w.chests.get(key)[0] = null;
  ensureBuriedTreasureChest(w, 12, 12);
  assert.equal(w.chests.get(key)[0], null, 'Looted buried treasure chest must not respawn loot');

  // Physics substepping stops high-speed fall tunneling through a 1-block suspended platform
  w.setBlock(8, 20, 8, BLOCK.STONE, true);
  const p = { pos: { x: 8.5, y: 22.0, z: 8.5 }, vel: { x: 0, y: -42, z: 0 }, onGround: false, mode: 'survival', yaw: 0, pitch: 0 };
  stepPlayerPhysics(p, {}, w, 0.08);
  assert.ok(p.pos.y >= 20.99, `Player must not tunnel through 1-block stone platform at y=20, got y=${p.pos.y}`);
});

const {
  RaidManager,
  applyArmorTrim,
  computeWindChargeImpulse,
  getContainerFillSignal,
  getStonecutterOutputs,
  getTrialSpawnerWave,
  isPlayerLookingAtMob,
  oxidizeCopperBlock,
  tryScrapeCopper,
  tryWaxCopper,
  unlockTrialVault,
} = await import('../js/trails-trials.js');
const redstoneV05 = await import('../js/redstone.js');
const livingV05 = await import('../js/living-world.js');

test('0.5 pre-release: Copper oxidation, waxing, Redstone+, Trial Chambers, Raids, Trims, Creaking & Wind Charge', () => {
  const w = new World({ seed: 5050, worldType: 'superflat' });
  w.ensureChunk(0, 0);

  // 1) Copper 4-stage oxidation, Honeycomb wax lock, and Axe scraping
  w.setBlockWithMeta(2, 5, 2, BLOCK.COPPER_BLOCK, 0, true, false);
  assert.equal(oxidizeCopperBlock(w, 2, 5, 2), true);
  assert.equal(w.getBlock(2, 5, 2), BLOCK.EXPOSED_COPPER);
  assert.equal(tryWaxCopper(w, 2, 5, 2), true);
  assert.equal(oxidizeCopperBlock(w, 2, 5, 2), false, 'Waxed copper must not oxidize');
  assert.equal(tryScrapeCopper(w, 2, 5, 2), 'unwaxed');
  assert.equal(tryScrapeCopper(w, 2, 5, 2), 'scraped');
  assert.equal(w.getBlock(2, 5, 2), BLOCK.COPPER_BLOCK);

  // 2) Copper Bulb T-flip-flop (rising-edge latch)
  w.setBlockWithMeta(5, 5, 5, BLOCK.COPPER_BULB, 0, true, false);
  w.setBlockWithMeta(4, 5, 5, BLOCK.LEVER, 1, true, false);
  redstoneV05.updateRedstoneNetwork(w, 4, 5, 5);
  assert.equal(w.getBlock(5, 5, 5), BLOCK.COPPER_BULB_LIT, 'Rising edge must light Copper Bulb');
  w.setMeta(4, 5, 5, 0, true);
  redstoneV05.updateRedstoneNetwork(w, 4, 5, 5);
  assert.equal(w.getBlock(5, 5, 5), BLOCK.COPPER_BULB_LIT, 'Copper Bulb must stay latched when unpowered');
  w.setMeta(4, 5, 5, 1, true);
  redstoneV05.updateRedstoneNetwork(w, 4, 5, 5);
  assert.equal(w.getBlock(5, 5, 5), BLOCK.COPPER_BULB, 'Second rising edge must toggle Copper Bulb OFF');

  // 3) Observer pulse & decay + Comparator container fullness signal
  w.setBlockWithMeta(9, 5, 5, BLOCK.OBSERVER, 0, true, false);
  redstoneV05.triggerNearbyObservers(w, 9, 5, 6);
  assert.ok((w.getMeta(9, 5, 5) & 8) !== 0, 'Observer must pulse on adjacent block update');
  redstoneV05.tickRedstone(w, 0.25);
  assert.equal(w.getMeta(9, 5, 5) & 8, 0, 'Observer pulse must turn off after timer');
  assert.equal(getContainerFillSignal([]), 0);
  assert.ok(getContainerFillSignal([{ id: ITEM.DIAMOND, count: 64 }, null, null]) >= 5);

  // 4) Trial Chamber, Pillager Outpost & Woodland Mansion generation + /locate + Vault single-use loot
  const wd = new World({ seed: 421988, worldType: 'default' });
  assert.equal(livingV05.locateFeature(wd, 'trial_chamber', 0, 0).label, 'Trial Chamber');
  assert.equal(livingV05.locateFeature(wd, 'pillager_outpost', 0, 0).label, 'Pillager Outpost');
  assert.equal(livingV05.locateFeature(wd, 'woodland_mansion', 0, 0).label, 'Woodland Mansion');
  wd.ensureChunk(4, 5);
  assert.equal(wd.getBlock(4 * 16 + 7, 25, 5 * 16 + 7), BLOCK.TRIAL_SPAWNER);
  assert.equal(wd.getBlock(4 * 16 + 7, 25, 5 * 16 + 3), BLOCK.VAULT);
  const v1 = unlockTrialVault(wd, 4 * 16 + 7, 25, 5 * 16 + 3, () => 0.1);
  assert.equal(v1.alreadyOpened, false);
  assert.ok(v1.loot.some((l) => l.id === ITEM.HEAVY_CORE), 'Vault must drop Heavy Core on lucky roll');
  const v2 = unlockTrialVault(wd, 4 * 16 + 7, 25, 5 * 16 + 3, () => 0.1);
  assert.equal(v2.alreadyOpened, true, 'Vault must not re-drop loot once unlocked');
  assert.ok(getTrialSpawnerWave(true).mobs.includes('breeze'));

  // 5) 3-wave Village Raid progression -> Victory rewards
  const raid = new RaidManager();
  const s = raid.start(10, 10);
  assert.equal(s.wave, 1);
  let last = null;
  for (let i = 0; i < 14; i++) {
    last = raid.onRaiderKilled();
    if (last.status === 'victory') break;
  }
  assert.equal(last.status, 'victory');
  assert.ok(last.rewards.some((r) => r.id === ITEM.TOTEM_OF_UNDYING));

  // 6) Armor Trims, Stonecutter, Creaking gaze-freeze & Wind Charge rocket-jump
  const trimmed = applyArmorTrim({ id: ITEM.DIAMOND_CHESTPLATE, count: 1, durability: 528 }, 'silence', 'gold');
  assert.equal(trimmed.trim.label, 'Silence (Gold)');
  assert.ok(getStonecutterOutputs(BLOCK.TUFF).some((r) => r.output === BLOCK.TUFF_BRICKS));
  assert.equal(isPlayerLookingAtMob({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 10 }), true);
  assert.equal(isPlayerLookingAtMob({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 10 }), false);
  const imp = computeWindChargeImpulse({ x: 0, y: 0, z: 0 }, { x: 0.5, y: 0, z: 0 }, true);
  assert.ok(imp && imp.vy > 8, 'Wind Charge must grant strong upward jump impulse');
});

test('0.5 Audit Integration: Hopper transfer, Copper random ticks, Horse mount, Trial Spawner cycle & Creaking Heart', () => {
  const tryWaxCopper = tryWaxCopperIntegration;

  const w = new World({ seed: 2026, worldType: 'superflat' });
  w.ensureChunk(0, 0);

  // 1) Hopper real item transfer (horizontal chest -> hopper -> chest + vertical + redstone lock)
  w.setBlock(2, 5, 2, BLOCK.CHEST, true, false);
  w.setBlock(3, 5, 2, BLOCK.HOPPER, true, false);
  w.setBlock(4, 5, 2, BLOCK.CHEST, true, false);
  const srcChest = w.getOrCreateChest(2, 5, 2);
  const dstChest = w.getOrCreateChest(4, 5, 2);
  srcChest[0] = { id: ITEM.COPPER_INGOT, count: 16 };
  for (let i = 0; i < 60; i++) w.tick(1.0);
  const srcLeft = srcChest.reduce((acc, s) => acc + (s?.count || 0), 0);
  const dstCount = dstChest.reduce((acc, s) => acc + (s?.count || 0), 0);
  assert.equal(srcLeft, 0, 'All 16 ingots must leave source chest after 60s');
  assert.equal(dstCount, 16, 'All 16 ingots must arrive in destination chest after 60s');

  // Redstone lock pauses hopper
  w.setBlock(3, 6, 2, BLOCK.REDSTONE_TORCH, true, false);
  srcChest[0] = { id: ITEM.IRON_INGOT, count: 4 };
  for (let i = 0; i < 10; i++) w.tick(0.5);
  assert.equal(srcChest[0]?.count, 4, 'Redstone-locked hopper must not transfer items');
  w.setBlock(3, 6, 2, BLOCK.AIR, true, false);

  // 2) Natural Copper oxidation via world.randomTickBlock (and waxed immunity)
  w.setBlockWithMeta(8, 5, 8, BLOCK.COPPER_BLOCK, 0, true, false);
  w.setBlockWithMeta(9, 5, 8, BLOCK.COPPER_BLOCK, 0, true, false);
  assert.equal(tryWaxCopper(w, 9, 5, 8), true);
  let rngTick = 0;
  const detRng = () => {
    rngTick = (rngTick + 1) % 20;
    return rngTick === 1 ? 0.01 : 0.9;
  };
  for (let i = 0; i < 200; i++) {
    w.randomTickBlock(8, 5, 8, detRng);
    w.randomTickBlock(9, 5, 8, detRng);
  }
  assert.equal(w.getBlock(8, 5, 8), BLOCK.OXIDIZED_COPPER, 'Unwaxed copper must naturally oxidize to OXIDIZED_COPPER via random ticks');
  assert.equal(w.getBlock(9, 5, 8), BLOCK.COPPER_BLOCK, 'Waxed copper must never oxidize during random ticks');

  // 3) Mountable & steerable Horse physics (gallop, 1-block step-up, high jump)
  w.setBlock(5, 5, 10, BLOCK.STONE, true, false); // 1-block step obstacle in front (-Z)
  const horse = { type: 'horse', pos: { x: 5.5, y: 5, z: 13.5 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, onGround: true, walkPhase: 0 };
  const rider = { pos: { x: 5.5, y: 6.15, z: 13.5 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, onGround: true };
  for (let i = 0; i < 20; i++) {
    stepHorseMount(horse, rider, { forward: 1, strafe: 0, jump: false }, w, 0.04);
  }
  assert.ok(horse.pos.z < 10.0, 'Horse must gallop forward & step over 1-block obstacle along rider yaw');
  assert.equal(rider.pos.z, horse.pos.z, 'Rider must stay synced on horse saddle');
  // Settle on ground after stepping over obstacle, then jump
  for (let i = 0; i < 15; i++) {
    stepHorseMount(horse, rider, { forward: 0, strafe: 0, jump: false }, w, 0.04);
  }
  const jumpEv = stepHorseMount(horse, rider, { forward: 0, strafe: 0, jump: true }, w, 0.04);
  assert.equal(jumpEv.jumped, true, 'Horse must jump when Space/jump pressed on ground');
  assert.ok(horse.vel.y > 8, 'Horse jump must impart strong upward velocity');

  // 4) Trial Spawner full lifecycle: start (0 rewards) -> kill all mobs -> rewards + cooldown
  const ts = new TrialSpawnerManager(60_000);
  const t0 = 1_000_000;
  const act = ts.activate(10, 5, 10, false, t0);
  assert.equal(act.status, 'started');
  assert.equal(act.rewards, undefined, 'Trial Spawner must NOT drop rewards on activation');
  assert.equal(ts.activate(10, 5, 10, false, t0 + 1000).status, 'already_active');
  for (let i = 0; i < act.mobs.length - 1; i++) {
    assert.equal(ts.onMobKilled(act.spawnerKey, t0 + 2000).status, 'ongoing');
  }
  const done = ts.onMobKilled(act.spawnerKey, t0 + 5000);
  assert.equal(done.status, 'completed', 'Last mob kill must complete Trial Spawner wave');
  assert.ok(done.rewards.some((r) => r.id === ITEM.TRIAL_KEY), 'Completed Trial Spawner must eject Trial Key');
  assert.equal(ts.activate(10, 5, 10, false, t0 + 10_000).status, 'cooldown', 'Spawner must stay on cooldown after clear');
  assert.equal(ts.activate(10, 5, 10, false, t0 + 70_000).status, 'started', 'Spawner must reset after cooldown expires');

  // 5) Creaking Heart invulnerability & heart-break kill
  w.setBlockWithMeta(12, 6, 12, BLOCK.PALE_OAK_LOG, 0, true, false);
  const hearts = new CreakingHeartManager();
  const linked = hearts.linkNearestHeart(w, 77, 10.5, 5, 10.5, 12);
  assert.ok(linked && linked.x === 12 && linked.y === 6 && linked.z === 12, 'Creaking must link to nearest Pale Oak Log');
  assert.equal(hearts.isCreakingProtected(w, 77).protected, true, 'Creaking must be invulnerable while Heart is intact');
  w.setBlock(12, 6, 12, BLOCK.AIR, true, false);
  const killed = hearts.onHeartBroken(12, 6, 12);
  assert.deepEqual(killed, [77], 'Breaking Creaking Heart must return linked Creaking IDs to destroy');
  assert.equal(hearts.isCreakingProtected(w, 77).protected, false, 'Creaking must no longer be protected after Heart breaks');
});

const { buildSubchunkMeshData } = await import('../js/mesher-core.js');
const { migrateWorldSave, exportWorldToMcNeon, importWorldFromMcNeon } = await import('../js/storage.js');

test('1.0 Phase 1 Engine Core: Uint16 blocks (>=400), 16^3 Subchunks, Save Migration, .mcneon, Amethyst & Bubbles', () => {
  const w = new World({ seed: 1000, worldType: 'superflat' });
  const ch = w.ensureChunk(0, 0);
  assert.ok(ch.blocks instanceof Uint16Array, 'Chunk.blocks must be Uint16Array');

  // Place Uint16 block ID >= 400 and verify LUT + subchunk dirty mask + incremental meshing
  ch.dirty = false;
  w.setBlock(4, 22, 4, BLOCK.MUD_BRICKS, true, false);
  assert.equal(w.getBlock(4, 22, 4), BLOCK.MUD_BRICKS);
  assert.equal(isSolid(BLOCK.MUD_BRICKS), true);
  assert.equal(Boolean(ch.dirtySubchunks & (1 << 1)), true, 'Subchunk 1 (Y=16..31) must be marked dirty');
  assert.equal(Boolean(ch.dirtySubchunks & (1 << 5)), false, 'Unrelated subchunk 5 must remain clean');

  const uv = (name) => ({ u0: 0, v0: 0, u1: 0.03125, v1: 0.03125, idx: name === 'mud_bricks' ? 245 : 1 });
  const sub1 = buildSubchunkMeshData(w, 0, 0, 1, uv);
  assert.ok(sub1.opaque.idx.length > 0, 'Subchunk 1 must emit geometry for placed MUD_BRICKS');
  const sub10 = buildSubchunkMeshData(w, 0, 0, 10, uv);
  assert.equal(sub10.opaque.idx.length, 0, 'Empty subchunk 10 must emit 0 triangles');

  // Amethyst bud growth cycle on BUDDING_AMETHYST
  w.setBlock(8, 10, 8, BLOCK.BUDDING_AMETHYST, true, false);
  w.setBlock(9, 10, 8, BLOCK.AIR, true, false);
  const fixedRng = () => 0.0; // always pick dir [1,0,0] and < 0.20
  assert.equal(w.randomTickBlock(8, 10, 8, fixedRng), true);
  assert.equal(w.getBlock(9, 10, 8), BLOCK.SMALL_AMETHYST_BUD);
  w.randomTickBlock(8, 10, 8, fixedRng);
  assert.equal(w.getBlock(9, 10, 8), BLOCK.MEDIUM_AMETHYST_BUD);
  w.randomTickBlock(8, 10, 8, fixedRng);
  assert.equal(w.getBlock(9, 10, 8), BLOCK.LARGE_AMETHYST_BUD);
  w.randomTickBlock(8, 10, 8, fixedRng);
  assert.equal(w.getBlock(9, 10, 8), BLOCK.AMETHYST_CLUSTER);

  // Bubble columns above SOUL_SAND and MAGMA_BLOCK
  w.setBlock(2, 5, 2, BLOCK.SOUL_SAND, true, false);
  w.setBlock(2, 6, 2, BLOCK.WATER, true, false);
  w.setBlock(2, 7, 2, BLOCK.WATER, true, false);
  w.randomTickBlock(2, 5, 2, () => 0.5);
  assert.equal(w.getBlock(2, 6, 2), BLOCK.BUBBLE_COLUMN_UP);
  assert.equal(w.getBlock(2, 7, 2), BLOCK.BUBBLE_COLUMN_UP);

  // v0.5.x -> v1.0 Save Migration (Y + 38 for default Overworld)
  const oldIdx = (60 << 8) | (3 << 4) | 2;
  const legacySave = {
    id: 'w_legacy',
    name: 'Old World',
    seed: 421988,
    worldType: 'default',
    dimension: 'overworld',
    player: { x: 1, y: 64, z: 1 },
    world: { deltas: { '0,0': [[oldIdx, BLOCK.DIAMOND_BLOCK]] }, chests: [['2,60,3', [null]]] },
  };
  const migrated = migrateWorldSave(legacySave);
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.player.y, 102, 'Player Y must shift by +38');
  assert.equal(migrated.world.deltas['0,0'][0][0] >> 8, 98, 'Block delta Y must shift by +38');
  assert.equal(migrated.world.chests[0][0], '2,98,3', 'Chest key Y must shift by +38');
});

const mcBytes = await exportWorldToMcNeon({ id: 'w_exp', name: 'Export Test', seed: 777, worldType: 'default', schemaVersion: 2 });
const mcParsed = await importWorldFromMcNeon(mcBytes);
assert.equal(mcParsed.seed, 777, '.mcneon export/import round-trip must preserve seed');
console.log('  PASS: 1.0 Phase 1 .mcneon gzip export/import round-trip');
passed++;

const {
  initVillagerProfile,
  executeVillagerTrade,
  VillageRaidSystem,
  detectNearbyWorkstation,
} = await import('../js/villagers-raids.js');
const { resolveFallingBlockColumn, tickDripstoneCauldron, tickFireBlock } = await import('../js/world-physics.js');
const {
  InteractiveBlockManager,
  FishingSystem,
  evaluateConduitFrame,
  interactRespawnAnchor,
  tuneNoteBlock,
} = await import('../js/interactive-blocks.js');
const { AdvancementTracker, ADVANCEMENTS } = await import('../js/advancements.js');
const { WorldEditEngine, resolveBlockName } = await import('../js/worldedit.js');
const { placeMineshaft, placeIgloo, placeSwampHut } = await import('../js/structures.js');

test('1.0 Phase 3 Living World: Villagers/Raids, World Physics, Interactive Blocks, Fishing, Advancements, WorldEdit & Structures', () => {
  const w = new World({ seed: 2026, worldType: 'superflat' });
  const ch = w.ensureChunk(0, 0);

  // 1) Villager workstation detection, trade leveling & Hero of the Village discount
  w.setBlock(6, 5, 6, BLOCK.LECTERN, true, false);
  const ws = detectNearbyWorkstation(w, 6.5, 5, 7.5, 4);
  assert.equal(ws?.profession, 'librarian', 'Lectern must bind Librarian profession');
  const vil = initVillagerProfile({ id: 1, type: 'villager', pos: { x: 6.5, y: 5, z: 7.5 } }, w);
  assert.equal(vil.profession, 'librarian');
  const inv = new Inventory();
  inv.addItem(ITEM.PAPER, 240);
  let leveled = false;
  for (let i = 0; i < 6; i++) {
    const tr = executeVillagerTrade(vil, 0, inv, true);
    assert.equal(tr.ok, true);
    if (tr.leveledUp) leveled = true;
  }
  assert.equal(leveled, true, 'Trading with Villager must level up profession to Apprentice');
  assert.ok(inv.countItem(ITEM.EMERALD) >= 6);

  // 2) Pillager Raid multi-wave -> Hero of the Village
  const raid = new VillageRaidSystem();
  const w1 = raid.startRaid(8, 5, 8, 3);
  assert.ok(w1.includes('pillager'));
  raid.registerWaveMobs([101, 102]);
  assert.equal(raid.onMobKilled(101).event, 'progress');
  assert.equal(raid.onMobKilled(102).event, 'wave_cleared');
  const w2ev = raid.tick(5.0);
  assert.equal(w2ev.event, 'spawn_wave');
  raid.registerWaveMobs([201]);
  raid.onMobKilled(201);
  const w3ev = raid.tick(5.0);
  assert.ok(w3ev.specs.includes('ravager'), 'Wave 3 must summon Ravager');
  raid.registerWaveMobs([301]);
  const win = raid.onMobKilled(301);
  assert.equal(win.event, 'victory');
  assert.equal(win.rewardEffect, 'hero_of_the_village');

  // 3) Falling Anvil damage, Concrete Powder -> Concrete in water, Dripstone Cauldron & Fire spread/rain extinguish
  w.setBlock(2, 14, 2, BLOCK.ANVIL, true, false);
  const fall = resolveFallingBlockColumn(w, 2, 14, 2);
  assert.equal(fall.fell, true);
  assert.ok(fall.impactDamage >= 12, `Expected falling Anvil impact damage >= 12, got ${fall.impactDamage}`);
  w.setBlock(3, 5, 3, BLOCK.WATER, true, false);
  w.setBlock(3, 9, 3, BLOCK.CONCRETE_POWDER_CYAN, true, false);
  const conc = resolveFallingBlockColumn(w, 3, 9, 3);
  assert.equal(conc.hardened, true);
  assert.equal(w.getBlock(3, conc.y, 3), BLOCK.CONCRETE_CYAN);

  w.setBlock(4, 12, 4, BLOCK.WATER, true, false);
  w.setBlock(4, 11, 4, BLOCK.DRIPSTONE_BLOCK, true, false);
  w.setBlockWithMeta(4, 10, 4, BLOCK.POINTED_DRIPSTONE, 1, true, false);
  w.setBlockWithMeta(4, 5, 4, BLOCK.CAULDRON, 0, true, false);
  assert.equal(tickDripstoneCauldron(w, 4, 10, 4), true);
  assert.equal(w.getMeta(4, 5, 4), 1, 'Dripstone must fill Cauldron with water');

  w.setBlock(10, 5, 10, BLOCK.OAK_PLANKS, true, false);
  w.setBlock(11, 5, 10, BLOCK.FIRE, true, false);
  const fSpread = tickFireBlock(w, 11, 5, 10, { isRaining: false, rng: () => 0.1 });
  assert.equal(fSpread.action, 'spread');
  assert.equal(w.getBlock(10, 5, 10), BLOCK.FIRE);
  const fRain = tickFireBlock(w, 10, 5, 10, { isRaining: true, rng: () => 0.1 });
  assert.equal(fRain.action, 'extinguished');

  // 4) Interactive blocks: Signs, Item Frame signal, Armor Stand, Jukebox, Note Block, Campfire, Crafter, Conduit, Respawn Anchor & Fishing
  const ibm = new InteractiveBlockManager();
  ibm.setSignText(1, 5, 1, ['Neon 1.0', 'Overworld']);
  assert.equal(ibm.glowSign(1, 5, 1).glowing, true);
  const fr1 = ibm.interactItemFrame(1, 6, 1, { id: ITEM.DIAMOND, count: 1 });
  assert.equal(fr1.signal, 1);
  assert.equal(ibm.interactItemFrame(1, 6, 1, null).signal, 2);
  assert.equal(ibm.getItemFrameComparatorSignal(1, 6, 1), 2);
  ibm.equipArmorStand(1, 7, 1, 'helmet', { id: ITEM.DIAMOND_HELMET, count: 1 });
  assert.equal(ibm.armorStands.get('1,7,1').helmet.id, ITEM.DIAMOND_HELMET);
  assert.equal(ibm.interactJukebox(1, 8, 1, ITEM.DISC_NEON_DAWN).action, 'playing');
  assert.equal(ibm.interactJukebox(1, 8, 1, 0).action, 'ejected');

  w.setBlock(1, 5, 2, BLOCK.GOLD_BLOCK, true, false);
  w.setBlock(1, 6, 2, BLOCK.NOTE_BLOCK, true, false);
  const nb = tuneNoteBlock(w, 1, 6, 2);
  assert.equal(nb.instrument, 'bell');
  assert.equal(nb.note, 1);

  assert.equal(ibm.addCampfireItem(2, 5, 2, ITEM.RAW_COD), true);
  const cooked = ibm.tickCampfires(16.0);
  assert.equal(cooked.length, 1);
  assert.equal(cooked[0].id, ITEM.COOKED_COD);

  // Redstone Crafter auto-crafting Oak Planks into Chest on rising edge
  w.setBlock(8, 5, 8, BLOCK.CRAFTER, true, false);
  w.setBlock(8, 4, 8, BLOCK.CHEST, true, false);
  const cr = ibm.getOrCreateCrafter(8, 5, 8);
  cr.grid[0] = { id: BLOCK.OAK_LOG, count: 2 };
  const crRes = ibm.pulseCrafter(w, 8, 5, 8, true);
  assert.equal(crRes.crafted, true);
  assert.equal(crRes.output.id, BLOCK.OAK_PLANKS);
  assert.equal(crRes.output.count, 4);
  assert.equal(crRes.storedIn, 'chest');

  // Respawn Anchor explodes in Overworld when charged
  w.setBlock(12, 5, 12, BLOCK.RESPAWN_ANCHOR, true, false);
  assert.equal(interactRespawnAnchor(w, 12, 5, 12, BLOCK.GLOWSTONE).charges, 1);
  assert.equal(interactRespawnAnchor(w, 12, 5, 12, 0).action, 'exploded');

  // Conduit Prismarine frame activation (16+ prismarine blocks + water)
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) === 2 || Math.abs(dy) === 2) w.setBlock(8 + dx, 18 + dy, 8, BLOCK.PRISMARINE, true, false);
    }
  }
  w.setBlock(8, 18, 8, BLOCK.CONDUIT, true, false);
  w.setBlock(8, 19, 8, BLOCK.WATER, true, false);
  w.setBlock(8, 17, 8, BLOCK.WATER, true, false);
  const cond = evaluateConduitFrame(w, 8, 18, 8);
  assert.equal(cond.active, true, `Conduit should activate with 16 prismarine blocks (got ${cond.frameCount})`);

  // Fishing rod bite & reel
  const fish = new FishingSystem();
  w.setBlock(5, 5, 9, BLOCK.WATER, true, false);
  w.setBlock(5, 5, 10, BLOCK.WATER, true, false);
  fish.cast({ x: 5.5, y: 6.5, z: 5.5 }, { x: 0, y: -0.2, z: 1 }, w);
  fish.biteTimer = 0.05;
  assert.equal(fish.tick(0.1).event, 'bite');
  const catchRes = fish.reel(1, () => 0.02);
  assert.equal(catchRes.caught, true);
  assert.equal(catchRes.tier, 'treasure');

  // 5) 52 Advancements Tree
  assert.equal(ADVANCEMENTS.length, 52, 'Expected 52 Advancements in v1.0');
  const adv = new AdvancementTracker();
  assert.ok(adv.trigger('story_mine_diamond'));
  assert.equal(adv.has('story_mine_diamond'), true);
  assert.equal(adv.getProgress().total, 52);

  // 6) Creative WorldEdit (//pos1, //pos2, //set, //copy, //paste, //undo)
  const we = new WorldEditEngine();
  we.setPos1(1, 25, 1);
  we.setPos2(3, 27, 3);
  assert.equal(resolveBlockName('mud_bricks'), BLOCK.MUD_BRICKS);
  const weSet = we.set(w, BLOCK.MUD_BRICKS);
  assert.equal(weSet.changed, 27);
  assert.equal(w.getBlock(2, 26, 2), BLOCK.MUD_BRICKS);
  assert.equal(we.copy(w, 1, 25, 1).copied, 27);
  assert.equal(we.paste(w, 6, 25, 1).pasted, 27);
  assert.equal(w.getBlock(7, 26, 2), BLOCK.MUD_BRICKS);
  assert.equal(we.undo(w).ok, true);
  assert.equal(w.getBlock(7, 26, 2), BLOCK.AIR);

  // 7) New 1.0 Structures (Mineshaft, Igloo, Swamp Hut)
  const rngDet = () => 0.1;
  assert.equal(placeMineshaft(w, ch, 0, 0, 56, rngDet), true);
  assert.equal(placeIgloo(w, ch, 0, 0, 100, rngDet), true);
  assert.equal(placeSwampHut(w, ch, 0, 0, 110, rngDet), true);
});

await (async () => {
  const { DimensionManager } = await import('../js/dimensions.js');
  const { TrialSpawnerManager } = await import('../js/trails-trials.js');

  // 1) Real v0.5.2 save format migration (player.pos.y + worldData.dimensions.overworld + chests + deltas + trialSpawners)
  const oldDims = new DimensionManager({ seed: 421988, worldType: 'default' });
  const ow = oldDims.activeWorld;
  ow.ensureChunk(0, 0);
  ow.setBlock(4, 60, 4, BLOCK.CHEST, true, false);
  const chestSlots = ow.getOrCreateChest(4, 60, 4);
  chestSlots[0] = { id: ITEM.DIAMOND, count: 7 };
  ow.setBlock(5, 60, 4, BLOCK.OAK_PLANKS, true, false);

  const realV052Save = {
    id: 'w_real_052',
    name: 'Real 0.5.2 World',
    seed: 421988,
    mode: 'survival',
    worldType: 'default',
    schemaVersion: 1,
    player: { pos: { x: 4.5, y: 64, z: 4.5 }, yaw: 0, pitch: 0, mode: 'survival', health: 20, hunger: 20, air: 10, xp: 0, level: 0 },
    spawnPoint: { x: 4.5, y: 64, z: 4.5 },
    worldData: oldDims.exportAll(),
    trialSpawners: [['2,50,2', { x: 2, y: 50, z: 2, state: 'cooldown', ominous: false, cooldownUntil: Date.now() + 180000 }]],
  };

  const migrated = migrateWorldSave(realV052Save);
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.migrationApplied, true);
  assert.equal(migrated.migratedOffsetY, 38);
  assert.equal(migrated.player.pos.y, 102, 'player.pos.y must shift from 64 to 102');
  assert.equal(migrated.spawnPoint.y, 102, 'spawnPoint.y must shift from 64 to 102');
  assert.equal(migrated.worldData.dimensions.overworld.chests[0][0], '4,98,4', 'Chest coord key must shift from Y=60 to Y=98');
  assert.equal(migrated.worldData.dimensions.overworld.chests[0][1][0].count, 7, 'Chest contents must survive migration');
  assert.equal(migrated.trialSpawners[0][0], '2,88,2', 'Trial Spawner cooldown key must shift from Y=50 to Y=88');
  assert.equal(migrated.trialSpawners[0][1].y, 88);

  // Import migrated worldData into a fresh DimensionManager & verify block positions
  const loadedDims = new DimensionManager({ seed: 421988, worldType: 'default' });
  loadedDims.importAll(migrated.worldData);
  const loadedOw = loadedDims.activeWorld;
  loadedOw.ensureChunk(0, 0);
  assert.equal(loadedOw.getBlock(4, 98, 4), BLOCK.CHEST, 'Migrated chest block must exist at Y=98');
  assert.equal(loadedOw.getBlock(5, 98, 4), BLOCK.OAK_PLANKS, 'Migrated planks block must exist at Y=98');
  assert.equal(loadedOw.getOrCreateChest(4, 98, 4)[0].id, ITEM.DIAMOND);

  // Idempotency guard: running migrateWorldSave a second time must NOT double-shift
  const twice = migrateWorldSave(migrated);
  assert.equal(twice.player.pos.y, 102, 'Double migration must not shift Y again');

  // Nether active dimension: player.pos.y MUST NOT be shifted by Overworld +38
  const netherSave = { ...realV052Save, player: { pos: { x: 0, y: 40, z: 0 } }, worldData: { ...realV052Save.worldData, current: 'nether' } };
  const netherMig = migrateWorldSave(netherSave);
  assert.equal(netherMig.player.pos.y, 40, 'Nether player.pos.y must remain unchanged');

  // Flat legacy v3 worldData (no `dimensions` wrapper)
  const oldIdx = (60 << 8) | (3 << 4) | 2;
  const flatV3 = {
    id: 'w_flat_v3',
    seed: 123,
    worldType: 'default',
    player: { pos: { x: 2, y: 64, z: 3 } },
    worldData: { deltas: { '0,0': [[oldIdx, BLOCK.DIAMOND_BLOCK]] }, chests: [['2,60,3', [null]]] },
  };
  const flatMig = migrateWorldSave(flatV3);
  assert.equal(flatMig.player.pos.y, 102);
  assert.equal(flatMig.worldData.deltas['0,0'][0][0] >> 8, 98);
  assert.equal(flatMig.worldData.chests[0][0], '2,98,3');

  // 2) .mcneon import with seed=0 and seed=777 succeeds; invalid seeds reject
  const bytes0 = await exportWorldToMcNeon({ id: 'w_zero', name: 'Zero Seed', seed: 0, worldType: 'default', schemaVersion: 2 });
  const parsed0 = await importWorldFromMcNeon(bytes0);
  assert.equal(parsed0.seed, 0, '.mcneon import must accept numeric seed=0');

  const bytes777 = await exportWorldToMcNeon({ id: 'w_777', name: '777', seed: 777, worldType: 'default', schemaVersion: 2 });
  assert.equal((await importWorldFromMcNeon(bytes777)).seed, 777);

  for (const badSeed of [null, undefined, '', Number.NaN]) {
    const badBytes = await exportWorldToMcNeon({ id: 'w_bad', name: 'Bad', seed: badSeed, worldType: 'default', schemaVersion: 2 });
    await assert.rejects(() => importWorldFromMcNeon(badBytes), /Invalid \.mcneon archive/);
  }

  // 3) TrialSpawnerManager cooldown export/import round-trip (filters expired)
  const tsm = new TrialSpawnerManager(120_000);
  const t0 = 1_000_000;
  const act = tsm.activate(10, 88, 10, false, t0);
  assert.equal(act.status, 'started');
  for (let i = 0; i < act.mobs.length; i++) tsm.onMobKilled(act.spawnerKey, t0 + 100);
  const exportedCd = tsm.exportState(t0 + 200);
  assert.equal(exportedCd.length, 1);
  const tsm2 = new TrialSpawnerManager(120_000);
  tsm2.importState(exportedCd, t0 + 5000);
  assert.equal(tsm2.getState(10, 88, 10, t0 + 5000).state, 'cooldown');
  assert.equal(tsm2.activate(10, 88, 10, false, t0 + 5000).status, 'cooldown');
  const tsmExpired = new TrialSpawnerManager(120_000);
  tsmExpired.importState(exportedCd, t0 + 500_000);
  assert.equal(tsmExpired.getState(10, 88, 10, t0 + 500_000).state, 'idle');

  // 4) AdvancementTracker persistence + real trigger coverage check in main.js + ui.js
  const advA = new AdvancementTracker();
  advA.trigger('story_mine_diamond');
  advA.trigger('adv_vault');
  const savedAdv = advA.exportState();
  const advB = new AdvancementTracker();
  advB.importState(savedAdv);
  assert.equal(advB.has('story_mine_diamond'), true);
  assert.equal(advB.has('story_root'), true, 'Story tab root must auto-unlock when child triggers');
  assert.equal(advB.has('adv_vault'), true);
  assert.equal(advB.has('adv_root'), true, 'Adventure tab root must auto-unlock when grandchild triggers');

  const fsMod = await import('node:fs');
  const mainSrc = fsMod.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const uiSrc = fsMod.readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  const allTriggers = new Set(
    [...(mainSrc + '\n' + uiSrc).matchAll(/advancements\??\.trigger\(['"]([a-z0-9_]+)['"]\)/g)].map((m) => m[1])
  );
  assert.ok(allTriggers.size >= 48, `Expected >=48 direct advancement triggers, got ${allTriggers.size}`);
  assert.ok(mainSrc.includes('this.advancements.exportState()'), 'main.js must save advancements');
  assert.ok(mainSrc.includes('this.advancements.importState(data.advancements)'), 'main.js must load advancements');
  assert.ok(mainSrc.includes('this.trialSpawners.exportState()'), 'main.js must save trialSpawner cooldowns');
  assert.ok(mainSrc.includes('this.trialSpawners.importState(data.trialSpawners)'), 'main.js must load trialSpawner cooldowns');

  console.log(`  PASS: 1.0.1 Audit Fixes: real v0.5.2 migration, seed=0 .mcneon, TrialSpawner cooldown & ${allTriggers.size}/52 advancements`);
  passed++;
})();

// 30. Spawn Eggs (24), Creative Categories, Bedrock Auto-Jump & RU Item/Mob Localization
await (async () => {
  const { SPAWN_EGG_SPECS } = await import('../js/constants.js');
  const { isSpawnEgg, getSpawnEggMobType, getCreativeCategory, ITEM_DEFS } = await import('../js/blocks.js');
  const { setLanguage, getLocalizedItemName, getLocalizedMobName } = await import('../js/i18n.js');

  const eggIds = Object.keys(SPAWN_EGG_SPECS).map(Number);
  assert.equal(eggIds.length, 24, `Expected 24 spawn eggs, got ${eggIds.length}`);
  for (const eid of eggIds) {
    assert.equal(isSpawnEgg(eid), true);
    assert.ok(getSpawnEggMobType(eid), `Spawn egg ${eid} must map to a mob type`);
    assert.ok(ITEM_DEFS[eid], `ITEM_DEFS must include spawn egg ${eid}`);
    assert.equal(getCreativeCategory(eid), 'eggs');
  }
  assert.equal(getCreativeCategory(BLOCK.STONE), 'blocks');
  assert.equal(getCreativeCategory(ITEM.DIAMOND_SWORD), 'combat');
  assert.equal(getCreativeCategory(BLOCK.REDSTONE_LAMP), 'redstone');
  assert.equal(getCreativeCategory(ITEM.APPLE), 'nature');

  // Auto-Jump test: flat ground y=10 with a 1-block solid step at x=2, y=10
  const flatWorld = {
    getBlock(x, y, z) {
      if (y < 10) return BLOCK.STONE;
      if (x === 2 && y === 10 && z === 0) return BLOCK.STONE;
      return BLOCK.AIR;
    },
  };
  const makePlayer = () => ({
    pos: { x: 1.55, y: 10, z: 0.5 },
    vel: { x: 4.5, y: 0, z: 0 },
    yaw: -Math.PI / 2,
    pitch: 0,
    onGround: true,
    flying: false,
    mode: 'survival',
    hunger: 20,
    inWater: false,
    inLava: false,
  });

  const pAuto = makePlayer();
  const evAuto = stepPlayerPhysics(pAuto, { forward: 1, strafe: 0, jump: false, sneak: false, sprint: false, autoJump: true }, flatWorld, 0.05);
  assert.equal(evAuto.autoJumped, true, 'Auto-jump must trigger against a 1-block solid step with clear headroom');
  assert.ok(pAuto.vel.y > 6, 'Auto-jump must impart upward jump velocity');

  const pNoAuto = makePlayer();
  const evNoAuto = stepPlayerPhysics(pNoAuto, { forward: 1, strafe: 0, jump: false, sneak: false, sprint: false, autoJump: false }, flatWorld, 0.05);
  assert.ok(!evNoAuto.autoJumped, 'Auto-jump must NOT trigger when disabled');

  const pSneak = makePlayer();
  const evSneak = stepPlayerPhysics(pSneak, { forward: 1, strafe: 0, jump: false, sneak: true, sprint: false, autoJump: true }, flatWorld, 0.05);
  assert.ok(!evSneak.autoJumped, 'Auto-jump must NOT trigger while sneaking');

  // Blocked ceiling test: solid block at x=2, y=12 prevents auto-jump
  const lowCeilWorld = {
    getBlock(x, y, z) {
      if (y < 10) return BLOCK.STONE;
      if (x === 2 && (y === 10 || y === 12) && z === 0) return BLOCK.STONE;
      return BLOCK.AIR;
    },
  };
  const pCeil = makePlayer();
  const evCeil = stepPlayerPhysics(pCeil, { forward: 1, strafe: 0, jump: false, sneak: false, sprint: false, autoJump: true }, lowCeilWorld, 0.05);
  assert.ok(!evCeil.autoJumped, 'Auto-jump must NOT trigger when headroom above step is blocked');

  // RU & EN localization checks
  setLanguage('ru');
  assert.equal(getLocalizedItemName(ITEM.DIAMOND_SWORD, 'Diamond Sword'), 'Алмазный меч');
  assert.equal(getLocalizedItemName(BLOCK.CRAFTING_TABLE, 'Crafting Table'), 'Верстак');
  assert.equal(getLocalizedItemName(ITEM.SPAWN_EGG_CREEPER, 'Creeper Spawn Egg'), 'Яйцо призыва крипера');
  assert.equal(getLocalizedMobName('creeper'), 'Крипер');
  assert.equal(getLocalizedMobName('ender_dragon'), 'Дракон Края');
  setLanguage('en');
  assert.equal(getLocalizedItemName(ITEM.DIAMOND_SWORD, 'Diamond Sword'), 'Diamond Sword');

  console.log('  PASS: Spawn Eggs (24), Creative Categories, Bedrock Auto-Jump & RU Item/Mob Localization');
  passed++;
})();

test('Hardware tier auto-profile (Redmi Note 12/13, Mali-G52, Valhall, Xclipse 960, Flagship, Desktop) & off-thread GPU vertex packing', () => {
  // 1. Redmi Note 12 / 13 (Snapdragon 685 / Adreno 610 / WebGPU adreno-6xx)
  const redmi = detectHardwareProfile({
    isMobileUA: true,
    isCoarsePointer: true,
    deviceMemory: 4,
    hardwareConcurrency: 8,
    gpuRenderer: 'qualcomm adreno-6xx',
    backend: 'webgpu',
  });
  assert.equal(redmi.id, 'low');
  assert.equal(redmi.graphicsPreset, 'balanced');
  assert.equal(redmi.renderDistance, 5);
  assert.equal(redmi.smoothAO, false);
  assert.equal(redmi.unloadPadding, 1);
  assert.ok(redmi.worldWorkers <= 1 && redmi.meshWorkers <= 2, 'Budget phone must cap worker pool to avoid RAM bloat');

  // 2. Budget Galaxy A14 / Moto g87 (Mali-G52 & WebGPU arm valhall)
  const mali = detectHardwareProfile({
    isMobileUA: true,
    isCoarsePointer: true,
    deviceMemory: 6,
    hardwareConcurrency: 8,
    gpuRenderer: 'arm valhall',
    backend: 'webgpu',
  });
  assert.equal(mali.id, 'low');
  assert.equal(mali.renderDistance, 5);

  // 3. Flagship Galaxy S26 on WebGL2 (Samsung Xclipse 960) must NOT be demoted to low
  const s26 = detectHardwareProfile({
    isMobileUA: true,
    isCoarsePointer: true,
    deviceMemory: 8,
    hardwareConcurrency: 8,
    gpuRenderer: 'ANGLE (Samsung, Samsung Xclipse 960 on Vulkan)',
    backend: 'webgl2',
  });
  assert.equal(s26.id, 'high');

  // 4. Flagship Android (Adreno 829 / adreno-8xx WebGPU)
  const flagship = detectHardwareProfile({
    isMobileUA: true,
    isCoarsePointer: true,
    deviceMemory: 8,
    hardwareConcurrency: 8,
    gpuRenderer: 'qualcomm adreno-8xx',
    backend: 'webgpu',
  });
  assert.equal(flagship.id, 'high');
  assert.equal(flagship.graphicsPreset, 'vibrant');
  assert.equal(flagship.renderDistance, 12);

  // 5. Desktop discrete GPU
  const desktop = detectHardwareProfile({
    isMobileUA: false,
    isCoarsePointer: false,
    deviceMemory: 16,
    hardwareConcurrency: 12,
    gpuRenderer: 'NVIDIA GeForce RTX 4070',
    backend: 'webgpu',
  });
  assert.equal(desktop.id, 'ultra');
  assert.equal(desktop.renderDistance, 16);

  // 6. Explicit tier override (?tier=low)
  const forced = detectHardwareProfile({ tierOverride: 'low', deviceMemory: 32, hardwareConcurrency: 16 });
  assert.equal(forced.id, 'low');
  assert.equal(Object.keys(HARDWARE_TIERS).length, 4);

  // 7. Off-thread GPU vertex packing + bounding sphere + surface cave-culling (yStart=58)
  const w = new World({ seed: 1337, worldType: 'default' });
  w.ensureChunk(0, 0);
  const tileUV = () => ({ u0: 0, v0: 0, u1: 0.03125, v1: 0.03125, idx: 1 });
  const raw = buildChunkMeshData(w, 0, 0, tileUV, { smoothAO: true });
  assert.ok(raw.opaque && raw.opaque.idx.length > 0, 'Expected opaque geometry in chunk 0,0');
  const volSurf = packChunkVolume(w, 0, 0, 58);
  assert.equal(volSurf.yStart, 58);
  const surfRes = buildChunkMeshDataFromVolume(volSurf, { stone: { u0: 0, v0: 0, u1: 0.03125, v1: 0.03125, idx: 1 } }, { smoothAO: false });
  assert.ok((surfRes.opaque?.idx?.length || 0) < raw.opaque.idx.length, 'Surface cave-culling + flat greedy mode must significantly reduce triangles');

  const packed = packAccForGPU(raw.opaque);
  assert.equal(packed.gpuPacked, true);
  const vCount = raw.opaque.pos.length / 3;
  assert.equal(packed.normF.length, vCount * 3);
  assert.equal(packed.metaF.length, vCount * 4);
  assert.equal(packed.tileF.length, vCount);
  assert.equal(packed.sphere.length, 4);
  assert.ok(Number.isFinite(packed.sphere[3]) && packed.sphere[3] > 5, 'Bounding sphere radius must be valid');
  assert.equal(packAccForGPU(null), null);
});

console.log(`ALL_TESTS_PASSED: ${passed}/${passed}`);
