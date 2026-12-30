// Turns the raw rows from /api/stats into the names, totals and series the page draws.
const TZ = 'America/Los_Angeles';
const PAGES = {
  astro: { '/': 'Home', '/deployable-lab': 'Deployable Lab', '/testing-services': 'Testing Services', '/quick-turn-am': 'Quick Turn Printing', '/why-astro': 'Why ASTRO?', '/instant-quote': 'Instant Quote', '/supplier-terms': 'Supplier Terms', '/privacy': 'Privacy' },
  chill: { '/': 'Catalog', '/why-astro': 'Why ASTRO' },
};
const PARTS = { 'cold-plates': 'Cold plates', 'quick-disconnects': 'Quick disconnects', 'coolant-distribution': 'Coolant distribution', power: 'Power connectors', racks: 'Racks' };
const TESTS = {
  't-rt': 'Tensile, room temp', 't-elev': 'Tensile, elevated temp', 't-cryo': 'Tensile, cryogenic', comp: 'Compression', bend: 'Bend and flexural', 'charpy-rt': 'Charpy, room temp', 'charpy-cryo': 'Charpy, cryogenic',
  hard: 'Hardness', micro: 'Microhardness', 'hcf-rt': 'HCF, room temp', 'hcf-elev': 'HCF, elevated temp', 'hcf-cryo': 'HCF, cryogenic', 'lcf-rt': 'LCF, room temp', 'lcf-elev': 'LCF, elevated temp', 'lcf-cryo': 'LCF, cryogenic',
  met: 'Metallography', sem: 'SEM', arch: 'Archimedes density', 'leco-cs': 'LECO C+S', 'leco-on': 'LECO O+N', 'leco-h': 'LECO H', 'leco-all': 'LECO C, S, O, N + H', icp: 'ICP', icpms: 'ICP + ICP-MS', psd: 'Particle size', sieve: 'Sieve analysis', flow: 'Flow', appd: 'Apparent density',
};
// act: true marks the actions that matter to the business; the rest is browsing.
const OUTCOMES = {
  astro: { quote: ['Made a quote', true], email: ['Clicked to email', true], price: ['Priced a test', true], other_site: ['Went to CHILL', true], more: ['Read more pages'], one: ['Read one page'] },
  chill: { email: ['Opened an email', true], spec: ['Opened a spec PDF', true], model: ['Used a 3D model', true], form: ['Went to the contact form', true], other_site: ['Went to the ASTRO site', true], more: ['Read more pages'], one: ['Read one page'] },
};
const HOSTS = { astro: 'astrotestlab.com', chill: 'astrocoolinglab.com' };

