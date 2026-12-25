import { BIOME, BLOCK, CHUNK_HEIGHT, CHUNK_SIZE, ITEM, SEA_LEVEL } from './constants.js';

function setSafe(chunk, lx, y, lz, id) {
  if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE || y < 1 || y >= CHUNK_HEIGHT - 1) return;
  chunk.setBlock(lx, y, lz, id);
}

export function placeVillage(world, chunk, wx0, wz0, heights, rng) {
  const bx = 3;
  const bz = 3;
  const groundY = heights[bz * CHUNK_SIZE + bx];
  const biome = chunk.getBiomeAt(bx, bz);
  if (groundY < SEA_LEVEL + 2 || groundY > 48) return false;
  if (biome !== BIOME.PLAINS && biome !== BIOME.DESERT) return false;

  const desert = biome === BIOME.DESERT;
  const wall = desert ? BLOCK.SANDSTONE : BLOCK.OAK_PLANKS;
  const trim = desert ? BLOCK.CHISELED_SANDSTONE : BLOCK.OAK_LOG;
  const roof = desert ? BLOCK.SANDSTONE : BLOCK.COBBLESTONE;
  const path = desert ? BLOCK.SANDSTONE : BLOCK.GRAVEL;

  // 1. Cobble/Sandstone Foundation & House (5x5)
  for (let dz = 0; dz < 6; dz++) {
    for (let dx = 0; dx < 6; dx++) {
      // Fill beneath to avoid floating corners
      for (let fy = groundY - 3; fy <= groundY; fy++) {
        setSafe(chunk, bx + dx, fy, bz + dz, desert ? BLOCK.SANDSTONE : BLOCK.COBBLESTONE);
      }
      if (dx < 5 && dz < 5) {
        for (let dy = 1; dy <= 3; dy++) {
          const edge = dx === 0 || dx === 4 || dz === 0 || dz === 4;
          const corner = (dx === 0 || dx === 4) && (dz === 0 || dz === 4);
          if (edge) {
            if (dx === 2 && dz === 4 && dy === 1) setSafe(chunk, bx + dx, groundY + dy, bz + dz, BLOCK.OAK_DOOR_CLOSED);
            else if (dx === 2 && dz === 4 && dy === 2) setSafe(chunk, bx + dx, groundY + dy, bz + dz, BLOCK.AIR);
            else if (corner) setSafe(chunk, bx + dx, groundY + dy, bz + dz, trim);
            else if (dy === 2 && (dx === 2 || dz === 2)) setSafe(chunk, bx + dx, groundY + dy, bz + dz, BLOCK.GLASS);
            else setSafe(chunk, bx + dx, groundY + dy, bz + dz, wall);
          } else {
            setSafe(chunk, bx + dx, groundY + dy, bz + dz, BLOCK.AIR);
          }
        }
        setSafe(chunk, bx + dx, groundY + 4, bz + dz, roof);
      }
    }
  }
  setSafe(chunk, bx + 1, groundY + 1, bz + 1, BLOCK.BED);
  setSafe(chunk, bx + 3, groundY + 1, bz + 1, BLOCK.CHEST);
  setSafe(chunk, bx + 2, groundY + 2, bz + 1, BLOCK.LANTERN);
  setSafe(chunk, bx + 1, groundY + 1, bz + 2, BLOCK.CRAFTING_TABLE);
  const chest = world.getOrCreateChest(wx0 + bx + 3, groundY + 1, wz0 + bz + 1);
  chest[0] = { id: ITEM.BREAD, count: 5 };
  chest[1] = { id: ITEM.EMERALD, count: 2 + Math.floor(rng() * 3) };
  chest[2] = { id: ITEM.WHEAT_SEEDS, count: 8 };
  chest[3] = { id: ITEM.IRON_INGOT, count: 3 };
  chest[4] = { id: ITEM.WOOD_HOE, count: 1, durability: 59 };

  // 2. Path leading south + irrigated Wheat Farm plot
  for (let i = 0; i < 6; i++) setSafe(chunk, bx + 2, groundY, bz + 5 + i, path);
  const fx = 9;
  const fz = 3;
  for (let dz = 0; dz < 6; dz++) {
    for (let dx = 0; dx < 5; dx++) {
      for (let fy = groundY - 2; fy < groundY; fy++) setSafe(chunk, fx + dx, fy, fz + dz, BLOCK.DIRT);
      if (dx === 2 && dz >= 1 && dz <= 4) {
        setSafe(chunk, fx + dx, groundY, fz + dz, BLOCK.WATER);
        setSafe(chunk, fx + dx, groundY + 1, fz + dz, BLOCK.AIR);
      } else if (dx === 0 || dx === 4 || dz === 0 || dz === 5) {
        setSafe(chunk, fx + dx, groundY, fz + dz, trim);
        setSafe(chunk, fx + dx, groundY + 1, fz + dz, BLOCK.AIR);
      } else {
        setSafe(chunk, fx + dx, groundY, fz + dz, BLOCK.FARMLAND_WET);
        setSafe(chunk, fx + dx, groundY + 1, fz + dz, rng() < 0.55 ? BLOCK.WHEAT_3 : BLOCK.WHEAT_2);
      }
    }
  }

  chunk.structureSpawns.push({ type: 'villager', x: wx0 + bx + 2.5, y: groundY + 1, z: wz0 + bz + 6.5 });
  chunk.structureSpawns.push({ type: 'villager', x: wx0 + fx + 2.5, y: groundY + 1, z: wz0 + fz + 6.5 });
  if (rng() < 0.55) {
    chunk.structureSpawns.push({ type: 'iron_golem', x: wx0 + bx + 6.5, y: groundY + 1, z: wz0 + bz + 8.5 });
  }
  return true;
}

