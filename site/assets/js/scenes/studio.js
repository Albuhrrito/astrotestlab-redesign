// Shared toolkit for the 3D scenes: studio reflections, soft shadows, rounded parts and one render loop
// that stops when the scene is off screen, the tab is hidden, or the visitor has paused motion.
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x || 0));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2; };
export const motionOff = () => document.documentElement.classList.contains('motion-off');
export const IGNITE = 0xff5c00, CRYO = 0x8fd3ff;

export function makeRenderer(canvas, exposure = 1.05) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default' });
  r.setClearColor(0x000000, 0);
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = exposure;
  r.debug.checkShaderErrors = false;
  return r;
}

// Procedural photo-studio environment: a dark room with soft boxes, so metal has something to reflect.
export function studioEnv(renderer, { warm = 1, cool = 1 } = {}) {
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 vP;void main(){float h=normalize(vP).y;gl_FragColor=vec4(mix(vec3(.014,.017,.022),vec3(.15,.17,.2),smoothstep(-.3,.9,h)),1.);}' })));
  const panel = (w, h, c, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  panel(12, 5, [4, 4, 4.2], 5, 11, 6); panel(3, 16, [0.7 * cool, 1.5 * cool, 2.6 * cool], -12, 2, -3);
  panel(18, 1.2, [2, 2, 2.1], 0, 3, -12); panel(4, 3, [1.8 * warm, 0.6 * warm, 0.1], 11, -2, -2); panel(8, 3, [1.3, 1.3, 1.4], -4, 6, 10);
  for (let i = -2; i <= 2; i++) panel(0.7, 9, [5, 5, 5.3], i * 3.2, 13, -1); // ceiling strips
  const rt = pm.fromScene(es, 0.03);
  es.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  pm.dispose();
  return rt.texture;
}

export function glowTexture(stops = [[0, 1], [0.22, 0.5], [1, 0]]) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [k, a] of stops) gr.addColorStop(k, `rgba(255,255,255,${a})`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Soft contact shadow: a blurred rounded rectangle laid on the floor.
let shadowTex = null;
export function contactShadow(w, d, opacity = 0.6) {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.filter = 'blur(12px)'; g.fillStyle = '#000'; g.fillRect(28, 28, 72, 72);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.75, d * 1.75).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  m.position.y = 0.004; m.renderOrder = 1;
  return m;
}

// Box with rounded vertical edges and a fine bevel, centred on x/z and sitting on y = 0.
export function rbox(w, h, d, r = 0.04, bevel = 0.012) {
  r = Math.min(r, w / 2 - 0.001, d / 2 - 0.001); bevel = Math.min(bevel, h / 3, r * 0.9);
  const x = w / 2 - bevel, y = d / 2 - bevel, q = Math.max(0.001, r - bevel), s = new THREE.Shape();
  s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.absarc(x - q, -y + q, q, -Math.PI / 2, 0); s.lineTo(x, y - q); s.absarc(x - q, y - q, q, 0, Math.PI / 2);
  s.lineTo(-x + q, y); s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI); s.lineTo(-x, -y + q); s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0);
  return g;
}

// Real shadows from one light. Small screens get a smaller map.
export function shadows(renderer, light, { half = 5, target = [0, 0, 0], far = 24, size = 2048, radius = 5 } = {}) {
  const small = innerWidth < 700;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  light.castShadow = true; light.shadow.mapSize.setScalar(small ? 1024 : size); light.shadow.radius = radius;
  Object.assign(light.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.5, far });
  light.shadow.bias = -0.0004; light.shadow.normalBias = 0.02;
  light.target.position.set(...target); light.parent?.add(light.target);
}
// Every solid part casts and receives; glass, glows and overlays do neither.
export function solidShadows(root) {
  root.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial && !(o.material.transparent && o.material.opacity < 0.6 && !o.material.userData.solid)) { o.castShadow = !o.userData.noCast; o.receiveShadow = true; } });
}

