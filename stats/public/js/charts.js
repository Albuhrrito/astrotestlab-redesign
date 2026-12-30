// The 2D charts. Each takes a container and data, and draws in SVG. Exact values are in the tooltips and the tables.
import { longDay, hourName, plural } from './model.js';

const NS = 'http://www.w3.org/2000/svg';
export const still = () => document.documentElement.classList.contains('still');
export function el(tag, attrs = {}, ...kids) {
  const html = attrs.html || !SVG.has(tag), n = html ? document.createElement(tag) : document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || k === 'html') continue; if (k === 'vars') for (const [p, x] of Object.entries(v)) n.style.setProperty(p, x); else n.setAttribute(k, v); }
  n.append(...kids.flat().filter((k) => k != null)); return n;
}
const SVG = new Set(['svg', 'g', 'path', 'rect', 'circle', 'line', 'text', 'defs', 'clipPath', 'linearGradient', 'stop', 'ellipse', 'title']);
const frame = (box, w, h, label) => { const s = el('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': label }); box.replaceChildren(s); return s; };
const nice = (max) => { if (max <= 4) return 4; const p = 10 ** Math.floor(Math.log10(max)); return [1, 2, 4, 5, 8, 10].map((k) => k * p).find((v) => v >= max && v % 4 === 0) || Math.ceil(max / (4 * p)) * 4 * p; };
const width = (box) => Math.max(280, Math.round(box.clientWidth));
const empty = (box, text) => box.replaceChildren(el('p', { class: 'empty' }, text));

/* ---------- tooltip ---------- */
const tipEl = document.getElementById('tip');
export function tip(e, head, body) {
  if (!e) { tipEl.hidden = true; return; }
  tipEl.replaceChildren(el('b', {}, head), ...[].concat(body).map((t) => el('span', {}, t, el('br'))));
  tipEl.hidden = false;
  const r = tipEl.getBoundingClientRect(), x = Math.min(innerWidth - r.width - 8, Math.max(8, e.clientX + 14)), y = e.clientY - r.height - 14;
  tipEl.style.transform = `translate(${x}px, ${y < 8 ? e.clientY + 18 : y}px)`;
}
const hover = (n, head, body) => { n.addEventListener('pointermove', (e) => tip(e, head, body)); n.addEventListener('pointerleave', () => tip()); };

const grow = (n, frames, delay = 0, duration = 900) => { if (!still()) n.animate(frames, { duration, delay, easing: 'cubic-bezier(.2,.7,0,1)', fill: 'backwards' }); };

