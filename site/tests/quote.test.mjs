// The quote tool against ASTRO's pricing sheet (limited-time rates through Jan 29, 2027).
// SHEET is typed from the sheet itself, separately from quote-config.json, so a wrong edit to the config fails here.
// Run: npm test
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { allItems, computeQuote, fatigueHours, parseNumber, reportingFee, clampQty, money, EMAIL_RE, stamp } from '../assets/js/quote-core.js';

const cfg = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../content/quote-config.json'), 'utf8'));
let pass = 0, fail = 0;
const eq = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) pass++; else { fail++; console.log(`FAIL ${name}: got ${a}, want ${b}`); } };
const NOW = Date.parse('2027-01-05T12:00:00-08:00');
const q = (input) => computeQuote(cfg, input, NOW);
const all = { mode: 'all' }, some = (n) => ({ mode: 'some', n });

const SHEET = { // id: [price, limited-time]
  't-rt': [50, 1], 't-elev': [150, 1], 't-cryo': [300, 1],
  comp: [50, 0], bend: [50, 0], 'charpy-rt': [50, 0], 'charpy-cryo': [175, 0], hard: [50, 0], micro: [200, 0],
  'hcf-rt': [250, 1], 'hcf-elev': [525, 0], 'hcf-cryo': [600, 0], 'lcf-rt': [300, 1], 'lcf-elev': [825, 0], 'lcf-cryo': [935, 0],
  met: [250, 1], sem: [300, 0], arch: [90, 0],
  'leco-cs': [125, 0], 'leco-on': [125, 0], 'leco-h': [125, 0], 'leco-all': [350, 0], icp: [215, 0], icpms: [340, 0],
  psd: [385, 0], sieve: [295, 0], flow: [220, 0], appd: [220, 0],
};
const items = allItems(cfg);
eq('same tests as the sheet', items.map((i) => i.id).sort(), Object.keys(SHEET).sort());
for (const it of items) {
  eq(`${it.id} price`, it.price, SHEET[it.id][0]); eq(`${it.id} limited-time`, it.limited, !!SHEET[it.id][1]);
  const r = q({ qty: { [it.id]: 3 } }); eq(`${it.id} × 3`, r.tests, 3 * SHEET[it.id][0]); eq(`${it.id} × 3 total`, r.total, 3 * SHEET[it.id][0] + 400);
}
eq('machining, finishing, raw data', [cfg.prep.ready.price, cfg.prep.machining.price, cfg.prep.finishing.price, cfg.rawData.price], [0, 85, 50, 15]);
eq('per element', [items.find((i) => i.id === 'icp').perElement, items.find((i) => i.id === 'icpms').perElement], [25, 25]);

// empty
eq('empty quote', [q({}).total, q({}).fee], [0, 0]);
eq('prep choice alone costs nothing', q({ machining: all, finishing: all, raw: all }).total, 0);

// prep per specimen
let r = q({ qty: { 't-rt': 6, met: 2 }, machining: all, finishing: some(2), raw: all });
eq('prep applies to mechanical specimens only', [r.prepSpecimens, r.specimens, r.machined, r.ready], [6, 8, 6, 0]);
eq('prep amount', r.prep, 6 * 85 + 2 * 50); eq('raw data', r.raw, 8 * 15);
eq('worked total', r.total, 610 + (300 + 500) + 400 + 120);
eq('some is capped at the specimens available', q({ qty: { 't-rt': 2 }, machining: some(9) }).machined, 2);
eq('hardness includes prep', q({ qty: { hard: 4, micro: 1 }, machining: all }).prep, 0);

// reporting fee
eq('fee at exactly $10,000', reportingFee(cfg, 10000), { fee: 400, tier: 'flat' });
eq('fee just over', reportingFee(cfg, 10050), { fee: 703.5, tier: 'percent' });
eq('fee uses prep + tests', q({ qty: { 't-rt': 100 }, machining: all }).fee, 945);
eq('raw data is not in the fee base', q({ qty: { 't-rt': 200 }, raw: all }).fee, 400);

