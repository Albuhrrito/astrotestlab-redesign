// Shared HTML helpers, layout and components. No copy lives here: all text comes from content/*.json.

export const ctx = { base: '', site: null, assetVersion: '0', photos: {} };

// Responsive ASTRO photo (site/content/photos.json). alt is empty on the live site: these are decorative.
export function photo(key, { sizes = '100vw', cls = '', eager = false } = {}) {
  const p = ctx.photos[key];
  if (!p) throw new Error('unknown photo ' + key);
  const src = (f) => `${ctx.base}/photos/${f}`;
  const h = Math.round(p.height * Math.min(1600, p.width) / p.width);
  return `<picture class="photo ${cls}"><source type="image/webp" srcset="${p.webp.map((f) => `${src(f.file)} ${f.w}w`).join(', ')}" sizes="${sizes}"><img src="${src(p.jpg)}" alt="${esc(p.alt)}" width="${Math.min(1600, p.width)}" height="${h}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></picture>`;
}
export const bgPhoto = (key, eager = false) => `<div class="bg-photo" aria-hidden="true">${photo(key, { eager })}</div>`;

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// **bold** -> <strong>; everything else escaped.
export const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

export const url = (href) => {
  if (!href) return '#';
  if (href === 'chill:') return ctx.site.chill.url; // one place to change if CHILL moves (content/site.json)
  if (href.startsWith('/') && !href.startsWith('//')) return (ctx.base + href).replace(/\/{2,}/g, '/') || '/';
  return href;
};
export const asset = (p) => `${ctx.base}/assets/${ctx.assetVersion}/${p}` // versioned folder: safe to cache forever, imports between files included;
export const img = (p) => `${ctx.base}${p}`;

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const isExternal = (href) => /^(https?|chill):/.test(href);

export const link = (l, cls = '', extra = '') =>
  `<a class="${cls}" href="${esc(url(l.href))}"${isExternal(l.href) ? ' rel="noopener"' : ''}${extra}>${esc(l.label)}</a>`;

export const button = (l, variant = 'primary') =>
  `<a class="btn btn--${variant}" href="${esc(url(l.href))}"><span>${esc(l.label)}</span>${variant === 'primary' ? '<svg class="btn__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5"/></svg>' : ''}</a>`;

export const ctaRow = (ctas = []) => ctas.length
  ? `<div class="cta-row">${ctas.map((c, i) => button(c, i === 0 ? 'primary' : 'ghost')).join('')}</div>` : '';

export const eyebrow = (t) => t ? `<p class="eyebrow">${esc(t)}</p>` : '';

export const head = ({ eyebrow: e, title, level = 2, id, lede, cls = '' }) =>
  `<header class="sec-head ${cls}">${eyebrow(e)}<h${level} class="h${level === 1 ? 'd' : level}"${id ? ` id="${id}"` : ''}>${esc(title)}</h${level}>${lede ? `<p class="lede">${rich(lede)}</p>` : ''}</header>`;

export const item = (it) => typeof it === 'string'
  ? rich(it)
  : `<strong>${esc(it.lead)}</strong> ${rich(it.text)}`;

export const list = (items, cls = 'list') =>
  `<ul class="${cls}">${items.map((it) => `<li>${item(it)}</li>`).join('')}</ul>`;

export const notes = (ns = []) => ns.map((n) => `<p class="note"><strong>${esc(n.lead)}</strong> ${rich(n.text)}</p>`).join('');

export const table = ({ columns, rows, caption, id, cls = '', rowAttrs }) => `
<div class="table-wrap ${cls}"${id ? ` id="${id}"` : ''}>
  <table>
    ${caption ? `<caption>${esc(caption)}</caption>` : ''}
    <thead><tr>${columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr${rowAttrs ? rowAttrs(r, i) : ''}>${r.map((c, j) => j === 0
      ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>
</div>`;

