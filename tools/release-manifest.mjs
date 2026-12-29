#!/usr/bin/env node
/**
 * Deterministic SHA-256 release manifest generator for deployable site files.
 * Matches tools/audit.mjs deploy filter (excludes tests, tools, docs, .github,
 * archives-vault, and repository metadata files).
 *
 * Usage:
 *   node tools/release-manifest.mjs [--out <path>] [--json]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SKIP_DIRS = new Set([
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

function walk(dir, base = ROOT) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...walk(full, base));
    } else if (ent.isFile()) {
      const rel = path.relative(base, full).split(path.sep).join('/');
      if (!rel.includes('/') && SKIP_ROOT_FILES.has(ent.name)) continue;
      out.push({ full, rel });
    }
  }
  return out;
}

export function collectReleaseFiles(base = ROOT) {
  return walk(base, base).map((f) => f.rel).sort((a, b) => a.localeCompare(b));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  let outPath = null;
  const asJson = args.includes('--json');
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out' && args[i + 1]) outPath = path.resolve(args[++i]);
    else if (args[i].startsWith('--out=')) outPath = path.resolve(args[i].slice(6));
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const files = walk(ROOT).sort((a, b) => a.rel.localeCompare(b.rel));
  let totalBytes = 0;
  const entries = files.map(({ full, rel }) => {
    const buf = fs.readFileSync(full);
    totalBytes += buf.length;
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    return { path: rel, bytes: buf.length, sha256 };
  });

  const output = asJson
    ? `${JSON.stringify({ version: pkg.version, fileCount: entries.length, totalBytes, files: entries }, null, 2)}\n`
    : `${entries.map((e) => `${e.sha256}  ${e.path}`).join('\n')}\n`;

  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, output, 'utf8');
    console.log(`Wrote ${entries.length} entries (${(totalBytes / 1024).toFixed(1)} KB) -> ${outPath}`);
  } else {
    process.stdout.write(output);
  }
}