/* ---------- visitors each day: a flight path for ASTRO, a filling pool for CHILL ---------- */
export function daily(box, vm) {
  const W = width(box), H = W < 560 ? 250 : 322, L = 34, R = 26, T = 30, B = 30, s = vm.series, max = nice(Math.max(...s.map((d) => d.visitors)));
  const X = (i) => L + (i / (s.length - 1)) * (W - L - R), Y = (v) => H - B - (v / max) * (H - T - B);
  const svg = frame(box, W, H, `Visitors each day for the last ${vm.days} days`);
  for (const v of [0, max / 2, max]) svg.append(el('line', { class: 'gridline', x1: L, x2: W - R, y1: Y(v), y2: Y(v) }), el('text', { x: L - 8, y: Y(v) + 5, 'text-anchor': 'end' }, String(v)));
  const ticks = W < 520 ? 3 : Math.min(6, s.length - 1);
  for (let k = 0; k <= ticks; k++) { const i = Math.round((k / ticks) * (s.length - 1)); svg.append(el('text', { x: X(i), y: H - 6, 'text-anchor': k === ticks ? 'end' : k ? 'middle' : 'start' }, i === s.length - 1 ? 'Today' : longDay(s[i].d, { weekday: undefined }))); }
  const pts = s.map((d, i) => [X(i), Y(d.visitors)]), path = pts.map((p, i) => (i ? 'L' : 'M') + p.map((n) => n.toFixed(1)).join(' ')).join('');
  const area = path + `L${X(s.length - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z`;
  svg.append(el('path', { class: 'area', d: area }));
  if (vm.site === 'chill') {
    svg.append(el('defs', {}, el('clipPath', { id: 'pool' }, el('path', { d: area }))));
    const g = el('g', { 'clip-path': 'url(#pool)' });
    for (let i = 0; i < 26; i++) g.append(el('circle', { class: 'bubble', cx: L + ((i * 61.8) % 100) / 100 * (W - L - R), cy: H - B, r: 1.5 + (i % 4), vars: { '--dur': 4 + (i % 5) + 's', '--up': -(H - T - B) + 'px', 'animation-delay': -(i * 0.7) + 's' } }));
    svg.append(g);
  }
  const line = el('path', { class: 'line', d: path }); svg.append(line);
  const end = pts.at(-1), prev = pts.at(-2), craft = vm.site === 'astro'
    ? el('g', {}, el('path', { class: 'c1 flame', d: 'M-2.6 6L0 17L2.6 6Z' }), el('path', { class: 'hull', d: 'M0 -11C4 -6 4.4 -1 4 6L-4 6C-4.4 -1 -4 -6 0 -11ZM-4 1L-7.5 7L-4 6ZM4 1L7.5 7L4 6Z' }))
    : el('circle', { class: 'dot', r: 6 });
  const put = (p, q) => craft.setAttribute('transform', `translate(${p[0]} ${p[1]})` + (vm.site === 'astro' ? ` rotate(${Math.atan2(p[1] - q[1], p[0] - q[0]) * 57.2958 + 90})` : ''));
  svg.append(craft); put(end, prev);
  svg.append(el('text', { class: 'v halo', x: end[0] - (vm.site === 'astro' ? 18 : 12), y: Math.max(16, Math.min(...pts.slice(-Math.ceil(90 / ((W - L - R) / (s.length - 1))) - 1).map((p) => p[1])) - 14), 'text-anchor': 'end' }, `${s.at(-1).visitors} today`));
  if (!still()) {
    const len = line.getTotalLength(), t0 = performance.now(), dur = 1800; line.style.strokeDasharray = len;
    (function fly(t) { if (!line.isConnected) return; const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3, a = line.getPointAtLength(len * e), b = line.getPointAtLength(Math.max(0, len * e - 6)); line.style.strokeDashoffset = len * (1 - e);
      if (k < 1) { put([a.x, a.y], [b.x - 0.01, b.y]); requestAnimationFrame(fly); } else { put(end, prev); line.style.strokeDasharray = 'none'; } })(t0);
  }
  const cross = el('line', { class: 'cross', y1: T - 10, y2: H - B, visibility: 'hidden' }), dot = el('circle', { class: 'dot', r: 5, visibility: 'hidden' }), hit = el('rect', { class: 'hit', x: L - 10, y: 0, width: W - L - R + 20, height: H - B });
  svg.append(cross, dot, hit);
  hit.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, i = Math.max(0, Math.min(s.length - 1, Math.round((x - L) / (W - L - R) * (s.length - 1))));
    for (const n of [cross, dot]) n.setAttribute('visibility', 'visible');
    cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(s[i].visitors));
    tip(e, plural(s[i].visitors, 'visitor'), [longDay(s[i].d), plural(s[i].views, 'page view')]);
  });
  hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip(); });
}

