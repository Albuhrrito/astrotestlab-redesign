// The two-path panels: open one side a little wider, and the press-and-hold tensile test.
const fork = document.querySelector('[data-fork]');
const panels = [...(fork?.querySelectorAll('[data-fork-panel]') || [])];
const lean = (p) => panels.forEach((q) => { q.classList.toggle('is-lead', q === p); q.classList.toggle('is-rest', !!p && q !== p); });
if (fork) {
  requestAnimationFrame(() => requestAnimationFrame(() => fork.classList.add('is-in')));
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    panels.forEach((p) => p.addEventListener('pointerenter', () => lean(p)));
    fork.addEventListener('pointerleave', () => lean(null));
  }
  panels.forEach((p) => p.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) lean(p); }));
  fork.addEventListener('focusout', (e) => { if (!fork.contains(e.relatedTarget)) lean(null); });
}

const box = document.querySelector('[data-pull]');
const host = box?.closest('[data-fork-panel]').querySelector('[data-scene]');
if (box && host) {
  const T = JSON.parse(box.dataset.t), btn = box.querySelector('[data-pull-btn]'), label = box.querySelector('[data-pull-label]');
  const show = () => { box.hidden = false; };
  if (host.classList.contains('is-3d')) show(); else host.addEventListener('scene:ready', show);
  const BREAK = 0.69; // the scene fractures here
  let load = 0, holding = false, broken = false, raf = 0, last = 0;
  const paint = () => {
    host.__load = load; host.dispatchEvent(new Event('scene:kick'));
    box.style.setProperty('--load', String(Math.min(1, load / BREAK)));
  };
  const reset = () => {
    btn.disabled = true; label.textContent = T.reset; host.classList.add('is-swapping');
    setTimeout(() => { load = 0; broken = false; host.__snap = true; box.classList.remove('is-broken'); paint(); host.classList.remove('is-swapping'); btn.disabled = false; label.textContent = T.hold; }, 420);
  };
  const tick = (now) => {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (holding || broken) load = Math.min(1, load + dt * (broken ? 1.6 : 0.3)); else load = Math.max(0, load - dt * 1.4);
    if (!broken && load >= BREAK) { broken = true; holding = false; box.classList.add('is-broken'); label.textContent = T.broken; setTimeout(reset, 2200); }
    paint();
    if (broken ? load < 1 : holding || load > 0) raf = requestAnimationFrame(tick);
  };
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const down = () => { if (broken || btn.disabled) return; holding = true; label.textContent = T.holding; box.classList.add('is-holding'); run(); };
  const up = () => { if (!holding && !box.classList.contains('is-holding')) return; holding = false; box.classList.remove('is-holding'); if (!broken) label.textContent = T.hold; run(); };
  btn.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); btn.focus({ preventScroll: true }); btn.setPointerCapture?.(e.pointerId); down(); });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach((n) => btn.addEventListener(n, up));
  btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); down(); } else if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); });
  btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); up(); } });
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}
