// Bus-days Gantt + KPI column. UI prototype: all data below is generated fake data.
// Layout, sizes and colours follow the live RouteWorks Fleet Studio components.
(function () {
  // ---------- helpers ----------
  let seed = 20261205;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pad = n => String(n).padStart(2, '0');
  const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  const pct = v => Math.round(v * 100) + '%';
  const fmt = n => n.toLocaleString('en-IN');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mix = (a, b, t) => {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const A = p(a), B = p(b);
    return '#' + A.map((v, i) => pad(Math.round(v + (B[i] - v) * t).toString(16))).join('');
  };
  const loadColor = lf => lf < .6 ? mix('#bcd2f0', '#2e5da8', lf / .6) : mix('#2e5da8', '#ff6422', (lf - .6) / .4);
  const ZAP = '<svg viewBox="0 0 24 24"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>';
  const ALERT = '<svg viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/></svg>';

  // ---------- fake network ----------
  const ROUTES = {
    '764': '#2e5da8', 'OMS(+)': '#f5a524', 'OMS(-)': '#12b981', '794': '#0f9d6b',
    '523': '#8b5cf6', '181A': '#1f93c7', '492': '#d97706', '8A': '#a855f7'
  };
  const ROUTE_W = ['764', '764', '764', 'OMS(+)', 'OMS(+)', 'OMS(-)', 'OMS(-)', '794', '523', '181A', '492', '8A'];
  const FLEET_CAP = 44, MIN_SOC = 0.15, NBUS = 40;

  const buses = [];
  let tripNo = 1;
  for (let i = 0; i < NBUS; i++) {
    const id = 'B' + String(i + 1).padStart(3, '0');
    let route = ROUTE_W[ri(0, ROUTE_W.length - 1)];
    const first = route;
    const peakOnly = i % 4 === 1;
    const start = 205 + Math.round(i * 4.2) + ri(0, 8);
    let t = start, soc = 0.95, dir = rnd() < .5 ? 1 : -1, trips = 0, busy = 0, dh = 0, switches = 0, parked = false;
    const ev = [], socPts = [[t, soc]];
    const step = (kind, dur, extra = {}) => { ev.push({ kind, start: t, end: t + dur, ...extra }); t += dur; };
    const po = ri(10, 22); step('pull_out', po, { km: ri(3, 9) }); dh += po;
    const endAt = peakOnly ? 1290 : 1350 + ri(0, 80);
    while (t < endAt) {
      if (peakOnly && !parked && t > 600) {               // split shift: rest at depot mid-day
        const d1 = ri(12, 20); step('pull_in', d1); const back = 975 + ri(0, 40);
        step('park', Math.max(30, back - t)); step('pull_out', ri(12, 20)); parked = true; socPts.push([t, soc = 0.95]);
        continue;
      }
      if (trips > 2 && rnd() < .12) { const r2 = ROUTE_W[ri(0, ROUTE_W.length - 1)]; if (r2 !== route) { route = r2; switches++; } }
      const dur = ri(55, 112);
      const lf = Math.min(1, Math.max(.08, (t > 450 && t < 630) || (t > 1020 && t < 1230) ? .55 + rnd() * .45 : .15 + rnd() * .5));
      step('trip', dur, { route, dir, trip: route.replace(/[()+-]/g, '') + '_' + (tripNo++), pax: Math.round(lf * 90), lf });
      soc -= dur * 0.0024; trips++; busy += dur; socPts.push([t, soc]); dir = -dir;
      if (soc < 0.46) {
        const a = ri(8, 16); step('deadhead', a, { km: ri(3, 8) }); dh += a; soc -= a * .002; socPts.push([t, soc]);
        const c = ri(38, 62); step('charge', c, { charger: ri(1, 10), from: soc, to: 0.95 }); soc = 0.95; socPts.push([t, soc]);
        const b = ri(8, 16); step('deadhead', b, { km: ri(3, 8) }); dh += b; soc -= b * .002; socPts.push([t, soc]);
      } else if (rnd() < .07 && trips > 2) {
        step('break', 20, { label: 'Break' }); socPts.push([t, soc]);
      } else {
        step('layover', ri(6, 24)); socPts.push([t, soc]);
      }
    }
    const pi = ri(10, 22); step('pull_in', pi); dh += pi; soc -= pi * .002; socPts.push([t, soc]);
    buses.push({ id, kind: 'ebus', type: i % 6 === 0 ? 'E-bus XL' : 'E-bus', route: first, events: ev, soc: socPts,
      first: start, last: t, trips, util: busy / (t - start), dh, switches, minSoc: Math.min(...socPts.map(p => p[1])) });
  }
  // fix ids (B001…B040)
  buses.forEach((b, i) => { b.id = 'B' + String(i + 1).padStart(3, '0'); });

  const unassigned = [];
  for (let i = 0; i < 31; i++) {
    const s = ri(300, 1320), d = ri(50, 110), r = ROUTE_W[ri(0, ROUTE_W.length - 1)];
    unassigned.push({ start: s, end: s + d, route: r, trip: r.replace(/[()+-]/g, '') + '_' + (tripNo++), pax: ri(4, 38),
      reason: rnd() < .5 ? 'no bus free at this time' : 'beyond every e-bus range' });
  }
  (function lanes(list) { const ends = []; list.sort((a, b) => a.start - b.start).forEach(t => {
    let l = ends.findIndex(e => e <= t.start); if (l < 0) { l = ends.length; ends.push(0); } ends[l] = t.end + 4; t.lane = l; }); })(unassigned);
  const uLanes = Math.max(...unassigned.map(t => t.lane)) + 1;

  // ---------- state ----------
  const st = { layer: 'route', group: 'none', sort: 'pull_out', q: '', ppm: 2, playhead: 270,
    selBus: null, selTrip: null, showAllLanes: false, cut: false, retime: false };
  const T0 = 120, T1 = 1590;
  const LAB = 196;
  const x = m => (m - T0) * st.ppm;
  const W = () => (T1 - T0) * st.ppm;

  const el = id => document.getElementById(id);
  const inner = el('gInner'), scroller = el('gScroll');

  function tripColor(e) {
    if (st.layer === 'load') return loadColor(e.lf);
    if (st.layer === 'trip') return '#475569';
    return ROUTES[e.route] || '#2e5da8';
  }
  function tripLabel(e) {
    if (st.layer === 'trip') return e.trip;
    if (st.layer === 'load') return pct(e.lf);
    return `${e.route} ${e.dir > 0 ? '→' : '←'}`;
  }

  function rowHTML(b) {
    const ev = b.events.map(e => {
      const l = x(e.start), w = Math.max(2, x(e.end) - l), pos = `left:${l.toFixed(1)}px;width:${w.toFixed(1)}px`;
      if (e.kind === 'trip') {
        const sel = st.selTrip === e.trip ? ' sel' : '';
        return `<div class="ev-trip${sel}" data-trip="${e.trip}" data-start="${e.start}" style="${pos};background:${tripColor(e)}" title="${esc(e.route)} · ${hm(e.start)} to ${hm(e.end)} · ${e.pax} pax · load ${pct(e.lf)}">${w > 30 ? esc(tripLabel(e)) : ''}</div>`;
      }
      if (e.kind === 'deadhead') return `<div class="ev-dh" style="${pos}" title="Deadhead · ${e.km} km · ${e.end - e.start} min"></div>`;
      if (e.kind === 'pull_out' || e.kind === 'pull_in') return `<div class="ev-pull" style="${pos}" title="${e.kind === 'pull_out' ? 'Pull-out' : 'Pull-in'} · ${e.end - e.start} min"></div>`;
      if (e.kind === 'layover') return `<div class="ev-lay" style="${pos}" title="Wait · ${hm(e.start)} to ${hm(e.end)} · ${e.end - e.start} min"></div>`;
      if (e.kind === 'park') return `<div class="ev-park" style="${pos}" title="Parked at the depot · ${e.end - e.start} min"></div>`;
      if (e.kind === 'break') return `<div class="ev-brk" style="${pos}" title="Break (added) · ${hm(e.start)} to ${hm(e.end)}">${w > 34 ? 'Break' : ''}</div>`;
      if (e.kind === 'charge') return `<div class="ev-chg" style="${pos}" title="Charge at Nehru Place depot · fast #${e.charger} · ${pct(e.from)} to ${pct(e.to)} · ${e.end - e.start} min">${w > 16 ? ZAP : ''}${w > 38 ? '#' + e.charger : ''}</div>`;
      return '';
    }).join('');
    const y = s => (1 + (1 - Math.max(0, Math.min(1, s))) * 12).toFixed(1);
    const soc = `<svg class="soc" width="${W()}" height="14"><line x1="0" x2="${W()}" y1="${y(MIN_SOC)}" y2="${y(MIN_SOC)}" stroke="#ee4f73" stroke-dasharray="2 3" stroke-width=".8"/><polyline fill="none" stroke="#12b981" stroke-width="1.4" points="${b.soc.map(([m, s]) => x(m).toFixed(1) + ',' + y(s)).join(' ')}"/></svg>`;
    return `<div class="g-row${st.selBus === b.id ? ' sel' : ''}" data-bus="${b.id}">
      <div class="g-lab" data-select="${b.id}" title="Utilisation ${pct(b.util)}">
        <div class="b-top"><span class="b-dot"></span>${b.id}<span class="b-type">${b.type}</span></div>
        <div class="b-meta">${hm(b.first)} to ${hm(b.last)} · ${b.trips} trips</div>
        <div class="b-util"><i style="width:${Math.round(b.util * 100)}%"></i></div>
      </div>
      <div class="g-lane" style="width:${W()}px">${ev}${soc}</div>
    </div>`;
  }

  // Buses out per 10-minute slot: in service / deadhead (incl. pull-out, pull-in, layover, break) / charging
  function outData() {
    const slot = 10, n = Math.ceil((T1 - T0) / slot), svc = Array(n).fill(0), dhd = Array(n).fill(0), chg = Array(n).fill(0);
    // each bus counts once per slot, by what it is doing at the slot's midpoint
    const DH = { deadhead: 1, pull_out: 1, pull_in: 1, layover: 1, break: 1 };
    buses.forEach(b => {
      for (let k = 0; k < n; k++) {
        const mid = T0 + (k + .5) * slot, e = b.events.find(ev => ev.start <= mid && mid < ev.end);
        if (!e) continue;
        if (e.kind === 'trip') svc[k]++; else if (e.kind === 'charge') chg[k]++; else if (DH[e.kind]) dhd[k]++;
      }
    });
    const s2 = svc.map((v, k) => v + dhd[k]), s3 = s2.map((v, k) => v + chg[k]);
    return { slot, n, svc, dhd, chg, s2, s3, peak: Math.max(...s3), peakAt: T0 + s3.indexOf(Math.max(...s3)) * slot };
  }

  // ---------- Buses out modal ----------
  const OW = 880, OH = 300, PADL = 36, PADB = 26, PADT = 10;
  function outChart(d) {
    const top = Math.ceil(FLEET_CAP * 1.08 / 10) * 10;
    const X = m => PADL + (m - T0) / (T1 - T0) * (OW - PADL - 8), Y = v => PADT + (OH - PADT - PADB) * (1 - v / top);
    const area = (lo, hi) => {
      const f = [], r = [];
      for (let k = 0; k < d.n; k++) { const a = X(T0 + k * d.slot), b2 = X(T0 + (k + 1) * d.slot); f.push(`${a.toFixed(1)},${Y(hi[k]).toFixed(1)}`, `${b2.toFixed(1)},${Y(hi[k]).toFixed(1)}`); }
      for (let k = d.n - 1; k >= 0; k--) { const a = X(T0 + k * d.slot), b2 = X(T0 + (k + 1) * d.slot); r.push(`${b2.toFixed(1)},${Y(lo[k]).toFixed(1)}`, `${a.toFixed(1)},${Y(lo[k]).toFixed(1)}`); }
      return `M${f.join(' L')} L${r.join(' L')} Z`;
    };
    let g = '';
    for (let v = 0; v <= top; v += 10) g += `<line x1="${PADL}" x2="${OW - 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="#eef2f7"/><text x="${PADL - 6}" y="${Y(v) + 3.5}" text-anchor="end" class="o-ax">${v}</text>`;
    for (let m = Math.ceil(T0 / 120) * 120; m <= T1; m += 120) g += `<line x1="${X(m)}" x2="${X(m)}" y1="${OH - PADB}" y2="${OH - PADB + 4}" stroke="#d3dae3"/><text x="${X(m)}" y="${OH - 8}" text-anchor="middle" class="o-ax">${hm(m)}${m >= 1440 ? ' +1' : ''}</text>`;
    const zero = Array(d.n).fill(0);
    return `<svg viewBox="0 0 ${OW} ${OH}" class="o-svg" id="oSvg">${g}
      <path d="${area(zero, d.svc)}" fill="#2e5da8" fill-opacity=".22" stroke="#2e5da8" stroke-width="1"/>
      <path d="${area(d.svc, d.s2)}" fill="#94a3b8" fill-opacity=".35"/>
      <path d="${area(d.s2, d.s3)}" fill="#12b981" fill-opacity=".35"/>
      <line x1="${PADL}" x2="${OW - 8}" y1="${Y(FLEET_CAP)}" y2="${Y(FLEET_CAP)}" stroke="#ee4f73" stroke-dasharray="5 4" stroke-width="1.2"/>
      <text x="${OW - 10}" y="${Y(FLEET_CAP) - 5}" text-anchor="end" class="o-cap">N = ${FLEET_CAP}</text>
      <line id="oPlay" x1="${X(st.playhead)}" x2="${X(st.playhead)}" y1="${PADT}" y2="${OH - PADB}" stroke="#ff6422" stroke-width="2"/>
      <line id="oHover" y1="${PADT}" y2="${OH - PADB}" stroke="#0f1b2b" stroke-opacity=".35" stroke-dasharray="3 3" visibility="hidden"/>
      <rect x="${PADL}" y="${PADT}" width="${OW - PADL - 8}" height="${OH - PADT - PADB}" fill="transparent" id="oHit"/></svg>`;
  }
  function openOut() {
    const d = outData(), M = el('outModal');
    const slotAt = m => Math.max(0, Math.min(d.n - 1, Math.floor((m - T0) / d.slot)));
    const read = m => { const k = slotAt(m); return `<b>${hm(T0 + k * d.slot)}</b><span><i style="background:#2e5da8"></i>${d.svc[k]} in service</span><span><i style="background:#94a3b8"></i>${d.dhd[k]} deadhead</span><span><i style="background:#12b981"></i>${d.chg[k]} charging</span><span class="o-tot">${d.s3[k]} of ${FLEET_CAP} out</span>`; };
    const over = d.s3.filter(v => v > FLEET_CAP).length * d.slot;
    el('outStats').innerHTML = [
      ['Peak', `${d.peak} buses`, `at ${hm(d.peakAt)}`],
      ['Fleet size', `N = ${FLEET_CAP}`, `${FLEET_CAP - d.peak} spare at the peak`],
      ['Now', `${d.s3[slotAt(st.playhead)]} out`, `at ${hm(st.playhead)}`],
      ['Over the cap', over ? `${over} min` : 'Never', over ? 'more buses out than N' : 'stays under N all day']
    ].map(([l, v, s]) => `<div class="o-stat"><div class="kpi-l">${l}</div><div class="kpi-v">${v}</div><div class="kpi-s">${s}</div></div>`).join('');
    el('outChart').innerHTML = outChart(d);
    el('outRead').innerHTML = read(st.playhead);
    const svg = el('oSvg'), hit = el('oHit'), hov = el('oHover');
    hit.addEventListener('mousemove', ev => {
      const r = svg.getBoundingClientRect(), vx = (ev.clientX - r.left) * OW / r.width;
      const m = T0 + (vx - PADL) / (OW - PADL - 8) * (T1 - T0);
      hov.setAttribute('x1', vx); hov.setAttribute('x2', vx); hov.setAttribute('visibility', 'visible');
      el('outRead').innerHTML = read(m);
    });
    hit.addEventListener('mouseleave', () => { hov.setAttribute('visibility', 'hidden'); el('outRead').innerHTML = read(st.playhead); });
    M.hidden = false; el('outClose').focus();
  }
  const closeOut = () => { el('outModal').hidden = true; el('outBtn').focus(); };
  el('outBtn').addEventListener('click', openOut);
  el('outClose').addEventListener('click', closeOut);
  el('outModal').addEventListener('click', e => { if (e.target.id === 'outModal') closeOut(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el('outModal').hidden) closeOut(); });

  function visibleBuses() {
    const q = st.q.trim().toLowerCase();
    let list = buses.filter(b => !q || b.id.toLowerCase().includes(q) ||
      b.events.some(e => e.kind === 'trip' && (e.route.toLowerCase().includes(q) || e.trip.toLowerCase().includes(q))));
    const by = { pull_out: (a, b) => a.first - b.first, id: (a, b) => a.id.localeCompare(b.id),
      util: (a, b) => b.util - a.util, trips: (a, b) => b.trips - a.trips }[st.sort];
    return list.sort(by);
  }

  function render() {
    const w = W();
    const step = st.ppm >= 1.6 ? 60 : st.ppm >= .8 ? 120 : 240;
    let ticks = '', grid = '';
    for (let m = Math.ceil(T0 / step) * step; m < T1; m += step) {
      ticks += `<div class="g-tick" style="left:${x(m)}px">${hm(m)}${m >= 1440 ? ' +1' : ''}</div>`;
      grid += `<div class="g-grid" style="left:${LAB + x(m)}px"></div>`;
    }
    const lanesShown = st.showAllLanes ? uLanes : Math.min(3, uLanes);
    const uh = 12 + 15 * lanesShown;
    const ut = unassigned.filter(t => t.lane < lanesShown).map(t =>
      `<div class="u-trip" style="left:${x(t.start)}px;width:${Math.max(3, x(t.end) - x(t.start))}px;top:${6 + 15 * t.lane}px" title="${esc(t.route)} · ${hm(t.start)} to ${hm(t.end)} · ${t.pax} pax · ${t.reason}"></div>`).join('');

    const list = visibleBuses();
    let rows = '';
    if (st.group === 'none') rows = list.map(rowHTML).join('');
    else {
      const key = b => st.group === 'route' ? 'Route ' + b.route : b.type;
      const groups = {};
      list.forEach(b => (groups[key(b)] = groups[key(b)] || []).push(b));
      Object.keys(groups).sort().forEach(g => {
        rows += `<div class="g-group" style="width:${LAB + w}px"><span>${esc(g)} · ${groups[g].length}</span></div>` + groups[g].map(rowHTML).join('');
      });
    }
    inner.style.width = (LAB + w) + 'px';
    inner.innerHTML = `
      ${grid}
      <div class="g-head"><div class="g-lab">Bus</div><div class="g-axis" id="gAxis" style="width:${w}px" title="Click or drag to move the playhead">${ticks}</div></div>
      <div class="g-unas" style="height:${uh}px">
        <div class="g-lab">
          <div class="g-unas-t">${ALERT}Unassigned</div>
          <div class="g-unas-s">${unassigned.length} trips · drag onto a bus</div>
          ${uLanes > 3 ? `<button type="button" id="lanesBtn">${st.showAllLanes ? 'Show fewer lanes' : `Show all ${uLanes} lanes`}</button>` : ''}
        </div>
        <div class="g-lane" style="width:${w}px;height:${uh}px;overflow:hidden">${ut}</div>
      </div>
      ${rows || `<div style="padding:24px 12px;color:var(--muted);font-size:12px">No bus matches “${esc(st.q)}”.</div>`}
      <div class="playhead" id="playhead" style="left:${LAB + x(st.playhead)}px"><b>${hm(st.playhead)}</b></div>`;
    el('gCount').textContent = `${list.length} buses`;
    bindInner();
  }

  function bindInner() {
    const axis = el('gAxis');
    axis.addEventListener('pointerdown', ev => {
      const r = axis.getBoundingClientRect();
      const move = cx => { st.playhead = Math.max(T0, Math.min(T1, T0 + (cx - r.left) / st.ppm)); const p = el('playhead'); p.style.left = (LAB + x(st.playhead)) + 'px'; p.firstChild.textContent = hm(st.playhead); };
      move(ev.clientX); axis.setPointerCapture(ev.pointerId);
      const mm = e => move(e.clientX), up = () => { axis.removeEventListener('pointermove', mm); axis.removeEventListener('pointerup', up); };
      axis.addEventListener('pointermove', mm); axis.addEventListener('pointerup', up);
    });
    const lb = el('lanesBtn'); if (lb) lb.addEventListener('click', () => { st.showAllLanes = !st.showAllLanes; render(); });
  }

  inner.addEventListener('click', e => {
    const trip = e.target.closest('.ev-trip');
    if (trip) {
      st.selTrip = trip.dataset.trip; st.selBus = trip.closest('.g-row').dataset.bus; st.playhead = +trip.dataset.start; render(); return;
    }
    const lab = e.target.closest('[data-select]');
    if (lab) { st.selBus = st.selBus === lab.dataset.select ? null : lab.dataset.select; st.selTrip = null; render(); }
  });

  // ---------- toolbar ----------
  el('layerSeg').addEventListener('change', e => { st.layer = e.target.value; render(); });
  el('groupSel').addEventListener('change', e => { st.group = e.target.value; render(); });
  el('sortSel').addEventListener('change', e => { st.sort = e.target.value; render(); });
  el('gQuery').addEventListener('input', e => { st.q = e.target.value; render(); });
  el('zoomIn').addEventListener('click', () => { st.ppm = Math.min(6, st.ppm * 1.25); render(); });
  el('zoomOut').addEventListener('click', () => { st.ppm = Math.max(.4, st.ppm / 1.25); render(); });
  el('fullBtn').addEventListener('click', () => {
    const full = el('content').classList.toggle('full');
    el('fullBtn').setAttribute('aria-label', full ? 'Back to split view' : 'Full width');
    el('fullBtn').title = full ? 'Back to split view' : 'Full width';
  });
  el('retimeBtn').addEventListener('click', e => { st.retime = !st.retime; e.currentTarget.setAttribute('aria-pressed', st.retime); });
  el('swapBtn').addEventListener('click', e => { st.cut = !st.cut; e.currentTarget.setAttribute('aria-pressed', st.cut); el('gantt').classList.toggle('cut', st.cut); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && st.cut) el('swapBtn').click(); });

  // ---------- KPI column ----------
  function renderKpis() {
    const trips = buses.reduce((s, b) => s + b.trips, 0), total = trips + unassigned.length;
    const svcMin = buses.reduce((s, b) => s + b.events.filter(e => e.kind === 'trip').reduce((a, e) => a + e.end - e.start, 0), 0);
    const dhMin = buses.reduce((s, b) => s + b.dh, 0);
    const revKm = Math.round(svcMin * 0.33), dhKm = Math.round(dhMin * 0.31);
    const charges = buses.reduce((s, b) => s + b.events.filter(e => e.kind === 'charge').length, 0);
    const util = buses.reduce((s, b) => s + b.util, 0) / buses.length;
    const switches = buses.reduce((s, b) => s + b.switches, 0), inter = buses.filter(b => b.switches).length;
    const allTrips = buses.flatMap(b => b.events.filter(e => e.kind === 'trip'));
    const lf = allTrips.reduce((s, e) => s + e.lf, 0) / allTrips.length, peakLf = Math.max(...allTrips.map(e => e.lf));
    const minSoc = Math.min(...buses.map(b => b.minSoc));
    const paxLost = unassigned.reduce((s, t) => s + t.pax, 0);
    const beyond = unassigned.filter(t => t.reason.startsWith('beyond')).length;
    const kwh = charges * 68;
    const cards = [
      { l: 'Buses used', v: buses.length, s: `of ${FLEET_CAP} · ${buses.length} e-bus` },
      { l: 'Trips covered', v: fmt(trips), s: `of ${fmt(total)} · ${unassigned.length} unassigned`, t: 'warn' },
      { l: 'Passengers lost', v: fmt(paxLost), s: 'on unassigned trips' },
      { l: 'Deadhead', v: (dhKm / (revKm + dhKm) * 100).toFixed(1) + '%', s: `${fmt(dhKm)} km of ${fmt(revKm + dhKm)} km` },
      { l: 'Load factor', v: pct(lf), s: `busiest trip ${pct(peakLf)}` },
      { l: 'Interlining', v: switches, s: `route switches · ${inter} buses` },
      { l: 'Utilisation', v: pct(util), s: 'time in service / bus day' },
      { l: 'Energy', v: ((revKm + dhKm) * 1.05 / 1000).toFixed(1) + ' MWh', s: `${charges} charges` },
      { l: 'Chargers', v: '8/10 · 4/6', s: 'peak fast · slow · busy 62% · 31%', click: true },
      { l: 'Charged', v: fmt(kwh) + ' kWh', s: `${charges} sessions · plug in 38%, out 95%` },
      { l: 'Lowest SOC', v: pct(minSoc), s: 'lowest any e-bus reaches', t: minSoc < MIN_SOC ? 'warn' : undefined },
      { l: 'No e-bus can run', v: beyond + ' trips', s: 'beyond every e-bus range · see the list', t: 'warn', click: true },
      { l: 'Certificate', v: 'Feasible', s: 'no optimality bound yet' }
    ];
    el('kpiList').innerHTML = cards.map(c => {
      const tag = c.click ? 'button type="button"' : 'div', end = c.click ? 'button' : 'div';
      return `<${tag} class="kpi"><div class="kpi-l">${c.l}</div><div class="kpi-v ${c.t || ''}">${c.v}</div><div class="kpi-s" title="${esc(c.s)}">${c.s}</div></${end}>`;
    }).join('');
    el('kpiWarn').textContent = `This timetable needs at least 52 buses at its peak; with N = ${FLEET_CAP}, ${unassigned.length} trips cannot run and the ones carrying the fewest passengers were left out.`;
  }

  // Lets the clock strip drive the playhead without a full re-render.
  window.rwGantt = {
    setPlayhead(m) {
      st.playhead = Math.max(T0, Math.min(T1, m));
      const p = el('playhead'); if (!p) return;
      p.style.left = (LAB + x(st.playhead)) + 'px'; p.firstChild.textContent = hm(st.playhead);
    },
    range: [T0, T1]
  };

  render();
  renderKpis();
  // start scrolled so the morning peak is in view
  scroller.scrollLeft = x(180);
})();
