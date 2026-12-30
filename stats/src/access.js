// Checks the signed pass that Cloudflare Access adds to each request. No valid pass, no page and no data.
let keys = null, fetched = 0;

const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (s) => JSON.parse(new TextDecoder().decode(bytes(s)));

async function signingKey(kid, team) {
  const stale = Date.now() - fetched > 3600e3;
  if (!keys || stale || (!keys[kid] && Date.now() - fetched > 30e3)) {
    const r = await fetch(team + '/cdn-cgi/access/certs');
    if (!r.ok) throw new Error('certs ' + r.status);
    const next = {};
    for (const k of (await r.json()).keys) next[k.kid] = await crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    keys = next; fetched = Date.now();
  }
  return keys[kid];
}

/** Returns the signed-in email, or null. Any missing setting counts as "not signed in". */
export async function signedInEmail(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || !env.ACCESS_AUD || !env.TEAM_DOMAIN) return null;
  try {
    const [h, p, s] = token.split('.');
    const head = json(h), claims = json(p), now = Date.now() / 1000;
    if (head.alg !== 'RS256') return null;
    const key = await signingKey(head.kid, env.TEAM_DOMAIN);
    if (!key) return null;
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes(s), new TextEncoder().encode(h + '.' + p));
    const aud = [].concat(claims.aud || []);
    if (!ok || claims.iss !== env.TEAM_DOMAIN || !aud.includes(env.ACCESS_AUD)) return null;
    if (!(claims.exp > now - 5) || (claims.nbf && claims.nbf > now + 30)) return null;
    return claims.email || null;
  } catch { return null; }
}