export const steps = (stepsArr, { id, label } = {}) => `
<div class="steps-wrap" data-scrub="pass" data-steps${id ? ` id="${id}"` : ''}>
<span class="steps__rail" aria-hidden="true"><span class="steps__fill"></span></span>
<ol class="steps"${label ? ` aria-label="${esc(label)}"` : ''}>
  ${stepsArr.map((s, i) => `<li class="steps__item" data-step="${i}"><span class="steps__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><p>${item(s)}</p></li>`).join('')}
</ol></div>`;

export const illustrative = () => `<p class="illus-tag"><span aria-hidden="true">◇</span> ${esc(ctx.site.illustrativeLabel)}</p>`;

export const figure = (svg, { caption, cls = '', illus = false, id } = {}) =>
  `<figure class="fig ${cls}"${id ? ` id="${id}"` : ''}>${svg}${(caption || illus) ? `<figcaption>${caption ? `<span>${rich(caption)}</span>` : ''}${illus ? illustrative() : ''}</figcaption>` : ''}</figure>`;

export const closing = ({ title, ctas, tagline, eyebrow: e }, graphic = '', photoKey = '') => `
<section class="closing${photoKey ? ' closing--photo' : ''}" aria-labelledby="closing-title"${photoKey ? ' data-scrub="pass"' : ''}>
  ${photoKey ? bgPhoto(photoKey) : '<div class="closing__horizon" aria-hidden="true"></div>'}
  <div class="wrap closing__inner">
    ${graphic}
    ${eyebrow(e)}
    <h2 class="h-closing${title.length > 70 ? ' h-closing--long' : ''}" id="closing-title">${esc(title)}</h2>
    ${ctaRow(ctas)}
    ${tagline ? `<p class="closing__tagline">${esc(tagline)}</p>` : ''}
  </div>
</section>`;

// ---------- inline scripts (hashed into the Content-Security-Policy by build.mjs) ----------
export const THREE_FILE = 'three-r187.min.js';
export const INLINE_JS = "(function(r){r.classList.add('js');try{if(localStorage.getItem('astro-motion')==='off')r.classList.add('motion-off')}catch(e){}})(document.documentElement)";
export const importMap = () => JSON.stringify({ imports: { three: `${ctx.base}/assets/vendor/${THREE_FILE}` } });

// ---------- layout ----------
const navItems = (current, cls) => ctx.site.nav.map((n) =>
  `<li><a class="${cls}" href="${esc(url(n.href))}"${n.href === current ? ' aria-current="page"' : ''}>${esc(n.label)}</a></li>`).join('');

export function layout(page) {
  const s = ctx.site;
  const chrome = navChrome(page);
  const canonical = s.productionOrigin + (page.path === '/' ? '' : page.path);
  const ogImage = page.ogImage ? `${s.previewOrigin || ''}${ctx.base}${page.ogImage}` : '';
  const jsonld = [{
    '@context': 'https://schema.org', '@type': 'Organization', name: s.name, legalName: s.legalName,
    url: s.productionOrigin, email: s.email, logo: s.productionOrigin + '/img/ASTRO-LOGOS-white-01-just-astro.png',
  }];
  if (page.path !== '/') {
    jsonld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: s.productionOrigin + '/' },
      { '@type': 'ListItem', position: 2, name: page.navLabel || page.meta.title, item: canonical },
    ] });
  }
  return `<!DOCTYPE html>
