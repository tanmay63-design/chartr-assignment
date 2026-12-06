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
  const logEdit = (kind, text, bus) => { if (window.rwEdits) window.rwEdits.add(kind, text, bus); };   // the Edits list in the ☰ menu (edits.js)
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
  // Pack unassigned trips into lanes. By time: earliest first. By passengers: busiest trips claim the top lanes.
  function packLanes(list, order, key) {
    const lanes = [];   // each lane: list of [start, end]
    list.slice().sort(order).forEach(t => {
      let l = lanes.findIndex(ls => ls.every(([a, b]) => t.end + 4 <= a || t.start >= b + 4));
      if (l < 0) { l = lanes.length; lanes.push([]); }
      lanes[l].push([t.start, t.end]); t[key] = l;
    });
    return lanes.length;
  }
  unassigned.sort((a, b) => a.start - b.start);
  unassigned.forEach((t, i) => { t.uid = i; });
  let uLanesTime = 0, uLanesPax = 0, uLanesRoute = 0, U_ROUTES = [];
  // Re-run whenever a trip leaves or rejoins the unassigned list (drag onto a bus, undo).
  function relayUnassigned() {
    unassigned.sort((a, b) => a.start - b.start);
    uLanesTime = packLanes(unassigned, (a, b) => a.start - b.start, 'laneT');
    // By passengers: a strict ranking, one trip per row, busiest at the top.
    unassigned.slice().sort((a, b) => b.pax - a.pax || a.start - b.start).forEach((t, i) => { t.laneP = i; });
    uLanesPax = unassigned.length;
    // By route: each route gets its own block of lanes (routes A→Z), trips drawn in the route's colour.
    U_ROUTES = [...new Set(unassigned.map(t => t.route))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    uLanesRoute = 0;
    U_ROUTES.forEach(r => { const g = unassigned.filter(t => t.route === r), n = packLanes(g, (a, b) => a.start - b.start, 'laneRi'); g.forEach(t => { t.laneR = uLanesRoute + t.laneRi; }); uLanesRoute += n; });
  }
  relayUnassigned();
  const PAX_MIN = Math.min(...unassigned.map(t => t.pax)), PAX_MAX = Math.max(...unassigned.map(t => t.pax));

  // ---------- state ----------
  const st = { layer: 'route', group: 'none', sort: 'pull_out', q: '', ppm: 2, playhead: 270,
    selBus: null, selTrip: null, uView: 'min', cut: false, retime: false };
  const T0 = 120, T1 = 1590;
  let chgOpen = null;   // open charging popover: { bus, i }
  let hasView = () => false;   // does this bus have an open map or floating window? (set once those exist)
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

  // Utilisation ring: fills clockwise from the top, 100% = a full circle
  function ring(u) {
    const r = 13, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, u));
    const tipTxt = `Utilisation: ${pct(u)} of this bus's day carrying passengers`;
    return `<span class="b-ring" data-tip="${tipTxt}" role="img" aria-label="${tipTxt}"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="${r}" class="b-ring-bg"/><circle cx="16" cy="16" r="${r}" class="b-ring-fg" stroke-dasharray="${(c * v).toFixed(2)} ${c.toFixed(2)}"/></svg><b aria-hidden="true">${Math.round(u * 100)}</b></span>`;
  }
  // ---------- New buses added by hand at the end of the list ----------
  // A new bus starts empty; its day (pull-out, layovers, pull-in, battery) is rebuilt from the trips dropped on it.
  function refreshNew(b) {
    const trips = b.events.filter(e => e.kind === 'trip').sort((p, q) => p.start - q.start);
    b.trips = trips.length;
    if (!trips.length) { b.events = []; b.first = b.last = null; b.util = 0; b.dh = 0; b.soc = [[T0, 1]]; b.minSoc = 1; b.route = '—'; return; }
    const ev = [], PO = 15, PI = 15;
    ev.push({ kind: 'pull_out', start: trips[0].start - PO, end: trips[0].start });
    trips.forEach((t, i) => {
      if (i && t.start > trips[i - 1].end) ev.push({ kind: 'layover', start: trips[i - 1].end, end: t.start });
      ev.push(t);
    });
    const lastT = trips[trips.length - 1].end;
    ev.push({ kind: 'pull_in', start: lastT, end: lastT + PI });
    b.events = ev; b.first = ev[0].start; b.last = lastT + PI; b.route = trips[0].route; b.dh = PO + PI;
    let soc = 1; const pts = [[b.first, soc]];
    ev.forEach(e => { if (e.kind !== 'layover') soc -= (e.end - e.start) * (e.kind === 'trip' ? .0032 : .002); pts.push([e.end, soc]); });
    b.soc = pts; b.minSoc = Math.min(...pts.map(p => p[1]));
    b.util = trips.reduce((a, t) => a + t.end - t.start, 0) / (b.last - b.first);
  }
  function addBus() {
    if (buses.length >= FLEET_CAP) { say(`The fleet is ${FLEET_CAP} buses and all are in the plan. Raise the fleet size in Fleet & rules first.`); return; }
    const n = Math.max(...buses.map(b => +b.id.slice(1))) + 1, id = 'B' + String(n).padStart(3, '0');
    const b = { id, kind: 'ebus', type: 'E-bus', route: '—', events: [], soc: [[T0, 1]], first: null, last: null, trips: 0, util: 0, dh: 0, switches: 0, minSoc: 1, isNew: true };
    buses.push(b); render(); renderKpis();
    const row = inner.querySelector(`.g-row[data-bus="${id}"]`);
    if (row) { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); row.classList.add('just-added'); setTimeout(() => row.classList.remove('just-added'), 1600); }
    logEdit('add', `Added bus ${id} (E-bus)`, id);
    sayUndo(`${id} added. Drag unassigned trips onto its row.`, () => removeBus(id, true));
  }
  function removeBus(id, quiet) {
    const b = buses.find(v => v.id === id); if (!b || !b.isNew || b.trips) return;
    buses.splice(buses.indexOf(b), 1);
    if (st.selBus === id) st.selBus = null;
    render(); renderKpis();
    logEdit('remove', `${quiet ? 'Undo: Added' : 'Removed'} bus ${id}`, id);
    if (!quiet) say(`${id} removed.`);
  }
  function newRowHTML(b) {
    return `<div class="g-row g-new" data-bus="${b.id}">
      <div class="g-lab">
        <div class="b-txt">
          <div class="b-top"><span class="b-dot new"></span>${b.id}<span class="b-type">${b.type}</span><span class="b-new">New</span></div>
          <div class="b-meta">No trips yet</div>
        </div>
        <button type="button" class="b-del" data-del="${b.id}" aria-label="Remove ${b.id}" title="Remove this empty bus"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="g-lane" style="width:${W()}px"><span class="g-new-hint"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12l7 7 7-7"/></svg>Drag unassigned trips here to build ${b.id}'s day</span></div>
    </div>`;
  }
  function addRowHTML() {
    const left = FLEET_CAP - buses.length;
    return `<div class="g-row g-addrow">
      <div class="g-lab"><button type="button" class="g-add" id="addBusBtn"${left > 0 ? '' : ' aria-disabled="true"'} title="${left > 0 ? 'Add an empty bus to the plan' : 'Every bus in the fleet is already in the plan'}"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Add bus</button></div>
      <div class="g-lane" style="width:${W()}px"><span class="g-add-note">${left > 0 ? `${left} more bus${left === 1 ? '' : 'es'} in the fleet of ${FLEET_CAP}` : `All ${FLEET_CAP} buses of the fleet are in the plan`}</span></div>
    </div>`;
  }
  function rowHTML(b) {
    if (b.isNew && !b.trips) return newRowHTML(b);
    const ev = b.events.map((e, i) => {
      const l = x(e.start), w = Math.max(2, x(e.end) - l), pos = `left:${l.toFixed(1)}px;width:${w.toFixed(1)}px`;
      if (e.kind === 'trip') {
        const sel = (st.selTrip === e.trip ? ' sel' : '') + (e.added ? ' added' : '') + (e.bad ? ' bad' : '');
        return `<div class="ev-trip${sel}" data-trip="${e.trip}" data-start="${e.start}" data-end="${e.end}" style="${pos};background:${tripColor(e)}" aria-label="${esc(e.route)} ${e.dir > 0 ? 'UP' : 'DOWN'} · ${hm(e.start)} to ${hm(e.end)} · ${e.pax} pax · load ${pct(e.lf)}">${w > 30 ? esc(tripLabel(e)) : ''}</div>`;
      }
      const gap = `data-bus="${b.id}" data-i="${i}"`;   // hover card: see gapTip()
      if (e.kind === 'deadhead') return `<div class="ev-dh ev-gap" style="${pos}" ${gap}></div>`;
      if (e.kind === 'pull_out' || e.kind === 'pull_in') return `<div class="ev-pull ev-gap" style="${pos}" ${gap}></div>`;
      if (e.kind === 'layover') return `<div class="ev-lay ev-gap" style="${pos}" ${gap}></div>`;
      if (e.kind === 'park') return `<div class="ev-park ev-gap" style="${pos}" ${gap}></div>`;
      if (e.kind === 'break') return `<div class="ev-brk ev-gap" style="${pos}" ${gap}>${w > 34 ? 'Break' : ''}</div>`;
      if (e.kind === 'charge') return `<div class="ev-chg${chgOpen && chgOpen.bus === b.id && chgOpen.i === i ? ' sel' : ''}" style="${pos}" data-bus="${b.id}" data-i="${i}" role="button" tabindex="0" aria-label="Charge on charger #${e.charger}, ${hm(e.start)} to ${hm(e.end)}. Open details">${w > 16 ? ZAP : ''}${w > 38 ? '#' + e.charger : ''}</div>`;
      return '';
    }).join('');
    const y = s => (1 + (1 - Math.max(0, Math.min(1, s))) * 12).toFixed(1);
    const soc = `<svg class="soc" width="${W()}" height="14" style="width:${W()}px;height:14px"><line x1="0" x2="${W()}" y1="${y(MIN_SOC)}" y2="${y(MIN_SOC)}" stroke="#ee4f73" stroke-dasharray="2 3" stroke-width=".8"/><polyline fill="none" stroke="#12b981" stroke-width="1.4" points="${b.soc.map(([m, s]) => x(m).toFixed(1) + ',' + y(s)).join(' ')}"/><line class="soc-guide" y1="0" y2="14"/><circle class="soc-dot" r="2.6"/><rect class="soc-hit" x="${x(b.first).toFixed(1)}" y="0" width="${Math.max(0, x(b.last) - x(b.first)).toFixed(1)}" height="14" data-bus="${b.id}"/></svg>`;
    const on = st.selBus === b.id || st.panelBus === b.id || hasView(b.id);   // several buses can be open at once
    return `<div class="g-row${on ? ' sel' : ''}" data-bus="${b.id}">
      <div class="g-lab" data-select="${b.id}">
        <div class="b-txt">
          <div class="b-top"><span class="b-dot"></span>${b.id}<span class="b-type">${b.type}</span>${b.isNew ? '<span class="b-new">New</span>' : ''}</div>
          <div class="b-meta">${hm(b.first)} to ${hm(b.last)} · ${b.trips} trips</div>
        </div>
        ${ring(b.util)}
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
    for (let v = 0; v <= top; v += 10) g += `<line x1="${PADL}" x2="${OW - 8}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--grid)"/><text x="${PADL - 6}" y="${Y(v) + 3.5}" text-anchor="end" class="o-ax">${v}</text>`;
    for (let m = Math.ceil(T0 / 120) * 120; m <= T1; m += 120) g += `<line x1="${X(m)}" x2="${X(m)}" y1="${OH - PADB}" y2="${OH - PADB + 4}" style="stroke:var(--line)"/><text x="${X(m)}" y="${OH - 8}" text-anchor="middle" class="o-ax">${hm(m)}${m >= 1440 ? ' +1' : ''}</text>`;
    const zero = Array(d.n).fill(0);
    return `<svg viewBox="0 0 ${OW} ${OH}" class="o-svg" id="oSvg">${g}
      <path d="${area(zero, d.svc)}" fill="#2e5da8" fill-opacity=".22" stroke="#2e5da8" stroke-width="1"/>
      <path d="${area(d.svc, d.s2)}" fill="#94a3b8" fill-opacity=".35"/>
      <path d="${area(d.s2, d.s3)}" fill="#12b981" fill-opacity=".35"/>
      <line x1="${PADL}" x2="${OW - 8}" y1="${Y(FLEET_CAP)}" y2="${Y(FLEET_CAP)}" stroke="#ee4f73" stroke-dasharray="5 4" stroke-width="1.2"/>
      <text x="${OW - 10}" y="${Y(FLEET_CAP) - 5}" text-anchor="end" class="o-cap">Fleet ${FLEET_CAP}</text>
      <line id="oPlay" x1="${X(st.playhead)}" x2="${X(st.playhead)}" y1="${PADT}" y2="${OH - PADB}" stroke="#ff6422" stroke-width="2"/>
      <line id="oHover" y1="${PADT}" y2="${OH - PADB}" style="stroke:var(--ink)" stroke-opacity=".35" stroke-dasharray="3 3" visibility="hidden"/>
      <rect x="${PADL}" y="${PADT}" width="${OW - PADL - 8}" height="${OH - PADT - PADB}" fill="transparent" id="oHit"/></svg>`;
  }
  function openOut() {
    const d = outData(), M = el('outModal');
    const slotAt = m => Math.max(0, Math.min(d.n - 1, Math.floor((m - T0) / d.slot)));
    const read = m => { const k = slotAt(m); return `<b>${hm(T0 + k * d.slot)}</b><span><i style="background:#2e5da8"></i>${d.svc[k]} in service</span><span><i style="background:#94a3b8"></i>${d.dhd[k]} deadhead</span><span><i style="background:#12b981"></i>${d.chg[k]} charging</span><span class="o-tot">${d.s3[k]} of ${FLEET_CAP} out</span>`; };
    const over = d.s3.filter(v => v > FLEET_CAP).length * d.slot;
    el('outStats').innerHTML = [
      ['Peak', `${d.peak} buses`, `at ${hm(d.peakAt)}`],
      ['Fleet size', `${FLEET_CAP} buses`, `${FLEET_CAP - d.peak} spare at the peak`, 'Buses at the depot'],
      ['Now', `${d.s3[slotAt(st.playhead)]} out`, `at ${hm(st.playhead)}`],
      ['Over the cap', over ? `${over} min` : 'Never', over ? 'more buses out than the fleet' : 'stays under the fleet all day']
    ].map(([l, v, s, tp]) => `<div class="o-stat"${tp ? ` title="${tp}"` : ''}><div class="kpi-l">${l}</div><div class="kpi-v">${v}</div><div class="kpi-s">${s}</div></div>`).join('');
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

  // ---------- Bus range modal ----------
  // Copied from the main software's Range panel: [route, needs km (null = no bus can), types, run, total, no range, longest]
  const LE = 'ebusL, ebusXL';
  const RANGE = [
    ['835', null, 'none', 0, 23, 23, 0], ['RL-79', null, 'none', 0, 12, 12, 0],
    ['OMS(-)', 264, 'ebusXL', 14, 45, 0, 45], ['523', 228, LE, 6, 27, 0, 0],
    ['181A', 186, LE, 46, 71, 0, 0], ['764', 183, LE, 60, 64, 0, 0],
    ['RL-77EXT', 182, LE, 0, 18, 0, 0], ['492', 166, LE, 0, 63, 0, 0],
    ['OMS(+)', 152, LE, 44, 111, 0, 0], ['8A', 144, LE, 28, 37, 0, 0],
    ['244', 130, LE, 0, 85, 0, 0], ['442', 120, LE, 47, 52, 0, 0],
    ['623', 118, LE, 36, 81, 0, 0], ['725', 116, LE, 21, 34, 0, 0],
    ['794', 110, LE, 38, 47, 0, 0], ['724', 110, LE, 30, 47, 0, 0],
    ['511A', 98, LE, 72, 84, 0, 0], ['425', 83, LE, 47, 49, 0, 0],
    ['405', 75, LE, 50, 85, 0, 0], ['424', 71, LE, 84, 127, 0, 0],
    ['544A', 62, LE, 0, 15, 0, 0], ['525STL', 57, LE, 76, 87, 0, 0],
    ['AIRPORT', 52, LE, 19, 40, 0, 0]
  ];
  const RANGE_FEW = 10;
  let rangeAll = true;   // opens with every route listed; "Show less" folds it
  // Sortable columns: click a header to sort, again to reverse, a third time to go back to the original order.
  const RCOLS = [
    { k: 'route', l: 'Route', v: r => r[0], text: true },
    { k: 'needs', l: 'Needs', v: r => r[1] == null ? Infinity : r[1] },
    { k: 'types', l: 'Types', v: r => r[2], text: true },
    { k: 'run', l: 'Run', v: r => r[3] },
    { k: 'notrun', l: 'Not run', v: r => r[4] - r[3] },
    { k: 'norange', l: 'No range', v: r => r[5] },
    { k: 'longest', l: 'Longest', v: r => r[6] }
  ];
  const rSort = { k: null, dir: 1 };
  const SORT_IC = '<svg viewBox="0 0 24 24" class="r-sort-ic"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>';
  function paintRange() {
    let all = RANGE;
    if (rSort.k) {
      const c = RCOLS.find(c => c.k === rSort.k);
      all = RANGE.slice().sort((a, b) => {
        const x = c.v(a), y = c.v(b);
        return (c.text ? String(x).localeCompare(String(y), undefined, { numeric: true }) : x - y) * rSort.dir;
      });
    }
    const list = rangeAll ? all : all.slice(0, RANGE_FEW);
    const rows = list.map(([r, km, ty, run, tot, nr, lg]) => {
      const nrun = tot - run;
      return `<tr><td class="r-route" title="${esc(r)}">${esc(r)}</td>` +
        `<td class="num">${km == null ? '<span class="r-mut">none</span>' : `${km} <span class="r-mut">km</span>`}</td>` +
        `<td class="r-types" title="${esc(ty)}">${esc(ty)}</td>` +
        `<td class="num">${run}<span class="r-mut">/${tot}</span></td>` +
        `<td class="num${nrun ? ' r-warn' : ' r-mut'}">${nrun}</td>` +
        `<td class="num${nr ? ' r-bad' : ' r-mut'}">${nr}</td>` +
        `<td class="num${lg ? ' r-strong' : ' r-mut'}">${lg}</td></tr>`;
    }).join('');
    const th = c => {
      const on = rSort.k === c.k, sort = on ? (rSort.dir > 0 ? 'ascending' : 'descending') : 'none';
      const ic = on ? `<svg viewBox="0 0 24 24" class="r-sort-ic on"><path d="${rSort.dir > 0 ? 'm7 14 5-5 5 5' : 'm7 10 5 5 5-5'}"/></svg>` : SORT_IC;
      return `<th class="${c.text ? '' : 'num'}" aria-sort="${sort}"><button type="button" class="r-sort${on ? ' on' : ''}" data-k="${c.k}">${c.l}${ic}</button></th>`;
    };
    el('rangeTable').innerHTML = `<thead><tr>${RCOLS.map(th).join('')}</tr></thead><tbody>${rows}</tbody>`;
    el('rangeMore').textContent = rangeAll ? 'Show less' : `Show all ${RANGE.length} routes`;
  }
  el('rangeTable').addEventListener('click', e => {
    const b = e.target.closest('.r-sort'); if (!b) return;
    const c = RCOLS.find(c => c.k === b.dataset.k), first = c.text ? 1 : -1;   // numbers start biggest first
    if (rSort.k !== c.k) { rSort.k = c.k; rSort.dir = first; }
    else if (rSort.dir === first) rSort.dir = -first;
    else rSort.k = null;
    paintRange();
    const nb = el('rangeTable').querySelector(`.r-sort[data-k="${c.k}"]`); if (nb) nb.focus();
  });
  // ---------- Unassigned trips list ----------
  let uListSort = 'pax';
  function paintUnasList() {
    const cmp = { pax: (a, b) => b.pax - a.pax || a.start - b.start, route: (a, b) => a.route.localeCompare(b.route, undefined, { numeric: true }) || a.start - b.start, time: (a, b) => a.start - b.start }[uListSort];
    const list = unassigned.slice().sort(cmp);
    const sh = (k, l, num) => { const on = uListSort === k;
      return `<th class="${num ? 'num' : ''}" aria-sort="${on ? (k === 'pax' ? 'descending' : 'ascending') : 'none'}"><button type="button" class="r-sort${on ? ' on' : ''}" data-us="${k}">${l}${on ? `<svg viewBox="0 0 24 24" class="r-sort-ic on"><path d="${k === 'pax' ? 'm7 10 5 5 5-5' : 'm7 14 5-5 5 5'}"/></svg>` : '<svg viewBox="0 0 24 24" class="r-sort-ic"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>'}</button></th>`; };
    const pax = unassigned.reduce((s, t) => s + t.pax, 0);
    el('unasSum').textContent = `${unassigned.length} trips are on no bus, carrying ${fmt(pax)} passengers.`;
    el('unasTable').innerHTML = `<thead><tr><th>Trip</th>${sh('route', 'Route')}${sh('time', 'Time')}${sh('pax', 'Pax', true)}<th>Why</th></tr></thead><tbody>` +
      list.map(t => {
        const k = (t.pax - PAX_MIN) / Math.max(1, PAX_MAX - PAX_MIN);
        return `<tr><td class="r-mono">${esc(t.trip)}</td><td class="r-route"><span class="u-rsw" style="background:${ROUTES[t.route] || '#2e5da8'}"></span>${esc(t.route)}</td><td class="r-mono">${hm(t.start)}–${hm(t.end)}</td>` +
          `<td class="num"><span class="u-pax"><i style="background:rgba(238,79,115,${(0.1 + 0.8 * k).toFixed(2)})"></i>${t.pax}</span></td>` +
          `<td class="r-types">${esc(t.reason)}</td></tr>`;
      }).join('') + '</tbody>';
  }
  function openUnasList() { paintUnasList(); el('unasModal').hidden = false; el('unasClose').focus(); }
  const closeUnasList = () => { el('unasModal').hidden = true; };
  el('unasTable').addEventListener('click', e => { const b = e.target.closest('[data-us]'); if (b) { uListSort = b.dataset.us; paintUnasList(); el('unasTable').querySelector(`[data-us="${uListSort}"]`).focus(); } });
  el('unasClose').addEventListener('click', closeUnasList);
  el('unasModal').addEventListener('click', e => { if (e.target.id === 'unasModal') closeUnasList(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el('unasModal').hidden) closeUnasList(); });

  function openRange() {
    rangeAll = true;   // always open with the full list
    paintRange();
    el('rangeModal').hidden = false; el('rangeClose').focus();
  }
  el('rangeMore').addEventListener('click', () => { rangeAll = !rangeAll; paintRange(); });
  const closeRange = () => { el('rangeModal').hidden = true; el('rangeBtn').focus(); };
  el('rangeBtn').addEventListener('click', openRange);
  el('rangeClose').addEventListener('click', closeRange);
  el('rangeModal').addEventListener('click', e => { if (e.target.id === 'rangeModal') closeRange(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el('rangeModal').hidden) closeRange(); });

  function visibleBuses() {
    const q = st.q.trim().toLowerCase();
    let list = buses.filter(b => !q || b.id.toLowerCase().includes(q) ||
      b.events.some(e => e.kind === 'trip' && (e.route.toLowerCase().includes(q) || e.trip.toLowerCase().includes(q))));
    const by = { pull_out: (a, b) => (a.first ?? 1e9) - (b.first ?? 1e9), id: (a, b) => a.id.localeCompare(b.id),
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
    const uLanes = st.uSort === 'pax' ? uLanesPax : st.uSort === 'route' ? uLanesRoute : uLanesTime;
    const laneOf = t => st.uSort === 'pax' ? t.laneP : st.uSort === 'route' ? t.laneR : t.laneT;
    // Unassigned lane: 'min' = one line, no trips · 'few' = 3 lanes · 'all' = every lane
    const uMin = st.uView === 'min';
    const lanesShown = uMin ? 0 : Math.max(1, st.uView === 'all' ? uLanes : Math.min(3, uLanes));
    const uh = uMin ? 34 : Math.max(58, 12 + 15 * lanesShown);
    const ut = uMin ? '' : unassigned.filter(t => laneOf(t) < lanesShown).map(t => {
      // By passengers: busier trips get a stronger pink, quieter ones a lighter pink.
      const k = (t.pax - PAX_MIN) / Math.max(1, PAX_MAX - PAX_MIN);
      const rc = ROUTES[t.route] || '#2e5da8', tw = Math.max(3, x(t.end) - x(t.start));
      const shade = st.uSort === 'pax' ? `;background:rgba(238,79,115,${(0.1 + 0.8 * k).toFixed(2)});border-color:rgba(190,18,60,${(0.35 + 0.65 * k).toFixed(2)})`
        : st.uSort === 'route' ? `;background:${rc}2e;border-color:${rc};color:${rc}` : '';
      const label = st.uSort === 'route' && tw > 34 ? esc(t.route) : '';
      return `<div class="u-trip${label ? ' u-lab' : ''}" style="left:${x(t.start)}px;width:${tw}px;top:${6 + 15 * laneOf(t)}px${shade}" data-u="${t.uid}" aria-label="Unassigned: ${esc(t.route)} · ${hm(t.start)} to ${hm(t.end)} · ${t.pax} pax · ${t.reason}">${label}</div>`;
    }).join('');

    buses.forEach(b => { if (b.isNew) refreshNew(b); });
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
      <div class="g-unas${uMin ? ' min' : ''}" style="height:${uh}px">
        <div class="g-lab">
          <button type="button" class="g-unas-t" id="unasToggle" aria-expanded="${!uMin}" title="${uMin ? 'Show the unassigned trips' : 'Hide the unassigned trips'}">${ALERT}<span>Unassigned</span>${uMin ? `<span class="g-unas-n">${unassigned.length}</span>` : ''}<svg viewBox="0 0 24 24" class="g-unas-car"><path d="${uMin ? 'm6 9 6 6 6-6' : 'm18 15-6-6-6 6'}"/></svg></button>
          <button type="button" class="g-unas-more" id="unasMore" aria-label="Unassigned trips options" aria-haspopup="menu" title="Options"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m10.5 8 4 4-4 4"/></svg></button>
          ${uMin ? '' : `<div class="g-unas-s">${unassigned.length} trips · ${st.uSort === 'pax' ? 'busiest on top' : st.uSort === 'route' ? `by route · ${U_ROUTES.length} routes` : 'drag onto a bus'}</div>
          ${uLanes > 3 ? `<button type="button" id="lanesBtn">${st.uView === 'all' ? 'Show fewer lanes' : `Show all ${uLanes} ${st.uSort === 'pax' ? 'trips' : 'lanes'}`}</button>` : ''}`}
        </div>
        <div class="g-lane" style="width:${w}px;height:${uh}px;overflow:hidden">${ut}</div>
      </div>
      ${rows || `<div style="padding:24px 12px;color:var(--muted);font-size:12px">No bus matches “${esc(st.q)}”.</div>`}
      ${st.q.trim() ? '' : addRowHTML()}
      <div class="playhead" id="playhead" style="left:${LAB + x(st.playhead)}px"><b>${hm(st.playhead)}</b></div>`;
    el('gCount').textContent = `${list.length} buses`;
    bindInner();
    if (typeof paintBus === 'function') paintBus();
    if (typeof paintFloats === 'function') paintFloats();
  }

  function bindInner() {
    const axis = el('gAxis');
    axis.addEventListener('pointerdown', ev => {
      const r = axis.getBoundingClientRect();
      const move = cx => { st.playhead = Math.max(T0, Math.min(T1, T0 + (cx - r.left) / st.ppm)); const p = el('playhead'); p.style.left = (LAB + x(st.playhead)) + 'px'; p.firstChild.textContent = hm(st.playhead); busTick(); };
      move(ev.clientX); axis.setPointerCapture(ev.pointerId);
      const mm = e => move(e.clientX), up = () => { axis.removeEventListener('pointermove', mm); axis.removeEventListener('pointerup', up); };
      axis.addEventListener('pointermove', mm); axis.addEventListener('pointerup', up);
    });
    const um = el('unasMore'); if (um) um.addEventListener('click', e => { e.stopPropagation(); const r = um.getBoundingClientRect(); openUnasCm(r.left, r.bottom); });
    const lb = el('lanesBtn'); if (lb) lb.addEventListener('click', () => { st.uView = st.uView === 'all' ? 'few' : 'all'; render(); });
    const ut = el('unasToggle'); if (ut) ut.addEventListener('click', () => { st.uView = st.uView === 'min' ? 'few' : 'min'; render(); el('unasToggle').focus({ preventScroll: true }); });
  }

  // ---------- Charging: hover card + click popover (sample battery data) ----------
  const CAP = { 'E-bus': 320, 'E-bus XL': 400 }, CONS = { 'E-bus': 1.05, 'E-bus XL': 1.2 }, CHG_KW = 450;   // depot fast (pantograph) chargers: the planned sessions need this much power
  const hashId = id => [...id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 1000 / 1000;
  const socAt = (b, m) => {
    const p = b.soc; if (m <= p[0][0]) return p[0][1];
    for (let k = 1; k < p.length; k++) if (m <= p[k][0]) { const [m0, s0] = p[k - 1], [m1, s1] = p[k]; return m1 === m0 ? s1 : s0 + (s1 - s0) * (m - m0) / (m1 - m0); }
    return p[p.length - 1][1];
  };
  function chgInfo(busId, i) {
    const b = buses.find(x => x.id === busId), e = b.events[i], cap = CAP[b.type], dur = e.end - e.start;
    const kwh = (e.to - e.from) * cap, charges = b.events.filter(v => v.kind === 'charge');
    return { b, e, cap, dur, kwh, kw: kwh / (dur / 60), wait: Math.round(hashId(busId + i) * 6), n: charges.indexOf(e) + 1, of: charges.length };
  }
  const socBar = (from, to) => `<div class="cp-bar"><i class="cp-bar-a" style="width:${from * 100}%"></i><i class="cp-bar-b" style="left:${from * 100}%;width:${(to - from) * 100}%"></i><i class="cp-bar-min" style="left:${MIN_SOC * 100}%"></i></div>`;
  function chgSummary(c) {
    const { e, dur, kwh, kw, wait } = c;
    return `<div class="cp-soc"><b>${pct(e.from)}</b><span>→</span><b class="cp-green">${pct(e.to)}</b><span class="cp-mut">+${pct(e.to - e.from)}</span></div>
      ${socBar(e.from, e.to)}
      <dl class="cp-dl">
        <dt>Time</dt><dd>${hm(e.start)} – ${hm(e.end)} <span class="cp-mut">· ${dur} min</span></dd>
        <dt>Where</dt><dd>Nehru Place depot</dd>
        <dt>Charger</dt><dd>#${e.charger} · fast · ${CHG_KW} kW</dd>
        <dt>Energy</dt><dd>${Math.round(kwh)} kWh <span class="cp-mut">· avg ${Math.round(kw)} kW</span></dd>
        <dt>Queue</dt><dd>${wait ? wait + ' min wait for the plug' : 'no wait'}</dd>
      </dl>`;
  }
  const tip = document.createElement('div'); tip.className = 'cp-tip'; tip.hidden = true; document.body.appendChild(tip);
  const pop = document.createElement('div'); pop.className = 'cp-pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Charging and battery'); document.body.appendChild(pop);
  const isOpen = c => !!chgOpen && chgOpen.bus === c.dataset.bus && chgOpen.i === +c.dataset.i;
  const place = (node, cx, cy, gap) => {
    const r = node.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    let l = cx + gap, t = cy + gap;
    if (l + r.width > vw - 8) l = cx - gap - r.width;
    if (t + r.height > vh - 8) t = Math.max(8, cy - gap - r.height);
    node.style.left = Math.max(8, l) + 'px'; node.style.top = Math.max(8, t) + 'px';
  };
  // Trip hover card: same facts as the live software's trip tooltip (route + direction, times, pax, load).
  const durTxt = d => d >= 60 ? `${Math.floor(d / 60)} h ${String(d % 60).padStart(2, '0')} min` : `${d} min`;
  function tripTip(t) {
    const busId = t.closest('.g-row').dataset.bus, b = buses.find(v => v.id === busId);
    const e = b && b.events.find(v => v.kind === 'trip' && v.trip === t.dataset.trip); if (!e) return '';
    const dir = e.dir > 0 ? 'UP' : 'DOWN', lf = Math.max(0, Math.min(1, e.lf));
    return `<div class="tt-h"><span class="tt-rt"><em>Route Name</em><span><i class="tt-sw" style="background:${tripColor(e)}"></i><b>${esc(e.route)}</b><span class="tt-dir">${dir}</span></span></span>${e.retimed ? '<span class="tt-tag">Retimed</span>' : ''}<span class="tt-id"><em>Trip Name</em>${esc(e.trip)}</span></div>
      <div class="tt-time"><b>${hm(e.start)}</b><span>→</span><b>${hm(e.end)}</b><span class="cp-mut">${durTxt(e.end - e.start)}</span></div>
      <div class="tt-load"><div class="tt-load-t"><span><b>${e.pax}</b> pax</span><span>load <b>${pct(lf)}</b></span></div><div class="tt-bar"><i style="width:${(lf * 100).toFixed(0)}%;background:${lf > .85 ? '#ee4f73' : lf > .5 ? '#f59e0b' : 'var(--blue)'}"></i></div></div>
      <div class="tt-bus"><span>Bus</span><b>${b.id}</b><span class="cp-mut">· ${esc(b.type)}</span>${e.added ? '<span class="tt-new">Added from unassigned</span>' : ''}</div>
      ${e.bad ? `<div class="ut-why"><svg viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/></svg><span><b>Breaks a rule:</b> ${esc(e.bad)}</span></div>` : ''}
      <div class="cp-hint">Double-click: add break · Right-click: more</div>`;
  }
  // Unassigned trip hover card: light pink, same facts as before (route, time, pax, why it is on no bus).
  // Hover card for the grey parts of a bus day: waiting, driving empty, to/from the depot, parked, break.
  // Same facts as the live software's tooltips (what, km, minutes, times), in plain words.
  const GAP_IC = {
    wait: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    drive: '<svg viewBox="0 0 24 24"><path d="M8 6v6M15 6v6M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><circle cx="16" cy="18" r="2"/></svg>',
    depot: '<svg viewBox="0 0 24 24"><path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-6h6v6"/></svg>',
    brk: '<svg viewBox="0 0 24 24"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v2M10 2v2M14 2v2"/></svg>'
  };
  function gapTip(busId, i) {
    const b = buses.find(v => v.id === busId); if (!b) return '';
    const ev = b.events, e = ev[i], d = e.end - e.start;
    // where the bus is when this part starts (same walk as the details panel)
    let at = 'Nehru Place depot';
    for (let k = 0; k < i; k++) { const v = ev[k];
      if (v.kind === 'trip') at = ends(v)[1];
      else if (v.kind === 'pull_out') { const nt = ev.slice(k + 1).find(q => q.kind === 'trip'); at = nt ? ends(nt)[0] : at; }
      else if (v.kind === 'pull_in' || v.kind === 'park' || v.kind === 'charge') at = 'Nehru Place depot';
    }
    const next = ev.slice(i + 1).find(v => v.kind === 'trip'), nextChg = ev[i + 1] && ev[i + 1].kind === 'charge';
    const km = e.kind === 'deadhead' ? e.km : e.kind === 'pull_out' ? (e.km || d * .31) : e.kind === 'pull_in' ? d * .31 + 2 : 0;
    let ic, title, line;
    if (e.kind === 'layover') { ic = 'wait'; title = 'Waiting';
      line = `The bus stands at ${esc(at)} with no passengers until its next trip${next ? ` (${esc(next.route)} at ${hm(next.start)})` : ''}.`; }
    else if (e.kind === 'deadhead') { ic = 'drive'; title = 'Driving empty';
      const to = nextChg ? 'the charger at Nehru Place depot' : next ? ends(next)[0] : 'its next stop';
      line = `No passengers on board. The bus drives from ${esc(at)} to ${esc(to)}.`; }
    else if (e.kind === 'pull_out') { ic = 'depot'; title = 'Leaving the depot';
      line = `The bus drives empty from Nehru Place depot to ${esc(next ? ends(next)[0] : 'its first stop')} to start work.`; }
    else if (e.kind === 'pull_in') { ic = 'depot'; title = 'Going back to the depot';
      line = `The bus drives empty from ${esc(at)} back to Nehru Place depot.`; }
    else if (e.kind === 'park') { ic = 'depot'; title = 'Parked at the depot';
      const out = ev.slice(i + 1).find(v => v.kind === 'pull_out');
      line = `The bus rests at Nehru Place depot with the engine off${out ? `, and goes out again at ${hm(out.end)}` : ''}.`; }
    else { ic = 'brk'; title = e.label && e.label !== 'Break' ? esc(e.label) : 'Break';
      line = `The crew takes a break at ${esc(at)}. The bus does not move.`; }
    const s0 = socAt(b, e.start), s1 = socAt(b, e.end);
    return `<div class="gt-h"><span class="gt-ic">${GAP_IC[ic]}</span><b>${title}</b><span class="tt-id"><em>Bus</em>${b.id}</span></div>
      <div class="gt-line">${line}</div>
      <div class="tt-time"><b>${hm(e.start)}</b><span>→</span><b>${hm(e.end)}</b><span class="cp-mut">${durTxt(d)}</span></div>
      <dl class="gt-dl">
        ${km ? `<dt>Distance</dt><dd>${km.toFixed(1)} km, empty</dd>` : ''}
        <dt>Battery</dt><dd>${pct(s0)}${Math.abs(s1 - s0) >= .005 ? ` → ${pct(s1)}` : ' (no change)'}</dd>
        ${next && e.kind !== 'pull_in' && e.kind !== 'park' ? `<dt>Next trip</dt><dd>${esc(next.route)} ${next.dir > 0 ? 'UP' : 'DOWN'} at ${hm(next.start)}</dd>` : ''}
      </dl>`;
  }
  function unasTip(t, inPop) {
    const rc = ROUTES[t.route] || '#2e5da8', share = t.pax / Math.max(1, PAX_MAX);
    const beyond = t.reason.startsWith('beyond');
    return `<div class="tt-h"><span class="tt-rt"><em>Route Name</em><span><i class="tt-sw" style="background:${rc}"></i><b>${esc(t.route)}</b><span class="ut-pill">Unassigned</span></span></span><span class="tt-id"><em>Trip Name</em>${esc(t.trip)}</span></div>
      <div class="tt-time"><b>${hm(t.start)}</b><span>→</span><b>${hm(t.end)}</b><span class="cp-mut">${durTxt(t.end - t.start)}</span></div>
      <div class="tt-load"><div class="tt-load-t"><span><b>${t.pax}</b> passengers left behind</span></div><div class="tt-bar ut-bar"><i style="width:${(share * 100).toFixed(0)}%"></i></div></div>
      <div class="ut-why">${beyond ? '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="16" height="10" rx="2"/><path d="M22 11v2M6 11v2"/></svg>' : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'}<span><b>Why:</b> ${beyond ? 'Beyond every e-bus range' : t.reason === 'unassigned by hand' ? 'Unassigned by hand' : 'No bus free at this time'}</span></div>
      ${inPop ? '' : '<div class="cp-hint ut-hint">Click to assign · or drag onto a bus</div>'}`;
  }
  // Hover card for the battery line under each bus (green line = battery through the day, red dotted = lowest allowed)
  const BAT_IC = '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2"/><path d="M6 10v4"/></svg>';
  function doingAt(b, m) {
    const e = b.events.find(v => v.start <= m && m < v.end);
    if (!e) return m < b.first ? 'Not out yet' : 'Back at the depot';
    return { trip: `On trip ${e.route} (${e.trip})`, charge: `Charging on charger #${e.charger}`, layover: 'Waiting at the terminal',
      deadhead: 'Driving empty', pull_out: 'Leaving the depot', pull_in: 'Going back to the depot', park: 'Parked at the depot',
      break: e.label && e.label !== 'Break' ? e.label : 'On a break' }[e.kind] || '';
  }
  function socTip(b, m) {
    const v = socAt(b, m), gap = Math.round((v - MIN_SOC) * 100), low = v < MIN_SOC;
    const km = Math.max(0, Math.round((v - MIN_SOC) * CAP[b.type] / CONS[b.type]));
    const lowPt = b.soc.reduce((a, p) => p[1] < a[1] ? p : a);
    const next = b.events.find(e => e.kind === 'charge' && e.start >= m);
    const pctW = Math.max(0, Math.min(100, v * 100));
    return `<div class="gt-h"><span class="gt-ic bt-ic${low ? ' low' : ''}">${BAT_IC}</span><b>Battery</b><span class="tt-id"><em>Bus</em>${b.id}</span></div>
      <div class="bt-now"><span class="bt-v${low ? ' low' : ''}">${pct(v)}</span><span class="bt-at">at ${hm(m)}</span></div>
      <div class="bt-bar"><i style="width:${pctW}%" class="${low ? 'low' : ''}"></i><b style="left:${MIN_SOC * 100}%"></b></div>
      <div class="gt-line">${low ? `<span class="bt-bad">${-gap} points below the limit of ${pct(MIN_SOC)}.</span> The plan breaks a rule here.` : `${gap} points above the limit of ${pct(MIN_SOC)}, about ${km} km before it gets there.`}</div>
      <dl class="gt-dl">
        <dt>Doing</dt><dd>${esc(doingAt(b, m))}</dd>
        <dt>Lowest today</dt><dd class="${b.minSoc < MIN_SOC ? 'bt-bad' : ''}">${pct(b.minSoc)} at ${hm(lowPt[0])}</dd>
        <dt>Next charge</dt><dd>${next ? `${hm(next.start)} on #${next.charger} (${pct(next.from)} → ${pct(next.to)})` : 'none today'}</dd>
      </dl>
      <div class="bt-key"><span><i class="k-line"></i>battery through the day</span><span><i class="k-min"></i>lowest allowed, ${pct(MIN_SOC)}</span></div>`;
  }
  let socHover = null;
  const clearSocHover = () => { if (socHover) { socHover.classList.remove('hover'); socHover = null; } };
  inner.addEventListener('mousemove', ev => {
    if (drag && drag.moved) { tip.hidden = true; return; }
    const sh = ev.target.closest('.soc-hit');
    if (sh) {
      const svg = sh.ownerSVGElement, b = buses.find(v => v.id === sh.dataset.bus);
      const r = svg.getBoundingClientRect(), px = ev.clientX - r.left;
      const m = Math.max(b.first, Math.min(b.last, T0 + px / st.ppm));
      const yy = (1 + (1 - Math.max(0, Math.min(1, socAt(b, m)))) * 12);
      svg.querySelector('.soc-dot').setAttribute('cx', px); svg.querySelector('.soc-dot').setAttribute('cy', yy);
      svg.querySelector('.soc-guide').setAttribute('x1', px); svg.querySelector('.soc-guide').setAttribute('x2', px);
      if (socHover !== svg) { clearSocHover(); socHover = svg; svg.classList.add('hover'); }
      tip.dataset.key = 'soc:' + b.id + ':' + Math.round(m);
      tip.innerHTML = socTip(b, m);
      tip.classList.remove('ut'); tip.classList.add('tt', 'bt'); tip.hidden = false; place(tip, ev.clientX, ev.clientY, 14); return;
    }
    clearSocHover(); tip.classList.remove('bt');
    const u = ev.target.closest('.u-trip');
    if (u && utOpen && utOpen.uid === +u.dataset.u) { tip.hidden = true; return; }
    if (u) {
      const key = 'u:' + u.dataset.u;
      if (tip.dataset.key !== key) { tip.dataset.key = key; tip.innerHTML = unasTip(unassigned.find(v => v.uid === +u.dataset.u)); }
      tip.classList.remove('tt'); tip.classList.add('ut'); tip.hidden = false; place(tip, ev.clientX, ev.clientY, 14); return;
    }
    tip.classList.remove('ut');
    const g = ev.target.closest('.ev-gap');
    if (g) {
      const key = 'g:' + g.dataset.bus + ':' + g.dataset.i;
      if (tip.dataset.key !== key) { tip.dataset.key = key; tip.innerHTML = gapTip(g.dataset.bus, +g.dataset.i); }
      tip.classList.add('tt'); tip.hidden = false; place(tip, ev.clientX, ev.clientY, 14); return;
    }
    const t = ev.target.closest('.ev-trip');
    if (t && t.closest('.g-row')) {
      const key = 'trip:' + t.dataset.trip;
      if (tip.dataset.key !== key) { const h = tripTip(t); if (!h) { tip.hidden = true; return; } tip.dataset.key = key; tip.innerHTML = h; }
      tip.classList.add('tt'); tip.hidden = false; place(tip, ev.clientX, ev.clientY, 14); return;
    }
    tip.classList.remove('tt');
    const c = ev.target.closest('.ev-chg');
    if (!c || isOpen(c)) { tip.hidden = true; return; }
    const info = chgInfo(c.dataset.bus, +c.dataset.i);
    if (tip.dataset.key !== c.dataset.bus + c.dataset.i) {
      tip.dataset.key = c.dataset.bus + c.dataset.i;
      tip.innerHTML = `<div class="cp-h">${ZAP}<b>Charging</b><span class="cp-mut">${info.b.id} · session ${info.n} of ${info.of}</span></div>${chgSummary(info)}<div class="cp-hint">Click for battery details</div>`;
    }
    tip.hidden = false; place(tip, ev.clientX, ev.clientY, 14);
  });
  inner.addEventListener('mouseleave', () => { tip.hidden = true; clearSocHover(); tip.classList.remove('bt'); });

  function batterySpark(b, e) {
    const SW = 288, SH = 64, X = m => (m - T0) / (T1 - T0) * SW, Y = s => 4 + (1 - s) * (SH - 8);
    return `<svg class="cp-spark" viewBox="0 0 ${SW} ${SH}" preserveAspectRatio="none">
      ${(e ? [e] : b.events.filter(v => v.kind === 'charge')).map(c => `<rect x="${X(c.start)}" y="0" width="${Math.max(2, X(c.end) - X(c.start))}" height="${SH}" fill="#12b981" fill-opacity=".14"/>`).join('')}
      <line x1="0" x2="${SW}" y1="${Y(MIN_SOC)}" y2="${Y(MIN_SOC)}" stroke="#ee4f73" stroke-dasharray="3 3" stroke-width="1"/>
      <polyline fill="none" stroke="#12b981" stroke-width="1.6" points="${b.soc.map(([m, s]) => X(m).toFixed(1) + ',' + Y(s).toFixed(1)).join(' ')}"/>
      <line x1="${X(st.playhead)}" x2="${X(st.playhead)}" y1="0" y2="${SH}" stroke="#ff6422" stroke-width="1.4"/></svg>
      <div class="cp-axis"><span>${hm(T0)}</span><span>${hm(Math.round((T0 + T1) / 2))}</span><span>${hm(T1)}</span></div>`;
  }
  function openChg(c, cx, cy) {
    const info = chgInfo(c.dataset.bus, +c.dataset.i), { b, e, cap } = info, sd = hashId(b.id);
    const now = socAt(b, st.playhead), rangeKm = Math.max(0, Math.round((now - MIN_SOC) * cap / CONS[b.type]));
    const used = b.events.filter(v => v.kind === 'trip' || v.kind === 'deadhead').reduce((s, v) => s + (v.end - v.start), 0) * 0.33 * CONS[b.type];
    const next = b.events.find(v => v.kind === 'charge' && v.start > e.start);
    const tag = (v, ok) => `<span class="cp-tag ${ok ? 'ok' : 'bad'}">${v}</span>`;
    pop.innerHTML = `
      <div class="cp-h">${ZAP}<b>Charging</b><span class="cp-mut">session ${info.n} of ${info.of}</span><span class="grow"></span>
        <button type="button" class="cp-x" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
      ${chgSummary(info)}
      <div class="cp-sec">Battery · ${b.id} <span class="cp-mut">${b.type}</span></div>
      <div class="cp-grid">
        <div title="Battery level (SOC)"><span>Battery at ${hm(st.playhead)}</span><b>${pct(now)}</b></div>
        <div><span>Range left</span><b>${rangeKm} km</b></div>
        <div><span>Lowest today</span><b class="${b.minSoc < MIN_SOC ? 'cp-red' : ''}">${pct(b.minSoc)}</b></div>
        <div><span>Capacity</span><b>${cap} kWh</b></div>
        <div title="Battery health (SOH)"><span>Health</span><b>${Math.round(92 + sd * 7)}%</b></div>
        <div><span>Temperature</span><b>${Math.round(29 + sd * 9)} °C</b></div>
        <div><span>Used today</span><b>${fmt(Math.round(used))} kWh</b></div>
        <div><span>Next charge</span><b>${next ? hm(next.start) + ' · #' + next.charger : 'none'}</b></div>
      </div>
      ${batterySpark(b, e)}
      <div class="cp-foot">${tag(b.minSoc >= MIN_SOC ? 'Never below ' + pct(MIN_SOC) : 'Dips below ' + pct(MIN_SOC), b.minSoc >= MIN_SOC)}<span class="cp-mut">Sample data</span></div>`;
    pop.hidden = false; tip.hidden = true;
    place(pop, cx, cy, 10);
    chgOpen = { bus: b.id, i: +c.dataset.i };
    inner.querySelectorAll('.ev-chg.sel').forEach(n => n.classList.remove('sel')); c.classList.add('sel');
    pop.querySelector('.cp-x').addEventListener('click', closeChg);
    pop.querySelector('.cp-x').focus({ preventScroll: true });
  }
  function closeChg() {
    if (!chgOpen) return;
    pop.hidden = true;
    const back = inner.querySelector(`.ev-chg[data-bus="${chgOpen.bus}"][data-i="${chgOpen.i}"]`);
    chgOpen = null;
    inner.querySelectorAll('.ev-chg.sel').forEach(n => n.classList.remove('sel'));
    if (back) back.focus({ preventScroll: true });
  }
  document.addEventListener('mousedown', ev => { if (chgOpen && !pop.contains(ev.target) && !ev.target.closest('.ev-chg')) closeChg(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && chgOpen) closeChg(); });
  inner.addEventListener('keydown', ev => {
    const c = ev.target.closest('.ev-chg');
    if (c && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); const r = c.getBoundingClientRect(); openChg(c, r.left + r.width / 2, r.bottom); }
  });
  el('gScroll').addEventListener('scroll', () => { if (chgOpen) closeChg(); });

  // ---------- Trip right-click menu ----------
  const toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast);
  let toastT;
  const say = msg => { toast.classList.remove('act'); toast.textContent = msg; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 2600); };
  // Toast with an Undo button (stays a little longer)
  function sayUndo(msg, undo) {
    toast.innerHTML = `<span>${esc(msg)}</span><button type="button" class="toast-undo">Undo</button>`;
    toast.classList.add('on', 'act'); clearTimeout(toastT);
    toastT = setTimeout(() => toast.classList.remove('on', 'act'), 7000);
    toast.querySelector('.toast-undo').addEventListener('click', () => { toast.classList.remove('on', 'act'); undo(); });
  }

  // ---------- Drag an unassigned trip onto a bus row ----------
  // Same flow as the live software: a route-coloured pill follows the pointer, the bus row under it
  // turns green (fits) or pink (breaks a rule) with the reason, dropping assigns it, Esc cancels.
  const BLOCKING = { trip: 1, charge: 1, deadhead: 1, break: 1, pull_out: 1, pull_in: 1 };
  function checkFit(t, busId) {
    const b = buses.find(v => v.id === busId);
    const dh = (1.5 + hashId(t.trip + busId) * 8).toFixed(1);
    const clash = b.events.find(e => BLOCKING[e.kind] && e.start < t.end + 5 && e.end > t.start - 5);
    const what = e => e.kind === 'trip' ? `${e.route} trip` : e.kind === 'charge' ? 'a charge' : e.kind === 'break' ? 'a break' : e.kind.replace('_', '-');
    if (clash) return { ok: false, msg: `Overlaps ${what(clash)} ${hm(clash.start)}–${hm(clash.end)}`, delta: `trips +1 · deadhead +${dh} km` };
    if (b.isNew && !b.trips) return t.reason.startsWith('beyond') ? { ok: false, msg: `Battery falls below ${pct(MIN_SOC)}: beyond ${b.type} range`, delta: 'buses +1 · trips +1' } : { ok: true, msg: `Starts ${b.id}'s day`, delta: 'buses +1 · trips +1 · pull-out from Nehru Place depot' };
    if (!b.isNew && (t.start < b.first || t.end > b.last)) return { ok: false, msg: `Outside ${b.id}'s day (${hm(b.first)}–${hm(b.last)})`, delta: 'trips +1' };
    if (t.reason.startsWith('beyond')) return { ok: false, msg: `Battery falls below ${pct(MIN_SOC)}: beyond ${b.type} range`, delta: `trips +1 · deadhead +${dh} km` };
    return { ok: true, msg: 'Fits', delta: `trips +1 · deadhead +${dh} km` };
  }
  const dragPill = document.createElement('div'); dragPill.className = 'dg-pill'; dragPill.hidden = true; document.body.appendChild(dragPill);
  let drag = null;
  function dgClearRow() {
    inner.querySelectorAll('.g-row.dg-ok, .g-row.dg-bad').forEach(r => r.classList.remove('dg-ok', 'dg-bad'));
    inner.querySelectorAll('.dg-ghost').forEach(g => g.remove());
  }
  function dgPaint(ev) {
    const t = drag.t, rc = ROUTES[t.route] || '#2e5da8', r = drag.res;
    dragPill.innerHTML = `<div class="dg-lab" style="background:${rc}">${esc(t.route)} · ${hm(t.start)}${drag.bus ? ` <span>→ ${drag.bus}</span>` : ''}</div>` +
      (r ? `<div class="dg-res ${r.ok ? 'ok' : 'bad'}"><i></i><span><b>${esc(r.msg)}</b> · ${r.delta}</span></div>`
         : `<div class="dg-res idle"><span>Drop on a bus row · Esc to cancel</span></div>`);
    dragPill.hidden = false;
    const pw = dragPill.offsetWidth, l = ev.clientX + 14 + pw > innerWidth - 8 ? ev.clientX - 14 - pw : ev.clientX + 14;
    dragPill.style.left = l + 'px'; dragPill.style.top = (ev.clientY + 12) + 'px';
  }
  function dgMove(ev) {
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < 5) return;
      drag.moved = true; tip.hidden = true; document.body.classList.add('dg-on');
      const src = inner.querySelector(`.u-trip[data-u="${drag.t.uid}"]`); if (src) src.classList.add('dg-src');
    }
    // keep scrolling while the pointer sits near the top or bottom edge of the chart
    const sr = scroller.getBoundingClientRect();
    if (ev.clientY > sr.bottom - 36) scroller.scrollTop += 14; else if (ev.clientY < sr.top + 90 && ev.clientY > sr.top) scroller.scrollTop -= 14;
    const row = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.g-row[data-bus]');
    const bus = row ? row.dataset.bus : null;
    if (bus !== drag.bus) {
      dgClearRow(); drag.bus = bus; drag.res = bus ? checkFit(drag.t, bus) : null;
      if (row) {
        row.classList.add(drag.res.ok ? 'dg-ok' : 'dg-bad');
        const lane = row.querySelector('.g-lane'), t = drag.t, gw = Math.max(3, x(t.end) - x(t.start));
        lane.insertAdjacentHTML('beforeend', `<div class="dg-ghost ${drag.res.ok ? 'ok' : 'bad'}" style="left:${x(t.start)}px;width:${gw}px">${gw > 40 ? esc(t.route) : ''}</div>`);
      }
    }
    dgPaint(ev);
  }
  function dgEnd(apply) {
    window.removeEventListener('pointermove', dgMove); window.removeEventListener('pointerup', dgUp);
    window.removeEventListener('pointercancel', dgCancel); window.removeEventListener('keydown', dgKey, true);
    const d = drag; drag = null;
    dragPill.hidden = true; document.body.classList.remove('dg-on');
    inner.querySelectorAll('.u-trip.dg-src').forEach(n => n.classList.remove('dg-src'));
    dgClearRow();
    if (apply && d && d.moved && d.bus) assignTrip(d.t, d.bus, d.res);
  }
  const dgUp = () => dgEnd(true), dgCancel = () => dgEnd(false);
  const dgKey = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); dgEnd(false); say('Drag cancelled.'); } };
  inner.addEventListener('pointerdown', ev => {
    const u = ev.target.closest('.u-trip'); if (!u || ev.button !== 0) return;
    const t = unassigned.find(v => v.uid === +u.dataset.u); if (!t) return;
    ev.preventDefault();
    drag = { t, sx: ev.clientX, sy: ev.clientY, moved: false, bus: null, res: null };
    window.addEventListener('pointermove', dgMove); window.addEventListener('pointerup', dgUp);
    window.addEventListener('pointercancel', dgCancel); window.addEventListener('keydown', dgKey, true);
  });
  // Right-click → Unassign: take the trip off its bus and put it back in the Unassigned lane.
  function unassignTrip(busId, tripId) {
    const b = buses.find(v => v.id === busId), e = b && b.events.find(v => v.kind === 'trip' && v.trip === tripId);
    if (!e) return;
    const t = e.src || { start: e.start, end: e.end, route: e.route, trip: e.trip, pax: e.pax, reason: 'unassigned by hand',
      uid: Math.max(-1, ...unassigned.map(v => v.uid), ...buses.flatMap(v => v.events.filter(q => q.src).map(q => q.src.uid))) + 1 };
    const at = b.events.indexOf(e);
    b.events.splice(at, 1); b.trips--;
    unassigned.push(t); relayUnassigned();
    if (st.selTrip === tripId) st.selTrip = null;
    render(); renderKpis();
    logEdit('move', `Moved ${tripId} from ${busId} to Unassigned`, busId);
    sayUndo(`${tripId} unassigned from ${busId}. It is back in Unassigned.`, () => {
      unassigned.splice(unassigned.indexOf(t), 1); relayUnassigned();
      b.events.splice(at, 0, e); b.trips++;
      render(); renderKpis(); say(`${tripId} is back on ${busId}.`);
      logEdit('undo', `Undo: Moved ${tripId} from ${busId} to Unassigned`, busId);
    });
  }
  // ---------- Click an unassigned trip: same pink card, pinned, with "Assign to" ----------
  const utPop = document.createElement('div'); utPop.className = 'cp-pop ut-pop'; utPop.hidden = true;
  utPop.setAttribute('role', 'dialog'); utPop.setAttribute('aria-label', 'Unassigned trip'); document.body.appendChild(utPop);
  let utOpen = null;
  // Was the last input a key press? Only then move focus onto a control (so mouse users see no focus ring).
  let kbInput = false;
  document.addEventListener('keydown', () => { kbInput = true; }, true);
  document.addEventListener('pointerdown', () => { kbInput = false; }, true);
  utPop.tabIndex = -1;
  function utResult(t, busId) {
    if (!busId) return '<div class="ut-res idle">Pick a bus to see if the trip fits.</div>';
    const r = checkFit(t, busId);
    return `<div class="ut-res ${r.ok ? 'ok' : 'bad'}"><i></i><span><b>${esc(r.msg)}</b> · ${r.delta}</span></div>`;
  }
  function openUtPop(t, cx, cy) {
    tip.hidden = true; closeCm(false); closeChg();
    utOpen = { uid: t.uid };
    const fits = [], bad = [];
    buses.forEach(b => (checkFit(t, b.id).ok ? fits : bad).push(b));
    const opt = (b, ok) => `<option value="${b.id}" title="${b.first == null ? 'new bus, no trips yet' : hm(b.first) + '–' + hm(b.last)}">${ok ? '✓' : '⚠'} ${b.id} · ${esc(b.type)}</option>`;
    utPop.innerHTML = `<button type="button" class="cp-x ut-x" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>` +
      unasTip(t, true) +
      `<div class="ut-assign">
        <label class="ut-lbl" for="utBus">Assign to</label>
        <div class="ut-row">
          <select id="utBus" class="ut-sel" aria-describedby="utRes">
            <option value="">Select bus…</option>
            ${fits.length ? `<optgroup label="Fits (${fits.length})">${fits.map(b => opt(b, true)).join('')}</optgroup>` : ''}
            <optgroup label="Breaks a rule (${bad.length})">${bad.map(b => opt(b, false)).join('')}</optgroup>
          </select>
        </div>
        <div id="utRes" class="ut-hint2">Pick a bus. You'll confirm before anything changes.</div>
      </div>`;
    utPop.hidden = false; place(utPop, cx, cy, 10);
    const sel = utPop.querySelector('#utBus');
    sel.addEventListener('change', () => {
      const id = sel.value; if (!id) return;
      const row = inner.querySelector(`.g-row[data-bus="${id}"]`);
      if (row) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });   // show the bus row behind the modal
      openAssignConfirm(t, id, () => { sel.value = ''; if (kbInput) sel.focus({ preventScroll: true }); else utPop.focus({ preventScroll: true }); });
    });
    utPop.querySelector('.ut-x').addEventListener('click', () => closeUtPop());
    if (kbInput) sel.focus({ preventScroll: true }); else utPop.focus({ preventScroll: true });
  }
  // Confirm modal: "Assign" when the trip fits, "Assign anyway" with the broken rule when it doesn't.
  const acBg = document.createElement('div'); acBg.className = 'modal-bg ac-bg'; acBg.hidden = true; document.body.appendChild(acBg);
  let acCancel = null;
  function openAssignConfirm(t, busId, onCancel) {
    const r = checkFit(t, busId), b = buses.find(v => v.id === busId), rc = ROUTES[t.route] || '#2e5da8';
    acBg.innerHTML = `<div class="modal ac ${r.ok ? 'ok' : 'bad'}" role="${r.ok ? 'dialog' : 'alertdialog'}" aria-modal="true" aria-labelledby="acT" aria-describedby="acD">
      <div class="ac-ic">${r.ok ? '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>' : '<svg viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/></svg>'}</div>
      <div class="ac-body">
        <h2 id="acT">${r.ok ? `Assign ${esc(t.trip)} to ${busId}?` : `${esc(t.trip)} breaks a rule on ${busId}`}</h2>
        <p id="acD">${r.ok ? `The trip fits on ${busId}. Every rule still holds.` : esc(r.msg) + '.'}</p>
        <div class="ac-card">
          <div class="ac-line"><i style="background:${rc}"></i><b>${esc(t.route)}</b><span>${hm(t.start)} → ${hm(t.end)} · ${t.pax} pax</span></div>
          <div class="ac-line"><span class="ac-k">Bus</span><b>${busId}</b><span>${esc(b.type)} · ${b.first == null ? 'new, no trips yet' : hm(b.first) + '–' + hm(b.last)}</span></div>
          <div class="ac-line"><span class="ac-k">Effect</span><span>${r.delta}</span></div>
        </div>
      </div>
      <div class="ac-foot">
        <button type="button" class="btn" data-ac="cancel">Cancel</button>
        <button type="button" class="btn ${r.ok ? 'btn-primary' : 'ac-danger'}" data-ac="go">${r.ok ? 'Assign' : 'Assign anyway'}</button>
      </div>
    </div>`;
    acCancel = onCancel; acBg.hidden = false;
    const dlg = acBg.querySelector('.modal.ac'); dlg.tabIndex = -1;
    if (kbInput) acBg.querySelector(r.ok ? '[data-ac=go]' : '[data-ac=cancel]').focus(); else dlg.focus();
    acBg.querySelector('[data-ac=go]').addEventListener('click', () => { acBg.hidden = true; acCancel = null; closeUtPop(); assignTrip(t, busId, r); });
    acBg.querySelector('[data-ac=cancel]').addEventListener('click', closeAssignConfirm);
  }
  function closeAssignConfirm() { if (acBg.hidden) return; acBg.hidden = true; const f = acCancel; acCancel = null; if (f) f(); }
  acBg.addEventListener('click', e => { if (e.target === acBg) closeAssignConfirm(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !acBg.hidden) { e.stopImmediatePropagation(); closeAssignConfirm(); } }, true);
  function closeUtPop() { if (utPop.hidden) return; utPop.hidden = true; utOpen = null; }
  document.addEventListener('mousedown', ev => { if (!utPop.hidden && !utPop.contains(ev.target) && !acBg.contains(ev.target) && !ev.target.closest('.u-trip')) closeUtPop(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !utPop.hidden) closeUtPop(); });

  function assignTrip(t, busId, res) {
    const b = buses.find(v => v.id === busId);
    const e = { kind: 'trip', start: t.start, end: t.end, route: t.route, dir: 1, trip: t.trip, pax: t.pax, lf: Math.min(1, t.pax / 90), added: true, bad: res.ok ? null : res.msg, src: t };
    b.events.push(e); b.events.sort((p, q) => p.start - q.start); b.trips++;
    unassigned.splice(unassigned.indexOf(t), 1); relayUnassigned();
    st.selBus = busId; st.selTrip = t.trip;
    render(); renderKpis();
    logEdit('move', `Moved ${t.trip} from Unassigned to ${busId}`, busId);
    sayUndo(res.ok ? `Moved ${t.trip} to ${busId} · ${res.delta}` : `Moved ${t.trip} to ${busId} · breaks a rule: ${res.msg}`, () => {
      b.events.splice(b.events.indexOf(e), 1); b.trips--;
      unassigned.push(t); relayUnassigned();
      if (st.selTrip === t.trip) st.selTrip = null;
      render(); renderKpis(); say(`${t.trip} is back in Unassigned.`);
      logEdit('undo', `Undo: Moved ${t.trip} from Unassigned to ${busId}`, busId);
    });
  }
  const cm = document.createElement('div'); cm.className = 'cm'; cm.hidden = true; cm.setAttribute('role', 'menu'); document.body.appendChild(cm);
  let cmFor = null;
  const CM_IC = {
    details: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/></svg>',
    battery: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="16" height="10" rx="2"/><path d="M22 11v2M6 11v2M10 11v2"/></svg>',
    map: '<svg viewBox="0 0 24 24"><path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15M9 3.236v15"/></svg>'
  };
  const cmView = (act, ic, label) => `<button type="button" role="menuitem" class="cm-i cm-ic" data-act="${act}">${CM_IC[ic]}${label}</button>`;
  // right-click a bus name: view its details, battery or map
  function openBusCm(lab, cx, cy) {
    const bus = lab.dataset.select;
    cmFor = { bus, trip: null };
    cm.innerHTML = `<div class="cm-head">${bus}</div>` +
      cmView('view', 'details', 'View details') + cmView('battery', 'battery', 'View battery details') + cmView('map', 'map', 'View on map');
    cm.hidden = false; tip.hidden = true; closeChg();
    place(cm, cx, cy, 4);
    cm.querySelector('.cm-i').focus({ preventScroll: true });
  }
  // ⋯ menu on the Unassigned lane
  function openUnasCm(cx, cy) {
    cmFor = { bus: null, trip: null };
    cm.innerHTML = `<div class="cm-head">Unassigned trips</div>` +
      `<button type="button" role="menuitem" class="cm-i cm-ic" data-act="ulist"><svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>View list</button>` +
      `<div class="cm-sep"></div><div class="cm-head">Sort</div>` +
      [['time', 'By time', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
       ['pax', 'By passenger count', '<path d="M3 6h12M3 12h8M3 18h4"/><path d="m17 8 3-3 3 3M20 5v14"/>'],
       ['route', 'By route (route colours)', '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>']
      ].map(([k, l, ic]) => { const on = (st.uSort || 'time') === k;
        return `<button type="button" role="menuitemradio" aria-checked="${on}" class="cm-i cm-ic cm-chk" data-act="usort" data-sort="${k}"><svg viewBox="0 0 24 24">${ic}</svg>${l}${on ? '<svg viewBox="0 0 24 24" class="cm-tick"><path d="M20 6 9 17l-5-5"/></svg>' : ''}</button>`; }).join('');
    cm.hidden = false; tip.hidden = true; closeChg();
    place(cm, cx, cy, 4);
    cm.querySelector('.cm-i').focus({ preventScroll: true });
  }
  function openCm(trip, cx, cy) {
    const bus = trip.closest('.g-row').dataset.bus, now = hm(st.playhead);
    cmFor = { bus, trip: trip.dataset.trip };
    const it = (act, label, cls = '', tp = '', sub = '') => `<button type="button" role="menuitem" class="cm-i ${cls}${sub ? ' cm-2l' : ''}" data-act="${act}"${tp ? ` title="${tp}"` : ''}>${sub ? `<span class="cm-tx"><span>${label}</span><small>${sub}</small></span>` : label}</button>`;
    cm.innerHTML =
      it('fix', `Lock trip to ${bus}`, 'cm-fix', "Re-optimise won't move this trip", `Only this trip stays on ${bus}`) +
      it('pin', 'Pin this bus', '', "Re-optimise won't change this bus", `${bus}'s whole day stays as it is`) +
      it('unassign', 'Unassign this trip', 'cm-red') +
      `<div class="cm-sep"></div>` +
      cmView('view', 'details', 'View bus details') + cmView('map', 'map', 'View on map') +
      `<div class="cm-sep"></div><div class="cm-head">Live · ${bus}</div>` +
      it('oos', `Out of service from ${now}`, 'cm-red') +
      it('soc', `Set battery at ${now}…`, '', 'Type the real battery level from the bus') +
      it('chargeto', 'Charge to %…', '', 'Charge this bus up to a battery level') +
      it('range', 'Set range…', '', 'How far this bus can go on one charge') +
      `<div class="cm-note">At the studio time; Re-plan uses it.</div>`;
    cm.hidden = false; tip.hidden = true; closeChg();
    place(cm, cx, cy, 4);
    cm.querySelector('.cm-i').focus({ preventScroll: true });
    inner.querySelectorAll('.ev-trip.cm-on').forEach(n => n.classList.remove('cm-on')); trip.classList.add('cm-on');
  }
  function closeCm(refocus) {
    if (cm.hidden) return;
    cm.hidden = true;
    const t = cmFor && inner.querySelector(`.ev-trip[data-trip="${cmFor.trip}"]`);
    inner.querySelectorAll('.ev-trip.cm-on').forEach(n => n.classList.remove('cm-on'));
    if (refocus && t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  }
  inner.addEventListener('contextmenu', ev => {
    const lab = ev.target.closest('.g-row .g-lab[data-select]');
    if (lab) { ev.preventDefault(); openBusCm(lab, ev.clientX, ev.clientY); return; }
    const trip = ev.target.closest('.ev-trip'); if (!trip) return;
    ev.preventDefault(); openCm(trip, ev.clientX, ev.clientY);
  });
  cm.addEventListener('click', ev => {
    const b = ev.target.closest('[data-act]'); if (!b) return;
    const { bus, trip } = cmFor, now = hm(st.playhead);
    closeCm(false);
    if (b.dataset.act === 'ulist') { openUnasList(); return; }
    if (b.dataset.act === 'usort') {
      const k = b.dataset.sort; if ((st.uSort || 'time') === k) return;
      st.uSort = k; render();
      say({ time: 'Unassigned trips in time order.', pax: 'Unassigned trips ranked by passengers: busiest at the top, darker pink = more passengers.', route: 'Unassigned trips grouped by route, in each route\'s colour.' }[k]);
      return;
    }
    if (b.dataset.act === 'view') { if (st.panelBus !== bus) openBus(bus); return; }
    if (b.dataset.act === 'battery') { openBat(bus); return; }
    if (b.dataset.act === 'map') { openMap(bus); return; }
    const msg = {
      fix: `Trip ${trip} locked to ${bus}. The next re-plan keeps it there.`,
      pin: `${bus} pinned. The next re-plan leaves its day as it is.`,
      unassign: `Trip ${trip} unassigned from ${bus}.`,
      oos: `${bus} marked out of service from ${now}.`,
      soc: `Battery reading for ${bus} at ${now}: not built in the prototype.`,
      chargeto: `Charge to % for ${bus}: not built in the prototype.`
    }[b.dataset.act];
    if (b.dataset.act === 'range') { el('rangeBtn').click(); return; }
    if (b.dataset.act === 'unassign') { unassignTrip(bus, trip); return; }
    const logTxt = { fix: `Locked ${trip} to ${bus}`, pin: `Pinned ${bus}`, oos: `${bus} out of service from ${now}` }[b.dataset.act];
    if (logTxt) logEdit(b.dataset.act === 'oos' ? 'oos' : b.dataset.act === 'pin' ? 'pin' : 'lock', logTxt, bus);
    say(msg + ' (Prototype: nothing changes.)');
  });
  cm.addEventListener('keydown', ev => {
    const items = [...cm.querySelectorAll('.cm-i')], k = items.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown') { ev.preventDefault(); items[(k + 1) % items.length].focus(); }
    if (ev.key === 'ArrowUp') { ev.preventDefault(); items[(k - 1 + items.length) % items.length].focus(); }
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeCm(true); }
    if (ev.key === 'Tab') closeCm(false);
  });
  document.addEventListener('mousedown', ev => { if (!cm.hidden && !cm.contains(ev.target)) closeCm(false); });
  el('gScroll').addEventListener('scroll', () => closeCm(false));
  window.addEventListener('blur', () => closeCm(false));

  // ---------- Bus details panel (right side) ----------
  const bp = el('busPanel');
  function openBus(id) { st.panelBus = id; st.selBus = id; st.selTrip = null; bp.hidden = false; syncSide(); render(); if (kbInput) el('bpHead').querySelector('.cp-x').focus({ preventScroll: true }); }
  // A bus row stays highlighted while any view of it is open: the side panel, its map window or its floating window.
  // The right column holds the bus details and/or the docked Checks; it and its resize line show while either is open.
  function syncSide() {
    const dock = el('ckDock'), any = !bp.hidden || !dock.hidden;
    el('sideCol').hidden = !any; el('bpSplit').hidden = !any;
    el('sideCol').classList.toggle('both', !bp.hidden && !dock.hidden);
  }
  const busViewOpen = id => !!id && (st.panelBus === id || maps.has(id) || floats.has(id));
  hasView = id => maps.has(id) || floats.has(id);
  function releaseSel(id) { if (st.selBus === id && !busViewOpen(id)) st.selBus = null; render(); }
  function closeBus() {
    const id = st.panelBus; st.panelBus = null; if (!busViewOpen(id)) st.selBus = null; bp.hidden = true; syncSide(); render();
    const lab = inner.querySelector(`.g-lab[data-select="${id}"]`); if (lab && kbInput) { lab.tabIndex = -1; lab.focus({ preventScroll: true }); }   // give focus back only to keyboard users
  }
  // keep the panel's "now" figures in step with the playhead, at most once per studio minute
  let busMin = null;
  function busTick() { const m = Math.floor(st.playhead); if (st.panelBus && m !== busMin) { busMin = m; paintBus(); } }
  // Route ends for the day timeline (sample names; 764's are from the live software).
  const TERMINI = {
    '764': ['Jharoda Kalan Border (Satyam Puram)', 'Nehru Place Terminal'],
    'OMS(+)': ['Azadpur Terminal', 'Nehru Place Terminal'], 'OMS(-)': ['Nehru Place Terminal', 'Azadpur Terminal'],
    '794': ['Kapashera Border', 'Nehru Place Terminal'], '523': ['Tilak Nagar', 'Nehru Place Terminal'],
    '181A': ['Mehrauli', 'Nehru Place Terminal'], '492': ['Sangam Vihar', 'Nehru Place Terminal'], '8A': ['Kalkaji Depot', 'Nehru Place Terminal']
  };
  const ends = t => { const [a, z] = TERMINI[t.route] || ['Terminal A', 'Terminal B']; return t.dir > 0 ? [a, z] : [z, a]; };
  const pinned = new Set();
  function busChart(b, CW = 300, CH = 120) {
    const L = 30, R = 6, T = 8, B = 18, X = m => L + (m - T0) / (T1 - T0) * (CW - L - R), Y = s => T + (1 - Math.max(0, Math.min(1, s))) * (CH - T - B);
    const sd = hashId(b.id);
    const field = []; for (let m = b.first + 20; m <= Math.min(st.playhead, b.last); m += 75) field.push([m, Math.max(0, socAt(b, m) - .02 - sd * .05 + ((m * 7919) % 100) / 2500)]);
    let g = '';
    [0, .5, 1].forEach(v => { g += `<line x1="${L}" x2="${CW - R}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--grid)"/><text x="${L - 5}" y="${Y(v) + 3}" text-anchor="end" class="bc-ax">${v * 100}%</text>`; });
    for (let m = Math.ceil(T0 / (CW > 500 ? 120 : 240)) * (CW > 500 ? 120 : 240); m <= T1; m += CW > 500 ? 120 : 240) g += `<text x="${X(m)}" y="${CH - 4}" text-anchor="middle" class="bc-ax">${hm(m)}</text>`;
    return `<svg class="bc" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="Battery of ${b.id}: plan line and field readings over the day">${g}
      ${b.events.filter(v => v.kind === 'charge').map(c => `<rect x="${X(c.start)}" y="${T}" width="${Math.max(2, X(c.end) - X(c.start))}" height="${CH - T - B}" fill="#12b981" fill-opacity=".15"/>`).join('')}
      <line x1="${L}" x2="${CW - R}" y1="${Y(MIN_SOC)}" y2="${Y(MIN_SOC)}" stroke="#ee4f73" stroke-dasharray="3 3"/>
      <text x="${CW - R - 2}" y="${Y(MIN_SOC) - 3}" text-anchor="end" class="bc-min">min ${pct(MIN_SOC)}</text>
      <polyline fill="none" stroke="#2e5da8" stroke-width="1.6" points="${b.soc.map(([m, s]) => X(m).toFixed(1) + ',' + Y(s).toFixed(1)).join(' ')}"/>
      ${field.map(([m, s]) => `<circle cx="${X(m).toFixed(1)}" cy="${Y(s).toFixed(1)}" r="2.2" fill="#8b5cf6"/>`).join('')}
      <line x1="${X(st.playhead)}" x2="${X(st.playhead)}" y1="${T}" y2="${CH - B}" stroke="#ff6422" stroke-width="1.4"/></svg>
      <div class="bc-leg"><span><i class="l-plan"></i>plan</span><span title="Reading from the bus. Simulated in this prototype."><i class="l-field"></i>real</span><span title="Lowest battery level allowed (SOC)"><i class="l-min"></i>min battery</span><span><i class="l-now"></i>now</span><span><i class="l-chg"></i>planned charge</span></div>`;
  }
  function dayItems(b) {
    const ev = b.events, out = [];
    let at = 'Nehru Place';
    ev.forEach((e, k) => {
      const d = e.end - e.start, nextTrip = ev.slice(k + 1).find(v => v.kind === 'trip');
      if (e.kind === 'trip') {
        const [a, z] = ends(e); at = z;
        out.push({ t: e.start, trip: e, title: `${esc(e.route)}${e.dir > 0 ? 'UP' : 'DOWN'}`, sub: `${hm(e.start)} to ${hm(e.end)} · ${esc(a)} to ${esc(z)} · ${e.pax} pax · load ${pct(e.lf)}`, kind: 'trip' });
      } else if (e.kind === 'pull_out') {
        const to = nextTrip ? ends(nextTrip)[0] : 'the first terminal'; at = to;
        out.push({ t: e.start, title: 'Leaves Nehru Place', sub: `${(e.km || Math.round(d * .31)).toFixed(1)} km to ${esc(to)}`, kind: 'dh' });
      } else if (e.kind === 'pull_in') {
        out.push({ t: e.start, title: 'Returns to Nehru Place', sub: `${(d * .31 + 2).toFixed(1)} km`, kind: 'dh' }); at = 'Nehru Place';
      } else if (e.kind === 'layover') {
        out.push({ t: e.start, title: `Waits at ${esc(at)}`, sub: `${d} min`, kind: 'idle' });
      } else if (e.kind === 'break') {
        out.push({ t: e.start, title: 'Break (added)', sub: `${d} min at ${esc(at)}`, kind: 'brk' });
      } else if (e.kind === 'deadhead') {
        const toChg = ev[k + 1] && ev[k + 1].kind === 'charge';
        out.push({ t: e.start, title: toChg ? 'Drives to the charger' : `Drives back to ${esc(at)}`, sub: `${e.km.toFixed(1)} km · ${d} min empty`, kind: 'dh' });
      } else if (e.kind === 'charge') {
        out.push({ t: e.start, title: `Charges at #${e.charger}`, sub: `${pct(e.from)} to ${pct(e.to)} · ${d} min at Nehru Place depot`, kind: 'chg' });
      } else if (e.kind === 'park') {
        out.push({ t: e.start, title: 'Parked at Nehru Place', sub: `${d} min`, kind: 'idle' }); at = 'Nehru Place';
      }
    });
    return out;
  }
  function busBodyHTML(b) {
    const trips = b.events.filter(v => v.kind === 'trip');
    const svcMin = trips.reduce((s, v) => s + v.end - v.start, 0), revKm = Math.round(svcMin * .33), dhKm = Math.round(b.dh * .31);
    const lf = trips.length ? trips.reduce((s, v) => s + v.lf, 0) / trips.length : 0;
    const routes = [...new Set(trips.map(v => v.route))];
    const dur = b.last - b.first;
    return `
      <div class="bp-stats">
        <div><i class="bp-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></i><span>Day</span><b>${hm(b.first)} to ${hm(b.last)}</b><em>${(dur / 60).toFixed(1)} h</em></div>
        <div><i class="bp-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg></i><span>Kilometres</span><b>${fmt(revKm)} km</b><em>+ ${fmt(dhKm)} km empty</em></div>
        <div><i class="bp-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg></i><span>Use</span><b>${pct(b.util)} in service</b><em>load ${pct(lf)} · lowest ${pct(b.minSoc)}</em></div>
      </div>
      <div class="bp-routes-l">Routes: ${routes.map(r => `<b style="color:${ROUTES[r] || 'var(--blue)'}">${esc(r)}</b>`).join(', ')}</div>

      <div class="bp-day">
        ${dayItems(b).map(it => it.trip
          ? `<button type="button" class="bd-i bd-trip${st.selTrip === it.trip.trip ? ' on' : ''}" data-trip="${it.trip.trip}" data-start="${it.trip.start}"><span class="bd-t">${hm(it.t)}</span><span class="bd-sw" style="background:${tripColor(it.trip)}"></span><span class="bd-x"><b>${it.title}</b><em>${it.sub}</em></span></button>`
          : `<div class="bd-i bd-${it.kind}"><span class="bd-t">${hm(it.t)}</span><span class="bd-dot"></span><span class="bd-x"><b>${it.title}</b><em>${it.sub}</em></span></div>`).join('')}
      </div>`;
  }
  function paintBus() {
    if (!st.panelBus) return;
    const b = buses.find(v => v.id === st.panelBus); if (!b) { closeBus(); return; }
    const hadFocus = el('bpHead').contains(document.activeElement);
    const isPinned = pinned.has(b.id);
    el('bpHead').innerHTML = `
      <div class="bp-id"><b>${b.id}</b><span class="bp-pill bp-pill-g">${b.type}</span><span class="bp-pill">Nehru Place</span>
        <button type="button" class="bp-pin${isPinned ? ' on' : ''}" aria-pressed="${isPinned}" title="${isPinned ? 'Unpin: re-optimise may change this bus again' : "Pin: re-optimise won't change this bus's whole day"}">
          <svg viewBox="0 0 24 24"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>${isPinned ? 'Pinned' : 'Pin bus'}</button>
        <span class="grow"></span>
        <button type="button" class="cp-x" aria-label="Close bus details"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>`;
    el('bpHead').querySelector('.cp-x').addEventListener('click', closeBus);
    el('bpHead').querySelector('.bp-pin').addEventListener('click', () => {
      if (pinned.has(b.id)) pinned.delete(b.id); else pinned.add(b.id);
      logEdit('pin', pinned.has(b.id) ? `Pinned ${b.id}` : `Unpinned ${b.id}`, b.id);
      paintBus(); say(pinned.has(b.id) ? `${b.id} pinned. The next re-plan leaves its day as it is.` : `${b.id} unpinned.`);
    });
    if (hadFocus) el('bpHead').querySelector('.cp-x').focus({ preventScroll: true });
    el('bpBody').innerHTML = busBodyHTML(b);
  }
  el('bpBody').addEventListener('click', ev => {
    const t = ev.target.closest('.bd-trip'); if (!t) return;
    st.selTrip = t.dataset.trip; st.playhead = +t.dataset.start; render();
    const n = inner.querySelector(`.ev-trip[data-trip="${t.dataset.trip}"]`);
    if (n) n.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  });
  // ---------- Battery details modal (from the bus panel) ----------
  // Charge curve for one session: fast charging runs at full power to 80%, then tapers (CC-CV).
  // Shape is simulated; time is stretched to the session's planned length.
  function curve(c, cap) {
    const pts = []; let soc = c.from, t = 0;
    const kwAt = s => s < .8 ? CHG_KW : Math.max(18, CHG_KW * (1 - (s - .8) / .2 * .85));
    while (soc < c.to && t < 600) { pts.push([t, soc, kwAt(soc)]); soc = Math.min(c.to, soc + kwAt(soc) / 60 / cap); t++; }
    pts.push([t, c.to, kwAt(c.to)]);
    const k = (c.end - c.start) / Math.max(1, t);
    return pts.map(([tt, s, kw]) => [tt * k, s, kw / k]);
  }
  const CC = ['#2e5da8', '#12b981', '#f59e0b', '#8b5cf6', '#ee4f73', '#1f93c7'];
  function curvesSvg(cs, mode) {
    const W2 = 430, H2 = 190, L = 34, R = 10, T = 10, B = 24;
    const maxT = Math.max(10, ...cs.map(c => c.pts[c.pts.length - 1][0]));
    const X = mode === 'time' ? v => L + v / maxT * (W2 - L - R) : v => L + v * (W2 - L - R);
    const maxKw = Math.max(100, ...cs.flatMap(c => c.pts.map(p => p[2]))), topKw = Math.ceil(maxKw * 1.1 / 100) * 100;
    const Y = mode === 'time' ? v => T + (1 - v) * (H2 - T - B) : v => T + (1 - v / topKw) * (H2 - T - B);
    let g = '';
    const yt = mode === 'time' ? [0, .25, .5, .75, 1] : [0, .25, .5, .75, 1].map(f => Math.round(topKw * f));
    yt.forEach(v => { g += `<line x1="${L}" x2="${W2 - R}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--grid)"/><text x="${L - 5}" y="${Y(v) + 3}" text-anchor="end" class="bc-ax">${mode === 'time' ? v * 100 + '%' : v}</text>`; });
    const xt = mode === 'time' ? Array.from({ length: 5 }, (_, i) => Math.round(maxT * i / 4)) : [0, .2, .4, .6, .8, 1];
    xt.forEach(v => { g += `<text x="${X(v)}" y="${H2 - 6}" text-anchor="middle" class="bc-ax">${mode === 'time' ? v + 'm' : v * 100 + '%'}</text>`; });
    if (mode === 'power') g += `<line x1="${X(.8)}" x2="${X(.8)}" y1="${T}" y2="${H2 - B}" style="stroke:var(--line)" stroke-dasharray="3 3"/><text x="${X(.8) + 4}" y="${T + 9}" class="bc-ax">taper from 80%</text>`;
    const lines = cs.map((c, i) => `<polyline fill="none" stroke="${CC[i % CC.length]}" stroke-width="1.8" points="${c.pts.map(([t, s, kw]) => mode === 'time' ? X(t).toFixed(1) + ',' + Y(s).toFixed(1) : X(s).toFixed(1) + ',' + Y(kw).toFixed(1)).join(' ')}"/>`).join('');
    return `<svg class="bc" viewBox="0 0 ${W2} ${H2}" role="img" aria-label="${mode === 'time' ? 'Battery level against minutes on the charger' : 'Charging power against battery level'}">${g}${lines}</svg>`;
  }
  let batFrom = null;
  function openBat(busId, from) {
    const b = buses.find(v => v.id === (typeof busId === 'string' ? busId : st.panelBus)); if (!b) return;
    batFrom = from || el('bpBat');
    const cap = CAP[b.type], sd = hashId(b.id), cons = 0.9 + sd * .12, group = b.type === 'E-bus XL' ? 'ebusXL/1' : 'ebusL/1';
    const charges = b.events.filter(v => v.kind === 'charge');
    const kwhIn = charges.reduce((s, c) => s + (c.to - c.from) * cap, 0);
    const lowAt = b.soc.reduce((a, p) => p[1] < a[1] ? p : a);
    const plan = socAt(b, st.playhead), fieldT = Math.max(b.first, Math.min(st.playhead, b.last) - 35), field = Math.max(0, socAt(b, fieldT) - .03);
    const cs = charges.map(c => ({ c, pts: curve(c, cap) }));
    el('batTitle').textContent = `Battery · ${b.id}`;
    el('batSub').innerHTML = `${b.type} · ${cap} kWh · Nehru Place depot <span class="bat-pill bat-plan">plan ${pct(plan)}</span><span class="bat-pill bat-field" title="Reading from the bus. Simulated in this prototype.">real (simulated) ${pct(field)} at ${hm(fieldT)}</span><span class="bat-info" title="Plan: the battery the planner expects. Real: the reading from the bus (simulated in this prototype).">i</span>`;
    const kv = (l, v, sub, cls = '', tp = '') => `<div${tp ? ` title="${tp}"` : ''}><span>${l}</span><b class="${cls}">${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
    el('batBody').innerHTML = `
      <div class="bm-stats">
        ${kv(`Now (${hm(st.playhead)})`, pct(plan), `≈ ${Math.max(0, Math.round((plan - MIN_SOC) * cap / CONS[b.type]))} km left`, '', 'Battery level (SOC) the plan expects now')}
        ${kv('Lowest', pct(b.minSoc), `at ${hm(lowAt[0])}`, b.minSoc < MIN_SOC ? 'cp-red' : '')}
        ${kv('Starts / ends', `${pct(b.soc[0][1])} → ${pct(b.soc[b.soc.length - 1][1])}`, `${hm(b.first)} to ${hm(b.last)}`)}
        ${kv('Charged', `${fmt(Math.round(kwhIn))} kWh`, `${charges.length} session${charges.length === 1 ? '' : 's'}`)}
        ${kv('Health', Math.round(92 + sd * 7) + '%', `${Math.round(29 + sd * 9)} °C pack`, '', 'Battery health (SOH)')}
        ${kv('Real reading', pct(field), `at ${hm(fieldT)} · simulated`, '', 'Reading from the bus. Simulated in this prototype.')}
      </div>
      <div class="bm-grid">
        ${kv('Delay', 'n/a', `vehicle SIM-${b.id}`)}
        ${kv('Power use', `×${cons.toFixed(2)}`, `${Math.abs(Math.round((1 - cons) * 100))}% ${cons < 1 ? 'less' : 'more'} than its type`, '', 'How much power this bus uses compared with others of its type')}
        ${kv('Charge rate', 'no field data yet', 'per charger kind')}
        ${kv('Group', group, `plans with ×${(cons + .02).toFixed(2)}`, '', 'Buses that plan with the same power use')}
      </div>
      <div class="bp-sec">Battery over the day</div>
      <div class="bm-chart">${busChart(b, 900, 200)}</div>
      <div class="bp-sec">Charge curves <span class="cp-mut">${charges.length ? 'one line per charging session' : ''}</span></div>
      ${charges.length ? `
      <div class="bm-curves">
        <div class="bm-chart"><div class="bm-ct">Battery while charging <span class="cp-mut">level vs minutes on the charger</span></div>${curvesSvg(cs, 'time')}</div>
        <div class="bm-chart"><div class="bm-ct">Charging power <span class="cp-mut">kW vs battery level</span></div>${curvesSvg(cs, 'power')}</div>
      </div>
      <div class="r-wrap"><table class="r-table">
        <thead><tr><th>Session</th><th>Charger</th><th class="num">Battery</th><th class="num">Added</th><th class="num">Power</th><th class="num">Length</th></tr></thead>
        <tbody>${cs.map(({ c }, i) => { const kwh = (c.to - c.from) * cap, d = c.end - c.start; return `<tr><td><i class="bm-sw" style="background:${CC[i % CC.length]}"></i>${hm(c.start)}–${hm(c.end)}</td><td>#${c.charger} · fast</td><td class="num">${pct(c.from)} → <b class="cp-green">${pct(c.to)}</b></td><td class="num">${Math.round(kwh)} kWh</td><td class="num">${Math.round(kwh / (d / 60))} kW <span class="cp-mut">· peak ${Math.round(Math.max(...cs[i].pts.map(p => p[2])))}</span></td><td class="num">${d} min</td></tr>`; }).join('')}</tbody></table></div>`
        : '<div class="cp-mut">No charging planned today, so there are no charge curves.</div>'}
      <div class="r-note cp-mut">Field readings, health, temperature and the shape of the charge curves are sample data in this prototype.</div>`;
    el('batModal').hidden = false; el('batClose').focus();
  }
  const closeBat = () => { el('batModal').hidden = true; if (batFrom && document.contains(batFrom)) batFrom.focus(); };
  el('bpBat').addEventListener('click', () => openBat(st.panelBus, el('bpBat')));
  el('batClose').addEventListener('click', closeBat);
  el('batModal').addEventListener('click', e => { if (e.target.id === 'batModal') closeBat(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el('batModal').hidden) { e.stopImmediatePropagation(); closeBat(); } }, true);

  el('bpMap').addEventListener('click', () => openMap(st.panelBus));
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && st.panelBus && bp.contains(document.activeElement)) closeBus(); });

  // ---------- Floating bus windows (double-click a bus name): drag by the title bar, close with ✕ ----------
  let panelBefore = null, firstClickBus = null, floatZ = 210;
  const floats = new Map();   // bus id -> window element
  function floatHead(b) {
    return `<div class="fw-bar" title="Drag to move">
      <svg viewBox="0 0 24 24" class="fw-grip"><circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/></svg>
      <b>${b.id}</b><span class="bp-pill bp-pill-g">${b.type}</span><span class="bp-pill">Nehru Place</span>
      <span class="grow"></span>
      <button type="button" class="cp-x" data-fw-close aria-label="Close ${b.id} window"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>`;
  }
  function paintFloat(w) {
    const b = buses.find(v => v.id === w.dataset.bus); if (!b) return;
    const body = w.querySelector('.fw-body'), top = body.scrollTop;
    body.innerHTML = busBodyHTML(b); body.scrollTop = top;
  }
  function openFloat(id, cx, cy) {
    const b = buses.find(v => v.id === id); if (!b) return;
    let w = floats.get(id);
    if (w) { w.style.zIndex = ++floatZ; w.querySelector('[data-fw-close]').focus({ preventScroll: true }); return; }
    w = document.createElement('section');
    queueMicrotask(render);   // light up this bus's row once the window is registered
    w.className = 'fw'; w.dataset.bus = id; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', `${id} bus details`);
    w.innerHTML = `${floatHead(b)}<div class="fw-body bp-body"></div>
      <div class="fw-foot"><button type="button" class="btn bp-map" data-fw-bat><svg viewBox="0 0 24 24"><rect x="2" y="7" width="16" height="10" rx="2"/><path d="M22 11v2M6 11v2M10 11v2"/></svg>View Battery Details</button>
        <button type="button" class="btn btn-blue bp-map" data-fw-map><svg viewBox="0 0 24 24"><path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15M9 3.236v15"/></svg>View On Map</button></div>`;
    document.body.appendChild(w);
    floats.set(id, w);
    paintFloat(w);
    // open over the Gantt, near the click, cascading if several are open
    const g = el('gantt').getBoundingClientRect(), n = floats.size - 1;
    const left = Math.min(Math.max(g.left + 8, cx + 24 + n * 24), innerWidth - w.offsetWidth - 8);
    const top = Math.min(Math.max(g.top + 8, cy - 40 + n * 24), innerHeight - w.offsetHeight - 8);
    w.style.left = Math.max(8, left) + 'px'; w.style.top = Math.max(8, top) + 'px'; w.style.zIndex = ++floatZ;
    w.addEventListener('pointerdown', () => { w.style.zIndex = ++floatZ; });
    // drag by the title bar
    const bar = w.querySelector('.fw-bar');
    bar.addEventListener('pointerdown', ev => {
      if (ev.target.closest('button')) return;
      ev.preventDefault(); bar.setPointerCapture(ev.pointerId);
      const r = w.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
      w.classList.add('drag');
      const move = m => {
        const x = Math.min(Math.max(0, m.clientX - dx), innerWidth - 80), y = Math.min(Math.max(0, m.clientY - dy), innerHeight - 40);
        w.style.left = x + 'px'; w.style.top = y + 'px';
      };
      const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); w.classList.remove('drag'); };
      bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
    });
    w.addEventListener('click', ev => {
      if (ev.target.closest('[data-fw-close]')) { closeFloat(id); return; }
      if (ev.target.closest('[data-fw-bat]')) { openBat(id, ev.target.closest('[data-fw-bat]')); return; }
      if (ev.target.closest('[data-fw-map]')) { openMap(id); return; }
      const t = ev.target.closest('.bd-trip'); if (!t) return;
      st.selTrip = t.dataset.trip; st.selBus = id; st.playhead = +t.dataset.start; render();
      const node = inner.querySelector(`.ev-trip[data-trip="${t.dataset.trip}"]`);
      if (node) node.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    });
    w.addEventListener('keydown', ev => { if (ev.key === 'Escape' && el('batModal').hidden) { ev.stopPropagation(); closeFloat(id); } });
    w.querySelector('[data-fw-close]').focus({ preventScroll: true });
  }
  function closeFloat(id) {
    const w = floats.get(id); if (!w) return;
    w.remove(); floats.delete(id); releaseSel(id);
    const lab = inner.querySelector(`.g-lab[data-select="${id}"]`); if (lab && kbInput) { lab.tabIndex = -1; lab.focus({ preventScroll: true }); }   // give focus back only to keyboard users
  }
  function paintFloats() { floats.forEach(paintFloat); }
  window.addEventListener('resize', () => floats.forEach(w => {
    const r = w.getBoundingClientRect();
    w.style.left = Math.max(0, Math.min(r.left, innerWidth - 80)) + 'px'; w.style.top = Math.max(0, Math.min(r.top, innerHeight - 40)) + 'px';
  }));

  // ---------- Map window (View On Map): free Leaflet map, Delhi routes, bus replay ----------
  // Route lines follow real Delhi localities but are hand-placed, not road-snapped.
  const DEPOT = [28.5494, 77.2519];   // Nehru Place
  const GEO = {
    '764': [[28.6512, 76.9366], [28.6265, 76.9620], [28.6092, 76.9850], [28.6110, 77.0300], [28.6219, 77.0878], [28.6080, 77.1220], [28.5918, 77.1617], [28.5800, 77.1900], [28.5672, 77.2100], [28.5610, 77.2330], [28.5494, 77.2519]],
    'OMS(+)': [[28.5494, 77.2519], [28.5372, 77.2263], [28.5270, 77.2050], [28.5550, 77.1700], [28.5918, 77.1617], [28.6380, 77.1420], [28.6690, 77.1300], [28.6950, 77.1520], [28.7070, 77.1800], [28.7180, 77.2100], [28.7100, 77.2350], [28.6700, 77.2500], [28.6400, 77.2510], [28.6280, 77.2560], [28.5880, 77.2580], [28.5720, 77.2600], [28.5494, 77.2519]],
    '794': [[28.5494, 77.2519], [28.5372, 77.2263], [28.5300, 77.1950], [28.5200, 77.1550], [28.5230, 77.1200], [28.5250, 77.0900]],
    '523': [[28.6400, 77.0900], [28.6300, 77.1200], [28.6080, 77.1450], [28.5918, 77.1617], [28.5800, 77.1750], [28.5672, 77.2100], [28.5600, 77.2350], [28.5494, 77.2519]],
    '181A': [[28.5200, 77.1800], [28.5250, 77.1950], [28.5270, 77.2050], [28.5372, 77.2263], [28.5494, 77.2519]],
    '492': [[28.4950, 77.2450], [28.5050, 77.2400], [28.5200, 77.2380], [28.5372, 77.2400], [28.5494, 77.2519]],
    '8A': [[28.5400, 77.2600], [28.5300, 77.2700], [28.5450, 77.2750], [28.5550, 77.2650], [28.5494, 77.2519]]
  };
  GEO['OMS(-)'] = GEO['OMS(+)'].slice().reverse();
  const MAP_STATE = { trip: '#2e5da8', deadhead: '#94a3b8', pull_out: '#94a3b8', pull_in: '#94a3b8', charge: '#12b981', layover: '#f59e0b', break: '#f59e0b', park: '#cbd5e1' };
  // point at fraction f along a polyline
  const along = (line, f) => {
    const seg = []; let tot = 0;
    for (let i = 1; i < line.length; i++) { const d = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); seg.push(d); tot += d; }
    let want = Math.max(0, Math.min(1, f)) * tot;
    for (let i = 0; i < seg.length; i++) { if (want <= seg[i]) { const t = seg[i] ? want / seg[i] : 0; return [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t]; } want -= seg[i]; }
    return line[line.length - 1];
  };
  const lineFor = e => { const g = GEO[e.route] || GEO['764']; return e.dir > 0 ? g : g.slice().reverse(); };
  function busWhere(b, m) {
    const ev = b.events, i = ev.findIndex(v => v.start <= m && m < v.end);
    if (m < b.first || i < 0) return { pos: DEPOT, kind: 'park', label: m < b.first ? 'at the depot' : 'back at the depot' };
    const e = ev[i], f = (m - e.start) / Math.max(1, e.end - e.start);
    const prevTrip = ev.slice(0, i).reverse().find(v => v.kind === 'trip'), nextTrip = ev.slice(i + 1).find(v => v.kind === 'trip');
    const endOf = t => t ? lineFor(t)[lineFor(t).length - 1] : DEPOT, startOf = t => t ? lineFor(t)[0] : DEPOT;
    const mix = (a, z, t) => [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t];
    if (e.kind === 'trip') return { pos: along(lineFor(e), f), kind: 'trip', label: `${e.route}${e.dir > 0 ? 'UP' : 'DOWN'}` };
    if (e.kind === 'pull_out') return { pos: mix(DEPOT, startOf(nextTrip), f), kind: 'deadhead', label: 'pull-out' };
    if (e.kind === 'pull_in') return { pos: mix(endOf(prevTrip), DEPOT, f), kind: 'deadhead', label: 'pull-in' };
    if (e.kind === 'deadhead') { const toChg = ev[i + 1] && ev[i + 1].kind === 'charge'; return { pos: toChg ? mix(endOf(prevTrip), DEPOT, f) : mix(DEPOT, startOf(nextTrip), f), kind: 'deadhead', label: 'deadhead' }; }
    if (e.kind === 'charge') return { pos: DEPOT, kind: 'charge', label: `charging #${e.charger}` };
    if (e.kind === 'park') return { pos: DEPOT, kind: 'park', label: 'parked' };
    return { pos: endOf(prevTrip), kind: e.kind, label: e.kind === 'break' ? 'break' : 'layover' };
  }
  let leafletReady = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    if (leafletReady) return leafletReady;
    leafletReady = new Promise((ok, fail) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
      const js = document.createElement('script'); js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; js.onload = ok; js.onerror = () => { leafletReady = null; fail(); }; document.head.appendChild(js);
    });
    return leafletReady;
  }
  const maps = new Map();   // bus id -> { w, map, marker, timer, t, speed }
  function openMap(id) {
    const b = buses.find(v => v.id === id); if (!b) return;
    const have = maps.get(id); if (have) { have.w.style.zIndex = ++floatZ; return; }
    const w = document.createElement('section');
    queueMicrotask(render);   // light up this bus's row once the map is registered
    w.className = 'fw mw'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', `${id} on the map`);
    w.innerHTML = `
      <div class="fw-bar" title="Drag to move">
        <svg viewBox="0 0 24 24" class="fw-grip"><circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/></svg>
        <b>${b.id}</b><span class="bp-pill bp-pill-g">${b.type}</span><span class="bp-pill">Nehru Place</span>
        <span class="grow"></span>
        <button type="button" class="cp-x" data-mw-fit aria-label="Fit the route" title="Fit the route"><svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg></button>
        <button type="button" class="cp-x" data-mw-close aria-label="Close map"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="mw-map"><div class="mw-canvas"></div>
        <div class="mw-leg"><b class="mw-time"></b><span><i style="background:#2e5da8"></i>in service</span><span><i style="background:#94a3b8"></i>deadhead</span><span><i style="background:#12b981"></i>charging</span><span><i style="background:#f59e0b"></i>layover</span><span><i style="background:#cbd5e1"></i>parked</span></div>
        <div class="mw-load">Loading map…</div>
      </div>
      <div class="mw-ctl">
        <button type="button" class="mw-play" aria-label="Play the day" title="Play the day (Space)"><svg viewBox="0 0 24 24" class="i-play"><path d="M8 5v14l11-7z"/></svg><svg viewBox="0 0 24 24" class="i-pause"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg></button>
        <b class="mw-clock"></b>
        <input type="range" class="mw-slider" min="${T0}" max="${T1}" step="1" aria-label="Time of day">
        <div class="mw-speeds" role="group" aria-label="Replay speed">${[1, 4, 16, 60].map(v => `<button type="button" data-sp="${v}"${v === 16 ? ' class="on"' : ''}>${v}×</button>`).join('')}</div>
      </div>`;
    document.body.appendChild(w);
    const g = el('gantt').getBoundingClientRect();
    w.style.left = Math.max(8, Math.min(g.left + g.width / 2 - 280, innerWidth - 580)) + 'px';
    w.style.top = Math.max(8, g.top + 20) + 'px'; w.style.zIndex = ++floatZ;
    const rec = { w, map: null, marker: null, timer: null, t: st.playhead, speed: 16 };
    maps.set(id, rec);
    // drag by the title bar
    const bar = w.querySelector('.fw-bar');
    bar.addEventListener('pointerdown', ev => {
      if (ev.target.closest('button')) return;
      ev.preventDefault(); bar.setPointerCapture(ev.pointerId);
      const r = w.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top; w.classList.add('drag');
      const move = m => { w.style.left = Math.min(Math.max(0, m.clientX - dx), innerWidth - 80) + 'px'; w.style.top = Math.min(Math.max(0, m.clientY - dy), innerHeight - 40) + 'px'; };
      const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); w.classList.remove('drag'); };
      bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
    });
    w.addEventListener('pointerdown', () => { w.style.zIndex = ++floatZ; });
    const slider = w.querySelector('.mw-slider');
    const setT = t => {
      rec.t = Math.max(T0, Math.min(T1, t)); slider.value = Math.round(rec.t);
      w.querySelector('.mw-clock').textContent = hm(Math.round(rec.t)); w.querySelector('.mw-time').textContent = hm(Math.round(rec.t));
      slider.style.setProperty('--p', ((rec.t - T0) / (T1 - T0) * 100).toFixed(2) + '%');
      if (rec.marker) {
        const at = busWhere(b, rec.t);
        rec.marker.setLatLng(at.pos);
        rec.marker.setStyle({ fillColor: at.kind === 'trip' ? '#0f1b2b' : (MAP_STATE[at.kind] || '#94a3b8') });
        rec.marker.setTooltipContent(`<b>${b.id}</b> · ${at.label}`);
      }
    };
    const stop = () => { clearInterval(rec.timer); rec.timer = null; w.classList.remove('playing'); };
    const play = () => {
      if (rec.timer) { stop(); return; }
      if (rec.t >= T1) setT(T0);
      w.classList.add('playing');
      rec.timer = setInterval(() => { setT(rec.t + rec.speed / 10); if (rec.t >= T1) stop(); }, 100);   // speed = studio minutes per second
    };
    const close = () => { stop(); if (rec.map) rec.map.remove(); w.remove(); maps.delete(id); releaseSel(id); };
    w.addEventListener('click', ev => {
      if (ev.target.closest('[data-mw-close]')) close();
      else if (ev.target.closest('[data-mw-fit]') && rec.map) rec.map.fitBounds(rec.bounds, { padding: [30, 30] });
      else if (ev.target.closest('.mw-play')) play();
      else { const sp = ev.target.closest('[data-sp]'); if (sp) { rec.speed = +sp.dataset.sp; w.querySelectorAll('[data-sp]').forEach(x => x.classList.toggle('on', x === sp)); } }
    });
    slider.addEventListener('input', () => { stop(); setT(+slider.value); });
    w.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') { ev.stopPropagation(); close(); }
      if (ev.key === ' ' && ev.target.tagName !== 'BUTTON') { ev.preventDefault(); play(); }
    });
    setT(rec.t);
    w.querySelector('[data-mw-close]').focus({ preventScroll: true });
    loadLeaflet().then(() => {
      if (!maps.has(id)) return;
      w.querySelector('.mw-load').remove();
      const map = L.map(w.querySelector('.mw-canvas'), { zoomControl: false, attributionControl: true }).setView(DEPOT, 12);
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      // free OpenStreetMap tiles (no key); fine for a prototype, see https://operations.osmfoundation.org/policies/tiles/
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);
      const routes = [...new Set(b.events.filter(v => v.kind === 'trip').map(v => v.route))];
      const all = [];
      routes.forEach(r => {
        const line = GEO[r] || GEO['764']; all.push(...line);
        L.polyline(line, { color: '#fff', weight: 9, opacity: .9 }).addTo(map);                    // casing
        L.polyline(line, { color: '#f59e0b', weight: 5, opacity: .95 }).addTo(map)                 // highlighted route
          .bindTooltip(`Route ${r}`, { sticky: true });
        L.polyline(line, { color: '#0f1b2b', weight: 1.6, opacity: .55, dashArray: '5 6' }).addTo(map);   // the bus's path on it
      });
      L.circleMarker(DEPOT, { radius: 6, color: '#fff', weight: 2, fillColor: '#2e5da8', fillOpacity: 1 }).addTo(map).bindTooltip('Nehru Place depot', { direction: 'top' });
      rec.marker = L.circleMarker(DEPOT, { radius: 8, color: '#fff', weight: 3, fillColor: '#0f1b2b', fillOpacity: 1 }).addTo(map)
        .bindTooltip('', { permanent: true, direction: 'top', offset: [0, -8], className: 'mw-tip' });
      rec.map = map; rec.bounds = L.latLngBounds(all.length ? all : [DEPOT]);
      map.fitBounds(rec.bounds, { padding: [30, 30] });
      setT(rec.t);
      new ResizeObserver(() => map.invalidateSize()).observe(w.querySelector('.mw-canvas'));
    }).catch(() => { const l = w.querySelector('.mw-load'); if (l) l.textContent = "Couldn't load the map. Check the internet connection."; });
  }

  // ---------- Double-click a trip: add a break, layover or charge after it ----------
  const AFTER = [
    { key: 'meal', label: 'Meal', opts: [['Lunch', 30], ['Lunch', 45], ['Tea', 15], ['Dinner', 30]] },
    { key: 'break', label: 'Break', opts: [5, 10, 15, 30] },
    { key: 'layover', label: 'Layover', opts: [5, 10, 15, 30] },
    { key: 'charge', label: 'Charge', opts: [10, 20, 30, 45] }
  ];
  const ap = document.createElement('div'); ap.className = 'ap'; ap.hidden = true; ap.setAttribute('role', 'dialog'); ap.setAttribute('aria-labelledby', 'apTitle'); document.body.appendChild(ap);
  let apFor = null;
  function apPaint() {
    const { b, e, pick } = apFor, next = b.events.find(v => v.kind === 'trip' && v.start >= e.end);
    const gap = next ? next.start - e.end : null;
    const add = Object.values(pick).reduce((s, v) => s + v, 0);
    const push = gap != null ? Math.max(0, add - gap) : 0;
    const chip = (k, v, i) => {
      const min = Array.isArray(v) ? v[1] : v, on = pick[k] === min && apFor.pickIdx[k] === i;
      return `<button type="button" class="ap-chip${k === 'meal' ? ' ap-meal' : ''}${on ? ' on' : ''}" data-k="${k}" data-i="${i}" data-min="${min}" aria-pressed="${on}">${Array.isArray(v) ? `${v[0]} <b>${min}m</b>` : `${min}m`}</button>`;
    };
    const rows = AFTER.map(g => `<div class="ap-row${g.key === 'meal' ? ' ap-row-meal' : ''}"><span class="ap-lab">${g.label}</span><div class="ap-chips">${g.opts.map((v, i) => chip(g.key, v, i)).join('')}</div></div>`).join('');
    const sum = !add ? `<span class="cp-mut">Pick what to add after this trip.</span>`
      : `Adds <b>${add} min</b> after ${hm(e.end)}` + (gap == null ? ' · last trip of the day' : push ? ` · <span class="ap-push">pushes the next trip by ${push} min</span>` : ` · fits in the ${gap} min gap`);
    ap.innerHTML = `
      <div class="ap-head">
        <div><div class="ap-title" id="apTitle">${esc(e.route)} ${e.dir > 0 ? 'UP' : 'DN'} <span class="cp-mut">· after this trip</span></div>
          <div class="ap-sub">${b.id} · ${hm(e.start)}–${hm(e.end)} · ${gap == null ? 'no trip after' : `next trip at ${hm(next.start)} (${gap} min gap)`}</div></div>
        <button type="button" class="cp-x" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      ${rows}
      <div class="ap-warn${pick.charge ? ' on' : ''}"><svg viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/></svg>No charger at this terminal: a charge here will be flagged.</div>
      <div class="ap-sum">${sum}</div>
      <div class="ap-foot"><button type="button" class="btn" data-clear ${add ? '' : 'disabled'}>Clear</button><span class="grow"></span>
        <button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn btn-primary" data-apply ${add ? '' : 'disabled'}>Add ${add ? add + ' min' : ''}</button></div>`;
  }
  function openAfter(busId, tripId, cx, cy) {
    const b = buses.find(v => v.id === busId), e = b && b.events.find(v => v.trip === tripId); if (!e) return;
    tip.hidden = true; closeChg(); closeCm(false);
    apFor = { b, e, pick: {}, pickIdx: {} };
    apPaint(); ap.hidden = false; place(ap, cx, cy, 8);
    ap.tabIndex = -1; ap.focus({ preventScroll: true });   // focus the panel, not a chip, so nothing looks pre-picked
  }
  function closeAfter() {
    if (ap.hidden) return;
    ap.hidden = true;
    const t = apFor && inner.querySelector(`.ev-trip[data-trip="${apFor.e.trip}"]`); apFor = null;
    if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  }
  ap.addEventListener('click', ev => {
    const c = ev.target.closest('.ap-chip');
    if (c) {
      const k = c.dataset.k, i = +c.dataset.i, on = apFor.pickIdx[k] === i;
      if (on) { delete apFor.pick[k]; delete apFor.pickIdx[k]; } else { apFor.pick[k] = +c.dataset.min; apFor.pickIdx[k] = i; }
      const r = ap.getBoundingClientRect(); apPaint(); ap.style.left = r.left + 'px'; ap.style.top = r.top + 'px';
      const again = ap.querySelector(`.ap-chip[data-k="${k}"][data-i="${i}"]`); if (again) again.focus({ preventScroll: true });
      return;
    }
    if (ev.target.closest('[data-clear]')) { apFor.pick = {}; apFor.pickIdx = {}; apPaint(); return; }
    if (ev.target.closest('[data-close]')) { closeAfter(); return; }
    if (ev.target.closest('[data-apply]')) {
      const { b, e, pick, pickIdx } = apFor;
      const parts = AFTER.filter(g => pick[g.key]).map(g => {
        const o = g.opts[pickIdx[g.key]];
        return Array.isArray(o) ? `${o[0].toLowerCase()} ${o[1]} min` : `${g.label.toLowerCase()} ${pick[g.key]} min`;
      });
      closeAfter();
      say(`Added ${parts.join(', ')} after ${esc(e.route)} at ${hm(e.end)} on ${b.id}.${pick.charge ? ' Charge flagged: no charger at this terminal.' : ''} (Prototype: nothing changes.)`);
    }
  });
  ap.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeAfter(); } });
  document.addEventListener('mousedown', ev => { if (!ap.hidden && !ap.contains(ev.target)) closeAfter(); });
  el('gScroll').addEventListener('scroll', () => closeAfter());

  inner.addEventListener('click', e => {
    if (e.target.closest('#addBusBtn')) { addBus(); return; }
    const del = e.target.closest('.b-del');
    if (del) { removeBus(del.dataset.del); return; }
    const uc = e.target.closest('.u-trip');
    if (uc) { const t = unassigned.find(v => v.uid === +uc.dataset.u); if (t) { if (utOpen && utOpen.uid === t.uid) closeUtPop(); else openUtPop(t, e.clientX, e.clientY); } return; }
    const chg = e.target.closest('.ev-chg');
    if (chg) { if (isOpen(chg)) closeChg(); else openChg(chg, e.clientX, e.clientY); return; }
    const trip = e.target.closest('.ev-trip');
    if (trip && e.detail === 2) { openAfter(trip.closest('.g-row').dataset.bus, trip.dataset.trip, e.clientX, e.clientY); return; }
    if (trip) {
      st.selTrip = trip.dataset.trip; st.selBus = trip.closest('.g-row').dataset.bus; st.playhead = +trip.dataset.start;
      if (st.panelBus) st.panelBus = st.selBus;   // an open bus panel follows the clicked trip's bus
      render(); return;
    }
    const lab = e.target.closest('[data-select]');
    if (lab) {
      let id = lab.dataset.select;
      if (e.detail === 2) {                       // double-click: undo the first click's panel toggle, open a floating window
        id = firstClickBus || id;                 // the first click can shift rows (panel opens, toolbar wraps): trust it
        if (panelBefore !== st.panelBus) { if (panelBefore) openBus(panelBefore); else closeBus(); }
        openFloat(id, e.clientX, e.clientY); return;
      }
      panelBefore = st.panelBus; firstClickBus = id;
      if (st.panelBus === id) closeBus(); else openBus(id);
    }
  });

  // ---------- toolbar ----------
  el('layerSeg').addEventListener('change', e => { st.layer = e.target.value; render(); });
  el('groupSel').addEventListener('change', e => { st.group = e.target.value; render(); });
  el('sortSel').addEventListener('change', e => { st.sort = e.target.value; render(); });
  el('gQuery').addEventListener('input', e => { st.q = e.target.value; render(); });
  el('zoomIn').addEventListener('click', () => { st.ppm = Math.min(6, st.ppm * 1.25); render(); });
  el('zoomOut').addEventListener('click', () => { st.ppm = Math.max(.4, st.ppm / 1.25); render(); });
  el('retimeBtn').addEventListener('click', e => { st.retime = !st.retime; e.currentTarget.setAttribute('aria-pressed', st.retime); });
  el('swapBtn').addEventListener('click', e => { st.cut = !st.cut; e.currentTarget.setAttribute('aria-pressed', st.cut); el('gantt').classList.toggle('cut', st.cut); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && st.cut) el('swapBtn').click(); });

  // ---------- Key numbers (shown in the top drawer) ----------
  // Red count badge, or a green tick circle when nothing needs attention.
  const OK_TICK = '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
  function setBadge(badge, n) {
    badge.hidden = false; badge.classList.toggle('ok', !n);
    badge.innerHTML = n ? n : OK_TICK;
  }
  let kdClear = false;   // prototype demo switch in the Key numbers drawer
  function renderKpis() {
    const trips = buses.reduce((s, b) => s + b.trips, 0), total = trips + unassigned.length;
    const svcMin = buses.reduce((s, b) => s + b.events.filter(e => e.kind === 'trip').reduce((a, e) => a + e.end - e.start, 0), 0);
    const dhMin = buses.reduce((s, b) => s + b.dh, 0);
    const revKm = Math.round(svcMin * 0.33), dhKm = Math.round(dhMin * 0.31);
    const charges = buses.reduce((s, b) => s + b.events.filter(e => e.kind === 'charge').length, 0);
    const used = buses.filter(b => b.trips), util = used.reduce((s, b) => s + b.util, 0) / used.length;
    const switches = buses.reduce((s, b) => s + b.switches, 0), inter = buses.filter(b => b.switches).length;
    const allTrips = buses.flatMap(b => b.events.filter(e => e.kind === 'trip'));
    const lf = allTrips.reduce((s, e) => s + e.lf, 0) / allTrips.length, peakLf = Math.max(...allTrips.map(e => e.lf));
    const minSoc = Math.min(...buses.map(b => b.minSoc));
    const paxLost = unassigned.reduce((s, t) => s + t.pax, 0);
    const beyond = unassigned.filter(t => t.reason.startsWith('beyond')).length;
    const kwh = charges * 68;
    // Always on screen: the questions a planner asks first.
    const main = [
      { l: 'Trips covered', v: fmt(trips), s: `of ${fmt(total)} · ${unassigned.length} unassigned`, t: 'warn', tip: 'Trips that have a bus, out of all trips in the timetable' },
      { l: 'Passengers lost', v: fmt(paxLost), s: 'on unassigned trips', tip: 'Passengers on trips that have no bus' },
      { l: 'Buses used', v: used.length, s: `of ${FLEET_CAP} · ${used.length} e-bus`, tip: 'Buses that run at least one trip, out of the fleet' },
      { l: 'Lowest battery', v: pct(minSoc), s: 'lowest any e-bus reaches', t: minSoc < MIN_SOC ? 'warn' : undefined, tip: `Battery level (SOC): the lowest any e-bus reaches. The limit is ${pct(MIN_SOC)}.` },
      { l: 'No e-bus can run', v: beyond + ' trips', s: 'beyond every e-bus range · see the list', t: 'warn', click: true, tip: 'Trips too long for any e-bus on one charge. Click to see the list.' }
    ];
    // One click away.
    const details = [
      { l: 'Deadhead (empty driving)', v: (dhKm / (revKm + dhKm) * 100).toFixed(1) + '%', s: `${fmt(dhKm)} km of ${fmt(revKm + dhKm)} km`, tip: 'Share of all driving done without passengers' },
      { l: 'Chargers', v: '8/10 · 4/6', s: 'peak fast · slow · busy 62% · 31%', click: true, tip: 'Most chargers in use at once (fast · slow) and how busy they are. Click for details.' }
    ];
    // Rarely needed.
    const more = [
      { l: 'How full', v: pct(lf), s: `busiest trip ${pct(peakLf)}`, tip: 'Average share of seats used' },
      { l: 'Route changes', v: switches, s: `on ${inter} buses`, tip: 'Times a bus switches to another route' },
      { l: 'Energy', v: ((revKm + dhKm) * 1.05 / 1000).toFixed(1) + ' MWh', s: `${charges} charges`, tip: 'Power all buses use for the day' },
      { l: 'Charged', v: fmt(kwh) + ' kWh', s: `${charges} sessions · plug in 38%, out 95%`, tip: 'Power put into the buses at the chargers, and the average battery level at plug in and out' },
      { l: 'Utilisation', v: pct(util), s: 'time in service / bus day', tip: "Share of each bus's day spent carrying passengers" },
      { l: 'Rules', v: 'All met', s: 'best plan not proven', tip: "The plan follows every rule. The computer hasn't proven it's the best possible plan." }
    ];
    const card = c => {
      const tag = c.click ? 'button type="button"' : 'div', end = c.click ? 'button' : 'div';
      const t = kdClear && c.t === 'warn' ? '' : (c.t || '');   // demo: show every number as fine
      const go = c.click ? '<svg class="kpi-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>' : '';
      return `<${tag} class="kpi"${c.click ? ` data-kpi="${esc(c.l)}"` : ''}${c.tip ? ` title="${esc(c.tip)}"` : ''}>${go}<div class="kpi-l">${c.l}</div><div class="kpi-v ${t}">${c.v}</div><div class="kpi-s">${c.s}</div></${end}>`;
    };
    // Red badge on the top-bar button: how many numbers need attention.
    const alerts = kdClear ? 0 : [...main, ...details, ...more].filter(c => c.t === 'warn').length;
    setBadge(el('keyNumBadge'), alerts);
    el('keyNumBtn').setAttribute('aria-label', alerts ? `Plan Overview, ${alerts} need attention` : 'Plan Overview, all fine');
    // One plain grid, the numbers that need attention (red) first.
    const all = [...main, ...details, ...more], shown = kdClear ? all : [...all.filter(c => c.t === 'warn'), ...all.filter(c => c.t !== 'warn')];
    el('kdBody').innerHTML = `<div class="kd-grid">${shown.map(card).join('')}</div>`;
    el('kdWarn').textContent = kdClear ? '' : `This timetable needs at least 52 buses at its peak; with Fleet ${FLEET_CAP}, ${unassigned.length} trips cannot run and the ones carrying the fewest passengers were left out.`;
  }

  // ---------- Key numbers drawer: drops down over the main area on every load ----------
  const kd = el('keyDrawer'), kdBg = el('keyDrawerBg');
  let kdReturn = null, kdTimer;
  function openKd() {
    clearTimeout(kdTimer);
    kdReturn = document.activeElement;
    kd.hidden = kdBg.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => { kd.classList.add('open'); kdBg.classList.add('open'); }));
    // Focus goes onto Okay only for keyboard users; otherwise the drawer itself takes focus (no ring on any button).
    if (kbInput) el('kdOk').focus({ preventScroll: true }); else { kd.tabIndex = -1; kd.focus({ preventScroll: true }); }
  }
  function closeKd() {
    if (kd.hidden || !kd.classList.contains('open')) return;
    kd.classList.remove('open'); kdBg.classList.remove('open');
    kdTimer = setTimeout(() => { kd.hidden = kdBg.hidden = true; }, 220);
    if (kdReturn && kdReturn !== document.body && document.contains(kdReturn)) { if (kbInput) kdReturn.focus(); else kdReturn.blur(); }
  }
  el('kdOk').addEventListener('click', closeKd);
  el('kdDemoClear').addEventListener('change', e => { kdClear = e.target.checked; renderKpis(); });
  kdBg.addEventListener('click', closeKd);
  el('keyNumBtn').addEventListener('click', () => kd.classList.contains('open') ? closeKd() : openKd());
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !kd.hidden) closeKd(); });

  // ---------- Checks: notification-style list under the top-bar button (data from the live software) ----------
  const CHECKS = [
    ['problem', 'Late start', 'B006', '05:15', 'Trip at 05:15 starts before the previous deadhead ends at 11:00'],
    ['problem', 'No rest time', 'B006', '05:15', 'Only -345 min turnaround before R16_B_0 (minimum 5)', 'Not enough time between two trips (minimum 5 min)'],
    ['problem', 'Battery too low', 'B006', '09:14', 'Battery falls to 6% (minimum 15%)'],
    ['warning', 'Guessed deadhead', 'B006', '09:26', 'No road deadhead 4947 to 8119 within the limit; time is estimated', 'No road route found, so the drive time is estimated'],
    ['warning', 'Charge no longer fits', 'B004', '10:30', "The planned charge at 10:30 no longer fits between B004's trips"],
    ['warning', 'Charge no longer fits', 'B005', '12:05', "The planned charge at 12:05 no longer fits between B005's trips"],
    ['problem', 'Battery too low', 'B004', '16:27', 'Battery falls to -5% (minimum 15%)'],
    ['problem', 'Battery too low', 'B005', '17:17', 'Battery falls to -2% (minimum 15%)'],
    ['warning', 'Charge no longer fits', 'B003', '17:25', "The planned charge at 17:25 no longer fits between B003's trips"],
    ['warning', 'Charge no longer fits', 'B004', '18:05', "The planned charge at 18:05 no longer fits between B004's trips"],
    ['problem', 'Battery too low', 'B003', '00:52', 'Battery falls to -21% (minimum 15%)'],
    ['warning', 'Runs into tomorrow', 'B074', '07:24', "B074 is still out at 07:24, after its own pull-out time tomorrow (07:21): one day's plan needs a second bus here"],
    ['warning', 'Runs into tomorrow', 'B075', '07:44', "B075 is still out at 07:44, after its own pull-out time tomorrow (07:26): one day's plan needs a second bus here"],
    ['warning', 'Runs into tomorrow', 'B078', '08:14', "B078 is still out at 08:14, after its own pull-out time tomorrow (07:31): one day's plan needs a second bus here"]
  ].map(([sev, title, bus, time, msg, tip]) => ({ sev, title, bus, time, msg, tip }));
  const CK_IC = {
    problem: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>',
    warning: '<svg viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/></svg>'
  };
  const ck = { f: 'all' }, ckPop = el('checksPop'), ckBtn = el('checksBtn');
  // Glow on/off is remembered; "no checks" is a prototype demo switch.
  try { ck.glow = localStorage.getItem('rw.checksGlow') !== '0'; } catch (_) { ck.glow = true; }
  el('ckGlow').checked = ck.glow;
  function ckBadge() {
    const nProb = CHECKS.filter(c => c.sev === 'problem').length, nWarn = CHECKS.length - nProb;
    const p = ck.clear ? 0 : nProb, w = ck.clear ? 0 : nWarn;
    setBadge(el('checksBadge'), p);
    el('checksBadge').classList.toggle('glow', ck.glow && p > 0);
    ckBtn.setAttribute('aria-label', p || w ? `Checks, ${p} problems and ${w} warnings` : 'Checks, all clear');
    el('ckSum').innerHTML = p || w ? '' : '<b class="ck-ok">All clear</b>';   // counts live on the coloured chips below
    const tabN = { all: p + w, problem: p, warning: w };
    el('ckTabs').querySelectorAll('button').forEach(b => { b.querySelector('span').textContent = tabN[b.dataset.f]; });
  }
  ckBadge();
  el('ckGlow').addEventListener('change', e => {
    ck.glow = e.target.checked; try { localStorage.setItem('rw.checksGlow', ck.glow ? '1' : '0'); } catch (_) {}
    ckBadge();
  });
  el('ckDemoClear').addEventListener('change', e => { ck.clear = e.target.checked; ckBadge(); ckPaint(); });
  function ckPaint() {
    el('ckTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.f === ck.f));
    if (ck.clear) {
      el('ckList').innerHTML = `<div class="ck-empty"><span class="ck-empty-ic">${OK_TICK}</span><b>No checks</b><span>Every bus day passes all the checks.</span></div>`;
      return;
    }
    el('ckList').innerHTML = CHECKS.map((c, i) => ck.f !== 'all' && c.sev !== ck.f ? '' :
      `<button type="button" class="ck-i ${c.sev}${c.fresh ? ' fresh' : ''}" data-i="${i}"${c.tip ? ` title="${esc(c.tip)}"` : ''}>
        <span class="ck-ic">${CK_IC[c.sev]}</span>
        <span class="ck-x"><span class="ck-t"><b>${esc(c.title)}${c.fresh ? '<span class="ck-new">New</span>' : ''}</b><em>${c.bus} · ${c.time}</em></span><span class="ck-m">${esc(c.msg)}</span></span>
      </button>`).join('');
  }
  // Checks open either as the popup under the button or docked in the right column (next to the bus details).
  const ckDock = el('ckDock');
  const ckShown = () => ck.docked ? !ckDock.hidden : !ckPop.hidden;
  function ckOpen() {
    toastHide(); ckPaint();
    if (ck.docked) { ckDock.hidden = false; syncSide(); render(); } else ckPop.hidden = false;
    ckBtn.setAttribute('aria-expanded', 'true');
    if (!ck.docked || kbInput) el('ckClose').focus({ preventScroll: true });
  }
  function ckClose(refocus) {
    if (!ckShown()) return;
    CHECKS.forEach(c => { if (c.seen) c.fresh = false; });
    if (ck.docked) { ckDock.hidden = true; ckSetDock(false, false); }   // closing the docked panel puts it back: next open is the popup
    else ckPop.hidden = true;
    ckBtn.setAttribute('aria-expanded', 'false'); if (refocus) ckBtn.focus();
  }
  // Move the panel's parts between the popup and the dock; the link in the header switches it.
  function ckSetDock(on, open) {
    const from = on ? ckPop : ckDock, to = on ? ckDock : ckPop;
    const wasOpen = ckShown(), fromRect = wasOpen ? from.getBoundingClientRect() : null;
    if (wasOpen) { ck.docked ? (ckDock.hidden = true) : (ckPop.hidden = true); }
    [...from.children].filter(n => n.id !== 'ckToast').forEach(n => to.appendChild(n));
    ck.docked = on;
    el('ckDockBtn').querySelector('span').textContent = on ? 'Show as popup' : 'Open in side panel';
    el('ckDockBtn').title = on ? 'Put the checks back in the popup under the Checks button' : 'Keep the checks open on the right, next to the bus details';
    syncSide(); render();
    if (open) ckOpen(); else ckBtn.setAttribute('aria-expanded', 'false');
    if (open && fromRect) ckFly(to, fromRect);
  }
  // Mac-dock style move: the panel starts where it was, narrows and dips as it travels, then opens out
  // in its new place (popup -> side panel, or back). Transform-only, so layout settles at once underneath.
  function ckFly(node, a) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !node.animate) return;
    const b = node.getBoundingClientRect(); if (!b.width || !b.height) return;
    const dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height;
    const mx = dx * .45, my = dy * .45 + 18;                         // halfway: a little below the straight line
    node.classList.add('ck-flying');
    const anim = node.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})`, opacity: 1, borderRadius: '14px' },
      { transform: `translate(${mx}px,${my}px) scale(${(sx + 1) / 2 * .78},${(sy + 1) / 2 * .62})`, opacity: .82, offset: .45 },
      { transform: 'none', opacity: 1, borderRadius: '16px' }
    ], { duration: 520, easing: 'cubic-bezier(.32,.72,.24,1)' });
    const kids = [...node.children].filter(n => n.id !== 'ckToast');
    kids.forEach(k => k.animate([{ opacity: .35 }, { opacity: .35, offset: .45 }, { opacity: 1 }], { duration: 520, easing: 'ease-out' }));
    anim.onfinish = anim.oncancel = () => node.classList.remove('ck-flying');
  }
  el('ckDockBtn').addEventListener('click', e => { e.stopPropagation(); ckSetDock(!ck.docked, true); if (kbInput) el('ckDockBtn').focus(); });
  ckDock.addEventListener('click', e => e.stopPropagation());
  ckBtn.addEventListener('click', e => { e.stopPropagation(); ckShown() ? ckClose() : ckOpen(); });
  el('ckClose').addEventListener('click', () => ckClose(true));
  el('ckTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { ck.f = b.dataset.f; ckPaint(); } });
  ckPop.addEventListener('click', e => e.stopPropagation());
  document.addEventListener('click', () => { if (!ck.docked) ckClose(); });   // the docked panel stays until closed
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && ckShown() && (!ck.docked || ckDock.contains(document.activeElement))) ckClose(true); });
  // ---------- Demo: live new checks ----------
  // Turn on the switch in the Checks footer; 3 s later one new check arrives. If the panel is closed, a
  // notification card drops in under the Checks button (auto-hides after 8 s, paused while hovered).
  // Turning the switch off removes the demo checks again. Prototype only: nothing is checked for real.
  const LIVE_POOL = [
    ['problem', 'Battery too low', 'B012', '14:40', 'Battery falls to 11% (minimum 15%) after the new timetable for route 764'],
    ['warning', 'Charge no longer fits', 'B009', '13:10', "The planned charge at 13:10 no longer fits between B009's trips"],
    ['problem', 'Late start', 'B015', '07:55', 'Trip at 07:55 starts before the previous deadhead ends at 08:02'],
    ['warning', 'Guessed deadhead', 'B021', '11:35', 'No road deadhead 5120 to 8119 within the limit; time is estimated', 'No road route found, so the drive time is estimated']
  ].map(([sev, title, bus, time, msg, tip]) => ({ sev, title, bus, time, msg, tip, demo: true }));
  let liveTimer = null, liveNext = 0, ntT = null, toastLeft = 0, toastAt = 0, toastCheck = null, agoT = null;
  const ntEl = el('ckToast'), TOAST_MS = 8000;
  function addLiveCheck() {
    liveTimer = null;
    if (ck.clear) { el('ckDemoClear').checked = false; ck.clear = false; }
    const c = { ...LIVE_POOL[liveNext++ % LIVE_POOL.length], fresh: true, seen: false, at: Date.now() };
    CHECKS.unshift(c);
    ckBadge(); ckPaint();
    const b = el('checksBadge'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
    if (ckShown()) { c.seen = true; el('ckList').scrollTop = 0; return; }   // panel already open: it shows at the top
    toastShow(c);
  }
  function toastShow(c) {
    toastCheck = c;
    el('ckToastBody').className = 'ckt-body ' + c.sev;
    el('ckToastBody').innerHTML = `<span class="ck-ic">${CK_IC[c.sev]}</span><span class="ck-x"><span class="ck-t"><b>${esc(c.title)}</b><em>${c.bus} · ${c.time}</em></span><span class="ck-m">${esc(c.msg)}</span></span>`;
    el('ckToastWhen').textContent = 'just now';
    ntEl.hidden = false; ntEl.classList.remove('in'); void ntEl.offsetWidth; ntEl.classList.add('in');
    toastLeft = TOAST_MS; toastRun();
    clearInterval(agoT);
    agoT = setInterval(() => { const s = Math.round((Date.now() - c.at) / 1000); el('ckToastWhen').textContent = s < 5 ? 'just now' : `${s} s ago`; }, 1000);
  }
  function toastRun() {
    toastAt = Date.now(); clearTimeout(ntT); ntT = setTimeout(toastHide, toastLeft);
    const t = el('ckToastTimer'); t.style.transition = 'none'; t.style.transform = `scaleX(${toastLeft / TOAST_MS})`;
    void t.offsetWidth; t.style.transition = `transform ${toastLeft}ms linear`; t.style.transform = 'scaleX(0)';
  }
  function toastPause() {
    if (ntEl.hidden) return;
    clearTimeout(ntT); toastLeft = Math.max(1500, toastLeft - (Date.now() - toastAt));
    const t = el('ckToastTimer'); t.style.transition = 'none'; t.style.transform = `scaleX(${toastLeft / TOAST_MS})`;
  }
  function toastHide() { clearTimeout(ntT); clearInterval(agoT); ntEl.hidden = true; ntEl.classList.remove('in'); }
  ntEl.addEventListener('mouseenter', toastPause);
  ntEl.addEventListener('focusin', toastPause);
  ntEl.addEventListener('mouseleave', () => { if (!ntEl.hidden && !ntEl.contains(document.activeElement)) toastRun(); });
  ntEl.addEventListener('click', e => e.stopPropagation());
  el('ckToastClose').addEventListener('click', () => { toastHide(); ckBtn.focus({ preventScroll: true }); });
  const toastOpenList = () => { if (toastCheck) toastCheck.seen = true; ck.f = 'all'; ckOpen(); el('ckList').scrollTop = 0; };
  el('ckToastAll').addEventListener('click', toastOpenList);
  el('ckToastBody').addEventListener('click', toastOpenList);
  el('ckToastGo').addEventListener('click', () => { const c = toastCheck; toastHide(); if (c) { c.seen = true; c.fresh = false; jumpToBus(c.bus, c.time); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ntEl.hidden && !ckShown()) toastHide(); });
  el('ckLive').addEventListener('change', e => {
    clearTimeout(liveTimer); liveTimer = null;
    if (e.target.checked) {
      liveTimer = setTimeout(addLiveCheck, 3000);
      say('A new demo check arrives in 3 seconds. Close the panel to see the notification.');
    } else {
      toastHide();
      for (let i = CHECKS.length - 1; i >= 0; i--) if (CHECKS[i].demo) CHECKS.splice(i, 1);
      ckBadge(); ckPaint();
    }
  });
  // mark a fresh check as seen once the panel has shown it
  ckBtn.addEventListener('click', () => { if (ckShown()) CHECKS.forEach(c => { if (c.fresh) c.seen = true; }); });

  // Clicking a check jumps to that bus and time on the chart.
  el('ckList').addEventListener('click', e => {
    const it = e.target.closest('.ck-i'); if (!it) return;
    const c = CHECKS[+it.dataset.i];
    if (!buses.some(b => b.id === c.bus)) { say(`${c.bus} isn't in this view.`); return; }
    if (!ck.docked) ckClose();   // docked: the list stays open next to the chart
    jumpToBus(c.bus, c.time);
  });
  // Jump to a bus at a time (HH:MM): select its row, move the playhead there and scroll both into view.
  // Used by Checks and by Alerts (alerts.js).
  function jumpToBus(busId, time) {
    if (!buses.some(b => b.id === busId)) { say(`${busId} isn't in this view.`); return false; }
    let m = +time.slice(0, 2) * 60 + +time.slice(3); if (m < 180) m += 1440;   // after midnight: same service day
    closeKd();
    st.selBus = busId; st.selTrip = null; st.playhead = Math.max(T0, Math.min(T1, m));
    if (st.panelBus) st.panelBus = busId;
    render();
    scroller.scrollLeft = Math.max(0, x(st.playhead) - (scroller.clientWidth - LAB) / 2);
    const row = inner.querySelector(`.g-row[data-bus="${busId}"]`);
    if (row) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return true;
  }

  // Lets the clock strip drive the playhead without a full re-render.
  window.rwGantt = {
    say: msg => say(msg),
    jumpTo: (busId, time) => jumpToBus(busId, time),
    place: (node, cx, cy, gap) => place(node, cx, cy, gap),
    selectedBus: () => st.selBus || st.panelBus || null,
    busDays: () => buses.map(b => ({ id: b.id, kind: b.kind, type: b.type,
      start: b.events.length ? b.events[0].start : 0, end: b.events.length ? b.events[b.events.length - 1].end : 0 })),
    setPlayhead(m, playing) {
      st.playhead = Math.max(T0, Math.min(T1, m));
      const p = el('playhead'); if (!p) return;
      p.style.left = (LAB + x(st.playhead)) + 'px'; p.firstChild.textContent = hm(st.playhead);
      // While playing, keep the playhead in view: once it passes 60% of the visible timeline, hold it at 40%.
      if (playing) {
        const view = scroller.clientWidth - LAB, px = x(st.playhead);
        if (px > scroller.scrollLeft + view * 0.6 || px < scroller.scrollLeft) scroller.scrollLeft = Math.max(0, px - view * 0.4);
      }
      // On highlighted (selected / open) buses, light up the trip the playhead is passing over.
      inner.querySelectorAll('.ev-trip.live').forEach(t => {
        if (!t.closest('.g-row.sel') || !(+t.dataset.start <= st.playhead && st.playhead < +t.dataset.end)) t.classList.remove('live');
      });
      inner.querySelectorAll('.g-row.sel .ev-trip').forEach(t => {
        if (+t.dataset.start <= st.playhead && st.playhead < +t.dataset.end) t.classList.add('live');
      });
      busTick();
    },
    range: [T0, T1]
  };

  // ---------- Resizable line between the Gantt and the bus details panel ----------
  (() => {
    const sp = el('bpSplit'), col = el('sideCol'), DEF = 380, MIN = 360, KEY = 'rw.busPanelWidth';   // 360: measured, narrowest without wrapping
    const max = () => Math.max(MIN, Math.round(sp.parentElement.clientWidth * 0.6));
    const set = w => {
      w = Math.round(Math.min(max(), Math.max(MIN, w)));
      col.style.flexBasis = w + 'px';
      sp.setAttribute('aria-valuenow', w); sp.setAttribute('aria-valuemin', MIN); sp.setAttribute('aria-valuemax', max());
      return w;
    };
    const save = w => { try { localStorage.setItem(KEY, w); } catch (_) {} };
    let saved = DEF; try { saved = +localStorage.getItem(KEY) || DEF; } catch (_) {}
    set(saved);
    sp.addEventListener('pointerdown', e => {
      e.preventDefault(); sp.setPointerCapture(e.pointerId);
      const x0 = e.clientX, w0 = col.getBoundingClientRect().width;
      sp.classList.add('drag'); document.body.classList.add('resizing');
      const move = ev => set(w0 + (x0 - ev.clientX));                 // drag left: wider panel
      const up = () => {
        sp.removeEventListener('pointermove', move); sp.removeEventListener('pointerup', up); sp.removeEventListener('pointercancel', up);
        sp.classList.remove('drag'); document.body.classList.remove('resizing');
        save(Math.round(col.getBoundingClientRect().width));
      };
      sp.addEventListener('pointermove', move); sp.addEventListener('pointerup', up); sp.addEventListener('pointercancel', up);
    });
    sp.addEventListener('dblclick', () => save(set(DEF)));
    sp.addEventListener('keydown', e => {
      const step = e.shiftKey ? 48 : 16, w = col.getBoundingClientRect().width;
      if (e.key === 'ArrowLeft') { e.preventDefault(); save(set(w + step)); }
      if (e.key === 'ArrowRight') { e.preventDefault(); save(set(w - step)); }
    });
    window.addEventListener('resize', () => { if (col.offsetWidth) set(col.offsetWidth); });
  })();

  // ---------- Zoom buttons: in the toolbar when they fit, else in the footer next to "Buses out" ----------
  (() => {
    const zoom = el('gZoom'), bar = zoom.parentElement, home = zoom.nextElementSibling, foot = el('outBtn').parentElement;
    let lastW = -1;
    const fit = () => {
      const w = bar.clientWidth; if (w === lastW) return; lastW = w;
      bar.insertBefore(zoom, home);                                  // try the toolbar first
      const first = bar.firstElementChild;
      if (zoom.offsetTop > first.offsetTop + 4) foot.insertBefore(zoom, el('outBtn'));   // it wrapped: move it down
      zoom.classList.toggle('in-foot', zoom.parentElement === foot);
    };
    new ResizeObserver(fit).observe(bar);
    fit();
  })();

  render();
  renderKpis();
  // start scrolled so the morning peak is in view
  scroller.scrollLeft = x(180);
})();
