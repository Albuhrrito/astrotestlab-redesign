// The Deployable Lab as a working cell: a cobot in the middle carries one specimen from station to station.
// data-lab="hero": backdrop for the home page. data-lab="explore": stations can be picked, and the view turns.
// Illustrative model, not an engineering drawing.
import * as THREE from 'three';
import { clamp, lerp, smooth, easeInOut, easeOut, makeRenderer, studioEnv, glowTexture, contactShadow, rbox, runLoop, shadows, solidShadows, finish, details, IGNITE, CRYO } from './studio.js';

const TAU = Math.PI * 2;
// id, angle around the cobot (degrees, 0 = toward the viewer), distance, hand-over point (radius, height)
const STATIONS = [
  { id: 'build', a: 218, r: 2.35, pr: 1.42, ph: 1.12 },
  { id: 'mech', a: 146, r: 2.3, pr: 1.5, ph: 1.5 },
  { id: 'prep', a: 282, r: 2.2, pr: 1.5, ph: 1.12, ry: 0.55 },
  { id: 'met', a: 330, r: 2.2, pr: 1.5, ph: 1.12, ry: -0.35 },
  { id: 'inspect', a: 52, r: 2.2, pr: 1.5, ph: 1.12 },
];
const ADDONS = [{ id: 'ct', x: 4.0, z: 0.5 }, { id: 'powder', x: -4.05, z: 0.35 }];
const ORDER = ['build', 'prep', 'met', 'inspect', 'mech'];
const L1 = 0.98, L2 = 0.9, SHY = 1.02, WR = 0.34; // upper arm, forearm, shoulder height, wrist drop

export default function mount({ canvas, host, reduced }) {
  const explore = host.dataset.lab === 'explore';
  const renderer = makeRenderer(canvas, explore ? 1.1 : 1.0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  scene.environment = studioEnv(renderer); scene.environmentIntensity = 0.85;
  scene.fog = new THREE.Fog(0x05070a, explore ? 14 : 12, explore ? 26 : 22);
  scene.add(new THREE.HemisphereLight(0xb9cfe4, 0x1a222c, 0.62));
  const key = new THREE.DirectionalLight(0xfff0e2, 3.5); key.position.set(4.6, 8.5, 4.4); scene.add(key); shadows(renderer, key, { half: 5.4, far: 20, target: [0, 0.4, 0] });
  const rim = new THREE.DirectionalLight(CRYO, 1.15); rim.position.set(-6, 4, -5); scene.add(rim);

  const std = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  const M = {
    shell: finish(new THREE.MeshPhysicalMaterial({ color: 0xd9dde1, metalness: 0, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.3 }), 'paint'),
    dark: finish(std(0x2b323b, 0.35, 0.46), 'paint'),
    body: finish(new THREE.MeshPhysicalMaterial({ color: 0x4b5663, metalness: 0.05, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35 }), 'paint'),
    steel: finish(std(0xc4c9cf, 1, 0.24), 'turned', { dirt: 0.3 }),
    top: finish(std(0xa3abb4, 0.9, 0.36), 'brushed', { dirt: 0.8 }),
    alu: finish(std(0xaab1b9, 0.95, 0.4), 'brushed'),
    black: std(0x0b0d11, 0.1, 0.32),
    rubber: finish(std(0x101317, 0, 0.78), 'rough'),
    granite: finish(std(0x24282e, 0.05, 0.3), 'rough', { bump: 0.15, dirt: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xa9cbe0, metalness: 0, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.14, depthWrite: false }),
    orange: finish(new THREE.MeshPhysicalMaterial({ color: 0xf05400, metalness: 0, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25, emissive: IGNITE, emissiveIntensity: 0.12 }), 'paint'),
    red: std(0xc8191c, 0, 0.35), yellow: std(0xf0b000, 0, 0.45),
    chamber: finish(std(0x8a8f95, 0.85, 0.5), 'brushed'),
  };
  const add = (o, p = scene) => (p.add(o), o);
  const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return add(o, p); };
  const cyl = (r, h, m, p, x = 0, y = 0, z = 0, r2 = r, seg = 28) => mesh(new THREE.CylinderGeometry(r2, r, h, seg), m, p, x, y + h / 2, z);
  const lamp = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  const glowT = glowTexture();
  const glow = (c, s, p, x, y, z, op = 1) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op, toneMapped: false })); o.scale.setScalar(s); o.position.set(x, y, z); return add(o, p); };

  // ---- floor: polished slab with a lit outline and a fine grid
  const floorM = new THREE.MeshPhysicalMaterial({ color: 0x1c232b, metalness: 0, roughness: 0.62, specularIntensity: 0.4, transparent: true });
  floorM.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW;\n' + s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
