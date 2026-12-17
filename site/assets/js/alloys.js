// Alloy portfolio: search highlights matching alloys and hides families with no match. The table works without it.
const table = document.querySelector('[data-alloy-table]');
const tools = document.querySelector('[data-alloy-tools]');
if (table && tools) {
  tools.hidden = false;
  const input = tools.querySelector('[data-alloy-search]');
  const count = tools.querySelector('[data-alloy-count]');
  const rows = [...table.querySelectorAll('tbody tr')];
  const total = table.querySelectorAll('[data-alloy]').length;
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s-]+/g, '');
  const initial = count.textContent;
  input.addEventListener('input', () => {
    const q = norm(input.value.trim());
    table.classList.toggle('is-filtering', !!q);
    if (!q) { rows.forEach((r) => { r.classList.remove('is-miss'); r.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-hit')); }); count.textContent = initial; return; }
    let hits = 0, fams = 0;
    rows.forEach((r) => {
      const famHit = norm(r.querySelector('th').textContent).includes(q);
      let n = 0;
      r.querySelectorAll('.chip').forEach((c) => { const hit = famHit || norm(c.textContent).includes(q); c.classList.toggle('is-hit', hit); if (hit) n++; });
      r.classList.toggle('is-miss', n === 0);
      hits += n; if (n) fams++;
    });
    count.textContent = hits ? `${hits} of ${total} alloys match in ${fams} ${fams === 1 ? 'family' : 'families'}` : `No alloy matches “${input.value.trim()}”`;
  });
}
