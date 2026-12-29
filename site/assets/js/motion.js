// Motion: header, mobile menu, reveals, scroll-tied progress (--p), pinned step sequences, counters.
// With prefers-reduced-motion everything is shown in its final state and nothing is pinned.
const root = document.documentElement;
const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduced = mq.matches;
root.classList.toggle('reduced', reduced);
root.classList.add('motion');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---------- header ----------
const header = document.querySelector('[data-header]');
const menuBtn = document.querySelector('[data-menu-btn]');
const menu = document.querySelector('[data-menu]');
let lastY = window.scrollY;
function setMenu(open) {
  if (!menu) return;
  menu.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.querySelector('.menu-btn__label').textContent = open ? 'Close Menu' : 'Open Menu';
  header.classList.toggle('is-open', open);
  if (open) menu.querySelector('a')?.focus();
}
menuBtn?.addEventListener('click', () => setMenu(menu.hidden));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu && !menu.hidden) { setMenu(false); menuBtn.focus(); }
  if (e.key === 'Tab' && menu && !menu.hidden) {
    const items = [menuBtn, ...menu.querySelectorAll('a')];
    const i = items.indexOf(document.activeElement);
    if (e.shiftKey && i === 0) { e.preventDefault(); items[items.length - 1].focus(); }
    else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
  }
});
window.matchMedia('(min-width: 1101px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

// ---------- reveal ----------
const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  for (const en of entries) if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
}, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 }) : null;
document.querySelectorAll('[data-reveal]').forEach((el) => io ? io.observe(el) : el.classList.add('is-in'));

// ---------- counters ----------
const counters = [...document.querySelectorAll('[data-count]')];
if (!reduced && io) {
  const cio = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      cio.unobserve(en.target);
      const el = en.target, to = +el.dataset.count, t0 = performance.now(), dur = 1400;
      const tick = (t) => { const k = clamp((t - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.6 });
  counters.forEach((el) => { el.textContent = '0'; cio.observe(el); });
}

// ---------- scroll-tied progress ----------
const scrubs = [...document.querySelectorAll('[data-scrub]')];
const canPin = () => !reduced && window.innerWidth > 900 && window.innerHeight > 620;
function setupPins() {
  scrubs.filter((el) => el.dataset.scrub === 'pin').forEach((el) => el.classList.toggle('is-pinned', canPin()));
}
function stepState(el, p) {
  const items = el.querySelectorAll('[data-step]');
  if (!items.length) return;
  const n = items.length;
  const active = Math.min(n - 1, Math.floor(p * n * 0.999));
  items.forEach((it, i) => { it.classList.toggle('is-on', i === active); it.classList.toggle('is-done', i < active); });
  el.querySelectorAll('[data-node]').forEach((nd) => nd.classList.toggle('is-on', +nd.dataset.node <= active));
  const part = el.querySelector('.chain-svg__part');
  if (part) part.setAttribute('cx', String(60 + 880 * clamp(p)));
}
function update() {
  ticking = false;
  const vh = window.innerHeight;
  const rects = scrubs.map((el) => el.getBoundingClientRect()); // read pass, then write pass
  scrubs.forEach((el, k) => {
    const r = rects[k];
    if (r.bottom < -vh || r.top > vh * 2) return;
    let p;
    if (el.dataset.scrub === 'pin' && el.classList.contains('is-pinned')) p = clamp(-r.top / Math.max(1, r.height - vh));
    else if (el.hasAttribute('data-hero')) p = clamp(-r.top / (r.height * 0.75));
    else p = clamp((vh * 0.92 - r.top) / (vh * 0.55 + r.height * 0.55));
    if (reduced) p = 1;
    el.style.setProperty('--p', p.toFixed(4));
    el.__p = p;
    if (el.hasAttribute('data-steps')) stepState(el, el.dataset.scrub === 'pin' && !el.classList.contains('is-pinned') ? 1 : p);
  });
  const y = window.scrollY;
  header?.classList.toggle('is-scrolled', y > 8);
  if (header && (!menu || menu.hidden)) header.classList.toggle('is-hidden', y > lastY && y > 480);
  lastY = y;
}
let ticking = false;
const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

function applyMode() {
  reduced = mq.matches;
  root.classList.toggle('reduced', reduced);
  setupPins();
  if (reduced) {
    scrubs.forEach((el) => { el.style.setProperty('--p', '1'); el.__p = 1; if (el.hasAttribute('data-steps')) stepState(el, 1); });
  }
  request();
}
mq.addEventListener?.('change', applyMode);
window.addEventListener('scroll', request, { passive: true });
window.addEventListener('resize', () => { setupPins(); request(); });
applyMode();

// ---------- pause / play motion (remembered on this device) ----------
const toggles = [...document.querySelectorAll('[data-motion-toggle]')];
const paintToggles = () => { const off = root.classList.contains('motion-off'); toggles.forEach((b) => { b.setAttribute('aria-pressed', String(off)); b.textContent = off ? 'Play motion' : 'Pause motion'; b.hidden = reduced; }); };
toggles.forEach((b) => b.addEventListener('click', () => {
  const off = root.classList.toggle('motion-off');
  try { localStorage.setItem('astro-motion', off ? 'off' : 'on'); } catch (e) { /* storage blocked: applies to this page only */ }
  paintToggles(); window.dispatchEvent(new Event('astro:motion'));
}));
paintToggles();

// ---------- headline word reveal ----------
const splits = [...document.querySelectorAll('[data-split]')];
if (io && !reduced) {
  splits.forEach((el) => {
    if (el.closest('.hero:not(.hero--second), .fork')) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')));
    else io.observe(el);
  });
} else splits.forEach((el) => el.classList.add('is-in'));

// ---------- card tilt + spotlight (fine pointers only) ----------
if (!reduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    let raf = 0;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        el.style.setProperty('--rx', ((0.5 - y) * 5).toFixed(2) + 'deg');
        el.style.setProperty('--ry', ((x - 0.5) * 6).toFixed(2) + 'deg');
        el.classList.add('is-tilt');
      });
    });
    el.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); el.classList.remove('is-tilt'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  });
}
