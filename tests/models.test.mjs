import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const MODELS_DIR = path.resolve('assets/models');

const EXPECTED = {
  pig: {
    pivots: ['Body', 'HeadPivot', 'LegFLPivot', 'LegFRPivot', 'LegBLPivot', 'LegBRPivot'],
    minH: 0.78, maxH: 1.15, images: 1,
  },
  cow: {
    pivots: ['Body', 'HeadPivot', 'LegFLPivot', 'LegFRPivot', 'LegBLPivot', 'LegBRPivot'],
    minH: 1.25, maxH: 1.65, images: 1,
  },
  sheep: {
    pivots: ['Body', 'HeadPivot', 'LegFLPivot', 'LegFRPivot', 'LegBLPivot', 'LegBRPivot'],
    minH: 1.15, maxH: 1.55, images: 1,
  },
  chicken: {
    pivots: ['Body', 'HeadPivot', 'WingLPivot', 'WingRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 0.65, maxH: 1.05, images: 1,
  },
  zombie: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 1.85, maxH: 2.15, images: 1,
  },
  skeleton: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'Bow', 'LegLPivot', 'LegRPivot'],
    minH: 1.85, maxH: 2.15, images: 1,
  },
  creeper: {
    pivots: ['Torso', 'HeadPivot', 'LegFLPivot', 'LegFRPivot', 'LegBLPivot', 'LegBRPivot'],
    minH: 1.55, maxH: 1.80, images: 1,
  },
  spider: {
    pivots: [
      'Body', 'HeadPivot',
      'LegL0Pivot', 'LegL1Pivot', 'LegL2Pivot', 'LegL3Pivot',
      'LegR0Pivot', 'LegR1Pivot', 'LegR2Pivot', 'LegR3Pivot',
    ],
    minH: 0.65, maxH: 1.00, images: 2, requireEmissive: true,
  },
  player: {
    pivots: ['BodyRoot', 'Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'HeldAnchor', 'LegLPivot', 'LegRPivot'],
    minH: 1.90, maxH: 2.15, images: 1,
  },
  wolf: {
    pivots: ['Body', 'HeadPivot', 'TailPivot', 'LegFLPivot', 'LegFRPivot', 'LegBLPivot', 'LegBRPivot'],
    minH: 0.72, maxH: 1.00, images: 1,
  },
  villager: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 1.85, maxH: 2.15, images: 1,
  },
  enderman: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 2.65, maxH: 3.10, images: 2, requireEmissive: true,
  },
  slime: {
    pivots: ['Body', 'HeadPivot'],
    minH: 0.70, maxH: 1.05, images: 1,
  },
  fox: {
    pivots: ['Body', 'HeadPivot', 'TailPivot', 'LegFLPivot', 'LegFRPivot', 'LegBLPivot', 'LegBRPivot'],
    minH: 0.52, maxH: 0.85, images: 1,
  },
  iron_golem: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 2.50, maxH: 2.95, images: 2, requireEmissive: true,
  },
  blaze: {
    pivots: ['HeadPivot', 'Body', 'Rod0', 'Rod1', 'Rod2', 'Rod3', 'Rod4', 'Rod5', 'Rod6', 'Rod7'],
    minH: 1.20, maxH: 1.95, images: 2, requireEmissive: true, allowFloating: true,
  },
  ghast: {
    pivots: ['Body', 'Tentacle0', 'Tentacle4', 'Tentacle8'],
    minH: 3.20, maxH: 4.20, images: 1,
  },
  piglin: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 1.85, maxH: 2.15, images: 1,
  },
  piglin_brute: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 1.85, maxH: 2.15, images: 1,
  },
  wither_skeleton: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 2.25, maxH: 2.60, images: 1,
  },
  shulker: {
    pivots: ['Body', 'HeadPivot', 'LidPivot'],
    minH: 0.90, maxH: 1.20, images: 1,
  },
  axolotl: {
    pivots: ['Body', 'HeadPivot', 'TailPivot', 'LegFLPivot', 'LegFRPivot', 'LegBLPivot', 'LegBRPivot'],
    minH: 0.40, maxH: 0.70, images: 1,
  },
  drowned: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'Trident', 'LegLPivot', 'LegRPivot'],
    minH: 1.85, maxH: 2.15, images: 2, requireEmissive: true,
  },
  squid: {
    pivots: ['Body', 'Tentacle0', 'Tentacle3', 'Tentacle7'],
    minH: 1.60, maxH: 2.15, images: 1,
  },
  dolphin: {
    pivots: ['Body', 'TailPivot'],
    minH: 0.45, maxH: 0.95, images: 1, allowFloating: true,
  },
  guardian: {
    pivots: ['Body', 'TailPivot'],
    minH: 0.85, maxH: 1.50, images: 2, requireEmissive: true, allowFloating: true,
  },
  elder_guardian: {
    pivots: ['Body', 'TailPivot'],
    minH: 1.60, maxH: 2.60, images: 2, requireEmissive: true, allowFloating: true,
  },
  ender_dragon: {
    pivots: ['Body', 'HeadPivot', 'JawPivot', 'WingLPivot', 'WingRPivot', 'Tail0', 'Tail4'],
    minH: 2.00, maxH: 3.50, images: 2, requireEmissive: true,
  },
  wither: {
    pivots: ['Body', 'HeadMainPivot', 'HeadLPivot', 'HeadRPivot'],
    minH: 2.80, maxH: 3.60, images: 2, requireEmissive: true,
  },
  warden: {
    pivots: ['Torso', 'Heart', 'HeadPivot', 'TendrilLPivot', 'TendrilRPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 2.70, maxH: 3.40, images: 2, requireEmissive: true,
  },
  // 0.5 pre-release Tricky Trials, Illagers, Horses & Pale Garden
  breeze: {
    pivots: ['HeadPivot', 'Body', 'Rod0', 'Rod1', 'Rod2', 'Rod3'],
    minH: 1.20, maxH: 1.95, images: 2, requireEmissive: true, allowFloating: true,
  },
  pillager: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'Crossbow', 'LegLPivot', 'LegRPivot'],
    minH: 1.85, maxH: 2.25, images: 1,
  },
  vindicator: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'IronAxe', 'LegLPivot', 'LegRPivot'],
    minH: 1.85, maxH: 2.25, images: 1,
  },
  evoker: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 1.85, maxH: 2.25, images: 1,
  },
  horse: {
    pivots: ['Body', 'Saddle', 'HeadPivot', 'TailPivot', 'LegFLPivot', 'LegFRPivot', 'LegBLPivot', 'LegBRPivot'],
    minH: 1.55, maxH: 2.25, images: 1,
  },
  creaking: {
    pivots: ['Torso', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 2.55, maxH: 3.10, images: 2, requireEmissive: true,
  },
  // 1.0 Flagship 12 New PBR GLB Models (48 Total)
  witch: {
    pivots: ['Body', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 2.15, maxH: 2.95, images: 2, requireEmissive: true,
  },
  ravager: {
    pivots: ['Body', 'HeadPivot', 'Leg0Pivot', 'Leg1Pivot', 'Leg2Pivot', 'Leg3Pivot'],
    minH: 1.75, maxH: 2.45, images: 2, requireEmissive: true,
  },
  strider: {
    pivots: ['Body', 'LegLPivot', 'LegRPivot'],
    minH: 1.40, maxH: 2.05, images: 1,
  },
  hoglin: {
    pivots: ['Body', 'HeadPivot', 'Leg0Pivot', 'Leg1Pivot', 'Leg2Pivot', 'Leg3Pivot'],
    minH: 1.15, maxH: 1.85, images: 1,
  },
  cat: {
    pivots: ['Body', 'HeadPivot', 'TailPivot', 'Leg0Pivot', 'Leg1Pivot', 'Leg2Pivot', 'Leg3Pivot'],
    minH: 0.55, maxH: 1.15, images: 1,
  },
  cave_spider: {
    pivots: ['Body', 'LegL0', 'LegR0', 'LegL3', 'LegR3'],
    minH: 0.40, maxH: 0.90, images: 2, requireEmissive: true, allowFloating: true,
  },
  turtle: {
    pivots: ['Body', 'HeadPivot', 'FlipperFL', 'FlipperFR'],
    minH: 0.35, maxH: 0.85, images: 1, allowFloating: true,
  },
  pufferfish: {
    pivots: ['Body'],
    minH: 0.50, maxH: 0.95, images: 1, allowFloating: true,
  },
  wandering_trader: {
    pivots: ['Body', 'HeadPivot', 'ArmLPivot', 'ArmRPivot', 'LegLPivot', 'LegRPivot'],
    minH: 1.90, maxH: 2.35, images: 1,
  },
  llama: {
    pivots: ['Body', 'HeadPivot', 'Leg0Pivot', 'Leg1Pivot', 'Leg2Pivot', 'Leg3Pivot'],
    minH: 1.95, maxH: 2.65, images: 1,
  },
  phantom: {
    pivots: ['Body', 'WingLPivot', 'WingRPivot'],
    minH: 0.15, maxH: 0.70, images: 2, requireEmissive: true, allowFloating: true,
  },
  allay: {
    pivots: ['Body', 'WingLPivot', 'WingRPivot'],
    minH: 0.55, maxH: 1.05, images: 2, requireEmissive: true, allowFloating: true,
  },
};

function quatToRotMat(q) {
  const [x, y, z, w] = q || [0, 0, 0, 1];
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w),     2 * (x * z + y * w)],
    [2 * (x * y + z * w),     1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w),     2 * (y * z + x * w),     1 - 2 * (x * x + y * y)],
  ];
}

