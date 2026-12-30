// Build: content/*.json -> _site/ (static, GitHub Pages ready). No dependencies. Node >= 20.
// Env: SITE_BASE (default "": served from the domain root; "/astrotestlab-redesign" for a GitHub project page)
//      SITE_ORIGIN (absolute origin where the build is served, for og:image URLs)
//      SITE_PREVIEW=false at launch: removes the preview banner and lets search engines in
//      POSTHOG_KEY / POSTHOG_HOST override content/site.json; ANALYTICS=off removes tracking from the build
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ctx, layout, redirectPage, sectionsOf, INLINE_JS, importMap } from './src/lib.mjs';
import * as P from './src/pages.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SITE_OUT ? path.resolve(process.env.SITE_OUT) : path.join(ROOT, '_site');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'content', f), 'utf8'));

const site = read('site.json');
const base = (process.env.SITE_BASE ?? '').replace(/\/$/, '');
site.previewOrigin = process.env.SITE_ORIGIN ?? 'https://astrotestlab.albruh.workers.dev';
if (process.env.SITE_PREVIEW === 'false') site.preview = false;
if (process.env.POSTHOG_KEY) site.analytics.posthogKey = process.env.POSTHOG_KEY;
if (process.env.POSTHOG_HOST) site.analytics.posthogHost = process.env.POSTHOG_HOST;
if (process.env.ANALYTICS === 'off') site.analytics.posthogKey = '';

// clean output
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const copyDir = (src, dst) => {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    e.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  }
};

// assets + version hash
const TMP = path.join(OUT, '.assets');
for (const d of ['css', 'js', 'fonts']) copyDir(path.join(ROOT, 'assets', d), path.join(TMP, d));
copyDir(path.join(ROOT, 'assets/vendor'), path.join(OUT, 'assets/vendor')); // file names carry the version
copyDir(path.join(ROOT, 'public'), OUT);
// PDF wordmark as a JS module (the dark wordmark the live quote tool embeds)
const wm = fs.readFileSync(path.join(ROOT, 'public/img/astro-wordmark-dark.png')).toString('base64');
fs.writeFileSync(path.join(TMP, 'js/quote-wordmark.js'), `export default 'data:image/png;base64,${wm}';\n`);

const hash = crypto.createHash('sha1');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => e.isDirectory() ? walk(path.join(d, e.name)) : hash.update(fs.readFileSync(path.join(d, e.name))));
walk(TMP);
Object.assign(ctx, { base, site, assetVersion: hash.digest('hex').slice(0, 10), photos: read('photos.json') });

fs.renameSync(TMP, path.join(OUT, 'assets', ctx.assetVersion));

const write = (file, html) => {
  const p = path.join(OUT, file);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, html);
};

const og = (name) => fs.existsSync(path.join(ROOT, 'public/og', name + '.png')) ? `/og/${name}.png` : null;