/* ---------- 24-hour dial with a hand at the time now ---------- */
export function clock(box, vm) {
  const S = 300, c = S / 2, r0 = 52, r1 = 118, max = Math.max(1, ...vm.hours), svg = frame(box, S, S, 'Page views by hour of the day');
  svg.style.maxWidth = '340px'; svg.style.margin = 'auto';
  const at = (h, r) => { const a = (h - 12) / 24 * Math.PI * 2 - Math.PI / 2; return [c + Math.cos(a) * r, c + Math.sin(a) * r]; };
  const sector = (h0, h1, a, b) => { const [x0, y0] = at(h0, a), [x1, y1] = at(h0, b), [x2, y2] = at(h1, b), [x3, y3] = at(h1, a), f = h1 - h0 > 12 ? 1 : 0; return `M${x0} ${y0}L${x1} ${y1}A${b} ${b} 0 ${f} 1 ${x2} ${y2}L${x3} ${y3}A${a} ${a} 0 ${f} 0 ${x0} ${y0}Z`; };
  svg.append(el('path', { class: 'night', d: sector(18, 30, r0, r1) }), el('circle', { class: 'gridline', cx: c, cy: c, r: r1, fill: 'none' }), el('circle', { class: 'gridline', cx: c, cy: c, r: r0, fill: 'none' }));
  vm.hours.forEach((n, h) => {
    const full = el('path', { class: 'hit', d: sector(h, h + 1, r0, r1) });
    if (n) { const p = el('path', { class: 'c1 spoke', d: sector(h + 0.1, h + 0.9, r0 + 2, r0 + 2 + (r1 - r0 - 2) * n / max), 'transform-origin': `${c} ${c}` }); svg.append(p); grow(p, [{ transform: 'scale(.44)', opacity: 0 }, { transform: 'none', opacity: 1 }], h * 25); }
    svg.append(full); hover(full, plural(n, 'page view'), `${hourName(h)} to ${hourName((h + 1) % 24)}`);
  });
  for (const [h, t] of [[12, 'Noon'], [18, '6 PM'], [0, 'Midnight'], [6, '6 AM']]) { const [x, y] = at(h, r1 + 18); svg.append(el('text', { x: h === 18 ? x - 12 : h === 6 ? x + 12 : x, y: y + 5, 'text-anchor': h === 18 ? 'start' : h === 6 ? 'end' : 'middle' }, t)); }
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })), hr = now.getHours() + now.getMinutes() / 60, [x, y] = at(hr, r1 + 6), [x0, y0] = at(hr, r0 - 6);
  svg.append(el('line', { class: 'hand', x1: x0, y1: y0, x2: x, y2: y }));
  const peak = vm.hours.indexOf(Math.max(...vm.hours)), any = vm.hours.some(Boolean);
  svg.append(el('text', { x: c, y: c - 6, 'text-anchor': 'middle' }, any ? 'Busiest' : 'No visits'), el('text', { class: 'v', x: c, y: c + 15, 'text-anchor': 'middle' }, any ? hourName(peak) : 'yet'));
}

