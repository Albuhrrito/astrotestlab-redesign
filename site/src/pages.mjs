import { esc, rich, url, head, eyebrow, list, notes, table, steps, figure, closing, ctaRow, button, item, illustrative, slug, ctx, photo, bgPhoto } from './lib.mjs';
import * as G from './graphics.mjs';

// Two paths side by side. The panel under the pointer (or with focus) opens a little wider.
const forkPanel = ({ key, scene, attrs = '', fallback = '', body, extra = '' }) => `
  <article class="fork__panel fork__panel--${key}" data-fork-panel="${key}">
    <div class="fork__scene scene-host" data-scene="${scene}"${attrs} aria-hidden="true"><div class="scene-fallback">${fallback}</div></div>
    <div class="fork__copy">${body}</div>${extra}
  </article>`;

// ======================= HOME =======================
export function home(c) {
  const total = c.portfolio.families.reduce((n, f) => n + f.alloys.length, 0);
  const max = Math.max(...c.portfolio.families.map((f) => f.alloys.length));
  return {
    bodyClass: 'home', scripts: ['alloys.js', 'fork.js'], preloadScenes: ['lab', 'globe'],
    body: `
<section class="fork fork--home" aria-label="Choose a path" data-fork data-scrub="pass" data-hero>
  ${forkPanel({ key: 'lab', scene: 'lab', attrs: ' data-lab="hero"', fallback: photo('polaris-lab', { sizes: '(min-width: 900px) 50vw, 100vw', eager: true }), body: `
    ${eyebrow(c.hero.eyebrow)}
    <h1 class="hd fork__title" id="hero-title">${esc(c.hero.title)}</h1>
    <p class="fork__lede">${rich(c.hero.lede)}</p>
    ${ctaRow([c.hero.cta])}` })}
  ${forkPanel({ key: 'testing', scene: 'globe', fallback: G.heroScene(), body: `
    ${eyebrow(c.services.eyebrow)}
    <h2 class="hd fork__title" id="svc-title">${esc(c.services.title)}</h2>
    <p class="fork__lede">${rich(c.services.lede)}</p>
    ${ctaRow([{ label: 'Explore testing', href: '/testing-services' }, c.services.cta])}` })}
  <span class="fork__seam" aria-hidden="true"></span>
</section>

<section class="band" aria-labelledby="sides-title">
  <div class="wrap">
    <p class="eyebrow" id="sides-title">${esc(c.sides.eyebrow)}</p>
    <div class="sides">
      ${['lab', 'testing'].map((k) => { const s = c.sides[k]; return `
      <article class="side side--${k}" data-reveal data-tilt>
        <h2 class="h2">${esc(s.title)}</h2>
        <p>${rich(s.text)}</p>
        ${list(s.bullets, 'list list--ticks')}
        <p><a class="link-arrow" href="${esc(url(s.cta.href))}">${esc(s.cta.label)}</a></p>
      </article>`; }).join('')}
    </div>
  </div>
</section>

<section class="band band--portfolio" aria-labelledby="pf-title">
  <div class="wrap">
    ${head({ eyebrow: c.portfolio.eyebrow, title: c.portfolio.title, id: 'pf-title' })}
    <p class="processes"><strong>${esc(c.portfolio.processesLabel)}</strong> ${c.portfolio.processes.map((p) => `<span class="tag">${esc(p)}</span>`).join('<span class="sep" aria-hidden="true">|</span>')}</p>
    <div class="alloy-tools" data-alloy-tools hidden>
      <label class="field field--search"><span class="field__label">Find an alloy</span>
        <input type="search" data-alloy-search placeholder="e.g. 718, GRCop, Ti-6Al-4V" autocomplete="off"></label>
      <p class="alloy-count" data-alloy-count aria-live="polite">${total} alloys in ${c.portfolio.families.length} families</p>
    </div>
    <div class="table-wrap table-wrap--alloys">
      <table class="alloy-table" data-alloy-table>
        <caption class="sr-only">${esc(c.portfolio.title)}: alloy families and alloys</caption>
        <thead><tr><th scope="col">${esc(c.portfolio.columns[0])}</th><th scope="col" class="num-col"><span class="sr-only">Number of alloys listed</span><span aria-hidden="true">#</span></th><th scope="col">${esc(c.portfolio.columns[1])}</th></tr></thead>
        <tbody>${c.portfolio.families.map((f) => `<tr data-family="${slug(f.family)}">
          <th scope="row">${esc(f.family)}</th>
          <td class="num-col"><span class="meter" style="--v:${(f.alloys.length / max).toFixed(3)}" aria-hidden="true"></span><span class="meter__n">${f.alloys.length}</span></td>
          <td><ul class="chips">${f.alloys.map((a) => `<li class="chip" data-alloy>${esc(a)}</li>`).join('')}</ul></td></tr>`).join('')}</tbody>
      </table>
    </div>
  </div>
</section>

<section class="chain" aria-labelledby="chain-title" data-scrub="pin" data-steps data-steps-count="${c.chain.stages.length}">
  <div class="chain__sticky">
    <div class="wrap">
      ${head({ eyebrow: c.chain.eyebrow, title: c.chain.title, id: 'chain-title' })}
      ${G.chainPipeline(c.chain.stages)}
      <div class="chain__body">
        <ol class="chain__stages">
          ${c.chain.stages.map((s, i) => `<li class="chain__stage" data-step="${i}"><h3 class="h3"><button class="chain__go" type="button" data-go="${i}"><span class="chain__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>${esc(s.title)}</button></h3><p>${rich(s.text)}</p></li>`).join('')}
        </ol>
        <div class="chain__scene scene-host scene-host--optional" data-scene="specimen" role="img" aria-label="3D illustration: powder becomes a test specimen, which is built, pulled to fracture, scanned and certified. Illustrative, not ASTRO data."></div>
      </div>
    </div>
  </div>
</section>

<section class="band band--stats" aria-label="ASTRO in numbers">
  <div class="wrap stats">
    ${c.stats.map((s) => `<div class="stat" data-reveal><p class="stat__v"><span data-count="${s.value}">${s.value}</span>${esc(s.suffix)}</p><p class="stat__l">${esc(s.label)}</p></div>`).join('')}
  </div>
</section>

<section class="band band--curve" aria-label="Schematic: loading a specimen to failure">
  <div class="wrap">${figure(G.stressStrain(['Modulus', 'Yield', 'UTS', 'Elongation', 'Fracture']).replace('class="curve-svg"', 'class="curve-svg curve-svg--closing"'), { cls: 'fig--closing', illus: true }).replace('<figure', '<figure data-scrub="pass"')}</div>
</section>

${closing(c.closing, '', 'falling')}
`,
  };
}

// ======================= DEPLOYABLE LAB =======================
const SHORT = { cobot: 'Cobot', build: 'Build', mech: 'Mechanical', prep: 'Prep', met: 'Metallurgy', inspect: 'Inspection', ct: 'X-ray CT', powder: 'Powder' };
export function deployableLab(c) {
  const mod = (m, kind) => `<article class="module module--${kind}" id="module-${m.id}" data-tilt>
    <h4 class="h4">${esc(m.title)}</h4>${list(m.items)}</article>`;
  const btn = (m, kind) => `<a class="lab-node lab-node--${kind}" href="#module-${m.id}" data-node="${m.id}"><span>${esc(m.title)}</span></a>`;
  const core = c.modules.core;
  return {
    bodyClass: 'dl', scripts: ['lab-explorer.js'],
    body: `
<section class="hero hero--text hero--photo" aria-labelledby="hero-title" data-scrub="pass">
  ${bgPhoto('polaris-lab', true)}
  <div class="wrap">
    <h1 class="hd" id="hero-title">${esc(c.hero.title)}</h1>
    <p class="hero__lede">${rich(c.hero.lede)}</p>
    ${ctaRow([c.hero.cta])}
  </div>
</section>

<section class="band band--tight" aria-labelledby="sov-title">
  <div class="wrap split">
    ${head({ eyebrow: c.sovereignty.eyebrow, title: c.sovereignty.title, id: 'sov-title' })}
    <div class="split__aside prose" data-reveal>${c.sovereignty.paragraphs.map((p) => `<p>${rich(p)}</p>`).join('')}</div>
  </div>
</section>

<section class="band band--deep" aria-labelledby="prob-title">
  <div class="wrap split">
    <div>${head({ eyebrow: c.problem.eyebrow, title: c.problem.title, id: 'prob-title' })}
      ${figure(G.daysMonths(c.problem.graphic), { cls: 'fig--dm', illus: true }).replace('<figure', '<figure data-reveal')}</div>
    <div class="split__aside prose" data-reveal>${c.problem.paragraphs.map((p) => `<p>${rich(p)}</p>`).join('')}</div>
  </div>
</section>

<section class="band" aria-labelledby="what-title">
  <div class="wrap">
    ${head({ eyebrow: c.whatItIs.eyebrow, title: c.whatItIs.title, id: 'what-title', lede: c.whatItIs.lede })}
    <ol class="parts">${c.whatItIs.parts.map((p, i) => `<li class="part" data-reveal data-tilt style="--d:${i}"><span class="part__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h3 class="h3">${esc(p.title)}</h3><p>${rich(p.text)}</p></li>`).join('')}</ol>
  </div>
</section>

<section class="band band--deep" aria-labelledby="mod-title">
  <div class="wrap">
    ${head({ eyebrow: c.modules.eyebrow, title: c.modules.title, id: 'mod-title', lede: c.modules.lede })}
    <div class="lab3d" data-lab3d>
      <div class="lab3d__pick" role="group" aria-label="Choose a station">${[...core, ...c.modules.addons].map((m) => `<button type="button" class="filter__btn" data-lab-pick="${m.id}" data-short="${esc(SHORT[m.id])}" aria-pressed="${m.id === 'cobot'}">${esc(SHORT[m.id])}</button>`).join('')}</div>
      <div class="lab3d__stage scene-host" data-scene="lab" data-lab="explore"><div class="scene-fallback">
    <div class="lab-map" role="group" aria-label="Lab layout: select a module to read its capabilities">
      <div class="lab-map__core"><p class="lab-map__label">${esc(c.modules.coreLabel)}</p>
        <div class="lab-map__ring">${core.filter((m) => m.id !== 'cobot').map((m) => btn(m, 'core')).join('')}</div>
        <div class="lab-map__hub">${btn(core.find((m) => m.id === 'cobot'), 'hub')}</div>
      </div>
      <div class="lab-map__addons"><p class="lab-map__label">${esc(c.modules.addonLabel)}</p>${c.modules.addons.map((m) => btn(m, 'addon')).join('')}</div>
    </div>
      </div><p class="scene-hint" aria-hidden="true">Drag to turn · select a station</p></div>
      <aside class="lab3d__info" data-lab-info aria-live="polite"></aside>
    </div>
    <div class="modules">
      <h3 class="h3 modules__label">${esc(c.modules.coreLabel)}</h3>
      <div class="modules__grid">${core.map((m) => mod(m, 'core')).join('')}</div>
      <h3 class="h3 modules__label">${esc(c.modules.addonLabel)}</h3>
      <div class="modules__grid">${c.modules.addons.map((m) => mod(m, 'addon')).join('')}</div>
    </div>
  </div>
</section>

<section class="band" aria-labelledby="stg-title">
  <div class="wrap">
    ${head({ eyebrow: c.stages.eyebrow, title: c.stages.title, id: 'stg-title' })}
    ${figure(G.stagePipeline(c.stages.rows), { cls: 'fig--stage' }).replace('<figure', '<figure data-scrub="pass"')}
    ${table({ columns: c.stages.columns, rows: c.stages.rows, caption: 'Qualification stages, the question each answers and its typical evidence', cls: 'table-wrap--stages' })}
  </div>
</section>

<section class="band band--deep evidence" aria-labelledby="ev-title">
  <div class="wrap">
    ${head({ eyebrow: c.evidence.eyebrow, title: c.evidence.title, id: 'ev-title', lede: c.evidence.lede })}
    <div class="media media--banner" data-reveal>${photo('evidence-hologram', { sizes: '(min-width: 1440px) 1320px, 92vw' })}</div>
    <div class="stack">
      ${c.evidence.layers.map((l, i) => `<article class="stack__card" style="--i:${i}">
        <span class="stack__n" aria-hidden="true">L${i + 1}</span>
        <h3 class="h3">${esc(l.title)}</h3>
        <p>${rich(l.intro)}</p>${list(l.items)}${l.outro ? `<p>${rich(l.outro)}</p>` : ''}
      </article>`).join('')}
      <article class="stack__card stack__card--signoff" style="--i:${c.evidence.layers.length}">
        <span class="stack__n" aria-hidden="true">✓</span>
        <h3 class="h3">${esc(c.evidence.signoff.title)}</h3><p>${rich(c.evidence.signoff.text)}</p>
      </article>
    </div>
  </div>
</section>

<section class="band" aria-labelledby="dep-title">
  <div class="wrap split split--steps">
    ${head({ eyebrow: c.deployment.eyebrow, title: c.deployment.title, id: 'dep-title' })}
    ${steps(c.deployment.steps, { label: c.deployment.title })}
  </div>
</section>

<section class="band band--deep" aria-labelledby="who-title">
  <div class="wrap">
    ${head({ title: c.audiences.title, id: 'who-title' })}
    <ul class="audiences">${c.audiences.items.map((a, i) => `<li data-reveal data-tilt style="--d:${i}"><span class="audiences__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>${rich(a)}</li>`).join('')}</ul>
  </div>
</section>

${closing(c.closing, '', 'falling')}
`,
  };
}

// ======================= TESTING SERVICES =======================
export function testingServices(c, q) {
  const allTables = c.explorer.groups.flatMap((g) => g.tables.map((t) => ({ ...t, group: g.id })));
  const tableHtml = (t) => `<div class="method-table" data-method-table="${t.id}">
    ${t.hideTitle ? '' : `<h3 class="h3 method-table__title" id="mt-${t.id}">${esc(t.title)}</h3>`}
    ${table({ columns: t.columns, rows: t.rows, caption: t.hideTitle ? t.title : '', cls: 'table-wrap--methods', rowAttrs: () => ` data-row` })
      .replace('<table>', `<table${t.hideTitle ? '' : ` aria-labelledby="mt-${t.id}"`}>`)}
  </div>`;
  const total = allTables.reduce((n, t) => n + t.rows.length, 0);
  return {
    bodyClass: 'ts', scripts: ['explorer.js', 'fork.js', 'quote.js'], preloadScenes: ['specimen', 'coldplate'],
    body: `
<section class="fork fork--testing" aria-labelledby="fork-title" data-fork data-scrub="pass" data-hero>
  <h1 class="fork__page" id="fork-title">${esc(c.fork.title)}</h1>
  ${forkPanel({ key: 'materials', scene: 'specimen', attrs: ' data-mode="pull"', fallback: photo('test-frame', { sizes: '(min-width: 900px) 50vw, 100vw' }), body: `
    ${eyebrow(c.fork.materials.eyebrow)}
    <h2 class="hd fork__title">${esc(c.fork.materials.title)}</h2>
    <p class="fork__lede">${rich(c.fork.materials.text)}</p>
    ${ctaRow([c.fork.materials.cta])}`, extra: `
    <div class="pull" data-pull data-t='${JSON.stringify(c.fork.materials).replace(/'/g, '&#39;').replace(/</g, '&lt;')}' hidden>
      ${G.pullCurve(c.fork.materials.axis)}
      <button class="pull__btn" type="button" data-pull-btn><span class="pull__fill" aria-hidden="true"></span><span data-pull-label>${esc(c.fork.materials.hold)}</span></button>
      <p class="illus-tag">${esc(ctx.site.illustrativeLabel)}</p>
    </div>` })}
  ${forkPanel({ key: 'chill', scene: 'coldplate', body: `
    ${eyebrow(c.fork.chill.eyebrow)}
    <h2 class="hd fork__title">${esc(c.fork.chill.title)}</h2>
    <p class="fork__lede">${rich(c.fork.chill.text)}</p>
    <ul class="fork__tags">${c.fork.chill.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <div class="cta-row"><a class="btn btn--cryo" href="${esc(ctx.site.chill.url)}" data-track="chill_opened"><span>${esc(c.fork.chill.cta)}</span><svg class="btn__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11.5 4.5M6 4.5h5.5V10"/></svg><span class="sr-only"> (opens the CHILL site)</span></a></div>` })}
  <span class="fork__seam" aria-hidden="true"></span>
</section>

<section class="hero hero--text hero--photo hero--second" id="testing" aria-labelledby="hero-title" data-scrub="pass">
  ${bgPhoto('test-lab')}
  <div class="wrap">
    <h2 class="hd hd--long" id="hero-title">${esc(c.hero.title)}</h2>
    <div class="split split--hero">
      <h3 class="h3 hero__sub">${esc(c.hero.subtitle)}</h3>
      <div class="split__aside"><p class="lede">${rich(c.hero.text)}</p>
      <ul class="industry-row" aria-label="Industries named above">${c.hero.industries.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>
    </div>
  </div>
</section>

<section class="band band--deep" aria-labelledby="ex-title">
  <div class="wrap">
    <header class="sec-head"><p class="eyebrow">${total} methods · ${allTables.length} tables</p><h2 class="h2" id="ex-title">${esc(c.explorer.label)}</h2></header>
    <div class="explorer__tools" data-explorer-tools hidden>
      <label class="field field--search"><span class="field__label">Search</span><input type="search" data-explorer-search placeholder="${esc(c.explorer.placeholder)}" autocomplete="off"></label>
      <div class="filter" role="group" aria-label="Filter by category">
        <button type="button" class="filter__btn" aria-pressed="true" data-filter="all">${esc(c.explorer.allLabel)}</button>
        ${allTables.map((t) => `<button type="button" class="filter__btn" aria-pressed="false" data-filter="${t.id}">${esc(t.title)}</button>`).join('')}
      </div>
      <p class="explorer__count" data-explorer-count aria-live="polite"></p>
    </div>
    ${c.explorer.groups.map((g) => `<section class="method-group" aria-labelledby="mg-${g.id}" data-method-group>
      <h2 class="h2 method-group__title" id="mg-${g.id}">${esc(g.title)}</h2>
      ${g.tables.map(tableHtml).join('')}
    </section>`).join('')}
    <p class="explorer__empty" data-explorer-empty hidden>No method matches. Any other tests can be quoted through <a href="mailto:${esc(ctx.site.email)}">${esc(ctx.site.email)}</a>.</p>
  </div>
</section>

<section class="band" aria-labelledby="temp-title">
  <div class="wrap">
    <header class="sec-head"><p class="eyebrow">Tensile · Fatigue · Charpy</p><h2 class="h2" id="temp-title">${esc(c.temperature.title)}</h2></header>
    ${figure(G.tempScale(c.temperature), { caption: c.temperature.note, cls: 'fig--temp' }).replace('<figure', '<figure data-scrub="pass"')}
    <div class="curves">
      ${figure(G.stressStrain(c.curves.tensile.labels), { caption: `**${c.curves.tensile.title}.**`, illus: true, cls: 'fig--curve' }).replace('<figure', '<figure data-scrub="pass"')}
      ${figure(G.snCurve(c.curves.fatigue.labels), { caption: `**${c.curves.fatigue.title}.**`, illus: true, cls: 'fig--curve' }).replace('<figure', '<figure data-scrub="pass"')}
    </div>
  </div>
</section>

<section class="band band--deep" aria-labelledby="pr-title">
  <div class="wrap split">
    <div>${head({ title: c.pressure.title, id: 'pr-title', level: 2 })}<p class="lede">${rich(c.pressure.intro)}</p>
      ${figure(G.pressureTrace(), { illus: true, cls: 'fig--wide' }).replace('<figure', '<figure data-scrub="pass"')}</div>
    <div class="split__aside">${list(c.pressure.items, 'list list--defs')}<p class="note">${rich(c.pressure.outro)}</p></div>
  </div>
</section>

<section class="band" aria-labelledby="sp-title">
  <div class="wrap split">
    <div>${head({ title: c.specimens.title, id: 'sp-title' })}<p class="lede">${rich(c.specimens.intro)}</p>
      ${figure(G.plateMap(), { illus: true, cls: 'fig--plate' }).replace('<figure', '<figure data-reveal')}</div>
    <div class="split__aside">${list(c.specimens.items, 'list list--defs')}</div>
  </div>
</section>

<section class="band band--deep" aria-labelledby="th-title">
  <div class="wrap split">
    <div>${head({ title: c.thermal.title, id: 'th-title' })}<p class="lede">${rich(c.thermal.intro)}</p>
      ${figure(G.thermalProfile(), { illus: true, cls: 'fig--wide' }).replace('<figure', '<figure data-scrub="pass"')}</div>
    <div class="split__aside">${list(c.thermal.items, 'list list--defs')}</div>
  </div>
</section>

<section class="band" aria-labelledby="rp-title">
  <div class="wrap split">
    ${head({ title: c.reporting.title, id: 'rp-title' })}
    <div class="split__aside">${list(c.reporting.items, 'list list--ticks')}</div>
  </div>
</section>

${quoteTool(q, 2)}
${closing(c.closing, '', 'falling-2')}
`,
  };
}

// ======================= QUICK TURN =======================
export function quickTurn(c) {
  const procPhoto = { sls: 'sls', fdm: 'fdm-bracket', cfc: 'cf-bracket', ceramics: 'ceramics' };
  const proc = (p) => `<section class="band process ${p.id === 'lpbf' ? 'band--deep' : ''}" id="${p.id}" aria-labelledby="p-${p.id}">
    ${procPhoto[p.id] ? `<div class="wrap"><div class="media media--banner media--process" data-reveal>${photo(procPhoto[p.id], { sizes: '(min-width: 1440px) 1320px, 92vw' })}</div></div>` : ''}
    <div class="wrap split">
      <div>
        <h2 class="h2" id="p-${p.id}">${esc(p.title)}</h2>
        <p class="lede">${rich(p.intro)}</p>
        ${table({ columns: p.columns, rows: p.rows, caption: `${p.title}: specifications`, cls: 'table-wrap--spec' })}
        <p class="scale-chip"><a href="#volumes" data-show-vol="${c.volumes.items.filter((v) => v.section === p.id).map((v) => v.id).join(' ')}">Compare build volume at scale</a></p>
      </div>
      <div class="split__aside">${notes(p.notes)}
        ${p.workflow ? `<h3 class="h3">${esc(p.workflowTitle)}</h3>${steps(p.workflow, { label: 'LPBF development workflow' })}` : ''}
      </div>
    </div>
  </section>`;
  return {
    bodyClass: 'qt', scripts: ['volumes.js'],
    body: `
<section class="hero hero--text hero--photo" aria-labelledby="hero-title" data-scrub="pass">
  ${bgPhoto('printed-parts', true)}
  <div class="wrap">
    <h1 class="hd" id="hero-title">${esc(c.hero.title)}</h1>
    <p class="hero__lede hero__lede--wide">${rich(c.hero.lede)}</p>
  </div>
</section>

<section class="band band--deep" id="volumes" aria-labelledby="vol-title" data-scrub="pass">
  <div class="wrap">
    <header class="sec-head"><p class="eyebrow">SLS · FDM · Composites · Ceramics · LPBF</p><h2 class="h2" id="vol-title">${esc(c.volumes.title)}</h2><p class="lede">${esc(c.volumes.hint)}</p></header>
    <div class="vol-tools" role="group" aria-label="Highlight a system" data-vol-tools hidden>
      ${c.volumes.items.map((v) => `<button type="button" class="filter__btn" aria-pressed="false" data-vol-btn="${v.id}">${esc(v.label)}</button>`).join('')}
    </div>
    <div class="vol-host scene-host" data-scene="volumes" data-vol-scene>
      <div class="scene-fallback">${figure(G.volumes(c.volumes.items), { cls: 'fig--vol' })}</div>
      <p class="scene-hint" aria-hidden="true">Drag or use ← → to rotate</p>
      <script type="application/json" data-vol-data>${JSON.stringify(c.volumes.items).replace(/</g, '\\u003c')}</script>
    </div>
    ${table({ columns: ['System', 'Stated build volume (W × D × H)'], rows: c.volumes.items.map((v) => [v.label, v.text]), caption: 'Build volumes shown in the drawing', cls: 'table-wrap--compact', rowAttrs: (r, i) => ` data-vol-row="${c.volumes.items[i].id}"` })}
  </div>
</section>

${c.processes.map(proc).join('')}

<section class="band" aria-labelledby="re-title">
  <div class="wrap split split--steps">
    <div>${head({ eyebrow: c.reverse.eyebrow, title: c.reverse.title, id: 're-title', lede: c.reverse.intro })}${notes(c.reverse.notes)}</div>
    ${steps(c.reverse.steps, { label: 'Reverse engineering steps' })}
  </div>
</section>

<section class="band band--deep" aria-labelledby="df-title">
  <div class="wrap">
    ${head({ eyebrow: c.different.eyebrow, title: c.different.title, id: 'df-title' })}
    <ul class="grid-list">${c.different.items.map((it, i) => `<li data-reveal data-tilt style="--d:${i}">${item(it)}</li>`).join('')}</ul>
    <p class="note">${rich(c.different.after)}</p>
  </div>
</section>

${closing(c.closing, '', 'falling-2')}
`,
  };
}

// ======================= WHY ASTRO =======================
export function whyAstro(c) {
  return {
    bodyClass: 'wa', scripts: [],
    body: `
<section class="hero hero--text hero--photo" aria-labelledby="hero-title" data-scrub="pass">
  ${bgPhoto('test-frame', true)}
  <div class="wrap">
    <h1 class="hd" id="hero-title">${esc(c.hero.title)}</h1>
    <p class="hero__caps">${rich(c.hero.lede)}</p>
  </div>
</section>

<section class="band band--deep" aria-labelledby="bf-title">
  <div class="wrap split">
    ${head({ eyebrow: c.builtFor.eyebrow, title: c.builtFor.title, id: 'bf-title' })}
    <div class="split__aside">${list(c.builtFor.items, 'list list--defs')}</div>
  </div>
</section>

<section class="band" aria-labelledby="cp-title">
  <div class="wrap">
    ${head({ eyebrow: c.campus.eyebrow, title: c.campus.title, id: 'cp-title', lede: c.campus.intro })}
    <ol class="parts">${c.campus.units.map((u, i) => `<li class="part" data-reveal data-tilt style="--d:${i}"><span class="part__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><p>${item(u)}</p></li>`).join('')}</ol>
    ${figure(G.custodyFlow(c.campus.units, c.campus.flow), { cls: 'fig--custody', caption: c.campus.outro, illus: true }).replace('<figure', '<figure data-scrub="pass"')}
  </div>
</section>

<section class="band band--deep" aria-labelledby="st-title">
  <div class="wrap split">
    ${head({ eyebrow: c.standards.eyebrow, title: c.standards.title, id: 'st-title' })}
    <div class="split__aside">${list(c.standards.items, 'list list--ticks')}
      <h3 class="h3">${esc(c.standards.leadershipTitle)}</h3>${list(c.standards.leadership, 'list list--ticks')}</div>
  </div>
</section>

<section class="band band--tight" aria-labelledby="rg-title">
  <div class="wrap split">
    ${head({ eyebrow: c.rigs.eyebrow, title: c.rigs.title, id: 'rg-title' })}
    <div class="split__aside prose" data-reveal><p>${rich(c.rigs.text)}</p></div>
  </div>
</section>

<section class="band band--deep" aria-labelledby="dp-title">
  <div class="wrap split">
    ${head({ eyebrow: c.deployable.eyebrow, title: c.deployable.title, id: 'dp-title' })}
    <div class="split__aside prose" data-reveal><p>${rich(c.deployable.text)}</p>${ctaRow([c.deployable.cta])}</div>
  </div>
</section>

${closing(c.closing, '', 'falling')}
`,
  };
}

// ======================= QUOTE TOOL =======================
// One tool, two places: the Instant Quote page and the bottom of the testing page. Rates: content/quote-config.json.
export function quoteTool(q, h = 1) {
  const C = q.copy, H = `h${h}`, H2 = `h${h + 1}`, H3 = `h${h + 2}`;
  const money = (n) => '$' + n.toLocaleString('en-US');
  const mail = `<a href="mailto:${esc(q.contactEmail)}">${esc(q.contactEmail)}</a>`;
  const step = (n, t, sub, id) => `<header class="qt-step"><span class="qt-step__n" aria-hidden="true">${n}</span><div><${H2} class="qt-step__t" id="${id}">${esc(t)}</${H2}><p>${esc(sub)}</p></div></header>`;
  const field = (id, label, ph, attrs = '') => `<label class="qt-field"><span>${esc(label)}</span><input id="${id}" placeholder="${esc(ph)}" autocomplete="off"${attrs}></label>`;
  const stepper = (name, attr) => `<span class="qt-num"><button type="button" data-dec aria-label="Fewer: ${esc(name)}">−</button><input inputmode="numeric" value="0" aria-label="Quantity: ${esc(name)}" ${attr}><button type="button" data-inc aria-label="More: ${esc(name)}">+</button></span>`;
  const pill = (t = q.limited.pill) => `<span class="qt-pill" data-pill>${esc(t)}</span>`;
  // None / All / Some selector used by machining, finishing and raw data
  const pick = (id, label, price, note, unit = '/ specimen') => `<div class="qt-pick" data-pick="${id}" role="group" aria-labelledby="qp-${id}">
      <div class="qt-pick__txt"><b id="qp-${id}">${esc(label)}</b><span class="qt-price">${id === 'machining' ? '' : '+'}${money(price)} ${unit}</span>${note ? `<small>${esc(note)}</small>` : ''}</div>
      <div class="qt-pick__ctl"><div class="qt-seg">${[['none', 'None'], ['all', 'All'], ['some', 'Some']].map(([m, t]) => `<button type="button" data-mode="${m}" aria-pressed="${m === 'none'}">${t}${m === 'all' ? '<i data-all></i>' : ''}</button>`).join('')}</div>
      <div class="qt-slide" data-some><div>${stepper(label, 'data-some-n')}<span data-pick-of></span></div></div></div>
      <output class="qt-line" data-pick-line></output></div>`;
  const details = (it) => {
    const f = [];
    if (it.temp) f.push({ id: 'temp', label: 'Temperature', placeholder: it.temp });
    if (it.fatigue) f.push({ id: 'cycles', label: 'Cycles per specimen', placeholder: 'e.g. 10,000,000' }, { id: 'hz', label: 'Frequency (Hz)', placeholder: it.strain ? 'e.g. 0.5' : 'e.g. 30' }, { id: 'r', label: 'R ratio', placeholder: it.strain ? 'e.g. -1' : 'e.g. 0.1' }, it.strain ? { id: 'load', label: 'Max strain', placeholder: 'e.g. 0.8%' } : { id: 'load', label: 'Max stress', placeholder: 'e.g. 60 ksi' });
    f.push(...(it.fields || []));
    const parts = [];
    if (it.perElement) parts.push(`<div class="qt-el"><span><b>Elements per specimen</b> <span class="qt-price">+${money(it.perElement)} each</span></span>${stepper(it.name + ', elements', `data-elements="${it.id}"`)}<label class="qt-field"><span>Which elements</span><input data-f="elements" data-label="Elements" placeholder="e.g. Al, V, Fe" autocomplete="off"></label></div>`);
    if (it.choices) parts.push(`<div class="qt-chips" role="group" aria-label="${esc(it.choices.label)}" data-choices="${esc(it.choices.label)}"${it.choices.single ? ' data-single' : ''}><span>${esc(it.choices.label)}</span>${it.choices.options.map((o) => `<button type="button" aria-pressed="false" data-opt="${esc(o)}">${esc(o)}</button>`).join('')}</div>`);
    if (f.length) parts.push(`<div class="qt-fields">${f.map((x) => `<label class="qt-field"><span>${esc(x.label)}</span><input data-f="${x.id}" data-label="${esc(x.label)}" placeholder="${esc(x.placeholder)}" autocomplete="off"></label>`).join('')}</div>`);
    if (it.fatigue) parts.push(`<p class="qt-run" data-run aria-live="polite">First ${q.fatigue.includedHours} hours included per specimen. Add cycles and frequency to price extra hours at ${money(q.fatigue.rates[it.fatigue])} each.</p>`);
    return parts.length ? `<div class="qt-slide qt-more" data-more><div>${parts.join('')}</div></div>` : '';
  };
  const row = (it, g) => `<li class="qt-row" data-item="${it.id}">
      <div class="qt-row__main"><span class="qt-row__name">${esc(it.name)}${it.limited && !g.limited ? ' ' + pill() : ''}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>
      <span class="qt-row__price">${money(it.price)}</span>${stepper(it.full || it.name, 'data-qty')}<output class="qt-line" data-line></output></div>${details(it)}</li>`;
  const cat = (c) => `<section class="qt-cat" id="qc-${c.id}" data-cat="${c.id}" aria-label="${esc(c.label)}">${c.groups.map((g) => `<div class="qt-card"><div class="qt-card__h"><${H3}>${esc(g.title)}</${H3}>${g.limited ? pill() : ''}</div><ul class="qt-rows">${g.items.map((it) => row(it, g)).join('')}</ul>${g.note ? `<p class="qt-note">${esc(g.note)}</p>` : ''}</div>`).join('')}
      ${c.id === 'dynamic' ? `<p class="qt-note qt-note--card">First ${q.fatigue.includedHours} hours included per specimen. Each additional hour is ${money(q.fatigue.rates.room)} at room temp and ${money(q.fatigue.rates.extreme)} at elevated or cryogenic. Run time in hours = cycles ÷ (Hz × 3,600).</p>` : ''}</section>`;
  const T = q.turnaround, R = q.reporting;
  return `
<section class="band quote" id="quote" aria-labelledby="q-title">
  <div class="wrap">
    <header class="qt-head">
      <div><${H} class="hd hd--2" id="q-title">${esc(C.title)}</${H}>
        <p class="lede">${esc(C.lede)}</p>
        <p class="qt-limited" data-limited-note>${esc(q.limited.note)}</p></div>
      <p class="qt-banner"><b>${esc(C.banner)}</b>${esc(C.bannerNote)}</p>
    </header>
    <form class="qt" data-quote novalidate>
      <div class="qt-main">
        <section aria-labelledby="qs-1">${step(1, 'Prep', 'Pick prep for each specimen. Finishing is an add-on.', 'qs-1')}
          <div class="qt-card">
            <div class="qt-seg qt-seg--wide" role="group" aria-label="Material type" data-material>${q.custom.materials.map((m, i) => `<button type="button" data-mat="${m.id}" aria-pressed="${!i}">${esc(m.label)}</button>`).join('')}</div>
            <div class="qt-fields qt-fields--2">${field('q-matl', 'Material *', 'e.g. Ti-6Al-4V, LPBF, HIP', ' required')}${field('q-dims', 'Specimen dimensions *', 'e.g. 0.25 in dia x 4 in', ' required')}</div>
            <p class="qt-ready" data-ready><span><b>${esc(q.prep.ready.label)}</b><small>No machining needed</small></span><span class="qt-price">${money(q.prep.ready.price)}</span></p>
            ${pick('machining', q.prep.machining.label, q.prep.machining.price, q.prep.machining.note)}
            ${pick('finishing', q.prep.finishing.label, q.prep.finishing.price, q.prep.finishing.note)}
            <p class="qt-note">Prep counts your tensile, compression, bend, Charpy and fatigue specimens.</p>
            <label class="qt-check"><input type="checkbox" id="q-edm"><span>${esc(q.custom.edm)}<small>${esc(q.custom.edmNote)}</small></span></label>
          </div></section>
        <section aria-labelledby="qs-2">${step(2, 'Tests', 'Set the quantity for each test. Prices are per specimen unless noted.', 'qs-2')}
          <div class="qt-tabs" role="tablist" aria-label="Test categories" hidden>${q.categories.map((c, i) => `<button type="button" role="tab" id="qtab-${c.id}" aria-controls="qc-${c.id}" aria-selected="${!i}" tabindex="${i ? -1 : 0}" data-tab="${c.id}">${esc(c.label)}<i data-badge hidden></i></button>`).join('')}</div>
          ${q.categories.map(cat).join('')}</section>
        <section aria-labelledby="qs-3">${step(3, 'Eng. + reporting', 'One fee per order, worked out from your prep and tests.', 'qs-3')}
          <div class="qt-card">
            <div class="qt-tiers"><div data-tier="flat"><span>Up to ${money(R.threshold)}</span><b>${money(R.flat)}</b></div><div data-tier="percent"><span>Over ${money(R.threshold)}</span><b>${R.percent}%</b></div></div>
            <p class="qt-note" data-fee-note>${esc(R.note)} ${esc(R.combine)}</p>
            ${pick('raw', q.rawData.label, q.rawData.price, '')}
          </div></section>
        <section aria-labelledby="qs-4">${step(4, 'Turnaround', 'Nothing to add to your total.', 'qs-4')}
          <div class="qt-card">
            <dl class="qt-turn">${T.order.map((k) => `<div data-turn="${k}"><dt>${esc(T[k].label)}</dt><dd>${esc(T[k].time)}</dd></div>`).join('')}</dl>
            <p class="qt-note" data-turn-note>${esc(T.note)}</p>
            <label class="qt-check"><input type="checkbox" id="q-fast"><span>${esc(T.expedite)}<small>${esc(T.expediteNote)}</small></span></label>
          </div></section>
        <section aria-labelledby="qs-5">${step('✓', 'Your details', 'So ASTRO knows who to approve the quote for.', 'qs-5')}
          <div class="qt-card"><div class="qt-fields qt-fields--3">
            <label class="qt-field"><span>Name *</span><input id="q-name" autocomplete="name" required></label>
            <label class="qt-field"><span>Email *</span><input id="q-email" type="email" autocomplete="email" required></label>
            <label class="qt-field"><span>Company *</span><input id="q-co" autocomplete="organization" required></label></div>
            <label class="qt-field"><span>Notes</span><textarea id="q-notes" rows="2" maxlength="600" placeholder="Program, PO to combine with, standards, test directions"></textarea></label></div></section>
      </div>
      <aside class="qt-sum" aria-labelledby="q-sum-t" id="q-sum">
        <${H2} class="qt-sum__t" id="q-sum-t" tabindex="-1">Your total</${H2}>
        <p class="qt-empty" data-empty>Add a test to see your price.</p>
        <ul class="qt-picks" data-picks></ul>
        <dl class="qt-math">
          <div data-m="prep"><dt>Prep</dt><dd>$0</dd></div><div data-m="tests"><dt>Tests</dt><dd>$0</dd></div>
          <div data-m="hours" hidden><dt>Extra fatigue hours</dt><dd>$0</dd></div>
          <div data-m="fee"><dt>Reporting fee</dt><dd>$0</dd></div><div data-m="raw" hidden><dt>Raw data</dt><dd>$0</dd></div>
          <div class="qt-math__total" data-m="total"><dt>Total</dt><dd>$0</dd></div></dl>
        <p class="qt-flags" data-flags hidden></p>
        <button type="button" class="btn btn--primary btn--block" id="q-send">Submit quote</button>
        <button type="button" class="btn btn--ghost btn--block" id="q-pdf">Download PDF</button>
        <p class="qt-msg" id="q-msg" role="status">${esc(q.approval)}</p>
        <p class="sr-only" aria-live="polite" data-say></p>
      </aside>
    </form>
    <div class="qt-bar" data-bar hidden><span>Total <b data-bar-total>$0</b></span><a class="btn btn--primary" href="#q-sum">Review quote</a></div>
    <dialog class="qt-dialog" data-dialog aria-labelledby="qd-t">
      <button type="button" class="qt-dialog__x" data-close aria-label="Close">×</button>
      <p class="h3 qt-dialog__t" id="qd-t" role="heading" aria-level="2">Send your quote to ASTRO</p>
      <p>Saved to your downloads: <b data-file></b>. Pick your email and the message is addressed to ${mail}.</p>
      <div class="qt-send" data-send></div>
      <p class="qt-send__after" data-after role="status"></p>
    </dialog>
    <noscript><p class="note">These are the current prices. To build a quote without JavaScript, email your material, quantities and tests to ${mail}.</p></noscript>
  </div>
</section>
<script type="application/json" id="quote-config">${JSON.stringify({ ...q, _comment: undefined, pdf: { ...q.pdf, library: ctx.base + q.pdf.library } }).replace(/</g, '\\u003c')}</script>
`;
}

export const instantQuote = (page, q) => ({ bodyClass: 'iq', scripts: ['quote.js'], body: quoteTool(q, 1) });

// ======================= SUPPLIER TERMS =======================
export function supplierTerms(c) {
  const out = [];
  let inList = false;
  for (const b of c.blocks) {
    if (b.type === 'li') { if (!inList) { out.push('<ol class="terms">'); inList = true; } out.push(`<li><strong>${esc(b.lead)}</strong> ${esc(b.text)}</li>`); continue; }
    if (inList) { out.push('</ol>'); inList = false; }
    if (b.type === 'h1') out.push(`<h1 class="hd hd--2">${esc(b.text)}</h1>`);
    else if (b.type === 'h2') out.push(`<h2 class="h3">${esc(b.text)}</h2>`);
    else if (b.type === 'h3' || b.type === 'h4') out.push(`<p class="eyebrow">${esc(b.text)}</p>`);
    else out.push(`<p>${esc(b.text)}</p>`);
  }
  if (inList) out.push('</ol>');
  return { bodyClass: 'doc', scripts: [], body: `<section class="band doc"><div class="wrap wrap--narrow prose">${out.join('\n')}</div></section>` };
}

// ======================= PRIVACY =======================
export function privacy(c) {
  const on = !!ctx.site.analytics.posthogKey, mail = `<a href="mailto:${esc(ctx.site.email)}">${esc(ctx.site.email)}</a>`;
  return { bodyClass: 'doc', scripts: [], body: `<section class="band doc"><div class="wrap wrap--narrow prose"><h1 class="hd hd--2">${esc(c.title)}</h1>
${c.sections.filter((s) => on || !s.analytics).map((s) => `<h2 class="h3 doc__h">${esc(s.title)}</h2>${s.text ? `<p>${esc(s.text).replace('{email}', mail)}</p>` : ''}${s.items ? list(s.items, 'list list--ticks') : ''}`).join('\n')}</div></section>` };
}

// ======================= 404 =======================
export function notFound(site) {
  return {
    bodyClass: 'nf', scripts: [],
    body: `<section class="hero hero--text hero--404" aria-labelledby="hero-title">
  <div class="hero__glow" aria-hidden="true"></div>
  <div class="wrap">
    <p class="eyebrow">404</p>
    <h1 class="hd hd--2" id="hero-title">We couldn't find the page you were looking for.</h1>
    <p class="lede">This is either because there is an error in the URL entered into your web browser, or the page you are looking for has been moved or deleted.</p>
    <p><a class="link-arrow" href="${esc(url('/'))}">Return to the homepage</a></p>
    <ul class="list list--links">${site.nav.slice(1).map((n) => `<li><a href="${esc(url(n.href))}">${esc(n.label)}</a></li>`).join('')}</ul>
  </div>
</section>`,
  };
}
