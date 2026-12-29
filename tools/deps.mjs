#!/usr/bin/env node
/**
 * Zero-dependency ES module dependency graph & architecture boundary checker.
 * Usage:
 *   node tools/deps.mjs           # Summary, hotspots, boundary check
 *   node tools/deps.mjs --tree    # Also print per-module adjacency list
 *   node tools/deps.mjs --json    # Emit structured JSON graph report
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS_DIR = path.join(ROOT, 'js');

const PURE_CORE_MODULES = new Set([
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
]);

const EXPECTED_PURE_COUNT = 36;
const EXPECTED_THREE_COUNT = 12;
const ENTRY_ROOTS = new Set(['main.js', 'mesh-worker.js', 'world-worker.js']);

const args = new Set(process.argv.slice(2));
const AS_JSON = args.has('--json');
const SHOW_TREE = args.has('--tree');

const files = fs.readdirSync(JS_DIR).filter((f) => f.endsWith('.js')).sort();
const fileSet = new Set(files);

const importsMap = new Map();
const dependentsMap = new Map();
const threeUsers = [];
const brokenImports = [];

for (const f of files) {
  dependentsMap.set(f, []);
}

for (const f of files) {
  const src = fs.readFileSync(path.join(JS_DIR, f), 'utf8');
  const usesThree = /from\s+['"]three(?:\/|['"])/.test(src);
  if (usesThree) threeUsers.push(f);

  const deps = new Set();
  for (const m of src.matchAll(/(?:import|export)\s+(?:[^'"`]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)) {
    const raw = m[1];
    const resolved = path.posix.normalize(raw);
    const base = resolved.replace(/^\.\//, '');
    deps.add(base);
    if (!fileSet.has(base)) {
      brokenImports.push(`${f} -> ${raw}`);
    }
  }
  const sortedDeps = [...deps].sort();
  importsMap.set(f, sortedDeps);
  for (const d of sortedDeps) {
    if (dependentsMap.has(d)) dependentsMap.get(d).push(f);
  }
}

// 3-color DFS cycle detection
const state = new Map();
const cycles = [];
function dfs(u, stack) {
  state.set(u, 1);
  stack.push(u);
  for (const v of importsMap.get(u) || []) {
    if (!fileSet.has(v)) continue;
    const st = state.get(v) || 0;
    if (st === 1) {
      const idx = stack.indexOf(v);
      cycles.push(stack.slice(idx).concat(v).join(' -> '));
    } else if (st === 0) {
      dfs(v, stack);
    }
  }
  stack.pop();
  state.set(u, 2);
}
for (const f of files) {
  if (!state.get(f)) dfs(f, []);
}

const orphans = files.filter((f) => !ENTRY_ROOTS.has(f) && (dependentsMap.get(f) || []).length === 0);
const pureCoreViolations = [...PURE_CORE_MODULES].filter((f) => threeUsers.includes(f));
const pureModules = files.filter((f) => !threeUsers.includes(f));
const boundaryCountOk = pureModules.length === EXPECTED_PURE_COUNT && threeUsers.length === EXPECTED_THREE_COUNT;

const hotspotsByFanIn = files
  .map((f) => ({ file: f, fanIn: (dependentsMap.get(f) || []).length, fanOut: (importsMap.get(f) || []).length }))
  .sort((a, b) => b.fanIn - a.fanIn || a.file.localeCompare(b.file))
  .slice(0, 8);

const hotspotsByFanOut = files
  .map((f) => ({ file: f, fanIn: (dependentsMap.get(f) || []).length, fanOut: (importsMap.get(f) || []).length }))
  .sort((a, b) => b.fanOut - a.fanOut || a.file.localeCompare(b.file))
  .slice(0, 8);

const totalEdges = files.reduce((acc, f) => acc + (importsMap.get(f) || []).length, 0);
const ok =
  brokenImports.length === 0 &&
  cycles.length === 0 &&
  pureCoreViolations.length === 0 &&
  boundaryCountOk &&
  orphans.length === 0;

if (AS_JSON) {
  const modules = files.map((f) => ({
    file: f,
    layer: threeUsers.includes(f) ? 'three-renderer' : PURE_CORE_MODULES.has(f) ? 'pure-core' : 'pure-shell',
    usesThree: threeUsers.includes(f),
    imports: importsMap.get(f) || [],
    dependents: (dependentsMap.get(f) || []).sort(),
  }));
  console.log(
    JSON.stringify(
      {
        ok,
        totalModules: files.length,
        totalEdges,
        pureCount: pureModules.length,
        pureCoreCount: PURE_CORE_MODULES.size,
        threeCount: threeUsers.length,
        brokenImports,
        cycles,
        orphans,
        pureCoreViolations,
        threeModules: threeUsers,
        hotspotsByFanIn,
        hotspotsByFanOut,
        modules,
      },
      null,
      2
    )
  );
  process.exit(ok ? 0 : 1);
}

console.log(`ES Module Dependency Graph — ${files.length} modules, ${totalEdges} edges\n`);
console.log(`[${brokenImports.length === 0 ? 'PASS' : 'FAIL'}] Broken relative imports: ${brokenImports.length}`);
if (brokenImports.length) brokenImports.forEach((b) => console.log(`  - ${b}`));

console.log(`[${cycles.length === 0 ? 'PASS' : 'FAIL'}] Circular dependency cycles: ${cycles.length}`);
if (cycles.length) cycles.forEach((c) => console.log(`  - ${c}`));

console.log(`[${orphans.length === 0 ? 'PASS' : 'FAIL'}] Orphan modules (excl. main.js, mesh-worker.js, world-worker.js): ${orphans.length}`);
if (orphans.length) console.log(`  - ${orphans.join(', ')}`);

console.log(
  `[${pureCoreViolations.length === 0 && boundaryCountOk ? 'PASS' : 'FAIL'}] Architecture boundary: ` +
    `${pureModules.length} pure-JS (${PURE_CORE_MODULES.size} core) / ${threeUsers.length} Three.js`
);
if (pureCoreViolations.length) console.log(`  - Core violations: ${pureCoreViolations.join(', ')}`);

console.log(`\nThree.js renderer modules (${threeUsers.length}):`);
console.log(`  ${threeUsers.join(', ')}`);

console.log('\nTop fan-in hotspots (most imported):');
for (const h of hotspotsByFanIn) {
  console.log(`  ${h.file.padEnd(22)} fanIn=${String(h.fanIn).padStart(2)}  fanOut=${String(h.fanOut).padStart(2)}`);
}

console.log('\nTop fan-out hotspots (most dependencies):');
for (const h of hotspotsByFanOut) {
  console.log(`  ${h.file.padEnd(22)} fanOut=${String(h.fanOut).padStart(2)}  fanIn=${String(h.fanIn).padStart(2)}`);
}

if (SHOW_TREE) {
  console.log('\nModule adjacency list:');
  for (const f of files) {
    const deps = importsMap.get(f) || [];
    console.log(`  ${f} -> [${deps.join(', ')}]`);
  }
}

console.log(`\nGraph verdict: ${ok ? 'CLEAN DAG' : 'FAILED'}.`);
process.exit(ok ? 0 : 1);