// pages
const pages = [
  { c: read('home.json'), fn: P.home, nav: 'Home', og: 'home' },
  { c: read('deployable-lab.json'), fn: P.deployableLab, nav: 'Deployable Lab', og: 'deployable-lab' },
  { c: read('testing-services.json'), fn: (c) => P.testingServices(c, read('quote-config.json')), nav: 'Testing Services', og: 'testing-services' },
  { c: read('quick-turn-am.json'), fn: P.quickTurn, nav: 'Quick Turn Printing', og: 'quick-turn-am' },
  { c: read('why-astro.json'), fn: P.whyAstro, nav: 'Why ASTRO?', og: 'why-astro' },
  { c: read('instant-quote.json'), fn: (c) => P.instantQuote(c, read('quote-config.json')), nav: 'Instant Quote', og: 'instant-quote' },
  { c: read('supplier-terms.json'), fn: P.supplierTerms, nav: 'Supplier Terms', og: 'supplier-terms' },
  { c: read('privacy.json'), fn: P.privacy, nav: 'Privacy', og: 'home' },
];
const index = [];
const u = (p, hash = '') => (base + p).replace(/\/{2,}/g, '/') + (hash ? '#' + hash : '');
for (const pg of pages) {
  const r = pg.fn(pg.c);
  write(pg.c.file, layout({ ...r, path: pg.c.path, meta: pg.c.meta, navLabel: pg.nav, ogImage: og(pg.og) }));
  index.push({ k: 'Page', t: pg.nav, s: pg.c.meta.description || '', u: u(pg.c.path) });
  for (const s of sectionsOf(r.body)) if (s.id !== 'hero-title') index.push({ k: 'Section', t: s.text, s: pg.nav, u: u(pg.c.path, s.id) });
}
// data entries: test methods and standards, alloys, lab modules, printing processes, supplier terms
const ts = read('testing-services.json');
index.push({ k: 'Page', t: site.chill.label, s: [ts.fork.chill.text, ...ts.fork.chill.tags].join(' '), u: site.chill.url });
for (const g of ts.explorer.groups) for (const t of g.tables) for (const row of t.rows)
  index.push({ k: 'Test method', t: row[0], s: [row[1], row[2]].filter(Boolean).join(' · '), c: t.title, u: u('/testing-services', t.hideTitle ? 'mg-' + g.id : 'mt-' + t.id) });
for (const f of read('home.json').portfolio.families) for (const a of f.alloys)
  index.push({ k: 'Alloy', t: a, s: f.family, u: u('/', 'pf-title') });
const dl = read('deployable-lab.json');
for (const m of [...dl.modules.core, ...dl.modules.addons]) index.push({ k: 'Lab module', t: m.title, s: m.items.join(' '), u: u('/deployable-lab', 'module-' + m.id) });
for (const p of read('quick-turn-am.json').processes) index.push({ k: 'Printing', t: p.title, s: p.rows.map((r) => r.join(' ')).join(' · '), u: u('/quick-turn-am', p.id) });
for (const b of read('supplier-terms.json').blocks) if (b.type === 'li') index.push({ k: 'Supplier terms', t: b.lead.replace(/\.$/, ''), s: b.text.slice(0, 160), u: u('/supplier-terms') });
write(`assets/${ctx.assetVersion}/search-index.json`, JSON.stringify(index));
// 404
const nf = P.notFound(site);
write('404.html', layout({ ...nf, path: '/404', meta: { title: 'Page not found — ASTRO', description: '' } }));

// redirects
const redirects = read('redirects.json');
for (const [from, to] of Object.entries(redirects)) {
  write(from.replace(/^\//, '') + '.html', redirectPage(from, to));
}

// sitemap + robots
const origin = site.productionOrigin;
const today = new Date().toISOString().slice(0, 10);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${origin}${p.c.path === '/' ? '/' : p.c.path}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
write('robots.txt', site.preview
  ? 'User-agent: *\nAllow: /\n' // crawlers must be able to read the noindex on each page to obey it
  : `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
write('.nojekyll', '');

// Cloudflare: permanent redirects, security headers and caching
write('_redirects', Object.entries(redirects).map(([from, to]) => `${from} ${to} 301`).join('\n') + '\n');
const sha = (t) => `'sha256-${crypto.createHash('sha256').update(t).digest('base64')}'`;
const ph = site.analytics.posthogKey ? ' ' + new URL(site.analytics.posthogHost).origin : '';
const csp = ["default-src 'self'", `script-src 'self' ${sha(INLINE_JS)} ${sha(importMap())}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
  `connect-src 'self'${ph}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", 'upgrade-insecure-requests'].join('; ');
write('_headers', `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
${site.preview ? '  X-Robots-Tag: noindex, nofollow\n' : ''}
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/photos/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
/img/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
/og/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
`);
if (process.env.SITE_CNAME) write('CNAME', process.env.SITE_CNAME + '\n');

const count = fs.readdirSync(OUT).filter((f) => f.endsWith('.html')).length;
console.log(`built ${count} html files into ${path.relative(process.cwd(), OUT) || OUT} (base "${base || '/'}", preview ${site.preview}, assets v${ctx.assetVersion})`);
