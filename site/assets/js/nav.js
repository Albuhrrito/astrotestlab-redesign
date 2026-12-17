// Navigation: search palette (Ctrl/⌘K or "/"), "on this page" rail, scroll ring (back to top), chain stage jumps.
const root = document.documentElement;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const base = (document.querySelector('link[rel="stylesheet"][href*="/assets/css/"]')?.getAttribute('href') || '').split('/assets/')[0];

// ---------- search palette ----------
const dlg = document.querySelector('[data-palette]');
const input = dlg?.querySelector('[data-palette-input]');
const list = dlg?.querySelector('[data-palette-list]');
const status = dlg?.querySelector('[data-palette-status]');
let index = null, results = [], active = 0, opener = null;
const ORDER = ['Page', 'Section', 'Test method', 'Lab module', 'Printing', 'Alloy', 'Supplier terms'];
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function loadIndex() {
  if (index) return index;
  const r = await fetch(`${base}/assets/search-index.json?v=${root.dataset.v || ''}`);
  index = (await r.json()).map((e) => ({ ...e, h: norm(`${e.t} ${e.s || ''} ${e.c || ''} ${e.k}`), ht: norm(e.t) }));
  return index;
}
function search(q) {
  const toks = norm(q).trim().split(/\s+/).filter(Boolean);
  if (!toks.length) return index.filter((e) => e.k === 'Page' || (e.k === 'Section' && e.s === 'Testing Services')).slice(0, 14);
  const scored = [];
  for (const e of index) {
    if (!toks.every((t) => e.h.includes(t))) continue;
    let s = 0;
    for (const t of toks) { if (e.ht.startsWith(t)) s += 6; else if (e.ht.includes(t)) s += 3; else s += 1; }
    s += (ORDER.length - ORDER.indexOf(e.k)) * 0.2;
    scored.push([s, e]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, 40).map((x) => x[1]);
}
function mark(text, q) {
  const toks = q.trim().split(/\s+/).filter((x) => x.length > 1).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!toks.length) return escHtml(text);
  const re = new RegExp(`(${toks.join('|')})`, 'ig');
  return text.split(re).map((part, i) => (i % 2 ? `<mark>${escHtml(part)}</mark>` : escHtml(part))).join('');
}
function render() {
  if (!index) return;
  const q = input.value;
  results = search(q);
  active = 0;
  let last = '';
  list.innerHTML = results.map((e, i) => {
    const head = e.k !== last ? `<li class="palette__group" role="presentation">${escHtml(e.k)}</li>` : '';
    last = e.k;
    return `${head}<li role="option" id="pal-${i}" class="palette__item" data-i="${i}" aria-selected="${i === 0}"><a href="${e.u}" tabindex="-1"><span class="palette__t">${mark(e.t, q)}<span class="sr-only">, ${escHtml(e.k)}</span></span>${e.s ? `<span class="palette__s">${mark(e.s.length > 110 ? e.s.slice(0, 108) + '…' : e.s, q)}</span>` : ''}</a></li>`;
  }).join('') || `<li class="palette__empty" role="presentation">No match. Any other tests can be quoted through sales@astrotestlab.com.</li>`;
  if (results.length) input.setAttribute('aria-activedescendant', 'pal-0'); else input.removeAttribute('aria-activedescendant');
  input.setAttribute('aria-expanded', String(results.length > 0));
  status.textContent = `${results.length} result${results.length === 1 ? '' : 's'}`;
}
function move(d) {
  if (!results.length) return;
  active = (active + d + results.length) % results.length;
  list.querySelectorAll('[role="option"]').forEach((li) => li.setAttribute('aria-selected', String(+li.dataset.i === active)));
  const el = list.querySelector(`#pal-${active}`);
  el?.scrollIntoView({ block: 'nearest' });
  input.setAttribute('aria-activedescendant', `pal-${active}`);
}
function go(i) {
  const e = results[i];
  if (!e) return;
  const target = new URL(e.u, location.href);
  const samePage = target.pathname === location.pathname && target.hash;
  if (samePage) opener = null; // focus moves to the target instead
  close();
  if (samePage) {
    const el = document.getElementById(target.hash.slice(1));
    if (el?.closest('[hidden]')) {
      const s = document.querySelector('[data-explorer-search]');
      if (s) { s.value = ''; s.dispatchEvent(new Event('input')); }
      document.querySelector('[data-filter="all"]')?.click();
    }
    if (el) { el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); history.replaceState(null, '', target.hash); el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); return; }
  }
  location.href = e.u;
}
async function open() {
  if (!dlg || dlg.open) return;
  opener = document.activeElement;
  dlg.showModal();
  root.classList.add('palette-open');
  input.value = '';
  list.innerHTML = '<li class="palette__empty" role="presentation">Loading…</li>';
  try { await loadIndex(); render(); } catch (e) { list.innerHTML = '<li class="palette__empty" role="presentation">Search is unavailable offline.</li>'; }
  input.focus();
}
function close() { if (dlg?.open) dlg.close(); }
if (dlg) {
  dlg.addEventListener('close', () => { root.classList.remove('palette-open'); opener?.focus?.({ preventScroll: true }); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); go(active); }
  });
  list.addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); go(+li.dataset.i); } });
  list.addEventListener('mousemove', (e) => { const li = e.target.closest('[data-i]'); if (li && +li.dataset.i !== active) { active = +li.dataset.i - 0; move(0); } });
  document.querySelectorAll('[data-palette-open]').forEach((b) => b.addEventListener('click', open));
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); dlg.open ? close() : open(); }
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelectorAll('.search-btn__kbd').forEach((k) => { k.textContent = '⌘K'; });
}