/* ---------- the route: where from, first page, what they did ---------- */
const flows = new Map();
export function flow(box, vm) {
  cancelAnimationFrame(flows.get(box)); if (!vm.total) return empty(box, 'No visits in this period yet. Routes will appear here as people arrive.');
  const wrap = el('div', {}), W = Math.max(760, width(box)); box.replaceChildren(wrap);
  const cols = [vm.flow.src, vm.flow.entry, vm.flow.out], rows = Math.max(...cols.map((c) => c.length)), H = Math.max(230, 70 + rows * 54), top = 46, gap = 26, N = 8;
  const unit = (H - top - 10 - gap * (rows - 1)) / vm.total, xs = [176, W * 0.5 - 20, W - 218];
  const svg = frame(wrap, W, H, 'Visits by source, first page and what people did'), cv = el('canvas'); wrap.append(cv);
  ['Came from', 'First page', 'Then they'].forEach((t, i) => svg.append(el('text', { class: 'col-h', x: i ? xs[i] + (i === 2 ? N + 12 : N / 2) : xs[0] - 12, y: 16, 'text-anchor': ['end', 'middle', 'start'][i] }, t)));
  const place = cols.map((c, i) => { const used = c.reduce((t, n) => t + n.n * unit, 0) + gap * (c.length - 1); let y = top + (H - top - 10 - used) / 2; return new Map(c.map((n) => { const o = { ...n, x: xs[i], y, h: Math.max(3, n.n * unit), inY: y, outY: y }; y += n.n * unit + gap; return [i === 2 ? n.id : n.name, o]; })); });
  const [A, B, C] = place, curve = (x0, y0, x1, y1) => { const m = (x0 + x1) / 2; return [x0, y0, m, y0, m, y1, x1, y1]; }, d = (q) => `M${q[0]} ${q[1]}C${q[2]} ${q[3]} ${q[4]} ${q[5]} ${q[6]} ${q[7]}`;
  const link = (from, to, key) => { const m = new Map(); for (const v of vm.visits) { const k = v[key[0]] + '\u0000' + v[key[1]]; m.set(k, (m.get(k) || 0) + v.n); }
    const order = [...m].map(([k, n]) => { const [a, b] = k.split('\u0000'); return { a: from.get(a), b: to.get(b), n, a0: a, b0: b }; }).sort((p, q) => p.a.y - q.a.y || p.b.y - q.b.y), out = new Map();
    for (const l of order) { const h = l.n * unit; l.q = curve(l.a.x + N, l.a.outY + h / 2, l.b.x, l.b.inY + h / 2); l.a.outY += h; l.b.inY += h; l.w = Math.max(1.5, h); out.set(l.a0 + '\u0000' + l.b0, l); } return out; };
  const L1 = link(A, B, ['src', 'entry']), L2 = link(B, C, ['entry', 'out']), g = el('g'); svg.append(g);
  const tag = (n, names) => { n.dataset.k = names.join('|'); return n; };
  for (const l of L1.values()) { const p = tag(el('path', { class: 'ribbon', d: d(l.q), 'stroke-width': l.w }), ['s:' + l.a0, 'e:' + l.b0]); hover(p, plural(l.n, 'visit'), `${l.a0} → ${l.b0}`); g.append(p); }
  for (const l of L2.values()) { const p = tag(el('path', { class: 'ribbon' + (l.b.act ? ' act' : ''), d: d(l.q), 'stroke-width': l.w }), ['e:' + l.a0, 'o:' + l.b0]); hover(p, plural(l.n, 'visit'), `${l.a0} → ${l.b.name}`); g.append(p); }
  place.forEach((m, i) => { for (const [k, n] of m) {
    const id = 'seo'[i] + ':' + k, G = tag(el('g', { class: 'node' + (n.act ? ' act' : '') }, el('rect', { x: n.x, y: n.y, width: N, height: n.h, rx: 2 })), [id]), cy = n.y + n.h / 2;
    const tx = i === 0 ? n.x - 12 : i === 2 ? n.x + N + 12 : n.x + N / 2, an = ['end', 'middle', 'start'][i];
    G.append(...(i === 1 ? [el('text', { class: 'name', x: tx, y: n.y - 7, 'text-anchor': an }, `${n.name}  ${n.n}`)] : [el('text', { class: 'name', x: tx, y: cy, 'text-anchor': an }, n.name), el('text', { x: tx, y: cy + 17, 'text-anchor': an }, plural(n.n, 'visit'))]));
    const zone = el('rect', { class: 'hit', x: i === 0 ? 0 : i === 2 ? n.x : n.x - 60, y: n.y - 14, width: i === 1 ? 128 : W - xs[2], height: Math.max(40, n.h + 26) }); if (i === 0) zone.setAttribute('width', n.x + N); G.append(zone);
    G.addEventListener('pointerenter', () => { svg.classList.add('flow-hover'); const near = new Set([id]); for (const r of g.children) { const on = r.dataset.k.split('|').includes(id); r.classList.toggle('on', on); if (on) r.dataset.k.split('|').forEach((x) => near.add(x)); } svg.querySelectorAll('.node').forEach((x) => x.classList.toggle('on', near.has(x.dataset.k))); });
    G.addEventListener('pointerleave', () => svg.classList.remove('flow-hover')); svg.append(G); } });

  // Moving dots: each one repeats the route of a real visit. The colored ones ended in an action.
  const bag = vm.visits.flatMap((v) => Array(Math.max(1, Math.round(v.n * Math.min(1, 140 / vm.total)))).fill(v)), css = getComputedStyle(document.documentElement), hot = css.getPropertyValue('--main'), cool = css.getPropertyValue('--mute');
  const dots = bag.map((v, i) => { const a = L1.get(v.src + '\u0000' + v.entry), b = L2.get(v.entry + '\u0000' + v.out); return { a, b, act: b.b.act, j: ((i * 0.618) % 1) - 0.5, t: (i * 0.381) % 1, v: 0.085 + ((i * 0.27) % 1) * 0.05 }; });
  const pt = (q, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t; return [a * q[0] + b * q[2] + c * q[4] + e * q[6], a * q[1] + b * q[3] + c * q[5] + e * q[7]]; };
  const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio); cv.width = W * dpr; cv.height = H * dpr; let last = performance.now();
  (function tick(now) {
    if (!cv.isConnected) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; const quiet = still(), r = wrap.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight && !document.hidden) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      for (const o of dots) { if (!quiet) o.t = (o.t + dt * o.v) % 1; const k = o.t * 2, l = k < 1 ? o.a : o.b;
        for (let n = 0; n < 5; n++) { const kk = (k % 1) - n * 0.012; if (kk < 0) break; const [x, y] = pt(l.q, kk); ctx.globalAlpha = (1 - n / 5) * Math.min(1, o.t * 14, (1 - o.t) * 14); ctx.fillStyle = o.act ? hot : cool; ctx.beginPath(); ctx.arc(x, y + o.j * Math.max(0, l.w - 6), n ? 2.2 - n * 0.3 : 2.8, 0, 7); ctx.fill(); } }
    }
    flows.set(box, requestAnimationFrame(tick));
  })(last);
}

