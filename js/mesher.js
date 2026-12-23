import * as THREE from 'three';
import { BIOME_COLORS, BLOCK, CHUNK_HEIGHT, CHUNK_SIZE } from './constants.js';
import { BLOCK_DEFS, isLiquid, isTransparent } from './blocks.js';

// 6 faces with CCW winding order matching exact outward normals
const FACES = [
  {
    name: 'top',
    dir: [0, 1, 0],
    shade: 1.0,
    corners: [
      [0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[-1, 1, 0], [0, 1, 1], [-1, 1, 1]],
      [[1, 1, 0], [0, 1, 1], [1, 1, 1]],
      [[1, 1, 0], [0, 1, -1], [1, 1, -1]],
      [[-1, 1, 0], [0, 1, -1], [-1, 1, -1]],
    ],
  },
  {
    name: 'bottom',
    dir: [0, -1, 0],
    shade: 0.56,
    corners: [
      [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[-1, -1, 0], [0, -1, -1], [-1, -1, -1]],
      [[1, -1, 0], [0, -1, -1], [1, -1, -1]],
      [[1, -1, 0], [0, -1, 1], [1, -1, 1]],
      [[-1, -1, 0], [0, -1, 1], [-1, -1, 1]],
    ],
  },
  {
    name: 'east', // +X
    dir: [1, 0, 0],
    shade: 0.80,
    corners: [
      [1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[1, -1, 0], [1, 0, 1], [1, -1, 1]],
      [[1, -1, 0], [1, 0, -1], [1, -1, -1]],
      [[1, 1, 0], [1, 0, -1], [1, 1, -1]],
      [[1, 1, 0], [1, 0, 1], [1, 1, 1]],
    ],
  },
  {
    name: 'west', // -X
    dir: [-1, 0, 0],
    shade: 0.72,
    corners: [
      [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[-1, -1, 0], [-1, 0, -1], [-1, -1, -1]],
      [[-1, -1, 0], [-1, 0, 1], [-1, -1, 1]],
      [[-1, 1, 0], [-1, 0, 1], [-1, 1, 1]],
      [[-1, 1, 0], [-1, 0, -1], [-1, 1, -1]],
    ],
  },
  {
    name: 'front', // +Z
    dir: [0, 0, 1],
    shade: 0.88,
    corners: [
      [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[-1, 0, 1], [0, -1, 1], [-1, -1, 1]],
      [[1, 0, 1], [0, -1, 1], [1, -1, 1]],
      [[1, 0, 1], [0, 1, 1], [1, 1, 1]],
      [[-1, 0, 1], [0, 1, 1], [-1, 1, 1]],
    ],
  },
  {
    name: 'north', // -Z
    dir: [0, 0, -1],
    shade: 0.76,
    corners: [
      [1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[1, 0, -1], [0, -1, -1], [1, -1, -1]],
      [[-1, 0, -1], [0, -1, -1], [-1, -1, -1]],
      [[-1, 0, -1], [0, 1, -1], [-1, 1, -1]],
      [[1, 0, -1], [0, 1, -1], [1, 1, -1]],
    ],
  },
];

const AO_CURVE = [1.0, 0.80, 0.62, 0.44];

function vertexAO(s1, s2, c) {
  if (s1 && s2) return AO_CURVE[3];
  return AO_CURVE[s1 + s2 + c];
}

function occludesAO(id) {
  if (id === BLOCK.AIR) return 0;
  const def = BLOCK_DEFS[id];
  return def && def.solid && !def.transparent ? 1 : 0;
}

function shouldRenderFace(blockId, neighborId) {
  if (neighborId === BLOCK.AIR) return true;
  const bDef = BLOCK_DEFS[blockId];
  const nDef = BLOCK_DEFS[neighborId];
  if (!bDef || !nDef) return false;
  if (isLiquid(blockId)) {
    return neighborId !== blockId && isTransparent(neighborId) && !isLiquid(neighborId);
  }
  if (blockId === BLOCK.GLASS && neighborId === BLOCK.GLASS) return false;
  if (blockId === BLOCK.ICE && neighborId === BLOCK.ICE) return false;
  if (bDef.transparent && nDef.transparent && blockId === neighborId) {
    // Allow leaves to show subtle outer volume while culling inner? Cull inner for mobile FPS.
    return false;
  }
  return nDef.transparent;
}

