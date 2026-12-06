// Edits on the working copy, newest first, in a modal, opened from "Edits" in the ☰ menu next to Re-optimise.
// Same list as the main software's "Edits" log (time + one line per edit); edits made in this
// prototype (assign, unassign, lock, breaks…) are added live. UI prototype: nothing is saved.
(function () {
  const el = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0');

  // From the main software's edit log for this plan (newest first)
  const log = [
    { at: '13:06', kind: 'break',  text: 'Added 30 min Lunch on B005 after R15_B_5' },
    { at: '14:34', kind: 'undo',   text: 'Undo: Moved R20_B_13 from B004 to B005' },
    { at: '14:33', kind: 'move',   text: 'Moved R20_B_13 from B004 to B005' },
    { at: '23:41', kind: 'swap',   text: 'Swapped the tails of B003 and B004 from 06:05' },
    { at: '23:34', kind: 'move',   text: 'Moved R21_B_0 from B003 to B006' },
    { at: '23:34', kind: 'move',   text: 'Moved R21_B_0 from B001 to B003' },
    { at: '23:33', kind: 'retime', text: 'Retimed R21_B_0 by +72 min' }
  ];
  const IC = {
    move:   '<path d="M5 12h14M13 6l6 6-6 6"/>',
    undo:   '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    swap:   '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
    retime: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    break:  '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v2M10 2v2M14 2v2"/>',
    lock:   '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    pin:    '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
    add:    '<path d="M12 5v14M5 12h14"/>',
    remove: '<path d="M5 12h14"/>',
    oos:    '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>'
  };
  let fresh = -1;
  let kb = false;
  document.addEventListener('keydown', () => { kb = true; }, true);
  document.addEventListener('pointerdown', () => { kb = false; }, true);

  function paint() {
    el('edCount').textContent = log.length;
    el('edOpenBtn').setAttribute('aria-label', `Edits, ${log.length} on the working copy`);
    el('edList').innerHTML = log.length ? log.map((e, i) => `
      <li class="ed-i ed-${e.kind}${i === fresh ? ' fresh' : ''}">
        <span class="ed-ic"><svg viewBox="0 0 24 24">${IC[e.kind] || IC.move}</svg></span>
        <span class="ed-t">${esc(e.text)}</span>
        <time class="ed-at">${e.at}</time>
      </li>`).join('') : '<li class="ed-empty">No edits yet. Changes you make by hand show up here.</li>';
    const undone = log.filter(e => e.kind === 'undo').length;
    el('edFootNote').textContent = `${log.length} edit${log.length === 1 ? '' : 's'}${undone ? ` · ${undone} undone` : ''} since Saved v3`;
    // keep the Working copy line in the version menu in step
    const meta = document.querySelector('.plan-menu .mi-sub .mi.selected + .ver-menu .ver-work .mi-meta');
    if (meta) meta.textContent = `Unsaved · ${log.length} edit${log.length === 1 ? '' : 's'} since v3`;
  }
  paint();

  // ---------- modal ----------
  const modal = el('edModal');
  function open() {
    fresh = -1; paint();
    document.querySelectorAll('.dd.open').forEach(d => { d.classList.remove('open'); d.querySelector('.dd-trigger').setAttribute('aria-expanded', 'false'); });
    modal.hidden = false; modal.querySelector('.set-body').scrollTop = 0;
    if (kb) el('edClose').focus();
  }
  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    if (kb) document.querySelector('.hamburger').focus();
  }
  el('edOpenBtn').addEventListener('click', open);
  el('edClose').addEventListener('click', close);
  el('edOk').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) { e.stopPropagation(); close(); } }, true);

  window.rwEdits = {
    add(kind, text) {
      const d = new Date();
      log.unshift({ at: pad(d.getHours()) + ':' + pad(d.getMinutes()), kind, text });
      fresh = 0; paint();
      clearTimeout(this._t); this._t = setTimeout(() => { fresh = -1; paint(); }, 2400);
    },
    count: () => log.length,
    list: () => log.slice()
  };
})();
