// Lays the quote out as a letter-size PDF, in the browser. Loaded only when someone asks for a PDF.
import { money } from './quote-core.js';

// The PDF's built-in font covers Latin text. Spell out the few engineering symbols it lacks.
const MAP = { '−': '-', '–': '-', '—': '-', '≈': '~', '≤': '<=', '≥': '>=', 'σ': 'sigma', 'ε': 'epsilon', 'Δ': 'delta ', 'μ': 'µ', '“': '"', '”': '"', '‘': "'", '’': "'", '…': '...', '•': '-', '✓': '' };
export const safe = (s) => [...String(s ?? '').normalize('NFC')].map((c) => MAP[c] ?? (c.charCodeAt(0) <= 0xff ? c : '?')).join('');

let lib;
const load = (src) => (window.jspdf ? Promise.resolve() : lib ??= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { lib = null; no(new Error('jsPDF did not load')); }; document.head.append(s);
}));

export async function buildPdf(d) {
  const { cfg, q, st } = d;
  await load(cfg.pdf.library);
  const mark = (await import('./quote-wordmark.js')).default;
  const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter', compress: true });
  const W = 612, M = 48, R = W - M, END = 724, INK = [20, 20, 19], MUTE = [96, 95, 90], ACC = [214, 74, 0], RULE = [214, 211, 203];
  const X = { qty: 392, rate: 468, amt: R };
  let y = 0;
  const font = (size, bold, color = INK) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color); };
  const T = (t, x, yy, o) => doc.text(typeof t === 'string' || typeof t === 'number' ? safe(t) : t, x, yy, o);
  const right = { align: 'right' };
  const wrap = (t, w) => doc.splitTextToSize(safe(t), w);
  const rule = (yy, c = RULE, w = 0.7, x = M) => { doc.setDrawColor(...c); doc.setLineWidth(w); doc.line(x, yy, R, yy); };
  const cols = () => { font(8, true, MUTE); T('ITEM', M, y); T('QTY', X.qty, y, right); T('RATE', X.rate, y, right); T('AMOUNT', X.amt, y, right); rule(y + 6); y += 20; };
  let inTable = false;
  const page = (first) => {
    if (!first) doc.addPage();
    doc.addImage(mark, 'PNG', M, 36, first ? 140 : 90, first ? 33 : 21.2);
    font(first ? 13 : 9, true, ACC); T(q.custom ? 'CUSTOM QUOTE REQUEST' : 'QUOTE', R, 47, right);
    font(9, false, MUTE); T(st.id, R, 60, right); if (first) T(st.label, R, 72, right);
    y = first ? 88 : 72; rule(y, [255, 92, 0], 1.5); y += first ? 24 : 26;
    if (inTable) cols();
  };
  const need = (h) => { if (y + h > END) page(false); };
  page(true);

  // who and what
  const kv = (k, v, x, w) => { font(8, false, MUTE); T(k.toUpperCase(), x, y); font(10.5, true); const L = wrap(v || '-', w); doc.text(L, x, y + 13); return L.length * 13; };
  const pair = (a, b) => { const h = Math.max(kv(...a, M, 240), b ? kv(...b, 318, 240) : 0); y += h + 18; };
  pair(['Name', d.name], ['Company', d.company]); pair(['Email', d.email], ['Material type', d.materialType]); pair(['Material', d.material], ['Specimen dimensions', d.dims]);

  // itemised table
  const none = q.custom ? 'To quote' : null;
  const line = (name, qty, rate, amt, o = {}) => {
    font(10.5, o.bold); const L = wrap(name, X.qty - 40 - M - (o.in || 0)); need(L.length * 13 + 4 + (o.keep || 0));
    font(10.5, o.bold, o.sub ? MUTE : INK); doc.text(L, M + (o.in || 0), y);
    if (qty !== '') T(Number(qty).toLocaleString('en-US'), X.qty, y, right); if (rate !== '') T(none || rate, X.rate, y, right); T(none || money(amt), X.amt, y, right); y += L.length * 13 + 3;
  };
  const group = (t) => { need(46); y += 4; font(9, true, ACC); T(t.toUpperCase(), M, y); y += 16; };
  y += 2; cols(); inTable = true;
  group('1  Prep');
  if (q.ready || !q.prepSpecimens) line(cfg.prep.ready.label, q.prepSpecimens ? q.ready : '', '', 0);
  q.prepLines.forEach((l) => line(l.name, l.qty, money(l.price), l.total));
  group('2  Tests');
  q.lines.forEach((l) => {
    const det = d.details(l.id).map((x) => x.join(': ')).join('  |  ');
    font(9, false, MUTE); const D = det ? wrap(det, R - M - 12) : [];
    line(l.name, l.qty, money(l.price), l.total, { keep: D.length * 11 });
    if (D.length) { font(9, false, MUTE); doc.text(D, M + 12, y - 1); y += D.length * 11 + 3; }
    if (l.rate) { font(9, false, MUTE); need(14); T(l.run ? `Run time ${l.run.hours.toLocaleString('en-US', { maximumFractionDigits: 1 })} hours per specimen, first ${cfg.fatigue.includedHours} included` : `First ${cfg.fatigue.includedHours} hours included per specimen. Longer runs are not in this total.`, M + 12, y - 1); y += 14; }
    l.sub.forEach((s) => line(s.kind === 'hours' ? 'Extra fatigue hours' : `${s.name}, ${l.elements} per specimen`, s.qty, money(s.price) + (s.kind === 'hours' ? ' / hr' : ''), s.total, { in: 12, sub: true }));
  });
  group('3  Eng. + reporting');
  line(q.tier === 'percent' ? `${cfg.reporting.label}, ${cfg.reporting.percent}% of ${none ? 'subtotal' : money(q.subtotal)}` : cfg.reporting.label, '', '', q.fee);
  if (q.rawQty) line('Raw data', q.rawQty, money(cfg.rawData.price), q.raw);
  inTable = false;

  // totals
  const sums = [['Prep', q.prep], ['Tests', q.tests], ...(q.hours ? [['Extra fatigue hours', q.hours]] : []), ['Reporting fee', q.fee], ...(q.raw ? [['Raw data', q.raw]] : [])];
  need(sums.length * 15 + 54); y += 4; rule(y); y += 18;
  sums.forEach(([k, v]) => { font(10, false, MUTE); T(k, 318, y); font(10, false); T(none || money(v), R, y, right); y += 15; });
  doc.setFillColor(255, 92, 0); doc.rect(318, y - 4, R - 318, 1.5, 'F'); y += 17; font(15, true); T('Total', 318, y); T(q.custom ? 'Custom quote' : money(q.total), R, y, right); y += 26;

  // turnaround
  const head = (t, h) => { need(h); font(9, true, ACC); T(t.toUpperCase(), M, y); y += 15; };
  head('4  Turnaround', 30 + q.turnaround.length * 14);
  q.turnaround.forEach((t) => { font(10, false); T(t.label, M, y); font(10, true); T(t.time, 220, y); y += 14; });
  const para = (t) => { font(9.5, false); const L = wrap(t, R - M); need(L.length * 12.5 + 4); doc.text(L, M, y); y += L.length * 12.5 + 4; };
  y += 2; para(q.machined ? 'Days are business days. ' + cfg.turnaround.machined : 'Days are business days.');
  if (d.expedite) para('Faster turnaround requested. ' + cfg.turnaround.expediteNote);
  if (d.notes) { y += 8; head('Customer notes', 40); d.notes.split(/\r?\n/).forEach((l) => (l.trim() ? para(l) : (y += 6))); }
  y += 8; head('Notes', 40);
  [...d.flags, cfg.approval + ' Send any drawings with this quote to ' + cfg.contactEmail + '.', cfg.reporting.combine].forEach(para);

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); rule(744); font(8.5, false, MUTE); T(cfg.pdf.footer, M, 758); T(`Page ${i} of ${n}`, R, 758, right); }
  doc.setProperties({ title: `ASTRO quote ${st.id}`, author: 'ASTRO', subject: 'Testing quote' });
  return doc.output('blob');
}
