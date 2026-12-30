import { build, longDay, duration } from './model.js';
import { el, still, daily, clock, flow, rockets, tanks, bars, pipes, split } from './charts.js';

const $ = (id) => document.getElementById(id), root = document.documentElement, cache = new Map();
const params = new URLSearchParams(location.search), state = { site: params.get('site') === 'chill' ? 'chill' : 'astro', days: [7, 30, 90].includes(+params.get('days')) ? +params.get('days') : 30 };
const mode = { astro: 'dark', chill: 'light' }; // how each site opens; the switch changes it until the page is reloaded
let stage = null, globe = null, vm = null, turn = 0;
try { if (matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('still') === '1') root.classList.add('still'); } catch { /* storage can be blocked */ }

const PROBLEMS = {
  no_key: 'The dashboard is not connected to PostHog yet. The numbers will appear once the key is added in Cloudflare.',
  posthog: 'PostHog did not answer. Try again in a minute.', signin: 'Your sign-in has expired. Reload the page to sign in again.', offline: 'The numbers could not be loaded. Check your connection and try again.',
};
async function load(site, days) {
  const key = site + days, hit = cache.get(key); if (hit && Date.now() - hit.got < 6e4) return hit.vm;
  let r; try { r = await fetch(`/api/stats?site=${site}&days=${days}`, { redirect: 'manual', headers: { Accept: 'application/json' } }); } catch { throw new Error('offline'); }
  if (r.type === 'opaqueredirect' || r.status === 401 || r.status === 403) throw new Error('signin');
  const raw = await r.json().catch(() => ({ error: 'offline' })); if (raw.error) throw new Error(raw.error);
  const v = build(raw); cache.set(key, { vm: v, got: Date.now() }); return v;
}

const count = (n, node) => { const show = (v) => { node.textContent = Math.round(v).toLocaleString('en-US'); }; if (still() || !n) return show(n); const t0 = performance.now(); (function step(t) { const k = Math.min(1, (t - t0) / 1100); show(n * (1 - (1 - k) ** 4)); if (k < 1) requestAnimationFrame(step); })(t0); };
const change = (k, days) => { if (k.prev == null) return ''; const d = k.value - k.prev; return d ? `${Math.abs(d).toLocaleString('en-US')} ${d > 0 ? 'more' : 'fewer'} than the ${days} days before` : `Same as the ${days} days before`; };
const mid = (s) => (/^(Typed|Other)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

function summary(v) {
  if (!v.visitors.value) return `Nobody has visited in the last ${v.days} days. Numbers appear a few minutes after a visit.`;
  const s = v.flow.src[0], p = v.flow.entry[0], out = [];
  if (v.visitors.prev != null) out.push(change(v.visitors, v.days) + '.'); else if (v.first) out.push(`Counting on this address began ${longDay(v.first.slice(0, 10), { weekday: undefined, year: 'numeric' })}.`);
  if (s && p) out.push(s.name === 'Typed or saved link' ? `Most typed the address or used a saved link, and the most common first page was ${p.name}.` : `The most common source was ${mid(s.name)}, and the most common first page was ${p.name}.`);
  return out.join(' ');
}

function table(head, rows) { return el('table', {}, el('thead', {}, el('tr', {}, head.map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c) => el('td', {}, String(c))))))); }

