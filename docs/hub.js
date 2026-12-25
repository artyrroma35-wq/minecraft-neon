const TAB_IDS = ['architecture', 'roadmap', 'benchmarks', 'showcase', 'commands'];

let statsData = null;
let activeLayer = 'all';
let selectedModule = null;
let lightboxItems = [];
let lightboxIndex = 0;
let toastTimer = null;

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined) node.setAttribute(k, String(v));
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 1800);
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function prettyAssetName(file) {
  return file
    .replace(/\.(webp|png|jpg|glb|mp3)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function layerBadge(layer) {
  if (layer === 'pure-core') return el('span', { className: 'badge badge-core', textContent: 'pure-core' });
  if (layer === 'pure-shell') return el('span', { className: 'badge badge-shell', textContent: 'pure-shell' });
  return el('span', { className: 'badge badge-three', textContent: 'three-js' });
}

function initTheme() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  const syncMeta = () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isLight ? '#f6f8fa' : '#0e1116');
  };
  syncMeta();
  btn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('mc-hub-theme', next);
    } catch {
      // ignore storage quota errors
    }
    syncMeta();
  });
}

function activateTab(tabId, pushUrl = true) {
  const valid = TAB_IDS.includes(tabId) ? tabId : 'architecture';
  for (const id of TAB_IDS) {
    const btn = document.getElementById(`tab-${id}`);
    const panel = document.getElementById(`panel-${id}`);
    const active = id === valid;
    if (btn) {
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
    }
    if (panel) panel.hidden = !active;
  }
  if (pushUrl && window.history && window.history.replaceState) {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', valid);
    window.history.replaceState(null, '', url.toString());
  }
}

function initTabs() {
  const buttons = TAB_IDS.map((id) => document.getElementById(`tab-${id}`)).filter(Boolean);
  buttons.forEach((btn, idx) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % buttons.length : (idx - 1 + buttons.length) % buttons.length;
        buttons[nextIdx].focus();
        activateTab(buttons[nextIdx].dataset.tab);
      }
    });
  });
  const initial = new URLSearchParams(window.location.search).get('tab');
  activateTab(initial || 'architecture', false);
}

function renderKPIs(data) {
  const c = data.counts;
  const brandMeta = document.getElementById('brand-version');
  if (brandMeta) brandMeta.textContent = `${data.project.displayVersion} · Project Hub`;

  const strip = document.getElementById('kpi-strip');
  if (!strip) return;
  strip.innerHTML = '';
  const items = [
    ['Modules', String(c.jsModules), `${c.pureJsModules} pure / ${c.threeModules} Three.js`],
    ['Source LOC', c.totalLoc.toLocaleString('en-US'), `${data.project.npmDependencies} npm dependencies`],
    ['Content', String(c.blocksExclAir), `blocks · ${c.biomes} biomes`],
    ['Deploy Size', `${c.deployableKB.toLocaleString('en-US')} KB`, `${c.deployableFiles} static files`],
  ];
  for (const [label, val, sub] of items) {
    strip.appendChild(
      el('div', { className: 'kpi' }, [
        el('span', { className: 'kpi-label', textContent: label }),
        el('span', { className: 'kpi-val tabular', textContent: val }),
        el('span', { className: 'kpi-sub', textContent: sub }),
      ])
    );
  }
}

