// UI-only prototype: fake data, no backend.
const app = document.getElementById('app');

// ---- Sidebar collapse ----
document.getElementById('collapseBtn').addEventListener('click', e => {
  const c = app.classList.toggle('collapsed');
  e.currentTarget.setAttribute('aria-label', c ? 'Expand sidebar' : 'Collapse sidebar');
});

// ---- Hide / show the top bar and sidebar (remembered across reloads) ----
const setChrome = hidden => {
  app.classList.toggle('chrome-hidden', hidden);
  try { localStorage.setItem('rw.chromeHidden', hidden ? '1' : ''); } catch (_) {}
  window.dispatchEvent(new Event('resize'));   // let width-dependent parts re-measure
};
document.getElementById('hideChromeBtn').addEventListener('click', () => { setChrome(true); document.getElementById('showChromeBtn').focus(); });
document.getElementById('showChromeBtn').addEventListener('click', () => { setChrome(false); document.getElementById('hideChromeBtn').focus(); });
try { if (localStorage.getItem('rw.chromeHidden')) app.classList.add('chrome-hidden'); } catch (_) {}

// ---- Hover menus (Views, More): open on hover, or on click/tap ----
document.querySelectorAll('.hover-dd').forEach(dd => {
  let timer;
  const trig = dd.querySelector('.dd-trigger');
  dd.addEventListener('mouseenter', () => {
    clearTimeout(timer);
    if (!dd.classList.contains('open')) {
      document.querySelectorAll('.dd.open').forEach(d => d !== dd && d.classList.remove('open'));
      dd.classList.add('open'); trig.setAttribute('aria-expanded', 'true');
    }
  });
  dd.addEventListener('mouseleave', () => {
    timer = setTimeout(() => { dd.classList.remove('open'); trig.setAttribute('aria-expanded', 'false'); }, 220);
  });
});

// ---- Fake data ----
const CHECK = '<svg viewBox="0 0 24 24" class="check"><path d="M20 6 9 17l-5-5"/></svg>';
const plans = [
  { name: 'Nehru Place Part 1 · 50K · all e-bus', meta: '110 buses · 1,304 trips · saved 04 Dec' },
  { name: 'Nehru Place Part 2 · 30K · mixed fleet', meta: '86 buses · 942 trips · saved 02 Dec' },
  { name: 'Dwarka Sec-8 · 42K · all e-bus', meta: '94 buses · 1,118 trips · saved 28 Nov' },
  { name: 'Kashmere Gate · 65K · CNG + e-bus', meta: '142 buses · 1,760 trips · saved 21 Nov' }
];
const copies = [
  { name: 'Working copy', get meta() { const n = window.rwEdits ? window.rwEdits.count() : 7; return `Unsaved · ${n} edit${n === 1 ? '' : 's'} since v3`; }, dirty: true },
  { name: 'Optimised', meta: 'Optimiser output · read-only', dirty: false }
];
const views = [
  { name: 'Buses', meta: 'Bus days – one lane per bus', icon: '<path d="M8 6v6M15 6v6M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><circle cx="16" cy="18" r="2"/>' },
  { name: 'Route lens', meta: 'Trips grouped by route and direction', icon: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>' },
  { name: 'Trips & buses', meta: 'Trip-to-bus assignment table', icon: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>' },
  { name: 'Chargers', meta: 'Charger occupancy and sessions', icon: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>' },
  { name: 'Traffic', meta: 'Run-times and speeds by time band', icon: '<path d="M13.9 3.5a1.93 1.93 0 0 0-3.8-.1l-3 10c-.1.2-.1.4-.1.6 0 1.7 2.2 3 5 3s5-1.3 5-3c0-.2 0-.4-.1-.5Z"/><path d="M9.3 6.2a4.55 4.55 0 0 0 5.4 0"/><path d="M7.9 10.7c.9.8 2.4 1.3 4.1 1.3s3.2-.5 4.1-1.3"/><path d="M4 21h16"/>' }
];
const state = { plan: 0, copy: 0, view: 0 };

function renderList(el, items, key, withIcon) {
  el.innerHTML = items.map((it, i) => `
    <button type="button" class="mi${i === state[key] ? ' selected' : ''}" role="menuitemradio" aria-checked="${i === state[key]}" data-i="${i}">
      ${withIcon ? `<span class="mi-ic"><svg viewBox="0 0 24 24">${it.icon}</svg></span>` : ''}
      <span class="mi-body"><span class="mi-title">${it.name}</span><span class="mi-meta">${it.meta}</span></span>
      ${CHECK}
    </button>`).join('');
  el.querySelectorAll('.mi').forEach(b => b.addEventListener('click', () => {
    state[key] = +b.dataset.i; closeAll(); render();
  }));
}

// Plans: each plan opens a submenu (to the right) with its versions: Working copy or Optimised
const CHEV_R = '<svg viewBox="0 0 24 24" class="mi-chev"><path d="m9 18 6-6-6-6"/></svg>';
function renderPlans() {
  const el = document.getElementById('planList');
  el.innerHTML = plans.map((p, i) => `
    <div class="mi-sub" data-i="${i}">
      <button type="button" class="mi${i === state.plan ? ' selected' : ''}" role="menuitem" aria-haspopup="menu" aria-expanded="false">
        <span class="mi-body"><span class="mi-title">${p.name}</span><span class="mi-meta">${p.meta}${i === state.plan ? ` · <b class="mi-ver">${copies[state.copy].name}</b>` : ''}</span></span>
        ${CHEV_R}
      </button>
      <div class="menu sub-menu ver-menu" role="menu" aria-label="Version of ${p.name}">
        <div class="menu-head">Version</div>
        ${copies.map((c, k) => `<button type="button" class="mi${k === 0 ? ' ver-work' : ''}" role="menuitemradio" data-v="${k}" aria-checked="${i === state.plan && k === state.copy}">
          <span class="ver-ic ${c.dirty ? 'dirty' : 'clean'}"></span>
          <span class="mi-body"><span class="mi-title">${c.name}</span><span class="mi-meta">${i === state.plan || !c.dirty ? c.meta : 'No edits yet'}</span></span>${CHECK}</button>`).join('')}
      </div>
    </div>`).join('');
  el.querySelectorAll('.mi-sub').forEach(sub => {
    const btn = sub.querySelector(':scope > .mi');
    const open = () => {
      clearTimeout(subTimer);
      el.querySelectorAll('.mi-sub.open').forEach(o => { if (o !== sub) { o.classList.remove('open'); o.firstElementChild.setAttribute('aria-expanded', 'false'); } });
      sub.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
    };
    sub.addEventListener('mouseenter', open);
    sub.addEventListener('mouseleave', () => { subTimer = setTimeout(() => { sub.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }, 200); });
    btn.addEventListener('click', open);
    btn.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); sub.querySelector('[data-v]').focus(); } });
    sub.querySelectorAll('[data-v]').forEach(v => {
      v.addEventListener('click', () => { state.plan = +sub.dataset.i; state.copy = +v.dataset.v; closeAll(); render(); });
      v.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); sub.classList.remove('open'); btn.focus(); } });
    });
  });
}
let subTimer;

