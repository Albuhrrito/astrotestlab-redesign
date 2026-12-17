// QUICK TURN PRINTING: printer build volumes at one common scale (1 scene unit = 100 mm = one floor cell).
// Render-on-demand: frames run only while visible AND something changes (intro, scroll, drag/inertia, easing).
import * as THREE from 'three';

const IGN = [1, 92 / 255, 0], CRYO = [143 / 255, 211 / 255, 1], WHITE = [233 / 255, 237 / 255, 242 / 255];
const S = 0.01; // units per mm
const GAP = 1.5; // 150 mm between volumes
const FOV = 32;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => 1 - Math.pow(1 - clamp(t), 3);
const easeIO = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const mix3 = (out, a, b, t) => out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
const glsl3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`;

const FACE_VS = `uniform float uH; varying float vY; varying float vWY; varying vec3 vN; varying vec3 vV;
void main(){ vY = position.y / uH; vWY = position.y; vec4 mv = modelViewMatrix * vec4(position,1.);
vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FACE_FS = `uniform vec3 uCol; uniform float uA, uSel, uHeat; varying float vY; varying float vWY; varying vec3 vN; varying vec3 vV;
void main(){ float fr = 1. - abs(dot(normalize(vN), normalize(vV)));
float a = uA * (0.65 + 0.7 * fr) * mix(1.3, 0.75, vY);
float g = abs(fract(vWY + 0.5) - 0.5) / max(fwidth(vWY), 1e-4);
float ln = (1. - min(g, 1.)) * uSel * 0.07 * step(0.02, vY) * step(vY, 0.98);
float top = smoothstep(0.78, 1.0, vY) * uHeat;
vec3 c = mix(uCol, ${glsl3(IGN)}, clamp(top + ln * 4., 0., 1.));
gl_FragColor = vec4(c, clamp(a + top * 0.3 + ln, 0., 1.)); }`;
const EDGE_VS = `uniform float uH, uR; uniform vec3 uC; varying float vTop; varying float vBack;
void main(){ vTop = clamp(position.y / uH, 0., 1.); vTop *= vTop * vTop; vec4 mv = modelViewMatrix * vec4(position,1.);
vec4 mc = viewMatrix * vec4(uC,1.); vBack = smoothstep(0., uR, mc.z - mv.z); gl_Position = projectionMatrix * mv; }`;
const EDGE_FS = `uniform vec3 uCol; uniform float uA, uHeat; varying float vTop; varying float vBack;
void main(){ float h = vTop * uHeat; vec3 c = mix(uCol, ${glsl3(IGN)}, h);
gl_FragColor = vec4(c, clamp(uA * (1. - 0.45 * vBack) + h * 0.7, 0., 1.)); }`;
const FLAT_VS = `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const FLAT_FS = `uniform vec3 uCol; uniform float uA; void main(){ gl_FragColor = vec4(uCol, uA); }`;
const FLOOR_VS = `varying vec2 vP; void main(){ vec4 wp = modelMatrix * vec4(position,1.); vP = wp.xz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const FLOOR_FS = `#define N 8
uniform vec4 uFoot[N]; uniform vec4 uGlow[N]; uniform float uShape[N]; uniform int uCount; uniform vec2 uC, uHalf; uniform float uGrid;
varying vec2 vP;
float gridLine(vec2 q){ vec2 g = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), vec2(1e-4)); return 1. - min(min(g.x, g.y), 1.); }
void main(){
  vec2 fw = fwidth(vP); float lod = 1. - smoothstep(0.12, 0.45, max(fw.x, fw.y));
  float fade = 1. - smoothstep(0.25, 1., length((vP - uC) / uHalf));
  float ga = (gridLine(vP) * 0.075 * lod + gridLine(vP * 0.1) * 0.06) * fade * uGrid;
  vec3 acc = vec3(0.62, 0.74, 0.88) * ga; float aa = ga;
  for (int i = 0; i < N; i++) { if (i >= uCount) break;
    vec4 f = uFoot[i]; vec2 d = vP - f.xy; float sd;
    if (uShape[i] > 0.5) sd = length(d) - f.z; else { vec2 k = abs(d) - f.zw; sd = length(max(k, 0.)) + min(max(k.x, k.y), 0.); }
    float s = max(f.z, f.w);
    float out_ = exp(-max(sd, 0.) / (0.22 * s + 0.18));
    float in_ = mix(0.35, 1., smoothstep(-s, 0., sd));
    float ga2 = uGlow[i].a * (sd < 0. ? in_ : out_);
    acc += uGlow[i].rgb * ga2; aa += ga2; }
  gl_FragColor = vec4(acc / max(aa, 1e-4), clamp(aa, 0., 1.)); }`;

export default function mount({ canvas, host, reduced, getProgress }) {
  let items = [];
  try { items = JSON.parse(host.querySelector('[data-vol-data]')?.textContent || '[]'); } catch (e) { items = []; }
  items = (Array.isArray(items) ? items : []).filter((v) => v && v.id && v.w > 0 && v.d > 0 && v.h > 0).slice(0, 8);
  const capacity = (v) => (v.shape === 'cyl' ? Math.PI * v.w * v.d / 4 : v.w * v.d) * v.h;
  items.sort((a, b) => capacity(a) - capacity(b));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // shaders emit display-ready sRGB values
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 2, 0.05, 600);
  const disposables = [];
  const keep = (x) => (disposables.push(x), x);

  // ---- layout: small -> large, even gaps, fronts aligned on z = 0 ----
  let cursor = 0;
  const vols = items.map((v, i) => {
    const w = v.w * S, d = v.d * S, h = v.h * S;
    const o = { v, i, w, d, h, x: cursor + w / 2, z: -d / 2, cyl: v.shape === 'cyl', sel: 0, hov: 0, rise: 0, heat: 0 };
    cursor += w + GAP;
    return o;
  });
  const rowW = Math.max(cursor - GAP, 1), left = -Math.round(rowW / 2);
  vols.forEach((o) => { o.x += left; });
  const maxD = vols.reduce((m, o) => Math.max(m, o.d), 1), maxH = vols.reduce((m, o) => Math.max(m, o.h), 1);

  // ---- floor: grid (100 mm cells, fading) + per-volume glow, one draw call ----
  const N = 8, foot = [], glow = [], shape = [];
  for (let i = 0; i < N; i++) { foot.push(new THREE.Vector4()); glow.push(new THREE.Vector4()); shape.push(0); }
  vols.forEach((o, i) => { foot[i].set(o.x, o.z, o.w / 2, o.d / 2); shape[i] = o.cyl ? 1 : 0; });
  const half = new THREE.Vector2(rowW / 2 + 14, maxD / 2 + 11);
  const floorU = { uFoot: { value: foot }, uGlow: { value: glow }, uShape: { value: shape }, uCount: { value: vols.length },
    uC: { value: new THREE.Vector2(left + rowW / 2, -maxD / 2 + 1) }, uHalf: { value: half }, uGrid: { value: 1 } };
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(half.x * 2, half.y * 2).rotateX(-Math.PI / 2)),
    keep(new THREE.ShaderMaterial({ vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, uniforms: floorU, transparent: true, depthWrite: false })));
  floor.position.set(floorU.uC.value.x, 0, floorU.uC.value.y);
  floor.renderOrder = 0;
  scene.add(floor);

  // ---- volumes ----
  const faceMeshes = [];
  vols.forEach((o) => {
    const g = new THREE.Group(); g.position.set(o.x, 0, o.z); scene.add(g);
    const geo = keep(o.cyl ? new THREE.CylinderGeometry(o.w / 2, o.w / 2, o.h, 72, 1) : new THREE.BoxGeometry(o.w, o.h, o.d)).translate(0, o.h / 2, 0);
    o.fu = { uH: { value: o.h }, uCol: { value: new THREE.Vector3(...WHITE) }, uA: { value: 0.06 }, uSel: { value: 0 }, uHeat: { value: 0 } };
    const face = new THREE.Mesh(geo, keep(new THREE.ShaderMaterial({ vertexShader: FACE_VS, fragmentShader: FACE_FS, uniforms: o.fu,
      transparent: true, depthWrite: false, side: THREE.DoubleSide })));
    face.renderOrder = 1; face.userData.vol = o; faceMeshes.push(face); g.add(face);
    o.eu = { uH: o.fu.uH, uR: { value: Math.max(o.w, o.d) / 2 }, uC: { value: new THREE.Vector3(o.x, o.h / 2, o.z) },
      uCol: { value: new THREE.Vector3(...WHITE) }, uA: { value: 0.35 }, uHeat: o.fu.uHeat };
    const emat = keep(new THREE.ShaderMaterial({ vertexShader: EDGE_VS, fragmentShader: EDGE_FS, uniforms: o.eu, transparent: true, depthWrite: false }));
    const edges = new THREE.LineSegments(keep(new THREE.EdgesGeometry(geo, 20)), emat);
    edges.renderOrder = 2; g.add(edges);
    if (o.cyl) { // view-facing silhouette lines for the cylinder
      const r = o.w / 2, sg = keep(new THREE.BufferGeometry());
      sg.setAttribute('position', new THREE.Float32BufferAttribute([r, 0, 0, r, o.h, 0, -r, 0, 0, -r, o.h, 0], 3));
      o.sil = new THREE.LineSegments(sg, emat); o.sil.renderOrder = 2; g.add(o.sil);
    }
    o.group = g;
  });

  // ---- 1000 mm scale ruler on the floor, in front of the row ----
  const rz = 0.75, ruler = new THREE.Group(), rp = [0, 0, 0, 10, 0, 0];
  for (let k = 0; k <= 10; k++) { const t = k === 0 || k === 10 ? 0.38 : k === 5 ? 0.2 : 0.11; rp.push(k, 0, -t, k, 0, t * (k % 10 ? 0 : 1)); }
  const rgeo = keep(new THREE.BufferGeometry()); rgeo.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  const rmatU = { uCol: { value: new THREE.Vector3(...CRYO) }, uA: { value: 0.75 } };
  const rline = new THREE.LineSegments(rgeo, keep(new THREE.ShaderMaterial({ vertexShader: FLAT_VS, fragmentShader: FLAT_FS, uniforms: rmatU, transparent: true, depthWrite: false })));
  rline.renderOrder = 3; ruler.add(rline); ruler.position.set(left, 0.002, rz); scene.add(ruler);

  // ---- HTML labels ----
  const labels = vols.map((o) => {
    const el = document.createElement('div');
    el.className = 'scene-label'; el.style.textAlign = 'center'; el.style.opacity = '0'; el.style.willChange = 'transform';
    el.append(o.v.label || '');
    const sm = document.createElement('small'); sm.textContent = o.v.text || ''; el.append(sm);
    const lead = document.createElement('i');
    lead.style.cssText = 'position:absolute;left:50%;top:100%;width:1px;height:0;margin-top:3px;background:currentColor;opacity:.4;pointer-events:none';
    el.append(lead); host.append(el);
    o.el = el; o.lead = lead; o.lw = 0; o.lh = 0;
    return el;
  });
  const rulerLabel = document.createElement('div');
  rulerLabel.className = 'scene-label'; rulerLabel.textContent = '1000 mm';
  rulerLabel.style.cssText = `color:rgb(143,211,255);opacity:0;will-change:transform`;
  host.append(rulerLabel); labels.push(rulerLabel);

  // ---- host accessibility & state ----
  const hadTab = host.hasAttribute('tabindex'), hadLabel = host.getAttribute('aria-label');
  if (!hadTab) host.tabIndex = 0;
  host.setAttribute('aria-label', '3D build volumes. Use left and right arrow keys to rotate.');
  host.setAttribute('role', 'group'); host.setAttribute('aria-roledescription', '3D viewer');
  const st = { yawU: 0, pitchU: 0, vel: 0, pY: 0, drag: null, hover: null, visible: false, t0: -1, snap: true,
    sel: new Set((host.dataset.selected || '').split(/\s+/).filter(Boolean)), W: 1, H: 1,
    c: new THREE.Vector3(), dist: 30, lastP: -1 };

  // ---- framing: fit points into a pixel-margined box for a given orientation ----
  const R = new THREE.Vector3(), U = new THREE.Vector3(), D = new THREE.Vector3(), tv = new THREE.Vector3();
  const fitOut = { c: new THREE.Vector3(), d: 1 };
  function basis(yaw, pitch) {
    const cp = Math.cos(pitch);
    D.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    R.set(Math.cos(yaw), 0, -Math.sin(yaw)); U.crossVectors(D, R);
  }
  function fit(pts) {
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), tanH = tanV * camera.aspect;
    const narrow = st.W < 560, top = narrow ? 70 : 92, bot = narrow ? 26 : 34, side = narrow ? 18 : 40;
    const l = -1 + 2 * side / st.W, r = -l, b = -1 + 2 * bot / st.H, t = 1 - 2 * top / st.H;
    const c = fitOut.c.set(0, 0, 0); pts.forEach((p) => c.add(p)); c.multiplyScalar(1 / pts.length);
    let d = 0; pts.forEach((p) => { d = Math.max(d, tv.subVectors(p, c).length()); }); d = d / tanV + 1;
    for (let it = 0; it < 9; it++) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) {
        tv.subVectors(p, c); const depth = Math.max(d - tv.dot(D), 0.1);
        const nx = tv.dot(R) / (depth * tanH), ny = tv.dot(U) / (depth * tanV);
        x0 = Math.min(x0, nx); x1 = Math.max(x1, nx); y0 = Math.min(y0, ny); y1 = Math.max(y1, ny);
      }
      const k = Math.max((x1 - x0) / (r - l), (y1 - y0) / (t - b));
      c.addScaledVector(R, ((x0 + x1) / 2 - (l + r) / 2) * d * tanH).addScaledVector(U, ((y0 + y1) / 2 - (b + t) / 2) * d * tanV);
      d *= 0.35 + 0.65 * k;
    }
    fitOut.d = d; return fitOut;
  }
  function framePoints() {
    const pts = [], ids = new Set();
    const selIdx = vols.filter((o) => st.sel.has(o.v.id)).map((o) => o.i);
    if (selIdx.length) { // the selection plus neighbours, widened until it spans ~40% of the row (keeps context)
      let a = Math.min(...selIdx), b = Math.max(...selIdx); a = Math.max(a - 1, 0); b = Math.min(b + 1, vols.length - 1);
      const span = () => vols[b].x + vols[b].w / 2 - (vols[a].x - vols[a].w / 2);
      while (span() < 0.4 * rowW && (a > 0 || b < vols.length - 1)) { if (b < vols.length - 1) b++; if (span() < 0.4 * rowW && a > 0) a--; }
      for (let i = a; i <= b; i++) ids.add(i);
    }
    else { vols.forEach((o) => ids.add(o.i)); pts.push(new THREE.Vector3(left, 0, rz + 0.5), new THREE.Vector3(left + 10, 0, rz + 0.5)); }
    ids.forEach((i) => { const o = vols[i];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, o.h]) pts.push(new THREE.Vector3(o.x + sx * o.w / 2, y, o.z + sz * o.d / 2)); });
    if (!pts.length) pts.push(new THREE.Vector3(-5, 0, 0), new THREE.Vector3(5, 3, 0));
    return pts;
  }
  let pts = framePoints();

  // ---- per-frame update ----
  const tmpC = new THREE.Vector3(), proj = new THREE.Vector3(), colTmp = new THREE.Vector3();
  const INTRO_END = 2.6;
  function update(dt, now) {
    const narrow = st.W < 560, snap = reduced || st.snap;
    const k = (rate) => (snap ? 1 : 1 - Math.exp(-dt * rate));
    let busy = false;
    // scroll progress: a gentle parallax yaw that reveals depth as the section passes
    const p = clamp(+getProgress() || 0), pT = (p - 0.5) * 0.32;
    st.pY += (pT - st.pY) * k(6); if (Math.abs(pT - st.pY) > 1e-4) busy = true; else st.pY = pT;
    // inertia
    if (!st.drag && st.vel) { st.yawU += st.vel * dt; st.vel *= Math.exp(-dt * 4.5); if (Math.abs(st.vel) < 0.004) st.vel = 0; else busy = true; }
    if (st.drag) busy = true;
    // intro timeline
    let t = reduced ? 99 : st.t0 < 0 ? -1 : Math.max((now - st.t0) / 1000, 0);
    if (t >= 0 && t < INTRO_END) busy = true;
    const settle = t < 0 ? 1 : 1 - easeIO(t / INTRO_END);
    ruler.scale.x = Math.max(t < 0 ? 0 : ease(t / 0.55), 1e-4);
    rulerLabel.style.opacity = String(t < 0 ? 0 : clamp((t - 0.35) / 0.3));
    const anySel = vols.some((o) => st.sel.has(o.v.id));
    vols.forEach((o, i) => {
      const t0 = 0.25 + i * (1.2 / Math.max(vols.length - 1, 1)), lt = t < 0 ? -1 : (t - t0) / 0.5;
      o.rise = lt < 0 ? 0 : ease(lt);
      o.heat = reduced || lt < 0 ? 0 : lt < 1 ? 1 : 1 - clamp((lt - 1) / 1.0);
      const sT = st.sel.has(o.v.id) ? 1 : 0, hT = st.hover === o ? 1 : 0;
      o.sel += (sT - o.sel) * k(9); o.hov += (hT - o.hov) * k(12);
      if (Math.abs(sT - o.sel) > 1e-3 || Math.abs(hT - o.hov) > 1e-3) busy = true; else { o.sel = sT; o.hov = hT; }
      const dim = anySel ? 1 - o.sel : 0;
      mix3(o.fu.uCol.value, WHITE, IGN, o.sel); o.fu.uSel.value = o.sel; o.fu.uHeat.value = o.heat;
      o.fu.uA.value = (0.06 + 0.035 * o.hov) * (1 - 0.3 * dim) * (1 - o.sel) + 0.18 * o.sel;
      mix3(o.eu.uCol.value, WHITE, IGN, o.sel);
      o.eu.uA.value = (0.35 + 0.3 * o.hov) * (1 - 0.3 * dim) * (1 - o.sel) + 0.95 * o.sel;
      o.group.scale.y = Math.max(o.rise, 1e-4); o.group.visible = o.rise > 0.001;
      mix3(colTmp, CRYO, IGN, o.sel);
      glow[i].set(colTmp.x, colTmp.y, colTmp.z, (0.07 + 0.06 * o.hov + 0.1 * o.sel) * o.rise);
    });
    // camera orientation
    const baseYaw = -clamp(1.05 - 0.36 * st.W / st.H, 0.26, 0.85); // flatter on wide hosts, deeper 3/4 on narrow ones
    const yaw = baseYaw + st.yawU + st.pY + 0.42 * settle;
    const pitch = clamp(0.3 + st.pitchU, 0.07, 1.0) + 0.1 * settle;
    basis(yaw, pitch);
    const f = fit(pts), dT = f.d * (1 + 0.22 * settle);
    const kc = k(4.5);
    st.c.lerp(f.c, kc); st.dist += (dT - st.dist) * kc;
    if (st.c.distanceTo(f.c) > 1e-3 * dT || Math.abs(dT - st.dist) > 1e-3 * dT) busy = true; else { st.c.copy(f.c); st.dist = dT; }
    st.snap = false;
    camera.position.copy(st.c).addScaledVector(D, st.dist);
    camera.up.set(0, 1, 0); camera.lookAt(st.c); camera.updateMatrixWorld();
    vols.forEach((o) => { if (o.sil) o.sil.rotation.y = Math.atan2(camera.position.x - o.x, camera.position.z - o.z); });
    renderer.render(scene, camera);
    placeLabels(narrow, anySel);
    return busy;
  }

  // ---- labels: project, then stack upward to avoid overlaps (leader line to the volume top) ----
  const toScreen = (x, y, z) => { proj.set(x, y, z).project(camera); return proj.z < 1 ? [(proj.x + 1) / 2 * st.W, (1 - proj.y) / 2 * st.H] : null; };
  function placeLabels(narrow, anySel) {
    const list = [];
    vols.forEach((o) => {
      const show = o.rise > 0.01 && (!narrow || st.sel.has(o.v.id));
      const s = show ? toScreen(o.x, o.h * o.rise, o.z) : null;
      if (!s || s[0] < 0 || s[0] > st.W || s[1] > st.H) { o.el.style.visibility = 'hidden'; return; }
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) { // rest the label on the volume's highest silhouette point
        const c = toScreen(o.x + cx * o.w / 2 * (o.cyl ? 0 : 1), o.h * o.rise, o.z + cz * o.d / 2); if (c) s[1] = Math.min(s[1], c[1]); }
      o.el.style.visibility = '';
      if (!o.lw) { o.lw = o.el.offsetWidth; o.lh = o.el.offsetHeight; }
      list.push({ o, sx: s[0], sy: s[1] });
    });
    list.sort((a, b) => (b.o.sel - a.o.sel) || (b.sy - a.sy));
    const placed = [];
    for (const L of list) {
      const w = L.o.lw, h = L.o.lh;
      const x = clamp(L.sx, w / 2 + 6, st.W - w / 2 - 6);
      let y = L.sy - 10;
      for (let n = 0; n < 12; n++) {
        const hit = placed.find((P) => x - w / 2 < P.x1 + 8 && x + w / 2 > P.x0 - 8 && y - h < P.y1 + 4 && y > P.y0 - 4);
        if (!hit) break; y = hit.y0 - 6;
      }
      y = Math.max(y, h + 6);
      placed.push({ x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y });
      const o = L.o, on = st.sel.has(o.v.id);
      o.el.classList.toggle('is-on', on);
      o.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`;
      o.el.style.opacity = String(clamp(o.rise * 1.4) * (anySel && !on ? 0.55 + 0.45 * o.hov : 1));
      const lead = Math.max(L.sy - y - 4, 0);
      o.lead.style.height = (lead > 8 ? lead : 0).toFixed(1) + 'px';
      o.lead.style.left = `calc(50% + ${(L.sx - x).toFixed(1)}px)`;
      o.el.style.zIndex = on ? '2' : '1';
    }
    const rs = toScreen(left + 5, 0, rz + 0.45);
    rulerLabel.style.visibility = rs ? '' : 'hidden';
    if (rs) rulerLabel.style.transform = `translate3d(${rs[0].toFixed(1)}px,${rs[1].toFixed(1)}px,0) translate(-50%,0)`;
  }

  // ---- loop (on demand) ----
  let raf = 0, last = 0;
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60; last = now;
    const busy = update(dt, now);
    if (busy && st.visible && !reduced) raf = requestAnimationFrame(frame); else last = 0;
  }
  const kick = () => { if (!raf && st.visible) raf = requestAnimationFrame(frame); };

  // ---- observers ----
  const ro = new ResizeObserver(() => {
    const w = Math.max(canvas.clientWidth, 1), h = Math.max(canvas.clientHeight, 1);
    st.W = w; st.H = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.25 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    vols.forEach((o) => { o.lw = 0; }); st.snap = true; kick();
  });
  ro.observe(canvas);
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      st.visible = en.isIntersecting;
      if (st.visible && st.t0 < 0 && !reduced && en.intersectionRatio >= 0.25) st.t0 = performance.now();
      if (st.visible) kick(); else if (raf) { cancelAnimationFrame(raf); raf = 0; last = 0; }
    }
  }, { threshold: [0, 0.25, 0.5] });
  io.observe(host);

  // ---- selection ----
  function setSel(ids) {
    st.sel = new Set((Array.isArray(ids) ? ids : []).filter(Boolean));
    pts = framePoints(); kick();
  }
  const onSelect = (e) => setSel(e.detail);
  host.addEventListener('vol:select', onSelect);

  // ---- pointer: drag rotates (inertia), hover highlights, click picks; wheel untouched ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(faceMeshes.filter((m) => m.parent.visible), false);
    if (!hits.length) return null;
    // prefer the smallest volume under the pointer (small ones can sit in front of / inside big ones visually)
    return hits.map((h) => h.object.userData.vol).sort((a, b) => a.w * a.d * a.h - b.w * b.d * b.h)[0];
  }
  const rate = () => Math.PI / Math.max(st.W, 420);
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    st.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, touch: e.pointerType !== 'mouse' };
    st.vel = 0;
    if (!st.drag.touch) { try { host.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
  }
  function onMove(e) {
    const d = st.drag;
    if (d && d.id === e.pointerId) {
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) d.moved = true;
      if (!d.moved) return;
      const now = performance.now(), dx = e.clientX - d.x, dy = e.clientY - d.y, dts = Math.max((now - d.t) / 1000, 1 / 240);
      st.yawU -= dx * rate();
      if (!d.touch) st.pitchU = clamp(st.pitchU + dy * rate() * 0.5, -0.23, 0.7);
      if (!reduced) st.vel = 0.6 * st.vel + 0.4 * (-dx * rate() / dts);
      d.x = e.clientX; d.y = e.clientY; d.t = now;
      kick(); return;
    }
    if (e.pointerType === 'mouse' && !d) {
      const o = pick(e);
      if (o !== st.hover) { st.hover = o; host.style.cursor = o ? 'pointer' : ''; kick(); }
    }
  }
  function onUp(e) {
    const d = st.drag; if (!d || d.id !== e.pointerId) return;
    st.drag = null;
    if (!d.moved) {
      const o = pick(e);
      if (o) { host.dispatchEvent(new CustomEvent('vol:pick', { detail: o.v.id, bubbles: true })); setSel([o.v.id]); }
    } else if (performance.now() - d.t > 90 || reduced) st.vel = 0;
    st.vel = clamp(st.vel, -6, 6); kick();
  }
  const onCancel = (e) => { if (st.drag && st.drag.id === e.pointerId) { st.drag = null; st.vel = 0; kick(); } };
  const onLeave = () => { if (st.hover) { st.hover = null; host.style.cursor = ''; kick(); } };
  const onKey = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const dir = e.key === 'ArrowLeft' ? 1 : -1;
    if (reduced) st.yawU += dir * 0.26; else st.vel = dir * 1.9;
    kick();
  };
  const onScroll = () => { const p = +getProgress() || 0; if (p !== st.lastP) { st.lastP = p; kick(); } };
  host.addEventListener('pointerdown', onDown);
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerup', onUp);
  host.addEventListener('pointercancel', onCancel);
  host.addEventListener('pointerleave', onLeave);
  host.addEventListener('keydown', onKey);
  window.addEventListener('scroll', onScroll, { passive: true });

  return {
    destroy() {
      if (raf) cancelAnimationFrame(raf); raf = 0;
      ro.disconnect(); io.disconnect();
      host.removeEventListener('vol:select', onSelect);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerup', onUp);
      host.removeEventListener('pointercancel', onCancel);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
      labels.forEach((el) => el.remove());
      disposables.forEach((x) => x.dispose());
      renderer.dispose(); renderer.forceContextLoss();
      host.style.cursor = '';
      if (!hadTab) host.removeAttribute('tabindex');
      if (hadLabel == null) host.removeAttribute('aria-label'); else host.setAttribute('aria-label', hadLabel);
      host.removeAttribute('role'); host.removeAttribute('aria-roledescription');
    },
  };
}
