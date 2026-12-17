// Regression suite: the rebuilt pricing must reproduce the live astrotestlab.com tool exactly.
// Expected values were recorded from the live page on 2026-12-16 (reference/quote-tool/quote_results.json).
// Run: node site/tests/quote.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fmt, sanitizeTyping, clampQty, promoActive, computeQuote, EMAIL_RE, stamp, promoView } from '../assets/js/quote-core.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(here, '../content/quote-config.json'), 'utf8'));
const ids = ['t-rt', 't-elev', 't-cryo', 'hcf', 'lcf', 'met'];

// [id, quantities, testing, nre, discount, total]  (live, promo active)
const LIVE = [
  ['V01', [0, 0, 0, 0, 0, 0], '$0', '$0', '$0', '$0'],
  ['V02', [1, 0, 0, 0, 0, 0], '$50', '$400', '$5', '$445'],
  ['V03', [10, 0, 0, 0, 0, 0], '$500', '$400', '$50', '$850'],
  ['V04', [3, 2, 1, 0, 0, 0], '$750', '$400', '$75', '$1,075'],
  ['V05', [0, 0, 0, 4, 2, 0], '$1,600', '$400', '$160', '$1,840'],
  ['V06', [0, 0, 0, 0, 0, 5], '$1,250', '$400', '$125', '$1,525'],
  ['V07', [12, 6, 6, 10, 10, 4], '$9,800', '$400', '$980', '$9,220'],
  ['V08', [0, 0, 0, 80, 0, 0], '$20,000', '$400', '$2,000', '$18,400'],
  ['V09', [1, 0, 0, 80, 0, 0], '$20,050', '$1,403.50', '$2,005', '$19,448.50'],
  ['V10', [0, 0, 100, 100, 0, 0], '$55,000', '$3,850', '$5,500', '$53,350'],
  ['V11', [0, 0, 0, 400, 0, 0], '$100,000', '$7,000', '$10,000', '$97,000'],
  ['V12', [1, 0, 0, 400, 0, 0], '$100,050', '$10,005', '$10,005', '$100,050'],
  ['V13', [9999, 9999, 9999, 9999, 9999, 9999], '$12,998,700', '$1,299,870', '$1,299,870', '$12,998,700'],
  ['V14', [3, 0, 0, 0, 67, 1], '$20,500', '$1,435', '$2,050', '$19,885'],
  ['V15', [0, 0, 1, 0, 0, 0], '$300', '$400', '$30', '$670'],
  ['V16', [0, 0, 0, 0, 1, 0], '$300', '$400', '$30', '$670'],
];

let pass = 0, fail = 0;
const check = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) { pass++; return; }
  fail++; console.error(`FAIL ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};
const q = (arr) => Object.fromEntries(ids.map((id, i) => [id, String(arr[i])]));

for (const [id, qty, t, n, d, tot] of LIVE) {
  const r = computeQuote(cfg, q(qty), true);
  check(`${id} promo on`, [fmt(r.tests), fmt(r.fee), r.disc ? fmt(r.disc) : '$0', fmt(r.total)], [t, n, d, tot]);
  const off = computeQuote(cfg, q(qty), false);
  const want = fmt(off.tests - 0 + off.fee);
  check(`${id} promo off`, [fmt(off.tests), fmt(off.fee), off.disc, fmt(off.total)], [t, n, 0, want]);
}

// typing and commit filters (live results)
const SAN = { '12abc': ['12', '12'], '-5': ['5', '5'], '10000': ['10000', '9999'], '007': ['007', '7'], '': ['', '0'], '3.7': ['37', '37'], ' 4 ': ['4', '4'], '1e3': ['13', '13'], '99999999': ['99999999', '9999'] };
for (const [inp, [afterInput, afterBlur]] of Object.entries(SAN)) {
  const typed = sanitizeTyping(inp);
  check(`sanitize ${JSON.stringify(inp)}`, [typed, String(clampQty(typed, cfg.maxQty))], [afterInput, afterBlur]);
}

// email rule (live results)
const EMAIL = { 'name@example': false, 'na me@example.com': false, 'name@@example.com': false, 'name@example.com,other@example.com': false, '<name@example.com>': false, 'name@example.c': true, 'x@y.z': true, 'name@example.com': true };
for (const [e, ok] of Object.entries(EMAIL)) check(`email ${e}`, EMAIL_RE.test(e), ok);

// promotion boundary (Pacific time)
check('promo 2026-12-31 23:59:58 PST', promoActive(cfg, Date.parse('2026-12-31T23:59:58-08:00')), true);
check('promo 2026-12-31 23:59:59 PST', promoActive(cfg, Date.parse('2026-12-31T23:59:59-08:00')), false);
check('promo 2027-01-01 00:00:00 PST', promoActive(cfg, Date.parse('2027-01-01T00:00:00-08:00')), false);

// stamp: Pacific time regardless of machine zone
const st = stamp(new Date('2026-12-17T01:48:18Z'));
check('stamp id', st.id, 'ASTRO-Q-20261216-174818');
check('stamp label', st.label, 'December 16, 2026, 5:48 PM PST');

// page state around the end date (Q4 default)
check('view during promo', promoView(cfg, true), { headline: 'Quote in 2026, save up to 50% off', showPoNote: true, showPills: true, showDiscount: true, note: cfg.discount.noteActive });
check('view after promo', promoView(cfg, false), { headline: 'Instant Quote', showPoNote: false, showPills: false, showDiscount: false, note: 'Additional fatigue hours are billed separately.' });

// rates as read from the live page source
check('rates', cfg.groups.flatMap((g) => g.items.map((i) => i.price)), [50, 150, 300, 250, 300, 250]);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
