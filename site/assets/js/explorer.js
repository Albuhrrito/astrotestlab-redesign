// Test method explorer: one search box and a category filter over the real tables.
const tools = document.querySelector('[data-explorer-tools]');
if (tools) {
  tools.hidden = false;
  const input = tools.querySelector('[data-explorer-search]');
  const buttons = [...tools.querySelectorAll('[data-filter]')];
  const count = tools.querySelector('[data-explorer-count]');
  const empty = document.querySelector('[data-explorer-empty]');
  const tables = [...document.querySelectorAll('[data-method-table]')];
  const groups = [...document.querySelectorAll('[data-method-group]')];
  const rows = tables.flatMap((t) => [...t.querySelectorAll('tbody tr')].map((tr) => ({ tr, t, cells: [...tr.children], text: tr.textContent })));
  const original = new Map(rows.flatMap((r) => r.cells.map((c) => [c, c.innerHTML])));
  const total = rows.length;
  let filter = 'all';
  const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ');
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function run() {
    const q = norm(input.value.trim());
    let shown = 0;
    for (const r of rows) {
      const inCat = filter === 'all' || r.t.dataset.methodTable === filter;
      const hit = !q || norm(r.text).includes(q);
      r.tr.hidden = !(inCat && hit);
      for (const c of r.cells) {
        const orig = original.get(c);
        if (q && hit && inCat) {
          const plain = c.textContent;
          c.innerHTML = escHtml(plain).replace(new RegExp(escRe(escHtml(input.value.trim())), 'gi'), (m) => `<mark>${m}</mark>`);
        } else if (c.innerHTML !== orig) c.innerHTML = orig;
      }
      if (!r.tr.hidden) shown++;
    }
    tables.forEach((t) => { t.hidden = ![...t.querySelectorAll('tbody tr')].some((tr) => !tr.hidden); });
    groups.forEach((g) => { g.hidden = ![...g.querySelectorAll('[data-method-table]')].some((t) => !t.hidden); });
    empty.hidden = shown > 0;
    count.textContent = shown === total ? `Showing all ${total} methods` : `Showing ${shown} of ${total} methods`;
  }
  buttons.forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    run();
  }));
  input.addEventListener('input', run);
  run();
}