export function placeDesertTemple(world, chunk, wx0, wz0, groundY, rng) {
  if (groundY < SEA_LEVEL + 4 || groundY > 48) return false;
  const x0 = 2, z0 = 2;
  const size = 11;

  // Stepped sandstone pyramid + iconic orange & blue wool stripes
  for (let layer = 0; layer <= 5; layer++) {
    const pad = layer;
    for (let dz = pad; dz < size - pad; dz++) {
      for (let dx = pad; dx < size - pad; dx++) {
        const edge = dx === pad || dz === pad || dx === size - pad - 1 || dz === size - pad - 1;
        let b = BLOCK.SANDSTONE;
        if (layer === 0 && (dx === 5 || dz === 5)) b = BLOCK.CHISELED_SANDSTONE;
        else if (layer === 2 && edge && (dx === 5 || dz === 5)) b = BLOCK.WOOL_ORANGE;
        else if (layer === 4 && dx === 5 && dz === 5) b = BLOCK.WOOL_BLUE;
        if (layer === 0) {
          for (let fy = groundY - 3; fy <= groundY; fy++) setSafe(chunk, x0 + dx, fy, z0 + dz, BLOCK.SANDSTONE);
        } else if (edge || layer === 5) {
          setSafe(chunk, x0 + dx, groundY + layer, z0 + dz, b);
        } else {
          setSafe(chunk, x0 + dx, groundY + layer, z0 + dz, BLOCK.AIR);
        }
      }
    }
  }
  // Entrance doorway
  setSafe(chunk, x0 + 5, groundY + 1, z0 + size - 1, BLOCK.AIR);
  setSafe(chunk, x0 + 5, groundY + 2, z0 + size - 1, BLOCK.AIR);
  setSafe(chunk, x0 + 5, groundY, z0 + 5, BLOCK.WOOL_BLUE);

  // Hidden treasure shaft below center with TNT trap + 4 loot chests!
  const ty = Math.max(8, groundY - 7);
  for (let y = ty; y < groundY; y++) {
    for (let dz = 3; dz <= 7; dz++) {
      for (let dx = 3; dx <= 7; dx++) {
        const wall = dx === 3 || dx === 7 || dz === 3 || dz === 7 || y === ty;
        setSafe(chunk, x0 + dx, y, z0 + dz, wall ? BLOCK.SANDSTONE : BLOCK.AIR);
      }
    }
  }
  setSafe(chunk, x0 + 5, ty + 1, z0 + 5, BLOCK.PRESSURE_PLATE);
  setSafe(chunk, x0 + 5, ty, z0 + 5, BLOCK.TNT);
  setSafe(chunk, x0 + 4, ty, z0 + 5, BLOCK.TNT);
  setSafe(chunk, x0 + 6, ty, z0 + 5, BLOCK.TNT);

  const chestOffsets = [[5, 4], [5, 6], [4, 5], [6, 5]];
  for (const [cdx, cdz] of chestOffsets) {
    setSafe(chunk, x0 + cdx, ty + 1, z0 + cdz, BLOCK.CHEST);
    const chest = world.getOrCreateChest(wx0 + x0 + cdx, ty + 1, wz0 + z0 + cdz);
    chest[0] = { id: ITEM.DIAMOND, count: 1 + Math.floor(rng() * 2) };
    chest[1] = { id: ITEM.GOLD_INGOT, count: 3 + Math.floor(rng() * 4) };
    chest[2] = { id: ITEM.GOLDEN_APPLE, count: 1 };
    chest[3] = { id: ITEM.ENDER_PEARL, count: 1 + Math.floor(rng() * 2) };
    chest[4] = { id: ITEM.LAPIS_LAZULI, count: 4 };
    chest[5] = { id: ITEM.BONE, count: 4 };
  }
  return true;
}