// Procedural surface finish, so parts read as painted, brushed or cast metal instead of plain plastic.
// kind: 'paint' (fine texture, smudges), 'brushed' (long scratches along x), 'turned' (rings around y), 'rough' (blasted or cast)
export function finish(mat, kind, { scale = 1, bump = 1, dirt = 0.5 } = {}) {
  const K = { paint: 0, brushed: 1, turned: 2, rough: 3 }[kind], base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    base?.call(mat, s, r);
    s.vertexShader = 'varying vec3 vFP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP=position;');
    s.fragmentShader = `varying vec3 vFP;
float fh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float fn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fSmudge,fFine;
void finishInit(){vec3 p=vFP*${(scale).toFixed(2)};fSmudge=fn(p*3.1+4.)*.6+fn(p*9.3)*.4;
${['float q=fn(p*95.);vec3 w=p*95.;', 'vec3 w=vec3(p.x*5.,p.y*240.,p.z*240.);float q=fn(w);', 'vec3 w=vec3(length(p.xz)*8.,p.y*260.,1.);float q=fn(w);', 'vec3 w=p*60.;float q=fn(w)*.6+fn(w*2.3)*.4;'][K]}
float fw=max(length(fwidth(w)),1e-4);fFine=(q-.5)*(1.-smoothstep(.45,1.6,fw));}
` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\nfinishInit();diffuseColor.rgb*=1.-${(0.16 * dirt).toFixed(3)}*smoothstep(.35,.8,fSmudge)+${[0.05, 0.16, 0.12, 0.22][K]}*fFine;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(fSmudge-.45)*${[0.22, 0.2, 0.16, 0.2][K]}+fFine*${[0.1, 0.28, 0.2, 0.2][K]},.05,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);float hx=dFdx(fFine),hy=dFdy(fFine);vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float dt=dot(dpx,r1);
vec3 gr=sign(dt)*(hx*r1+hy*r2);normal=normalize(abs(dt)*normal-gr*${(bump * [0.0016, 0.0011, 0.001, 0.004][K] / scale).toFixed(6)});}`);
  };
  mat.customProgramCacheKey = () => `f${K}|${scale}|${bump}|${dirt}|${base ? base.toString().length : 0}`;
  return mat;
}

// Collects small static details and joins them by material, so hundreds of parts cost a few draw calls.
export function details(parent) {
  const by = new Map(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const put = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const f = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    if (!by.has(m)) by.set(m, []); by.get(m).push(f); g.dispose();
  };
  return {
    put,
    box: (w, h, d, m, x, y, z, r = 0.01, ...rot) => put(rbox(w, h, d, r, Math.min(0.006, h / 4, w / 4, d / 4)), m, x, y, z, ...rot),
    cyl: (r, h, m, x, y, z, seg = 20, ...rot) => put(new THREE.CylinderGeometry(r, r, h, seg), m, x, y, z, ...rot),
    cable: (pts, r, m) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 28, r, 8), m),
    done() {
      for (const [m, list] of by) {
        const g = new THREE.BufferGeometry();
        for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
          const out = new Float32Array(list.reduce((a, l) => a + l.attributes.position.count * n, 0)); let o = 0;
          for (const l of list) { if (l.attributes[k]) out.set(l.attributes[k].array, o); o += l.attributes.position.count * n; }
          g.setAttribute(k, new THREE.BufferAttribute(out, n));
        }
        list.forEach((l) => l.dispose()); parent.add(new THREE.Mesh(g, m));
      }
      by.clear();
    },
  };
}

// One loop per scene. `frame(dt, t, now)` returns true while something is still moving.
export function runLoop({ canvas, host, renderer, scene, camera, reduced, onResize, frame, maxDpr = 1.5 }) {
  let raf = 0, visible = false, alive = true, ready = false, last = 0, t = 0;
  const still = () => reduced || motionOff();
  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!still()) t += dt;
    const busy = frame(dt, t, now, still());
    renderer.render(scene, camera);
    if (busy && visible && alive && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (ready && !raf && visible && alive) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const ro = new ResizeObserver(() => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.25 : maxDpr));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; onResize?.(w, h); camera.updateProjectionMatrix();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    kick();
  });
  ro.observe(canvas);
  const io = new IntersectionObserver((en) => { visible = en[en.length - 1].isIntersecting; kick(); });
  io.observe(host);
  addEventListener('astro:motion', kick); document.addEventListener('visibilitychange', kick);
  (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).catch(() => {}).then(() => { ready = true; kick(); });
  return {
    kick,
    destroy() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      removeEventListener('astro:motion', kick); document.removeEventListener('visibilitychange', kick);
      const seen = new Set();
      scene.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
        for (const m of [].concat(o.material || [])) if (m && !seen.has(m)) { seen.add(m); m.dispose(); }
      });
      renderer.dispose();
    },
  };
}
