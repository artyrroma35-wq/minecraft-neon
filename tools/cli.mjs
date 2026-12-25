#!/usr/bin/env node
/**
 * Unified zero-dependency developer CLI for Minecraft Neon Edition.
 * Usage:
 *   npm run mc -- <command> [args...]
 *   node tools/cli.mjs status
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const USE_COLOR = process.stdout.isTTY && !process.env.NO_COLOR;
const c = {
  reset: USE_COLOR ? '\x1b[0m' : '',
  bold: USE_COLOR ? '\x1b[1m' : '',
  dim: USE_COLOR ? '\x1b[2m' : '',
  teal: USE_COLOR ? '\x1b[36m' : '',
  green: USE_COLOR ? '\x1b[32m' : '',
  amber: USE_COLOR ? '\x1b[33m' : '',
  red: USE_COLOR ? '\x1b[31m' : '',
};

function runNode(scriptRel, extraArgs = []) {
  const res = spawnSync(process.execPath, [path.join(ROOT, scriptRel), ...extraArgs], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  return res.status ?? 1;
}

function git(args) {
  const res = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' },
  });
  return res.status === 0 ? res.stdout.trim() : 'unknown';
}

function printStatus() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const statsPath = path.join(ROOT, 'docs', 'project-stats.json');
  const stats = fs.existsSync(statsPath) ? JSON.parse(fs.readFileSync(statsPath, 'utf8')) : null;
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const head = git(['rev-parse', '--short', 'HEAD']);
  const dirtyRaw = git(['status', '--porcelain']);
  const dirty = dirtyRaw === 'unknown' ? '?' : dirtyRaw ? dirtyRaw.split('\n').filter(Boolean).length : 0;
  const tagsRaw = git(['tag', '-l']);
  const tags = tagsRaw === 'unknown' || !tagsRaw ? 0 : tagsRaw.split('\n').filter(Boolean).length;

  console.log(`${c.bold}${c.teal}Minecraft Neon Edition${c.reset} ${c.dim}v${pkg.version}${c.reset}`);
  console.log('─'.repeat(54));
  console.log(`  Node.js     : ${process.version}`);
  console.log(`  Git         : ${branch} @ ${head} (${dirty} dirty, ${tags} tags)`);
  console.log(`  Repository  : ${ROOT}`);
  if (stats) {
    console.log(
      `  Modules     : ${stats.counts.jsModules} JS (${stats.counts.pureJsModules} pure / ${stats.counts.threeModules} Three.js, ${stats.counts.totalLoc.toLocaleString('en-US')} LOC)`
    );
    console.log(
      `  Content     : ${stats.counts.blocksExclAir} blocks, ${stats.counts.items} items, ${stats.counts.biomes} biomes, ${stats.counts.recipes} recipes`
    );
    console.log(
      `  Deploy size : ${stats.counts.deployableFiles} files (${stats.counts.deployableKB} KB) — 0 npm deps`
    );
  } else {
    console.log(`  Stats       : ${c.amber}missing docs/project-stats.json (run npm run stats)${c.reset}`);
  }
  console.log(`  Live Demo   : ${pkg.homepage}`);
  console.log('  Project Hub : https://artyrroma35-wq.github.io/minecraft-neon/docs/');
  console.log(`\n${c.bold}Quick commands:${c.reset}`);
  console.log('  npm run dev         Start Game (/) & Project Hub (/docs/)');
  console.log('  npm run verify      doctor + deps + stats:check + audit');
  console.log('  npm test            core + multiplayer + models tests');
  console.log('  npm run deps        ES module graph & boundary check');
  console.log('  npm run bench:md    CHUNK_HEIGHT=128 benchmark table');
  console.log('  npm run audit:live  Verify Firebase, Pages & /docs/ Hub');
  return 0;
}

function printHelp() {
  console.log(`${c.bold}mc — Minecraft Neon Developer CLI${c.reset}\n`);
  console.log('Usage: npm run mc -- <command> [args]\n');
  console.log('Commands:');
  console.log('  status      Show compact repository & engine status dashboard');
  console.log('  dev | hub   Start local server (Game at /, Project Hub at /docs/)');
  console.log('  verify      Run doctor + deps + stats:check + audit');
  console.log('  preflight   Run doctor + audit');
  console.log('  test        Run core, multiplayer, and models test suites');
  console.log('  doctor      Run environment, boundary, and workspace diagnostics');
  console.log('  audit       Run local repository & hygiene audit');
  console.log('  audit:live  Run local + live hosting/Pages/Hub endpoint checks');
  console.log('  deps        Inspect ES module dependency graph (--tree / --json)');
  console.log('  stats       Regenerate docs/project-stats.json (--check)');
  console.log('  bench       Run CHUNK_HEIGHT=128 benchmark (--markdown)');
  console.log('  manifest    Emit SHA-256 manifest for deployable files');
  console.log('  help        Print this help message');
  return 0;
}

const [cmd = 'status', ...rest] = process.argv.slice(2);
let exitCode = 0;

switch (cmd) {
  case 'status':
    exitCode = printStatus();
    break;
  case 'dev':
  case 'hub':
  case 'studio':
    exitCode = runNode('tools/dev.mjs', rest);
    break;
  case 'verify': {
    const steps = [
      ['tools/doctor.mjs', []],
      ['tools/deps.mjs', []],
      ['tools/stats.mjs', ['--check']],
      ['tools/audit.mjs', []],
    ];
    for (const [script, a] of steps) {
      exitCode = runNode(script, a);
      if (exitCode !== 0) break;
    }
    break;
  }
  case 'preflight':
    exitCode = runNode('tools/doctor.mjs', []);
    if (exitCode === 0) exitCode = runNode('tools/audit.mjs', []);
    break;
  case 'test': {
    for (const t of ['tests/core.test.mjs', 'tests/multiplayer.test.mjs', 'tests/models.test.mjs']) {
      exitCode = runNode(t, []);
      if (exitCode !== 0) break;
    }
    break;
  }
  case 'doctor':
    exitCode = runNode('tools/doctor.mjs', rest);
    break;
  case 'audit':
    exitCode = runNode('tools/audit.mjs', rest);
    break;
  case 'audit:live':
    exitCode = runNode('tools/audit.mjs', ['--live', ...rest]);
    break;
  case 'deps':
    exitCode = runNode('tools/deps.mjs', rest);
    break;
  case 'stats':
    exitCode = runNode('tools/stats.mjs', rest);
    break;
  case 'bench':
    exitCode = runNode('tools/bench.mjs', rest);
    break;
  case 'manifest':
    exitCode = runNode('tools/release-manifest.mjs', rest);
    break;
  case 'help':
  case '-h':
  case '--help':
    exitCode = printHelp();
    break;
  default:
    console.error(`${c.red}Unknown command: ${cmd}${c.reset}\n`);
    printHelp();
    exitCode = 1;
}

process.exit(exitCode);