export function placeDungeon(world, chunk, wx0, wz0, rng) {
  const x0 = 4, z0 = 4;
  const y0 = 11 + Math.floor(rng() * 10);
  for (let dy = 0; dy <= 4; dy++) {
    for (let dz = 0; dz < 7; dz++) {
      for (let dx = 0; dx < 7; dx++) {
        const isFloor = dy === 0;
        const isWall = dy === 4 || dx === 0 || dx === 6 || dz === 0 || dz === 6;
        if (isFloor) setSafe(chunk, x0 + dx, y0 + dy, z0 + dz, rng() < 0.55 ? BLOCK.MOSSY_COBBLESTONE : BLOCK.COBBLESTONE);
        else if (isWall) setSafe(chunk, x0 + dx, y0 + dy, z0 + dz, rng() < 0.35 ? BLOCK.MOSSY_COBBLESTONE : BLOCK.COBBLESTONE);
        else setSafe(chunk, x0 + dx, y0 + dy, z0 + dz, BLOCK.AIR);
      }
    }
  }
  setSafe(chunk, x0 + 3, y0 + 1, z0 + 3, BLOCK.SPAWNER);
  setSafe(chunk, x0 + 1, y0 + 1, z0 + 1, BLOCK.CHEST);
  setSafe(chunk, x0 + 5, y0 + 1, z0 + 5, BLOCK.CHEST);
  for (const [cx, cz] of [[1, 1], [5, 5]]) {
    const chest = world.getOrCreateChest(wx0 + x0 + cx, y0 + 1, wz0 + z0 + cz);
    chest[0] = { id: ITEM.IRON_INGOT, count: 3 + Math.floor(rng() * 4) };
    chest[1] = { id: ITEM.ARROW, count: 8 + Math.floor(rng() * 8) };
    chest[2] = { id: ITEM.REDSTONE, count: 6 };
    chest[3] = { id: ITEM.BREAD, count: 3 };
    chest[4] = { id: ITEM.LAPIS_LAZULI, count: 4 };
    if (rng() < 0.4) chest[5] = { id: ITEM.GOLDEN_APPLE, count: 1 };
  }
  return true;
}

export function placeRuinedPortal(world, chunk, wx0, wz0, groundY, rng) {
  if (groundY < SEA_LEVEL + 1 || groundY > 56) return false;
  const x0 = 5, z0 = 6;
  // Netherrack + Magma base
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -1; dx <= 4; dx++) {
      if (Math.random() < 0.25 && rng() < 0.5) continue;
      setSafe(chunk, x0 + dx, groundY, z0 + dz, rng() < 0.22 ? BLOCK.MAGMA_BLOCK : BLOCK.NETHERRACK);
    }
  }
  // Partial Obsidian portal frame (4x5)
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 4; x++) {
      const edge = x === 0 || x === 3 || y === 0 || y === 4;
      if (!edge) { setSafe(chunk, x0 + x, groundY + 1 + y, z0, BLOCK.AIR); continue; }
      if (y === 4 && x === 3) continue; // broken corner
      if (y === 3 && x === 3) continue;
      setSafe(chunk, x0 + x, groundY + 1 + y, z0, BLOCK.OBSIDIAN);
    }
  }
  setSafe(chunk, x0 + 2, groundY + 5, z0, BLOCK.GOLD_BLOCK);
  setSafe(chunk, x0 + 1, groundY + 1, z0 + 2, BLOCK.CHEST);
  const chest = world.getOrCreateChest(wx0 + x0 + 1, groundY + 1, wz0 + z0 + 2);
  chest[0] = { id: ITEM.FLINT_AND_STEEL, count: 1, durability: 64 };
  chest[1] = { id: BLOCK.OBSIDIAN, count: 3 };
  chest[2] = { id: ITEM.GOLD_INGOT, count: 4 };
  chest[3] = { id: ITEM.GOLDEN_APPLE, count: 1 };
  return true;
}

