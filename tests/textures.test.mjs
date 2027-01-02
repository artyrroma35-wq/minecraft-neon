/**
 * Texture Atlas Integrity & PBR Map Test Suite (pure Node.js, zero external deps).
 * Verifies:
 *  - assets/textures/atlas_manifest.json covers 100% of tile names in js/blocks.js (+ grass_side_overlay)
 *  - atlas_albedo.png, atlas_normal.png, atlas_height.png, atlas_pbr.png are valid 256x256 RGBA PNGs
 *  - zero #ff00ff magenta fallback pixels in atlas_albedo.png
 *  - atlas_normal.png is 100% opaque (A === 255 everywhere — protects against premultiplied-alpha RGB loss)
 *  - solid terrain tiles (stone, cobblestone, dirt, oak_planks, bricks, sandstone_side) have non-flat height variance
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { BLOCK_DEFS } from '../js/blocks.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEX_DIR = path.join(ROOT, 'assets', 'textures');

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function decodePngRgba(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length > 33 && buf.subarray(0, 8).equals(PNG_SIG), `${path.basename(filePath)} invalid PNG signature`);

  let off = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idatParts = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.subarray(off + 4, off + 8).toString('ascii');
    const data = buf.subarray(off + 8, off + 8 + len);
    off += 12 + len;
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  assert.equal(bitDepth, 8, `${path.basename(filePath)} expected 8-bit PNG`);
  assert.equal(colorType, 6, `${path.basename(filePath)} expected RGBA colorType 6`);

  const bpp = 4;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idatParts));
  const out = new Uint8Array(width * height * bpp);

  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  };

  let inOff = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[inOff++];
    const rowOut = y * stride;
    const prevOut = (y - 1) * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[inOff++];
      const a = x >= bpp ? out[rowOut + x - bpp] : 0;
      const b = y > 0 ? out[prevOut + x] : 0;
      const c = (x >= bpp && y > 0) ? out[prevOut + x - bpp] : 0;
      let recon = val;
      if (filter === 1) recon = (val + a) & 0xff;
      else if (filter === 2) recon = (val + b) & 0xff;
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paeth(a, b, c)) & 0xff;
      out[rowOut + x] = recon;
    }
  }
  return { width, height, data: out };
}

function run(name, fn) {
  fn();
  console.log(`  PASS ${name}`);
}

console.log('Running Texture Atlas & PBR tests...');

const expectedNames = (() => {
  const s = new Set();
  for (const def of Object.values(BLOCK_DEFS)) {
    if (!def?.textures) continue;
    for (const v of Object.values(def.textures)) if (v) s.add(v);
  }
  s.add('grass_side_overlay');
  return Array.from(s);
})();

const manifestPath = path.join(TEX_DIR, 'atlas_manifest.json');
assert.ok(fs.existsSync(manifestPath), 'atlas_manifest.json missing');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

let albedoPng, normalPng, heightPng, pbrPng;

run('1. Manifest covers 100% of BLOCK_DEFS tiles + grass_side_overlay (32x32 grid)', () => {
  assert.equal(manifest.tileSize, 16);
  assert.equal(manifest.grid, 32);
  assert.equal(manifest.atlasPx, 512);
  assert.equal(manifest.count, expectedNames.length);
  for (const name of expectedNames) {
    const entry = manifest.tiles[name];
    assert.ok(entry, `Missing tile in manifest: ${name}`);
    assert.ok(entry.col >= 0 && entry.col < 32 && entry.row >= 0 && entry.row < 32, `Invalid coords for ${name}`);
  }
});

run('2. All 4 atlas PNGs exist and decode as 512x512 RGBA', () => {
  albedoPng = decodePngRgba(path.join(TEX_DIR, 'atlas_albedo.png'));
  normalPng = decodePngRgba(path.join(TEX_DIR, 'atlas_normal.png'));
  heightPng = decodePngRgba(path.join(TEX_DIR, 'atlas_height.png'));
  pbrPng = decodePngRgba(path.join(TEX_DIR, 'atlas_pbr.png'));
  for (const [label, png] of [['albedo', albedoPng], ['normal', normalPng], ['height', heightPng], ['pbr', pbrPng]]) {
    assert.equal(png.width, 512, `${label} width != 512`);
    assert.equal(png.height, 512, `${label} height != 512`);
  }
});

run('3. Zero magenta (#ff00ff) fallback pixels in atlas_albedo.png', () => {
  let magentaCount = 0;
  for (let i = 0; i < albedoPng.data.length; i += 4) {
    if (albedoPng.data[i] === 255 && albedoPng.data[i + 1] === 0 && albedoPng.data[i + 2] === 255 && albedoPng.data[i + 3] > 0) {
      magentaCount++;
    }
  }
  assert.equal(magentaCount, 0, `Found ${magentaCount} magenta fallback pixels`);
});

run('4. atlas_normal.png is 100% opaque (A === 255 everywhere)', () => {
  let minA = 255;
  for (let i = 3; i < normalPng.data.length; i += 4) {
    if (normalPng.data[i] < minA) minA = normalPng.data[i];
  }
  assert.equal(minA, 255, `Normal map has non-opaque pixel (minA=${minA})`);
});

run('5. Solid terrain tiles have real heightmap variance (not flat)', () => {
  const mustVary = ['stone', 'cobblestone', 'dirt', 'oak_planks', 'bricks', 'sandstone_side', 'deepslate_side', 'nether_wart_block'];
  for (const name of mustVary) {
    const { col, row } = manifest.tiles[name];
    let mn = 255, mx = 0;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const i = ((row * 16 + y) * 512 + (col * 16 + x)) * 4;
        const hv = heightPng.data[i];
        if (hv < mn) mn = hv;
        if (hv > mx) mx = hv;
      }
    }
    assert.ok(mx - mn >= 20, `Tile "${name}" heightmap too flat (range ${mx - mn})`);
  }
});

run('6. Biome-tinted foliage & grass tiles are neutral grayscale', () => {
  const grayTiles = ['grass_top', 'grass_side_overlay', 'oak_leaves', 'birch_leaves', 'spruce_leaves', 'jungle_leaves', 'acacia_leaves', 'pale_oak_leaves', 'mangrove_leaves', 'tall_grass'];
  for (const name of grayTiles) {
    const { col, row } = manifest.tiles[name];
    let maxChroma = 0;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const i = ((row * 16 + y) * 512 + (col * 16 + x)) * 4;
        if (albedoPng.data[i + 3] === 0) continue;
        const r = albedoPng.data[i], g = albedoPng.data[i + 1], b = albedoPng.data[i + 2];
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        if (chroma > maxChroma) maxChroma = chroma;
      }
    }
    assert.ok(maxChroma <= 4, `Biome-tinted tile "${name}" is not grayscale (maxChroma=${maxChroma})`);
  }
});

run('7. cherry_leaves has full-color pink petals & alpha cutouts', () => {
  const { col, row } = manifest.tiles['cherry_leaves'];
  let transparent = 0, pink = 0;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const i = ((row * 16 + y) * 512 + (col * 16 + x)) * 4;
      const r = albedoPng.data[i], g = albedoPng.data[i + 1], b = albedoPng.data[i + 2], a = albedoPng.data[i + 3];
      if (a === 0) transparent++;
      else if (r > g + 25 && b > g) pink++;
    }
  }
  assert.ok(transparent >= 10, `cherry_leaves lacks alpha cutouts (${transparent})`);
  assert.ok(pink >= 100, `cherry_leaves lacks pink petals (${pink})`);
});

run('8. js/textures.js has zero undefined bare px() calls', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'textures.js'), 'utf8');
  const lines = src.split('\n');
  const bad = [];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i].trim();
    if (ln.startsWith('//') || ln.startsWith('*')) continue;
    // Allow class method definition `px(...) {` while catching any bare `px(...)` call even at line start
    if (/(^|[^.\w])px\s*\(/.test(ln) && !/^px\s*\([^)]*\)\s*\{/.test(ln)) {
      bad.push(`L${i + 1}: ${ln}`);
    }
  }
  assert.equal(bad.length, 0, `Found undefined bare px() calls:\n${bad.join('\n')}`);
});

run('9. TSL WebGPU shaders avoid double-gamma decode/encode and preserve Early-Z on opaque terrain', () => {
  const mesher = fs.readFileSync(path.join(ROOT, 'js', 'mesher.js'), 'utf8');
  const sky = fs.readFileSync(path.join(ROOT, 'js', 'sky.js'), 'utf8');
  const dh = fs.readFileSync(path.join(ROOT, 'js', 'distant-horizons.js'), 'utf8');
  assert.ok(!/pow\s*\(\s*max\s*\(\s*texRgb/.test(mesher), 'mesher.js must not double-decode sRGB texRgb');
  assert.ok(/fastOpaqueMat/.test(mesher) && /setFastMode/.test(mesher), 'mesher.js must provide compile-time fast mobile shader bundle');
  assert.ok(!/mat\.alphaTest\s*=\s*0\.5/.test(mesher), 'opaqueMat must not set alphaTest=0.5 (breaks Adreno LRZ / Mali Early-Z)');
  for (const [name, src] of [['mesher.js', mesher], ['sky.js', sky], ['distant-horizons.js', dh]]) {
    assert.ok(!/1\.0\s*\/\s*2\.2/.test(src), `${name} must not manually encode linear->sRGB (WebGPURenderer/PostProcessing handle sRGB output)`);
  }
});

console.log('ALL 9/9 texture & shader tests PASSED!');
