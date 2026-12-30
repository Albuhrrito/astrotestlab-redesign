// node stats/dev/access.test.mjs : makes sure only a valid, current pass for this app gets in.
import assert from 'node:assert/strict'; import { signedInEmail } from '../src/access.js'; import worker from '../src/worker.js';
const team = 'https://team.example', aud = 'app-aud', env = { TEAM_DOMAIN: team, ACCESS_AUD: aud };
const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, gen = () => crypto.subtle.generateKey({ ...alg, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
const good = await gen(), bad = await gen(), jwk = { ...(await crypto.subtle.exportKey('jwk', good.publicKey)), kid: 'k1' };
globalThis.fetch = async (u) => { assert.equal(u, team + '/cdn-cgi/access/certs'); return Response.json({ keys: [jwk] }); };
const b64 = (x) => Buffer.from(x).toString('base64url'), now = Math.floor(Date.now() / 1000);
const pass = async (claims = {}, { key = good.privateKey, head = {} } = {}) => { const m = b64(JSON.stringify({ alg: 'RS256', kid: 'k1', ...head })) + '.' + b64(JSON.stringify({ iss: team, aud: [aud], email: 'a@b.co', exp: now + 600, nbf: now - 5, ...claims })); return m + '.' + b64(new Uint8Array(await crypto.subtle.sign(alg.name, key, new TextEncoder().encode(m)))); };
const who = (t, e = env) => signedInEmail(new Request('https://x/', { headers: t ? { 'Cf-Access-Jwt-Assertion': t } : {} }), e);
assert.equal(await who(await pass()), 'a@b.co');
for (const [name, t, e] of [['none', null], ['junk', 'a.b.c'], ['wrong key', await pass({}, { key: bad.privateKey })], ['other app', await pass({ aud: ['other'] })], ['other team', await pass({ iss: 'https://evil.example' })], ['expired', await pass({ exp: now - 60 })], ['not yet', await pass({ nbf: now + 600 })], ['alg none', await pass({}, { head: { alg: 'none' } })], ['unknown key', await pass({}, { head: { kid: 'zz' } })], ['no aud set', await pass(), { TEAM_DOMAIN: team }]]) assert.equal(await who(t, e), null, name);
const altered = (await pass()).split('.'); altered[1] = b64(JSON.stringify({ iss: team, aud: [aud], email: 'evil@x.co', exp: now + 600 })); assert.equal(await who(altered.join('.')), null, 'altered');
let served = 0; const full = { ...env, ASSETS: { fetch: async () => { served++; return new Response('page'); } } };
for (const p of ['/', '/js/app.js', '/api/stats?site=astro&days=30', '/css/app.css', '/__cache/v1/astro/30']) { const r = await worker.fetch(new Request('https://x' + p), full, {}); assert.equal(r.status, 403, p); assert.match(r.headers.get('X-Robots-Tag'), /noindex/); }
assert.equal(served, 0); const ok = { headers: { 'Cf-Access-Jwt-Assertion': await pass() } };
assert.equal((await worker.fetch(new Request('https://x/', ok), full, {})).status, 200);
assert.equal((await worker.fetch(new Request('https://x/api/stats?site=evil&days=30', ok), full, {})).status, 400); assert.equal((await worker.fetch(new Request("https://x/api/stats?site=astro&days=30'", ok), full, {})).status, 400);
assert.equal((await worker.fetch(new Request('https://x/api/stats?site=astro&days=30', ok), full, {})).status, 503); console.log('access checks passed');