function matMul(a, b) {
  const o = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      o[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j];
    }
  }
  return o;
}

function applyTransform(m, t, v) {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2] + t[0],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2] + t[1],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2] + t[2],
  ];
}

function parseGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length > 28, `${filePath} too small`);
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const totalLen = buf.readUInt32LE(8);
  assert.equal(magic, 0x46546C67, 'Invalid glTF magic');
  assert.equal(version, 2, 'Expected glTF version 2');
  assert.equal(totalLen, buf.length, 'GLB total length mismatch');

  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  assert.equal(jsonType, 0x4E4F534A, 'Expected JSON chunk');
  const jsonStr = buf.subarray(20, 20 + jsonLen).toString('utf8');
  const gltf = JSON.parse(jsonStr);

  const binHdrOff = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binHdrOff);
  const binType = buf.readUInt32LE(binHdrOff + 4);
  assert.equal(binType, 0x004E4942, 'Expected BIN chunk');
  const bin = buf.subarray(binHdrOff + 8, binHdrOff + 8 + binLen);
  return { gltf, bin };
}

let passed = 0;
console.log('=== Minecraft Neon GLB Model Asset Tests ===');

for (const [name, spec] of Object.entries(EXPECTED)) {
  const filePath = path.join(MODELS_DIR, `${name}.glb`);
  assert.ok(fs.existsSync(filePath), `Missing ${filePath}`);
  const { gltf, bin } = parseGlb(filePath);

  assert.equal(gltf.asset?.version, '2.0');
  assert.ok(Array.isArray(gltf.nodes) && gltf.nodes.length > 0);
  // Each Blender 5.2.5 PBR GLB embeds albedo + normal + metallicRoughness (+ emissive when required)
  const minImages = spec.requireEmissive ? 4 : 3;
  assert.ok(Array.isArray(gltf.images) && gltf.images.length >= minImages, `${name}: expected >=${minImages} PBR images, got ${gltf.images?.length}`);
  assert.ok(gltf.materials.some((m) => m.normalTexture != null), `${name}: missing baked normalTexture`);
  assert.ok(gltf.materials.some((m) => m.pbrMetallicRoughness?.metallicRoughnessTexture != null), `${name}: missing baked metallicRoughnessTexture`);

  // Verify embedded PNG signatures and non-zero dimensions
  const pngMagic = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  for (const img of gltf.images) {
    assert.equal(img.mimeType, 'image/png');
    const bv = gltf.bufferViews[img.bufferView];
    const data = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    assert.ok(data.subarray(0, 8).equals(pngMagic), `${name}: embedded image is not valid PNG`);
    const pw = data.readUInt32BE(16);
    const ph = data.readUInt32BE(20);
    assert.ok(pw >= 32 && ph >= 32, `${name}: bad PNG size ${pw}x${ph}`);
  }

  // Verify emissive texture when required (spider eyes)
  if (spec.requireEmissive) {
    assert.ok(gltf.materials.some((m) => m.emissiveTexture != null), `${name}: missing emissiveTexture`);
  }

  // Verify NEAREST sampler filter
  assert.equal(gltf.samplers?.[0]?.magFilter, 9728, `${name}: magFilter must be NEAREST (9728)`);
  assert.equal(gltf.samplers?.[0]?.minFilter, 9728, `${name}: minFilter must be NEAREST (9728)`);

  // Verify all required articulation pivot nodes exist
  const nodeNames = new Set(gltf.nodes.map((n) => n.name));
  for (const p of spec.pivots) {
    assert.ok(nodeNames.has(p), `${name}: missing pivot node "${p}"`);
  }

  // Compute world-space Y bounds across all meshes
  let minY = Infinity;
  let maxY = -Infinity;
  const walk = (nodeIdx, parentM, parentT) => {
    const node = gltf.nodes[nodeIdx];
    const lm = quatToRotMat(node.rotation);
    const lt = node.translation || [0, 0, 0];
    const wm = matMul(parentM, lm);
    const wt = applyTransform(parentM, parentT, lt);
    if (node.mesh != null) {
      const mesh = gltf.meshes[node.mesh];
      for (const prim of mesh.primitives) {
        const posAcc = gltf.accessors[prim.attributes.POSITION];
        const bv = gltf.bufferViews[posAcc.bufferView];
        const base = (bv.byteOffset || 0) + (posAcc.byteOffset || 0);
        for (let i = 0; i < posAcc.count; i++) {
          const x = bin.readFloatLE(base + i * 12);
          const y = bin.readFloatLE(base + i * 12 + 4);
          const z = bin.readFloatLE(base + i * 12 + 8);
          assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${name}: non-finite vertex`);
          const wy = applyTransform(wm, wt, [x, y, z])[1];
          if (wy < minY) minY = wy;
          if (wy > maxY) maxY = wy;
        }
      }
    }
    for (const ci of node.children || []) walk(ci, wm, wt);
  };
  for (const ri of gltf.scenes[gltf.scene || 0].nodes) {
    walk(ri, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0, 0, 0]);
  }

  if (!spec.allowFloating) {
    assert.ok(minY >= -0.08 && minY <= 0.12, `${name}: expected grounded minY ~0, got ${minY.toFixed(3)}`);
  }
  const h = maxY - minY;
  assert.ok(h >= spec.minH && h <= spec.maxH, `${name}: height ${h.toFixed(3)} out of [${spec.minH}, ${spec.maxH}]`);

  passed++;
  console.log(`  PASS: ${name}.glb (${fs.statSync(filePath).size} B, minY=${minY.toFixed(3)}, maxY=${maxY.toFixed(3)}, images=${gltf.images.length})`);
}

console.log(`ALL_MODELS_TESTS_PASSED: ${passed}/${Object.keys(EXPECTED).length}`);
