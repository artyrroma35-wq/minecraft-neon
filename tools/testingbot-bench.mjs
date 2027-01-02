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
 *   node tools/testingbot-bench.mjs --all-available --concurrency 2 --duration 10 --out-dir ./bench-out
 */
import fs from 'node:fs';
import path from 'node:path';

const TB_API = 'https://api.testingbot.com/v1';
const TB_HUB = 'https://hub.testingbot.com/wd/hub';

function parseArgs(argv) {
  const opts = {
    list: false,
    dryRun: false,
    allAvailable: false,
    concurrency: 2,
    maxDevices: 40,
    profile: 'budget-android',
    platform: '',
    device: '',
    version: '',
    duration: 10,
    url: 'https://minecraft-neon-2026.web.app/',
    extraQuery: '',
    outDir: '.',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i] ?? '';
    if (a === '--list') opts.list = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--all-available') opts.allAvailable = true;
    else if (a === '--concurrency') opts.concurrency = Math.max(1, Math.min(4, Number(next()) || 2));
    else if (a === '--max-devices') opts.maxDevices = Math.max(1, Math.min(100, Number(next()) || 40));
    else if (a === '--profile') opts.profile = next();
    else if (a === '--platform') opts.platform = next();
    else if (a === '--device') opts.device = next();
    else if (a === '--version') opts.version = next();
    else if (a === '--duration') opts.duration = Math.max(5, Math.min(60, Number(next()) || 10));
    else if (a === '--url') opts.url = next();
    else if (a === '--extra-query') opts.extraQuery = next();
    else if (a === '--out-dir') opts.outDir = next();
  }
  return opts;
}

function authHeader(key, secret) {
  return 'Basic ' + Buffer.from(`${key}:${secret}`).toString('base64');
}

function slugify(s) {
  return String(s || 'device').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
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

function getUniqueAvailableFleet(devices, platformFilter = '') {
  const want = platformFilter.toLowerCase();
  const mobile = devices.filter((d) => {
    const p = String(d.platform_name || d.platform || '').toLowerCase();
    if (!/^(android|ios)$/.test(p)) return false;
    if (want && p !== want) return false;
    return d.available !== false;
  });

  // Deduplicate identical model names (keep newest OS version for same model)
  const byName = new Map();
  for (const d of mobile) {
    const key = `${String(d.platform_name || '').toLowerCase()}|${String(d.name || '').trim().toLowerCase()}`;
    const prev = byName.get(key);
    if (!prev || parseFloat(String(d.version || 0)) > parseFloat(String(prev.version || 0))) {
      byName.set(key, d);
    }
  }

  // Prioritize budget/mid Android first, then flagship Android, then iOS (oldest to newest)
  const list = Array.from(byName.values());
  const priority = (d) => {
    const p = String(d.platform_name || '').toLowerCase();
    const n = String(d.name || '');
    const v = parseFloat(String(d.version || '15')) || 15;
    if (p === 'android') {
      if (/galaxy a1|redmi|moto g|poco|galaxy m|nokia|realme/i.test(n)) return 0 + v * 0.01;
      if (/galaxy s(8|9|10)|huawei|galaxy a5/i.test(n)) return 10 + v * 0.01;
      return 20 + v * 0.01;
    }
    return 40 + v * 0.01;
  };
  list.sort((a, b) => priority(a) - priority(b));
  return list;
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

  const scoreMid = (d) => {
    const n = String(d.name || '');
    if (/galaxy a5|pixel [678]a|pixel [78]\b|galaxy s2[23]/i.test(n)) return 100;
    if (/galaxy|pixel|oneplus|xiaomi/i.test(n)) return 60;
    return 20;
  };
  candidates.sort((a, b) => scoreMid(b) - scoreMid(a));
  return candidates[0];
}

async function wdReq(method, endpoint, body, key, secret, timeoutMs = 45000) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(`${TB_HUB}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: authHeader(key, secret),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ac.signal,
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }
    if (!res.ok || json?.value?.error) {
      const msg = json?.value?.message || json?.message || text.slice(0, 300);
      const err = new Error(`WebDriver ${method} ${endpoint} failed (HTTP ${res.status}): ${msg}`);
      err.httpStatus = res.status;
      throw err;
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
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

function formatSingleMarkdown(device, targetUrl, bench, sessionId) {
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

function formatFleetMarkdown(results, targetUrl) {
  const okCount = results.filter((r) => r.passed).length;
  const lines = [
    `## TestingBot Full Real-Device Fleet Benchmark (${okCount}/${results.length} passed)`,
    '',
    `- **Target URL:** \`${targetUrl}\``,
    `- **Generated:** \`${new Date().toISOString()}\``,
    '',
    '| Device | OS | Status | Backend | GPU | Tier / RD | Avg FPS | 1% Low | P95 ms | Calls | Tris | Heap MB | Boot ms | Errors |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];
  for (const r of results) {
    const dev = r.device?.name || '?';
    const os = `${r.device?.platform_name || ''} ${r.device?.version || ''}`.trim();
    const b = r.bench;
    if (b) {
      const status = r.passed ? 'PASS' : (b.contextLostCount > 0 ? 'CTX_LOST' : 'ERR');
      const gpuShort = String(b.gpuRenderer || '').replace(/ANGLE \(([^)]+)\)/, '$1').slice(0, 26);
      lines.push(
        `| ${dev} | ${os} | ${status} | \`${b.backend}\` | ${gpuShort} | ${b.tier}/${b.renderDistance} | **${b.fpsAvg}** | ${b.fps1Low} | ${b.frameMsP95} | ${b.drawCallsAvg} | ${Math.round((b.trianglesAvg || 0) / 1000)}k | ${b.jsHeapMB ?? '-'} | ${Math.round(b.coldBootMs || 0)} | ${(b.errors || []).length} |`
      );
    } else {
      const errMsg = String(r.error || 'failed').replace(/\|/g, '/').slice(0, 52);
      lines.push(`| ${dev} | ${os} | FAIL | - | ${errMsg} | - | - | - | - | - | - | - | - | 1 |`);
    }
  }
  lines.push('');
  return lines.join('\n');
}