<html lang="en-US" data-v="${ctx.assetVersion}" data-base="${ctx.base}"${s.analytics.posthogKey ? ` data-ph="${esc(s.analytics.posthogKey)}" data-ph-host="${esc(s.analytics.posthogHost)}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.meta.title)}</title>
${page.meta.description ? `<meta name="description" content="${esc(page.meta.description)}">` : ''}
${s.preview ? '<meta name="robots" content="noindex, nofollow">' : ''}
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ASTRO">
<meta property="og:title" content="${esc(page.meta.title)}">
${page.meta.description ? `<meta property="og:description" content="${esc(page.meta.description)}">` : ''}
<meta property="og:url" content="${esc(canonical)}">
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(ogImage)}">` : ''}
<meta name="twitter:title" content="${esc(page.meta.title)}">
<meta name="theme-color" content="#05070A">
${s.favicons.map((f) => `<link rel="icon" href="${esc(img(f))}"${f.endsWith('.svg') ? ' type="image/svg+xml"' : ''}>`).join('\n')}
<link rel="preload" href="${asset('fonts/barlow-condensed-latin-600-normal.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${asset('fonts/barlow-latin-400-normal.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset('css/site.css')}">
<script>${INLINE_JS}</script>
<script type="importmap">${importMap()}</script>
${page.preloadScenes ? [`${ctx.base}/assets/vendor/${THREE_FILE}`, ...['studio', ...page.preloadScenes].map((n) => asset(`js/scenes/${n}.js`))].map((h) => `<link rel="modulepreload" href="${h}">`).join('') : ''}
<script type="application/ld+json">${JSON.stringify(jsonld.length === 1 ? jsonld[0] : jsonld)}</script>
</head>
<body class="page-${page.bodyClass || 'default'}">
<a class="skip" href="#main">Skip to Content</a>
${s.preview ? `<div class="preview-ribbon" role="note">${esc(s.previewNotice)}</div>` : ''}
<header class="site-header" data-header>
  <div class="site-header__bar">
    <a class="site-logo" href="${esc(url('/'))}"><img src="${esc(img(s.logo.src))}" alt="${esc(s.logo.alt)}" width="${s.logo.width}" height="${s.logo.height}"></a>
    <nav class="site-nav" aria-label="Main"><ul>${navItems(page.path, 'site-nav__link')}</ul></nav>
    <button class="search-btn" type="button" data-palette-open aria-label="Search" aria-keyshortcuts="Control+K Meta+K"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg><span class="search-btn__label">Search</span><kbd class="search-btn__kbd" aria-hidden="true">Ctrl K</kbd></button>
    <a class="btn btn--primary btn--sm site-header__cta" href="${esc(s.headerCta.href)}"><span>${esc(s.headerCta.label)}</span></a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="mobile-menu" data-menu-btn><span class="menu-btn__bars" aria-hidden="true"></span><span class="menu-btn__label">Open Menu</span></button>
  </div>
  <div class="mobile-menu" id="mobile-menu" hidden data-menu>
    <nav aria-label="Mobile"><ul>${navItems(page.path, 'mobile-menu__link')}</ul></nav>
    <a class="btn btn--primary" href="${esc(s.headerCta.href)}"><span>${esc(s.headerCta.label)}</span></a>
  </div>
</header>
<main id="main" tabindex="-1">
${splitHeadings(page.body)}
</main>
${chrome.next}
${chrome.rail}
${chrome.ring}
${palette()}
<footer class="site-footer">
  <div class="wrap site-footer__grid">
    <a class="site-footer__logo" href="${esc(url('/'))}"><img src="${esc(img(s.logo.src))}" alt="ASTRO home" width="${s.logo.width}" height="${s.logo.height}" loading="lazy"></a>
    <p class="site-footer__acc">${esc(s.footer.accreditation)}</p>
    <nav class="site-footer__nav" aria-label="Footer"><ul>${s.footer.links.map((l) => `<li>${link(l)}</li>`).join('')}</ul>
    <ul class="site-footer__secondary">${s.footer.secondaryLinks.map((l) => `<li>${link(l)}</li>`).join('')}</ul></nav>
    <p class="site-footer__copy">${esc(s.footer.copyright.replace('{year}', new Date().getFullYear()))}</p>
    <button class="motion-btn" type="button" data-motion-toggle aria-pressed="false">Pause motion</button>
  </div>
</footer>
<script type="module" src="${asset('js/motion.js')}"></script>
<script type="module" src="${asset('js/nav.js')}"></script>
${page.body.includes('data-scene=') ? `<script type="module" src="${asset('js/scene-loader.js')}"></script>` : ''}
${s.analytics.posthogKey ? `<script type="module" src="${asset('js/analytics.js')}"></script>` : ''}
${(page.scripts || []).map((sc) => `<script type="module" src="${asset('js/' + sc)}"></script>`).join('\n')}
</body>
</html>`;
}

export function redirectPage(from, to) {
  const target = url(to);
  return `<!DOCTYPE html>
