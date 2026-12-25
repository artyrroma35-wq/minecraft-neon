#!/usr/bin/env node
/**
 * Zero-dependency static dev server for Minecraft Neon Edition & Project Hub.
 * Usage:
 *   node tools/dev.mjs [--port 8080] [--host 127.0.0.1] [--quiet]
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RESERVED_PORTS = new Set([45157, 45158]);
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const STARTED_AT = Date.now();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.yml': 'text/yaml; charset=utf-8',
  '.yaml': 'text/yaml; charset=utf-8',
  '.woff2': 'font/woff2',
};

function parseArgs(argv) {
  let host = '127.0.0.1';
  let port = 8080;
  let quiet = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if ((a === '--port' || a === '-p') && argv[i + 1]) {
      port = Number(argv[++i]);
    } else if (a.startsWith('--port=')) {
      port = Number(a.slice(7));
    } else if ((a === '--host' || a === '-H') && argv[i + 1]) {
      host = argv[++i];
    } else if (a.startsWith('--host=')) {
      host = a.slice(7);
    } else if (a === '--quiet' || a === '-q') {
      quiet = true;
    } else if (a === '--help' || a === '-h') {
      console.log('Usage: node tools/dev.mjs [--port 8080] [--host 127.0.0.1] [--quiet]');
      process.exit(0);
    }
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`Invalid port: ${port}`);
    process.exit(1);
  }
  if (RESERVED_PORTS.has(port)) {
    console.error(`Port ${port} is reserved; choose another port (e.g. 8080 or 5173).`);
    process.exit(1);
  }
  return { host, port, quiet };
}

const { host, port, quiet } = parseArgs(process.argv.slice(2));

function sendFile(res, method, filePath, stat) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-store',
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let reqPath = '/';
  try {
    reqPath = decodeURIComponent(new URL(req.url || '/', `http://${host}:${port}`).pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  // Dev-only metadata endpoints
  if (reqPath === '/__dev/health') {
    const body = JSON.stringify({
      ok: true,
      version: PKG.version,
      uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000),
      root: ROOT,
    });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-store',
    });
    if (method === 'HEAD') res.end();
    else res.end(body);
    return;
  }

  if (reqPath === '/__dev/stats.json') {
    const statsPath = path.join(ROOT, 'docs', 'project-stats.json');
    fs.stat(statsPath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end('{"error":"docs/project-stats.json not found"}');
        return;
      }
      sendFile(res, method, statsPath, stat);
    });
    return;
  }

  const candidate = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.resolve(ROOT, `.${candidate}`);
  const rel = path.relative(ROOT, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(resolved, (err, stat) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    if (stat.isDirectory()) {
      if (!reqPath.endsWith('/')) {
        res.writeHead(301, { Location: `${reqPath}/`, 'Cache-Control': 'no-store' });
        res.end();
        return;
      }
      const indexFile = path.join(resolved, 'index.html');
      fs.stat(indexFile, (iErr, iStat) => {
        if (iErr || !iStat.isFile()) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
          return;
        }
        sendFile(res, method, indexFile, iStat);
      });
      return;
    }
    if (!stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    sendFile(res, method, resolved, stat);
  });
});

server.listen(port, host, () => {
  if (!quiet) {
    console.log(`Minecraft Neon dev server ready (Cache-Control: no-store)`);
    console.log(`  Game:        http://${host}:${port}/`);
    console.log(`  Project Hub: http://${host}:${port}/docs/`);
    console.log(`  Dev Health:  http://${host}:${port}/__dev/health`);
    console.log(`  Root:        ${ROOT}`);
  }
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  });
}
