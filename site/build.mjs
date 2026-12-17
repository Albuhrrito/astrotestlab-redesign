// Build: content/*.json -> _site/ (static, GitHub Pages ready). No dependencies. Node >= 20.
// Env: SITE_BASE (e.g. "/astrotestlab-redesign" for a project site, "" for a custom domain)
//      SITE_ORIGIN (absolute origin where the build is served, for og:image URLs)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ctx, layout, redirectPage, sectionsOf } from './src/lib.mjs';
import * as P from './src/pages.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SITE_OUT ? path.resolve(process.env.SITE_OUT) : path.join(ROOT, '_site');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'content', f), 'utf8'));

const site = read('site.json');
const base = (process.env.SITE_BASE ?? '/astrotestlab-redesign').replace(/\/$/, '');
site.previewOrigin = process.env.SITE_ORIGIN ?? 'https://albuhrrito.github.io';
if (process.env.SITE_PREVIEW === 'false') site.preview = false;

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
copyDir(path.join(ROOT, 'assets'), path.join(OUT, 'assets'));
copyDir(path.join(ROOT, 'public'), OUT);
// PDF wordmark as a JS module (the dark wordmark the live quote tool embeds)
const wm = fs.readFileSync(path.join(ROOT, 'public/img/astro-wordmark-dark.png')).toString('base64');
fs.writeFileSync(path.join(OUT, 'assets/js/quote-wordmark.js'), `export default 'data:image/png;base64,${wm}';\n`);

const hash = crypto.createHash('sha1');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => e.isDirectory() ? walk(path.join(d, e.name)) : hash.update(fs.readFileSync(path.join(d, e.name))));
walk(path.join(OUT, 'assets'));
Object.assign(ctx, { base, site, assetVersion: hash.digest('hex').slice(0, 10), photos: read('photos.json') });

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
  { c: read('testing-services.json'), fn: P.testingServices, nav: 'Testing Services', og: 'testing-services' },
  { c: read('quick-turn-am.json'), fn: P.quickTurn, nav: 'Quick Turn Printing', og: 'quick-turn-am' },
  { c: read('why-astro.json'), fn: P.whyAstro, nav: 'Why ASTRO?', og: 'why-astro' },
  { c: read('instant-quote.json'), fn: (c) => P.instantQuote(c, read('quote-config.json')), nav: 'Instant Quote', og: 'instant-quote' },
  { c: read('supplier-terms.json'), fn: P.supplierTerms, nav: 'Supplier Terms', og: 'supplier-terms' },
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
for (const g of ts.explorer.groups) for (const t of g.tables) for (const row of t.rows)
  index.push({ k: 'Test method', t: row[0], s: [row[1], row[2]].filter(Boolean).join(' · '), c: t.title, u: u('/testing-services', t.hideTitle ? 'mg-' + g.id : 'mt-' + t.id) });
for (const f of read('home.json').portfolio.families) for (const a of f.alloys)
  index.push({ k: 'Alloy', t: a, s: f.family, u: u('/', 'pf-title') });
const dl = read('deployable-lab.json');
for (const m of [...dl.modules.core, ...dl.modules.addons]) index.push({ k: 'Lab module', t: m.title, s: m.items.join(' '), u: u('/deployable-lab', 'module-' + m.id) });
for (const p of read('quick-turn-am.json').processes) index.push({ k: 'Printing', t: p.title, s: p.rows.map((r) => r.join(' ')).join(' · '), u: u('/quick-turn-am', p.id) });
for (const b of read('supplier-terms.json').blocks) if (b.type === 'li') index.push({ k: 'Supplier terms', t: b.lead.replace(/\.$/, ''), s: b.text.slice(0, 160), u: u('/supplier-terms') });
write('assets/search-index.json', JSON.stringify(index));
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
  ? 'User-agent: *\nDisallow: /\n'
  : `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
write('.nojekyll', '');
if (process.env.SITE_CNAME) write('CNAME', process.env.SITE_CNAME + '\n');

const count = fs.readdirSync(OUT).filter((f) => f.endsWith('.html')).length;
console.log(`built ${count} html files into ${path.relative(process.cwd(), OUT) || OUT} (base "${base || '/'}", preview ${site.preview}, assets v${ctx.assetVersion})`);
