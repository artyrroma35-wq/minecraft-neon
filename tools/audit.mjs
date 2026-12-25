#!/usr/bin/env node
/**
 * Repository & deployment audit for minecraft-neon.
 * Usage:
 *   node tools/audit.mjs         # Local checks (syntax, tests, GLB, hygiene, secrets)
 *   node tools/audit.mjs --live  # Also verify Firebase Hosting & GitHub Pages endpoints
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE = process.argv.includes('--live');

const results = [];
let failed = 0;

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failed++;
  const tag = ok ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${name}${detail ? ` — ${detail}` : ''}`);
}

function runNode(args, label) {
  const res = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 60_000,
  });
  const ok = res.status === 0;
  const tail = (res.stdout || res.stderr || '').trim().split('\n').pop() || `exit ${res.status}`;
  record(label, ok, ok ? tail : `exit ${res.status}: ${tail}`);
  return ok;
}

function walkFiles(dir, skipDirs = new Set()) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(full, skipDirs));
    else if (ent.isFile()) out.push(full);
  }
  return out;
}

console.log(`Auditing ${ROOT}\n`);

// 1. JS syntax check
const jsDir = path.join(ROOT, 'js');
const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
let syntaxBad = [];
for (const f of jsFiles) {
  const r = spawnSync(process.execPath, ['--check', path.join(jsDir, f)], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (r.status !== 0) syntaxBad.push(f);
}
record(
  'JS syntax (js/*.js)',
  syntaxBad.length === 0,
  syntaxBad.length ? `failed: ${syntaxBad.join(', ')}` : `${jsFiles.length}/${jsFiles.length} OK`
);

// 2. Test suites
for (const testRel of ['tests/core.test.mjs', 'tests/multiplayer.test.mjs', 'tests/models.test.mjs']) {
  if (fs.existsSync(path.join(ROOT, testRel))) {
    runNode([testRel], `Test suite (${testRel})`);
  } else {
    record(`Test suite (${testRel})`, false, 'missing');
  }
}

// 3. GLB binary sanity & size budget
const modelDir = path.join(ROOT, 'assets', 'models');
const glbFiles = fs.existsSync(modelDir)
  ? fs.readdirSync(modelDir).filter((f) => f.endsWith('.glb')).sort()
  : [];
let glbBytes = 0;
let glbBad = [];
for (const f of glbFiles) {
  const buf = fs.readFileSync(path.join(modelDir, f));
  glbBytes += buf.length;
  if (buf.length < 20) { glbBad.push(`${f}:too_short`); continue; }
  const magic = buf.readUInt32LE(0);
  const ver = buf.readUInt32LE(4);
  const len = buf.readUInt32LE(8);
  if (magic !== 0x46546c67 || ver !== 2 || len !== buf.length) {
    glbBad.push(`${f}:bad_header`);
  }
}
record(
  'GLB models (assets/models/*.glb)',
  glbFiles.length > 0 && glbBad.length === 0,
  glbBad.length
    ? glbBad.join(', ')
    : `${glbFiles.length} models, ${(glbBytes / 1024).toFixed(1)} KB total`
);

// 3b. Audio assets sanity & size budget
const audioDir = path.join(ROOT, 'assets', 'audio');
const mp3Files = fs.existsSync(audioDir)
  ? fs.readdirSync(audioDir).filter((f) => f.endsWith('.mp3')).sort()
  : [];
const mp3Bytes = mp3Files.reduce((acc, f) => acc + fs.statSync(path.join(audioDir, f)).size, 0);
record(
  'Audio assets (assets/audio/*.mp3)',
  mp3Files.length >= 44 && mp3Bytes < 100 * 1024 * 1024,
  `${mp3Files.length} clips, ${(mp3Bytes / 1024).toFixed(1)} KB total`
);

// 4. Deploy & Git hygiene
const fbPath = path.join(ROOT, 'firebase.json');
const fb = JSON.parse(fs.readFileSync(fbPath, 'utf8'));
const ignores = fb?.hosting?.ignore || [];
const requiredIgnores = ['archives-vault/**', 'tools/**', 'tests/**', 'database.rules.json'];
const missingIgnores = requiredIgnores.filter((p) => !ignores.includes(p));
record(
  'firebase.json hosting.ignore',
  missingIgnores.length === 0,
  missingIgnores.length ? `missing: ${missingIgnores.join(', ')}` : `${ignores.length} rules OK`
);

const gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
record(
  '.gitignore excludes archives-vault/',
  /^archives-vault\/?$/m.test(gi),
  /^archives-vault\/?$/m.test(gi) ? 'present' : 'MISSING'
);

// 5. Deployable bundle weight (excludes .git, .firebase, node_modules, archives-vault, tests, tools)
const SKIP_DEPLOY = new Set(['.git', '.firebase', 'node_modules', 'archives-vault', 'tests', 'tools']);
const deployFiles = walkFiles(ROOT, SKIP_DEPLOY).filter((p) => {
  const b = path.basename(p);
  return !['firebase.json', '.firebaserc', '.gitignore', 'database.rules.json', 'README.md'].includes(b);
});
const deployBytes = deployFiles.reduce((acc, p) => acc + fs.statSync(p).size, 0);
record(
  'Deployable site footprint',
  deployBytes < 500 * 1024 * 1024,
  `${deployFiles.length} files, ${(deployBytes / 1024).toFixed(1)} KB (host limit ~1 GB GitHub Pages / 10 GB Firebase)`
);

// 6. Secret pattern scan (never logs matched values)
// Note: Firebase Web API key (AIza...) in js/firebase-config.js is intentionally public per Firebase docs.
const scanFiles = walkFiles(ROOT, new Set(['.git', '.firebase', 'node_modules', 'archives-vault']));
const SECRET_PATTERNS = [
  { name: 'github_pat', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/ },
  { name: 'github_fine_pat', re: /\bgithub_pat_[A-Za-z0-9_]{30,}\b/ },
  { name: 'private_key', re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'google_oauth_secret', re: /\bGOCSPX-[A-Za-z0-9_-]{16,}\b/ },
  { name: 'aws_access_key', re: /\bAKIA[0-9A-Z]{16}\b/ },
];
const secretHits = [];
for (const f of scanFiles) {
  const ext = path.extname(f).toLowerCase();
  if (!['.js', '.mjs', '.cjs', '.json', '.html', '.css', '.md', '.py', '.yml', '.yaml'].includes(ext)) continue;
  const text = fs.readFileSync(f, 'utf8');
  for (const pat of SECRET_PATTERNS) {
    if (pat.re.test(text)) {
      secretHits.push(`${path.relative(ROOT, f)}:${pat.name}`);
    }
  }
}
record(
  'Secret scan (repo files)',
  secretHits.length === 0,
  secretHits.length ? `hits: ${secretHits.join(', ')}` : `${scanFiles.length} files scanned, 0 leaks`
);

// 7. Live endpoint checks (--live)
if (LIVE) {
  console.log('\nChecking live deployments...');
  const endpoints = [
    { url: 'https://minecraft-neon-2026.web.app/', expectType: 'text/html' },
    { url: 'https://minecraft-neon-2026.web.app/js/noise.js', expectType: 'javascript' },
    { url: 'https://minecraft-neon-2026.web.app/js/textures.js', expectType: 'javascript' },
    { url: 'https://minecraft-neon-2026.web.app/css/style.css', expectType: 'text/css' },
    { url: 'https://minecraft-neon-2026.web.app/assets/models/pig.glb', expectType: 'gltf' },
    { url: 'https://artyrroma35-wq.github.io/minecraft-neon/', expectType: 'text/html' },
  ];
  for (const ep of endpoints) {
    try {
      const t0 = performance.now();
      const res = await fetch(ep.url, { method: 'HEAD', redirect: 'follow' });
      const ms = Math.round(performance.now() - t0);
      const ct = res.headers.get('content-type') || '';
      const cc = res.headers.get('cache-control') || '';
      const ok = res.status === 200 && ct.toLowerCase().includes(ep.expectType);
      record(
        `Live ${new URL(ep.url).host}${new URL(ep.url).pathname}`,
        ok,
        `HTTP ${res.status}, ${ms}ms, type=${ct.split(';')[0]}, cc=${cc || 'none'}`
      );
    } catch (err) {
      record(`Live ${ep.url}`, false, String(err.message || err));
    }
  }
}

console.log(`\nSummary: ${results.length - failed}/${results.length} passed, ${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
