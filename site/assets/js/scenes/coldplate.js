// CHILL: a liquid-cooled cold plate. Cool coolant enters blue, picks up the chip's heat and leaves orange.
// The stack opens as the visitor points at the panel. Illustrative model, not an engineering drawing.
import * as THREE from 'three';
import { clamp, lerp, easeOut, makeRenderer, studioEnv, glowTexture, contactShadow, rbox, runLoop, shadows, solidShadows, finish, details, IGNITE, CRYO } from './studio.js';

export default function mount({ canvas, host, reduced }) {
  const renderer = makeRenderer(canvas, 1.15), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  scene.environment = studioEnv(renderer, { cool: 1.2 }); scene.environmentIntensity = 1.5;
  scene.add(new THREE.HemisphereLight(0xb9d6ee, 0x0b0d10, 0.5));
  const key = new THREE.DirectionalLight(0xfff1e4, 3.2); key.position.set(3.6, 8, 3.2); scene.add(key); shadows(renderer, key, { half: 3.4, far: 16, target: [0, 0.8, 0], radius: 4 });
  const rim = new THREE.DirectionalLight(CRYO, 1.6); rim.position.set(-5, 3, -5); scene.add(rim);
  const add = (o, p = scene) => (p.add(o), o);
  const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return add(o, p); };

  const std = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const copper = finish(std(0xf2a07a, 1, 0.24), 'brushed', { scale: 0.42, bump: 0.5, dirt: 0.45 });
  const steel = finish(std(0xc6ccd3, 1, 0.22), 'turned', { scale: 0.5, dirt: 0.3 });
  const brass = finish(std(0xd8b26a, 1, 0.3), 'turned', { scale: 0.5 });
  const dark = finish(std(0x14191f, 0.1, 0.5), 'rough', { scale: 0.5, bump: 0.3 });
  const board = new THREE.MeshPhysicalMaterial({ map: boardTexture(), color: 0xffffff, metalness: 0.1, roughness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.35 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe8f7, metalness: 0, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });

  const S = 3.0, T = 0.3; // plate size and channel layer
  const root = add(new THREE.Group());
  root.add(contactShadow(3.4, 3.4, 0.7));

  // ---- serpentine centreline (plan view x, z)
  const xs = [-1.05, -0.35, 0.35, 1.05], zA = 0.8, rTurn = 0.35, line = [];
  const start = [-1.05, 1.05], end = [1.05, 1.05];
  const push = (x, z) => line.push(new THREE.Vector2(x, z));
  push(...start);
  for (let i = 0; i < xs.length - 1; i++) {
    const top = i % 2 === 0, zc = top ? -zA + 0.1 : zA - 0.25, cx = (xs[i] + xs[i + 1]) / 2;
    for (let k = 0; k <= 28; k++) { const a = Math.PI - (k / 28) * Math.PI; push(cx + Math.cos(a) * rTurn, zc + (top ? -1 : 1) * Math.sin(a) * rTurn); }
  }
  push(...end);
  const dense = []; // even spacing for the coolant ribbon
  { let acc = 0; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.05)); for (let k = 0; k < n; k++) dense.push({ p: a.clone().lerp(b, k / n), s: acc + a.distanceTo(b) * k / n }); acc += a.distanceTo(b); } dense.push({ p: line[line.length - 1].clone(), s: acc }); dense.L = acc; }
  const normal = (i) => { const a = dense[Math.max(0, i - 1)].p, b = dense[Math.min(dense.length - 1, i + 1)].p, d = b.clone().sub(a).normalize(); return new THREE.Vector2(-d.y, d.x); };

  // ---- plate: solid base + channel layer with the serpentine cut out of it
  const plate = add(new THREE.Group(), root);
  mesh(rbox(S, 0.2, S, 0.22, 0.03), copper, plate);
  const sh = new THREE.Shape(), q = S / 2 - 0.02, rc = 0.2;
  sh.moveTo(-q + rc, -q); sh.lineTo(q - rc, -q); sh.absarc(q - rc, -q + rc, rc, -Math.PI / 2, 0); sh.lineTo(q, q - rc); sh.absarc(q - rc, q - rc, rc, 0, Math.PI / 2); sh.lineTo(-q + rc, q); sh.absarc(-q + rc, q - rc, rc, Math.PI / 2, Math.PI); sh.lineTo(-q, -q + rc); sh.absarc(-q + rc, -q + rc, rc, Math.PI, Math.PI * 1.5);
  const HW = 0.17, L = [], R = [];
  dense.forEach((d, i) => { const n = normal(i); L.push(new THREE.Vector2(d.p.x + n.x * HW, -(d.p.y + n.y * HW))); R.push(new THREE.Vector2(d.p.x - n.x * HW, -(d.p.y - n.y * HW))); });
  const cap = (c, a0) => Array.from({ length: 13 }, (_, k) => new THREE.Vector2(c[0] + Math.cos(a0 + k / 12 * Math.PI) * HW, -c[1] - Math.sin(k / 12 * Math.PI) * HW));
  sh.holes.push(new THREE.Path([...L, ...cap(end, Math.PI).filter((_, k) => k > 0 && k < 12).map((p) => p), ...R.reverse(), ...cap(start, Math.PI).filter((_, k) => k > 0 && k < 12)]));
  const layer = new THREE.ExtrudeGeometry(sh, { depth: T - 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 10 });
  layer.rotateX(-Math.PI / 2); layer.translate(0, 0.2 + 0.015, 0);
  mesh(layer, copper, plate);
  // captive spring screws, inlet and outlet marks, a machined step around the edge
  { const k = details(plate), y = 0.2 + T;
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const X = x * 1.33, Z = z * 1.33; k.cyl(0.1, 0.02, steel, X, y + 0.01, Z, 36); k.cyl(0.036, 0.2, steel, X, y + 0.1, Z, 20); k.cyl(0.082, 0.07, steel, X, y + 0.2, Z, 36); k.cyl(0.04, 0.012, dark, X, y + 0.236, Z, 6);
      const p = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2 * 5; p.push([X + Math.cos(a) * 0.06, y + 0.025 + i / 90 * 0.13, Z + Math.sin(a) * 0.06]); }
      k.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v))), 140, 0.0085, 6), steel);
    }
    k.done(); }

  // ---- coolant: a ribbon in the channel, coloured by how much heat it has picked up
  const U = { uT: { value: 0 }, uDraw: { value: reduced ? 1 : 0 }, uHot: { value: 0 } };
  const pos = [], uv = [], idx = [];
  dense.forEach((d, i) => { const n = normal(i), u = d.s / dense.L; for (const s of [-1, 1]) { pos.push(d.p.x + n.x * s * (HW - 0.012), 0, d.p.y + n.y * s * (HW - 0.012)); uv.push(u, (s + 1) / 2); } if (i < dense.length - 1) { const j = i * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } });
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rg.setIndex(idx);
  const FLOW = `float hash(float n){return fract(sin(n)*43758.5453);} vec3 heat(float u){ vec3 a=vec3(.16,.52,1.), b=vec3(.72,.66,.86), c=vec3(1.,.36,.06); return u<.5?mix(a,b,smoothstep(.05,.5,u)):mix(b,c,smoothstep(.5,.95,u)); }`;
  const coolM = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, transparent: true,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uT,uDraw,uHot;varying vec2 vUv;${FLOW}