async function runOneDevice(device, opts, key, secret, screenshotPrefix = '') {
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
          name: `Minecraft Neon Bench (${device.name} ${device.version || ''})`,
        },
      },
    },
  };

  let sessionId = null;
  let passed = false;
  const startedAt = Date.now();

  try {
    console.log(`[start] ${device.name} (${platformName} ${device.version || 'auto'})`);
    const created = await wdReq('POST', '/session', capabilities, key, secret, 150000);
    sessionId = created.value?.sessionId || created.sessionId;
    if (!sessionId) throw new Error('TestingBot did not return a sessionId');

    await wdReq('POST', `/session/${sessionId}/url`, { url: targetUrl }, key, secret, 45000);

    const deadline = Date.now() + (opts.duration + 75) * 1000;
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
        secret,
        20000
      );
      const parsed = JSON.parse(evalRes.value || '{}');
      lastState = parsed.state;
      if (parsed.bench) {
        bench = parsed.bench;
        break;
      }
      if (lastState?.rendererBackend === 'failed') {
        throw new Error(`Renderer failed to initialize (WebGPU + WebGL2 unavailable)`);
      }
    }

    try {
      const shot = await wdReq('GET', `/session/${sessionId}/screenshot`, undefined, key, secret, 20000);
      if (shot?.value) {
        const fname = screenshotPrefix ? `${screenshotPrefix}.png` : 'bench-screenshot.png';
        fs.writeFileSync(path.join(opts.outDir, fname), Buffer.from(shot.value, 'base64'));
      }
    } catch {
      // ignore screenshot errors
    }

    if (!bench) {
      return {
        device,
        targetUrl,
        sessionId,
        passed: false,
        elapsedSec: +((Date.now() - startedAt) / 1000).toFixed(1),
        error: `Timeout waiting for __MC_BENCH_RESULT__ (last: backend=${lastState?.rendererBackend}, running=${lastState?.running}, ctxLost=${lastState?.contextLost})`,
        lastState,
      };
    }

    passed = bench.contextLostCount === 0 && (bench.errors || []).length === 0 && bench.frames > 0;
    console.log(`[done] ${device.name}: ${bench.backend} | ${bench.fpsAvg} FPS (1% low ${bench.fps1Low}) | calls=${bench.drawCallsAvg} | tris=${bench.trianglesAvg} | heap=${bench.jsHeapMB}MB | err=${(bench.errors || []).length}`);
    return {
      device,
      targetUrl,
      sessionId,
      passed,
      elapsedSec: +((Date.now() - startedAt) / 1000).toFixed(1),
      bench,
    };
  } catch (err) {
    console.warn(`[fail] ${device.name}: ${err?.message || err}`);
    return {
      device,
      targetUrl,
      sessionId,
      passed: false,
      elapsedSec: +((Date.now() - startedAt) / 1000).toFixed(1),
      error: err?.message || String(err),
      httpStatus: err?.httpStatus || 0,
    };
  } finally {
    if (sessionId) {
      await wdReq('DELETE', `/session/${sessionId}`, undefined, key, secret, 15000).catch(() => {});
      await fetch(`${TB_API}/tests/${sessionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader(key, secret),
        },
        body: JSON.stringify({ test: { success: passed } }),
      }).catch(() => {});
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const key = process.env.TESTINGBOT_KEY || '';
  const secret = process.env.TESTINGBOT_SECRET || '';

  if (opts.list) {
    const devices = await fetchDeviceCatalog(key, secret);
    const unique = getUniqueAvailableFleet(devices, opts.platform);
    const mobileTotal = devices.filter((d) => /android|ios/i.test(String(d.platform_name || d.platform || ''))).length;
    console.log(`TestingBot real devices: ${unique.length} unique available (${mobileTotal} total in fleet)`);
    for (const d of unique) {
      console.log(`  [${d.platform_name} ${d.version}] ${d.name} (${d.model_number || '-'}) ${d.resolution || ''}`);
    }
    return;
  }

  if (!key || !secret) {
    throw new Error('Missing TESTINGBOT_KEY or TESTINGBOT_SECRET environment variables.');
  }

  const catalog = await fetchDeviceCatalog(key, secret).catch(() => []);
  fs.mkdirSync(opts.outDir, { recursive: true });

  if (opts.allAvailable) {
    const fleet = getUniqueAvailableFleet(catalog, opts.platform).slice(0, opts.maxDevices);
    const targetUrl = buildTargetUrl(opts.url, opts.duration, opts.extraQuery);
    console.log(`Launching full-fleet sweep across ${fleet.length} unique real devices (concurrency=${opts.concurrency}, duration=${opts.duration}s)...`);
    if (opts.dryRun) {
      for (const d of fleet) console.log(`  - ${d.name} (${d.platform_name} ${d.version})`);
      return;
    }

    const results = new Array(fleet.length);
    let nextIdx = 0;
    let quotaStopped = false;

    const worker = async () => {
      while (!quotaStopped) {
        const idx = nextIdx++;
        if (idx >= fleet.length) break;
        const dev = fleet[idx];
        const prefix = `${String(idx + 1).padStart(2, '0')}-${slugify(dev.name)}`;
        const r = await runOneDevice(dev, opts, key, secret, prefix);
        results[idx] = r;
        if (r.error && /minute|quota|credit|limit|upgrade|402|payment/i.test(r.error)) {
          console.warn('[fleet] TestingBot quota limit reached — stopping remaining queue cleanly.');
          quotaStopped = true;
        }
        // Persist incremental fleet summary after every completed device so partial results are never lost
        const completed = results.filter(Boolean);
        fs.writeFileSync(path.join(opts.outDir, 'bench-report.json'), JSON.stringify({ targetUrl, quotaStopped, count: completed.length, totalPlanned: fleet.length, results: completed }, null, 2));
        fs.writeFileSync(path.join(opts.outDir, 'bench-summary.md'), formatFleetMarkdown(completed, targetUrl));
      }
    };

    await Promise.all(Array.from({ length: Math.min(opts.concurrency, fleet.length) }, () => worker()));
    const finalResults = results.filter(Boolean);
    const md = formatFleetMarkdown(finalResults, targetUrl);
    fs.writeFileSync(path.join(opts.outDir, 'bench-report.json'), JSON.stringify({ targetUrl, quotaStopped, count: finalResults.length, totalPlanned: fleet.length, results: finalResults }, null, 2));
    fs.writeFileSync(path.join(opts.outDir, 'bench-summary.md'), md);
    console.log('\n' + md);
    return;
  }

  // Single-device mode
  const device = pickRealDevice(catalog, opts);
  const targetUrl = buildTargetUrl(opts.url, opts.duration, opts.extraQuery);
  console.log(`Selected device: ${device.name} (${device.platform_name} ${device.version || 'auto'})`);
  console.log(`Target URL: ${targetUrl}`);
  if (opts.dryRun) {
    console.log('Dry-run OK (no billable session started).');
    return;
  }

  const res = await runOneDevice(device, opts, key, secret);
  fs.writeFileSync(path.join(opts.outDir, 'bench-report.json'), JSON.stringify(res, null, 2));
  if (res.bench) {
    const md = formatSingleMarkdown(device, targetUrl, res.bench, res.sessionId);
    fs.writeFileSync(path.join(opts.outDir, 'bench-summary.md'), md);
    console.log('\n' + md);
  } else {
    throw new Error(res.error || 'Single-device benchmark failed');
  }
}

main().catch((err) => {
  console.error('[testingbot-bench] ERROR:', err?.message || err);
  process.exit(1);
});
