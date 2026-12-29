#!/usr/bin/env node
/**
 * Repository & deployment audit for minecraft-neon.
 * Usage:
 *   node tools/audit.mjs                    # Local checks
 *   node tools/audit.mjs --live             # Also verify Firebase Hosting, GitHub Pages & /docs/ Hub
 *   node tools/audit.mjs --json-out <file>  # Save structured audit report JSON
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE = process.argv.includes('--live');
let jsonOut = null;
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--json-out' && process.argv[i + 1]) jsonOut = path.resolve(process.argv[++i]);
  else if (process.argv[i].startsWith('--json-out=')) jsonOut = path.resolve(process.argv[i].slice(11));
}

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

// 1. JS syntax check (js/*.js, tools/*.mjs, docs/hub.js)
const syntaxTargets = [];
for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter((n) => n.endsWith('.js')).sort()) {
  syntaxTargets.push(path.join('js', f));
}
for (const f of fs.readdirSync(path.join(ROOT, 'tools')).filter((n) => n.endsWith('.mjs')).sort()) {
  syntaxTargets.push(path.join('tools', f));
}
if (fs.existsSync(path.join(ROOT, 'docs', 'hub.js'))) {
  syntaxTargets.push(path.join('docs', 'hub.js'));
}
if (fs.existsSync(path.join(ROOT, 'sw.js'))) {
  syntaxTargets.push('sw.js');
}
const syntaxBad = [];
for (const rel of syntaxTargets) {
  const r = spawnSync(process.execPath, ['--check', path.join(ROOT, rel)], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (r.status !== 0) syntaxBad.push(rel);
}
record(
  'JS syntax (js/, tools/, docs/hub.js)',
  syntaxBad.length === 0,
  syntaxBad.length ? `failed: ${syntaxBad.join(', ')}` : `${syntaxTargets.length}/${syntaxTargets.length} OK`
);

// 2. Test suites
for (const testRel of ['tests/core.test.mjs', 'tests/multiplayer.test.mjs', 'tests/models.test.mjs', 'tests/textures.test.mjs']) {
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
const glbBad = [];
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
const requiredIgnores = [
  'archives-vault/**',
  'tools/**',
  'tests/**',
  'docs/**',
  'types/**',
  '.vscode/**',
  'database.rules.json',
  'database.rules.strict-auth.json',
  'package.json',
  'jsconfig.json',
  'minecraft-neon.code-workspace',
  'ROADMAP.md',
  'README.ru.md',
  'CITATION.cff',
  'LICENSE',
  'CHANGELOG.md',
];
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

// 5. Deployable bundle weight (excludes non-runtime metadata, IDE, docs, tools, tests)
const SKIP_DEPLOY = new Set([
  '.git',
  '.firebase',
  '.github',
  '.vscode',
  'node_modules',
  'archives-vault',
  'tests',
  'tools',
  'types',
  'docs',
]);
const SKIP_ROOT_FILES = new Set([
  'firebase.json',
  '.firebaserc',
  '.gitignore',
  'database.rules.json',
  'database.rules.strict-auth.json',
  'README.md',
  'README.ru.md',
  'FAREWELL.md',
  'ROADMAP.md',
  'CITATION.cff',
  'jsconfig.json',
  'minecraft-neon.code-workspace',
  'package.json',
  'LICENSE',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  '.editorconfig',
  '.gitattributes',
]);
const deployFiles = walkFiles(ROOT, SKIP_DEPLOY).filter((p) => {
  const rel = path.relative(ROOT, p);
  return rel.includes(path.sep) || !SKIP_ROOT_FILES.has(path.basename(p));
});
const deployBytes = deployFiles.reduce((acc, p) => acc + fs.statSync(p).size, 0);
record(
  'Deployable site footprint',
  deployBytes < 500 * 1024 * 1024,
  `${deployFiles.length} files, ${(deployBytes / 1024).toFixed(1)} KB (host limit ~1 GB GitHub Pages / 10 GB Firebase)`
);

// 5b. Project governance & community files
const requiredGov = [
  'LICENSE',
  'package.json',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  'ROADMAP.md',
  'README.ru.md',
  'CITATION.cff',
  '.github/release.yml',
  '.github/SUPPORT.md',
  '.github/PULL_REQUEST_TEMPLATE.md',
  '.github/ISSUE_TEMPLATE/bug_report.yml',
  '.github/ISSUE_TEMPLATE/performance_report.yml',
];
const missingGov = requiredGov.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
record(
  'Project governance files',
  missingGov.length === 0,
  missingGov.length ? `missing: ${missingGov.join(', ')}` : `${requiredGov.length}/${requiredGov.length} present`
);

// 5c. JSON configs valid (runtime + IDE + Hub)
const jsonConfigs = [
  'package.json',
  'manifest.webmanifest',
  'firebase.json',
  'database.rules.json',
  'database.rules.strict-auth.json',
  'jsconfig.json',
  '.vscode/settings.json',
  '.vscode/tasks.json',
  '.vscode/extensions.json',
  'minecraft-neon.code-workspace',
  'docs/project-stats.json',
];
const badJson = [];
for (const rel of jsonConfigs) {
  try {
    JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  } catch (err) {
    badJson.push(`${rel} (${err.message})`);
  }
}
record(
  'JSON configs valid',
  badJson.length === 0,
  badJson.length ? badJson.join(', ') : `${jsonConfigs.length}/${jsonConfigs.length} valid`
);

// 5d. Version metadata aligned
const pkgMeta = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const baseVer = String(pkgMeta.version || '').split('-')[0].replace(/\.0$/, '');
const displayVer = /-pre/i.test(String(pkgMeta.version || '')) ? `${baseVer} pre-release` : baseVer;
const idxHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const webManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
const readmeTxt = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const titleTag = (idxHtml.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
const ogTitle = (idxHtml.match(/property="og:title"\s+content="([^"]*)"/i) || [])[1] || '';
const readmeH1 = (readmeTxt.match(/^#\s+.+$/m) || [])[0] || '';
const verMismatches = [];
if (!displayVer || !titleTag.includes(displayVer)) verMismatches.push('index.html:<title>');
if (!displayVer || !ogTitle.includes(displayVer)) verMismatches.push('index.html:og:title');
if (!displayVer || !String(webManifest.name || '').includes(displayVer)) verMismatches.push('manifest.webmanifest:name');
if (!displayVer || !readmeH1.includes(displayVer)) verMismatches.push('README.md:#');
record(
  'Version metadata aligned',
  verMismatches.length === 0,
  verMismatches.length ? `mismatch: ${verMismatches.join(', ')}` : `${displayVer} synced across HTML, manifest, README & package.json`
);

// 5e. All Markdown local links & <img src> valid (resolved relative to each file's dir)
const mdFiles = [
  'README.md',
  'README.ru.md',
  'FAREWELL.md',
  'ROADMAP.md',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  '.github/SUPPORT.md',
];
const docsDir = path.join(ROOT, 'docs');
if (fs.existsSync(docsDir)) {
  for (const f of fs.readdirSync(docsDir).filter((n) => n.endsWith('.md')).sort()) {
    mdFiles.push(path.join('docs', f));
  }
}
const brokenLinks = [];
let localChecked = 0;
for (const rel of mdFiles) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const dir = path.dirname(full);
  const txt = fs.readFileSync(full, 'utf8');
  const refs = new Set();
  for (const m of txt.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) refs.add(m[1]);
  for (const m of txt.matchAll(/\bsrc="([^"]+)"/g)) refs.add(m[1]);
  for (const raw of refs) {
    if (/^(?:https?:|mailto:|#)/i.test(raw)) continue;
    const clean = raw.split('#')[0].split('?')[0];
    if (!clean) continue;
    localChecked++;
    if (!fs.existsSync(path.resolve(dir, clean))) {
      brokenLinks.push(`${rel} -> ${clean}`);
    }
  }
}
record(
  'Markdown local links valid',
  brokenLinks.length === 0,
  brokenLinks.length ? `broken: ${brokenLinks.join(', ')}` : `${localChecked}/${localChecked} links across ${mdFiles.length} docs`
);

// 5f. ES module dependency graph & pure-JS boundary
runNode(['tools/deps.mjs'], 'ES module graph & pure-JS boundary');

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
  if (!['.js', '.mjs', '.cjs', '.json', '.html', '.css', '.md', '.py', '.yml', '.yaml', '.cff'].includes(ext)) continue;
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
    { url: 'https://artyrroma35-wq.github.io/minecraft-neon/docs/', expectType: 'text/html' },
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

if (jsonOut) {
  fs.mkdirSync(path.dirname(jsonOut), { recursive: true });
  const report = {
    version: pkgMeta.version,
    timestamp: new Date().toISOString(),
    live: LIVE,
    passed: results.length - failed,
    failed,
    total: results.length,
    checks: results,
  };
  fs.writeFileSync(jsonOut, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`\nSaved JSON report -> ${jsonOut}`);
}

console.log(`\nSummary: ${results.length - failed}/${results.length} passed, ${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