function renderInspector(mod) {
  const box = document.getElementById('mod-inspector');
  if (!box) return;
  box.innerHTML = '';
  if (!mod) {
    box.appendChild(
      el('div', {
        className: 'inspector-empty',
        textContent: 'Select a module from the table to inspect its responsibility, direct imports, and reverse dependents.',
      })
    );
    return;
  }

  const head = el('div', {}, [
    el('h3', { textContent: `js/${mod.file}` }),
    el('div', { className: 'chip-list' }, [
      layerBadge(mod.layer),
      el('span', { className: 'badge', textContent: `${mod.loc.toLocaleString('en-US')} LOC` }),
      el('span', { className: 'badge', textContent: mod.usesThree ? 'uses three' : 'zero three' }),
    ]),
  ]);

  const desc = el('p', {
    className: 'inspector-desc',
    textContent: mod.description || 'Core engine module.',
  });

  const makeChips = (list, emptyText) => {
    if (!list.length) return el('div', { className: 'inspector-empty', textContent: emptyText });
    return el(
      'div',
      { className: 'chip-list' },
      list.map((name) =>
        el('button', {
          type: 'button',
          className: 'dep-chip',
          textContent: name,
          onClick: () => selectModuleByName(name),
        })
      )
    );
  };

  box.appendChild(head);
  box.appendChild(desc);
  box.appendChild(
    el('div', { className: 'inspector-group' }, [
      el('h4', { textContent: `Direct Imports (${mod.imports.length})` }),
      makeChips(mod.imports, 'None (leaf module)'),
    ])
  );
  box.appendChild(
    el('div', { className: 'inspector-group' }, [
      el('h4', { textContent: `Imported By (${mod.dependents.length})` }),
      makeChips(mod.dependents, 'None (entry point)'),
    ])
  );
}

function selectModuleByName(name) {
  if (!statsData) return;
  const found = statsData.modules.find((m) => m.file === name);
  if (!found) return;
  selectedModule = found.file;
  renderModulesTable();
  renderInspector(found);
}

function renderModulesTable() {
  if (!statsData) return;
  const tbody = document.getElementById('mod-tbody');
  const q = (document.getElementById('mod-search')?.value || '').trim().toLowerCase();
  const sortKey = document.getElementById('mod-sort')?.value || 'name';
  if (!tbody) return;

  let list = statsData.modules.filter((m) => {
    if (activeLayer !== 'all' && m.layer !== activeLayer) return false;
    if (!q) return true;
    return m.file.toLowerCase().includes(q) || (m.description || '').toLowerCase().includes(q);
  });

  list = [...list].sort((a, b) => {
    if (sortKey === 'loc') return b.loc - a.loc || a.file.localeCompare(b.file);
    if (sortKey === 'fanIn') return b.dependents.length - a.dependents.length || a.file.localeCompare(b.file);
    if (sortKey === 'fanOut') return b.imports.length - a.imports.length || a.file.localeCompare(b.file);
    return a.file.localeCompare(b.file);
  });

  tbody.innerHTML = '';
  if (!list.length) {
    tbody.appendChild(
      el('tr', {}, [el('td', { colspan: '5', className: 'muted-cell', textContent: 'No modules match the current filter.' })])
    );
    return;
  }

  for (const m of list) {
    const tr = el(
      'tr',
      {
        className: `mod-row${selectedModule === m.file ? ' is-selected' : ''}`,
        tabIndex: '0',
        onClick: () => selectModuleByName(m.file),
        onKeydown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectModuleByName(m.file);
          }
        },
      },
      [
        el('td', { className: 'mod-name', textContent: m.file }),
        el('td', {}, [layerBadge(m.layer)]),
        el('td', { className: 'num', textContent: m.loc.toLocaleString('en-US') }),
        el('td', { className: 'num', textContent: String(m.imports.length) }),
        el('td', { className: 'num', textContent: String(m.dependents.length) }),
      ]
    );
    tbody.appendChild(tr);
  }
}