// ---------- on-this-page rail ----------
const rail = document.querySelector('[data-rail]');
if (rail && 'IntersectionObserver' in window) {
  const links = [...rail.querySelectorAll('[data-rail-link]')];
  const targets = links.map((a) => document.getElementById(a.dataset.railLink)).filter(Boolean);
  const sections = targets.map((h) => h.closest('section') || h);
  const visible = new Map();
  const setActive = () => {
    let best = null, bestTop = -Infinity;
    sections.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top <= window.innerHeight * 0.4 && r.top > bestTop) { bestTop = r.top; best = i; } });
    links.forEach((a, i) => { const on = i === (best ?? 0); a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
  };
  const io = new IntersectionObserver((en) => { en.forEach((x) => visible.set(x.target, x.isIntersecting)); setActive(); }, { rootMargin: '-35% 0px -55% 0px' });
  sections.forEach((s) => io.observe(s));
  let railTick = false;
  window.addEventListener('scroll', () => { if (railTick || rail.offsetParent === null) return; railTick = true; requestAnimationFrame(() => { railTick = false; setActive(); }); }, { passive: true });
  rail.addEventListener('keydown', (e) => { if (e.key === 'Escape') rail.classList.add('is-quiet'); });
  rail.addEventListener('pointerleave', () => rail.classList.remove('is-quiet'));
  rail.addEventListener('focusout', (e) => { if (!rail.contains(e.relatedTarget)) rail.classList.remove('is-quiet'); });
  links.forEach((a) => a.addEventListener('click', (e) => {
    const t = document.getElementById(a.dataset.railLink);
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + t.id);
    t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
  }));
  setActive();
}

// ---------- scroll ring ----------
const ring = document.querySelector('[data-scroll-ring]');
if (ring) {
  const fill = ring.querySelector('.scroll-ring__fill');
  let ticking = false;
  const upd = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    fill.style.strokeDashoffset = String(1 - p);
    const on = window.scrollY > 360;
    ring.classList.toggle('is-on', on);
    ring.tabIndex = on ? 0 : -1;
    ring.toggleAttribute('aria-hidden', !on);
    ring.setAttribute('aria-label', `Back to top (${Math.round(p * 100)}% read)`);
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
  ring.addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); document.getElementById('main')?.focus({ preventScroll: true }); });
  upd();
}

// ---------- chain: stage buttons jump to that stage of the pinned sequence ----------
const chain = document.querySelector('.chain');
chain?.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
  const i = +b.dataset.go, n = chain.querySelectorAll('[data-go]').length;
  if (chain.classList.contains('is-pinned')) {
    const top = chain.getBoundingClientRect().top + window.scrollY;
    const span = chain.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + span * ((i + 0.5) / n), behavior: reduced() ? 'auto' : 'smooth' });
  } else {
    b.closest('.chain__stage')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
  }
}));
