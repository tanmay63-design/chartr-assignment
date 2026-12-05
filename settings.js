// Levers and Breaks settings modals. The fields, wording and defaults follow the main software's
// Levers and Breaks panels. UI prototype: nothing is sent anywhere.
(function () {
  const el = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const say = m => (window.rwGantt && window.rwGantt.say ? window.rwGantt.say(m) : alert(m));
  const pad = n => String(n).padStart(2, '0');
  const hm = m => pad(Math.floor(((m % 1440) + 1440) % 1440 / 60)) + ':' + pad(Math.round(m) % 60);
  let kb = false;
  document.addEventListener('keydown', () => { kb = true; }, true);
  document.addEventListener('pointerdown', () => { kb = false; }, true);

  // +/- buttons: a mouse click must not leave the box in its focused state
  document.addEventListener('mousedown', e => { if (e.target.closest('.lv-step')) e.preventDefault(); });

  // ---------- shared modal open / close ----------
  let lastTrigger = null;
  function openModal(id, trigger) {
    lastTrigger = trigger || null;
    el(id).hidden = false;
    const body = el(id).querySelector('.set-body'); if (body) body.scrollTop = 0;
    if (kb) { const f = el(id).querySelector('.set-body input, .set-body select, .set-body button'); f && f.focus(); }
  }
  function closeModal(id) {
    el(id).hidden = true;
    if (kb && lastTrigger) { const b = document.querySelector('.more-menu')?.closest('.dd')?.querySelector('.dd-trigger'); (b || lastTrigger).focus(); }
  }
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    ['levModal', 'brkModal'].forEach(id => { if (!el(id).hidden) { e.stopPropagation(); closeModal(id); } });
  });

  const ICON = {
    bus: '<path d="M8 6v6M15 6v6M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><circle cx="16" cy="18" r="2"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
    plug: '<path d="M12 22v-5M9 8V2M15 8V2M18 8v5a6 6 0 0 1-12 0V8z"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>'
  };
  const svg = (k, cls = '') => `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ''}>${ICON[k]}</svg>`;

  // =====================================================================
  // LEVERS
  // =====================================================================
  // Keys are the main software's lever keys; values are this plan's settings.
  const LEVERS = [
    { sec: 'Fleet', icon: 'bus', note: 'The fleet is N buses, of which the e-bus number are electric. The optimiser uses as few as it can, then minimises empty running; if N is too small it leaves out the trips that carry the fewest passengers.',
      items: [
        { k: 'fleet_cap', l: 'Fleet size (N)', u: 'buses', v: 44, min: 1, max: 400, step: 1, int: true },
        { k: 'ebus_cap', l: 'E-buses in the fleet (of N)', u: 'buses', v: 44, min: 0, max: 400, step: 1, int: true },
        { k: 'one_route_per_bus', l: 'Keep each bus on one route', h: 'A bus runs trips of a single route all day', bool: true, v: 0 }
      ] },
    { sec: 'E-buses', icon: 'bolt', types: [
        { type: 'E-bus', meta: '9 m · 40 in this plan', f: [
          { k: 'range_km:E-bus', l: 'Range', u: 'km', v: 220, min: 50, max: 600, step: 5 },
          { k: 'battery_kwh:E-bus', l: 'Battery', u: 'kWh', v: 320, min: 50, max: 800, step: 10 },
          { k: 'cap:E-bus', l: 'Buses of this type', u: 'buses', v: null, min: 0, max: 400, step: 1, int: true }] },
        { type: 'E-bus XL', meta: '12 m · XL-range', f: [
          { k: 'range_km:E-bus XL', l: 'Range', u: 'km', v: 280, min: 50, max: 600, step: 5 },
          { k: 'battery_kwh:E-bus XL', l: 'Battery', u: 'kWh', v: 400, min: 50, max: 800, step: 10 },
          { k: 'cap:E-bus XL', l: 'Buses of this type', u: 'buses', v: 10, min: 0, max: 400, step: 1, int: true }] }
      ],
      chargers: [
        { site: 'Nehru Place depot', kind: 'fast', f: [
          { k: 'chargers:Nehru Place depot:fast', l: 'Chargers', u: 'chargers', v: 8, min: 0, max: 100, step: 1, int: true },
          { k: 'charger_kw:Nehru Place depot:fast', l: 'Power per charger', u: 'kW', v: 120, min: 10, max: 600, step: 10 }] }
      ],
      items: [
        { k: 'min_soc', l: 'Lowest charge a bus may reach', u: '%', v: 15, min: 0, max: 60, step: 1, int: true },
        { k: 'soc_step', l: 'Depot charge grid', u: '%', v: 5, min: 1, max: 25, step: 1, int: true },
        { k: 'charge_overhead_min', l: 'Bay and plug time per session', u: 'min', v: 5, min: 0, max: 30, step: 1, int: true },
        { k: 'charge_after_round_trip', l: 'Charge after each up and down trip pair', bool: true, v: 0 },
        { k: 'terminal_cluster_m', l: 'Stops within this distance are one terminal', u: 'm', v: 300, min: 0, max: 2000, step: 10, int: true }
      ],
      more: { l: 'More charging settings', items: [
        { k: 'charge_grid_min', l: 'Extra depot event times for charging', u: 'min', v: 30, min: 5, max: 120, step: 5, int: true },
        { k: 'max_session_min', l: 'Longest single charge', u: 'min', v: 120, min: 10, max: 480, step: 5, int: true }] } },
    { sec: 'Running the day', icon: 'clock', items: [
        { k: 'layover_min', l: 'Shortest layover at a terminal', u: 'min', v: 5, min: 0, max: 60, step: 1, int: true },
        { k: 'max_terminal_wait_min', l: 'Longest wait at a terminal', u: 'min', v: 90, min: 5, max: 600, step: 5, int: true },
        { k: 'lambda_switch_km', l: 'Cost of changing route', h: 'Counted as this many empty km', u: 'km', v: 2, min: 0, max: 50, step: .5 },
        { k: 'max_deadhead_km', l: 'Longest empty drive', u: 'km', v: 25, min: 1, max: 100, step: .5 },
        { k: 'deadhead_speed_kmph', l: 'Speed when driving empty', u: 'km/h', v: 20, min: 5, max: 60, step: .5 },
        { k: 'opp_charge_min', l: 'Shortest top-up charge at a terminal', u: 'min', v: 10, min: 0, max: 60, step: 1, int: true },
        { k: 'detour_factor', l: 'Road distance over straight line', u: '×', v: 1.3, min: 1, max: 3, step: .05 },
        { k: 'slot_min', l: 'Time step', u: 'min', v: 5, min: 1, max: 30, step: 1, int: true },
        { k: 'wrap_before_min', l: 'Times before this belong to the day before', u: 'min', v: 180, min: 0, max: 360, step: 15, int: true, fmt: v => hm(v) }
      ] },
    { sec: 'Solver settings', icon: 'cpu', fold: true, items: [
        { k: 'time_limit_s', l: 'Time limit', u: 's', v: 600, min: 5, max: 86400, step: 5, int: true, fmt: v => `${Math.round(v / 60 * 10) / 10} min` },
        { k: 'mip_gap', l: 'Stop when within this gap of the best', u: '%', v: 0.5, min: 0, max: 10, step: .1 },
        { k: 'threads', l: 'Solver threads', u: '', v: 8, min: 1, max: 64, step: 1, int: true },
        { k: 'seed', l: 'Random seed', u: '', v: 1, min: 0, max: 99999, step: 1, int: true }
      ] }
  ];
  const allFields = [];
  LEVERS.forEach(s => {
    (s.items || []).forEach(f => allFields.push(f));
    (s.types || []).forEach(t => t.f.forEach(f => allFields.push(f)));
    (s.chargers || []).forEach(c => c.f.forEach(f => allFields.push(f)));
    if (s.more) s.more.items.forEach(f => allFields.push(f));
  });
  const FIELD = Object.fromEntries(allFields.map(f => [f.k, f]));
  const saved = Object.fromEntries(allFields.map(f => [f.k, f.v]));   // applied values
  let draft = { ...saved };
  const id = k => 'lv_' + k.replace(/[^a-z0-9]/gi, '_');

  function numField(f, compact) {
    const val = draft[f.k];
    const changed = val !== saved[f.k];
    return `<div class="lv-row${compact ? ' lv-mini' : ''}${changed ? ' changed' : ''}" data-k="${esc(f.k)}">
      <label class="lv-l" for="${id(f.k)}"><span>${esc(f.l)}</span>${f.h ? `<small>${esc(f.h)}</small>` : ''}</label>
      <div class="lv-in">
        <div class="lv-num">
          <button type="button" class="lv-step" data-d="-1" aria-label="Less" tabindex="-1">−</button>
          <input id="${id(f.k)}" type="number" inputmode="decimal" min="${f.min}" max="${f.max}" step="${f.step}" value="${val == null ? '' : val}" ${val == null ? 'placeholder="as set up"' : ''}>
          <button type="button" class="lv-step" data-d="1" aria-label="More" tabindex="-1">+</button>
        </div>
        ${f.u ? `<span class="lv-u">${esc(f.u)}</span>` : '<span class="lv-u"></span>'}
      </div>
      <div class="lv-msg" aria-live="polite">${f.fmt && val != null ? esc(f.fmt(val)) : ''}</div>
    </div>`;
  }
  function boolField(f) {
    const on = draft[f.k] === 1, changed = draft[f.k] !== saved[f.k];
    return `<div class="lv-row lv-bool${changed ? ' changed' : ''}" data-k="${esc(f.k)}">
      <label class="lv-l" for="${id(f.k)}"><span>${esc(f.l)}</span>${f.h ? `<small>${esc(f.h)}</small>` : ''}</label>
      <label class="demo-sw lv-sw"><input type="checkbox" role="switch" id="${id(f.k)}" ${on ? 'checked' : ''}><span class="sw"></span><b>${on ? 'On' : 'Off'}</b></label>
    </div>`;
  }
  const field = f => f.bool ? boolField(f) : numField(f);

  function renderLevers() {
    const body = el('levBody'), st = body.scrollTop;
    const open = new Set([...body.querySelectorAll('details[open]')].map(d => d.dataset.id));
    body.innerHTML = LEVERS.map((s, si) => {
      let inner = '';
      if (s.note) inner += `<p class="lv-note">${svg('info')}${esc(s.note)}</p>`;
      if (s.types) inner += `<div class="lv-cards">${s.types.map(t => `
        <div class="lv-card"><div class="lv-card-h">${svg('bus')}<b>${esc(t.type)}</b><span>${esc(t.meta)}</span></div>
          <div class="lv-grid">${t.f.map(f => numField(f, true)).join('')}</div></div>`).join('')}
        ${s.chargers.map(c => `
        <div class="lv-card"><div class="lv-card-h">${svg('plug')}<b>${esc(c.site)}</b><span>${esc(c.kind)} chargers</span></div>
          <div class="lv-grid lv-grid-2">${c.f.map(f => numField(f, true)).join('')}</div></div>`).join('')}</div>`;
      if (s.items) inner += `<div class="lv-list">${s.items.map(field).join('')}</div>`;
      if (s.more) inner += `<details class="lv-more" data-id="m${si}"${open.has('m' + si) ? ' open' : ''}><summary>${svg('chev', 'lv-chev')}${esc(s.more.l)}</summary><div class="lv-list">${s.more.items.map(field).join('')}</div></details>`;
      const n = changedIn(s);
      const head = `${svg(s.icon, 'lv-sic')}<span>${esc(s.sec)}</span>${n ? `<em class="lv-badge">${n} changed</em>` : ''}`;
      return s.fold
        ? `<details class="lv-sec lv-fold" data-id="s${si}"${open.has('s' + si) ? ' open' : ''}><summary class="lv-sh">${head}${svg('chev', 'lv-chev')}</summary>${inner}</details>`
        : `<section class="lv-sec"><h3 class="lv-sh">${head}</h3>${inner}</section>`;
    }).join('');
    body.scrollTop = st;
    updateFoot();
  }
  function changedIn(s) {
    const ks = [...(s.items || []), ...(s.types || []).flatMap(t => t.f), ...(s.chargers || []).flatMap(c => c.f), ...(s.more ? s.more.items : [])].map(f => f.k);
    return ks.filter(k => draft[k] !== saved[k]).length;
  }
  function errors() {
    const out = [];
    allFields.forEach(f => {
      const v = draft[f.k];
      if (f.bool || v == null) return;
      if (!Number.isFinite(v)) out.push([f.k, `${f.l} must be a number`]);
      else if (v < f.min || v > f.max) out.push([f.k, `Between ${f.min} and ${f.max}${f.u && f.u !== '%' ? ' ' + f.u : f.u}`]);
    });
    if (Number.isFinite(draft.ebus_cap) && Number.isFinite(draft.fleet_cap) && draft.ebus_cap > draft.fleet_cap) out.push(['ebus_cap', `Can't be more than the fleet size (${draft.fleet_cap})`]);
    return out;
  }
  function updateFoot() {
    const n = allFields.filter(f => draft[f.k] !== saved[f.k]).length;
    const errs = errors();
    el('levCount').textContent = errs.length ? `${errs.length} to fix` : n ? `${n} lever${n === 1 ? '' : 's'} changed` : 'No changes';
    el('levCount').classList.toggle('bad', !!errs.length);
    el('levReset').disabled = !n;
    el('levSolve').disabled = !!errs.length;
    el('levBody').querySelectorAll('.lv-row').forEach(r => {
      const e = errs.find(x => x[0] === r.dataset.k), f = FIELD[r.dataset.k];
      r.classList.toggle('err', !!e);
      r.classList.toggle('changed', draft[r.dataset.k] !== saved[r.dataset.k]);
      const m = r.querySelector('.lv-msg');
      if (m) m.textContent = e ? e[1] : f.fmt && draft[f.k] != null && Number.isFinite(draft[f.k]) ? f.fmt(draft[f.k]) : '';
      const inp = r.querySelector('input[type=number]'); if (inp) inp.setAttribute('aria-invalid', e ? 'true' : 'false');
    });
    LEVERS.forEach((s, si) => {
      const sec = el('levBody').children[si]; if (!sec) return;
      const n2 = changedIn(s), b = sec.querySelector('.lv-sh .lv-badge');
      if (n2 && !b) sec.querySelector('.lv-sh > span').insertAdjacentHTML('afterend', `<em class="lv-badge">${n2} changed</em>`);
      else if (b) n2 ? (b.textContent = `${n2} changed`) : b.remove();
    });
  }
  function readInput(inp) {
    const r = inp.closest('.lv-row'), f = FIELD[r.dataset.k];
    if (f.bool) { draft[f.k] = inp.checked ? 1 : 0; r.querySelector('b').textContent = inp.checked ? 'On' : 'Off'; }
    else if (inp.value.trim() === '') draft[f.k] = saved[f.k] == null ? null : NaN;
    else { let v = Number(inp.value); draft[f.k] = f.int && Number.isFinite(v) ? Math.round(v) : v; }
    updateFoot();
  }
  el('levBody').addEventListener('input', e => { if (e.target.matches('input')) readInput(e.target); });
  el('levBody').addEventListener('change', e => { if (e.target.matches('input')) readInput(e.target); });
  el('levBody').addEventListener('click', e => {
    const b = e.target.closest('.lv-step'); if (!b) return;
    const inp = b.parentElement.querySelector('input'), f = FIELD[b.closest('.lv-row').dataset.k];
    const cur = Number.isFinite(draft[f.k]) ? draft[f.k] : (f.v ?? f.min);
    let v = Math.round((cur + (+b.dataset.d) * f.step) * 1000) / 1000;
    v = Math.max(f.min, Math.min(f.max, v));
    inp.value = v; readInput(inp);
  });

  function openLevers(trigger) { draft = { ...saved }; el('levForce').checked = false; renderLevers(); openModal('levModal', trigger); }
  const levClose = () => closeModal('levModal');
  el('leversOpenBtn').addEventListener('click', e => openLevers(e.currentTarget));
  el('levClose').addEventListener('click', levClose);
  el('levCancel').addEventListener('click', levClose);
  el('levModal').addEventListener('click', e => { if (e.target.id === 'levModal') levClose(); });
  el('levReset').addEventListener('click', () => { draft = { ...saved }; renderLevers(); say('Levers put back as they were'); });
  el('levSolve').addEventListener('click', () => {
    const ch = allFields.filter(f => draft[f.k] !== saved[f.k]);
    if (!ch.length && !el('levForce').checked) { say('Nothing changed: this setup was already solved. Tick "Solve again" to run it anyway.'); return; }
    Object.assign(saved, draft);
    el('leversTag').hidden = !allFields.some(f => saved[f.k] !== f.v);
    levClose();
    say(ch.length ? `Solving with ${ch.length} changed lever${ch.length === 1 ? '' : 's'} · takes up to ${Math.round(saved.time_limit_s / 60)} min (prototype: nothing runs)` : 'Solving again with the same settings (prototype: nothing runs)');
  });

  // =====================================================================
  // BREAKS
  // =====================================================================
  const PRESETS = {
    lunch:  { title: 'Lunch',     label: 'Lunch',         kind: 'break',   minutes: 30, from: '12:00', to: '15:00', span: 6, icon: '<path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8"/><path d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7"/><path d="m2.1 21.8 6.4-6.3"/><path d="m19 5-7 7"/>' },
    tea:    { title: 'Tea break', label: 'Tea break',     kind: 'break',   minutes: 15, from: '16:00', to: '18:00', span: 8, icon: '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v2M10 2v2M14 2v2"/>' },
    charge: { title: 'Charging',  label: 'Midday charge', kind: 'charge',  minutes: 30, from: '11:00', to: '15:00', span: 0, icon: ICON.bolt },
    custom: { title: 'Custom',    label: '',              kind: 'layover', minutes: 20, from: '10:00', to: '12:00', span: 0, icon: '<path d="M12 5v14M5 12h14"/>' }
  };
  let bk;
  const resetBreaks = p => { const s = PRESETS[p]; bk = { preset: p, name: s.label, kind: s.kind, minutes: s.minutes, from: s.from, to: s.to, span: s.span, buses: p === 'charge' ? 'ebus' : 'all', result: null }; };
  resetBreaks('lunch');
  const parseHM = (v, min) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v).trim()); if (!m || +m[2] > 59 || +m[1] > 47) return null; let t = +m[1] * 60 + +m[2]; while (min != null && t < min) t += 1440; return t; };

  function busTargets() {
    const days = window.rwGantt ? window.rwGantt.busDays() : [];
    const sel = window.rwGantt ? window.rwGantt.selectedBus() : null;
    if (bk.buses === 'all') return days;
    if (bk.buses === 'selected') return days.filter(d => d.id === sel);
    return days.filter(d => (d.kind === 'ebus') === (bk.buses === 'ebus'));
  }
  function breakProblem() {
    const a = parseHM(bk.from), b = a == null ? null : parseHM(bk.to, a);
    if (a == null || b == null || b <= a) return ['win', 'Enter the window as HH:MM, ending after it starts'];
    if (!(bk.minutes > 0 && bk.minutes <= 240)) return ['minutes', 'Minutes must be between 1 and 240'];
    if (bk.minutes > b - a + 0) { /* a break may run past the window end; only its start must fall inside */ }
    if (!(bk.span >= 0 && bk.span <= 24)) return ['span', 'Hours must be between 0 and 24'];
    const t = busTargets();
    if (!t.length) return ['buses', bk.buses === 'selected' ? 'Select a bus first' : 'No bus of that kind in this schedule'];
    return null;
  }
  function computeBreaks() {
    const a = parseHM(bk.from), b = parseHM(bk.to, a);
    const t = busTargets();
    const out = t.filter(d => (d.end - d.start) / 60 >= bk.span && d.start < b && d.end > a);
    const short = t.filter(d => (d.end - d.start) / 60 < bk.span).length;
    const outside = t.length - out.length - short;
    const clash = Math.round(out.length * Math.min(.35, bk.minutes / 200));
    return { buses: out.length, short, outside, clash, km: +(out.length * bk.minutes * 0.012).toFixed(1) };
  }

  function renderBreaks() {
    const sel = window.rwGantt ? window.rwGantt.selectedBus() : null;
    const n = window.rwGantt ? window.rwGantt.busDays().length : 40;
    const p = breakProblem();
    const bad = k => p && p[0] === k ? ' err' : '';
    const r = bk.result;
    el('brkBody').innerHTML = `
      <p class="lv-note">${svg('info')}Gives each bus one break inside a time window, after the trip that leaves it the longest gap. A break travels with its trip: when you re-optimise, the bus that runs the trip takes the break and the rest of its day is planned around it.</p>
      <div class="bk-presets" role="radiogroup" aria-label="Kind of break">
        ${Object.entries(PRESETS).map(([k, s]) => `<button type="button" role="radio" aria-checked="${bk.preset === k}" class="bk-pre${bk.preset === k ? ' on' : ''}" data-p="${k}"><svg viewBox="0 0 24 24">${s.icon}</svg>${s.title}</button>`).join('')}
      </div>
      <div class="lv-list bk-list">
        <div class="lv-row"><label class="lv-l" for="bkName"><span>Name</span><small>Shown on the break in the chart</small></label>
          <div class="lv-in"><input class="lv-text" id="bkName" maxlength="40" value="${esc(bk.name)}" placeholder="${esc(bk.kind)}"></div></div>
        <div class="lv-row"><label class="lv-l" for="bkKind"><span>Kind</span></label>
          <div class="lv-in"><span class="lv-sel"><select id="bkKind">
            <option value="break"${bk.kind === 'break' ? ' selected' : ''}>Break (crew off the bus)</option>
            <option value="layover"${bk.kind === 'layover' ? ' selected' : ''}>Layover (bus waits)</option>
            <option value="charge"${bk.kind === 'charge' ? ' selected' : ''}>Charge (e-buses)</option></select></span></div></div>
        <div class="lv-row${bad('minutes')}"><label class="lv-l" for="bkMin"><span>Length</span></label>
          <div class="lv-in"><div class="lv-num"><button type="button" class="lv-step" data-f="minutes" data-d="-5" aria-label="Less" tabindex="-1">−</button><input id="bkMin" type="number" min="1" max="240" step="5" value="${bk.minutes}"><button type="button" class="lv-step" data-f="minutes" data-d="5" aria-label="More" tabindex="-1">+</button></div><span class="lv-u">min</span></div>
          <div class="lv-msg">${bad('minutes') ? esc(p[1]) : ''}</div></div>
        <div class="lv-row${bad('win')}"><span class="lv-l"><span>Start it between</span></span>
          <div class="lv-in bk-win"><input class="lv-text lv-time" id="bkFrom" value="${esc(bk.from)}" aria-label="Window start" placeholder="HH:MM"><span>and</span><input class="lv-text lv-time" id="bkTo" value="${esc(bk.to)}" aria-label="Window end" placeholder="HH:MM"></div>
          <div class="lv-msg">${bad('win') ? esc(p[1]) : ''}</div></div>
        <div class="lv-row${bad('span')}"><label class="lv-l" for="bkSpan"><span>Only buses out at least</span><small>Shorter bus days get no break</small></label>
          <div class="lv-in"><div class="lv-num"><button type="button" class="lv-step" data-f="span" data-d="-0.5" aria-label="Less" tabindex="-1">−</button><input id="bkSpan" type="number" min="0" max="24" step="0.5" value="${bk.span}"><button type="button" class="lv-step" data-f="span" data-d="0.5" aria-label="More" tabindex="-1">+</button></div><span class="lv-u">h</span></div>
          <div class="lv-msg">${bad('span') ? esc(p[1]) : ''}</div></div>
        <div class="lv-row${bad('buses')}"><label class="lv-l" for="bkBuses"><span>Buses</span></label>
          <div class="lv-in"><span class="lv-sel"><select id="bkBuses">
            <option value="all"${bk.buses === 'all' ? ' selected' : ''}>Every bus (${n})</option>
            <option value="diesel"${bk.buses === 'diesel' ? ' selected' : ''}>CNG / diesel buses</option>
            <option value="ebus"${bk.buses === 'ebus' ? ' selected' : ''}>E-buses</option>
            <option value="selected"${bk.buses === 'selected' ? ' selected' : ''}${sel ? '' : ' disabled'}>${sel ? 'Only ' + esc(sel) : 'Only the selected bus'}</option></select></span></div>
          <div class="lv-msg">${bad('buses') ? esc(p[1]) : ''}</div></div>
      </div>
      ${r ? `<div class="bk-result${r.clash ? ' warn' : ' ok'}">
        <div class="bk-r-h">${r.clash ? svg('info') : '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>'}<b>${r.buses} bus${r.buses === 1 ? '' : 'es'} get a ${bk.minutes}-min ${esc(bk.name || bk.kind)}</b></div>
        <div class="bk-r-l">${r.clash ? `${r.clash} rule${r.clash === 1 ? '' : 's'} break until you re-optimise` : 'Every rule still holds'} · about ${r.km} km more empty running</div>
        ${r.short || r.outside ? `<div class="bk-r-l bk-r-m">${[r.short ? `${r.short} out for less than ${bk.span} h` : '', r.outside ? `${r.outside} not out in the window` : ''].filter(Boolean).join(' · ')}: no break</div>` : ''}
      </div>` : ''}`;
    updateBreakFoot();
  }
  function updateBreakFoot() {
    const p = breakProblem();
    const a = parseHM(bk.from), b = a == null ? null : parseHM(bk.to, a);
    el('brkWin').textContent = a != null && b != null && b > a ? `Window ${hm(a)} to ${hm(b)}${b >= 1440 ? ' (next day)' : ''}` : '';
    ['brkPreview', 'brkAdd', 'brkAddRe'].forEach(i => { el(i).disabled = !!p; });
  }
  // Inputs: keep focus while typing; re-render only what changes
  el('brkBody').addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'bkName') bk.name = t.value;
    else if (t.id === 'bkMin') bk.minutes = Number(t.value);
    else if (t.id === 'bkSpan') bk.span = Number(t.value);
    else if (t.id === 'bkFrom') bk.from = t.value;
    else if (t.id === 'bkTo') bk.to = t.value;
    else return;
    bk.result = null; const box = el('brkBody').querySelector('.bk-result'); box && box.remove();
    refreshMsgs();
  });
  el('brkBody').addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'bkKind') bk.kind = t.value;
    else if (t.id === 'bkBuses') bk.buses = t.value;
    else return;
    bk.result = null; renderKeepFocus(t.id);
  });
  function refreshMsgs() {
    const p = breakProblem();
    const map = { minutes: 'bkMin', win: 'bkFrom', span: 'bkSpan', buses: 'bkBuses' };
    Object.entries(map).forEach(([k, i]) => {
      const row = el(i).closest('.lv-row'); const on = p && p[0] === k;
      row.classList.toggle('err', !!on); row.querySelector('.lv-msg').textContent = on ? p[1] : '';
    });
    updateBreakFoot();
  }
  function renderKeepFocus(fid) { const st = el('brkBody').scrollTop; renderBreaks(); el('brkBody').scrollTop = st; if (fid && el(fid)) el(fid).focus({ preventScroll: true }); }
  el('brkBody').addEventListener('click', e => {
    const pre = e.target.closest('.bk-pre');
    if (pre) { resetBreaks(pre.dataset.p); renderKeepFocus(); if (kb) el('brkBody').querySelector(`.bk-pre[data-p="${pre.dataset.p}"]`).focus(); return; }
    const s = e.target.closest('.lv-step');
    if (s) { const f = s.dataset.f; bk[f] = Math.max(f === 'minutes' ? 1 : 0, Math.min(f === 'minutes' ? 240 : 24, (Number(bk[f]) || 0) + Number(s.dataset.d))); bk.result = null; renderKeepFocus(); }
  });
  el('brkBody').addEventListener('keydown', e => {   // arrow keys move between the preset cards
    const pre = e.target.closest('.bk-pre'); if (!pre || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const ks = Object.keys(PRESETS), i = ks.indexOf(pre.dataset.p), n = ks[(i + (e.key === 'ArrowRight' ? 1 : ks.length - 1)) % ks.length];
    e.preventDefault(); resetBreaks(n); renderKeepFocus(); el('brkBody').querySelector(`.bk-pre[data-p="${n}"]`).focus();
  });

  const brkClose = () => closeModal('brkModal');
  el('breaksOpenBtn').addEventListener('click', e => { bk.result = null; renderBreaks(); openModal('brkModal', e.currentTarget); });
  el('brkClose').addEventListener('click', brkClose);
  el('brkModal').addEventListener('click', e => { if (e.target.id === 'brkModal') brkClose(); });
  el('brkPreview').addEventListener('click', () => {
    if (breakProblem()) return;
    bk.result = computeBreaks(); renderKeepFocus();
    const b = el('brkBody'); b.scrollTo({ top: b.scrollHeight, behavior: 'smooth' });
  });
  const add = re => {
    if (breakProblem()) return;
    const r = computeBreaks(); brkClose();
    if (window.rwEdits) window.rwEdits.add('break', `Added ${bk.minutes} min ${bk.name || 'break'} on ${r.buses} bus${r.buses === 1 ? '' : 'es'}`);
    say(`${bk.name || 'Breaks'} added to ${r.buses} bus${r.buses === 1 ? '' : 'es'}${re ? ' · re-optimising the rest of the day' : r.clash ? ` · ${r.clash} rule${r.clash === 1 ? '' : 's'} break until you re-optimise` : ''} (prototype: the chart does not change)`);
  };
  el('brkAdd').addEventListener('click', () => add(false));
  el('brkAddRe').addEventListener('click', () => add(true));
})();