<html lang="en-US"><head><meta charset="utf-8">
<title>Redirecting… — ASTRO</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${esc(ctx.site.productionOrigin + (to === '/' ? '' : to))}">
<meta http-equiv="refresh" content="0; url=${esc(target)}">
<script>location.replace(${JSON.stringify(target)} + location.hash)</script>
<style>body{background:#05070A;color:#E9EDF2;font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#FF8A45}</style>
</head><body><p>This page has moved to <a href="${esc(target)}">${esc(to)}</a>.</p></body></html>`;
}

// ---------- navigation + motion helpers (build time) ----------
const stripTags = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

// Wrap the words of display headings so they can be revealed line by line. Text content is unchanged.
export function splitHeadings(html) {
  return html.replace(/<(h1|h2)([^>]*class="[^"]*\b(?:hd|h2|h-closing)\b[^"]*"[^>]*)>([^<]+)<\/\1>/g, (m, tag, attrs, inner) => {
    let i = 0;
    const words = inner.trim().split(/\s+/).map((w) => `<span class="w"><span class="w__i" style="--i:${i++}">${w}</span></span>`).join(' ');
    return `<${tag}${attrs} data-split>${words}</${tag}>`;
  });
}

// Sections for the "on this page" rail: every h1/h2 with an id inside main.
export function sectionsOf(html) {
  const out = [];
  const re = /<(h1|h2)[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g;
  let m;
  while ((m = re.exec(html))) {
    const text = stripTags(m[3]).replace(/\s+/g, ' ');
    if (text && m[2] !== 'closing-title' && m[2] !== 'q-sum-title') out.push({ id: m[2], text });
  }
  return out;
}

export const NEXT = { '/': '/deployable-lab', '/deployable-lab': '/testing-services', '/testing-services': '/quick-turn-am', '/quick-turn-am': '/why-astro', '/why-astro': '/instant-quote', '/instant-quote': '/' };

export function navChrome(page) {
  const secs = sectionsOf(page.body);
  const rail = secs.length > 2 ? `<nav class="rail" aria-label="On this page" data-rail><ol>${secs.map((s, i) => `<li><a href="#${s.id}" data-rail-link="${s.id}"><span class="rail__tick" aria-hidden="true"></span><span class="rail__label">${esc(s.text.length > 46 ? s.text.slice(0, 44).replace(/\s+\S*$/, '') + '…' : s.text)}</span></a></li>`).join('')}</ol></nav>` : '';
  const ring = `<a class="scroll-ring" href="#main" aria-label="Back to top" data-scroll-ring><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="scroll-ring__track" cx="22" cy="22" r="19"/><circle class="scroll-ring__fill" cx="22" cy="22" r="19" pathLength="1"/><path class="scroll-ring__arrow" d="M22 28V16M17 21l5-5 5 5"/></svg></a>`;
  const nextPath = NEXT[page.path];
  const nextItem = nextPath && ctx.site.nav.find((n) => n.href === nextPath);
  const next = nextItem ? `<nav class="next-page" aria-label="Next page"><a class="wrap next-page__link" href="${esc(url(nextItem.href))}"><span class="eyebrow">Next</span><span class="next-page__title">${esc(nextItem.label)}</span><span class="next-page__arrow" aria-hidden="true">→</span></a></nav>` : '';
  return { rail, ring, next };
}

export const palette = () => `<dialog class="palette" data-palette aria-label="Search the site">
  <form method="dialog" class="palette__box" role="search">
    <label class="palette__field"><span class="sr-only">Search pages, test methods, standards and alloys</span>
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg>
      <input type="search" data-palette-input placeholder="Search pages, test methods, standards, alloys…" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list"></label>
    <ul class="palette__list" id="palette-list" role="listbox" data-palette-list></ul>
    <p class="palette__foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></p>
    <p class="sr-only" aria-live="polite" data-palette-status></p>
  </form>
</dialog>`;