// fatigue: hours = cycles ÷ (Hz × 3,600), first 24 included
eq('10^7 at 30 Hz', fatigueHours(cfg, '1e7', '30').extra, Math.ceil(1e7 / (30 * 3600) - 24));
eq('exactly 24 hours', fatigueHours(cfg, 24 * 3600 * 10, 10).extra, 0);
eq('under 24 hours', fatigueHours(cfg, 100000, 30).extra, 0);
eq('no inputs', [fatigueHours(cfg, '', 30), fatigueHours(cfg, 1e6, 0)], [null, null]);
r = q({ qty: { 'hcf-rt': 4 }, run: { 'hcf-rt': { cycles: '10,000,000', hz: '30' } } });
eq('room temp hours at $20', r.hours, 69 * 4 * 20); eq('hours stay out of the fee base', [r.subtotal, r.fee], [1000, 400]); eq('hours are in the total', r.total, 1000 + 5520 + 400);
eq('elevated hours at $25', q({ qty: { 'lcf-elev': 1 }, run: { 'lcf-elev': { cycles: 10 * 3600 * 34, hz: 10 } } }).hours, 250);
eq('cryogenic hours at $25', q({ qty: { 'hcf-cryo': 2 }, run: { 'hcf-cryo': { cycles: 10 * 3600 * 25, hz: 10 } } }).hours, 50);
r = q({ qty: { 'hcf-rt': 40 }, run: { 'hcf-rt': { cycles: 1e7, hz: 30 } } });
eq('large hours do not trigger 7%', [r.subtotal, r.tier], [10000, 'flat']);

// ICP
r = q({ qty: { icp: 2, icpms: 1 }, elements: { icp: 5, icpms: 10 } });
eq('ICP per element per specimen', r.tests, 2 * 215 + 2 * 5 * 25 + 340 + 10 * 25); eq('elements missing is flagged', q({ qty: { icp: 1 } }).needElements, 'icp'); eq('elements present', r.needElements, null);

// custom, turnaround, dates
eq('refractory is custom', !!q({ qty: { 't-rt': 1 }, material: 'refractory' }).custom, true); eq('polymer is custom', !!q({ material: 'nonmetal' }).custom, true); eq('metal is not', q({ material: 'metal' }).custom, null);
eq('turnaround', q({ qty: { 't-rt': 1, comp: 1, met: 1, icp: 1, psd: 1, 'hcf-rt': 1 } }).turnaround.map((t) => t.time), ['48 hr', '72 hr', '7–10 days', '7–10 days', '7–10 days', 'By run time']);
const lim = (d) => computeQuote(cfg, { qty: { 't-rt': 1 } }, Date.parse(d)).limitedActive;
eq('limited rates end after Jan 29, 2027 Pacific', [lim('2027-01-29T23:59:00-08:00'), lim('2027-01-30T00:00:00-08:00')], [true, false]);

// a large mixed order, worked by hand
r = q({ qty: { 't-rt': 12, 't-elev': 6, 't-cryo': 6, 'charpy-cryo': 9, 'hcf-rt': 10, 'lcf-cryo': 3, met: 4, 'leco-all': 2, icp: 2, psd: 1 }, elements: { icp: 8 }, machining: some(30), finishing: some(13), raw: some(46), run: { 'hcf-rt': { cycles: '10M', hz: 50 } } });
const prep = 30 * 85 + 13 * 50, tests = 600 + 900 + 1800 + 1575 + 2500 + 2805 + 1000 + 700 + 430 + 400 + 385, hrs = Math.ceil(1e7 / 180000 - 24) * 10 * 20;
eq('mixed order', [r.prep, r.tests, r.hours, r.fee, r.raw, r.total], [prep, tests, hrs, Math.round((prep + tests) * 7) / 100, 690, Math.round((prep + tests + hrs + (prep + tests) * 0.07 + 690) * 100) / 100]);

// inputs and formatting
eq('numbers', ['1e7', '10^7', '2x10^6', '10,000', '5M', '500k', '0.5 Hz', '30Hz'].map(parseNumber), [1e7, 1e7, 2e6, 10000, 5e6, 5e5, 0.5, 30]);
eq('not numbers', ['', 'abc', '-5', '1..2'].map((v) => Number.isNaN(parseNumber(v))), [true, true, true, true]);
eq('quantities', [clampQty('12'), clampQty(-3), clampQty('x'), clampQty(1e9)], [12, 0, 0, 9999]);
eq('money', [money(1234), money(703.5), money(0)], ['$1,234', '$703.50', '$0']);
eq('email check', ['a@b.co', 'a@b', 'a b@c.co'].map((e) => EMAIL_RE.test(e)), [true, false, false]);
eq('quote ID', stamp(new Date('2027-01-05T20:03:04Z')).id, 'ASTRO-Q-20270105-120304');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