function render() {
  renderPlans();
  renderList(document.getElementById('viewList'), views, 'view', true);
  document.getElementById('planLabel').textContent = plans[state.plan].name;
  const c = copies[state.copy];
  document.getElementById('copyLabel').textContent = c.name;
  document.getElementById('copyDot').style.display = c.dirty ? '' : 'none';
  document.getElementById('verTag').classList.toggle('clean', !c.dirty);
  document.getElementById('verTag').title = c.dirty ? `${c.name} · edited, not saved` : c.name;
  const v = views[state.view];
  document.getElementById('viewLabel').textContent = v.name;
  document.getElementById('viewIcon').innerHTML = `<svg viewBox="0 0 24 24">${v.icon}</svg>`;
  document.getElementById('wsView').textContent = v.name;
  document.getElementById('content').classList.toggle('other', state.view !== 0);
  const kv = document.getElementById('kpiVersion');
  if (kv) kv.textContent = c.name;
}

// ---- Dropdowns ----
function closeAll() {
  document.querySelectorAll('.plan-menu .mi-sub.open').forEach(o => o.classList.remove('open'));
  document.querySelectorAll('.dd.open').forEach(d => {
    d.classList.remove('open');
    d.querySelector('.dd-trigger').setAttribute('aria-expanded', 'false');
  });
}
document.querySelectorAll('.dd').forEach(dd => {
  const t = dd.querySelector('.dd-trigger');
  t.addEventListener('click', e => {
    e.stopPropagation();
    const was = dd.classList.contains('open') && !(dd.classList.contains('hover-dd') && dd.matches(':hover'));
    closeAll();
    if (!was) { dd.classList.add('open'); t.setAttribute('aria-expanded', 'true'); }
  });
  dd.querySelector('.menu').addEventListener('click', e => e.stopPropagation());
});
document.querySelectorAll('.more-menu .mi:not(:disabled):not(.set-mi):not(#discardBtn):not(#themeBtn)').forEach(b => b.addEventListener('click', closeAll));
document.addEventListener('click', closeAll);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });

// ---- More menu items: Breaks / Levers settings toggle on, Discard asks first ----
document.querySelectorAll('.set-mi').forEach(b => b.addEventListener('click', () => {
  b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true');
}));
document.getElementById('discardBtn').addEventListener('click', () => {
  closeAll();
  window.confirm('Discard the unsaved changes on the working copy and go back to Saved v3?\n\n(Prototype: nothing will change.)');
});

render();
