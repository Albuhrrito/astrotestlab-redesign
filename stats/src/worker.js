import { signedInEmail } from './access.js';
import { SITES, RANGES, queries } from './queries.js';

const FRESH = 5 * 60e3; // ask PostHog again after five minutes
const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Robots-Tag': 'noindex, nofollow, noarchive', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer', 'Strict-Transport-Security': 'max-age=31536000',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const wrap = (res, extra) => { const r = new Response(res.body, res); for (const [k, v] of Object.entries({ ...HEADERS, ...extra })) r.headers.set(k, v); return r; };
const reply = (data, status = 200) => wrap(Response.json(data, { status }), { 'Cache-Control': 'private, no-store' });

async function ask(env, query) {
  for (let i = 0; ; i++) {
    const r = await fetch(`https://us.posthog.com/api/projects/${env.POSTHOG_PROJECT}/query/`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + env.POSTHOG_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { kind: 'HogQLQuery', query }, name: 'stats dashboard' }),
    });
    if (r.ok) { const d = await r.json(); return d.results.map((row) => Object.fromEntries(d.columns.map((c, j) => [c, row[j]]))); }
    if ((r.status === 429 || r.status >= 500) && i < 2) { await new Promise((ok) => setTimeout(ok, 800 * (i + 1))); continue; }
    throw new Error('posthog ' + r.status);
  }
}

async function stats(url, env, ctx) {
  const site = url.searchParams.get('site'), days = Number(url.searchParams.get('days'));
  if (!Object.hasOwn(SITES, site) || !RANGES.includes(days)) return reply({ error: 'bad_request' }, 400);
  if (!env.POSTHOG_KEY) return reply({ error: 'no_key' }, 503);
  // Kept only inside this Worker's cache, which is read after the sign-in check above.
  const slot = new Request(`https://${url.hostname}/__cache/v2/${site}/${days}`), saved = await caches.default.match(slot);
  const old = saved && await saved.json();
  if (old && Date.now() - old.at < FRESH) return reply(old);
  try {
    const q = queries(site, days), names = Object.keys(q);
    const rows = await Promise.all(names.map((n) => ask(env, q[n])));
    const out = { site, days, at: Date.now(), ...Object.fromEntries(names.map((n, i) => [n, rows[i]])) };
    ctx.waitUntil(caches.default.put(slot, Response.json(out, { headers: { 'Cache-Control': 'public, max-age=86400' } })));
    return reply(out);
  } catch (e) {
    console.error(String(e));
    return old ? reply({ ...old, stale: true }) : reply({ error: 'posthog' }, 502);
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!(await signedInEmail(request, env))) return wrap(new Response('This dashboard is private. Sign in with an approved email address.', { status: 403 }), { 'Cache-Control': 'no-store' });
    if (request.method !== 'GET' && request.method !== 'HEAD') return wrap(new Response('Not allowed', { status: 405 }));
    if (url.pathname === '/api/stats') return stats(url, env, ctx);
    if (url.pathname.startsWith('/__cache')) return wrap(new Response('Not found', { status: 404 }));
    const res = await env.ASSETS.fetch(request);
    const long = /^\/(fonts|vendor|img)\//.test(url.pathname) && res.ok;
    return wrap(res, { 'Cache-Control': long ? 'private, max-age=604800' : 'private, no-cache' });
  },
};
