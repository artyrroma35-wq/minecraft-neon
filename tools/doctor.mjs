#!/usr/bin/env node
/**
 * Local environment, architecture, and workspace diagnostics for Minecraft Neon Edition.
 * Usage:
 *   node tools/doctor.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const PURE_MODULES = [
  'constants.js',
  'blocks.js',
  'noise.js',
  'world.js',
  'lighting.js',
  'mesher-core.js',
  'living-world.js',
  'trails-trials.js',
  'villagers-raids.js',
  'world-physics.js',
  'interactive-blocks.js',
  'advancements.js',
  'worldedit.js',
  'i18n.js',
  'skin-studio.js',
  'endgame.js',
  'fluids.js',
  'redstone.js',
  'structures.js',
  'dimensions.js',
  'crafting.js',
  'enchanting.js',
  'inventory.js',
  'net-protocol.js',
];

let failed = 0;
function check(label, ok, detail) {
  if (!ok) failed++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${label} — ${detail}`);
}

function walkStats(dir) {
  let files = 0;
  let bytes = 0;
  if (!fs.existsSync(dir)) return { files, bytes };
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      const sub = walkStats(full);
      files += sub.files;
      bytes += sub.bytes;
    } else if (ent.isFile()) {
      files++;
      bytes += fs.statSync(full).size;
    }
  }
  return { files, bytes };
}

function git(args) {
  const res = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' },
  });
  return res.status === 0 ? res.stdout.trim() : null;
}

console.log(`Doctor — ${ROOT}\n`);

// 1. Node version
const major = Number(process.versions.node.split('.')[0]);
check('Node.js runtime', major >= 20, `v${process.versions.node} (requires >=20)`);

// 2. Git status summary
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']) || 'unknown';
const head = git(['rev-parse', '--short', 'HEAD']) || 'unknown';
const dirtyRaw = git(['status', '--porcelain']);
const dirtyCount = dirtyRaw ? dirtyRaw.split('\n').filter(Boolean).length : 0;
const tagsRaw = git(['tag', '-l']);
const tagCount = tagsRaw ? tagsRaw.split('\n').filter(Boolean).length : 0;
console.log(`[INFO] Git state — branch=${branch}, head=${head}, dirty=${dirtyCount}, tags=${tagCount}`);

// 3. Full Pure-JS (27) vs Three.js (11) boundary + cycle detection
const jsDir = path.join(ROOT, 'js');
const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
const fileSet = new Set(jsFiles);
const threeUsers = [];
const graph = new Map();
for (const f of jsFiles) {
  const src = fs.readFileSync(path.join(jsDir, f), 'utf8');
  if (/from\s+['"]three(?:\/|['"])/.test(src)) threeUsers.push(f);
  const deps = [];
  for (const m of src.matchAll(/(?:import|export)\s+(?:[^'"`]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)) {
    const base = path.posix.normalize(m[1]).replace(/^\.\//, '');
    if (fileSet.has(base)) deps.push(base);
  }
  graph.set(f, [...new Set(deps)]);
}
const pureCount = jsFiles.length - threeUsers.length;
const pureViolations = PURE_MODULES.filter((f) => threeUsers.includes(f));
const missingPure = PURE_MODULES.filter((f) => !jsFiles.includes(f));

const state = new Map();
const cycles = [];
function dfs(u, stack) {
  state.set(u, 1);
  stack.push(u);
  for (const v of graph.get(u) || []) {
    const st = state.get(v) || 0;
    if (st === 1) cycles.push(stack.slice(stack.indexOf(v)).concat(v).join(' -> '));
    else if (st === 0) dfs(v, stack);
  }
  stack.pop();
  state.set(u, 2);
}
for (const f of jsFiles) if (!state.get(f)) dfs(f, []);

check(
  'Pure-JS module boundary & DAG',
  pureViolations.length === 0 &&
    missingPure.length === 0 &&
    pureCount === 36 &&
    threeUsers.length === 12 &&
    cycles.length === 0,
  pureViolations.length || missingPure.length || cycles.length
    ? `violations=[${pureViolations.join(', ')}] missing=[${missingPure.join(', ')}] cycles=${cycles.length}`
    : `${pureCount} pure (${PURE_MODULES.length}/${PURE_MODULES.length} core) / ${threeUsers.length} Three.js, 0 cycles`
);
console.log(`[INFO] Three.js modules (${threeUsers.length}) — ${threeUsers.join(', ')}`);

// 4. Version alignment
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const baseVer = String(pkg.version || '').split('-')[0].replace(/\.0$/, '');
const displayVer = /-pre/i.test(pkg.version) ? `${baseVer} pre-release` : baseVer;
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
const ogTitleMatch = html.match(/property="og:title"\s+content="([^"]*)"/i);
const h1Match = readme.match(/^#\s+.+$/m);
const verChecks = {
  title: Boolean(titleMatch && titleMatch[1].includes(displayVer)),
  ogTitle: Boolean(ogTitleMatch && ogTitleMatch[1].includes(displayVer)),
  manifest: Boolean(manifest.name && manifest.name.includes(displayVer)),
  readme: Boolean(h1Match && h1Match[0].includes(displayVer)),
};
const verBad = Object.entries(verChecks).filter(([, ok]) => !ok).map(([k]) => k);
check(
  `Version alignment (${displayVer})`,
  verBad.length === 0,
  verBad.length ? `mismatch in: ${verBad.join(', ')}` : `package.json (${pkg.version}), index.html, manifest.webmanifest, README.md`
);

// 5. IDE workspace configuration
const ideFiles = ['jsconfig.json', 'types/env.d.ts', 'types/vendor.d.ts', '.vscode/settings.json', 'minecraft-neon.code-workspace'];
const missingIde = ideFiles.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
check(
  'IDE workspace config',
  missingIde.length === 0,
  missingIde.length ? `missing: ${missingIde.join(', ')}` : `${ideFiles.length}/${ideFiles.length} present`
);

// 6. Project Hub stats JSON
const statsPath = path.join(ROOT, 'docs', 'project-stats.json');
let statsOk = false;
let statsDetail = 'missing docs/project-stats.json';
if (fs.existsSync(statsPath)) {
  try {
    const s = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
    statsOk = Boolean(s?.counts?.jsModules === jsFiles.length && s?.project?.version === pkg.version);
    statsDetail = statsOk
      ? `valid (v${s.project.version}, ${s.counts.jsModules} modules, ${s.counts.totalLoc} LOC)`
      : `mismatch (stats v${s?.project?.version}, ${s?.counts?.jsModules} modules)`;
  } catch (err) {
    statsDetail = `invalid JSON (${err.message})`;
  }
}
check('Project Hub stats JSON', statsOk, statsDetail);

// 7. Folder disk usage breakdown
console.log('\nDirectory breakdown:');
for (const dirName of ['js', 'assets', 'css', 'docs', 'tests', 'tools', 'types']) {
  const { files, bytes } = walkStats(path.join(ROOT, dirName));
  console.log(`  ${`${dirName}/`.padEnd(10)} ${String(files).padStart(4)} files  ${(bytes / 1024).toFixed(1).padStart(8)} KB`);
}

console.log(`\nDoctor verdict: ${failed === 0 ? 'HEALTHY' : `${failed} CHECK(S) FAILED`}.`);
process.exit(failed === 0 ? 0 : 1);
