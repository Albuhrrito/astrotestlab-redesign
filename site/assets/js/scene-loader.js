// Lazy 3D scenes. Each [data-scene="name"] host loads ./scenes/name.js when it nears the viewport.
// Contract: export default function mount({ canvas, host, reduced, getProgress }) -> { destroy() }
// The host keeps a static fallback (.scene-fallback) that is hidden once the scene has mounted (.is-3d).
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
const hosts = [...document.querySelectorAll('[data-scene]')];

async function load(host) {
  const name = host.dataset.scene;
  try {
    const mod = await import(`./scenes/${name}.js`);
    const canvas = document.createElement('canvas');
    canvas.className = 'scene-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    const progressEl = host.closest('[data-scrub]') || host;
    const getProgress = host.dataset.mode === 'pull' ? () => 0.446 + 0.144 * (host.__load || 0) : () => progressEl.__p ?? (parseFloat(getComputedStyle(progressEl).getPropertyValue('--p')) || 0);
    canvas.addEventListener('webglcontextlost', () => host.classList.remove('is-3d'));
    canvas.addEventListener('webglcontextrestored', () => { host.classList.add('is-3d'); window.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('scroll')); });
    host.__scene = mod.default({ canvas, host, reduced, getProgress });
    host.classList.add('is-3d');
    host.dispatchEvent(new CustomEvent('scene:ready'));
  } catch (e) {
    host.classList.add('is-failed');
    console.warn('[scene] fallback kept for', name, e);
  }
}

if (hosts.length && webgl && !navigator.connection?.saveData) {
  // observe the surrounding section (the host itself may have no size before it loads)
  const watch = new Map();
  hosts.forEach((h) => { const el = h.closest('[data-fork-panel]') || h.closest('section') || h; watch.set(el, [...(watch.get(el) || []), h]); });
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { io.unobserve(en.target); watch.get(en.target).forEach(load); }
  }, { rootMargin: '600px 0px' });
  watch.forEach((_, el) => io.observe(el));
} else {
  document.documentElement.classList.add('no-3d');
}