/* ---------- ASTRO: how high each step of the quote gets ---------- */
export function rockets(box, vm) {
  const W = width(box), H = 330, B = 62, T = 74, max = Math.max(1, ...vm.steps.map((s) => s.n)), w = W / 4, svg = frame(box, W, H, 'Visits that reached each step of a quote');
  svg.append(el('defs', {}, el('linearGradient', { id: 'plume', x1: 0, x2: 0, y1: 0, y2: 1 }, el('stop', { offset: 0, 'stop-color': '#FF5C00' }), el('stop', { offset: 1, 'stop-color': '#FF5C00', 'stop-opacity': 0.25 }))));
  svg.append(el('line', { class: 'gridline', x1: 0, x2: W, y1: H - B, y2: H - B }));
  vm.steps.forEach((s, i) => {
    const x = w * (i + 0.5), h = (H - B - T) * s.n / max, y = H - B - h, g = el('g', {});
    if (s.n) g.append(el('path', { fill: 'url(#plume)', d: `M${x - 7} ${y}L${x + 7} ${y}L${x + 12} ${H - B}L${x - 12} ${H - B}Z` }), el('path', { class: 'hot flame', d: `M${x - 5} ${y - 2}L${x} ${y + Math.min(30, h)}L${x + 5} ${y - 2}Z` }));
    g.append(el('path', { class: 'hull', transform: `translate(${x} ${y - 14}) scale(1.75)`, d: 'M0 -13C4.4 -7 5 -1 4.4 7L-4.4 7C-5 -1 -4.4 -7 0 -13ZM-4.4 1L-8.5 8L-4.4 7ZM4.4 1L8.5 8L4.4 7Z' }), el('circle', { class: 'c1', cx: x, cy: y - 18, r: 3.2 }));
    const words = s.name.split(' '), half = Math.ceil(words.length / 2);
    svg.append(g, el('text', { class: 'big', x, y: y - 50, 'text-anchor': 'middle' }, String(s.n)), el('text', { class: 'name', x, y: H - B + 22, 'text-anchor': 'middle' }, words.slice(0, half).join(' ')), el('text', { class: 'name', x, y: H - B + 40, 'text-anchor': 'middle' }, words.slice(half).join(' ')));
    const zone = el('rect', { class: 'hit', x: w * i, y: 0, width: w, height: H }); svg.append(zone);
    hover(zone, plural(s.n, 'visit'), [s.name, i && vm.steps[i - 1].n ? `${Math.round(s.n / vm.steps[i - 1].n * 100)}% of the step before` : 'First step']);
    if (s.n) grow(g, [{ transform: `translateY(${h}px)`, clipPath: `inset(-60px 0 ${h}px 0)` }, { transform: 'none', clipPath: 'inset(-60px 0 0 0)' }], i * 140, 1300);
  });
}

