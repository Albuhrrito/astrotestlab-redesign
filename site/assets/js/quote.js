// Instant quote UI. Same steps, rules, messages and PDF as the live tool; config in content/quote-config.json.
import { fmt, sanitizeTyping, clampQty, promoActive, computeQuote, EMAIL_RE, stamp, promoView } from './quote-core.js';

const cfg = JSON.parse(document.getElementById('quote-config').textContent);
const form = document.querySelector('[data-quote]');
form.addEventListener('submit', (e) => e.preventDefault()); // never put quote details in the address bar
const C = cfg.copy, TO = cfg.contactEmail;
const $ = (s) => form.querySelector(s);
const tpl = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const promo = promoActive(cfg, Date.now()); // evaluated once at load, as live
const openedAt = Date.now();

const rows = [...form.querySelectorAll('[data-item]')];
const qtyOf = () => Object.fromEntries(rows.map((r) => [r.dataset.item, r.querySelector('[data-qty]').value]));
let state = computeQuote(cfg, qtyOf(), promo);

const view = promoView(cfg, promo);
if (!promo) {
  $('#q-discrow').hidden = true;
  $('#q-discnote').textContent = view.note;
  const h = document.getElementById('q-title'); if (h) h.textContent = view.headline;
  if (!view.showPoNote) document.querySelectorAll('[data-po-note]').forEach((el) => { el.hidden = true; });
  if (!view.showPills) form.querySelectorAll('.q-pill').forEach((el) => { el.hidden = true; });
}

// Analytics hook: event names only, never what the visitor typed (see analytics.js).
const track = (name, props) => window.dispatchEvent(new CustomEvent('astro:track', { detail: { name, props } }));
const seen = new Set();

function calc() {
  state = computeQuote(cfg, qtyOf(), promo);
  state.items.forEach((it) => { if (!seen.has(it.id)) { seen.add(it.id); track('quote_test_added', { test: it.id }); } });
  rows.forEach((r) => {
    const item = cfg.groups.flatMap((g) => g.items).find((i) => i.id === r.dataset.item);
    const q = parseInt(r.querySelector('[data-qty]').value, 10) || 0;
    r.querySelector('[data-line]').textContent = fmt(q * item.price);
  });
  $('#q-tests').textContent = fmt(state.tests);
  $('#q-fee').textContent = fmt(state.fee);
  $('#q-disc').textContent = state.disc ? '−' + fmt(state.disc) : fmt(0);
  $('#q-total').textContent = fmt(state.total);
}

rows.forEach((r) => {
  const inp = r.querySelector('[data-qty]');
  const set = (v) => { inp.value = clampQty(v, cfg.maxQty); calc(); };
  r.querySelector('[data-dec]').addEventListener('click', () => set(+inp.value - 1));
  r.querySelector('[data-inc]').addEventListener('click', () => set(+inp.value + 1));
  inp.addEventListener('input', () => { inp.value = sanitizeTyping(inp.value); calc(); });
  inp.addEventListener('blur', () => set(inp.value));
});

const msg = $('#q-msg');
const say = (t, err) => { msg.textContent = t; msg.classList.toggle('is-err', !!err); };
const val = (id) => $(id).value.trim();

const shareBtn = $('#q-share'), pdfBtn = $('#q-pdf'), mailBtn = $('#q-mail');
let shareSupported = false;
try { shareSupported = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File(['%PDF-'], 'quote.pdf', { type: 'application/pdf' })] })); } catch (e) { /* unsupported */ }
const hint = tpl(shareSupported ? C.msgHintShare : C.msgHintDownload, { to: TO });
say(hint + C.msgApproval);

form.addEventListener('input', (e) => {
  if (e.target.classList.contains('q-in')) { e.target.classList.remove('is-bad'); e.target.removeAttribute('aria-invalid'); calc(); }
  if (msg.classList.contains('is-err') && !form.querySelector('.is-bad')) say(hint);
});

function validate() {
  calc();
  if (!state.tests) { say(C.msgNoTests, 1); return false; }
  const bad = [];
  ['#q-matl', '#q-dims', '#q-name', '#q-email', '#q-co'].forEach((id) => {
    const el = $(id), v = el.value.trim();
    const ok = v && (id !== '#q-email' || (el.validity.valid && EMAIL_RE.test(v)));
    el.classList.toggle('is-bad', !ok);
    if (!ok) { el.setAttribute('aria-invalid', 'true'); bad.push(el); } else el.removeAttribute('aria-invalid');
  });
  if (bad.length) { say(C.msgFields, 1); bad[0].focus(); return false; }
  return true;
}

