// Inline SVG graphics generated from content data at build time.
// Paths with class "draw" use pathLength=1 so CSS can draw them from the scroll progress variable --p.
import { esc } from './lib.mjs';

const f = (n) => Math.round(n * 10) / 10;

// ---------- Home hero: Earth limb + launch trajectory (static layer; WebGL adds light on top) ----------
export function heroScene() {
  return `<svg class="hero-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="hs-limb" cx="50%" cy="100%" r="75%">
      <stop offset="0.80" stop-color="#05070A" stop-opacity="0"/>
      <stop offset="0.86" stop-color="#1b3a5c" stop-opacity=".55"/>
      <stop offset="0.885" stop-color="#8FD3FF" stop-opacity=".55"/>
      <stop offset="0.895" stop-color="#05070A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="hs-traj" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#FF5C00"/><stop offset="1" stop-color="#FFD2B0"/>
    </linearGradient>
  </defs>
  <path class="hero-scene__earth" d="M-200 900 Q800 560 1800 900 Z"/>
  <path class="hero-scene__halo" d="M-200 900 Q800 560 1800 900"/>
  <path class="hero-scene__limb" d="M-200 900 Q800 560 1800 900"/>
  <path class="hero-scene__orbit" d="M-200 470 Q800 120 1800 470"/>
  <path class="draw hero-scene__traj" pathLength="1" d="M1120 760 C 1140 650, 1180 540, 1260 450 S 1460 270, 1720 220"/>
  <g class="hero-scene__pad"><path d="M1112 760 h16 M1120 760 v-14"/></g>
</svg>`;
}

// ---------- Home chain: five stations along one line ----------
export function chainPipeline(stages) {
  const n = stages.length, x0 = 60, x1 = 940, y = 70;
  const xs = stages.map((_, i) => x0 + ((x1 - x0) * i) / (n - 1));
  const glyphs = [
    // feedstock: powder particles
    (x) => [[-10, -6, 4], [2, -9, 3], [10, -2, 4.5], [-4, 4, 3.5], [7, 8, 3], [-12, 8, 2.5]].map(([dx, dy, r]) => `<circle cx="${x + dx}" cy="${y + dy}" r="${r}"/>`).join(''),
    // process: layers
    (x) => [-9, -3, 3, 9].map((dy) => `<path d="M${x - 14} ${y + dy}h28"/>`).join(''),
    // material properties: stress-strain mini curve
    (x) => `<path d="M${x - 14} ${y + 12} L${x - 8} ${y - 6} Q${x} ${y - 14} ${x + 14} ${y - 10}"/>`,
    // part conformance: caliper / square check
    (x) => `<rect x="${x - 12}" y="${y - 12}" width="24" height="24" rx="2"/><path d="M${x - 6} ${y} l4 5 l8 -10"/>`,
    // qualification: signed certificate
    (x) => `<path d="M${x - 11} ${y - 14}h22v28h-22z"/><path d="M${x - 6} ${y - 6}h12M${x - 6} ${y}h12M${x - 6} ${y + 7} q3 -4 6 0 t6 0"/>`,
  ];
  return `<svg class="chain-svg" viewBox="0 0 1000 140" aria-hidden="true" focusable="false">
  <path class="chain-svg__rail" d="M${x0} ${y}H${x1}"/>
  <path class="draw chain-svg__fill" pathLength="1" d="M${x0} ${y}H${x1}"/>
  ${xs.map((x, i) => `<g class="chain-svg__node" data-node="${i}">
    <circle class="chain-svg__ring" cx="${x}" cy="${y}" r="30"/>
    <g class="chain-svg__glyph">${glyphs[i % glyphs.length](x)}</g>
    <text x="${x}" y="${y + 58}" text-anchor="middle">${String(i + 1).padStart(2, '0')} ${esc(stages[i].title.toUpperCase())}</text>
  </g>`).join('')}
  <circle class="chain-svg__part" r="7" cx="${x0}" cy="${y}"/>
</svg>`;
}

