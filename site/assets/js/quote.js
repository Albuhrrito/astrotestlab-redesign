// Quote tool UI. Prices and rules: content/quote-config.json + quote-core.js. PDF: quote-pdf.js. Email step: quote-send.js.
import { allItems, computeQuote, clampQty, money, EMAIL_RE, stamp } from './quote-core.js';

const cfg = JSON.parse(document.getElementById('quote-config').textContent);
const root = document.getElementById('quote'), form = root.querySelector('[data-quote]');
const $ = (s, el = form) => el.querySelector(s), $$ = (s, el = form) => [...el.querySelectorAll(s)];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('motion-off');
const track = (name, props) => window.dispatchEvent(new CustomEvent('astro:track', { detail: { name, props } })); // names only, never typed details
const items = Object.fromEntries(allItems(cfg).map((i) => [i.id, i]));
const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
form.addEventListener('submit', (e) => e.preventDefault());

// ---------- choices ----------
const sel = { qty: {}, elements: {}, run: {}, machining: { mode: 'none', n: 0 }, finishing: { mode: 'none', n: 0 }, raw: { mode: 'none', n: 0 }, material: 'metal', edm: false };
const rows = $$('[data-item]'), seen = new Set();
let q = computeQuote(cfg, sel);

// every −/+ stepper
$$('.qt-num').forEach((box) => {
  const inp = $('input', box), set = (v) => { inp.value = clampQty(v, 'elements' in inp.dataset ? 99 : cfg.maxQty); inp.dispatchEvent(new Event('qty', { bubbles: true })); };
  $('[data-dec]', box).addEventListener('click', () => set(+inp.value - 1));
  $('[data-inc]', box).addEventListener('click', () => set(+inp.value + 1));
  inp.addEventListener('focus', () => inp.select());
  inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); inp.dispatchEvent(new Event('qty', { bubbles: true })); });
  inp.addEventListener('blur', () => { if (inp.value === '') set(0); });
});

rows.forEach((r) => {
  const id = r.dataset.item, qty = $('[data-qty]', r), el = $('[data-elements]', r);
  r.addEventListener('qty', () => {
    const n = clampQty(qty.value, cfg.maxQty);
    if (n && !sel.qty[id]) {
      if (el && !+el.value) el.value = 1; // an ICP test measures at least one element
      if (!seen.has(id)) { seen.add(id); track('quote_test_added', { test: id }); }
    }
    sel.qty[id] = n; if (el) sel.elements[id] = clampQty(el.value, 99);
    render();
  });
  if (items[id].fatigue) r.addEventListener('input', (e) => {
    if (!['cycles', 'hz'].includes(e.target.dataset.f)) return;
    sel.run[id] = { cycles: $('[data-f="cycles"]', r).value, hz: $('[data-f="hz"]', r).value }; render();
  });
  $$('[data-opt]', r).forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true', box = b.closest('[data-choices]');
    if ('single' in box.dataset) $$('[data-opt]', box).forEach((x) => x.setAttribute('aria-pressed', 'false'));
    b.setAttribute('aria-pressed', on);
  }));
});

$$('[data-pick]').forEach((p) => {
  const s = sel[p.dataset.pick], n = $('[data-some-n]', p);
  $$('[data-mode]', p).forEach((b) => b.addEventListener('click', () => { s.mode = b.dataset.mode; if (s.mode === 'some' && !+n.value) { n.value = 1; s.n = 1; } render(); }));
  p.addEventListener('qty', () => { s.n = clampQty(n.value, cfg.maxQty); render(); });
});
$$('[data-mat]').forEach((b) => b.addEventListener('click', () => { sel.material = b.dataset.mat; $$('[data-mat]').forEach((x) => x.setAttribute('aria-pressed', x === b)); render(); }));
$('#q-edm').addEventListener('change', (e) => { sel.edm = e.target.checked; render(); });