function render(v) {
  vm = v; root.classList.remove('loading'); const A = v.site === 'astro';
  $('notice').hidden = !v.stale; $('notice').textContent = v.stale ? 'PostHog did not answer just now, so these are the last numbers it gave.' : '';
  Object.assign($('site-link'), { href: 'https://' + v.host, textContent: v.host });
  count(v.visitors.value, $('hero-n')); $('hero-label').textContent = `${v.visitors.value === 1 ? 'visitor' : 'visitors'} in the last ${v.days} days`; $('sub').textContent = summary(v);
  $('kpis').replaceChildren(...v.kpis.map((k) => { const n = el('span'); count(k.value, n); return el('div', {}, el('dt', {}, k.label), el('dd', {}, n, el('small', {}, change(k, v.days)))); }));
  $('stage-cap').textContent = stage ? stage.show(v) : '';
  where(v); draw(v);
  const top = Math.max(1, ...v.pages.map((p) => p.views));
  const t = table(['Page', 'Page views', 'Visitors', 'Time open'], v.pages.slice(0, 8).map((p) => [p.name, p.views, p.visitors, duration(p.dwell)]));
  t.querySelectorAll('tbody tr').forEach((tr, i) => { const b = el('span', { class: 'cellbar' }); b.style.width = v.pages[i].views / top * 100 + '%'; tr.cells[0].append(b); if (!still()) b.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 900, delay: i * 60, easing: 'cubic-bezier(.2,.7,0,1)', fill: 'backwards' }); });
  $('pages').replaceChildren(v.pages.length ? t : el('p', { class: 'empty' }, 'No pages viewed in this period yet.'));
  const facts = [['Page views in the last 30 minutes', v.live], ['Last visit', v.last ? new Date(v.last.replace(' ', 'T').slice(0, 19) + 'Z').toLocaleString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ', LA time' : 'None yet'], [A ? 'Clicks through to CHILL' : 'Clicks through to the ASTRO site', v.crossed]];
  $('split').replaceChildren(split('Device', v.devices), ...v.choices.map((c) => split(c.title, c.items)), el('dl', { class: 'facts' }, facts.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, String(b))))));
  $('h-split').textContent = A ? 'Devices and choices' : 'Devices';
  $('updated').textContent = `Updated ${new Date(v.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}. PostHog can run a few minutes behind.`;
  const sec = (h, head, rows) => el('div', {}, el('h3', {}, h), el('div', { class: 'scroll' }, table(head, rows.length ? rows : [['None yet', '']])));
  $('tables-in').replaceChildren(
    sec('Each day', ['Day', 'Visitors', 'Page views'], [...v.series].reverse().map((d) => [longDay(d.d), d.visitors, d.views])), sec('Hour of the day', ['Hour, LA time', 'Page views'], v.hours.map((n, h) => [`${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`, n])),
    sec('Places', ['Place', 'Visitors'], v.places.map((x) => [[x.name, x.area].filter(Boolean).join(', '), x.n])), sec('Came from', ['Source', 'Visits'], v.flow.src.map((x) => [x.name, x.n])), sec('First page', ['Page', 'Visits'], v.flow.entry.map((x) => [x.name, x.n])), sec('What they did', ['Action', 'Visits'], v.flow.out.map((x) => [x.name, x.n])),
    sec(A ? 'Quote steps' : 'Steps toward contact', ['Step', 'Visits'], v.steps.map((x) => [x.name, x.n])), A ? sec('Tests added to quotes', ['Test', 'Times'], v.tests.map((x) => [x.name, x.n])) : sec('Parts', ['Part', '3D model', 'Spec PDF'], v.parts.map((x) => [x.name, x.model, x.spec])),
    sec('Devices', ['Device', 'Visitors'], v.devices.map((x) => [x.name, x.n])), ...v.choices.map((c) => sec(c.title, ['Choice', 'Clicks'], c.items.map((x) => [x.name, x.n]))));
}

function where(v) {
  const P = v.places, C = v.countries, known = P.reduce((t, p) => t + p.n, 0), all = v.visitors.value, top = Math.max(1, ...P.map((p) => p.n));
  $('n-where').textContent = !known ? '' : C.length === 1 ? `Everyone we can place so far is in ${C[0].the}.` : `${Math.round(C[0].n / known * 100)}% are in ${C[0].the}. Visitors came from ${C.length} countries.`;
  $('places').replaceChildren(...(P.length ? P.slice(0, 7).map((p, i) => { const bar = el('i'); bar.style.width = p.n / top * 100 + '%'; const b = el('button', { type: 'button', 'aria-label': `${p.name}, ${p.area}: ${p.n} ${p.n === 1 ? 'visitor' : 'visitors'}. Show on the globe` }, el('span', {}, p.name, p.area ? el('small', {}, p.area) : null), el('b', {}, p.n.toLocaleString('en-US')), bar); b.onclick = () => globe?.look(b.classList.contains('on') ? -1 : i); if (!still()) bar.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 900, delay: i * 60, easing: 'cubic-bezier(.2,.7,0,1)', fill: 'backwards' }); return el('li', {}, b); })
    : [el('li', { class: 'empty' }, 'No places recorded in this period yet. Hotspots will appear here as people visit.')]));
  $('countries').replaceChildren(...(C.length > 1 ? [split('Countries', C.length > 3 ? [...C.slice(0, 2), { name: 'Other', n: C.slice(2).reduce((t, c) => t + c.n, 0) }] : C)] : []));
  $('n-places').textContent = (known && known < all ? `Known for ${known.toLocaleString('en-US')} of ${all.toLocaleString('en-US')} visitors${v.series[0].d <= '2026-12-30' ? ', because places were first recorded on December 30, 2026' : ''}. ` : '') + 'Places are approximate and come from the internet connection, so a VPN or office network can shift them.';
  globe?.show(P, v.site + v.days);
}
function focused(i) { $('globe-back').hidden = i < 0; [...$('places').children].forEach((li, k) => { const b = li.querySelector('button'); if (b) { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); } }); }