// ---------- Small live curve for the press-and-hold tensile test (illustrative) ----------
export const pullCurve = (axis) => `<svg class="pull__curve" viewBox="0 0 220 120" role="img" aria-label="Illustrative curve that draws as the specimen is loaded"><path class="axis" d="M18 8V104H214"/><path class="pull__ghost" d="${PULL_D}"/><path class="pull__line" pathLength="1" d="${PULL_D}"/><path class="pull__x" d="M193 45l12 12M205 45l-12 12"/><text class="axis-label" x="24" y="15">${esc(axis[0].toUpperCase())}</text><text class="axis-label" x="212" y="117" text-anchor="end">${esc(axis[1].toUpperCase())}</text></svg>`;
const PULL_D = 'M18 104 L40 42 C 46 28, 60 24, 78 21 C 110 15, 140 14, 164 20 C 182 25, 192 36, 199 51';

// ---------- Stress-strain (illustrative) ----------
export function stressStrain(labels) {
  // schematic ductile metal curve; no numbers on axes
  const d = 'M80 360 L150 120 C 165 96, 190 88, 230 82 C 330 70, 430 62, 520 66 C 580 70, 625 92, 650 130 L 662 160';
  return `<svg class="curve-svg" viewBox="0 0 760 440" role="img" aria-labelledby="ss-t ss-d">
  <title id="ss-t">Schematic stress-strain curve</title>
  <desc id="ss-d">Illustrative curve showing the quantities a tensile test reports: ${esc(labels.join(', '))}. Not ASTRO data.</desc>
  <path class="axis" d="M80 30V360H720"/>
  <text class="axis-label" x="80" y="22">STRESS</text><text class="axis-label" x="720" y="384" text-anchor="end">STRAIN</text>
  <path class="draw curve" pathLength="1" d="${d}"/>
  <g class="annot" style="--at:.18"><path d="M100 300 L128 196" class="guide"/><text x="140" y="252">${esc(labels[0])}</text></g>
  <g class="annot" style="--at:.3"><path d="M108 360 L178 104" class="guide dashed"/><circle cx="168" cy="102" r="5" class="dot"/><text x="186" y="128">${esc(labels[1])}</text></g>
  <g class="annot" style="--at:.6"><circle cx="470" cy="62" r="5" class="dot"/><path d="M470 62V360" class="guide dashed"/><text x="470" y="46" text-anchor="middle">${esc(labels[2])}</text></g>
  <g class="annot" style="--at:.92"><path d="M662 160 l10 -14 m-10 14 l14 6" class="frac"/><path d="M80 404H662" class="guide"/><path d="M662 396v16M80 396v16" class="guide"/><text x="371" y="428" text-anchor="middle">${esc(labels[3])}</text></g>
  <g class="annot" style="--at:.96"><text x="662" y="186" text-anchor="end" class="small">${esc(labels[4])}</text></g>
</svg>`;
}

// ---------- S-N (illustrative) ----------
export function snCurve(labels) {
  return `<svg class="curve-svg" viewBox="0 0 760 440" role="img" aria-labelledby="sn-t sn-d">
  <title id="sn-t">Schematic S-N curve</title>
  <desc id="sn-d">Illustrative stress amplitude versus cycles to failure on a log scale, with run-outs at ten million cycles. Not ASTRO data.</desc>
  <path class="axis" d="M80 30V360H720"/>
  <text class="axis-label" x="80" y="22">STRESS AMPLITUDE</text><text class="axis-label" x="720" y="384" text-anchor="end">CYCLES TO FAILURE (LOG)</text>
  ${[1e3, 1e4, 1e5, 1e6, 1e7].map((c, i) => `<path class="tick" d="M${150 + i * 130} 360v8"/><text class="tick-label" x="${150 + i * 130}" y="${i === 4 ? 404 : 384}" text-anchor="middle">10${['³', '⁴', '⁵', '⁶', '⁷'][i]}</text>`).join('')}
  <path class="draw curve" pathLength="1" d="M120 90 C 260 120, 380 190, 520 250 C 600 282, 640 292, 700 296"/>
  ${[[170, 104], [240, 118], [300, 146], [360, 176], [430, 210], [470, 226], [540, 258], [575, 270]].map(([x, y], i) => `<circle class="pt" style="--at:${f(0.1 + i * 0.09)}" cx="${x}" cy="${y + ((i % 3) - 1) * 9}" r="4.5"/>`).join('')}
  <g class="annot" style="--at:.85"><path class="guide dashed" d="M670 40V360"/><path class="runout" d="M662 296h12l-4 -4m4 4-4 4"/><path class="runout" d="M662 312h12l-4 -4m4 4-4 4"/><text x="664" y="60" text-anchor="end">${esc(labels[1])}</text></g>
  <g class="annot" style="--at:.45"><text x="300" y="320">${esc(labels[0])}</text></g>
  <g class="annot" style="--at:.2"><text x="100" y="430" class="small">${esc(labels[2])}</text></g>
</svg>`;
}