// ---------- test tabs ----------
const tabs = $$('[data-tab]'), cats = $$('[data-cat]');
function openTab(id, focus) {
  tabs.forEach((t) => { const on = t.dataset.tab === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
  cats.forEach((c) => { c.hidden = c.dataset.cat !== id; });
}
$('.qt-tabs').hidden = false;
cats.forEach((c) => { c.setAttribute('role', 'tabpanel'); c.setAttribute('aria-labelledby', 'qtab-' + c.dataset.cat); c.removeAttribute('aria-label'); });
tabs.forEach((t, i) => {
  t.addEventListener('click', () => openTab(t.dataset.tab));
  t.addEventListener('keydown', (e) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (to === undefined) return;
    e.preventDefault(); openTab(tabs[(to + tabs.length) % tabs.length].dataset.tab, true);
  });
});
openTab(cats[0].dataset.cat); form.classList.add('is-ready');

// ---------- drawing ----------
const shown = new Map();
/** Count a dollar figure up or down to its new value. */
function roll(el, to) {
  const from = shown.get(el)?.v ?? 0; if (from === to && shown.has(el)) return;
  cancelAnimationFrame(shown.get(el)?.raf); const st = { v: to }; shown.set(el, st);
  if (still()) { el.textContent = money(to); return; }
  const t0 = performance.now(), D = 380;
  const tick = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / D)), e = 1 - (1 - k) ** 3; el.textContent = k < 1 ? money(Math.round(from + (to - from) * e)) : money(to); if (k < 1) st.raf = requestAnimationFrame(tick); };
  st.raf = requestAnimationFrame(tick);
}
const put = (el, text) => { cancelAnimationFrame(shown.get(el)?.raf); shown.delete(el); el.textContent = text; };
const slide = (el, open) => { if (el) { el.classList.toggle('is-open', open); el.inert = !open; } };

const picks = $('[data-picks]');
function drawPicks() {
  const want = [...q.prepLines.map((l) => ({ key: l.id, name: l.name, note: `${l.qty} × ${money(l.price)}`, total: l.total })),
    ...q.lines.flatMap((l) => [{ key: l.id, name: l.name, note: `${l.qty} × ${money(l.price)}`, total: l.total, remove: true },
      ...l.sub.map((s) => ({ key: `${l.id}:${s.kind}`, name: s.name, note: s.text, total: s.total, sub: true }))])];
  const old = Object.fromEntries([...picks.children].map((li) => [li.dataset.key, li]));
  want.forEach((w, i) => {
    let li = old[w.key]; delete old[w.key];
    if (!li) {
      li = document.createElement('li'); li.dataset.key = w.key; li.className = w.sub ? 'is-sub' : '';
      li.innerHTML = '<span class="qt-picks__n"><b></b><small></small></span><span class="qt-picks__v"></span>';
      if (w.remove) {
        const x = document.createElement('button'); x.type = 'button'; x.className = 'qt-picks__x'; x.textContent = '×'; x.setAttribute('aria-label', `Remove ${w.name}`);
        x.addEventListener('click', () => { const inp = $(`[data-item="${w.key}"] [data-qty]`); inp.value = 0; inp.dispatchEvent(new Event('qty', { bubbles: true })); $('.qt-sum__t').focus({ preventScroll: true }); });
        li.append(x);
      }
    }
    $('b', li).textContent = w.name; $('small', li).textContent = q.custom ? w.note.replace(/ × \$.*$/, '') : w.note; $('.qt-picks__v', li).textContent = q.custom ? 'To quote' : money(w.total);
    if (picks.children[i] !== li) picks.insertBefore(li, picks.children[i] || null);
  });
  Object.values(old).forEach((li) => li.remove());
}

function flags() {
  const out = [];
  if (q.custom) out.push(q.custom + ' Send this list and ASTRO will price it.');
  if (q.edm) out.push(cfg.custom.edmNote);
  if (q.usesLimited || !q.limitedActive) out.push(q.limitedActive ? cfg.limited.note : cfg.limited.endedNote);
  if (q.lines.some((l) => l.rate && !l.run)) out.push(`Fatigue covers the first ${cfg.fatigue.includedHours} hours per specimen. Add cycles and frequency to include longer runs.`);
  return out;
}