export function placeStrongholdPortalRoom(world, chunk, wx0, wz0) {
  // Deterministic room at chunk (6, -5), centered at local (8, 14, 8)
  const y0 = 13;
  for (let dy = 0; dy <= 7; dy++) {
    for (let dz = 2; dz <= 14; dz++) {
      for (let dx = 2; dx <= 14; dx++) {
        const edge = dy === 0 || dy === 7 || dx === 2 || dx === 14 || dz === 2 || dz === 14;
        setSafe(chunk, dx, y0 + dy, dz, edge ? BLOCK.MOSSY_COBBLESTONE : BLOCK.AIR);
      }
    }
  }
  // Elevated platform + Lava moat
  for (let dz = 5; dz <= 11; dz++) {
    for (let dx = 5; dx <= 11; dx++) {
      const inner = dx >= 7 && dx <= 9 && dz >= 7 && dz <= 9;
      if (inner) setSafe(chunk, dx, y0 + 1, dz, BLOCK.LAVA);
      else setSafe(chunk, dx, y0 + 1, dz, BLOCK.STONE);
    }
  }
  // 12-block End Portal Frame ring around (7..9, 7..9)
  const ring = [
    [7, 6], [8, 6], [9, 6],
    [7, 10], [8, 10], [9, 10],
    [6, 7], [6, 8], [6, 9],
    [10, 7], [10, 8], [10, 9],
  ];
  ring.forEach(([lx, lz], i) => {
    setSafe(chunk, lx, y0 + 2, lz, i < 3 ? BLOCK.END_PORTAL_FRAME_EYE : BLOCK.END_PORTAL_FRAME);
  });
  // Torches + loot chest
  setSafe(chunk, 4, y0 + 3, 4, BLOCK.TORCH);
  setSafe(chunk, 12, y0 + 3, 4, BLOCK.TORCH);
  setSafe(chunk, 4, y0 + 3, 12, BLOCK.TORCH);
  setSafe(chunk, 12, y0 + 3, 12, BLOCK.TORCH);
  setSafe(chunk, 3, y0 + 1, 8, BLOCK.CHEST);
  const chest = world.getOrCreateChest(wx0 + 3, y0 + 1, wz0 + 8);
  chest[0] = { id: ITEM.EYE_OF_ENDER, count: 4 };
  chest[1] = { id: ITEM.ENDER_PEARL, count: 4 };
  chest[2] = { id: ITEM.DIAMOND, count: 2 };
  chest[3] = { id: ITEM.BOOK, count: 3 };
}

