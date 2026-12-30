// Home page qualification chain: powder -> LPBF build -> tensile test -> scan -> qualified.
// Scroll-driven (getProgress 0..1, five stages). Renders on demand; static final frame for reduced motion.
// data-mode="pull": only the tensile test, driven by the visitor holding a button (host.__load 0..1).
import * as THREE from 'three';
import { rbox, finish, shadows, solidShadows, details } from './studio.js';

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x || 0));
const lin = (a, b, x) => cl((x - a) / (b - a));
const sm = (a, b, x) => { const t = lin(a, b, x); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const IGN = [1, 0.36, 0], CRYO = [0.56, 0.83, 1];
const v3 = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`;

// Specimen geometry (units): grip radius, gauge radius, gauge half-length, fillet length, half-length.
const R = 0.42, RG = 0.25, G = 0.85, F = 0.35, H = 2;
const PF = 0.4 + 0.2 * 0.72; // progress at which the specimen fractures
const rad = (y) => { const a = Math.abs(y); return a <= G ? RG : a <= G + F ? RG + (R - RG) * (0.5 - 0.5 * Math.cos(Math.PI * (a - G) / F)) : R; };
const prof = (y) => { const a = Math.abs(y); const th = sm(G + F + 0.06, G + F + 0.16, a) * (1 - sm(H - 0.13, H - 0.06, a)); return rad(y) - th * 0.02 * (0.5 + 0.5 * Math.cos(2 * Math.PI * a / 0.1)); };
function deform(r, y, e, n) {
  const a = Math.abs(y), sg = y < 0 ? -1 : 1, w = 1 - sm(G, G + F * 0.8, a);
  return [r * mix(1, (1 - n * Math.exp(-((y / 0.2) ** 2))) / Math.sqrt(1 + e), w), a <= G ? y * (1 + e) : y + sg * G * e];
}
function side(y0, y1, out) { const n = Math.ceil((y1 - y0) / 0.0167); for (let i = 0; i <= n; i++) { const y = mix(y0, y1, i / n); out.push({ r: prof(y), y }); } return out; }
const FRAC = [[0.9, 0.03], [0.7, 0.022], [0.45, -0.005], [0.2, -0.02], [0, -0.022]].map(([k, y]) => ({ r: RG * k, y, f: 1 }));

// Lathe with in-place axisymmetric deformation; sharp profile corners are split for crisp normals.
function lathe(pts, segs) {
  const P = [];
  pts.forEach((p, i) => {
    if (i > 0 && i < pts.length - 1) {
      const a = pts[i - 1], b = pts[i + 1], ax = p.r - a.r, ay = p.y - a.y, bx = b.r - p.r, by = b.y - p.y;
      if ((ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by)) < 0.85) { P.push({ ...p, m: -1 }, { ...p, m: 1 }); return; }
    }
    P.push({ ...p, m: i === 0 ? 1 : i === pts.length - 1 ? -1 : 0 });
  });
  const rows = P.length, S = segs + 1, n = rows * S, idx = [];
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < segs; j++) { const a = i * S + j, b = a + S; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), fr = new Float32Array(n);
  const geo = new THREE.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aFrac', new THREE.BufferAttribute(fr, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3.2);
  const sn = [], cs = [], Rr = new Float32Array(rows), Yy = new Float32Array(rows);
  for (let j = 0; j < S; j++) { const f = (j / segs) * Math.PI * 2; sn.push(Math.sin(f)); cs.push(Math.cos(f)); }
  for (let i = 0; i < rows; i++) fr.fill(P[i].f || 0, i * S, i * S + S);
  let le = -1, ln = -1;
  geo.deform = (e, k) => {
    if (e === le && k === ln) return; le = e; ln = k;
    for (let i = 0; i < rows; i++) { const d = deform(P[i].r, P[i].y, e, k); Rr[i] = d[0]; Yy[i] = d[1]; }
    for (let i = 0; i < rows; i++) {
      let tx = 0, ty = 0;
      if (P[i].m <= 0 && i > 0) { const dx = Rr[i] - Rr[i - 1], dy = Yy[i] - Yy[i - 1], l = Math.hypot(dx, dy) || 1; tx += dx / l; ty += dy / l; }
      if (P[i].m >= 0 && i < rows - 1) { const dx = Rr[i + 1] - Rr[i], dy = Yy[i + 1] - Yy[i], l = Math.hypot(dx, dy) || 1; tx += dx / l; ty += dy / l; }
      const l = Math.hypot(tx, ty) || 1, nr = ty / l, ny = -tx / l;
      for (let j = 0; j < S; j++) {
        const o = (i * S + j) * 3;
        pos[o] = Rr[i] * sn[j]; pos[o + 1] = Yy[i]; pos[o + 2] = Rr[i] * cs[j];
        nor[o] = nr * sn[j]; nor[o + 1] = ny; nor[o + 2] = nr * cs[j];
      }
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  };
  geo.deform(0, 0);
  return geo;
}

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function bedTex(rand) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#3c4249'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const v = 40 + rand() * 70 | 0; g.fillStyle = `rgb(${v},${v + 3},${v + 7})`; g.beginPath(); g.arc(rand() * 256, rand() * 256, 0.5 + rand(), 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 6; g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function ribbon(pts, w) {
  let L = 0; const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = acc[i + 1] - acc[i], dx = (bx - ax) / l, dy = (by - ay) / l, nx = -dy * w / 2, ny = dx * w / 2, e = w / 2;
    const b = pos.length / 3;
    pos.push(ax - dx * e + nx, ay - dy * e + ny, 0, ax - dx * e - nx, ay - dy * e - ny, 0, bx + dx * e + nx, by + dy * e + ny, 0, bx + dx * e - nx, by + dy * e - ny, 0);
    uv.push(acc[i] / L, 0, acc[i] / L, 1, acc[i + 1] / L, 0, acc[i + 1] / L, 1);
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

export default function mount({ canvas, host, reduced, getProgress }) {
  const small = (host.clientWidth || innerWidth) < 700, rand = rng(7), pull = host.dataset.mode === 'pull';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1.36, 0.1, 80);

  // Procedural studio environment for metal reflections.
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 vP;void main(){float h=normalize(vP).y;gl_FragColor=vec4(mix(vec3(.012,.014,.018),vec3(.12,.13,.15),smoothstep(-.3,.85,h)),1.);}' })));
  const panel = (w, h, c, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  panel(10, 6, [4, 4, 4.2], 6, 9, 8); panel(2.5, 16, [0.7, 1.5, 2.6], -12, 1, -3); panel(18, 1.2, [2, 2, 2.1], 0, 2.5, -12); panel(4, 2.5, [1.4, 0.5, 0.1], 11, -3, -2); panel(8, 3, [1.2, 1.2, 1.3], -4, 6, 10);
  const env = pm.fromScene(es, 0.03).texture;
  es.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  scene.environment = env;

  scene.add(new THREE.HemisphereLight(0x9fb4c8, 0x050607, 0.35));
  const key = new THREE.DirectionalLight(0xfff1e6, 2.0); key.position.set(4, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fd3ff, 2.6); rim.position.set(-5, 2, -4); scene.add(rim);
  if (pull) { scene.environmentIntensity = 1.7; key.intensity = 4; key.position.set(5, 8, 7); shadows(renderer, key, { half: 4.2, far: 24, radius: 4 }); }
  const laserL = new THREE.PointLight(0xff5c00, 0, 2.5, 2), flashL = new THREE.PointLight(0xff7a20, 0, 6, 2);
  scene.add(laserL, flashL);

  const tex = glowTex();
  const add = (o, parent = scene) => (parent.add(o), o);
  const basic = (c, op = 1, extra = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...c, THREE.SRGBColorSpace), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, ...extra });

  // ---- Specimen material: layer lines, fusion heat, cut-face cap, scan band ----
  const U = { uClipOn: { value: 0 }, uClipY: { value: 9 }, uHeat: { value: 0 }, uSpot: { value: new THREE.Vector3() }, uLayer: { value: 0 }, uLF: { value: small ? 14 : 22 }, uScanY: { value: -9 }, uScan: { value: 0 } };
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
  const metal = (clipping) => {
    const m = new THREE.MeshStandardMaterial({ color: 0xb9c0c9, metalness: 1, roughness: 0.26, side: THREE.DoubleSide, transparent: true, clippingPlanes: clipping ? [clip] : null });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'attribute float aFrac;varying float vFrac;varying vec3 vLP,vWP;\n' + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;vFrac=aFrac;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'uniform float uClipOn,uClipY,uHeat,uLayer,uLF,uScanY,uScan;uniform vec3 uSpot;varying float vFrac;varying vec3 vLP,vWP;\n' + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb*=1.-uLayer*.32*smoothstep(.7,1.,abs(fract(vLP.y*uLF)-.5)*2.);
float hn=fract(sin(dot(floor(vLP*150.),vec3(12.9898,78.233,37.719)))*43758.5453);
diffuseColor.rgb*=mix(1.,.42+.3*hn,vFrac);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+uLayer*.16+vFrac*.6,0.,1.);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float hz=uClipOn*smoothstep(uClipY-.2,uClipY,vWP.y);totalEmissiveRadiance+=vec3(1.,.28,.02)*hz*hz*uHeat*1.5;
float ds=vWP.y-uScanY;totalEmissiveRadiance+=vec3(.4,.72,1.)*exp(-ds*ds*700.)*uScan*1.3;`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
#ifdef FLIP_SIDED
bool bk=gl_FrontFacing;
#else
bool bk=!gl_FrontFacing;
#endif
if(bk&&uClipOn>.5){float d=length(vWP.xz-uSpot.xz);gl_FragColor=vec4(mix(vec3(.36,.38,.41),vec3(1.,.5,.16),uHeat*(.4+.6*exp(-d*d*45.))),1.);}`);
    };
    m.customProgramCacheKey = () => 'astro-spec';
    return m;
  };
  const segs = small ? 48 : 72;
  const gFull = lathe([{ r: 0, y: -H }, { r: R - 0.04, y: -H }, ...side(-H + 0.04, H - 0.04, []), { r: R - 0.04, y: H }, { r: 0, y: H }], segs);
  const gLow = lathe([{ r: 0, y: -H }, { r: R - 0.04, y: -H }, ...side(-H + 0.04, 0, []), ...FRAC], segs);
  const gUp = lathe([...FRAC.slice().reverse(), ...side(0, H - 0.04, []), { r: R - 0.04, y: H }, { r: 0, y: H }], segs);
  const mFull = metal(true), mHalf = metal(false);
  const sg = add(new THREE.Group());
  const full = add(new THREE.Mesh(gFull, mFull), sg), low = add(new THREE.Mesh(gLow, mHalf), sg), up = add(new THREE.Mesh(gUp, mHalf), sg);
  full.renderOrder = low.renderOrder = up.renderOrder = 2;

  // ---- Build plate with powder bed top ----
  const side_ = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.85, roughness: 0.42, transparent: true });
  const top = new THREE.MeshStandardMaterial({ map: bedTex(rand), metalness: 0.4, roughness: 0.75, transparent: true });
  const plate = add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 3.4), [side_, side_, top, side_, side_, side_]));
  const pEdge = add(new THREE.LineSegments(new THREE.EdgesGeometry(plate.geometry), new THREE.LineBasicMaterial({ color: 0x8d97a6, transparent: true, opacity: 0.3, toneMapped: false })), plate);

  // ---- Powder (instanced) ----
  const N = small ? 1100 : 2300;
  const powder = add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.38 }), N));
  powder.frustumCulled = false;
  const PD = new Float32Array(N * 10), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const o = i * 10, r0 = 0.35 + 2.5 * Math.sqrt(rand()), u = rand() + rand() + rand() - 1.5;
    const bx = (rand() * 2 - 1) * 1.6, bz = (rand() * 2 - 1) * 1.6, near = Math.hypot(bx, bz) < 0.5;
    PD.set([r0, (i % 3) * 2.094 + (r0 - 0.35) * 1.5 + (rand() - 0.5) * 1.1, -0.15 + (r0 - 0.35) * 0.32 + u * 0.4, 0.018 + 0.03 * rand() ** 2, bx, -2 + 0.02 + rand() * 0.035, bz, rand() * 0.95, near ? -0.2 : 0.05 + rand() * 0.75, rand() * 6.28], o);
    const g = 0.55 + rand() * 0.4; powder.setColorAt(i, col.setRGB(g, g * 1.01, g * 1.04));
  }
  const IM = powder.instanceMatrix.array;

  // ---- Laser ----
  const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 6, 1, true), basic(IGN, 0.9)));
  const beamG = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8, 1, true), basic(IGN, 0.14)));
  const spotS = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xff5c00, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  const spotC = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffd6b0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  const SRC = new THREE.Vector3(0.6, 7, -0.4), tmpV = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

  // ---- Test frame: columns, crossheads, wedge jaws ----
  const fm = finish(new THREE.MeshPhysicalMaterial({ color: 0x566371, metalness: 0.1, roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.35, transparent: true }), 'paint', { scale: 0.7, bump: 0.22 });
  const fcol = new THREE.MeshStandardMaterial({ color: 0xcdd3da, metalness: 1, roughness: 0.14, transparent: true }), fb = new THREE.MeshStandardMaterial({ color: 0x0d1014, metalness: 0.1, roughness: 0.5, transparent: true });
  const cols = [-2.15, 2.15].map((x) => { const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, pull ? 8.6 : 5.8, 32), fcol)); c.position.set(x, pull ? 1.4 : 0, 0); return c; });
  const jawG = rbox(0.56, 0.92, 0.95, 0.09, 0.03).translate(0, -0.46, 0), headG = rbox(4.7, 0.34, 0.95, 0.12, 0.03).translate(0, -0.17, 0), jawE = new THREE.EdgesGeometry(jawG, 40), headE = new THREE.EdgesGeometry(headG, 40);
  const fw = finish(new THREE.MeshStandardMaterial({ color: 0xa9b0b8, metalness: 0.95, roughness: 0.36, transparent: true }), 'brushed', { scale: 0.4 });
  const fo_ = finish(new THREE.MeshPhysicalMaterial({ color: 0xf05400, metalness: 0, roughness: 0.42, clearcoat: 0.4, emissive: 0xff5c00, emissiveIntensity: 0.12, transparent: true }), 'paint', { scale: 0.45 });
  const fs = finish(new THREE.MeshStandardMaterial({ color: 0xc3cad2, metalness: 1, roughness: 0.22, transparent: true }), 'turned', { scale: 0.45 });
  const edgeM = new THREE.LineBasicMaterial({ color: 0x8d97a6, transparent: true, opacity: 0, toneMapped: false });
  const jaws = [-1, 1].map((s) => {
    const g = add(new THREE.Group(), sg);
    const blocks = [-1, 1].map(() => { const m = add(new THREE.Mesh(jawG, fw), g); add(new THREE.LineSegments(jawE, edgeM), m); const o = add(new THREE.Mesh(new THREE.BoxGeometry(0.575, 0.05, 0.965), fo_), m); o.position.y = s * -0.36; for (let k = 0; k < 4; k++) { const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 6).rotateX(Math.PI / 2), fs), m); b.position.set((k % 2 ? 1 : -1) * 0.17, s * (k < 2 ? 0.05 : 0.27), 0.485); } return m; });
    const head = add(new THREE.Mesh(headG, fm), g); head.position.y = s * 0.68; add(new THREE.LineSegments(headE, edgeM), head);
    for (const x of [-2.15, 2.15]) { const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.46, 28), fw), g); c.position.set(x, s * 0.68, 0); }
    if (s > 0) { const lc = add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 40), fs), g); lc.position.y = 0.95; const lr = add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 8, 48).rotateX(Math.PI / 2), fo_), g); lr.position.y = 0.95; }
    // serrated jaw faces, crosshead bolts, ball-screw nuts and the hydraulic lines to the grips
    blocks.forEach((m, i) => { const k = details(m); for (let q = 0; q < 9; q++) k.box(0.03, 0.05, 0.8, fb, (i ? -1 : 1) * 0.28, -0.42 + q * 0.09, 0, 0.004); k.cyl(0.05, 0.1, fs, (i ? 1 : -1) * 0.3, s * 0.12, 0.2, 18, 0, 0, Math.PI / 2); k.done(); });
    { const k = details(g); for (const x of [-2.15, 2.15]) for (let q = 0; q < 6; q++) { const a = q / 6 * 6.2832; k.cyl(0.026, 0.03, fb, x + Math.cos(a) * 0.155, s * 0.68 + 0.24, Math.sin(a) * 0.155, 6); }
      for (const x of [-1.45, 1.45]) { k.cyl(0.13, 0.44, fs, x, s * 0.68, -0.12, 28); k.box(0.34, 0.2, 0.05, fb, x, s * 0.68 - 0.1, 0.48, 0.02); } for (const x of [-1.05, 1.05]) k.cyl(0.05, 0.03, fs, x, s * 0.68, 0.485, 6, Math.PI / 2);
      if (s < 0) { k.box(5.1, 0.5, 1.9, fm, 0, -1.4, 0, 0.12); k.box(4.9, 0.05, 1.75, fw, 0, -0.9, 0, 0.05); for (const z of [-0.5, 0.5]) k.box(4.88, 0.012, 0.09, fb, 0, -0.852, z, 0.004); }
      k.done(); }
    return { g, blocks, s };
  });

  for (const x of [-1.45, 1.45]) { const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, pull ? 8.6 : 5.8, 20), fs)); c.position.set(x, pull ? 1.4 : 0, -0.12); cols.push(c); }

  // clip-on extensometer: two knife edges on the gauge length that separate as the specimen stretches
  const ext = add(new THREE.Group(), sg), exA = add(new THREE.Group(), ext), exB = add(new THREE.Group(), ext);
  for (const [q, s] of [[exA, -1], [exB, 1]]) { const arm = add(new THREE.Mesh(rbox(0.62, 0.07, 0.09, 0.02, 0.008), fw), q); arm.position.set(0.58, -0.035, 0); const tip = add(new THREE.Mesh(new THREE.TorusGeometry(RG + 0.015, 0.014, 8, 40).rotateX(Math.PI / 2), fo_), q); tip.position.y = 0; const pod = add(new THREE.Mesh(rbox(0.14, 0.3, 0.16, 0.03, 0.01), s > 0 ? fw : fs), q); pod.position.set(0.9, s > 0 ? -0.32 : 0.0, 0); }

  // ---- Fracture sparks (event-driven burst) ----
  const NS = 120, SP = new Float32Array(NS * 6), SC = new Float32Array(NS * 6), HP = new Float32Array(NS * 3), HC = new Float32Array(NS * 3), SV = [];
  for (let i = 0; i < NS; i++) { const a = rand() * 6.283, s = 1.2 + rand() * 2.8; SV.push([Math.cos(a) * s, -0.6 + rand() * 2.6, Math.sin(a) * s, 0.45 + rand() * 0.85, (rand() - 0.5) * 0.2, (rand() - 0.5) * 0.2]); }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(SP, 3)); sGeo.setAttribute('color', new THREE.BufferAttribute(SC, 3));
  const hGeo = new THREE.BufferGeometry(); hGeo.setAttribute('position', new THREE.BufferAttribute(HP, 3)); hGeo.setAttribute('color', new THREE.BufferAttribute(HC, 3));
  const streaks = add(new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  const heads = add(new THREE.Points(hGeo, new THREE.PointsMaterial({ map: tex, size: 0.07, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  streaks.frustumCulled = heads.frustumCulled = false;

  // ---- Scan overlay: point cloud, wire rings, plane, contour, pores ----
  const ovV = 'uniform float uPR;varying float vY;void main(){vY=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=1.9*uPR;}';
  const ovF = (pts) => `uniform float uScanY,uOp;varying float vY;void main(){${pts ? 'vec2 c=gl_PointCoord-.5;if(dot(c,c)>.25)discard;' : ''}float d=uScanY-vY;if(d<0.)discard;gl_FragColor=vec4(${v3(CRYO)}*(.3+1.5*exp(-d*9.))*uOp,1.);}`;
  const OU = { uScanY: { value: -9 }, uOp: { value: 0 }, uPR: { value: 1 } };
  const ovMat = (pts, k) => new THREE.ShaderMaterial({ uniforms: { ...OU, uOp: { get value() { return OU.uOp.value * k; } } }, vertexShader: ovV, fragmentShader: ovF(pts), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const cp = [], ny = small ? 72 : 110, na = small ? 30 : 44;
  for (let i = 0; i < ny; i++) { const y = -H + 0.02 + (H * 2 - 0.04) * (i + 0.5) / ny, r = prof(y) * 1.012; for (let j = 0; j < na; j++) { const a = (j + (i % 2) * 0.5) / na * 6.2832; cp.push(r * Math.sin(a), y, r * Math.cos(a)); } }
  for (const y of [-H - 0.005, H + 0.005]) for (let k = 1; k <= 3; k++) for (let j = 0; j < 8 * k; j++) { const a = j / (8 * k) * 6.2832, r = R * k / 3.4; cp.push(r * Math.sin(a), y, r * Math.cos(a)); }
  const cloudG = new THREE.BufferGeometry(); cloudG.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  const cloud = add(new THREE.Points(cloudG, ovMat(true, 1)), sg);
  const wp = [];
  for (let y = -H + 0.25; y < H - 0.1; y += 0.25) { const r = rad(y) * 1.012; for (let j = 0; j < 64; j++) { const a = j / 64 * 6.2832, b = (j + 1) / 64 * 6.2832; wp.push(r * Math.sin(a), y, r * Math.cos(a), r * Math.sin(b), y, r * Math.cos(b)); } }
  for (let j = 0; j < 12; j++) { const a = j / 12 * 6.2832; for (let i = 0; i < 80; i++) { const y0 = -H + i / 80 * 2 * H, y1 = -H + (i + 1) / 80 * 2 * H; wp.push(rad(y0) * 1.012 * Math.sin(a), y0, rad(y0) * 1.012 * Math.cos(a), rad(y1) * 1.012 * Math.sin(a), y1, rad(y1) * 1.012 * Math.cos(a)); } }
  const wireG = new THREE.BufferGeometry(); wireG.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  const wire = add(new THREE.LineSegments(wireG, ovMat(false, 0.35)), sg);
  const plane = add(new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uOp: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uOp;varying vec2 vUv;void main(){vec2 q=abs(vUv-.5)*2.;vec2 g=abs(fract(vUv*12.)-.5)/fwidth(vUv*12.);
float grid=1.-clamp(min(g.x,g.y),0.,1.);float m=max(q.x,q.y);float edge=1.-clamp((1.-m)/fwidth(m)/1.5,0.,1.);
float corner=edge*step(.72,min(q.x,q.y)+.0);float fade=1.-smoothstep(.35,1.,length(q)*.8);
gl_FragColor=vec4(${v3(CRYO)}*(.045*fade+grid*.16*fade+edge*.45+corner*.8)*uOp,1.);}` })));
  const ringPts = []; for (let j = 0; j < 128; j++) { const a = j / 128 * 6.2832; ringPts.push(Math.sin(a), 0, Math.cos(a)); }
  const ringG = new THREE.BufferGeometry(); ringG.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
  const contour = add(new THREE.LineLoop(ringG, new THREE.LineBasicMaterial({ color: 0xcfeeff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  const PORES = [[0.08, -1.62, 0.12, 0.04], [-0.1, -0.95, 0.02, 0.032], [0.05, -0.35, -0.07, 0.028], [-0.06, 0.22, 0.05, 0.036], [0.09, 0.66, -0.03, 0.03], [-0.15, 1.35, 0.1, 0.042], [0.12, 1.72, -0.14, 0.03], [-0.04, -1.35, -0.18, 0.034]];
  const pores = add(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), PORES.length), sg);
  const haloP = new Float32Array(PORES.length * 3), haloS = new Float32Array(PORES.length);
  const haloG = new THREE.BufferGeometry(); haloG.setAttribute('position', new THREE.BufferAttribute(haloP, 3)); haloG.setAttribute('aS', new THREE.BufferAttribute(haloS, 1));
  const halos = add(new THREE.Points(haloG, new THREE.ShaderMaterial({ uniforms: { uPR: OU.uPR }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    vertexShader: 'attribute float aS;uniform float uPR;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;vA=min(aS,1.);gl_PointSize=uPR*aS*640./-mv.z;}',
    fragmentShader: `varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(.72,.8,r)*(1.-smoothstep(.86,.96,r));if(a<.01)discard;gl_FragColor=vec4(${v3(CRYO)}*a*vA,1.);}` })), sg);
  halos.frustumCulled = false;
  const mtx = new THREE.Matrix4(), dim = new THREE.Color(0x141a21), lit = new THREE.Color().setRGB(0.75, 0.93, 1.1);

  // ---- Qualification seal: ring, node, check (camera-facing) ----
  const seal = add(new THREE.Group()), SR = 2.55, A0 = -0.87, NR = 0.27, DEL = Math.asin(NR / SR) * 1.15;
  const drawMat = (op, additive) => new THREE.ShaderMaterial({ uniforms: { uDraw: { value: 0 }, uOp: { value: op } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'varying float vD;void main(){vD=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uDraw,uOp;varying float vD;void main(){if(vD>uDraw)discard;gl_FragColor=vec4(${v3(IGN)},uOp);}` });
  const arc = (r, t, a) => new THREE.TorusGeometry(r, t, 6, Math.round(r * 90), a);
  const ring = add(new THREE.Mesh(arc(SR, 0.011, Math.PI * 2 - 2 * DEL), drawMat(1)), seal);
  const ringGl = add(new THREE.Mesh(arc(SR, 0.05, Math.PI * 2 - 2 * DEL), drawMat(0.16, true)), seal);
  ring.rotation.z = ringGl.rotation.z = A0 + DEL;
  const node = add(new THREE.Group(), seal); node.position.set(SR * Math.cos(A0), SR * Math.sin(A0), 0);
  const nodeR = add(new THREE.Mesh(arc(NR, 0.011, Math.PI * 2), drawMat(1)), node); nodeR.rotation.z = Math.PI / 2;
  const check = add(new THREE.Mesh(ribbon([[-0.12, 0.0], [-0.035, -0.085], [0.125, 0.095]], 0.034), drawMat(1)), node);
  const head = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xff5c00, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })), seal);
  head.scale.setScalar(0.4);

  // ---- Camera keys (progress, position, target) ----
  const K = [[0, [0.3, 4.4, 9.9], [0, -0.3, 0]], [0.3, [2.5, 3.4, 9.7], [0, -0.45, 0]], [0.5, [1.1, 0.8, 11.6], [0, 0, 0]], [0.7, [-2.2, 2.7, 9.4], [0, 0, 0]], [0.93, [1.0, 0.9, 10.5], [0, 0, 0]]];
  const cPos = new THREE.Vector3(), cTgt = new THREE.Vector3();
  let aspect = 1.36;

  let ps = reduced && !pull ? 1 : cl(getProgress()), pT = ps, prevPs = ps, burst = -1, intro = reduced ? 1 : 0, raf = 0, last = 0, visible = false, alive = true;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  function update(now) {
    const p = ps, t0 = cl(p * 5), t1 = cl(p * 5 - 1), t2 = cl(p * 5 - 2), t3 = cl(p * 5 - 3), t4 = cl(p * 5 - 4);
    const ie = 1 - (1 - intro) ** 3;
    // powder
    powder.visible = p < 0.4;
    if (powder.visible) {
      const phi = t0 * 1.6 - (1 - ie) * 0.8, spread = 1 + 0.5 * (1 - ie);
      for (let i = 0; i < N; i++) {
        const o = i * 10, r0 = PD[o], th = PD[o + 1] + phi * (0.35 + 0.9 / r0), rr = r0 * spread;
        let x = rr * Math.cos(th), z = rr * Math.sin(th), y = PD[o + 2] + 0.1 * Math.sin(th * 2 + PD[o + 9]) * spread, s = PD[o + 3];
        const k = sm(0.4 + PD[o + 7] * 0.4, 0.62 + PD[o + 7] * 0.38, t0);
        if (k > 0) {
          const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k;
          x = a * x + b * x * 0.12 + c * PD[o + 4]; z = a * z + b * z * 0.12 + c * PD[o + 6]; y = a * y + b * -0.3 + c * PD[o + 5];
        }
        if (t1 > 0) { const q = sm(PD[o + 8], PD[o + 8] + 0.18, t1 * 1.1); s *= 1 - q; y -= q * 0.06; }
        const m = i * 16; IM[m] = IM[m + 5] = IM[m + 10] = s; IM[m + 12] = x; IM[m + 13] = y; IM[m + 14] = z; IM[m + 15] = 1;
      }
      powder.instanceMatrix.needsUpdate = true;
    }
    // plate
    const drop = sm(0, 0.2, t2), pOp = (0.1 + 0.9 * sm(0.2, 0.7, t0)) * (1 - drop);
    plate.visible = pOp > 0.005; plate.position.y = -2.15 - 1.6 * drop; side_.opacity = top.opacity = pOp; pEdge.material.opacity = 0.45 * (1 - drop);
    // build + laser
    const b = lin(0.05, 0.9, t1), building = p >= 0.2 && p < 0.4, heat = building ? sm(0, 0.05, t1) * (1 - sm(0.88, 1, t1)) : 0;
    const topY = -H + 2 * H * b;
    U.uClipOn.value = building ? 1 : 0; clip.constant = building ? topY + 0.001 : 99; U.uClipY.value = topY; U.uHeat.value = heat;
    U.uLayer.value = p < 0.4 ? 1 : 1 - sm(0.05, 0.25, t2);
    const L = Math.min(59, Math.floor(b * 60)), f = b * 60 - L, kH = 5, ln = Math.min(kH - 1, Math.floor(f * kH)), sv = f * kH - ln, ang = L * 1.1694;
    const u = ((ln + 0.5) / kH) * 2 - 1, v = ((ln % 2 ? 1 - sv : sv) * 2 - 1) * Math.sqrt(1 - u * u), rr = rad(topY) * 0.85;
    const sx = rr * (u * Math.cos(ang) - v * Math.sin(ang)), sz = rr * (u * Math.sin(ang) + v * Math.cos(ang));
    U.uSpot.value.set(sx, topY, sz);
    beam.visible = beamG.visible = spotS.visible = spotC.visible = heat > 0.01;
    if (beam.visible) {
      tmpV.set(sx, topY, sz).sub(SRC); const len = tmpV.length();
      for (const m of [beam, beamG]) { m.position.copy(SRC).addScaledVector(tmpV, 0.5); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(Y, tmpV.normalize()); tmpV.multiplyScalar(len); }
      spotS.position.set(sx, topY + 0.02, sz); spotC.position.copy(spotS.position);
      spotS.scale.setScalar(0.55 * heat); spotC.scale.setScalar(0.16 * heat); beam.material.opacity = 0.9 * heat; beamG.material.opacity = 0.14 * heat;
    }
    laserL.intensity = heat * 3; laserL.position.set(sx, topY + 0.15, sz);
    // tensile test
    const tIn = sm(0, 0.14, t2), tClose = sm(0.1, 0.22, t2), out = sm(0, 0.12, t3);
    const e = 0.16 * sm(0.24, 0.72, t2), nk = 0.46 * sm(0.3, 0.72, t2) ** 1.5, gap = 0.34 * sm(0.72, 0.88, t2), fractured = t2 >= 0.72;
    const shift = -(G * e + gap) / 2 * (1 - sm(0, 0.1, t3));
    sg.position.y = shift;
    let fo = 1;
    if (p >= 0.6) fo = mix(0.24, 1, sm(0.05, 0.3, t4)) * (p < 0.8 ? sm(0.1, 0.24, t3) : 1);
    full.visible = p >= 0.2 && !(fractured && p < 0.6) && fo > 0.005;
    mFull.opacity = fo; mFull.depthWrite = fo > 0.99;
    if (full.visible) gFull.deform(p < 0.6 ? e : 0, p < 0.6 ? nk : 0);
    low.visible = up.visible = fractured && out < 0.999;
    if (low.visible) { gLow.deform(e, nk); gUp.deform(e, nk); up.position.y = gap; mHalf.opacity = 1 - out; mHalf.depthWrite = out < 0.01; }
    const frame = tIn * (1 - out);
    fcol.opacity = fb.opacity = fm.opacity = fw.opacity = fo_.opacity = fs.opacity = frame; edgeM.opacity = 0.22 * frame;
    ext.visible = frame > 0.005 && tClose > 0.6; exA.position.y = -0.5 * (1 + e); exB.position.y = 0.5 * (1 + e) + gap; const pop = sm(0.72, 0.8, t2); ext.position.x = pop * 0.5 + (1 - tClose) * 1.2; cols.forEach((c) => (c.visible = frame > 0.005));
    for (const j of jaws) {
      j.g.visible = frame > 0.005;
      j.g.position.y = j.s * (1.62 + 2.2 * (1 - tIn)) + (j.s > 0 ? G * e + gap : 0);
      j.blocks.forEach((m, i) => (m.position.x = (i ? 1 : -1) * (R + 0.29 + 0.9 * (1 - tClose) + 0.9 * out)));
    }
    // sparks
    const age = burst >= 0 ? (now - burst) / 1000 : -1, on = age >= 0 && age < 1.6;
    streaks.visible = heads.visible = on;
    flashL.intensity = on ? 14 * Math.exp(-age * 6) : 0;
    if (on) {
      const oy = shift + gap * 0.5; flashL.position.set(0, oy, 0.4);
      for (let i = 0; i < NS; i++) {
        const [vx, vy, vz, life, ox, oz] = SV[i], a = Math.min(age, life), tl = Math.max(0, a - 0.035), br = age < life ? (1 - age / life) ** 1.4 : 0;
        const hx = ox + vx * a, hy = oy + vy * a - 3.5 * a * a, hz = oz + vz * a;
        SP.set([hx, hy, hz, ox + vx * tl, oy + vy * tl - 3.5 * tl * tl, oz + vz * tl], i * 6); HP.set([hx, hy, hz], i * 3);
        SC.set([br, br * 0.55, br * 0.2, br * 0.6, br * 0.15, 0], i * 6); HC.set([br, br * 0.6, br * 0.3], i * 3);
      }
      sGeo.attributes.position.needsUpdate = sGeo.attributes.color.needsUpdate = hGeo.attributes.position.needsUpdate = hGeo.attributes.color.needsUpdate = true;
    }
    // scan
    const scanY = p >= 0.8 ? 9 : p >= 0.6 ? -2.3 + 4.6 * lin(0.2, 0.9, t3) : -9, pl = sm(0.12, 0.22, t3) * (1 - sm(0.9, 1, t3));
    OU.uScanY.value = U.uScanY.value = scanY; U.uScan.value = pl;
    OU.uOp.value = sm(0.15, 0.25, t3) * (1 - sm(0, 0.3, t4));
    cloud.visible = wire.visible = OU.uOp.value > 0.005;
    plane.visible = contour.visible = pl > 0.005; plane.material.uniforms.uOp.value = pl; plane.position.y = scanY;
    contour.material.opacity = pl * (Math.abs(scanY) < H ? 1 : 0); contour.position.y = scanY; contour.scale.set(rad(scanY) * 1.03, 1, rad(scanY) * 1.03);
    const pv = sm(0.1, 0.24, t3) * (1 - sm(0, 0.25, t4));
    pores.visible = halos.visible = pv > 0.005;
    PORES.forEach(([x, y, z, r], i) => {
      const d = sm(y - 0.02, y + 0.12, scanY);
      pores.setMatrixAt(i, mtx.makeScale(r, r, r).setPosition(x, y, z)); pores.setColorAt(i, col.copy(dim).lerp(lit, d));
      haloP.set([x, y, z], i * 3); haloS[i] = d * pv * (1 + 1.6 * Math.exp(-Math.max(0, scanY - y) * 10)) * r * 9;
    });
    pores.instanceMatrix.needsUpdate = pores.instanceColor.needsUpdate = haloG.attributes.position.needsUpdate = haloG.attributes.aS.needsUpdate = true;
    // seal
    const dr = lin(0.15, 0.55, t4), dn = lin(0.5, 0.62, t4), dc = lin(0.6, 0.74, t4);
    seal.visible = dr > 0;
    ring.material.uniforms.uDraw.value = ringGl.material.uniforms.uDraw.value = dr; nodeR.material.uniforms.uDraw.value = dn; check.material.uniforms.uDraw.value = dc;
    head.visible = dr > 0 && dr < 1; const ha = A0 + DEL + dr * (Math.PI * 2 - 2 * DEL); head.position.set(SR * Math.cos(ha), SR * Math.sin(ha), 0);
    // camera
    if (pull) { const z = 1 + 0.12 * (1 - ie) - 0.05 * t2, nar = Math.max(1, 1.02 / aspect) ** 0.8, ty = aspect < 1.3 ? 2.15 : 1.75; cTgt.set(aspect > 0.75 ? 0.95 : 0, ty, 0); cPos.set(2.5 + ptr.x * 1.2, 0.9 - ptr.y * 0.7, 15.4).multiplyScalar(z * nar); camera.position.copy(cTgt).add(cPos); camera.lookAt(cTgt); seal.quaternion.copy(camera.quaternion); canvas.style.opacity = reduced ? '' : String(ie); return; }
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const w = sm(K[i][0], K[i + 1][0], p), A = K[i], B = K[i + 1];
    cTgt.set(mix(A[2][0], B[2][0], w), mix(A[2][1], B[2][1], w), mix(A[2][2], B[2][2], w));
    cPos.set(mix(A[1][0], B[1][0], w), mix(A[1][1], B[1][1], w), mix(A[1][2], B[1][2], w)).sub(cTgt);
    cPos.multiplyScalar(Math.max(1, 1.36 / aspect) ** 0.72 * (1 + 0.12 * (1 - ie))).applyAxisAngle(Y, ptr.x * 0.16);
    cPos.y += ptr.y * 0.9;
    camera.position.copy(cTgt).add(cPos); camera.lookAt(cTgt);
    seal.quaternion.copy(camera.quaternion); seal.rotateY(0.42); seal.rotateX(-0.1);
    canvas.style.opacity = reduced ? '' : String(ie);
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!reduced) {
      pT = cl(getProgress());
      const k = 1 - Math.exp(-dt * (pull ? 14 : 7));
      if (host.__snap) { ps = pT; host.__snap = false; }
      ps += (pT - ps) * k; if (Math.abs(pT - ps) < 2e-4) ps = pT;
      ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
      intro = Math.min(1, intro + dt / 1.2);
    }
    if (prevPs < PF && ps >= PF) burst = now; else if (ps < PF - 0.01) burst = -1;
    prevPs = ps;
    update(now);
    renderer.render(scene, camera);
    const busy = !reduced && (pT !== ps || intro < 1 || Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) > 1e-3 || (burst >= 0 && now - burst < 1600));
    if (busy && visible && alive) raf = requestAnimationFrame(frame);
  }
  if (pull) solidShadows(sg), cols.forEach((c) => { c.castShadow = c.receiveShadow = true; });
  // compile every shader up front (all objects are still visible here) so no stage stalls mid-scroll
  let ready = false;
  renderer.debug.checkShaderErrors = false;
  const kick = () => { if (ready && !raf && visible && alive) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).catch(() => {}).then(() => { ready = true; kick(); });

  const ro = new ResizeObserver(() => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.25 : 1.5));
    renderer.setSize(w, h, false);
    aspect = w / h; camera.aspect = aspect; camera.updateProjectionMatrix();
    OU.uPR.value = renderer.getPixelRatio();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    kick();
  });
  ro.observe(canvas);
  const io = new IntersectionObserver((en) => { visible = en[en.length - 1].isIntersecting; kick(); });
  io.observe(host);
  const onMove = (ev) => { const r = host.getBoundingClientRect(); ptr.tx = cl((ev.clientX - r.left) / r.width, 0, 1) * 2 - 1; ptr.ty = cl((ev.clientY - r.top) / r.height, 0, 1) * 2 - 1; kick(); };
  const onLeave = () => { ptr.tx = ptr.ty = 0; kick(); };
  if (!reduced) {
    canvas.style.opacity = '0';
    addEventListener('scroll', kick, { passive: true });
    host.addEventListener('pointermove', onMove, { passive: true }); host.addEventListener('scene:kick', kick);
    host.addEventListener('pointerleave', onLeave);
  }

  return {
    destroy() {
      alive = false; if (raf) cancelAnimationFrame(raf); raf = 0;
      ro.disconnect(); io.disconnect();
      removeEventListener('scroll', kick); host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave);
      const seen = new Set();
      scene.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
        for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); if (m.map) m.map.dispose(); m.dispose(); }
      });
      tex.dispose(); env.dispose(); pm.dispose(); renderer.dispose();
      canvas.style.opacity = '';
    },
  };
}