let sayTimer;
function render() {
  q = computeQuote(cfg, sel);
  const amount = (el, n) => (q.custom ? put(el, n ? 'To quote' : '') : n ? roll(el, n) : put(el, ''));
  rows.forEach((r) => {
    const l = q.lines.find((x) => x.id === r.dataset.item);
    r.classList.toggle('is-on', !!l); slide($('[data-more]', r), !!l);
    amount($('[data-line]', r), l ? l.total + l.sub.reduce((n, s) => n + s.total, 0) : 0);
    const run = $('[data-run]', r);
    if (run && l) {
      const h = l.run && l.run.hours.toLocaleString('en-US', { maximumFractionDigits: 1 });
      const t = !l.run ? `First ${cfg.fatigue.includedHours} hours included per specimen. Add cycles and frequency to price extra hours at ${money(l.rate)} each.`
        : l.run.extra ? `Run time ${h} hours. ${cfg.fatigue.includedHours} included, ${plural(l.run.extra, 'extra hour')} × ${money(l.rate)} = ${money(l.run.extra * l.rate)} per specimen.` : `Run time ${h} hours. Included in the price.`;
      if (run.textContent !== t) run.textContent = t;
    }
  });
  for (const c of cfg.categories) {
    const n = q.lines.filter((l) => items[l.id].category === c.id).length, b = $(`[data-tab="${c.id}"] [data-badge]`);
    b.hidden = !n; b.textContent = n; 
  }
  const pickView = (id, count, used, price, unit) => {
    const p = $(`[data-pick="${id}"]`), s = sel[id];
    $$('[data-mode]', p).forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === s.mode));
    $('[data-all]', p).textContent = count ? ` ${count.toLocaleString('en-US')}` : '';
    slide($('[data-some]', p), s.mode === 'some'); amount($('[data-pick-line]', p), used * price);
    p.classList.toggle('is-on', used > 0);
    $('[data-pick-of]', p).textContent = s.mode === 'some' ? `of ${plural(count, unit)}` : '';
  };
  pickView('machining', q.prepSpecimens, q.machined, cfg.prep.machining.price, 'specimen');
  pickView('finishing', q.prepSpecimens, q.finished, cfg.prep.finishing.price, 'specimen');
  pickView('raw', q.specimens, q.rawQty, cfg.rawData.price, 'specimen');
  $('[data-ready] small').textContent = q.prepSpecimens ? plural(q.ready, 'specimen') + ' arriving ready to test' : 'No machining needed';
  $$('[data-tier]').forEach((t) => t.classList.toggle('is-on', !q.custom && q.tier === t.dataset.tier));
  const fast = new Set(q.turnaround.map((t) => t.id));
  $$('[data-turn]').forEach((d) => d.classList.toggle('is-on', fast.has(d.dataset.turn)));
  $('[data-turn-note]').classList.toggle('is-on', q.machined > 0);

  drawPicks(); $('[data-empty]').hidden = !!q.lines.length;
  $$('.qt-math [data-m]').forEach((row) => {
    const k = row.dataset.m, dd = $('dd', row); if (k === 'hours' || k === 'raw') row.hidden = !q[k];
    if (q.custom) put(dd, k === 'total' ? 'Custom quote' : 'To quote'); else roll(dd, q[k]);
  });
  $('[data-m="fee"] dt').textContent = q.tier === 'percent' && !q.custom ? `Reporting fee (${cfg.reporting.percent}%)` : 'Reporting fee';
  const f = flags(), box = $('[data-flags]'); box.hidden = !f.some((t) => t !== cfg.limited.note) || !q.lines.length; box.replaceChildren(...f.filter((t) => t !== cfg.limited.note).map((t) => Object.assign(document.createElement('span'), { textContent: t })));
  $('[data-bar-total]', root).textContent = q.custom ? 'Custom quote' : money(q.total);
  clearTimeout(sayTimer); sayTimer = setTimeout(() => { $('[data-say]').textContent = q.lines.length ? (q.custom ? 'Custom quote' : `Total ${money(q.total)}`) : ''; }, 700);
}
form.addEventListener('focusin', () => form.classList.add('is-touched'), { once: true });