/* ---------- CHILL: tanks that fill to the share of visits that got that far ---------- */
export function tanks(box, vm) {
  const W = width(box), H = 330, B = 66, T = 46, max = Math.max(1, ...vm.steps.map((s) => s.n)), w = W / 4, tw = Math.min(86, w - 14), th = H - B - T, svg = frame(box, W, H, 'Visits that got as far as each step');
  vm.steps.forEach((s, i) => {
    const x = w * (i + 0.5) - tw / 2, h = (th - 8) * s.n / max, y = H - B - h, id = 'tank' + i;
    svg.append(el('defs', {}, el('clipPath', { id }, el('rect', { x, y: T, width: tw, height: th, rx: 12 }))), el('rect', { class: 'track', x, y: T, width: tw, height: th, rx: 12 }));
    if (s.n) {
      const wave = (a) => { let d = `M${x - 80} ${y}`; for (let k = 0; k < Math.ceil((tw + 160) / 40); k++) d += `q10 ${-a} 20 0t20 0`; return d + `V${H}H${x - 80}Z`; };
      const g = el('g', { 'clip-path': `url(#${id})` }), inner = el('g', {}, el('path', { class: 'c1 wave slow', d: wave(7) }), el('path', { class: 'c1 wave', d: wave(6) }));
      for (let b = 0; b < 4; b++) inner.append(el('circle', { cx: x + tw * (0.2 + b * 0.2), cy: H - B, r: 2 + b % 2, fill: '#fff', class: 'bubble', vars: { '--dur': 3 + b + 's', '--up': -h + 'px', 'animation-delay': -b * 1.3 + 's' } }));
      g.append(inner); svg.append(g); grow(inner, [{ transform: `translateY(${h + 8}px)` }, { transform: 'none' }], i * 140, 1500);
    }
    svg.append(el('text', { class: 'big', x: x + tw / 2, y: T - 14, 'text-anchor': 'middle' }, String(s.n)));
    const words = s.name.split(' '), lines = [[]]; for (const q of words) { if ((lines.at(-1).join(' ') + ' ' + q).length > Math.max(9, w / 7.6)) lines.push([]); lines.at(-1).push(q); }
    lines.slice(0, 3).forEach((q, k) => svg.append(el('text', { class: 'name', x: x + tw / 2, y: H - B + 22 + k * 17, 'text-anchor': 'middle' }, q.join(' '))));
    const zone = el('rect', { class: 'hit', x: w * i, y: 0, width: w, height: H }); svg.append(zone); hover(zone, plural(s.n, 'visit'), [s.name, vm.steps[0].n ? `${Math.round(s.n / vm.steps[0].n * 100)}% of all visits` : '']);
  });
}