function params(id) {
  const box = form.querySelector(`[data-params="${id}"]`);
  return box ? [...box.querySelectorAll('input')].map((x) => [x.dataset.param, x.value.trim() || '-']) : null;
}

let pdfPromise = null;
function loadPdf() {
  if (window.jspdf) return Promise.resolve();
  if (pdfPromise) return pdfPromise;
  pdfPromise = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = cfg.pdf.library; if (cfg.pdf.integrity) { s.integrity = cfg.pdf.integrity; s.crossOrigin = 'anonymous'; }
    s.onload = res; s.onerror = () => { pdfPromise = null; rej(new Error('pdf')); };
    document.head.appendChild(s);
  });
  return pdfPromise;
}

async function makePdf(st) {
  const wordmark = (await import('./quote-wordmark.js')).default;
  const J = window.jspdf.jsPDF, doc = new J({ unit: 'pt', format: 'letter' }), W = 612, M = 48, ink = [20, 20, 19], mute = [107, 106, 101], acc = [255, 92, 0];
  let y = 56;
  const T = (t, x, yy, o) => doc.text(String(t), x, yy, o);
  doc.addImage(wordmark, 'PNG', M, 34, 140, 33);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...acc); T(cfg.pdf.title, W - M, y - 14, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setTextColor(...mute); doc.setFontSize(9.5);
  T('Generated ' + st.label, W - M, y, { align: 'right' }); T('Quote ID ' + st.id, W - M, y + 13, { align: 'right' });
  y += 30; doc.setDrawColor(255, 92, 0); doc.setLineWidth(1.5); doc.line(M, y, W - M, y); y += 24;
  const kv = (k, v, x, yy) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...mute); T(k.toUpperCase(), x, yy); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...ink); T(doc.splitTextToSize(v || '-', 230), x, yy + 14); };
  kv('Name', val('#q-name'), M, y); kv('Email', val('#q-email'), M + 270, y); y += 44;
  kv('Company', val('#q-co'), M, y); kv('Prep', cfg.prep.label, M + 270, y); y += 44;
  kv('Material', val('#q-matl'), M, y); kv('Specimen dimensions', val('#q-dims'), M + 270, y); y += 52;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...mute);
  T('TEST', M, y); T('QTY', 350, y, { align: 'right' }); T('PRICE', 430, y, { align: 'right' }); T('AMOUNT', W - M, y, { align: 'right' }); y += 6;
  doc.setDrawColor(200, 198, 190); doc.setLineWidth(0.7); doc.line(M, y, W - M, y); y += 17;
  state.items.forEach((it) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(...ink);
    T(it.name, M, y); T(it.qty, 350, y, { align: 'right' }); T(fmt(it.price), 430, y, { align: 'right' }); T(fmt(it.total), W - M, y, { align: 'right' }); y += 15;
    const p = it.params ? params(it.id) : null;
    if (p) { doc.setFontSize(9.5); doc.setTextColor(...mute); T(p.map((x) => x[0] + ': ' + x[1]).join('     '), M + 12, y); y += 15; }
    y += 3;
  });
  y += 2; doc.line(M, y, W - M, y); y += 18;
  const row = (k, v, b, c) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(b ? 13 : 11); doc.setTextColor(...(c || ink)); T(k, 285, y, { align: 'left' }); T(v, W - M, y, { align: 'right' }); y += b ? 20 : 16; };
  row(C.testingRow, fmt(state.tests));
  row(cfg.nre.label, fmt(state.fee));
  if (state.disc) row(cfg.discount.label, '-' + fmt(state.disc), 0, acc);
  y += 2; doc.line(285, y - 8, W - M, y - 8); y += 6; row(C.totalRow, fmt(state.total), 1);
  y += 16; doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...ink);
  const notes = [...cfg.pdf.notes]; if (state.disc) notes.push(cfg.discount.pdfNote);
  notes.forEach((n) => { const w = doc.splitTextToSize(n, W - 2 * M); T(w, M, y); y += w.length * 13 + 4; });
  doc.setFontSize(9); doc.setTextColor(...mute); T(cfg.pdf.footer, M, 756);
  return doc;
}

