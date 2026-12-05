// Alerts: the real buses compared with the plan (GPS, battery readings, chargers).
// Checks (gantt.js) are rules the plan breaks; alerts are the live day drifting from the plan.
// UI prototype: the feed is simulated, nothing is sent anywhere.
(function () {
  const el = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // One array drives both the pill count and the popup. Bus ids exist in gantt.js (B001–B040).
  // bus = the bus to jump to; where = what the row shows on the right (defaults to the bus id).
  const ALERTS = [
    { sev: 'urgent', type: 'battery', title: 'Will run out of battery', bus: 'B003', time: '04:24',
      msg: 'B003 will drop to 1% before its day ends (limit 15%).', real: 31, plan: 52 },
    { sev: 'urgent', type: 'gps', title: 'Bus stopped sending location', bus: 'B021', time: '04:18',
      msg: 'No GPS from B021 for 12 min.' },
    { sev: 'urgent', type: 'charger', title: 'Charger offline', bus: 'B005', where: 'Depot', time: '04:05',
      msg: 'Fast charger #4 at Nehru Place depot is offline. 2 buses plan to use it (B005, B011).' },
    { sev: 'warning', type: 'late', title: 'Running late', bus: 'B014', time: '04:21',
      msg: 'B014 is 9 min late on route 764.' },
    { sev: 'warning', type: 'battery', title: 'Battery lower than planned', bus: 'B010', time: '04:26',
      msg: 'B010 reads 22%, plan says 43% (21 points lower).', real: 22, plan: 43 },
    { sev: 'warning', type: 'battery', title: 'Battery below 25%', bus: 'B022', time: '05:10',
      msg: 'B022 is at 24% at 05:10.', real: 24, plan: 38 },
    { sev: 'warning', type: 'late', title: 'Running late', bus: 'B017', time: '04:12',
      msg: 'B017 is 7 min late on route 794.' },
    { sev: 'warning', type: 'battery', title: 'Battery lower than planned', bus: 'B026', time: '04:28',
      msg: 'B026 reads 48%, plan says 61% (13 points lower).', real: 48, plan: 61 },
    { sev: 'warning', type: 'busoff', title: "Bus hasn't left the depot", bus: 'B031', time: '04:10',
      msg: 'B031 should have left Nehru Place depot at 04:02 but has not moved.' },
    { sev: 'info', type: 'battery', title: 'Battery higher than planned', bus: 'B002', time: '04:27',
      msg: 'B002 reads 73%, plan says 57%.', real: 73, plan: 57 },
    { sev: 'info', type: 'early', title: 'Running early', bus: 'B008', time: '04:22',
      msg: 'B008 is 4 min early.' },
    { sev: 'info', type: 'early', title: 'Running early', bus: 'B019', time: '04:15',
      msg: 'B019 is 3 min early on route 764.' }
  ];
  const RANK = { urgent: 0, warning: 1, info: 2 };
  const toMin = t => { let m = +t.slice(0, 2) * 60 + +t.slice(3); return m < 180 ? m + 1440 : m; };
  ALERTS.sort((a, b) => RANK[a.sev] - RANK[b.sev] || toMin(a.time) - toMin(b.time));
  const count = s => ALERTS.filter(a => a.sev === s).length;
  const N = { all: ALERTS.length, urgent: count('urgent'), warning: count('warning'), info: count('info') };

  const IC = {
    battery: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2"/><path d="M6 10v4"/></svg>',
    gps:     '<svg viewBox="0 0 24 24"><path d="M12.8 21.6A2 2 0 0 1 11.2 21.6C8.6 19.3 4 14.6 4 10a8 8 0 0 1 12.7-6.5"/><path d="M19.8 7.5A8 8 0 0 1 20 10c0 1.6-.6 3.2-1.4 4.6"/><path d="m2 2 20 20"/><path d="M9.2 7.2A3 3 0 0 1 14.8 8.8"/></svg>',
    charger: '<svg viewBox="0 0 24 24"><path d="M12 22v-5M9 8V2M15 8V2M18 8v5a6 6 0 0 1-12 0V8z"/><path d="m3 3 18 18" class="al-strike"/></svg>',
    late:    '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3"/></svg>',
    early:   '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l-3 2"/></svg>',
    busoff:  '<svg viewBox="0 0 24 24"><path d="M8 6v6M15 6v6M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><circle cx="16" cy="18" r="2"/></svg>'
  };
  const SEV_WORD = { urgent: 'Urgent', warning: 'Warning', info: 'Info' };

  const btn = el('alertsBtn'), pop = el('alertsPop');
  const state = { f: 'all', pinned: false, openT: 0, closeT: 0 };

  // ---------- pill ----------
  el('alertsCount').textContent = `${N.all} alert${N.all === 1 ? '' : 's'}`;
  btn.classList.toggle('al-has-urgent', !!N.urgent);
  btn.setAttribute('aria-label', `Alerts: ${N.urgent} urgent, ${N.warning} warnings, ${N.info} info`);

  // ---------- popup content ----------
  function bar(a) {
    if (a.real == null) return '';
    const lo = a.real < a.plan;
    return `<span class="al-bar" aria-label="Battery: real ${a.real}%, plan ${a.plan}%">
      <span class="al-bar-track"><i class="al-bar-real ${lo ? 'lo' : 'hi'}" style="width:${a.real}%"></i><i class="al-bar-plan" style="left:${a.plan}%"></i></span>
      <span class="al-bar-l"><b>${a.real}%</b> real · ${a.plan}% plan</span></span>`;
  }
  function paint() {
    const t = el('sTime') ? el('sTime').textContent : '';
    el('alSub').textContent = `Live buses vs the plan${t ? ` · updated ${t}` : ''}`;
    el('alSum').innerHTML = `<b class="ck-p">${N.urgent} urgent</b> · <b class="ck-w">${N.warning} warning${N.warning === 1 ? '' : 's'}</b> · <b class="al-n">${N.info} info</b>`;
    el('alTabs').querySelectorAll('button').forEach(b => {
      b.setAttribute('aria-selected', b.dataset.f === state.f);
      b.querySelector('span').textContent = N[b.dataset.f];
    });
    el('alList').innerHTML = ALERTS.map((a, i) => state.f !== 'all' && a.sev !== state.f ? '' :
      `<button type="button" class="ck-i al-i ${a.sev}" data-i="${i}" aria-label="${SEV_WORD[a.sev]}: ${esc(a.title)}. ${esc(a.msg)} Show ${a.bus} at ${a.time} on the chart.">
        <span class="ck-ic">${IC[a.type]}</span>
        <span class="ck-x"><span class="ck-t"><b>${esc(a.title)}</b><em>${esc(a.where || a.bus)} · ${a.time}</em></span><span class="ck-m">${esc(a.msg)}</span>${bar(a)}</span>
      </button>`).join('');
  }

  // ---------- open / close / position ----------
  function position() {
    const r = btn.getBoundingClientRect();
    pop.style.maxHeight = Math.max(200, Math.min(560, r.top - 16)) + 'px';   // never taller than the room above the pill
    const g = window.rwGantt;
    if (g && g.place) g.place(pop, r.left, r.top, 8);                        // flips above the pill: it sits at the bottom
    else { const h = pop.getBoundingClientRect().height; pop.style.left = Math.max(8, r.left) + 'px'; pop.style.top = Math.max(8, r.top - 8 - h) + 'px'; }
  }
  const isOpen = () => !pop.hidden;
  function open() {
    clearTimeout(state.openT); clearTimeout(state.closeT);
    if (isOpen()) return;
    paint(); pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); position();
  }
  function close(refocus) {
    clearTimeout(state.openT); clearTimeout(state.closeT);
    if (!isOpen()) return;
    pop.hidden = true; state.pinned = false;
    btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('pinned');
    el('alWhatTxt').hidden = true; el('alWhat').setAttribute('aria-expanded', 'false');
    if (refocus) btn.focus();
  }
  const pin = () => { state.pinned = true; btn.classList.add('pinned'); };
  const soonOpen = () => { clearTimeout(state.closeT); if (!isOpen()) { clearTimeout(state.openT); state.openT = setTimeout(open, 150); } };
  const soonClose = () => { clearTimeout(state.openT); if (state.pinned) return; clearTimeout(state.closeT); state.closeT = setTimeout(() => close(false), 250); };

  // Hover: pill → popup keeps it open; leaving both closes it
  btn.addEventListener('mouseenter', soonOpen);
  btn.addEventListener('mouseleave', soonClose);
  pop.addEventListener('mouseenter', () => clearTimeout(state.closeT));
  pop.addEventListener('mouseleave', soonClose);

  // Keyboard focus on the pill opens it (only for keyboard focus, not a mouse click)
  btn.addEventListener('focus', () => { if (btn.matches(':focus-visible')) open(); });
  btn.addEventListener('blur', e => { if (!pop.contains(e.relatedTarget)) soonClose(); });
  pop.addEventListener('focusout', e => { if (!pop.contains(e.relatedTarget) && e.relatedTarget !== btn) soonClose(); });

  // Click (or Enter / Space): pin open; click again to close
  let viaKey = false;
  btn.addEventListener('keydown', e => { viaKey = e.key === 'Enter' || e.key === ' '; });
  btn.addEventListener('click', e => {
    e.stopPropagation();
    if (isOpen() && state.pinned) { close(viaKey); viaKey = false; return; }
    open(); pin();
    if (viaKey) { const f = el('alTabs').querySelector('[aria-selected="true"]'); f && f.focus(); }
    viaKey = false;
  });
  pop.addEventListener('click', e => { e.stopPropagation(); if (!state.pinned) pin(); });   // using it pins it
  document.addEventListener('click', () => { if (isOpen()) close(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); close(true); } }, true);
  el('alClose').addEventListener('click', () => close(true));
  addEventListener('resize', () => { if (isOpen()) position(); });
  addEventListener('scroll', () => { if (isOpen()) position(); }, true);

  // Tabs
  el('alTabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    state.f = b.dataset.f; paint(); position();
    el('alTabs').querySelector(`[data-f="${state.f}"]`).focus({ preventScroll: true });
  });
  el('alTabs').addEventListener('keydown', e => {   // arrow keys move between the tabs
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const fs = ['all', 'urgent', 'warning', 'info'], i = fs.indexOf(state.f);
    state.f = fs[(i + (e.key === 'ArrowRight' ? 1 : 3)) % 4]; paint(); position();
    el('alTabs').querySelector(`[data-f="${state.f}"]`).focus();
    e.preventDefault();
  });

  // Row: jump to the bus at that time (same as Checks), then close
  el('alList').addEventListener('click', e => {
    const it = e.target.closest('.al-i'); if (!it) return;
    const a = ALERTS[+it.dataset.i];
    close(false);
    if (window.rwGantt && window.rwGantt.jumpTo) window.rwGantt.jumpTo(a.bus, a.time);
  });

  // "What are alerts?"
  el('alWhat').addEventListener('click', () => {
    const t = el('alWhatTxt'); t.hidden = !t.hidden;
    el('alWhat').setAttribute('aria-expanded', String(!t.hidden)); position();
  });

  window.rwAlerts = { list: ALERTS, counts: N };
})();
