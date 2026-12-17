// Build-volume comparison: buttons highlight one system in the drawing (SVG fallback or 3D scene) and its table row.
const svg = document.querySelector('[data-volumes]');
const host = document.querySelector('[data-vol-scene]');
const tools = document.querySelector('[data-vol-tools]');
if (tools) tools.hidden = false;
const btns = [...document.querySelectorAll('[data-vol-btn]')];
const groups = svg ? [...svg.querySelectorAll('[data-vol]')] : [];
const rows = [...document.querySelectorAll('[data-vol-row]')];
function show(ids) {
  const set = new Set(ids);
  groups.forEach((g) => g.classList.toggle('is-on', set.has(g.dataset.vol)));
  rows.forEach((r) => r.classList.toggle('is-on', set.has(r.dataset.volRow)));
  btns.forEach((b) => b.setAttribute('aria-pressed', String(set.has(b.dataset.volBtn))));
  if (host) { host.dataset.selected = ids.join(' '); host.dispatchEvent(new CustomEvent('vol:select', { detail: ids })); }
}
btns.forEach((b) => b.addEventListener('click', () => show(b.getAttribute('aria-pressed') === 'true' ? [] : [b.dataset.volBtn])));
document.querySelectorAll('[data-show-vol]').forEach((a) => a.addEventListener('click', () => show(a.dataset.showVol.split(' '))));
host?.addEventListener('vol:pick', (e) => show([e.detail]));
host?.addEventListener('scene:ready', () => show((host.dataset.selected || '').split(' ').filter(Boolean)));
show(['fdm']);