function draw(v) {
  const A = v.site === 'astro';
  $('n-daily').textContent = A ? 'The flight path so far. Point at a day for its numbers.' : 'The fuller the pool, the busier the day. Point at a day for its numbers.'; daily($('daily'), v); clock($('clock'), v);
  $('n-flow').textContent = `Follow the lines from left to right. ${A ? 'Orange' : 'Blue'} dots are visits that ended in an action, such as ${A ? 'pricing a test' : 'opening a spec PDF'}. Gray dots only read.`; flow($('flow'), v);
  $('h-steps').textContent = A ? 'How far quotes get' : 'How close they get to contacting ASTRO'; $('n-steps').textContent = A ? 'Visits that reached each step of the quote tool.' : 'Visits that got as far as each step.'; (A ? rockets : tanks)($('steps'), v);
  $('h-parts').textContent = A ? 'Tests people price' : 'Parts people look into'; $('n-parts').textContent = A ? 'How many times each test was added to a quote.' : 'Each pipe fills with use.';
  if (A) bars($('parts'), v.tests, 'No tests priced in this period yet. When someone adds one to a quote, it will show up here.', 'time'); else pipes($('parts'), v.parts);
}

function fail(e) {
  root.classList.remove('loading'); const again = el('button', { type: 'button' }, e.message === 'signin' ? 'Reload' : 'Try again'); again.style.cssText = 'text-decoration:underline;margin-left:8px;font-weight:600';
  again.onclick = () => (e.message === 'signin' ? location.reload() : go()); $('notice').replaceChildren(PROBLEMS[e.message] || PROBLEMS.offline, again); $('notice').hidden = false; if (!vm || vm.site !== state.site) $('sub').textContent = 'No numbers to show right now.';
}

function tone() {
  const m = root.dataset.mode = mode[state.site], next = m === 'dark' ? 'light' : 'dark', b = $('mode'); b.setAttribute('aria-label', `Switch to ${next} mode`); b.title = `Switch to ${next} mode`;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim(); stage?.mode(m); globe?.colors();
}
$('mode').onclick = () => { mode[state.site] = mode[state.site] === 'dark' ? 'light' : 'dark'; const swap = () => { tone(); if (vm?.total) flow($('flow'), vm); }; if (document.startViewTransition && !still()) document.startViewTransition(swap); else swap(); };
$('globe-back').onclick = () => globe?.look(-1);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function paint() {
  root.dataset.site = state.site; tone(); document.title = (state.site === 'astro' ? 'ASTRO' : 'CHILL') + ' site stats';
  for (const b of document.querySelectorAll('[data-tab]')) { const on = b.dataset.tab === state.site; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; } $('main').setAttribute('aria-labelledby', 'tab-' + state.site);
  for (const b of document.querySelectorAll('[data-days]')) b.setAttribute('aria-pressed', +b.dataset.days === state.days);
}
async function go(wipe) {
  const id = ++turn, want = load(state.site, state.days); want.catch(() => {}); history.replaceState(null, '', `?site=${state.site}&days=${state.days}`);
  if (wipe && !still()) { const w = $('wipe'); w.className = 'wipe'; void w.offsetWidth; w.className = `wipe go to-${state.site}`; await wait(450); if (id !== turn) return; }
  paint(); try { const v = await want; if (id === turn) render(v); } catch (e) { if (id === turn) fail(e); }
  if (wipe) setTimeout(() => { if (id === turn) $('wipe').className = 'wipe'; }, 700);
}

const tabs = [...document.querySelectorAll('[data-tab]')];
tabs.forEach((b, i) => { b.onclick = () => { if (state.site !== b.dataset.tab) { state.site = b.dataset.tab; go(true); } }; b.onkeydown = (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) { const n = tabs[(i + 1) % 2]; n.focus(); n.click(); } }; });
document.querySelectorAll('[data-days]').forEach((b) => { b.onclick = () => { state.days = +b.dataset.days; go(); }; });
const motion = $('motion'), say = () => { motion.setAttribute('aria-pressed', still()); motion.textContent = still() ? 'Play motion' : 'Pause motion'; }; say();
motion.onclick = () => { root.classList.toggle('still'); try { localStorage.setItem('still', still() ? '1' : '0'); } catch { /* fine */ } say(); if (vm) draw(vm); };
let rw = innerWidth, rt; addEventListener('resize', () => { if (innerWidth === rw) return; rw = innerWidth; clearTimeout(rt); rt = setTimeout(() => vm && draw(vm), 200); });

paint(); go().then(() => { const other = state.site === 'astro' ? 'chill' : 'astro'; setTimeout(() => load(other, state.days).catch(() => {}), 1500); });
import('./stage.js').then(({ createStage }) => { stage = createStage($('stage'), $('gl'), $('stage-labels')); stage?.mode(root.dataset.mode); if (vm && stage) $('stage-cap').textContent = stage.show(vm); }).catch((e) => console.error(e));
import('./globe.js').then(({ createGlobe }) => { globe = createGlobe($('globe'), $('globe-gl'), $('globe-labels'), focused); if (!globe) $('globe').hidden = true; if (vm) globe?.show(vm.places, vm.site + vm.days); }).catch((e) => { console.error(e); $('globe').hidden = true; });
setInterval(() => { if (!document.hidden) { cache.clear(); go(); } }, 5 * 60e3);
