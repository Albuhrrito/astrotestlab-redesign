// Pure pricing logic for the instant quote. Mirrors the live astrotestlab.com tool exactly
// (see docs/quote-tool-spec.md §3). Used by the page and by tests/quote.test.mjs.

/** Money format used on screen and in the PDF: no decimals for whole numbers, otherwise exactly 2. */
export function fmt(n) {
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
}

/** Typing filter: strip every non-digit (live: inp.value.replace(/\D/g,'')). */
export const sanitizeTyping = (v) => String(v).replace(/\D/g, '');

/** Commit filter on blur and on the − / + buttons (live: clamp parseInt to 0..9999). */
export const clampQty = (v, max = 9999) => Math.max(0, Math.min(max, parseInt(v, 10) || 0));

/** Whether the year-end discount is active at time `now` (ms). */
export const promoActive = (config, now) => now < Date.parse(config.discount.endsAt);

export function nreFor(config, tests) {
  if (tests === 0 && config.nre.zeroWhenNoTests) return 0;
  for (const tier of config.nre.tiers) {
    if (tier.upTo === undefined || tests <= tier.upTo) {
      return tier.flat !== undefined ? tier.flat : tests * tier.percent / 100;
    }
  }
  return 0;
}

/**
 * @param config quote-config.json
 * @param qty    { [itemId]: raw quantity string or number } (unclamped: the live tool prices what is typed)
 * @param promo  boolean, from promoActive()
 */
export function computeQuote(config, qty, promo) {
  let tests = 0;
  const items = [];
  for (const g of config.groups) {
    for (const it of g.items) {
      const q = parseInt(qty[it.id], 10) || 0;
      const total = q * it.price;
      tests += total;
      if (q) items.push({ id: it.id, name: it.name, qty: q, price: it.price, total, params: it.params ? true : null });
    }
  }
  const fee = nreFor(config, tests);
  const d = config.discount;
  let disc = 0;
  if (promo) {
    const raw = tests * (d.percent / 100);
    disc = d.rounding === 'round' ? Math.round(raw) : raw;
  }
  return { tests, fee, disc, total: tests - disc + fee, items };
}

/** Page state before/after the promotion end date (headline, PO note, pills). */
export function promoView(config, promo) {
  const a = config.afterPromotion || {};
  return promo
    ? { headline: config.copy.headline, showPoNote: true, showPills: true, showDiscount: true, note: config.discount.noteActive }
    : { headline: a.headline || config.copy.headline, showPoNote: !a.hidePoNote, showPills: !a.hidePills, showDiscount: false, note: config.discount.noteExpired };
}

export const EMAIL_RE = /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/;

/** Pacific-time stamp and quote id, as in the live tool. */
export function stamp(date, timeZone = 'America/Los_Angeles', prefix = 'ASTRO-Q-') {
  const o = { timeZone };
  const d = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', ...o });
  const t = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short', ...o });
  const m = {};
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', ...o })
    .formatToParts(date).forEach((p) => { m[p.type] = p.value; });
  return { date: d, time: t, id: prefix + m.year + m.month + m.day + '-' + m.hour + m.minute + m.second, label: d + ', ' + t };
}
