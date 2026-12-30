// Pricing rules for the quote tool. Pure functions, shared by the page and tests/quote.test.mjs.
// Rates live in content/quote-config.json, which mirrors ASTRO's one-page pricing sheet.

export const money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
const cents = (n) => Math.round(n * 100) / 100;
export const clampQty = (v, max = 9999) => Math.max(0, Math.min(max, parseInt(v, 10) || 0));
export const EMAIL_RE = /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/;

/** Every test in the sheet as a flat list, with settings inherited from its group. */
export const allItems = (cfg) => cfg.categories.flatMap((c) => c.groups.flatMap((g) => g.items.map((i) => ({
  ...i, category: c.id, group: g.id, turn: g.turn, full: i.full || i.name,
  prep: i.prep ?? !!g.prep, limited: i.limited ?? !!g.limited,
}))));

/** "10,000,000", "1e7", "10^7", "10M" and "500k" all work. Returns NaN when it is not a number. */
export function parseNumber(v) {
  const s = String(v ?? '').trim().toLowerCase().replace(/[,\s_]/g, '').replace(/(cycles|hz)$/, '');
  if (!s) return NaN;
  let m = s.match(/^(?:(\d*\.?\d+)[x×*])?10\^(\d+)$/); if (m) return (m[1] ? +m[1] : 1) * 10 ** +m[2];
  m = s.match(/^(\d*\.?\d+)([km])$/); if (m) return +m[1] * (m[2] === 'k' ? 1e3 : 1e6);
  return /^\d*\.?\d+(e\+?\d+)?$/.test(s) ? Number(s) : NaN;
}

/** Run time in hours = cycles ÷ (Hz × 3,600). The first 24 hours are included per specimen. */
export function fatigueHours(cfg, cycles, hz) {
  const c = parseNumber(cycles), f = parseNumber(hz);
  if (!(c > 0) || !(f > 0)) return null;
  const hours = c / (f * 3600), over = Math.max(0, hours - cfg.fatigue.includedHours);
  return { hours, extra: cfg.fatigue.roundUpHours ? Math.ceil(over - 1e-9) : over };
}

/** Up to the threshold: flat. Over it: percent of the full subtotal. */
export function reportingFee(cfg, base) {
  if (!(base > 0)) return { fee: 0, tier: null };
  return base <= cfg.reporting.threshold ? { fee: cfg.reporting.flat, tier: 'flat' } : { fee: cents(base * cfg.reporting.percent / 100), tier: 'percent' };
}

/** { mode: 'none' | 'all' | 'some', n } against the number of specimens it can apply to. */
export const resolveCount = (sel, count) => (!sel || sel.mode === 'none' ? 0 : sel.mode === 'all' ? count : Math.min(clampQty(sel.n), count));

/**
 * @param input { qty: {id: n}, elements: {id: n}, run: {id: {cycles, hz}}, machining, finishing, raw, material, edm }
 */
export function computeQuote(cfg, input, now = Date.now()) {
  const lines = [], turn = new Set();
  let tests = 0, hours = 0, specimens = 0, prepSpecimens = 0, needElements = null;
  for (const it of allItems(cfg)) {
    const qty = clampQty(input.qty?.[it.id], cfg.maxQty); if (!qty) continue;
    const line = { id: it.id, name: it.full, qty, price: it.price, total: qty * it.price, limited: it.limited, group: it.group, sub: [] };
    tests += line.total; specimens += qty; if (it.prep) prepSpecimens += qty; turn.add(it.turn);
    if (it.perElement) {
      const n = clampQty(input.elements?.[it.id], 99); line.elements = n; if (!n) needElements ??= it.id;
      const t = qty * n * it.perElement; tests += t;
      if (n) line.sub.push({ kind: 'elements', name: it.elementName, text: `${n} × ${qty} × ${money(it.perElement)}`, qty: n * qty, price: it.perElement, total: t });
    }
    if (it.fatigue) {
      const r = fatigueHours(cfg, input.run?.[it.id]?.cycles, input.run?.[it.id]?.hz), rate = cfg.fatigue.rates[it.fatigue];
      line.run = r; line.rate = rate;
      if (r?.extra) { const t = cents(r.extra * qty * rate); hours += t; line.sub.push({ kind: 'hours', name: 'Extra fatigue hours', text: `${r.extra.toLocaleString('en-US')} hr × ${qty} × ${money(rate)}`, qty: r.extra * qty, price: rate, total: t }); }
    }
    lines.push(line);
  }
  const machined = resolveCount(input.machining, prepSpecimens), finished = resolveCount(input.finishing, prepSpecimens), rawQty = resolveCount(input.raw, specimens);
  const prepLines = [
    { id: 'machining', qty: machined, price: cfg.prep.machining.price, name: cfg.prep.machining.label },
    { id: 'finishing', qty: finished, price: cfg.prep.finishing.price, name: cfg.prep.finishing.label },
  ].filter((l) => l.qty).map((l) => ({ ...l, total: l.qty * l.price }));
  const prep = prepLines.reduce((n, l) => n + l.total, 0);
  const subtotal = prep + tests; // extra fatigue hours stay out of the fee base
  const { fee, tier } = reportingFee(cfg, lines.length ? subtotal : 0);
  const raw = rawQty * cfg.rawData.price;
  const mat = cfg.custom.materials.find((m) => m.id === input.material);
  return {
    lines, prepLines, specimens, prepSpecimens, machined, finished, ready: prepSpecimens - machined, rawQty,
    prep, tests, hours, subtotal, fee, tier, raw, total: cents(prep + tests + hours + fee + raw), needElements,
    turnaround: cfg.turnaround.order.filter((k) => turn.has(k)).map((k) => ({ id: k, ...cfg.turnaround[k] })),
    custom: mat?.custom || null, edm: !!input.edm,
    limitedActive: now <= Date.parse(cfg.limited.endsAt), usesLimited: lines.some((l) => l.limited),
  };
}

/** Pacific-time stamp and quote ID. */
export function stamp(date, timeZone = 'America/Los_Angeles', prefix = 'ASTRO-Q-') {
  const o = { timeZone }, m = {};
  const d = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', ...o });
  const t = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short', ...o });
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', ...o })
    .formatToParts(date).forEach((p) => { m[p.type] = p.value; });
  return { date: d, time: t, id: prefix + m.year + m.month + m.day + '-' + m.hour + m.minute + m.second, label: d + ', ' + t };
}