function mailtoFor(st) {
  const lines = [
    `Quote ID: ${st.id}`, `Generated: ${st.label}`, '',
    `Name: ${val('#q-name')}`, `Email: ${val('#q-email')}`, `Company: ${val('#q-co')}`,
    `Prep: ${cfg.prep.label}`, `Material: ${val('#q-matl')}`, `Specimen dimensions: ${val('#q-dims')}`, '',
    ...state.items.flatMap((it) => {
      const p = it.params ? params(it.id) : null;
      return [`${it.name}: ${it.qty} × ${fmt(it.price)} = ${fmt(it.total)}`, ...(p ? ['  ' + p.map((x) => x[0] + ': ' + x[1]).join(', ')] : [])];
    }), '',
    `${C.testingRow}: ${fmt(state.tests)}`, `${cfg.nre.label}: ${fmt(state.fee)}`,
    ...(state.disc ? [`${cfg.discount.label}: -${fmt(state.disc)}`] : []), `${C.totalRow}: ${fmt(state.total)}`, '',
    `PDF: ${st.id}.pdf (attached)`,
  ];
  return `mailto:${TO}?subject=${encodeURIComponent(tpl(cfg.submission.mailtoSubject, { id: st.id }))}&body=${encodeURIComponent(lines.join('\n'))}`;
}

let lastPdfUrl = null;
function confirmState(st) {
  let box = form.querySelector('.q-done');
  if (!box) { box = document.createElement('div'); box.className = 'q-done'; box.setAttribute('tabindex', '-1'); msg.after(box); }
  box.innerHTML = '';
  const h = document.createElement('strong'); h.textContent = st.id;
  const p = document.createElement('span'); p.textContent = `${C.totalRow} ${fmt(state.total)}.${C.msgApproval}`;
  box.append(h, p);
  if (lastPdfUrl) { const a = document.createElement('a'); a.href = lastPdfUrl; a.download = st.id + '.pdf'; a.className = 'link-arrow'; a.textContent = C.pdfButton; box.append(document.createElement('br'), a); }
}

pdfBtn.addEventListener('click', () => {
  if (!validate()) return;
  say(C.msgBuilding);
  loadPdf().then(async () => {
    const st = stamp(new Date(), cfg.timeZone, cfg.pdf.idPrefix);
    const doc = await makePdf(st);
    if (lastPdfUrl) URL.revokeObjectURL(lastPdfUrl);
    lastPdfUrl = URL.createObjectURL(doc.output('blob'));
    doc.save(st.id + '.pdf');
    say(tpl(C.msgSaved, { stamp: st.label }));
    if (cfg.submission.mailtoFallback) { mailBtn.href = mailtoFor(st); mailBtn.hidden = false; mailBtn.title = C.mailtoNote; }
    confirmState(st); track('quote_pdf_created', { method: 'download' });
  }).catch(() => say(C.msgPdfError, 1));
});

if (shareSupported) {
  shareBtn.hidden = false;
  shareBtn.addEventListener('click', async () => {
    if (!validate()) return;
    try {
      await loadPdf(); if (!validate()) return;
      const st = stamp(new Date(), cfg.timeZone, cfg.pdf.idPrefix);
      const file = new File([(await makePdf(st)).output('blob')], st.id + '.pdf', { type: 'application/pdf' });
      say(tpl(C.msgShareInstruct, { to: TO }));
      await navigator.share({ files: [file], title: tpl(cfg.pdf.shareTitle, { id: st.id }) });
      confirmState(st); track('quote_pdf_created', { method: 'share' });
    } catch (e) { say(tpl(C.msgShareFail, { to: TO })); }
  });
}
mailBtn.addEventListener('click', () => track('quote_email_opened'));

// Optional hand-off to a form service or serverless function (Q2). Off by default: mode "share-pdf".
if (cfg.submission.mode === 'form-endpoint' && cfg.submission.endpoint) {
  const hp = document.createElement('input'); hp.type = 'text'; hp.name = 'company_website'; hp.tabIndex = -1; hp.autocomplete = 'off'; hp.className = 'sr-only'; hp.setAttribute('aria-hidden', 'true');
  form.appendChild(hp);
  shareBtn.hidden = false;
  shareBtn.addEventListener('click', async (e) => {
    e.stopImmediatePropagation();
    if (!validate()) return;
    if (hp.value || Date.now() - openedAt < 3000) { say(tpl(C.msgShareFail, { to: TO }), 1); return; }
    const st = stamp(new Date(), cfg.timeZone, cfg.pdf.idPrefix);
    try {
      const r = await fetch(cfg.submission.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: st.id, generated: st.label, name: val('#q-name'), email: val('#q-email'), company: val('#q-co'), material: val('#q-matl'), dimensions: val('#q-dims'), items: state.items.map((it) => ({ ...it, params: it.params ? params(it.id) : null })), testing: state.tests, nre: state.fee, discount: state.disc, total: state.total }) });
      if (!r.ok) throw new Error(String(r.status));
      confirmState(st); say(tpl(C.msgSaved, { stamp: st.label }));
    } catch (err) { say(tpl(C.msgShareFail, { to: TO }), 1); }
  }, true);
}

calc();