function renderRoadmap(data) {
  const grid = document.getElementById('parity-grid');
  if (grid) {
    grid.innerHTML = '';
    for (const p of data.parityMatrix) {
      const cls = p.pct >= 90 ? '' : p.pct >= 85 ? ' mid' : ' gap';
      grid.appendChild(
        el('article', { className: 'parity-card' }, [
          el('div', { className: 'parity-head' }, [
            el('span', { className: 'parity-title', textContent: p.domain }),
            el('span', { className: 'parity-pct', textContent: `${p.pct}%` }),
          ]),
          el('div', { className: 'bar-track', role: 'progressbar', 'aria-valuenow': p.pct, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': `${p.domain} parity` }, [
            el('div', { className: `bar-fill${cls}`, style: `width:${p.pct}%` }),
          ]),
          el('p', { className: 'parity-note', textContent: p.current }),
          el('p', { className: 'parity-gap', textContent: `Remaining: ${p.gap}` }),
        ])
      );
    }
  }

  const msGrid = document.getElementById('milestone-grid');
  if (msGrid) {
    msGrid.innerHTML = '';
    for (const m of data.roadmap) {
      const badgeCls = m.status === 'current' ? 'badge badge-core' : m.status === 'planned' ? 'badge badge-shell' : 'badge badge-three';
      msGrid.appendChild(
        el('article', { className: 'ms-card' }, [
          el('div', { className: 'ms-head' }, [
            el('span', { className: 'ms-ver', textContent: m.version }),
            el('span', { className: badgeCls, textContent: m.status }),
          ]),
          el('h3', { textContent: m.title }),
          el('p', { textContent: m.summary }),
          el('ul', {}, m.items.map((item) => el('li', { textContent: item }))),
        ])
      );
    }
  }
}

function renderBenchmarks(data) {
  const b = data.benchmarks;
  const meta = document.getElementById('bench-meta');
  if (meta) {
    meta.textContent = `Measured on ${b.hardware}, seed ${b.seed}, CHUNK_HEIGHT = ${b.chunkHeight}. Reproduce via npm run bench:md.`;
  }

  const cards = document.getElementById('bench-cards');
  if (cards) {
    cards.innerHTML = '';
    const metrics = [
      ['Overworld Gen (49)', `${b.overworld.genPerChunkMs} ms`, `${b.overworld.gen49TotalMs} ms total`],
      ['Overworld Light (25)', `${b.overworld.lightPerChunkMs} ms`, `${b.overworld.light25TotalMs} ms total`],
      ['Overworld Mesh (25)', `${b.overworld.meshPerChunkMs} ms`, `${b.overworld.opaqueTris25.toLocaleString('en-US')} opaque tris`],
      ['Nether Gen (25)', `${b.nether.genPerChunkMs} ms`, `${b.nether.gen25TotalMs} ms total`],
      ['Nether Mesh (9)', `${b.nether.meshPerChunkMs} ms`, `${b.nether.tris9.toLocaleString('en-US')} tris (-${b.nether.triReductionPct}%)`],
      ['Vertex Stride', `${b.overworld.bytesPerVert} B/v`, `down from ${b.overworld.baselineBytesPerVert} B/v`],
      ['Node Heap Used', `${b.heapUsedMB} MB`, 'post-benchmark RSS heap'],
    ];
    for (const [label, val, sub] of metrics) {
      cards.appendChild(
        el('div', { className: 'bench-card' }, [
          el('div', { className: 'kpi-label', textContent: label }),
          el('div', { className: 'kpi-val tabular', textContent: val }),
          el('div', { className: 'kpi-sub', textContent: sub }),
        ])
      );
    }
  }

  const ratios = document.getElementById('ratio-list');
  if (ratios) {
    ratios.innerHTML = '';
    for (const r of b.drawCalls) {
      const pct = Math.max(2, Math.round((r.after / r.before) * 100));
      const drop = Math.round(((r.before - r.after) / r.before) * 100);
      ratios.appendChild(
        el('div', { className: 'ratio-row' }, [
          el('div', { className: 'ratio-head' }, [
            el('span', { textContent: r.label }),
            el('span', { className: 'ratio-nums', textContent: `${r.before.toLocaleString('en-US')} → ${r.after.toLocaleString('en-US')} (-${drop}%)` }),
          ]),
          el('div', { className: 'ratio-bars' }, [
            el('div', { className: 'ratio-bar-line' }, [
              el('span', { textContent: 'Before' }),
              el('div', { className: 'ratio-fill-before', style: 'width:100%' }),
            ]),
            el('div', { className: 'ratio-bar-line' }, [
              el('span', { textContent: 'After' }),
              el('div', { className: 'ratio-fill-after', style: `width:${pct}%` }),
            ]),
          ]),
        ])
      );
    }
  }
}

