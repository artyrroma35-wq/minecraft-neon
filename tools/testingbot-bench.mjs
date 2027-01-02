#!/usr/bin/env node
/**
 * Zero-dependency Real-Device Benchmark Runner for TestingBot (W3C WebDriver + REST v1).
 * Uses native Node.js >=20 fetch() — zero npm packages required.
 *
 * Env:
 *   TESTINGBOT_KEY     (required unless --list)
 *   TESTINGBOT_SECRET  (required unless --list)
 *
 * Usage:
 *   node tools/testingbot-bench.mjs --list
 *   node tools/testingbot-bench.mjs --profile budget-android --duration 15 --out-dir ./bench-out
 *   node tools/testingbot-bench.mjs --profile custom --platform Android --device "Galaxy A54" --version 13
 */
import fs from 'node:fs';
import path from 'node:path';

const TB_API = 'https://api.testingbot.com/v1';
const TB_HUB = 'https://hub.testingbot.com/wd/hub';

function parseArgs(argv) {
  const opts = {
    list: false,
    dryRun: false,
    profile: 'budget-android',
    platform: '',
    device: '',
    version: '',
    duration: 15,
    url: 'https://minecraft-neon-2026.web.app/',
    extraQuery: '',
    outDir: '.',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i] ?? '';
    if (a === '--list') opts.list = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--profile') opts.profile = next();
    else if (a === '--platform') opts.platform = next();
    else if (a === '--device') opts.device = next();
    else if (a === '--version') opts.version = next();
    else if (a === '--duration') opts.duration = Math.max(5, Math.min(60, Number(next()) || 15));
    else if (a === '--url') opts.url = next();
    else if (a === '--extra-query') opts.extraQuery = next();
    else if (a === '--out-dir') opts.outDir = next();
  }
  return opts;
}

function authHeader(key, secret) {
  return 'Basic ' + Buffer.from(`${key}:${secret}`).toString('base64');
}

async function fetchDeviceCatalog(key, secret) {
  const headers = { Accept: 'application/json' };
  if (key && secret) headers.Authorization = authHeader(key, secret);
  const res = await fetch(`${TB_API}/devices`, { headers });
  if (!res.ok) {
    throw new Error(`TestingBot /v1/devices returned HTTP ${res.status}`);
  }
  const data = await res.json();
  return Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
}

function pickRealDevice(devices, opts) {
  const wantPlatform = (
    opts.platform ||
    (opts.profile === 'ios' ? 'iOS' : 'Android')
  ).toLowerCase();

  const pool = devices.filter((d) => {
    const p = String(d.platform_name || d.platform || '').toLowerCase();
    return p === wantPlatform;
  });
  const avail = pool.filter((d) => d.available !== false);
  const candidates = avail.length ? avail : pool;

  if (opts.device) {
    const re = new RegExp(opts.device, 'i');
    const matched = candidates.filter((d) => {
      const nameOk = re.test(String(d.name || '')) || re.test(String(d.model_number || ''));
      const verOk = !opts.version || String(d.version || '').startsWith(String(opts.version));
      return nameOk && verOk;
    });
    if (matched.length > 0) return matched[0];
    return {
      name: opts.device,
      version: opts.version || '',
      platform_name: wantPlatform === 'ios' ? 'iOS' : 'Android',
      resolution: 'custom',
    };
  }

  if (candidates.length === 0) {
    throw new Error(`No real ${wantPlatform} devices found in TestingBot catalog`);
  }

  if (wantPlatform === 'ios') {
    const scoreIos = (d) => {
      const n = String(d.name || '');
      if (/iPhone (SE|11|12|13)\b/i.test(n)) return 100;
      if (/iPhone 14\b/i.test(n)) return 80;
      if (/iPhone 15\b/i.test(n)) return 60;
      if (/iPhone/i.test(n)) return 40;
      return 10;
    };
    candidates.sort((a, b) => scoreIos(b) - scoreIos(a));
    return candidates[0];
  }

  if (opts.profile === 'budget-android') {
    const scoreBudget = (d) => {
      const n = String(d.name || '');
      let s = 0;
      if (/redmi|moto g|galaxy a(0|1|2|3)|galaxy m|poco|nokia|realme|oppo a|vivo y/i.test(n)) s += 120;
      else if (/galaxy a5|pixel [4567]a|oneplus nord/i.test(n)) s += 80;
      else if (/galaxy s(9|10|20|21)|pixel [567]\b/i.test(n)) s += 50;
      else s += 20;
      const ver = parseFloat(String(d.version || '14')) || 14;
      if (ver >= 11 && ver <= 14) s += 15;
      return s;
    };
    candidates.sort((a, b) => scoreBudget(b) - scoreBudget(a));
    return candidates[0];
  }

  // mid-android
  const scoreMid = (d) => {
    const n = String(d.name || '');
    if (/galaxy a5|pixel [678]a|pixel [78]\b|galaxy s2[23]/i.test(n)) return 100;
    if (/galaxy|pixel|oneplus|xiaomi/i.test(n)) return 60;
    return 20;
  };
  candidates.sort((a, b) => scoreMid(b) - scoreMid(a));
  return candidates[0];
}