void main(){ if(vUv.x>uDraw)discard; float lane=floor(vUv.y*5.), fy=fract(vUv.y*5.); float sp=.75+.35*hash(lane+3.); float x=vUv.x*13.-uT*sp-hash(lane)*7.; float s=pow(.5+.5*sin(x*6.2832),6.);
float wall=smoothstep(0.,.07,vUv.y)*smoothstep(1.,.93,vUv.y); float ln=smoothstep(.5,.12,abs(fy-.5)); vec3 c=heat(vUv.x); float headl=exp(-max(0.,uDraw-vUv.x)*60.)*step(uDraw,.995);
float deep=.34+.3*vUv.y; gl_FragColor=vec4(c*c*(.3+.26*ln)*(.35+.65*wall)*(1.+.25*uHot)+c*s*ln*.42*deep+vec3(.8,.92,1.)*pow(s,3.)*ln*.12+headl*.5,1.); }` });
  const cool = mesh(rg, coolM, plate, 0, 0.2 + T * 0.72, 0); cool.frustumCulled = false;

  // ---- glass lid with etched frame
  const lid = add(new THREE.Group(), root);
  mesh(rbox(S - 0.04, 0.09, S - 0.04, 0.2, 0.02), glass, lid).renderOrder = 6;
  const eg = new THREE.LineSegments(new THREE.EdgesGeometry(rbox(S - 0.04, 0.09, S - 0.04, 0.2, 0.005), 50), new THREE.LineBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.55, toneMapped: false })); eg.renderOrder = 7; lid.add(eg);

  // ---- quick disconnects and hoses
  const tint = [new THREE.Color(0x3d8bff), new THREE.Color(IGNITE)];
  const ports = [start, end].map((p, i) => {
    const g = add(new THREE.Group(), lid); g.position.set(p[0], 0.07, p[1]);
    mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.12, 36), steel, g, 0, 0.06, 0); mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 36), steel, g, 0, 0.22, 0);
    mesh(new THREE.TorusGeometry(0.145, 0.02, 10, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: tint[i], emissive: tint[i], emissiveIntensity: 0.7, roughness: 0.4 }), g, 0, 0.2, 0);
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; mesh(new THREE.BoxGeometry(0.012, 0.1, 0.02), dark, g, Math.cos(a) * 0.142, 0.29, Math.sin(a) * 0.142).rotation.y = -a; }
    const d = i ? 1 : -1, c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0, 0.75, 0.02), new THREE.Vector3(d * 0.35, 1.25, 0.05), new THREE.Vector3(d * 1.3, 1.55, -0.3), new THREE.Vector3(d * 3.4, 1.7, -1.3)]);
    // reinforced hose: satin rubber, a coloured jacket and slow pulses of coolant
    const hose = new THREE.MeshPhysicalMaterial({ color: tint[i].clone().lerp(new THREE.Color(0x0a0d12), 0.62), metalness: 0, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35, transparent: true }); hose.userData.solid = true;
    hose.defines = { ...hose.defines, USE_UV: '' };
    hose.onBeforeCompile = (sh) => { sh.uniforms.uT = U.uT; sh.uniforms.uC = { value: tint[i] };
      sh.fragmentShader = 'uniform float uT;uniform vec3 uC;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat br=sin((vUv.x*150.+vUv.y*8.)*6.2832)*sin((vUv.x*150.-vUv.y*8.)*6.2832);diffuseColor.rgb*=1.+.22*br*(1.-smoothstep(.3,1.2,fwidth(vUv.x)*150.));')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uC*(.05+.2*pow(.5+.5*sin((vUv.x*4.+uT*${i ? '-.4' : '.4'})*6.2832),10.));`)
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a*=1.-smoothstep(.55,1.,vUv.x);'); };
    hose.customProgramCacheKey = () => 'hose' + i;
    mesh(new THREE.TubeGeometry(c, 110, 0.1, 28), hose, g).renderOrder = 5;
    { const k = details(g); k.cyl(0.118, 0.16, steel, 0, 0.42, 0, 36); for (let q = 0; q < 4; q++) k.put(new THREE.TorusGeometry(0.119, 0.007, 8, 40), steel, 0, 0.365 + q * 0.036, 0, Math.PI / 2); k.cyl(0.2, 0.05, brass, 0, 0.025, 0, 6); k.done(); }
    return g;
  });

  // ---- chip and carrier underneath
  const chip = add(new THREE.Group(), root);
  mesh(rbox(2.7, 0.08, 2.7, 0.08), board, chip); mesh(rbox(1.7, 0.1, 1.7, 0.05), dark, chip, 0, 0.08, 0);
  const dieM = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uT;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}void main(){vec2 g=floor(vUv*9.),f=fract(vUv*9.);float e=smoothstep(0.,.09,f.x)*smoothstep(1.,.91,f.x)*smoothstep(0.,.09,f.y)*smoothstep(1.,.91,f.y);float r=length(vUv-.5);float a=.55+.45*sin(uT*1.4+h(g)*6.28);float k=(1.-smoothstep(.1,.72,r));vec3 c=mix(vec3(.25,.05,.02),vec3(1.,.42,.08),k)*(.45+.75*a*k)*(.35+.65*e);gl_FragColor=vec4(c,1.);}` });
  mesh(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2), dieM, chip, 0, 0.19, 0);
  { const k = details(chip), cap = std(0xb79a72, 0.1, 0.5), tin = steel;
    k.box(1.42, 0.012, 1.42, steel, 0, 0.172, 0, 0.03);
    for (let i = 0; i < 44; i++) { const e = i % 4, n = (Math.floor(i / 4) - 5) * 0.2, d = 0.98, x = e === 0 ? -d : e === 1 ? d : n, z = e < 2 ? n : e === 2 ? -d : d; if (Math.abs(n) > 0.95) continue; const a = e < 2 ? 0 : Math.PI / 2; k.box(0.05, 0.04, 0.1, cap, x, 0.08, z, 0.004, 0, a, 0); for (const s of [-1, 1]) k.box(0.052, 0.042, 0.022, tin, x + (e < 2 ? 0 : s * 0.042), 0.08, z + (e < 2 ? s * 0.042 : 0), 0.004, 0, a, 0); }
    for (let i = 0; i < 6; i++) { const x = -1.02 + i * 0.41; k.box(0.24, 0.12, 0.2, dark, x, 0.08, -1.2, 0.02); k.box(0.24, 0.12, 0.2, dark, x, 0.08, 1.2, 0.02); }
    k.done(); }
  const heat = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 0.9], [0.4, 0.3], [1, 0]]), color: IGNITE, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.5, toneMapped: false })); heat.scale.set(3.4, 1.5, 1); heat.position.y = 0.35; chip.add(heat);
  const heatL = new THREE.PointLight(IGNITE, 3, 4, 2); heatL.position.y = 0.45; chip.add(heatL);

  solidShadows(root);

  // ---- state
  const st = { open: 0, openT: 0, x: 0, y: 0, xT: 0, yT: 0, intro: reduced ? 1 : 0 };
  function pose(still, t) {
    const o = lerp(0.42, 1, st.open), e = easeOut(st.intro), bob = still ? 0 : Math.sin(t * 0.9) * 0.02;
    chip.position.y = 0.02; plate.position.y = 0.2 + 0.95 * o * e + bob; lid.position.y = plate.position.y + 0.2 + T + 0.01 + 0.62 * o * e * (0.35 + 0.65 * st.open) + bob;
    heat.material.opacity = 0.28 + 0.25 * o; U.uHot.value = st.open;
    const narrow = camera.aspect, d = clamp(11.6 * Math.pow(1.05 / Math.min(narrow, 1.4), 0.85), 9, 20), a = -0.62 + st.x * 0.28 + (1 - e) * 0.7, el = 0.56 - st.y * 0.1;
    const ty = narrow < 1.5 ? 2.45 : 1.0;
    camera.position.set(Math.sin(a) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(a) * Math.cos(el) * d); camera.lookAt(0, ty, 0);
  }
  const loop = runLoop({ canvas, host, renderer, scene, camera, reduced, onResize: () => pose(true, 0), frame(dt, t, now, still) {
    const k = still ? 1 : 1 - Math.exp(-dt * 5);
    st.intro = still ? 1 : Math.min(1, st.intro + dt / 1.8); st.open += (st.openT - st.open) * k; st.x += (st.xT - st.x) * k; st.y += (st.yT - st.y) * k;
    U.uT.value = t; U.uDraw.value = still ? 1 : clamp(st.intro * 1.6 - 0.35);
    if (st.intro >= 1) U.uDraw.value = 1;
    pose(still, t);
    return !still;
  } });
  const panel = host.closest('[data-fork-panel]') || host, off = [];
  const on = (ev, fn) => { panel.addEventListener(ev, fn, { passive: true }); off.push(() => panel.removeEventListener(ev, fn)); };
  on('pointerenter', () => { st.openT = 1; loop.kick(); }); on('pointerleave', () => { st.openT = st.xT = st.yT = 0; loop.kick(); });
  on('focusin', () => { st.openT = 1; loop.kick(); }); on('focusout', () => { st.openT = 0; loop.kick(); });
  on('pointermove', (e) => { const r = panel.getBoundingClientRect(); st.xT = clamp((e.clientX - r.left) / r.width) * 2 - 1; st.yT = clamp((e.clientY - r.top) / r.height) * 2 - 1; });
  return { destroy() { off.forEach((f) => f()); loop.destroy(); } };
}

// Circuit board with solder mask, traces and plated holes.
function boardTexture() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); let q = 5; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#0b2a2c'; g.fillRect(0, 0, n, n); g.strokeStyle = '#17464a'; g.lineWidth = 2;
  for (let i = 0; i < 130; i++) { let x = rnd() * n, y = rnd() * n; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { const d = Math.floor(rnd() * 8) * Math.PI / 4, l = 14 + rnd() * 60; x += Math.cos(d) * l; y += Math.sin(d) * l; g.lineTo(x, y); } g.stroke(); g.fillStyle = '#b89a5a'; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(0.37); t.anisotropy = 4; return t;
}