// ---------- Temperature scale ----------
export function tempScale(t) {
  // Kelvin axis from 60 K to ~ 330 K (room temp area) then an open arrow for "elevated"; no upper number.
  // Piecewise axis: 60-130 K spread out so the cryogenic points are readable, then compressed (marked with a break).
  const X = (k) => k <= 130 ? 70 + (k - 60) * 7 : 600 + (k - 130) * 1.6;
  const pts = t.points;
  return `<svg class="temp-svg" viewBox="0 0 1000 250" role="img" aria-labelledby="ts-t ts-d">
  <title id="ts-t">${esc(t.title)}</title>
  <desc id="ts-d">${esc(t.note)}</desc>
  <defs><linearGradient id="ts-g" x1="0" x2="1"><stop offset="0" stop-color="#8FD3FF"/><stop offset=".55" stop-color="#4b6a86"/><stop offset=".78" stop-color="#8D97A6"/><stop offset="1" stop-color="#FF5C00"/></linearGradient></defs>
  <rect x="70" y="120" width="860" height="10" rx="5" fill="url(#ts-g)" opacity=".85"/>
  <path class="arrow" d="M930 125h40m-10 -8 10 8 -10 8"/>
  <g class="brk"><path d="M574 112l8 26M586 112l8 26"/><text x="584" y="160" text-anchor="middle" class="src">axis break</text></g>
  ${pts.map((p, i) => {
    const x = X(p.k), up = i === 0;
    const ly = up ? 70 : (i === 1 ? 172 : 214);
    return `<g class="temp-pt temp-pt--${p.source === 'ASTRO' ? 'astro' : 'ref'}" style="--at:${f(0.15 + i * 0.2)}">
    <path d="M${x} ${up ? 92 : 125}V${up ? 125 : ly - 16}"/><circle cx="${x}" cy="125" r="${up ? 8 : 5}"/>
    <text x="${x}" y="${ly}">${esc(p.label)}</text>
    <text class="src" x="${x}" y="${ly + 16}">${p.c} °C · ${p.k} K · ${esc(p.source)}</text></g>`;
  }).join('')}
  <g class="temp-pt temp-pt--room" style="--at:.8"><path d="M${X(295)} 104V140"/><text x="${X(295)}" y="96" text-anchor="middle">${esc(t.roomLabel)}</text></g>
  <g class="temp-pt temp-pt--hot" style="--at:.95"><text x="968" y="172" text-anchor="end">${esc(t.elevatedLabel)} →</text></g>
</svg>`;
}

// ---------- Pressure trace (illustrative) ----------
export function pressureTrace() {
  return `<svg class="curve-svg curve-svg--wide" viewBox="0 0 900 300" role="img" aria-labelledby="pt-t pt-d">
  <title id="pt-t">Schematic hydrostatic test trace</title>
  <desc id="pt-d">Illustrative pressure versus time: ramp to proof pressure and hold, leak check, repeated pressure cycles, then a ramp to burst. No values. Not ASTRO data.</desc>
  <path class="axis" d="M50 20V260H880"/><text class="axis-label" x="50" y="14">PRESSURE</text><text class="axis-label" x="880" y="284" text-anchor="end">TIME</text>
  <path class="draw curve" pathLength="1" d="M50 258 L110 120 H230 L250 258 H280 L300 170 H360 L380 258 L400 150 L420 258 L440 150 L460 258 L480 150 L500 258 L520 150 L540 258 H600 L800 40 L812 258"/>
  <g class="annot" style="--at:.15"><text x="170" y="108" text-anchor="middle">PROOF · HOLD</text></g>
  <g class="annot" style="--at:.35"><text x="330" y="158" text-anchor="middle">LEAK</text></g>
  <g class="annot" style="--at:.6"><text x="460" y="138" text-anchor="middle">PRESSURE CYCLES</text></g>
  <g class="annot" style="--at:.92"><text x="790" y="30" text-anchor="end">BURST</text><path class="frac" d="M800 40 l10 -10 m-10 10 l12 4"/></g>
</svg>`;
}