async function wdReq(method, endpoint, body, key, secret) {
  const res = await fetch(`${TB_HUB}${endpoint}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: authHeader(key, secret),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!res.ok || json?.value?.error) {
    const msg = json?.value?.message || json?.message || text.slice(0, 300);
    throw new Error(`WebDriver ${method} ${endpoint} failed (HTTP ${res.status}): ${msg}`);
  }
  return json;
}

function buildTargetUrl(base, duration, extraQuery) {
  const u = new URL(base);
  u.searchParams.set('bench', String(duration));
  if (extraQuery) {
    for (const part of extraQuery.split('&')) {
      const [k, v] = part.split('=');
      if (k) u.searchParams.set(k.trim(), (v ?? '1').trim());
    }
  }
  return u.toString();
}

function formatMarkdown(device, targetUrl, bench, sessionId) {
  const lines = [
    `## Real-Device Benchmark — ${device.name} (${device.platform_name || 'Android'} ${device.version || ''})`,
    '',
    `- **Target URL:** \`${targetUrl}\``,
    `- **TestingBot Session:** \`${sessionId}\``,
    `- **Device:** \`${device.name}\` (${device.model_number || 'n/a'}, ${device.resolution || 'n/a'})`,
    '',
    '| Metric | Value |',
    '| :--- | :--- |',
    `| Backend / GPU | \`${bench.backend}\` / \`${bench.gpuRenderer}\` |`,
    `| Tier / Preset / RD | \`${bench.tier}\` (${bench.tierReason || 'auto'}) / \`${bench.preset}\` / \`${bench.renderDistance}\` chunks |`,
    `| Avg / Median FPS | **${bench.fpsAvg}** / ${bench.fpsMedian} FPS |`,
    `| 5% Low / 1% Low FPS | ${bench.fps5Low} / **${bench.fps1Low}** FPS |`,
    `| Frame Time Avg / P95 / Max | ${bench.frameMsAvg} / ${bench.frameMsP95} / ${bench.frameMsMax} ms |`,
    `| Jank (>33ms) / Stutter (>50ms) | ${bench.jankFrames} / ${bench.stutterFrames} (of ${bench.frames} frames) |`,
    `| Cold Boot / World Ready | ${bench.coldBootMs} ms / ${bench.worldReadyMs} ms |`,
    `| Chunks Loaded / Meshed | ${bench.chunksLoaded} / ${bench.chunkMeshes} |`,
    `| Worker Gen / Mesh Avg | ${bench.chunkGenAvgMs} ms (${bench.chunkGenCount}) / ${bench.chunkMeshAvgMs} ms (${bench.chunkMeshCount}) |`,
    `| Draw Calls Avg / Max | ${bench.drawCallsAvg} / ${bench.drawCallsMax} (${bench.trianglesAvg} tris avg) |`,
    `| DPR / Viewport | ${bench.dpr}x / ${bench.viewport} |`,
    `| JS Heap / GLB Loaded | ${bench.jsHeapMB != null ? `${bench.jsHeapMB} MB` : 'n/a'} / ${bench.glbLoadedCount}/48 |`,
    `| Workers / Context Lost / Errors | ${bench.workers?.world}+${bench.workers?.mesh} / ${bench.contextLostCount} / ${(bench.errors || []).length} |`,
    '',
  ];
  if (bench.errors?.length) {
    lines.push('### Runtime Errors', '```', ...bench.errors, '```', '');
  }
  return lines.join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const key = process.env.TESTINGBOT_KEY || '';
  const secret = process.env.TESTINGBOT_SECRET || '';

  if (opts.list) {
    const devices = await fetchDeviceCatalog(key, secret);
    const mobile = devices.filter((d) => /android|ios/i.test(String(d.platform_name || d.platform || '')));
    const available = mobile.filter((d) => d.available !== false);
    console.log(`TestingBot real devices: ${available.length} available / ${mobile.length} total`);
    for (const d of available.slice(0, 60)) {
      console.log(`  [${d.platform_name} ${d.version}] ${d.name} (${d.model_number || '-'}) ${d.resolution || ''}`);
    }
    return;
  }

  if (!key || !secret) {
    throw new Error('Missing TESTINGBOT_KEY or TESTINGBOT_SECRET environment variables.');
  }

  const catalog = await fetchDeviceCatalog(key, secret).catch(() => []);
  const device = pickRealDevice(catalog, opts);
  const platformName = /ios/i.test(String(device.platform_name || opts.platform)) ? 'iOS' : 'Android';
  const browserName = platformName === 'iOS' ? 'safari' : 'chrome';
  const targetUrl = buildTargetUrl(opts.url, opts.duration, opts.extraQuery);

  const capabilities = {
    capabilities: {
      alwaysMatch: {
        platformName,
        browserName,
        'appium:deviceName': device.name,
        ...(device.version ? { 'appium:platformVersion': String(device.version) } : {}),
        'tb:options': {
          key,
          secret,
          realDevice: true,
          name: `Minecraft Neon Bench (${device.name} / ${opts.profile})`,
        },
      },
    },
  };

  console.log(`Selected device: ${device.name} (${platformName} ${device.version || 'auto'})`);
  console.log(`Target URL: ${targetUrl}`);

  if (opts.dryRun) {
    console.log('Dry-run OK (no billable session started).');
    return;
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  let sessionId = null;
  let passed = false;

  try {
    console.log('Starting real-device WebDriver session on TestingBot...');
    const created = await wdReq('POST', '/session', capabilities, key, secret);
    sessionId = created.value?.sessionId || created.sessionId;
    if (!sessionId) throw new Error('TestingBot did not return a sessionId');
    console.log(`Session started: ${sessionId}`);

    await wdReq('POST', `/session/${sessionId}/url`, { url: targetUrl }, key, secret);
    console.log('Navigated to benchmark URL; waiting for window.__MC_BENCH_RESULT__...');

    const deadline = Date.now() + (opts.duration + 90) * 1000;
    let bench = null;
    let lastState = null;

    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 2500));
      const evalRes = await wdReq(
        'POST',
        `/session/${sessionId}/execute/sync`,
        {
          script: `return JSON.stringify({ bench: window.__MC_BENCH_RESULT__ || null, state: window.__MC_GAME__?.getState?.() || null });`,
          args: [],
        },
        key,
        secret
      );
      const parsed = JSON.parse(evalRes.value || '{}');
      lastState = parsed.state;
      if (parsed.bench) {
        bench = parsed.bench;
        break;
      }
      if (lastState) {
        console.log(`  [wait] running=${lastState.running} backend=${lastState.rendererBackend} tier=${lastState.hardwareTier} fps=${lastState.fps} chunks=${lastState.chunksLoaded} ctxLost=${lastState.contextLost}`);
      }
    }

    // Capture real-device screenshot before closing session
    try {
      const shot = await wdReq('GET', `/session/${sessionId}/screenshot`, undefined, key, secret);
      if (shot?.value) {
        fs.writeFileSync(path.join(opts.outDir, 'bench-screenshot.png'), Buffer.from(shot.value, 'base64'));
      }
    } catch (shotErr) {
      console.warn('Screenshot capture skipped:', shotErr.message);
    }

    if (!bench) {
      fs.writeFileSync(
        path.join(opts.outDir, 'bench-report.json'),
        JSON.stringify({ device, targetUrl, sessionId, error: 'Timed out waiting for __MC_BENCH_RESULT__', lastState }, null, 2)
      );
      throw new Error(`Benchmark did not finish before timeout. Last state: ${JSON.stringify(lastState)}`);
    }

    passed = bench.contextLostCount === 0 && (bench.errors || []).length === 0 && bench.frames > 0;
    const report = { device, targetUrl, sessionId, passed, bench };
    const md = formatMarkdown(device, targetUrl, bench, sessionId);
    fs.writeFileSync(path.join(opts.outDir, 'bench-report.json'), JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(opts.outDir, 'bench-summary.md'), md);
    console.log('\n' + md);
  } finally {
    if (sessionId) {
      await wdReq('DELETE', `/session/${sessionId}`, undefined, key, secret).catch(() => {});
      await fetch(`${TB_API}/tests/${sessionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader(key, secret),
        },
        body: JSON.stringify({ test: { success: passed } }),
      }).catch(() => {});
      console.log(`Session ${sessionId} closed cleanly (passed=${passed}).`);
    }
  }
}

main().catch((err) => {
  console.error('[testingbot-bench] ERROR:', err?.message || err);
  process.exit(1);
});