vec2 q=vW.xz*2.; vec2 g=abs(fract(q-.5)-.5)/max(fwidth(q),vec2(1e-4)); float ln=(1.-min(min(g.x,g.y),1.))*(1.-smoothstep(.1,.5,max(fwidth(q).x,fwidth(q).y)));
gl_FragColor.rgb+=vec3(.36,.5,.62)*ln*.045; float sp=fract(sin(dot(floor(vW.xz*170.),vec2(12.98,78.23)))*43758.5); gl_FragColor.rgb*=1.+.18*(sp-.5)*(1.-smoothstep(.2,1.,fwidth(vW.x)*170.));
gl_FragColor.a*=1.-smoothstep(3.6,7.2,length(vW.xz*vec2(.86,1.)));`);
  };
  mesh(new THREE.PlaneGeometry(18, 14).rotateX(-Math.PI / 2), floorM, scene).userData.noCast = true; floorM.userData.solid = true;
  const outline = (w, d, r, c, dash) => {
    const p = [], q = [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 1], [-w / 2 + r, -d / 2 + r, 2], [w / 2 - r, -d / 2 + r, 3]];
    for (const [cx, cz, k] of q) for (let i = 0; i <= 10; i++) { const a = (k + i / 10) * Math.PI / 2; p.push(new THREE.Vector3(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r)); }
    p.push(p[0].clone());
    const g = new THREE.BufferGeometry().setFromPoints(p);
    const l = new THREE.Line(g, dash ? new THREE.LineDashedMaterial({ color: c, dashSize: 0.12, gapSize: 0.09, transparent: true, opacity: 0.7, toneMapped: false }) : new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.9, toneMapped: false }));
    if (dash) l.computeLineDistances();
    l.position.y = 0.012; return l;
  };
  add(outline(6.5, 6.1, 0.4, IGNITE));

  // ---- stations
  const pick = [], groups = {}, anim = {};
  const station = (id, w, d) => {
    const g = add(new THREE.Group()); groups[id] = g; g.userData = { id, w, d };
    g.add(contactShadow(w, d, 0.75));
    const ring = outline(w + 0.34, d + 0.34, 0.14, ADDONS.some((a) => a.id === id) ? CRYO : IGNITE, ADDONS.some((a) => a.id === id));
    ring.material.opacity = 0; g.add(ring); g.userData.ring = ring;
    const hit = mesh(new THREE.BoxGeometry(w + 0.2, 2.1, d + 0.2), new THREE.MeshBasicMaterial({ visible: false }), g, 0, 1.05, 0); hit.userData.id = id; pick.push(hit);
    return g;
  };
  // A bench every small instrument stands on. Local +z faces the cobot.
  const bench = (g, w, d, h = 0.86) => {
    const k = details(g), f = (d - 0.08) / 2;
    mesh(rbox(w, h - 0.16, d - 0.08, 0.03), M.body, g, 0, 0.08, 0); k.box(w - 0.1, 0.08, d - 0.16, M.black, 0, 0.01, 0); mesh(rbox(w + 0.05, 0.045, d, 0.025, 0.008), M.top, g, 0, h - 0.065, 0);
    for (const c of [-1, 1]) for (let i = 0; i < 3; i++) { // drawer fronts with bar handles
      k.box(w / 2 - 0.05, 0.2, 0.016, M.body, c * w / 4, 0.12 + i * 0.215, f + 0.006, 0.007);
      k.cyl(0.0075, w * 0.24, M.steel, c * w / 4, 0.285 + i * 0.215, f + 0.04, 10, 0, 0, Math.PI / 2);
      for (const e of [-1, 1]) k.cyl(0.006, 0.026, M.steel, c * w / 4 + e * w * 0.1, 0.285 + i * 0.215, f + 0.026, 8, Math.PI / 2);
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.035, 0.03, M.rubber, x * (w / 2 - 0.09), 0.015, z * (d / 2 - 0.1), 16);
    k.done(); return h - 0.02;
  };
  // Emergency stop on a yellow plate.
  const estop = (k, x, y, z) => { k.box(0.075, 0.075, 0.012, M.yellow, x, y - 0.037, z, 0.005); k.cyl(0.024, 0.03, M.red, x, y, z + 0.02, 20, Math.PI / 2); };
  const vents = (k, n, w, x, y, z, ry = 0) => { for (let i = 0; i < n; i++) k.box(w, 0.012, 0.008, M.black, x, y + i * 0.03, z, 0.003, 0, ry, 0); };
  const beacon = (g, x, y, z, c = 0x5bd6a0) => { cyl(0.025, 0.1, lamp(c, 1.1), g, x, y, z); return glow(c, 0.26, g, x, y + 0.06, z, 0.5); };

  { // build: laser powder bed machine with a lit chamber
    const g = station('build', 1.25, 1.05), k = details(g), cx = -0.18, cy = 1.12, cw = 0.72, ch = 0.62, door = 0.505;
    mesh(rbox(1.25, 1.66, 0.6, 0.05, 0.016), M.shell, g, 0, 0.12, -0.2);
    const fs = new THREE.Shape(); fs.moveTo(-0.609, 0.136); fs.lineTo(0.609, 0.136); fs.lineTo(0.609, 1.764); fs.lineTo(-0.609, 1.764); fs.closePath();
    const hole = new THREE.Path(); hole.moveTo(cx - cw / 2, cy - ch / 2); hole.lineTo(cx - cw / 2, cy + ch / 2); hole.lineTo(cx + cw / 2, cy + ch / 2); hole.lineTo(cx + cw / 2, cy - ch / 2); hole.closePath(); fs.holes.push(hole);
    mesh(new THREE.ExtrudeGeometry(fs, { depth: 0.38, bevelEnabled: true, bevelSize: 0.016, bevelThickness: 0.016, bevelSegments: 3 }), M.shell, g, 0, 0, 0.104);
    mesh(rbox(1.19, 0.12, 0.94, 0.05), M.black, g, 0, 0.01, 0); mesh(rbox(1.27, 0.05, 1.03, 0.05), M.dark, g, 0, 1.78, 0);
    // chamber: back wall, ceiling with the laser window, floor with the powder bed
    k.box(cw + 0.06, ch + 0.04, 0.02, M.chamber, cx, cy - ch / 2 - 0.02, 0.115); k.box(cw, 0.02, 0.38, M.chamber, cx, cy + ch / 2 - 0.02, 0.3); k.box(cw, 0.03, 0.38, M.chamber, cx, cy - ch / 2, 0.3);
    k.cyl(0.09, 0.02, M.black, cx, cy + ch / 2 - 0.03, 0.3, 28); for (const x of [-1, 1]) k.box(0.04, 0.1, 0.3, M.steel, cx + x * (cw / 2 - 0.02), cy - 0.1, 0.3); // gas-flow ducts
    k.box(0.46, 0.012, 0.3, M.top, cx, cy - ch / 2 + 0.03, 0.3, 0.012); const plate = mesh(rbox(0.36, 0.012, 0.25, 0.01, 0.003), M.alu, g, cx, cy - ch / 2 + 0.04, 0.3);
    const partG = new THREE.CylinderGeometry(0.022, 0.022, 0.16, 18).translate(0, 0.08, 0), parts = []; for (const z of [0.23, 0.31, 0.39]) for (const x of [-0.12, 0, 0.12]) parts.push(mesh(partG, M.steel, g, cx + x, cy - ch / 2 + 0.05, z));
    const spot = glow(0xffb070, 0.3, g, cx, cy, 0.31), beam = mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xff9040, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), g, cx, cy, 0.31);
    const L = new THREE.PointLight(0xff7a2a, 1, 1.5, 2); L.position.set(cx, 1.1, 0.34); g.add(L);
    // door frame, tinted window, latch
    for (const x of [-1, 1]) k.box(0.05, ch + 0.1, 0.03, M.dark, cx + x * (cw / 2 + 0.005), cy - ch / 2 - 0.05, door, 0.012); for (const y of [-1, 1]) k.box(cw + 0.06, 0.05, 0.03, M.dark, cx, cy + y * (ch / 2 + 0.005) - 0.025, door, 0.012);
    mesh(new THREE.PlaneGeometry(cw - 0.04, ch - 0.04), M.glass, g, cx, cy, door + 0.006).renderOrder = 4;
    k.cyl(0.012, 0.42, M.steel, cx + cw / 2 + 0.005, cy, door + 0.055, 14); for (const y of [-1, 1]) k.cyl(0.009, 0.04, M.steel, cx + cw / 2 + 0.005, cy + y * 0.18, door + 0.035, 10, Math.PI / 2); for (const y of [-1, 1]) k.cyl(0.014, 0.09, M.steel, cx - cw / 2 - 0.028, cy + y * 0.2, door + 0.012, 12);
    // control panel, seams, vents, feet
    k.box(0.27, 0.2, 0.03, M.black, 0.42, 1.27, door + 0.004, 0.012); mesh(new THREE.PlaneGeometry(0.23, 0.155), new THREE.MeshBasicMaterial({ map: uiTexture(), toneMapped: false }), g, 0.42, 1.37, door + 0.024);
    k.box(0.27, 0.05, 0.1, M.dark, 0.42, 1.18, door + 0.03, 0.012); estop(k, 0.36, 1.08, door); for (let i = 0; i < 2; i++) k.cyl(0.014, 0.016, i ? M.shell : M.orange, 0.44 + i * 0.055, 1.08, door + 0.006, 16, Math.PI / 2);
    k.box(1.2, 0.006, 0.004, M.black, 0, 0.7, door - 0.001, 0.0015); k.box(0.006, 0.54, 0.004, M.black, 0, 0.15, door - 0.001, 0.0015); vents(k, 7, 0.36, -0.32, 0.22, door); for (const x of [-0.05, 0.05]) k.box(0.02, 0.12, 0.02, M.steel, x, 0.4, door + 0.004, 0.005);
    for (const s of [-1, 1]) { vents(k, 9, 0.42, s * 0.628, 0.3, -0.12, Math.PI / 2); k.box(0.004, 1.5, 0.006, M.black, s * 0.626, 0.2, 0.09, 0.0015); }
    k.box(0.5, 0.16, 0.44, M.dark, -0.2, 1.83, -0.16, 0.03); vents(k, 4, 0.4, -0.2, 1.86, 0.064); k.cyl(0.05, 0.3, M.alu, 0.28, 1.95, -0.25, 20); k.cable([[0.28, 2.08, -0.25], [0.28, 2.2, -0.3], [0.2, 2.2, -0.42], [0.18, 1.9, -0.52], [0.18, 1.2, -0.53]], 0.035, M.rubber);
    for (const x of [-0.5, 0.5]) for (const z of [-0.36, 0.36]) k.cyl(0.05, 0.03, M.rubber, x, 0.015, z, 18);
    k.done();
    beacon(g, 0.5, 1.83, -0.3);
    anim.build = (t, k) => {
      const lay = (t * 0.12) % 1, y0 = cy - ch / 2 + 0.05, n = Math.floor(t * 3) % 9, a = t * 26, f = 0.75 + 0.25 * Math.sin(t * 31);
      parts.forEach((p) => { p.scale.y = 0.2 + lay * 1.1; });
      const top = y0 + 0.16 * parts[0].scale.y, q = parts[n].position;
      spot.position.set(q.x + Math.cos(a) * 0.014, top + 0.004, q.z + Math.sin(a) * 0.014);
      beam.position.set((spot.position.x + cx) / 2, (top + cy + ch / 2) / 2, (spot.position.z + 0.3) / 2); beam.scale.y = cy + ch / 2 - top; beam.rotation.set((spot.position.z - 0.3) / -beam.scale.y, 0, (spot.position.x - cx) / beam.scale.y);
      spot.material.opacity = f; L.position.x = spot.position.x; L.intensity = (0.5 + f * 0.5) * (0.8 + k * 0.7);
    };
  }
  let frameSpec, crosshead, specTop;
  { // mech: tensile frame and fatigue frame
    const g = station('mech', 1.35, 0.85);
    mesh(rbox(1.35, 0.82, 0.8, 0.06, 0.02), M.body, g); mesh(rbox(1.38, 0.05, 0.84, 0.05), M.top, g, 0, 0.8, 0);
    const X = -0.22;
    for (const s of [-1, 1]) { cyl(0.045, 1.5, M.steel, g, X + s * 0.32, 0.84, 0); cyl(0.07, 0.08, M.dark, g, X + s * 0.32, 0.84, 0); cyl(0.065, 0.07, M.dark, g, X + s * 0.32, 2.3, 0); }
    mesh(rbox(0.86, 0.14, 0.34, 0.04), M.shell, g, X, 2.22, 0);
    crosshead = add(new THREE.Group(), g); mesh(rbox(0.82, 0.13, 0.3, 0.04), M.dark, crosshead, X, 0, 0);
    cyl(0.085, 0.09, M.steel, crosshead, X, -0.09, 0); mesh(rbox(0.16, 0.17, 0.17, 0.025), M.shell, crosshead, X, -0.27, 0); mesh(new THREE.BoxGeometry(0.17, 0.02, 0.18), M.orange, crosshead, X, -0.24, 0);
    cyl(0.09, 0.09, M.dark, g, X, 0.85, 0); mesh(rbox(0.16, 0.2, 0.17, 0.025), M.shell, g, X, 0.94, 0); mesh(new THREE.BoxGeometry(0.17, 0.02, 0.18), M.orange, g, X, 1.1, 0);
    frameSpec = add(new THREE.Group(), g); frameSpec.position.set(X, 1.14, 0);
    const bar = (h) => { const q = new THREE.Group(); cyl(0.034, h * 0.28, M.steel, q); cyl(0.034, h * 0.14, M.steel, q, 0, h * 0.28, 0, 0.019); cyl(0.019, h * 0.58, M.steel, q, 0, h * 0.42, 0); return q; };
    const lo = bar(0.2); frameSpec.add(lo); specTop = bar(0.2); specTop.rotation.x = Math.PI; specTop.position.y = 0.4; frameSpec.add(specTop);
    // fatigue frame beside it
    for (const s of [-1, 1]) cyl(0.026, 0.86, M.steel, g, 0.43 + s * 0.14, 0.84, 0);
    mesh(rbox(0.42, 0.12, 0.26, 0.03), M.dark, g, 0.43, 1.66, 0); const act = cyl(0.03, 0.34, M.steel, g, 0.43, 1.32, 0); cyl(0.045, 0.3, M.shell, g, 0.43, 0.86, 0);
    mesh(rbox(0.3, 0.2, 0.02, 0.012), M.black, g, 0.5, 1.88, 0.02); const scr = curveScreen(); mesh(new THREE.PlaneGeometry(0.27, 0.17), new THREE.MeshBasicMaterial({ map: scr.tex, toneMapped: false }), g, 0.5, 1.98, 0.045);
    { const k = details(g), f = 0.41;
      for (const s of [-1, 1]) { k.cyl(0.02, 1.36, M.alu, X + s * 0.24, 1.54, -0.09, 16); k.cyl(0.1, 0.02, M.steel, X + s * 0.32, 0.855, 0, 28); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.cyl(0.009, 0.014, M.black, X + s * 0.32 + Math.cos(a) * 0.084, 0.87, Math.sin(a) * 0.084, 6); } } // ball screws, column flanges
      k.box(1.2, 0.09, 0.7, M.black, 0, 0.005, 0); k.box(0.62, 0.52, 0.014, M.body, -0.31, 0.2, f, 0.006); k.box(0.62, 0.52, 0.014, M.body, 0.33, 0.2, f, 0.006); for (const x of [-0.06, 0.08]) k.box(0.018, 0.14, 0.022, M.steel, x, 0.42, f + 0.012, 0.005); vents(k, 6, 0.4, 0.33, 0.24, f + 0.01);
      estop(k, 0.6, 0.76, f + 0.004); for (let i = 0; i < 4; i++) k.box(0.02, 0.008, 0.7, M.black, X - 0.18 + i * 0.12, 0.848, 0, 0.003); // T-slots
      k.cyl(0.1, 0.06, M.alu, X, 2.2, 0, 32); k.box(0.16, 0.1, 0.12, M.dark, X + 0.24, 2.36, -0.02, 0.02); k.cable([[X + 0.24, 2.44, -0.05], [X + 0.4, 2.52, -0.16], [X + 0.52, 2.1, -0.26], [X + 0.46, 1.3, -0.3], [X + 0.4, 0.86, -0.28]], 0.014, M.rubber);
      for (const s of [-1, 1]) { k.cyl(0.045, 0.03, M.dark, 0.43 + s * 0.14, 0.86, 0, 20); k.cyl(0.03, 0.03, M.steel, 0.43 + s * 0.14, 1.795, 0, 20); }
      k.cable([[0.48, 0.98, -0.04], [0.62, 1.04, -0.1], [0.62, 0.94, -0.26], [0.5, 0.86, -0.3]], 0.016, M.rubber); k.cable([[0.48, 1.08, -0.04], [0.6, 1.16, -0.12], [0.58, 0.96, -0.3], [0.44, 0.86, -0.32]], 0.016, M.rubber);
      for (const x of [-0.55, 0.55]) for (const z of [-0.28, 0.28]) k.cyl(0.05, 0.03, M.rubber, x, 0.015, z, 18);
      k.done(); }
    beacon(g, X - 0.34, 2.36, 0);
    anim.mech = (t, k, load) => { act.position.y = 1.49 + Math.sin(t * 14) * 0.012; crosshead.position.y = 1.86 + load * 0.05; specTop.position.y = 0.4 + load * 0.05 + (load > 0.98 ? 0.03 : 0); scr.draw(load); };
  }
  let disc, disc2;
  { // prep: grinder/polisher with two wheels
    const g = station('prep', 1.1, 0.75), h = bench(g, 1.1, 0.75);
    mesh(rbox(0.86, 0.2, 0.5, 0.08, 0.02), M.shell, g, 0, h, -0.05);
    const wheel = (x) => { cyl(0.18, 0.02, M.black, g, x, h + 0.2, -0.05); const q = add(new THREE.Group(), g); q.position.set(x, h + 0.225, -0.05); cyl(0.155, 0.014, M.steel, q); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; cyl(0.03, 0.05, M.dark, q, Math.cos(a) * 0.08, 0.012, Math.sin(a) * 0.08); } return q; };
    disc = wheel(-0.2); disc2 = wheel(0.2);
    mesh(rbox(0.12, 0.42, 0.12, 0.03), M.shell, g, 0, h + 0.2, -0.24); mesh(rbox(0.5, 0.09, 0.16, 0.04), M.shell, g, 0, h + 0.56, -0.17); cyl(0.05, 0.2, M.steel, g, -0.2, h + 0.33, -0.08);
    { const k = details(g);
      for (const x of [-0.2, 0.2]) { k.put(new THREE.TorusGeometry(0.19, 0.014, 10, 44), M.dark, x, h + 0.235, -0.05, Math.PI / 2); k.cable([[x + 0.12, h + 0.2, -0.27], [x + 0.12, h + 0.42, -0.27], [x + 0.1, h + 0.46, -0.2], [x + 0.06, h + 0.4, -0.12]], 0.009, M.steel); }
      k.box(0.34, 0.09, 0.012, M.black, 0, h + 0.06, 0.2, 0.004); for (let i = 0; i < 4; i++) k.cyl(0.013, 0.014, i === 3 ? M.red : M.shell, -0.12 + i * 0.08, h + 0.105, 0.212, 16, Math.PI / 2);
      k.cyl(0.035, 0.13, M.shell, 0.48, h + 0.065, 0.14, 20); k.cyl(0.018, 0.04, M.orange, 0.48, h + 0.15, 0.14, 14); k.cyl(0.035, 0.13, M.shell, 0.48, h + 0.065, 0.04, 20); k.cyl(0.018, 0.04, M.steel, 0.48, h + 0.15, 0.04, 14);
      for (let i = 0; i < 3; i++) { k.cyl(0.03, 0.03, M.black, -0.47, h + 0.015, 0.05 + i * 0.085, 24); k.cyl(0.02, 0.004, M.steel, -0.47, h + 0.032, 0.05 + i * 0.085, 20); } // mounted samples
      k.done(); }
    beacon(g, 0.45, h, -0.25);
    anim.prep = (t, k) => { disc.rotation.y = t * (2 + k * 7); disc2.rotation.y = -t * (1.5 + k * 5); };
  }
  { // met: motorised microscope with a grain-structure screen
    const g = station('met', 1.1, 0.75), h = bench(g, 1.1, 0.75);
    mesh(rbox(0.34, 0.08, 0.4, 0.04), M.shell, g, -0.25, h, 0); mesh(rbox(0.11, 0.52, 0.12, 0.03), M.shell, g, -0.25, h + 0.06, -0.14); mesh(rbox(0.16, 0.12, 0.38, 0.04), M.shell, g, -0.25, h + 0.52, -0.02);
    const stage = mesh(rbox(0.26, 0.025, 0.22, 0.02), M.dark, g, -0.25, h + 0.2, 0.05);
    cyl(0.055, 0.05, M.dark, g, -0.25, h + 0.47, 0.06); for (let i = 0; i < 3; i++) { const o = cyl(0.018, 0.1, M.steel, g, -0.25 + (i - 1) * 0.05, h + 0.38, 0.06 + (i === 1 ? 0.02 : -0.01)); o.rotation.z = (i - 1) * 0.35; }
    { const k = details(g);
      for (const x of [-0.035, 0.035]) { k.cyl(0.02, 0.11, M.black, -0.25 + x, h + 0.66, 0.13, 18, 0.95); } k.box(0.12, 0.07, 0.12, M.shell, -0.25, h + 0.6, 0.06, 0.02);
      for (const s of [-1, 1]) { k.cyl(0.042, 0.035, M.dark, -0.25 + s * 0.075, h + 0.17, -0.13, 28, 0, 0, Math.PI / 2); k.cyl(0.022, 0.03, M.steel, -0.25 + s * 0.105, h + 0.17, -0.13, 20, 0, 0, Math.PI / 2); }
      k.cyl(0.03, 0.12, M.dark, -0.25, h + 0.72, -0.08, 22); k.box(0.07, 0.07, 0.07, M.orange, -0.25, h + 0.77, -0.08, 0.012); // camera
      k.box(0.34, 0.014, 0.12, M.dark, 0.26, h, 0.17, 0.012); for (let r = 0; r < 4; r++) for (let c = 0; c < 11; c++) k.box(0.022, 0.006, 0.018, M.black, 0.115 + c * 0.029, h + 0.013, 0.131 + r * 0.025, 0.003);
      k.box(0.05, 0.02, 0.08, M.black, 0.48, h, 0.17, 0.02); k.cable([[-0.25, h + 0.84, -0.09], [-0.16, h + 0.92, -0.16], [0.02, h + 0.6, -0.28], [0.1, h + 0.02, -0.3]], 0.008, M.rubber); k.box(0.2, 0.012, 0.14, M.dark, 0.26, h, -0.12, 0.02);
      k.done(); }
    glow(0xcfeaff, 0.12, g, -0.25, h + 0.24, 0.07, 0.8);
    mesh(rbox(0.5, 0.32, 0.025, 0.015), M.black, g, 0.26, h + 0.14, -0.1); cyl(0.02, 0.16, M.dark, g, 0.26, h, -0.12);
    mesh(new THREE.PlaneGeometry(0.46, 0.28), new THREE.MeshBasicMaterial({ map: grainTexture(), toneMapped: false }), g, 0.26, h + 0.3, -0.084);
    const scan = mesh(new THREE.PlaneGeometry(0.46, 0.006), lamp(CRYO, 1.2), g, 0.26, h + 0.3, -0.08);
    anim.met = (t, k) => { stage.position.x = -0.25 + Math.sin(t * 1.1) * 0.025; scan.position.y = h + 0.3 + Math.sin(t * (0.9 + k)) * 0.13; };
  }
  { // inspect: granite table, turntable and a structured-light sweep
    const g = station('inspect', 1.1, 0.85);
    mesh(rbox(0.9, 0.66, 0.62, 0.05), M.body, g); mesh(rbox(1.08, 0.16, 0.8, 0.03), M.granite, g, 0, 0.68, 0);
    const h = 0.84; cyl(0.2, 0.04, M.dark, g, 0, h, 0.02); const tt = add(new THREE.Group(), g); tt.position.set(0, h + 0.04, 0.02); cyl(0.18, 0.012, M.steel, tt);
    { const k = details(g);
      k.box(0.8, 0.1, 0.5, M.black, 0, 0.005, 0); for (const x of [-0.36, 0.36]) for (const z of [-0.24, 0.24]) k.cyl(0.045, 0.03, M.rubber, x, 0.015, z, 18);
      for (let i = 0; i < 6; i++) for (const z of [-0.32, 0.32]) k.cyl(0.01, 0.004, M.steel, -0.45 + i * 0.18, 0.842, z, 12); // threaded inserts
      for (const s of [-1, 1]) { k.box(0.13, 0.03, 0.18, M.dark, s * 0.44, 0.835, -0.12, 0.02); k.box(0.012, 0.5, 0.03, M.steel, s * 0.402, 0.9, -0.07, 0.004); }
      k.box(0.8, 0.016, 0.012, M.steel, 0, 1.47, -0.054, 0.004); k.box(0.42, 0.4, 0.014, M.body, 0, 0.2, 0.316, 0.006); k.cyl(0.0075, 0.2, M.steel, 0, 0.53, 0.345, 10, 0, 0, Math.PI / 2); vents(k, 5, 0.3, 0, 0.24, 0.326);
      k.cable([[0.1, 1.53, -0.14], [0.26, 1.64, -0.2], [0.44, 1.52, -0.24], [0.48, 1.1, -0.24], [0.46, 0.86, -0.24]], 0.014, M.rubber); k.done(); }
    const br = turbineish(M.steel); br.position.y = 0.012; tt.add(br);
    for (const s of [-1, 1]) mesh(rbox(0.07, 0.62, 0.1, 0.02), M.shell, g, s * 0.44, h, -0.12);
    mesh(rbox(0.96, 0.08, 0.12, 0.03), M.shell, g, 0, h + 0.6, -0.12); const headS = mesh(rbox(0.16, 0.12, 0.14, 0.03), M.dark, g, 0, h + 0.5, -0.08);
    const fan = mesh(new THREE.ConeGeometry(0.2, 0.46, 24, 1, true), new THREE.MeshBasicMaterial({ color: CRYO, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), g, 0, h + 0.27, 0);
    const line = mesh(new THREE.PlaneGeometry(0.4, 0.01).rotateX(-Math.PI / 2), lamp(CRYO, 1.3), g, 0, h + 0.058, 0);
    anim.inspect = (t, k) => { tt.rotation.y = t * 0.6; headS.position.x = fan.position.x = Math.sin(t * 0.8) * 0.12; line.position.z = 0.02 + Math.sin(t * 1.7) * 0.16; fan.material.opacity = 0.07 + 0.1 * k; };
  }
  { // add-ons stand outside the lit outline until they are chosen
    const g = station('ct', 1.15, 1.25); mesh(rbox(1.15, 1.62, 1.2, 0.08, 0.02), M.body, g); mesh(rbox(0.72, 0.78, 0.04, 0.05), M.dark, g, 0, 0.62, 0.6);
    mesh(new THREE.PlaneGeometry(0.42, 0.42), lamp(CRYO, 0.16), g, 0, 1.08, 0.645); const slice = []; for (let i = 0; i < 7; i++) { const q = mesh(new THREE.RingGeometry(0.05 + 0.02 * Math.sin(i), 0.13, 28), new THREE.MeshBasicMaterial({ color: CRYO, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), g, 0, 1.08, 0.65 + i * 0.004); slice.push(q); }
    { const k = details(g);
      k.box(1.06, 0.1, 1.1, M.black, 0, -0.002, 0); k.box(0.8, 0.86, 0.02, M.body, 0, 0.58, 0.6, 0.008); for (const y of [0.76, 1.3]) k.cyl(0.02, 0.12, M.steel, -0.385, y, 0.63, 14);
      k.cyl(0.014, 0.34, M.steel, 0.32, 1.02, 0.68, 14); for (const y of [0.88, 1.16]) k.cyl(0.01, 0.05, M.steel, 0.32, y, 0.655, 10, Math.PI / 2); k.put(new THREE.TorusGeometry(0.225, 0.022, 10, 48), M.steel, 0, 1.08, 0.645);
      vents(k, 10, 0.6, 0.578, 0.24, 0, Math.PI / 2); vents(k, 10, 0.6, -0.578, 0.24, 0, Math.PI / 2); vents(k, 6, 0.6, 0, 0.22, 0.606); estop(k, 0.48, 1.42, 0.604); k.box(0.1, 0.09, 0.006, M.yellow, -0.47, 1.36, 0.602, 0.003);
      k.box(0.5, 0.1, 0.5, M.dark, -0.2, 1.62, -0.25, 0.03); k.cable([[-0.2, 1.7, -0.45], [-0.2, 1.8, -0.55], [-0.2, 1.6, -0.66], [-0.2, 0.6, -0.64]], 0.03, M.rubber); k.done(); }
    beacon(g, 0.42, 1.62, 0.3, 0xffc24a);
    anim.ct = (t, k) => slice.forEach((q, i) => { const s = 0.7 + 0.45 * Math.abs(Math.sin(t * 0.9 + i * 0.45)); q.scale.set(s, s * (0.8 + 0.2 * Math.sin(i)), 1); q.material.opacity = (0.12 + 0.2 * k) * (1 - i * 0.08); });
  }
  {
    const g = station('powder', 1.05, 0.8), h = bench(g, 1.05, 0.8);
    mesh(rbox(0.4, 0.34, 0.34, 0.04), M.shell, g, 0.26, h, -0.08); mesh(new THREE.PlaneGeometry(0.2, 0.12), lamp(CRYO, 0.5), g, 0.26, h + 0.22, 0.092);
    cyl(0.03, 0.62, M.steel, g, -0.38, h, -0.1); const fun = cyl(0.03, 0.18, M.steel, g, -0.2, h + 0.42, 0, 0.13); fun.material = M.steel; cyl(0.06, 0.12, M.glass, g, -0.2, h, 0); const pile = cyl(0.05, 0.08, M.top, g, -0.2, h, 0, 0.012);
    { const k = details(g);
      k.cyl(0.075, 0.025, M.dark, -0.38, h + 0.012, -0.1, 24); k.cyl(0.011, 0.2, M.steel, -0.29, h + 0.5, -0.06, 12, 0, 0.4, Math.PI / 2); k.cyl(0.03, 0.03, M.dark, -0.38, h + 0.5, -0.1, 16); k.cyl(0.1, 0.012, M.alu, -0.2, h + 0.004, 0, 30);
      for (let i = 0; i < 3; i++) { k.cyl(0.035, 0.1, M.alu, 0.0 + i * 0.09, h + 0.05, 0.24, 22); k.cyl(0.037, 0.022, M.orange, 0.0 + i * 0.09, h + 0.11, 0.24, 22); } vents(k, 5, 0.2, 0.462, h + 0.06, -0.08, Math.PI / 2); k.box(0.2, 0.03, 0.01, M.black, 0.26, h + 0.06, 0.093, 0.004); k.done(); }
    const n = 40, pp = new Float32Array(n * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); const pts = add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xd7dee6, size: 0.014, transparent: true, opacity: 0.9 })), g); pts.frustumCulled = false;
    anim.powder = (t) => { for (let i = 0; i < n; i++) { const f = (t * 1.6 + i / n) % 1; pp[i * 3] = -0.2 + Math.sin(i * 7.1) * 0.012; pp[i * 3 + 1] = h + 0.42 - f * 0.36; pp[i * 3 + 2] = Math.cos(i * 5.3) * 0.012; } pg.attributes.position.needsUpdate = true; pile.scale.y = 0.6 + 0.4 * ((t * 0.12) % 1); };
  }
  for (const s of STATIONS) { const g = groups[s.id], a = s.a * Math.PI / 180; g.position.set(Math.sin(a) * s.r, 0, Math.cos(a) * s.r); g.rotation.y = s.ry ?? a + Math.PI; }
  for (const s of ADDONS) { groups[s.id].position.set(s.x, 0, s.z); groups[s.id].rotation.y = s.x > 0 ? -0.55 : 0.55; }

  // ---- cobot
  const bot = add(new THREE.Group());
  bot.add(contactShadow(0.8, 0.8, 0.8)); cyl(0.36, 0.05, M.dark, bot); cyl(0.2, 0.62, M.body, bot, 0, 0.05, 0, 0.17, 40); cyl(0.22, 0.05, M.orange, bot, 0, 0.62, 0, 0.22, 40);
  const yaw = add(new THREE.Group(), bot);
  const tube = (r, len, p, x) => { const c = mesh(new THREE.CapsuleGeometry(r, len, 8, 24), M.shell, p, x, len / 2, 0); return c; };
  const joint = (p, x, y, r, w) => { const c = mesh(new THREE.CylinderGeometry(r, r, w, 32).rotateZ(Math.PI / 2), M.shell, p, x, y, 0); for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.016, 32).rotateZ(Math.PI / 2), M.dark, p, x + s * (w / 2 + 0.006), y, 0); mesh(new THREE.TorusGeometry(r * 0.88, 0.007, 8, 36).rotateY(Math.PI / 2), M.orange, p, x + s * (w / 2 + 0.004), y, 0); } return c; };
  cyl(0.135, 0.36, M.shell, yaw, 0, 0.67, 0, 0.125, 36); joint(yaw, 0, SHY, 0.145, 0.32);
  const j1 = add(new THREE.Group(), yaw); j1.position.y = SHY;
  tube(0.092, L1, j1, 0.2); mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.2, 28).rotateZ(Math.PI / 2), M.shell, j1, 0.2, 0, 0);
  const j2 = add(new THREE.Group(), j1); j2.position.y = L1; joint(j2, 0.12, 0, 0.112, 0.34);
  tube(0.074, L2, j2, 0.02);
  const j3 = add(new THREE.Group(), j2); j3.position.y = L2; joint(j3, 0.02, 0, 0.082, 0.24);
  mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.13, 28), M.shell, j3, 0, -0.1, 0); mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 28), M.dark, j3, 0, -0.185, 0);
  const statusRing = mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 32).rotateX(Math.PI / 2), lamp(CRYO, 1.4), j3, 0, -0.165, 0);
  const fing = [-1, 1].map((s) => { const f = add(new THREE.Group(), j3); mesh(new THREE.BoxGeometry(0.022, 0.12, 0.04), M.steel, f, 0, -0.27, 0); f.userData.s = s; return f; });
  // carried specimen (in the gripper)
  const held = add(new THREE.Group(), j3); held.position.y = -WR;
  for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 20), M.steel, held, 0, s * 0.14, 0); mesh(new THREE.CylinderGeometry(s > 0 ? 0.03 : 0.017, s > 0 ? 0.017 : 0.03, 0.05, 20), M.steel, held, 0, s * 0.055, 0); }
  held.rotation.z = Math.PI / 2;

  { const k = details(bot); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.cyl(0.016, 0.02, M.steel, Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3, 6); } k.cable([[0.16, 0.3, -0.1], [0.34, 0.2, -0.24], [0.42, 0.03, -0.44], [0.6, 0.02, -0.7]], 0.022, M.rubber); k.box(0.14, 0.1, 0.02, M.black, 0, 0.3, 0.178, 0.006); k.done();
    const kj = details(j1); kj.put(new THREE.TorusGeometry(0.095, 0.006, 8, 36), M.dark, 0.2, 0.2, 0, Math.PI / 2); kj.put(new THREE.TorusGeometry(0.095, 0.006, 8, 36), M.dark, 0.2, L1 - 0.18, 0, Math.PI / 2); kj.cable([[0.2, 0.16, -0.1], [0.2, 0.4, -0.115], [0.2, 0.7, -0.115], [0.14, L1 - 0.04, -0.125]], 0.013, M.rubber); kj.done();
    const k2 = details(j2); k2.put(new THREE.TorusGeometry(0.076, 0.005, 8, 32), M.dark, 0.02, 0.18, 0, Math.PI / 2); k2.put(new THREE.TorusGeometry(0.076, 0.005, 8, 32), M.dark, 0.02, L2 - 0.14, 0, Math.PI / 2); k2.cable([[0.12, 0.06, -0.11], [0.02, 0.25, -0.092], [0.02, 0.6, -0.092], [0.02, L2, -0.1]], 0.011, M.rubber); k2.done();
    const k3 = details(j3); k3.box(0.1, 0.05, 0.075, M.dark, 0, -0.245, 0, 0.012); k3.done(); }
  solidShadows(scene);

  function pose(a, r, h, grip) {
    // two-link inverse kinematics in the arm plane; the tool always points down
    yaw.rotation.y = a;
    const y = h + WR - SHY, d = clamp(Math.hypot(r, y), 0.3, L1 + L2 - 0.01), base = Math.atan2(r, y);
    const A = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), B = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    j1.rotation.x = base - A; j2.rotation.x = Math.PI - B; j3.rotation.x = -(j1.rotation.x + j2.rotation.x);
    fing.forEach((f) => (f.position.x = f.userData.s * lerp(0.034, 0.06, grip)));
  }
  const byId = Object.fromEntries(STATIONS.map((s) => [s.id, { ang: s.a * Math.PI / 180, r: s.pr, h: s.ph }]));
  const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

  // ---- state
  const st = { from: byId.build, to: byId.prep, i: 0, k: 1, dwell: 0, target: null, sel: host.dataset.selected || '', hov: '', load: 0, hi: {}, yaw: 0, yawT: 0, vel: 0, drag: null, px: 0, py: 0, pxT: 0, pyT: 0, intro: reduced ? 1 : 0, cam: 0 };
  Object.keys(groups).forEach((id) => (st.hi[id] = 0));
  let cur = { ang: byId.build.ang, r: 1.2, h: 1.5 };
  const MOVE = 1.9, DWELL = 1.35;
  function next(id) {
    st.from = { ...cur }; st.to = byId[id]; st.cid = id; st.k = 0; st.dwell = 0;
  }
  next('build');

  // ---- labels (explore mode)
  const labels = {};
  if (explore) for (const id of Object.keys(groups)) {
    const t = document.querySelector(`[data-lab-pick="${id}"]`)?.dataset.short || id;
    const el = document.createElement('div'); el.className = 'scene-label lab-label'; el.setAttribute('aria-hidden', 'true'); el.textContent = t; host.append(el); labels[id] = el;
  }
  let W = 1, H = 1;
  const v = new THREE.Vector3(), tgt = new THREE.Vector3();
  function placeCamera() {
    const wide = camera.aspect, e = easeOut(st.intro);
    let dist, el, look;
    if (explore) { dist = clamp(11.9 * Math.pow(1.7 / Math.min(wide, 1.9), 0.95), 10.6, 25); el = 0.46; look = [0, 0.95, 0.1]; }
    else { dist = clamp(15.4 * Math.pow(1.0 / Math.min(wide, 1.25), 0.8), 13.6, 24); el = 0.42; look = [0, wide < 1.4 ? 2.75 : 1.3, 0]; }
    const a = (explore ? 0.0 : 0.16) + st.yaw + st.px * 0.09 + (1 - e) * 0.5;
    const sel = explore && st.sel && groups[st.sel] ? groups[st.sel].position : null;
    st.focus = st.focus || new THREE.Vector3(); st.focus.lerp(sel ? v.copy(sel).multiplyScalar(0.28).setY(0) : v.set(0, 0, 0), reduced ? 1 : 0.07);
    tgt.set(look[0], look[1], look[2]).add(st.focus);
    const d = dist * (1 + (1 - e) * 0.18) * (sel ? 0.9 : 1); scene.fog.near = d + 1.5; scene.fog.far = d + 11;
    const ee = el - st.py * 0.05;
    camera.position.set(tgt.x + Math.sin(a) * Math.cos(ee) * d, tgt.y + Math.sin(ee) * d, tgt.z + Math.cos(a) * Math.cos(ee) * d);
    camera.lookAt(tgt);
  }

  function frame(dt, t, now, still) {
    const k = still ? 1 : 1 - Math.exp(-dt * 6);
    st.intro = still ? 1 : Math.min(1, st.intro + dt / 1.6);
    st.px += (st.pxT - st.px) * k; st.py += (st.pyT - st.py) * k;
    if (!st.drag) { st.yaw += st.vel * dt; st.vel *= Math.exp(-dt * 3.5); if (explore && !still) st.yaw += (clamp(st.yaw, -0.95, 0.95) - st.yaw) * k; }
    // cobot programme
    if (still) { const id = st.sel && byId[st.sel] ? st.sel : 'mech'; cur = { ...byId[id], h: byId[id].h + 0.1 }; st.cid = id; st.k = 1; st.load = id === 'mech' ? 0.6 : 0; } else {
      if (st.k < 1) { st.k = Math.min(1, st.k + dt / MOVE); }
      else { st.dwell += dt; if (st.dwell > DWELL) { if (st.sel && byId[st.sel]) { st.dwell = 0.2; } else { st.i = (st.i + 1) % ORDER.length; next(ORDER[st.i]); } } }
      const e = easeInOut(st.k), da = wrap(st.to.ang - st.from.ang), lift = Math.sin(Math.PI * e);
      cur.ang = st.from.ang + da * e; cur.r = lerp(st.from.r, st.to.r, e) - 0.38 * lift; cur.h = lerp(st.from.h, st.to.h, smooth(0.35, 1, st.k)) + 0.42 * lift;
      const pullT = st.cid === 'mech' && st.k >= 1 ? smooth(0.1, 1.15, st.dwell) : 0; st.load += (pullT - st.load) * (1 - Math.exp(-dt * 9));
    }
    pose(cur.ang, cur.r, cur.h, 0);
    statusRing.material.color.set(st.k < 1 ? CRYO : IGNITE).multiplyScalar(1.4);
    // stations
    for (const id in groups) {
      const on = id === st.sel || id === st.hov ? 1 : !st.sel && id === st.cid && st.k > 0.92 ? 0.75 : 0;
      st.hi[id] += (on - st.hi[id]) * k; groups[id].userData.ring.material.opacity = st.hi[id];
      anim[id]?.(t, st.hi[id], st.load);
      if (labels[id]) {
        v.copy(groups[id].position).setY(id === 'mech' ? 2.72 : id === 'build' ? 2.12 : id === 'ct' ? 1.95 : id === 'met' ? 0.12 : 1.72); if (id === 'met') v.z += 0.62; v.project(camera);
        labels[id].style.left = ((v.x + 1) / 2 * W).toFixed(1) + 'px'; labels[id].style.top = ((1 - v.y) / 2 * H).toFixed(1) + 'px'; labels[id].classList.toggle('is-on', on > 0.5);
      }
    }
    placeCamera();
    return !still || Math.abs(st.vel) > 0.01 || !!st.drag;
  }

  const loop = runLoop({ canvas, host, renderer, scene, camera, reduced, frame, onResize(w, h) { W = w; H = h; camera.fov = 28; placeCamera(); } });

  // ---- interaction
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(), off = [];
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); off.push(() => el.removeEventListener(ev, fn, o)); };
  const hitAt = (e) => { const r = canvas.getBoundingClientRect(); m2.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)); ray.setFromCamera(m2, camera); return ray.intersectObjects(pick, false)[0]?.object.userData.id || ''; };
  const select = (id, quiet) => { st.sel = id; if (id && byId[id] && st.cid !== id) next(id); if (!quiet) host.dispatchEvent(new CustomEvent('lab:pick', { detail: id })); loop.kick(); };
  if (explore) {
    on(canvas, 'pointerdown', (e) => { st.drag = { x: e.clientX, y: e.clientY, x0: e.clientX, t: performance.now(), moved: false }; st.vel = 0; });
    on(window, 'pointermove', (e) => {
      if (st.drag) { const dx = e.clientX - st.drag.x; if (Math.abs(e.clientX - st.drag.x0) > 5) st.drag.moved = true; const n = performance.now(); st.yaw = clamp(st.yaw - dx * 0.0055, -1.25, 1.25); st.vel = -dx * 0.0055 / Math.max(0.008, (n - st.drag.t) / 1000) * 0.35; st.drag.x = e.clientX; st.drag.t = n; loop.kick(); return; }
      if (e.target !== canvas) { if (st.hov) { st.hov = ''; loop.kick(); } return; }
      const id = hitAt(e); if (id !== st.hov) { st.hov = id; canvas.style.cursor = id ? 'pointer' : ''; loop.kick(); }
    }, { passive: true });
    on(window, 'pointerup', (e) => { if (!st.drag) return; const d = st.drag; st.drag = null; if (!d.moved && e.target === canvas) { const id = hitAt(e); if (id) select(id); } loop.kick(); });
    on(window, 'pointercancel', () => { st.drag = null; });
    on(host, 'lab:select', (e) => select(e.detail, true)); on(host, 'lab:hover', (e) => { st.hov = e.detail || ''; loop.kick(); });
  } else if (!reduced && matchMedia('(pointer: fine)').matches) {
    on(window, 'pointermove', (e) => { st.pxT = (e.clientX / innerWidth - 0.5) * 2; st.pyT = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  }
  return { destroy() { off.forEach((f) => f()); Object.values(labels).forEach((l) => l.remove()); loop.destroy(); } };
}

// Live load curve on the frame's monitor (no numbers: illustrative).
function curveScreen() {
  const c = document.createElement('canvas'); c.width = 192; c.height = 120; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; let last = -1;
  const f = (x) => (x < 0.18 ? x / 0.18 * 0.62 : x < 0.8 ? 0.62 + 0.3 * Math.sin((x - 0.18) / 0.62 * Math.PI / 2) : 0.92 - (x - 0.8) * 0.9);
  return { tex, draw(load) {
    const q = Math.round(load * 40); if (q === last) return; last = q;
    g.fillStyle = '#081018'; g.fillRect(0, 0, 192, 120); g.strokeStyle = 'rgba(143,211,255,.18)'; g.lineWidth = 1; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(14, i * 24); g.lineTo(184, i * 24); g.stroke(); }
    g.strokeStyle = '#ff6a14'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 40; i++) { const x = i / 40 * load; const X = 14 + x * 168, Y = 108 - f(x) * 96; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); tex.needsUpdate = true;
  } };
}
// The machine's touch screen: a plain layer view, no readable claims.
function uiTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 172; const g = c.getContext('2d');
  g.fillStyle = '#0b141d'; g.fillRect(0, 0, 256, 172); g.fillStyle = '#13222f'; g.fillRect(0, 0, 256, 24); g.fillStyle = '#ff6a14'; g.fillRect(10, 8, 34, 8); g.fillStyle = '#5bd6a0'; g.beginPath(); g.arc(240, 12, 5, 0, 7); g.fill();
  g.strokeStyle = 'rgba(143,211,255,.55)'; g.lineWidth = 2; g.strokeRect(12, 36, 116, 116); for (let i = 0; i < 9; i++) { g.fillStyle = i === 4 ? '#ff8a3c' : 'rgba(143,211,255,.75)'; g.beginPath(); g.arc(36 + (i % 3) * 34, 60 + Math.floor(i / 3) * 34, 9, 0, 7); g.fill(); }
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(200,220,235,.22)'; g.fillRect(144, 40 + i * 23, 98, 7); g.fillStyle = 'rgba(143,211,255,.8)'; g.fillRect(144, 40 + i * 23, 30 + (i * 37) % 62, 7); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Etched-metal grains: a small Voronoi drawing.
function grainTexture() {
  const w = 230, h = 140, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), P = Array.from({ length: 64 }, () => [rnd() * w, rnd() * h, 60 + rnd() * 110]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 1e9, b = 1e9, v = 0; for (const p of P) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < a) { b = a; a = d; v = p[2]; } else if (d < b) b = d; } const e = Math.sqrt(b) - Math.sqrt(a) < 1.6 ? 18 : v; const o = (y * w + x) * 4; im.data[o] = e * 0.86; im.data[o + 1] = e * 0.96; im.data[o + 2] = e * 1.1; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// A small bladed part for the inspection table.
function turbineish(mat) {
  const g = new THREE.Group(), hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.1, 28), mat); hub.position.y = 0.05; g.add(hub);
  const blade = new THREE.BoxGeometry(0.09, 0.075, 0.006); for (let i = 0; i < 11; i++) { const b = new THREE.Mesh(blade, mat), a = i / 11 * TAU; b.position.set(Math.cos(a) * 0.1, 0.05, Math.sin(a) * 0.1); b.rotation.set(0.6, -a, 0, 'YXZ'); g.add(b); }
  return g;
}