// after the limited-time rates end, say so everywhere they show
if (!q.limitedActive) { $$('[data-pill]').forEach((p) => { p.textContent = cfg.limited.endedPill; p.classList.add('is-ended'); }); $('[data-limited-note]', root).textContent = cfg.limited.endedNote; }

// ---------- what goes on the PDF and in the email ----------
const val = (id) => $(id).value.trim();
function details(id) {
  const r = $(`[data-item="${id}"]`);
  return [...$$('[data-choices]', r).map((c) => [c.dataset.choices, $$('[aria-pressed="true"]', c).map((b) => b.dataset.opt).join(', ')]),
    ...$$('[data-f]', r).map((i) => [i.dataset.label, i.value.trim()])].filter((x) => x[1]);
}
const collect = () => ({
  cfg, q, st: stamp(new Date(), cfg.timeZone, cfg.pdf.idPrefix), details, flags: flags(),
  materialType: cfg.custom.materials.find((m) => m.id === sel.material).label,
  material: val('#q-matl'), dims: val('#q-dims'), name: val('#q-name'), email: val('#q-email'), company: val('#q-co'), notes: val('#q-notes'), expedite: $('#q-fast').checked,
});

const msg = $('#q-msg'), say = (t, bad) => { msg.textContent = t; msg.classList.toggle('is-err', !!bad); };
form.addEventListener('input', (e) => { e.target.classList.remove('is-bad'); e.target.removeAttribute('aria-invalid'); if (msg.classList.contains('is-err')) say(cfg.approval); });
function ready() {
  if (!q.lines.length) { say('Add at least one test first.', 1); $('#qs-2').scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' }); return false; }
  if (q.needElements) { say(`Set the number of elements for ${items[q.needElements].name}.`, 1); openTab(items[q.needElements].category); $(`[data-elements="${q.needElements}"]`).focus(); return false; }
  const bad = ['#q-matl', '#q-dims', '#q-name', '#q-email', '#q-co'].map((s) => $(s)).filter((el) => {
    const ok = el.value.trim() && (el.id !== 'q-email' || EMAIL_RE.test(el.value.trim()));
    el.classList.toggle('is-bad', !ok); if (ok) el.removeAttribute('aria-invalid'); else el.setAttribute('aria-invalid', 'true'); return !ok;
  });
  if (bad.length) { say(bad.length === 1 && bad[0].id === 'q-email' && bad[0].value.trim() ? 'Check the email address.' : `Fill in: ${bad.map((b) => b.closest('label').querySelector('span').textContent.replace(' *', '').toLowerCase()).join(', ')}.`, 1); bad[0].focus(); return false; }
  return true;
}

let busy = false;
async function run(kind) {
  if (busy || !ready()) return; busy = true; say('Building your PDF…');
  try {
    const { buildPdf } = await import('./quote-pdf.js'), data = collect(), blob = await buildPdf(data), file = data.st.id + '.pdf';
    const { save, openSend } = await import('./quote-send.js');
    save(blob, file); track('quote_pdf_created', { method: kind });
    say(`Saved ${file} to your downloads.`);
    if (kind === 'submit') openSend(root.querySelector('[data-dialog]'), data, blob, file, track);
  } catch (e) { console.error(e); say(`The PDF could not be made. Email ${cfg.contactEmail} and ASTRO will quote it.`, 1); }
  busy = false;
}
$('#q-pdf').addEventListener('click', () => run('download'));
$('#q-send').addEventListener('click', () => run('submit'));

// ---------- small-screen total bar: shows while the form is on screen and the summary is not ----------
const bar = $('[data-bar]', root), vis = {};
const io = new IntersectionObserver((es) => { es.forEach((e) => { vis[e.target.className.includes('qt-sum') ? 'sum' : 'main'] = e.isIntersecting; }); bar.hidden = !(vis.main && !vis.sum); }, { rootMargin: '0px 0px -80px 0px' });
io.observe($('.qt-main')); io.observe($('.qt-sum'));

render();