function openLightbox(index) {
  const dlg = document.getElementById('lightbox');
  if (!dlg || !lightboxItems.length) return;
  lightboxIndex = ((index % lightboxItems.length) + lightboxItems.length) % lightboxItems.length;
  const item = lightboxItems[lightboxIndex];
  const img = document.getElementById('lb-img');
  const title = document.getElementById('lb-title');
  const cap = document.getElementById('lb-caption');
  if (img) {
    img.src = item.src;
    img.alt = item.title;
  }
  if (title) title.textContent = `${item.title} (${lightboxIndex + 1}/${lightboxItems.length})`;
  if (cap) cap.textContent = item.caption;
  if (!dlg.open) dlg.showModal();
}

function renderShowcase(data) {
  lightboxItems = [];
  const scGrid = document.getElementById('showcase-grid');
  if (scGrid) {
    scGrid.innerHTML = '';
    for (const s of data.assets.showcase) {
      const idx = lightboxItems.length;
      const src = `./media/${s.file}`;
      lightboxItems.push({ src, title: s.title, caption: s.caption });
      scGrid.appendChild(
        el(
          'button',
          { type: 'button', className: 'shot-card', onClick: () => openLightbox(idx) },
          [
            el('img', { src, width: s.width, height: s.height, loading: 'lazy', alt: s.title }),
            el('span', { className: 'shot-meta' }, [
              el('span', { className: 'shot-title', textContent: s.title }),
              el('span', { className: 'shot-caption', textContent: s.caption }),
            ]),
          ]
        )
      );
    }
  }

  const galGrid = document.getElementById('gallery-grid');
  if (galGrid) {
    galGrid.innerHTML = '';
    for (const g of data.assets.gallery) {
      const idx = lightboxItems.length;
      const src = `../assets/gallery/${g.name}`;
      const title = prettyAssetName(g.name);
      lightboxItems.push({ src, title, caption: `assets/gallery/${g.name} (${formatKB(g.bytes)})` });
      galGrid.appendChild(
        el(
          'button',
          { type: 'button', className: 'shot-card', onClick: () => openLightbox(idx) },
          [
            el('img', { src, width: '640', height: '360', loading: 'lazy', alt: title }),
            el('span', { className: 'shot-meta' }, [
              el('span', { className: 'shot-title', textContent: title }),
              el('span', { className: 'shot-caption', textContent: formatKB(g.bytes) }),
            ]),
          ]
        )
      );
    }
  }

  const mCount = document.getElementById('models-count');
  const mBody = document.getElementById('models-tbody');
  if (mCount) mCount.textContent = String(data.assets.models.length);
  if (mBody) {
    mBody.innerHTML = '';
    for (const m of data.assets.models) {
      mBody.appendChild(
        el('tr', {}, [
          el('td', { className: 'mod-name', textContent: m.name }),
          el('td', { className: 'num', textContent: formatKB(m.bytes) }),
        ])
      );
    }
  }

  const aCount = document.getElementById('audio-count');
  const aBody = document.getElementById('audio-tbody');
  if (aCount) aCount.textContent = String(data.assets.audio.length);
  if (aBody) {
    aBody.innerHTML = '';
    for (const a of data.assets.audio) {
      aBody.appendChild(
        el('tr', {}, [
          el('td', { className: 'mod-name', textContent: a.name }),
          el('td', { className: 'num', textContent: formatKB(a.bytes) }),
        ])
      );
    }
  }
}

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = el('textarea', { value: text, style: 'position:fixed;opacity:0' });
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`Copied: ${text}`);
  } catch {
    showToast('Copy blocked by browser');
  }
}

