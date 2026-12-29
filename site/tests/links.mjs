// Every internal link, anchor, script, stylesheet, image and font in the built site must exist.
// Run after the build with the same SITE_BASE: node site/tests/links.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = process.env.SITE_OUT ? path.resolve(process.env.SITE_OUT) : path.join(path.dirname(fileURLToPath(import.meta.url)), '../_site');
const BASE = (process.env.SITE_BASE ?? '').replace(/\/$/, '');
const files = fs.readdirSync(OUT, { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
const html = Object.fromEntries(files.map((f) => [f.replace(/\\/g, '/'), fs.readFileSync(path.join(OUT, f), 'utf8')]));
const resolve = (p) => { p = p === '' || p === '/' ? '/index.html' : p; for (const c of [p, p + '.html']) { const f = path.join(OUT, decodeURIComponent(c)); if (fs.existsSync(f) && fs.statSync(f).isFile()) return c.slice(1); } return null; };
const bad = []; let n = 0;
for (const [file, src] of Object.entries(html)) {
  const refs = [...src.matchAll(/\b(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
  for (const m of src.matchAll(/\bsrcset="([^"]*)"/g)) refs.push(...m[1].split(',').map((s) => s.trim().split(' ')[0]));
  for (const raw of refs) {
    const r = raw.replace(/&amp;/g, '&');
    if (/^(https?:|mailto:|data:)/.test(r)) { if (r.startsWith('http:')) bad.push(`${file}: insecure ${r}`); continue; }
    n++;
    const [p, hash] = r.split('#');
    let target = file;
    if (p) { if (BASE && !p.startsWith(BASE)) { bad.push(`${file}: outside base ${r}`); continue; } target = resolve(p.slice(BASE.length).split('?')[0]); }
    if (!target) { bad.push(`${file}: missing ${r}`); continue; }
    if (hash && html[target] && !new RegExp(`\\bid="${hash.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(html[target])) bad.push(`${file}: no anchor ${r}`);
  }
}
const v = fs.readdirSync(path.join(OUT, 'assets')).find((d) => /^[0-9a-f]{10}$/.test(d));
for (const e of JSON.parse(fs.readFileSync(path.join(OUT, 'assets', v, 'search-index.json')))) {
  if (/^https:/.test(e.u)) continue; n++;
  const [p, hash] = e.u.split('#'), t = resolve(p.slice(BASE.length));
  if (!t || (hash && !html[t].includes(`id="${hash}"`))) bad.push(`search: ${e.u}`);
}
bad.forEach((b) => console.error('FAIL ' + b));
console.log(`${n} links checked in ${files.length} pages, ${bad.length} broken`);
process.exit(bad.length ? 1 : 0);