function faceTileName(def, faceName) {
  const t = def.textures;
  if (!t) return 'missing';
  if (faceName === 'top' && t.top) return t.top;
  if (faceName === 'bottom' && t.bottom) return t.bottom;
  if (faceName === 'front' && t.front) return t.front;
  if (t.side) return t.side;
  return t.all || 'missing';
}

function createBufferAccumulator() {
  return { pos: [], norm: [], uv: [], col: [], light: [], idx: [] };
}

function pushQuad(acc, verts, normal, uvs, colors, lights, flipDiag = false) {
  const base = acc.pos.length / 3;
  for (let i = 0; i < 4; i++) {
    acc.pos.push(verts[i][0], verts[i][1], verts[i][2]);
    acc.norm.push(normal[0], normal[1], normal[2]);
    acc.uv.push(uvs[i][0], uvs[i][1]);
    acc.col.push(colors[i][0], colors[i][1], colors[i][2]);
    acc.light.push(lights[i][0], lights[i][1]);
  }
  if (flipDiag) {
    acc.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  } else {
    acc.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  }
}

export function buildChunkMeshData(world, cx, cz, tileUV, { smoothAO = true } = {}) {
  const opaque = createBufferAccumulator();
  const trans = createBufferAccumulator();
  const wx0 = cx * CHUNK_SIZE;
  const wz0 = cz * CHUNK_SIZE;

  const chunk = world.getChunk(cx, cz);
  if (!chunk) return { opaque, trans };

  for (let y = 0; y < CHUNK_HEIGHT; y++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const id = chunk.getBlock(lx, y, lz);
        if (id === BLOCK.AIR) continue;
        const def = BLOCK_DEFS[id];
        if (!def) continue;

        const wx = wx0 + lx;
        const wz = wz0 + lz;
        const biome = chunk.getBiomeAt(lx, lz);
        const bc = BIOME_COLORS[biome] || BIOME_COLORS.plains;

        // Cross-billboard plants (Tall Grass, Flowers, Sugar Cane)
        if (def.cross) {
          const uv = tileUV(def.textures.all);
          const tint = def.biomeTint === 'grass' ? bc.grass : [1, 1, 1];
          const sl = chunk.getSkyLight(lx, y, lz) / 15;
          const bl = chunk.getBlockLight(lx, y, lz) / 15;
          const c = [tint[0] * 0.95, tint[1] * 0.95, tint[2] * 0.95];
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const cols = [c, c, c, c];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];

          const a0 = [wx + 0.14, y, wz + 0.14];
          const a1 = [wx + 0.86, y, wz + 0.86];
          const a2 = [wx + 0.86, y + 0.92, wz + 0.86];
          const a3 = [wx + 0.14, y + 0.92, wz + 0.14];
          pushQuad(trans, [a0, a1, a2, a3], [0, 1, 0], qUvs, cols, lts, true);
          pushQuad(trans, [a1, a0, a3, a2], [0, 1, 0], qUvs, cols, lts, true);

          const b0 = [wx + 0.86, y, wz + 0.14];
          const b1 = [wx + 0.14, y, wz + 0.86];
          const b2 = [wx + 0.14, y + 0.92, wz + 0.86];
          const b3 = [wx + 0.86, y + 0.92, wz + 0.14];
          pushQuad(trans, [b0, b1, b2, b3], [0, 1, 0], qUvs, cols, lts, true);
          pushQuad(trans, [b1, b0, b3, b2], [0, 1, 0], qUvs, cols, lts, true);
          continue;
        }

        // Thin 3D Torch model
        if (def.model === 'torch') {
          const uv = tileUV('torch');
          const bl = 1.0;
          const sl = Math.max(0.85, chunk.getSkyLight(lx, y, lz) / 15);
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const cols = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];
          const x0 = wx + 0.42; const x1 = wx + 0.58;
          const z0 = wz + 0.42; const z1 = wz + 0.58;
          const yt = y + 0.65;
          pushQuad(trans, [[x0, y, z1], [x1, y, z1], [x1, yt, z1], [x0, yt, z1]], [0, 0, 1], qUvs, cols, lts, true);
          pushQuad(trans, [[x1, y, z0], [x0, y, z0], [x0, yt, z0], [x1, yt, z0]], [0, 0, -1], qUvs, cols, lts, true);
          pushQuad(trans, [[x1, y, z1], [x1, y, z0], [x1, yt, z0], [x1, yt, z1]], [1, 0, 0], qUvs, cols, lts, true);
          pushQuad(trans, [[x0, y, z0], [x0, y, z1], [x0, yt, z1], [x0, yt, z0]], [-1, 0, 0], qUvs, cols, lts, true);
          // Warm flame top cap
          const topCol = [[1.0, 0.92, 0.5], [1.0, 0.92, 0.5], [1.0, 0.92, 0.5], [1.0, 0.92, 0.5]];
          pushQuad(trans, [[x0, yt, z1], [x1, yt, z1], [x1, yt, z0], [x0, yt, z0]], [0, 1, 0], qUvs, topCol, lts, true);
          continue;
        }

        // Ladder flat quad
        if (def.model === 'ladder') {
          const uv = tileUV('ladder');
          const sl = chunk.getSkyLight(lx, y, lz) / 15;
          const bl = chunk.getBlockLight(lx, y, lz) / 15;
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const cols = [[0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9]];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];
          const off = 0.08;
          pushQuad(trans, [[wx, y, wz + off], [wx + 1, y, wz + off], [wx + 1, y + 1, wz + off], [wx, y + 1, wz + off]], [0, 0, 1], qUvs, cols, lts, true);
          pushQuad(trans, [[wx + 1, y, wz + off], [wx, y, wz + off], [wx, y + 1, wz + off], [wx + 1, y + 1, wz + off]], [0, 0, -1], qUvs, cols, lts, true);
          continue;
        }

        const isWaterOrLava = isLiquid(id);
        const topLiquidAir = isWaterOrLava && world.getBlock(wx, y + 1, wz) === BLOCK.AIR;
        const acc = def.transparent ? trans : opaque;

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = wx + face.dir[0];
          const ny = y + face.dir[1];
          const nz = wz + face.dir[2];
          const neighbor = world.getBlock(nx, ny, nz);

          if (!shouldRenderFace(id, neighbor)) continue;

          const tileName = faceTileName(def, face.name);
          const uv = tileUV(tileName);

          // Determine biome tint
          let tr = 1.0;
          let tg = 1.0;
          let tb = 1.0;
          if (def.biomeTint === 'grass' && face.name === 'top') {
            tr = bc.grass[0]; tg = bc.grass[1]; tb = bc.grass[2];
          } else if (def.biomeTint === 'foliage') {
            tr = bc.foliage[0]; tg = bc.foliage[1]; tb = bc.foliage[2];
          } else if (def.biomeTint === 'water') {
            tr = bc.water[0]; tg = bc.water[1]; tb = bc.water[2];
          }

          const nSky = world.getSkyLight(nx, ny, nz) / 15;
          const nBlk = Math.max(world.getBlockLight(nx, ny, nz), def.light || 0) / 15;

          const verts = [];
          const uvs = [];
          const cols = [];
          const lts = [];
          const aos = [];

          for (let ci = 0; ci < 4; ci++) {
            const c = face.corners[ci];
            let vy = y + c[1];
            if (topLiquidAir && c[1] === 1) vy = y + 0.88;
            let vx = wx + c[0];
            let vz = wz + c[2];
            if (id === BLOCK.CACTUS && face.name !== 'top' && face.name !== 'bottom') {
              if (face.dir[0] !== 0) vx += face.dir[0] > 0 ? -0.06 : 0.06;
              if (face.dir[2] !== 0) vz += face.dir[2] > 0 ? -0.06 : 0.06;
            }
            verts.push([vx, vy, vz]);

            const uo = face.uvOrder[ci];
            uvs.push([uo[0] === 0 ? uv.u0 : uv.u1, uo[1] === 0 ? uv.v0 : uv.v1]);

            let ao = 1.0;
            if (smoothAO && !isWaterOrLava && !def.light) {
              const an = face.aoNeighbors[ci];
              const s1 = occludesAO(world.getBlock(wx + an[0][0], y + an[0][1], wz + an[0][2]));
              const s2 = occludesAO(world.getBlock(wx + an[1][0], y + an[1][1], wz + an[1][2]));
              const cn = occludesAO(world.getBlock(wx + an[2][0], y + an[2][1], wz + an[2][2]));
              ao = vertexAO(s1, s2, cn);
            }
            aos.push(ao);
            const shade = face.shade * ao;
            cols.push([tr * shade, tg * shade, tb * shade]);
            lts.push([nSky, nBlk]);
          }

          // Proper diagonal flipping removes AO shadow banding
          const flipDiag = aos[0] + aos[2] > aos[1] + aos[3];
          pushQuad(acc, verts, face.dir, uvs, cols, lts, flipDiag);
        }
      }
    }
  }

  return { opaque, trans };
}