function renderCommands() {
  if (!statsData) return;
  const q = (document.getElementById('cmd-search')?.value || '').trim().toLowerCase();

  const cliList = document.getElementById('cli-list');
  if (cliList) {
    cliList.innerHTML = '';
    const list = statsData.cliScripts.filter(
      (s) => !q || s.cmd.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q)
    );
    for (const s of list) {
      cliList.appendChild(
        el('div', { className: 'cmd-row' }, [
          el('div', { className: 'cmd-main' }, [
            el('div', { className: 'cmd-code', textContent: s.cmd }),
            el('div', { className: 'cmd-desc', textContent: s.desc }),
          ]),
          el('div', { className: 'cmd-actions' }, [
            el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'Copy', onClick: () => copyText(s.cmd) }),
          ]),
        ])
      );
    }
    if (!list.length) cliList.appendChild(el('div', { className: 'muted-cell', textContent: 'No matching CLI scripts.' }));
  }

  const slashList = document.getElementById('slash-list');
  if (slashList) {
    slashList.innerHTML = '';
    const list = statsData.slashCommands.filter(
      (s) =>
        !q ||
        s.cmd.toLowerCase().includes(q) ||
        s.desc.toLowerCase().includes(q) ||
        s.group.toLowerCase().includes(q)
    );
    for (const s of list) {
      slashList.appendChild(
        el('div', { className: 'cmd-row' }, [
          el('div', { className: 'cmd-main' }, [
            el('div', { className: 'cmd-code', textContent: s.cmd }),
            el('div', { className: 'cmd-desc', textContent: s.desc }),
          ]),
          el('div', { className: 'cmd-actions' }, [
            el('span', { className: 'badge', textContent: s.group }),
            el('button', {
              type: 'button',
              className: 'btn btn-secondary',
              textContent: 'Copy',
              onClick: () => copyText(s.cmd.split(' ')[0]),
            }),
          ]),
        ])
      );
    }
    if (!list.length) slashList.appendChild(el('div', { className: 'muted-cell', textContent: 'No matching slash commands.' }));
  }
}

function initControls() {
  document.querySelectorAll('.pill[data-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeLayer = btn.dataset.layer;
      document.querySelectorAll('.pill[data-layer]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderModulesTable();
    });
  });

  document.getElementById('mod-search')?.addEventListener('input', renderModulesTable);
  document.getElementById('mod-sort')?.addEventListener('change', renderModulesTable);
  document.getElementById('cmd-search')?.addEventListener('input', renderCommands);
  document.getElementById('retry-load')?.addEventListener('click', loadStats);

  // Keyboard "/" focuses search inside active tab
  document.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (e.key === '/' && tag !== 'input' && tag !== 'textarea' && !document.getElementById('lightbox')?.open) {
      const activePanel = document.querySelector('.tabpanel:not([hidden])');
      const input = activePanel?.querySelector('input[type="search"]');
      if (input) {
        e.preventDefault();
        input.focus();
      }
    }
    const dlg = document.getElementById('lightbox');
    if (dlg?.open) {
      if (e.key === 'ArrowRight') openLightbox(lightboxIndex + 1);
      if (e.key === 'ArrowLeft') openLightbox(lightboxIndex - 1);
    }
  });

  // Lightbox controls & backdrop click
  const dlg = document.getElementById('lightbox');
  document.getElementById('lb-prev')?.addEventListener('click', () => openLightbox(lightboxIndex - 1));
  document.getElementById('lb-next')?.addEventListener('click', () => openLightbox(lightboxIndex + 1));
  document.getElementById('lb-close')?.addEventListener('click', () => dlg?.close());
  dlg?.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
}

async function loadStats() {
  const errBox = document.getElementById('load-error');
  try {
    const res = await fetch('./project-stats.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    statsData = await res.json();
    if (errBox) errBox.hidden = true;
    renderKPIs(statsData);
    renderModulesTable();
    selectModuleByName('mesher-core.js');
    renderRoadmap(statsData);
    renderBenchmarks(statsData);
    renderShowcase(statsData);
    renderCommands();
  } catch {
    if (errBox) errBox.hidden = false;
  }
}

initTheme();
initTabs();
initControls();
loadStats();
