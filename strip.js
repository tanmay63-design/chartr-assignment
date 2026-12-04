// Live clock / state strip. UI prototype: the clock runs locally, nothing is sent anywhere.
(function () {
  const el = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');
  const hm = m => { m = ((Math.floor(m) % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  const istNow = () => { const d = new Date(Date.now() + (5.5 * 60 + new Date().getTimezoneOffset()) * 60000); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };

  const clock = { mode: 'demo', minutes: 270, speed: 60, last: performance.now() };

  function now() {
    if (clock.mode === 'real') { const m = istNow(); return m < 180 ? m + 1440 : m; } // after-midnight times sit on the same service day
    return clock.minutes;
  }

  function paint() {
    const m = now();
    el('sTime').textContent = hm(m);
    el('sTime').title = clock.mode === 'demo' ? `Demo time running at ${clock.speed}x` : 'Real time, IST';
    el('replanTime').textContent = hm(m);
    el('clockSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.mode === clock.mode));
    if (window.rwGantt) window.rwGantt.setPlayhead(m);
  }

  function tick(t) {
    const dt = (t - clock.last) / 1000; clock.last = t;
    if (clock.mode === 'demo') {
      clock.minutes += dt * clock.speed / 60;
      if (window.rwGantt && clock.minutes > window.rwGantt.range[1]) clock.minutes = window.rwGantt.range[0] + 60;
    }
    paint();
    requestAnimationFrame(tick);
  }

  function startDemo() {
    const v = el('sInput').value.trim() || hm(now());
    const mt = /^(\d{1,2}):(\d{2})$/.exec(v);
    if (!mt || +mt[2] > 59 || +mt[1] > 47) { el('sInput').setCustomValidity('Type the demo time as HH:MM'); el('sInput').reportValidity(); return; }
    el('sInput').setCustomValidity('');
    let m = +mt[1] * 60 + +mt[2];
    if (m < 180) m += 1440;
    clock.mode = 'demo'; clock.minutes = m; clock.speed = +el('sSpeed').value;
    paint();
  }

  el('clockSeg').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode === 'real') { clock.mode = 'real'; paint(); } else startDemo();
  });
  el('sInput').addEventListener('keydown', e => { if (e.key === 'Enter') startDemo(); });
  el('sInput').addEventListener('input', () => el('sInput').setCustomValidity(''));
  el('sSpeed').addEventListener('change', e => { clock.speed = +e.target.value; paint(); });

  el('stateSeg').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    el('stateSeg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  });
  el('posBtn').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', on);
    e.currentTarget.title = on ? 'Hide the realtime positions' : 'Take a snapshot of where the vehicles are now and show it on the map';
  });
  el('replanBtn').addEventListener('click', () => {
    const src = el('stateSeg').querySelector('.on').textContent === 'Live Mode'
      ? 'the realtime state (bound buses from their feed, the rest from the plan)' : "the plan's state";
    window.confirm(`Re-plan the rest of the day from ${hm(now())}, starting from ${src} with 1 bus override? The result becomes the working copy; you can undo it.\n\n(Prototype: nothing will run.)`);
  });

  requestAnimationFrame(tick);
})();
