// Build-volume comparison: highlight one system in the drawing and its row in the table.
const svg = document.querySelector('[data-volumes]');
if (svg) {
  const tools = document.querySelector('[data-vol-tools]'); if (tools) tools.hidden = false;
  const btns = [...document.querySelectorAll('[data-vol-btn]')];
  const groups = [...svg.querySelectorAll('[data-vol]')];
  const rows = [...document.querySelectorAll('[data-vol-row]')];
  const show = (ids) => {
    const set = new Set(ids);
    groups.forEach((g) => g.classList.toggle('is-on', set.has(g.dataset.vol)));
    rows.forEach((r) => r.classList.toggle('is-on', set.has(r.dataset.volRow)));
    btns.forEach((b) => b.setAttribute('aria-pressed', String(set.has(b.dataset.volBtn))));
  };
  btns.forEach((b) => b.addEventListener('click', () => show(b.getAttribute('aria-pressed') === 'true' ? [] : [b.dataset.volBtn])));
  document.querySelectorAll('[data-show-vol]').forEach((a) => a.addEventListener('click', () => show(a.dataset.showVol.split(' '))));
  show(['fdm']);
}