export function placeNetherFortress(world, chunk, wx0, wz0, rng) {
  const y0 = 32;
  // Nether Brick bridge + support pillars down to lava sea
  for (let dz = 1; dz <= 14; dz++) {
    for (let dx = 5; dx <= 10; dx++) {
      setSafe(chunk, dx, y0, dz, BLOCK.NETHER_BRICKS);
      for (let dy = 1; dy <= 4; dy++) setSafe(chunk, dx, y0 + dy, dz, BLOCK.AIR);
      if (dx === 5 || dx === 10) setSafe(chunk, dx, y0 + 1, dz, BLOCK.OAK_FENCE);
    }
  }
  for (const [px, pz] of [[5, 2], [10, 2], [5, 13], [10, 13]]) {
    for (let y = 16; y < y0; y++) setSafe(chunk, px, y, pz, BLOCK.NETHER_BRICKS);
  }
  // Soul Sand + Nether Wart patch + Blaze Spawner + loot Chest
  setSafe(chunk, 7, y0, 7, BLOCK.SOUL_SAND);
  setSafe(chunk, 8, y0, 7, BLOCK.SOUL_SAND);
  setSafe(chunk, 7, y0 + 1, 7, BLOCK.NETHER_WART_BLOCK);
  setSafe(chunk, 8, y0 + 1, 7, BLOCK.NETHER_WART_BLOCK);
  setSafe(chunk, 7, y0 + 1, 11, BLOCK.SPAWNER);
  setSafe(chunk, 8, y0 + 1, 3, BLOCK.CHEST);
  const chest = world.getOrCreateChest(wx0 + 8, y0 + 1, wz0 + 3);
  chest[0] = { id: ITEM.BLAZE_ROD, count: 2 + Math.floor(rng() * 3) };
  chest[1] = { id: ITEM.NETHER_WART, count: 6 };
  chest[2] = { id: ITEM.GOLD_INGOT, count: 5 };
  chest[3] = { id: ITEM.DIAMOND, count: 2 };
  chest[4] = { id: BLOCK.OBSIDIAN, count: 4 };
  chest[5] = { id: ITEM.NETHERITE_UPGRADE, count: 1 };
  if (rng() < 0.45) chest[6] = { id: BLOCK.WITHER_SKULL, count: 1 };
  chunk.structureSpawns.push({ type: 'blaze', x: wx0 + 7.5, y: y0 + 2, z: wz0 + 11.5 });
  chunk.structureSpawns.push({ type: 'piglin', x: wx0 + 7.5, y: y0 + 1, z: wz0 + 5.5 });
  chunk.structureSpawns.push({ type: 'wither_skeleton', x: wx0 + 6.5, y: y0 + 1, z: wz0 + 9.5 });
  chunk.structureSpawns.push({ type: 'wither_skeleton', x: wx0 + 8.5, y: y0 + 1, z: wz0 + 6.5 });
}