/* ---------- ASTRO: tests people price ---------- */
export function bars(box, items, none, unit) {
  if (!items.length) return empty(box, none);
  const W = width(box), row = 38, H = items.length * row, lab = Math.min(190, W * 0.49), max = Math.max(...items.map((i) => i.n)), svg = frame(box, W, H, 'Tests added to quotes');
  items.forEach((it, i) => {
    const y = i * row + 9, w = Math.max(4, (W - lab - 60) * it.n / max), b = el('path', { class: 'c1', 'transform-origin': `${lab} 0`, d: `M${lab} ${y}h${w - 4}a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h${4 - w}Z` });
    svg.append(el('text', { class: 'name', x: lab - 12, y: y + 14, 'text-anchor': 'end' }, it.name), b, el('text', { class: 'v', x: lab + w + 10, y: y + 14 }, String(it.n)));
    grow(b, [{ transform: 'scaleX(0)' }, { transform: 'none' }], i * 60); const z = el('rect', { class: 'hit', x: 0, y: i * row, width: W, height: row }); svg.append(z); hover(z, plural(it.n, unit), it.name);
  });
}

/* ---------- CHILL: a pipe for each part, fuller means more used ---------- */
export function pipes(box, parts) {
  const W = width(box), row = 58, H = parts.length * row, lab = Math.min(168, W * 0.47), max = Math.max(1, ...parts.flatMap((p) => [p.spec, p.model])), full = W - lab - 50, svg = frame(box, W, H, 'Spec PDFs opened and 3D models used, by part');
  parts.forEach((p, i) => {
    svg.append(el('text', { class: 'name', x: lab - 14, y: i * row + 31, 'text-anchor': 'end' }, p.name));
    [['model', 'c1', '3D model used'], ['spec', 'c2', 'spec PDF opened']].forEach(([k, c, what], j) => {
      const y = i * row + 8 + j * 20, n = p[k], w = n ? Math.max(16, full * n / max) : 0;
      svg.append(el('rect', { class: 'track', x: lab, y, width: full, height: 16, rx: 8 }));
      if (n) { const g = el('g', { 'transform-origin': `${lab} 0` }, el('rect', { class: c, x: lab, y, width: w, height: 16, rx: 8 })); if (w > 30) g.append(el('line', { class: 'stream', x1: lab + 9, x2: lab + w - 9, y1: y + 8, y2: y + 8 })); svg.append(g); grow(g, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], i * 90 + j * 50, 1100); }
      svg.append(el('text', { class: n ? 'v' : '', x: lab + full + 12, y: y + 13 }, String(n)));
      const z = el('rect', { class: 'hit', x: 0, y: y - 2, width: W, height: 20 }); svg.append(z); hover(z, p.name, plural(n, what, what.replace(' ', 's ').replace('3Ds model', '3D models').replace('specs PDF', 'spec PDFs')));
    });
  });
  box.append(el('ul', { class: 'legend' }, el('li', {}, el('i', { class: 'b1' }), '3D models used'), el('li', {}, el('i', { class: 'b2' }), 'Spec PDFs opened')));
}

/* ---------- one whole split into parts ---------- */
export function split(title, items) {
  const all = items.reduce((t, i) => t + i.n, 0), bar = el('div', { class: 'seg__bar', role: 'img', 'aria-label': items.map((i) => `${i.name} ${i.n}`).join(', ') }), out = el('div', { class: 'seg' }, el('h3', {}, title));
  if (!all) { out.append(el('p', { class: 'note' }, 'Nothing recorded in this period yet.')); return out; }
  items.forEach((it, i) => { if (!it.n) return; const p = it.n / all, s = el('span', { class: 'b' + (i + 1), vars: { flex: `${it.n} 1 0` } }, p > 0.14 ? Math.round(p * 100) + '%' : ''); hover(s, it.name, `${it.n} of ${all}`); bar.append(s); grow(s, [{ flexGrow: 0.001 }, { flexGrow: it.n }], 0, 1000); });
  out.append(bar, el('ul', { class: 'legend' }, items.map((it, i) => el('li', {}, el('i', { class: 'b' + (i + 1) }), it.name)))); return out;
}