// ---------- Thermal profile (illustrative) ----------
export function thermalProfile() {
  let d = 'M40 150';
  for (let i = 0; i < 4; i++) { const x = 40 + i * 200; d += ` L${x + 40} 50 H${x + 100} L${x + 140} 250 H${x + 200}`; }
  return `<svg class="curve-svg curve-svg--wide" viewBox="0 0 880 300" role="img" aria-labelledby="tp-t tp-d">
  <title id="tp-t">Schematic thermal cycling profile</title>
  <desc id="tp-d">Illustrative hot and cold cycles with ramps and dwells. Extremes, ramp rates, dwell times and cycle counts are set per program. Not ASTRO data.</desc>
  <path class="axis" d="M40 20V280H860"/><text class="axis-label" x="40" y="14">TEMPERATURE</text><text class="axis-label" x="860" y="296" text-anchor="end">TIME</text>
  <path class="guide dashed" d="M40 50H860M40 250H860"/>
  <path class="draw curve" pathLength="1" d="${d}"/>
  <g class="annot" style="--at:.1"><text x="110" y="40" text-anchor="middle">HOT DWELL</text></g>
  <g class="annot" style="--at:.2"><text x="210" y="272" text-anchor="middle">COLD DWELL</text></g>
  <g class="annot" style="--at:.12"><text x="74" y="112" class="small">RAMP</text></g>
  <g class="annot" style="--at:.9"><text x="840" y="140" text-anchor="end">× CYCLE COUNT</text></g>
</svg>`;
}

// ---------- Build-plate map (schematic) ----------
export function plateMap() {
  const coupons = [];
  let id = 1;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const x = 70 + c * 92, y = 70 + r * 80;
    const o = (r + c) % 3; // 0 XY (flat bar), 1 Z (vertical, circle), 2 45°
    coupons.push({ x, y, o, id: `C${String(id++).padStart(2, '0')}` });
  }
  const shape = ({ x, y, o }) => o === 0 ? `<rect x="${x - 26}" y="${y - 8}" width="52" height="16" rx="3"/>`
    : o === 1 ? `<circle cx="${x}" cy="${y}" r="11"/>` : `<rect x="${x - 24}" y="${y - 7}" width="48" height="14" rx="3" transform="rotate(-45 ${x} ${y})"/>`;
  return `<svg class="plate-svg" viewBox="0 0 640 420" role="img" aria-labelledby="pm-t pm-d">
  <title id="pm-t">Schematic build-plate map</title>
  <desc id="pm-d">Illustrative plate with 24 coupons, each with an ID, a plate location and an orientation: XY (flat), Z (vertical) or 45 degrees. Not an actual ASTRO build.</desc>
  <rect class="plate" x="20" y="20" width="600" height="360" rx="10"/>
  <path class="axis" d="M20 400h60m-6 -5 6 5 -6 5M20 400v-0"/><text class="axis-label" x="88" y="404">X</text>
  <text class="axis-label" x="600" y="404" text-anchor="end">BUILD PLATE · TOP VIEW</text>
  ${coupons.map((c, i) => `<g class="coupon coupon--${['xy', 'z', 'd45'][c.o]}" style="--at:${f(i / coupons.length)}">${shape(c)}<text x="${c.x}" y="${c.y + 30}" text-anchor="middle">${c.id}</text></g>`).join('')}
</svg>
<ul class="legend"><li><span class="key key--xy"></span>XY</li><li><span class="key key--z"></span>Z</li><li><span class="key key--d45"></span>45°</li></ul>`;
}