const day = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const COUNTRY = new Intl.DisplayNames('en', { type: 'region' });
const num = (x) => Number(x) || 0;
const title = (s) => s.replace(/^\/|\.html$|\/$/g, '').replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase()) || 'Home';
export const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const longDay = (d, o = {}) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', ...o });
export const hourName = (h) => (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
export const duration = (s) => (s == null ? '–' : s < 60 ? Math.round(s) + ' sec' : s < 3600 ? Math.round(s / 60) + ' min' : 'Over 1 hr');

const clean = (p) => { p = (p || '/').replace(/\.html$/, '').replace(/\/index$/, '/'); return p.length > 1 ? p.replace(/\/$/, '') : p; };
function sourceName(site, s) {
  s = (s || '').replace(/^www\./, '').toLowerCase();
  if (!s || s === '$direct' || s === HOSTS[site]) return 'Typed or saved link';
  if (site === 'astro' && s === HOSTS.chill) return 'CHILL site';
  if (site === 'chill' && s === HOSTS.astro) return 'ASTRO site';
  if (/(^|\.)google\./.test(s)) return 'Google'; if (/bing\.com$/.test(s)) return 'Bing'; if (/duckduckgo/.test(s)) return 'DuckDuckGo';
  if (/linkedin|lnkd\.in/.test(s)) return 'LinkedIn'; if (/chatgpt|openai/.test(s)) return 'ChatGPT'; if (/claude\.ai/.test(s)) return 'Claude'; if (/perplexity/.test(s)) return 'Perplexity';
  if (/outlook|office|teams\.microsoft/.test(s)) return 'Outlook or Teams'; if (/mail\.google/.test(s)) return 'Gmail';
  if (/^(t\.co|x\.com|twitter\.com)$/.test(s)) return 'X'; if (/facebook|instagram/.test(s)) return 'Meta';
  return s;
}
const sum = (rows, f) => rows.reduce((t, r) => t + f(r), 0);
/** Adds up rows by name, keeps the biggest few and folds the rest into "Other". */
function group(rows, name, value, keep) {
  const m = new Map(); for (const r of rows) m.set(name(r), (m.get(name(r)) || 0) + value(r));
  const all = [...m].map(([n, v]) => ({ name: n, n: v })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  if (!keep || all.length <= keep) return all;
  return [...all.slice(0, keep - 1), { name: 'Other', n: sum(all.slice(keep - 1), (x) => x.n) }];
}

export function build(raw) {
  const { site, days } = raw, today = new Date(), byDay = new Map(raw.daily.map((r) => [r.d, r]));
  const row = (i) => { const d = day(new Date(today - i * 864e5)), r = byDay.get(d) || {}; return { d, visitors: num(r.visitors), views: num(r.views), quotes: num(r.quotes), specs: num(r.specs), emails: num(r.emails) }; };
  const series = Array.from({ length: days }, (_, i) => row(days - 1 - i)), before = Array.from({ length: days }, (_, i) => row(days + i));
  const pick = (k) => raw.counts.filter((r) => r.k === k).map((r) => ({ a: r.a, n: num(r.n), u: num(r.u) }));
  const total = (k) => sum(pick(k), (r) => r.n), last = raw.counts.find((r) => r.k === 'last') || {};
  const hadBefore = before.some((r) => r.views > 0);
  const kpi = (label, key) => ({ label, value: sum(series, (r) => r[key]), prev: hadBefore ? sum(before, (r) => r[key]) : null });

  const pageRows = new Map();
  for (const r of pick('page')) { const p = clean(r.a), x = pageRows.get(p) || { path: p, name: PAGES[site][p] || title(p), views: 0, visitors: 0, dwell: null }; x.views += r.n; x.visitors += r.u; pageRows.set(p, x); }
  for (const r of pick('dwell')) { const x = pageRows.get(clean(r.a)); if (x && x.dwell == null) x.dwell = r.u; }
  const pages = [...pageRows.values()].sort((a, b) => b.views - a.views || a.name.localeCompare(b.name));

  const visits = raw.visits.map((r) => ({ src: sourceName(site, r.src), entry: PAGES[site][clean(r.entry)] || title(clean(r.entry)), out: r.outcome, n: num(r.visits), q: [r.q0, r.q1, r.q2, r.q3].map(num) }));
  const src = group(visits, (r) => r.src, (r) => r.n, 5), entry = group(visits, (r) => r.entry, (r) => r.n, 6);
  const fold = (list, name) => (list.some((x) => x.name === name) ? name : 'Other');
  for (const v of visits) { v.src = fold(src, v.src); v.entry = fold(entry, v.entry); }
  const out = Object.entries(OUTCOMES[site]).map(([id, [name, act]]) => ({ id, name, act: !!act, n: sum(visits.filter((v) => v.out === id), (v) => v.n) })).filter((o) => o.n);

  const hours = Array(24).fill(0); for (const r of pick('hour')) hours[num(r.a)] += r.n;
  const devices = ['Desktop', 'Mobile', 'Tablet'].map((n) => ({ name: n === 'Mobile' ? 'Phone' : n, n: sum(pick('device').filter((r) => r.a === n), (r) => r.u) }));
  const step = (i) => sum(visits, (v) => v.q[i]);
  const partOf = (a) => Object.keys(PARTS).find((p) => a === p || a?.startsWith(p)) || null;
  const byPart = (ev) => Object.keys(PARTS).map((p) => sum(pick(ev).filter((r) => partOf(r.a) === p), (r) => r.n));
  const paths = Object.fromEntries(pick('path_chosen').map((r) => [r.a, r.n]));

  const land = (c) => { try { return COUNTRY.of(c) || c; } catch { return c; } }, the = (c) => (/^(US|GB|NL|AE|PH|CZ|DO|MV|BS)$/.test(c) ? 'the ' : '') + land(c);
  const places = (raw.places || []).map((r) => ({ name: r.city || r.region || land(r.country), area: [r.city && r.region !== r.city ? r.region : '', r.city || r.region ? land(r.country) : ''].filter(Boolean).join(', '), code: r.country, lat: num(r.lat), lon: num(r.lon), n: num(r.u) }));
  const countries = group(places, (p) => p.code, (p) => p.n).map((c) => ({ name: land(c.name), the: the(c.name), n: c.n }));

  return {
    site, days, places, countries, at: raw.at, stale: raw.stale, host: HOSTS[site], series, hadBefore, first: last.b, last: last.a, live: num(last.n),
    visitors: kpi('Visitors', 'visitors'), pages, visits, total: sum(visits, (v) => v.n), flow: { src, entry, out }, hours, devices,
    kpis: [kpi('Page views', 'views'), site === 'astro' ? kpi('Quote PDFs made', 'quotes') : kpi('Spec PDFs opened', 'specs'), kpi('Emails started', 'emails')],
    steps: (site === 'astro' ? ['Opened the quote page', 'Added a test', 'Made the PDF', 'Opened the email'] : ['Visited', 'Used a model or spec', 'Went to contact', 'Opened an email']).map((name, i) => ({ name, n: step(i) })),
    tests: group(pick('quote_test_added'), (r) => TESTS[r.a] || title(r.a), (r) => r.n, 8),
    parts: Object.values(PARTS).map((name, i) => ({ name, spec: byPart('spec_pdf_opened')[i], model: byPart('model_used')[i] })),
    choices: site === 'astro' ? [
      { title: 'Side of the home page they pick', items: [{ name: 'Deployable lab', n: paths.lab || 0 }, { name: 'Testing', n: paths.testing || 0 }] },
      { title: 'Kind of testing they pick', items: [{ name: 'Materials', n: paths.materials || 0 }, { name: 'CHILL', n: paths.chill || 0 }] },
    ] : [],
    crossed: total(site === 'astro' ? 'chill_opened' : 'main_site_opened'),
  };
}