export function createChunkMaterials(atlasTexture) {
  const vertexShader = `
    attribute vec2 aLight;
    varying vec2 vUv;
    varying vec3 vColor;
    varying vec2 vLight;
    varying float vFogDist;
    void main() {
      vUv = uv;
      vColor = color;
      vLight = aLight;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vFogDist = -mvPos.z;
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const makeFragment = (isTransparentPass) => `
    uniform sampler2D uAtlas;
    uniform vec3 uSkyLightColor;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform float uSkyIntensity;
    varying vec2 vUv;
    varying vec3 vColor;
    varying vec2 vLight;
    varying float vFogDist;
    void main() {
      vec4 tex = texture2D(uAtlas, vUv);
      ${isTransparentPass ? 'if (tex.a < 0.15) discard;' : 'if (tex.a < 0.5) discard;'}
      float sky = vLight.x * uSkyIntensity;
      vec3 skyCol = uSkyLightColor * sky;
      vec3 blkCol = vec3(1.0, 0.80, 0.45) * pow(vLight.y, 1.25) * 1.2;
      vec3 ambient = vec3(0.06, 0.07, 0.11);
      vec3 finalLight = clamp(max(skyCol, blkCol) + ambient, 0.07, 1.35);
      // Convert vertex color & fog consistently in sRGB/linear pipeline
      vec3 vColLin = pow(max(vColor, 0.0), vec3(2.2));
      vec3 col = tex.rgb * vColLin * finalLight;
      float fogFactor = smoothstep(uFogNear, uFogFar, vFogDist);
      col = mix(col, uFogColor, fogFactor);
      col = pow(max(col, 0.0), vec3(1.0 / 2.2));
      gl_FragColor = vec4(col, ${isTransparentPass ? 'tex.a' : '1.0'});
    }
  `;

  const sharedUniforms = {
    uAtlas: { value: atlasTexture },
    uSkyLightColor: { value: new THREE.Color(1.0, 0.99, 0.96) },
    uFogColor: { value: new THREE.Color(0.58, 0.78, 0.98) },
    uFogNear: { value: 42.0 },
    uFogFar: { value: 96.0 },
    uSkyIntensity: { value: 1.0 },
  };

  const opaqueMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader,
    fragmentShader: makeFragment(false),
    vertexColors: true,
    side: THREE.FrontSide,
  });

  const transMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader,
    fragmentShader: makeFragment(true),
    vertexColors: true,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  return { opaqueMat, transMat, uniforms: sharedUniforms };
}

function accToGeometry(acc) {
  if (acc.idx.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(acc.norm, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uv, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(acc.col, 3));
  geom.setAttribute('aLight', new THREE.Float32BufferAttribute(acc.light, 2));
  geom.setIndex(acc.idx);
  geom.computeBoundingSphere();
  return geom;
}

export function buildChunkMeshes(world, cx, cz, tileUV, materials, options = {}) {
  const { opaque, trans } = buildChunkMeshData(world, cx, cz, tileUV, options);
  const opaqueGeom = accToGeometry(opaque);
  const transGeom = accToGeometry(trans);
  const opaqueMesh = opaqueGeom ? new THREE.Mesh(opaqueGeom, materials.opaqueMat) : null;
  const transparentMesh = transGeom ? new THREE.Mesh(transGeom, materials.transMat) : null;
  if (transparentMesh) transparentMesh.renderOrder = 2;
  return { opaqueMesh, transparentMesh };
}