// ---------- Build volumes (isometric, common scale) ----------
export function volumes(items) {
  const s = 0.2; // px per mm, one scale for every system
  const cos = Math.cos(Math.PI / 6), sin = Math.sin(Math.PI / 6);
  const base = 430;
  const order = [...items].sort((a, b) => a.w * a.d * a.h - b.w * b.d * b.h);
  let cursor = 30;
  const shapes = order.map((it, idx) => {
    let g, cx;
    if (it.shape === 'cyl') {
      const rx = (it.w / 2) * s * 1.25, ry = rx * 0.5; cx = cursor + rx;
      const cyB = base - ry, cyT = cyB - it.h * s;
      g = `<ellipse class="face top" cx="${f(cx)}" cy="${f(cyT)}" rx="${f(rx)}" ry="${f(ry)}"/><path class="face right" d="M${f(cx - rx)} ${f(cyT)}V${f(cyB)}A${f(rx)} ${f(ry)} 0 0 0 ${f(cx + rx)} ${f(cyB)}V${f(cyT)}A${f(rx)} ${f(ry)} 0 0 1 ${f(cx - rx)} ${f(cyT)}Z"/>`;
      cursor += rx * 2 + 46;
    } else {
      const { w, d, h } = it;
      const ox = cursor + d * cos * s, oy = base - (w + d) * sin * s; // lowest corner touches the baseline
      const P = (x, y, z) => `${f(ox + (x - y) * cos * s)} ${f(oy + (x + y) * sin * s - z * s)}`;
      g = `<path class="face top" d="M${P(0, 0, h)}L${P(w, 0, h)}L${P(w, d, h)}L${P(0, d, h)}Z"/><path class="face left" d="M${P(0, d, 0)}L${P(w, d, 0)}L${P(w, d, h)}L${P(0, d, h)}Z"/><path class="face right" d="M${P(w, 0, 0)}L${P(w, d, 0)}L${P(w, d, h)}L${P(w, 0, h)}Z"/><path class="edge hidden" d="M${P(0, 0, 0)}L${P(w, 0, 0)}M${P(0, 0, 0)}L${P(0, d, 0)}M${P(0, 0, 0)}L${P(0, 0, h)}"/>`;
      cx = ox + (w - d) * cos * s / 2;
      cursor += (w + d) * cos * s + 46;
    }
    return { it, g, lx: cx, ly: base + 30 + (idx % 2) * 22 };
  });
  const width = Math.ceil(cursor);
  return `<svg class="vol-svg" viewBox="0 0 ${width} 520" role="img" aria-labelledby="vol-t vol-d" data-volumes>
  <title id="vol-t">Build volumes drawn at one common scale</title>
  <desc id="vol-d">${esc(order.map((o) => `${o.label}: ${o.text}`).join('; '))}.</desc>
  <path class="ground" d="M10 ${base}H${width - 10}"/>
  ${shapes.map(({ it, g, lx, ly }) => `<g class="vol" data-vol="${it.id}">${g}<text class="vol__label" x="${f(lx)}" y="${ly}" text-anchor="middle">${esc(it.label)}</text></g>`).join('')}
  <g class="scalebar"><path d="M30 506h${f(500 * s)}"/><text x="${f(40 + 500 * s)}" y="510">500 mm</text></g>
</svg>`;
}

// ---------- Deployable Lab hero: factory floor plan with the lab at the centre ----------
export function factoryPlan() {
  const bays = [];
  for (let i = 0; i < 5; i++) bays.push(`<rect class="bay" x="${80 + i * 170}" y="80" width="140" height="90" rx="4"/>`);
  for (let i = 0; i < 5; i++) bays.push(`<rect class="bay" x="${80 + i * 170}" y="430" width="140" height="90" rx="4"/>`);
  return `<svg class="plan-svg" viewBox="0 0 1000 600" aria-hidden="true" focusable="false">
  <rect class="hall" x="40" y="40" width="920" height="520" rx="8"/>
  ${bays.join('')}
  <path class="aisle" d="M40 300H960"/>
  <path class="draw flow" pathLength="1" d="M150 170V250H430M570 250H850V170M150 430V350H430M570 350H850V430"/>
  <g class="lab"><rect x="400" y="215" width="200" height="170" rx="6"/><text x="500" y="292" text-anchor="middle">ASTRO</text><text x="500" y="314" text-anchor="middle" class="small">QUALIFICATION LAB</text></g>
</svg>`;
}

