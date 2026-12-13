// Space Bar Badminton TV display: playback controller for the static prototype.
// Mirrors the logic in design/Main.dc.html. See SPEC.md, "Playback logic".
//
// URL options (all optional):
//   ?seconds=12        seconds per slide
//   &every=4           show the announcement after every N slides
//   &popup=15          seconds the announcement stays up
//   &announce=off      never show the announcement
//   &hold=Champion     hold one slide (by its rail label) or "announcement"
//   &accent=%23F79CFF  highlight colour
(() => {
  const LABELS = ['Welcome', 'On court', 'Champion', 'Results', 'Round 1', 'Coming up', 'Doubles', 'Finals', 'Progress'];
  const q = new URLSearchParams(location.search);
  const num = (v, fallback, min) => {
    const n = Number(v);
    return Math.max(min, Number.isFinite(n) && n > 0 ? n : fallback);
  };
  const holdParam = (q.get('hold') || '').trim().toLowerCase();
  const cfg = {
    slideMs: num(q.get('seconds'), 12, 4) * 1000,
    every: Math.round(num(q.get('every'), 4, 1)),
    popMs: num(q.get('popup'), 15, 4) * 1000,
    announce: (q.get('announce') || '').toLowerCase() !== 'off',
    pin: LABELS.findIndex((l) => l.toLowerCase() === holdParam),
    popPinned: holdParam === 'announcement',
  };

  const stage = document.querySelector('.stage');
  const slides = [...document.querySelectorAll('.slide')];
  const rail = document.getElementById('rail');
  const pop = document.getElementById('pop');
  const pbar = document.getElementById('pbar');
  const wipe = document.getElementById('wipe');
  const clock = document.getElementById('clock');
  const ampm = document.getElementById('ampm');
  const pauseBtn = document.getElementById('pauseBtn');

  if (q.get('accent')) stage.style.setProperty('--accent', q.get('accent'));
  stage.style.setProperty('--dur', cfg.slideMs + 'ms');
  stage.style.setProperty('--pdur', cfg.popMs + 'ms');

  const s = {
    idx: cfg.pin >= 0 ? cfg.pin : 0, prev: -1, run: 'x', wipe: 'x', paused: false,
    pop: cfg.popPinned, popSeen: cfg.popPinned, popRun: 'x', since: 0,
  };
  let timer = null;
  const flip = (v) => (v === 'a' ? 'b' : 'a');

  // Rail: one button per slide.
  const segs = LABELS.map((label, i) => {
    const b = document.createElement('button');
    b.className = 'seg';
    b.type = 'button';
    b.setAttribute('aria-label', 'Show ' + label);
    b.innerHTML = '<span class="lbl"></span><span class="trk"><span class="fill"></span></span>';
    b.querySelector('.lbl').textContent = label;
    b.addEventListener('click', () => goTo(i, false));
    rail.appendChild(b);
    return b;
  });

  function render() {
    const held = cfg.pin >= 0 || cfg.popPinned || s.paused;
    slides.forEach((el, i) => {
      el.dataset.state = i === s.idx ? 'in' : i === s.prev ? 'out' : 'idle';
    });
    stage.dataset.hold = String(held || s.pop);
    segs.forEach((b, i) => {
      b.dataset.on = String(i === s.idx);
      b.dataset.past = String(i < s.idx);
      b.querySelector('.fill').dataset.run = s.run;
    });
    wipe.dataset.run = s.wipe;
    pop.dataset.state = s.pop ? 'in' : s.popSeen ? 'out' : 'idle';
    pop.dataset.hold = String(cfg.popPinned || s.paused);
    pbar.dataset.run = s.popRun;
    pauseBtn.setAttribute('aria-label', s.paused ? 'Resume slideshow' : 'Pause slideshow');
    pauseBtn.querySelector('.ico-play').hidden = !s.paused;
    pauseBtn.querySelector('.ico-pause').hidden = s.paused;
  }

  function schedule() {
    clearTimeout(timer);
    if (s.paused || cfg.pin >= 0 || cfg.popPinned) return;
    timer = s.pop ? setTimeout(endPop, cfg.popMs) : setTimeout(tick, cfg.slideMs);
  }

  function update(patch) {
    Object.assign(s, patch);
    render();
    schedule();
  }

  function tick() {
    if (cfg.announce && s.since + 1 >= cfg.every) openPop();
    else goTo(s.idx + 1, true);
  }

  function openPop() {
    update({ pop: true, popSeen: true, since: 0, popRun: flip(s.popRun) });
  }

  function endPop() {
    update({ pop: false, prev: s.idx, idx: (s.idx + 1) % LABELS.length, run: flip(s.run), wipe: flip(s.wipe) });
  }

  function goTo(i, counted) {
    const n = LABELS.length;
    const target = ((i % n) + n) % n;
    if (target === s.idx) update({ run: flip(s.run), pop: false });
    else update({ prev: s.idx, idx: target, run: flip(s.run), wipe: flip(s.wipe), pop: false, since: counted ? s.since + 1 : s.since });
  }

  const actions = {
    announce: openPop,
    prev: () => goTo(s.idx - 1, false),
    next: () => goTo(s.idx + 1, false),
    pause: () => update({ paused: !s.paused, run: flip(s.run), popRun: s.pop ? flip(s.popRun) : s.popRun }),
    close: () => update({ pop: false }),
  };
  document.querySelectorAll('[data-action]').forEach((el) => {
    el.addEventListener('click', () => actions[el.dataset.action]());
  });

  // Live clock.
  function tickClock() {
    const d = new Date();
    const h = d.getHours();
    clock.textContent = (h % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0');
    ampm.textContent = h >= 12 ? 'PM' : 'AM';
  }
  tickClock();
  setInterval(tickClock, 1000);

  // Fit the 1920x1080 stage to any screen, letterboxed.
  const fit = document.querySelector('.fit');
  function scale() {
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    fit.style.transform = 'translate(-50%, -50%) scale(' + k + ')';
  }
  addEventListener('resize', scale);
  scale();

  // Hide the cursor after 3 s without movement (TV kiosk nicety).
  let idle;
  addEventListener('mousemove', () => {
    document.body.classList.remove('nocursor');
    clearTimeout(idle);
    idle = setTimeout(() => document.body.classList.add('nocursor'), 3000);
  });

  render();
  schedule();
})();