export function generateEndIslandChunk(world, chunk, cx, cz, rng) {
  const wx0 = cx * CHUNK_SIZE;
  const wz0 = cz * CHUNK_SIZE;
  const R = 36;

  for (let lz = 0; lz < CHUNK_SIZE; lz++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const wx = wx0 + lx;
      const wz = wz0 + lz;
      chunk.biomes[lz * CHUNK_SIZE + lx] = BIOME.PLAINS;
      const dist = Math.hypot(wx, wz);
      if (dist <= R) {
        const edge = Math.max(0, 1 - dist / R);
        const topY = 44 + Math.round(Math.sqrt(edge) * 3 + Math.sin(wx * 0.14) * Math.cos(wz * 0.14) * 1.4);
        const botY = 34 + Math.round((1 - edge) * 9);
        for (let y = botY; y <= topY; y++) {
          chunk.setBlock(lx, y, lz, BLOCK.END_STONE);
        }
      }
    }
  }

  // Obsidian Pillars (8 around radius 22)
  if (!world.endPillarsInit) {
    world.endPillarsInit = true;
    world.endCrystals = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const px = Math.round(Math.cos(ang) * 22);
      const pz = Math.round(Math.sin(ang) * 22);
      const top = 56 + (i % 3) * 5;
      world.endCrystals.push({ id: i, x: px + 0.5, y: top + 1.5, z: pz + 0.5, alive: true });
    }
  }

  for (const pillar of world.endCrystals) {
    const px = Math.floor(pillar.x);
    const pz = Math.floor(pillar.z);
    const topY = Math.floor(pillar.y - 1);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const wx = px + dx;
        const wz = pz + dz;
        if (Math.floor(wx / 16) !== cx || Math.floor(wz / 16) !== cz) continue;
        const lx = ((wx % 16) + 16) % 16;
        const lz = ((wz % 16) + 16) % 16;
        for (let y = 38; y <= topY; y++) {
          chunk.setBlock(lx, y, lz, BLOCK.OBSIDIAN);
        }
      }
    }
    if (Math.floor(px / 16) === cx && Math.floor(pz / 16) === cz) {
      chunk.setBlock(((px % 16) + 16) % 16, topY, ((pz % 16) + 16) % 16, BLOCK.BEDROCK);
    }
  }

  // Central exit bedrock fountain at (0, 47, 0)
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.floor(dx / 16) !== cx || Math.floor(dz / 16) !== cz) continue;
      const lx = ((dx % 16) + 16) % 16;
      const lz = ((dz % 16) + 16) % 16;
      const dist = Math.hypot(dx, dz);
      if (dist <= 2.4) chunk.setBlock(lx, 46, lz, BLOCK.BEDROCK);
      if (dist >= 1.8 && dist <= 2.4) chunk.setBlock(lx, 47, lz, BLOCK.BEDROCK);
      if (dx === 0 && dz === 0) {
        for (let y = 47; y <= 50; y++) chunk.setBlock(lx, y, lz, BLOCK.BEDROCK);
      }
    }
  }

  // Ambient Endermen on main island
  if (Math.abs(cx) <= 2 && Math.abs(cz) <= 2 && rng() < 0.55) {
    const sx = wx0 + 8;
    const sz = wz0 + 8;
    if (Math.hypot(sx, sz) < R - 4 && Math.hypot(sx, sz) > 6) {
      chunk.structureSpawns.push({ type: 'enderman', x: sx + 0.5, y: 48, z: sz + 0.5 });
    }
  }

  // Outer End Islands (distance > 110) + guaranteed End City & End Ship at (200..222, 48..70, -4..22)
  const islandDist = (wx, wz, icx, icz, ir) => {
    const d = Math.hypot(wx - icx, wz - icz);
    if (d > ir) return null;
    const edge = Math.max(0, 1 - d / ir);
    const topY = 46 + Math.round(Math.sqrt(edge) * 2);
    const botY = 39 + Math.round((1 - edge) * 6);
    return { topY, botY };
  };

  for (let lz = 0; lz < CHUNK_SIZE; lz++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const wx = wx0 + lx;
      const wz = wz0 + lz;
      const dist0 = Math.hypot(wx, wz);
      if (dist0 <= 110) continue;

      let shape = islandDist(wx, wz, 208, 2, 22);
      if (!shape) {
        const cellX = Math.floor(wx / 64);
        const cellZ = Math.floor(wz / 64);
        const cellHash = Math.abs(Math.imul(cellX, 73856093) ^ Math.imul(cellZ, 19349663));
        if ((cellHash % 3) === 0) {
          const icx = cellX * 64 + 32 + ((cellHash >> 3) % 16) - 8;
          const icz = cellZ * 64 + 32 + ((cellHash >> 7) % 16) - 8;
          shape = islandDist(wx, wz, icx, icz, 11 + (cellHash % 6));
        }
      }
      if (shape) {
        for (let y = shape.botY; y <= shape.topY; y++) {
          chunk.setBlock(lx, y, lz, BLOCK.END_STONE);
        }
      }
    }
  }

  const placeW = (wx, y, wz, id) => {
    if (Math.floor(wx / 16) !== cx || Math.floor(wz / 16) !== cz) return;
    setSafe(chunk, ((wx % 16) + 16) % 16, y, ((wz % 16) + 16) % 16, id);
  };

  // Return End Gateway at (200, 51, 0)
  for (let dy = -1; dy <= 1; dy++) {
    if (dy === 0) placeW(200, 51, 0, BLOCK.END_GATEWAY);
    else placeW(200, 51 + dy, 0, BLOCK.BEDROCK);
  }
  placeW(200, 48, 0, BLOCK.END_STONE_BRICKS);

  // End City Tower & Treasury centered around (214, 48, 0)
  for (let y = 48; y <= 62; y++) {
    const isFloor = y === 48 || y === 55 || y === 62;
    const isWall = !isFloor;
    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
        const corner = Math.abs(dx) === 4 && Math.abs(dz) === 4;
        if (isFloor) {
          placeW(214 + dx, y, dz, edge ? BLOCK.PURPUR_BLOCK : BLOCK.END_STONE_BRICKS);
        } else if (isWall && edge) {
          if (y === 49 && dz === -4 && Math.abs(dx) <= 1) placeW(214 + dx, y, dz, BLOCK.AIR);
          else if (y === 50 && dz === -4 && Math.abs(dx) <= 1) placeW(214 + dx, y, dz, BLOCK.AIR);
          else if (corner) placeW(214 + dx, y, dz, BLOCK.PURPUR_BLOCK);
          else if ((y === 52 || y === 58) && (dx === 0 || dz === 0)) placeW(214 + dx, y, dz, BLOCK.END_ROD);
          else placeW(214 + dx, y, dz, BLOCK.END_STONE_BRICKS);
        } else {
          placeW(214 + dx, y, dz, BLOCK.AIR);
        }
      }
    }
  }
  // End City rooftop battlements & rods
  for (let dz = -4; dz <= 4; dz++) {
    for (let dx = -4; dx <= 4; dx++) {
      if ((Math.abs(dx) === 4 || Math.abs(dz) === 4) && ((dx + dz) & 1) === 0) {
        placeW(214 + dx, 63, dz, BLOCK.PURPUR_BLOCK);
      }
    }
  }
  placeW(210, 64, -4, BLOCK.END_ROD);
  placeW(218, 64, -4, BLOCK.END_ROD);
  placeW(210, 64, 4, BLOCK.END_ROD);
  placeW(218, 64, 4, BLOCK.END_ROD);

  // Treasury Chests (placed only when chunk owns those coords)
  if (Math.floor(214 / 16) === cx && Math.floor(2 / 16) === cz) {
    placeW(214, 49, 2, BLOCK.CHEST);
    const c1 = world.getOrCreateChest(214, 49, 2);
    c1[0] = { id: ITEM.DIAMOND_SWORD, count: 1, durability: 1561, enchants: { sharpness: 3, unbreaking: 2 } };
    c1[1] = { id: ITEM.GOLDEN_APPLE, count: 3 };
    c1[2] = { id: ITEM.EMERALD, count: 8 };
    c1[3] = { id: ITEM.NETHERITE_UPGRADE, count: 1 };
    c1[4] = { id: ITEM.TOTEM_OF_UNDYING, count: 1 };
    placeW(214, 56, 2, BLOCK.CHEST);
    const c2 = world.getOrCreateChest(214, 56, 2);
    c2[0] = { id: ITEM.DIAMOND_CHESTPLATE, count: 1, durability: 528, enchants: { protection: 3 } };
    c2[1] = { id: ITEM.SHULKER_SHELL, count: 4 };
    c2[2] = { id: ITEM.ENDER_PEARL, count: 6 };
    c2[3] = { id: ITEM.DIAMOND, count: 5 };
    chunk.structureSpawns.push({ type: 'shulker', x: 211.5, y: 49, z: -2.5 });
    chunk.structureSpawns.push({ type: 'shulker', x: 217.5, y: 56, z: -2.5 });
    chunk.structureSpawns.push({ type: 'shulker', x: 214.5, y: 63, z: 0.5 });
  }

  // Floating End Ship centered at (214, 60, 14) with Elytra Chest & Brewing Stand
  for (let dz = -5; dz <= 5; dz++) {
    const hw = Math.abs(dz) >= 4 ? 1 : (Math.abs(dz) === 3 ? 2 : 3);
    for (let dx = -hw; dx <= hw; dx++) {
      const edge = Math.abs(dx) === hw || Math.abs(dz) === 5;
      placeW(214 + dx, 60, 14 + dz, edge ? BLOCK.OBSIDIAN : BLOCK.PURPUR_BLOCK);
      if (edge) placeW(214 + dx, 61, 14 + dz, BLOCK.PURPUR_BLOCK);
      else placeW(214 + dx, 61, 14 + dz, BLOCK.AIR);
    }
  }
  for (let y = 61; y <= 67; y++) placeW(214, y, 14, BLOCK.END_ROD);
  placeW(213, 62, 12, BLOCK.BREWING_STAND);
  if (Math.floor(214 / 16) === cx && Math.floor(16 / 16) === cz) {
    placeW(214, 61, 16, BLOCK.CHEST);
    const shipChest = world.getOrCreateChest(214, 61, 16);
    shipChest[0] = { id: ITEM.ELYTRA, count: 1, durability: 432 };
    shipChest[1] = { id: ITEM.FIREWORK_ROCKET, count: 16 };
    shipChest[2] = { id: ITEM.SHULKER_SHELL, count: 2 };
    shipChest[3] = { id: ITEM.TOTEM_OF_UNDYING, count: 1 };
    chunk.structureSpawns.push({ type: 'shulker', x: 214.5, y: 61, z: 10.5 });
  }
}