// ---------- Days vs months (schematic) ----------
export function daysMonths(g) {
  return `<svg class="dm-svg" viewBox="0 0 800 190" role="img" aria-labelledby="dm-t dm-d">
  <title id="dm-t">Printing takes days; qualification takes months</title>
  <desc id="dm-d">Schematic comparison from the page text: ${esc(g.print)} in ${esc(g.printSpan)}; ${esc(g.qualify)} takes ${esc(g.qualifySpan)}. Bar lengths are not to scale.</desc>
  <text x="0" y="34">${esc(g.print)}</text>
  <rect class="bar bar--print" x="0" y="46" width="70" height="22" rx="3"/><text class="val" x="82" y="63">${esc(g.printSpan.toUpperCase())}</text>
  <text x="0" y="114">${esc(g.qualify)}</text>
  <rect class="bar bar--qual draw-w" x="0" y="126" width="740" height="22" rx="3"/><text class="val" x="740" y="178" text-anchor="end">${esc(g.qualifySpan.toUpperCase())}</text>
</svg>`;
}

// ---------- Deployable Lab: stage pipeline with evidence spine ----------
export function stagePipeline(rows) {
  const n = rows.length, w = 1000, gap = 14, bw = (w - gap * (n - 1)) / n;
  return `<svg class="stage-svg" viewBox="0 0 1000 230" aria-hidden="true" focusable="false">
  ${rows.map((r, i) => {
    const x = i * (bw + gap);
    return `<g class="stage" style="--at:${f(i / n)}"><rect x="${f(x)}" y="10" width="${f(bw)}" height="96" rx="6"/>
    <text class="n" x="${f(x + 16)}" y="40">${String(i + 1).padStart(2, '0')} /</text>
    <text x="${f(x + 16)}" y="66">${r[0].toUpperCase().split(' ').map((w, k) => `<tspan x="${f(x + 16)}" dy="${k ? 18 : 0}">${esc(w)}</tspan>`).join('')}</text>
    <path class="tap" d="M${f(x + bw / 2)} 106V176"/><circle cx="${f(x + bw / 2)}" cy="176" r="5"/></g>`;
  }).join('')}
  <path class="spine" d="M0 176H1000"/>
  <path class="draw spine-fill" pathLength="1" d="M0 176H1000"/>
  <text class="spine-label" x="500" y="212" text-anchor="middle">TRACEABLE EVIDENCE RECORD</text>
</svg>`;
}

// ---------- Why ASTRO: chain of custody across three units ----------
export function custodyFlow(units, flow) {
  // three units left to right in flow order; one unbroken line with a station for each step
  const boxX = { am: 20, cnc: 350, lab: 680 }, W = 300, y = 190;
  const stationX = { am: [170], cnc: [500], lab: [740, 830, 920] };
  const used = { am: 0, cnc: 0, lab: 0 };
  const stations = flow.map((st, i) => ({ ...st, i, x: stationX[st.unit][used[st.unit]++] }));
  const unitBox = (u) => `<g class="unit" data-unit="${u.id}"><rect x="${boxX[u.id]}" y="60" width="${W}" height="220" rx="8"/><text x="${boxX[u.id] + W / 2}" y="92" text-anchor="middle">${esc(u.lead.replace('.', '').toUpperCase())}</text></g>`;
  return `<svg class="custody-svg" viewBox="0 0 1000 300" role="img" aria-labelledby="cf-t cf-d">
  <title id="cf-t">One chain of custody on one campus</title>
  <desc id="cf-d">Schematic, not a site plan: the three units on the campus and one unbroken chain of custody, ${esc(flow.map((s) => s.label).join(' → '))}.</desc>
  ${['am', 'cnc', 'lab'].map((id) => unitBox(units.find((u) => u.id === id))).join('')}
  <path class="custody-rail" d="M40 ${y}H960"/>
  <path class="draw custody" pathLength="1" d="M40 ${y}H960"/>
  ${stations.map((st) => { const above = st.i === 3; return `<g class="cf-step" style="--at:${f((st.x - 40) / 920 - 0.02)}"><circle cx="${st.x}" cy="${y}" r="7"/><text x="${st.x}" y="${above ? y - 22 : y + 34}" text-anchor="middle">${esc(st.label.toUpperCase())}</text></g>`; }).join('')}
</svg>`;
}
