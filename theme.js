// Theme: ☰ menu → Theme → Light mode / Dark mode. Remembered in localStorage ("rw.theme").
// The <head> sets data-theme before first paint, so there is no flash of the wrong theme.
(function () {
  const root = document.documentElement;
  const sub = document.getElementById('themeSub');
  const btn = document.getElementById('themeBtn');
  const opts = [...sub.querySelectorAll('[data-theme-opt]')];
  let timer;

  function apply(t, save) {
    root.dataset.theme = t;
    opts.forEach(o => o.setAttribute('aria-checked', String(o.dataset.themeOpt === t)));
    document.getElementById('themeHint').textContent = t === 'dark' ? 'Dark' : 'Light';
    if (save) try { localStorage.setItem('rw.theme', t); } catch (_) {}
    window.dispatchEvent(new CustomEvent('rw-theme', { detail: t }));
  }
  function openSub(focus) {
    clearTimeout(timer);
    sub.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
    if (focus) (opts.find(o => o.getAttribute('aria-checked') === 'true') || opts[0]).focus();
  }
  function closeSub(focusBtn) {
    sub.classList.remove('open'); btn.setAttribute('aria-expanded', 'false');
    if (focusBtn) btn.focus();
  }

  apply(root.dataset.theme === 'dark' ? 'dark' : 'light', false);

  sub.addEventListener('mouseenter', () => openSub(false));
  sub.addEventListener('mouseleave', () => { timer = setTimeout(() => closeSub(false), 200); });
  // hover already opens it, so a click only opens (a toggle would close what the hover just opened)
  btn.addEventListener('click', () => openSub(false));
  btn.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSub(true); }
  });
  sub.querySelector('.sub-menu').addEventListener('keydown', e => {
    const i = opts.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); opts[(i + (e.key === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length].focus(); }
    if (e.key === 'ArrowRight' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSub(true); }
  });
  opts.forEach(o => o.addEventListener('click', () => { apply(o.dataset.themeOpt, true); closeSub(false); }));

  // when the ☰ menu closes, close the submenu with it
  new MutationObserver(() => { if (!sub.closest('.dd').classList.contains('open')) closeSub(false); })
    .observe(sub.closest('.dd'), { attributes: true, attributeFilter: ['class'] });
})();
