// The 3D view at the top. ASTRO: each ring is a page and each light is a page view.
// CHILL: a cooled rack where each tray is a day and the length of its light is that day's visitors.
import * as THREE from '../vendor/three-r187.min.js';
import { longDay, plural } from './model.js';
import { el, still, tip } from './charts.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, rnd = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

function room(renderer, dark) {
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ color: dark ? 0x0a0e14 : 0xb8c8d0, side: THREE.BackSide })));
  const p = (w, h, c, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c * 1.05), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  p(10, 5, 5, 6, 11, 6); p(3, 14, 3, -12, 3, 2); p(3, 14, 2.4, 12, 2, 5); p(16, 2, 2, 0, 5, -12);
  const t = pm.fromScene(s, 0.03).texture; pm.dispose(); return t;
}

/* ---------- ASTRO: pages in orbit ---------- */
function orbits() {
  const root = new THREE.Group(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100), tilt = new THREE.Group(), time = { value: 0 }, pick = { value: -1 }, day = { value: 0 };
  scene.add(root); root.add(tilt); tilt.rotation.x = 0.42;
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1.05, 96, 64), new THREE.ShaderMaterial({ uniforms: { t: time, day },
    vertexShader: 'varying vec3 n,p,o;void main(){n=normalize(normalMatrix*normal);o=position;vec4 m=modelViewMatrix*vec4(position,1.);p=m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform float t,day;varying vec3 n,p,o;
      float h(vec3 q){q=fract(q*.3183+vec3(.1,.2,.3));q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}
      float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec3 N=normalize(n),V=normalize(-p),L=normalize(vec3(-.75,.55,.35));vec3 q=o*2.2;q.y*=2.4;q.x+=t*.02;
        float c=ns(q)*.55+ns(q*2.3)*.3+ns(q*5.1)*.15,l=dot(N,L),d=smoothstep(-.15,.9,l);
        vec3 col=mix(mix(vec3(.012,.022,.04),vec3(.10,.17,.25),day),mix(vec3(.05,.13,.24),vec3(.32,.5,.66),smoothstep(.42,.75,c)),d);
        float f=pow(1.-clamp(dot(N,V),0.,1.),3.2);col+=vec3(.35,.68,1.)*f*smoothstep(-.5,.6,l)*1.1;col+=vec3(1.,.36,0.)*f*smoothstep(.1,.95,-l)*.55;
        gl_FragColor=vec4(col,1.);}` }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.2, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);p=m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying vec3 n,p;void main(){vec3 N=-normalize(n);float f=pow(clamp(dot(N,normalize(-p))*1.6,0.,1.),3.);float l=smoothstep(-.4,.9,dot(-N,normalize(vec3(-.75,.55,.35))));gl_FragColor=vec4(vec3(.3,.62,1.)*f*(.12+l*.6),1.);}' }));
  root.add(planet, halo);
  const sp = new Float32Array(1500); for (let i = 0; i < 500; i++) { const a = rnd(i) * 6.283, y = rnd(i + 900) * 2 - 1, r = Math.sqrt(1 - y * y); sp.set([Math.cos(a) * r * 30, y * 30, Math.sin(a) * r * 30], i * 3); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0x9fb6cc, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.5 })); scene.add(stars);
  const paint = (o) => { if (o.isPoints) o.material.blending = day.value ? THREE.NormalBlending : THREE.AdditiveBlending; else o.material.color.set(day.value ? 0x4b6780 : 0x8fb4d6); };
  let live = [], rings = [], per = 1;
  return {
    scene, cam, yaw: 0.35, spin: 0,
    mode(m) { day.value = m === 'light' ? 1 : 0; halo.visible = stars.visible = !day.value; live.forEach(paint); },
    set(vm, labels) {
      for (const o of live) { tilt.remove(o); o.geometry.dispose(); o.material.dispose(); } live = [];
      const top = vm.pages.slice(0, 6), views = top.reduce((t, p) => t + p.views, 0); per = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 5000].find((k) => views / k <= 220) || 10000;
      labels.replaceChildren(); rings = top.map((p, i) => { const r = 1.62 + i * 0.44, s = el('span', { html: 1 }, p.name, el('b', {}, p.views.toLocaleString('en-US'))); labels.append(s); return { ...p, r, el: s, at: i }; });
      const pos = [], ring = [], a = [], tr = [], T = 16;
      rings.forEach((g, i) => { const n = Math.ceil(g.views / per); for (let k = 0; k < n; k++) { const a0 = (k + rnd(k + i * 77) * 0.7) / n * 6.283; for (let q = 0; q < T; q++) { pos.push(0, 0, 0); ring.push(i); a.push(g.r + (rnd(k * 3 + i) - 0.5) * 0.07, a0, 0.34 / Math.pow(g.r, 1.5)); tr.push(q / T); } } });
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('a', new THREE.Float32BufferAttribute(a, 3)); G.setAttribute('ring', new THREE.Float32BufferAttribute(ring, 1)); G.setAttribute('tr', new THREE.Float32BufferAttribute(tr, 1));
      const big = pos.length / 3 / T < 40 ? 1.5 : 1, pts = new THREE.Points(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, pick, day, s: { value: 105 * big * Math.min(2, devicePixelRatio) } },
        vertexShader: `attribute vec3 a;attribute float ring,tr;uniform float t,pick,s;varying float f;varying float on;void main(){float g=a.y-t*a.z+tr*.16;vec4 m=modelViewMatrix*vec4(cos(g)*a.x,0.,sin(g)*a.x,1.);f=tr;on=pick<0.||abs(pick-ring)<.5?1.:.12;gl_Position=projectionMatrix*m;gl_PointSize=s*(1.-tr*.72)/-m.z*(tr>0.?.62:1.);}`,
        fragmentShader: 'uniform float day;varying float f,on;void main(){float d=length(gl_PointCoord-.5)*2.,g=smoothstep(1.,0.,d);if(day>.5){gl_FragColor=vec4(.84,.29,0.,(f>0.?g*(1.-f)*.3:smoothstep(.62,.46,d))*on);return;}vec3 c=mix(vec3(1.,.36,0.),vec3(1.,.93,.84),f>0.?0.:smoothstep(.55,.0,d));gl_FragColor=vec4(c*(f>0.?g*(1.-f)*.32:g*1.5)*on,1.);}' }));
      pts.frustumCulled = false; tilt.add(pts); live.push(pts);
      rings.forEach((g, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(g.r - 0.008, g.r + 0.008, 200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fb4d6, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })); m.userData.i = i; tilt.add(m); live.push(m); }); live.forEach(paint);
      return per === 1 ? 'Each ring is a page. Each light is one page view.' : `Each ring is a page. Each light is about ${per.toLocaleString('en-US')} page views.`;
    },
    frame(dt, W, H) {
      time.value += dt; const wide = clamp(W / H / 1.3, 0.5, 1.12); cam.position.set(0, 1.1, 12.1 / wide); cam.lookAt(0, -0.12, 0); root.rotation.y = this.yaw;
      for (const m of live) if (m.userData.i != null) m.material.opacity = pick.value === m.userData.i ? 1 : 0.45;
      const v = new THREE.Vector3(), used = [];
      for (const g of rings) { // labels sit on the near side of their ring, clear of each other
        const a = Math.PI / 2 + this.yaw + (g.at % 2 ? 0.95 : -0.95) * (1 - g.at * 0.07); v.set(Math.cos(a) * g.r, 0, Math.sin(a) * g.r); tilt.localToWorld(v); v.project(cam);
        const w = g.el.offsetWidth, x = clamp((v.x + 1) / 2 * W + 6, 4, W - w - 4); let y = (1 - v.y) / 2 * H + 4; for (const u of used) if (Math.abs(u.y - y) < 19 && x < u.x + u.w + 10 && u.x < x + w + 10) y = u.y + 19;
        used.push({ x, y, w }); g.el.style.transform = `translate(${x}px, ${y}px)`;
      }
    },
    hover(ray, e, labels, W, H) {
      let best = -1, near = 0.2; if (e) { const p = new THREE.Plane(new THREE.Vector3(0, 1, 0).applyQuaternion(tilt.getWorldQuaternion(new THREE.Quaternion())), 0), hit = ray.ray.intersectPlane(p, new THREE.Vector3()); if (hit) { const r = tilt.worldToLocal(hit).length(); rings.forEach((g, i) => { const d = Math.abs(g.r - r); if (d < near) { near = d; best = i; } }); } }
      pick.value = best; labels.classList.toggle('dim', best >= 0); rings.forEach((g, i) => g.el.classList.toggle('on', i === best));
      if (best >= 0) tip(e, rings[best].name, [plural(rings[best].views, 'page view')]); else tip();
    },
  };
}

/* ---------- CHILL: the rack ---------- */
function rack(renderer) {
  const scene = new THREE.Scene(), root = new THREE.Group(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 100), time = { value: 0 }; scene.add(root); scene.environment = room(renderer, false); scene.environmentIntensity = 0.85;
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(4, 7, 6); scene.add(sun);
  const frameM = new THREE.MeshStandardMaterial({ color: 0x17323d, metalness: 0.55, roughness: 0.42 }), trayM = new THREE.MeshStandardMaterial({ color: 0x9fb0b8, metalness: 0.9, roughness: 0.34 }), slotM = new THREE.MeshStandardMaterial({ color: 0x0b1c24, roughness: 0.6 }), litM = new THREE.MeshBasicMaterial({ color: 0x2f9bff, toneMapped: false });
  const water = (hot) => new THREE.ShaderMaterial({ uniforms: { t: time }, vertexShader: 'varying vec2 u;varying vec3 n;void main(){u=uv;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t;varying vec2 u;varying vec3 n;void main(){float y=u.y*26.${hot ? '-' : '+'}t*2.4;float w=sin(y+sin(u.x*12.+y*.4)*1.3)*.5+.5;vec3 c=${hot ? 'vec3(.80,.34,.12)' : 'vec3(.07,.42,.86)'};c+=pow(w,6.)*.45;c*=.62+.5*max(0.,dot(n,normalize(vec3(.4,.6,.7))));gl_FragColor=vec4(c,1.);}` });
  const cold = water(false), warm = water(true), box = new THREE.BoxGeometry(1, 1, 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  const sh = document.createElement('canvas'); sh.width = sh.height = 128; { const g = sh.getContext('2d'); g.filter = 'blur(12px)'; g.fillStyle = '#0E2A35'; g.fillRect(24, 30, 80, 68); }
  const shadowT = new THREE.CanvasTexture(sh);
  let parts = [], trays = [], tray, slot, lit, max = 1, rise = 0, hot = -1, H0 = 4.7, span = 1, end = [];
  const W = 2.75, D = 1.7;
  return {
    scene, cam, yaw: -0.42, spin: 0,
    mode(m) { const dark = m === 'dark'; frameM.color.set(dark ? 0x4d6d7b : 0x17323d); slotM.color.set(dark ? 0x07141a : 0x0b1c24); litM.color.set(dark ? 0x4fb0ff : 0x2f9bff); scene.environmentIntensity = dark ? 0.6 : 0.85; sun.intensity = dark ? 1 : 1.5; },
    set(vm, labels) {
      for (const o of parts) { root.remove(o); o.geometry.dispose(); } parts = []; const add = (m) => { root.add(m); parts.push(m); return m; };
      const N = vm.series.length, per = Math.min(30, N), racks = Math.ceil(N / per), rowH = H0 / Math.max(per, 10), h = rowH * per, gap = 0.62; H0 = 4.7; span = racks * W + (racks - 1) * gap; max = Math.max(1, ...vm.series.map((d) => d.visitors)); rise = still() ? 1 : 0; hot = -1; end = [];
      trays = vm.series.map((d, i) => { const k = N - 1 - i, r = racks - 1 - Math.floor(k / per); return { ...d, x: -span / 2 + W / 2 + r * (W + gap), y: h / 2 - rowH * (k % per + 0.5), out: 0 }; });
      tray = add(new THREE.InstancedMesh(box.clone(), trayM, N)); slot = add(new THREE.InstancedMesh(box.clone(), slotM, N)); lit = add(new THREE.InstancedMesh(box.clone(), litM, N)); for (const m of [tray, slot, lit]) m.frustumCulled = false;
      this.rowH = rowH;
      for (let r = 0; r < racks; r++) {
        const x = -span / 2 + W / 2 + r * (W + gap), put = (w, hh, d, px, py, pz) => { const m = add(new THREE.Mesh(box.clone(), frameM)); m.scale.set(w, hh, d); m.position.set(x + px, py, pz); };
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(0.09, h + 0.34, 0.09, sx * (W / 2 + 0.02), 0, sz * (D / 2 - 0.02));
        put(W + 0.13, 0.08, D + 0.06, 0, h / 2 + 0.17, 0); put(W + 0.13, 0.1, D + 0.06, 0, -h / 2 - 0.17, 0);
        [[cold, W / 2 + 0.19, 0.28], [warm, W / 2 + 0.19, -0.02]].forEach(([m, px, pz]) => { const t = add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, h + 0.5, 20, 1, true), m)); t.position.set(x + px, 0.06, pz); });
        const s = add(new THREE.Mesh(new THREE.PlaneGeometry(W * 2.1, D * 2.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, opacity: 0.4, depthWrite: false }))); s.position.set(x, -h / 2 - 0.235, 0);
      }
      const mk = (text, t, top) => { const s = el('span', { html: 1 }, text); labels.append(s); end.push({ el: s, top, p: top ? new THREE.Vector3(t.x, h / 2 + 0.42, D / 2) : new THREE.Vector3(t.x - W / 2 - 0.12, t.y, D / 2) }); };
      labels.replaceChildren(); mk('Today', trays.at(-1), racks > 1); mk(longDay(trays[0].d, { weekday: undefined }), trays[0], false); this.h = h;
      return `Each tray is a day, with today at the top${racks > 1 ? ' right' : ''}. A longer blue light means more visitors.`;
    },
    frame(dt, Wd, Hd) {
      time.value += dt; rise = Math.min(1, rise + dt / 1.7); const fit = Math.max((this.h || 4) + 1.05, (span + 2.6) / (Wd / Hd)); cam.position.set(0, 1.25, fit / 2 / Math.tan(14 * Math.PI / 180) + 1.2); cam.lookAt(0, -0.05, 0); root.rotation.y = this.yaw;
      const rh = this.rowH, th = rh * 0.86;
      trays.forEach((t, i) => {
        t.out += ((i === hot ? 0.5 : 0) - t.out) * Math.min(1, dt * 11 || 1); const k = clamp(rise * 1.7 - (trays.length - 1 - i) / trays.length * 0.7), e = 1 - (1 - k) ** 3, z = t.out, full = W - 0.34, L = Math.max(0.0001, full * t.visitors / max * e);
        M.compose(new THREE.Vector3(t.x, t.y, z), Q, new THREE.Vector3(W - 0.08, th, D - 0.12)); tray.setMatrixAt(i, M);
        M.compose(new THREE.Vector3(t.x, t.y, z + D / 2 - 0.055), Q, new THREE.Vector3(full, th * 0.62, 0.02)); slot.setMatrixAt(i, M);
        M.compose(new THREE.Vector3(t.x - full / 2 + L / 2, t.y, z + D / 2 - 0.045), Q, new THREE.Vector3(L, th * 0.5, 0.03)); lit.setMatrixAt(i, M);
      });
      for (const m of [tray, slot, lit]) if (m) m.instanceMatrix.needsUpdate = true;
      const v = new THREE.Vector3(); for (const o of end) { v.copy(o.p); root.localToWorld(v); v.project(cam); o.el.style.transform = `translate(${Math.max(2, (v.x + 1) / 2 * Wd - o.el.offsetWidth * (o.top ? 0.5 : 1))}px, ${(1 - v.y) / 2 * Hd - 9}px)`; }
    },
    hover(ray, e) { if (!tray) return; tray.boundingSphere = null; const hit = e && ray.intersectObject(tray)[0]; hot = hit ? hit.instanceId : -1; if (hot >= 0) tip(e, plural(trays[hot].visitors, 'visitor'), longDay(trays[hot].d)); else tip(); },
  };
}

export function createStage(box, canvas, labels) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return null; }
  renderer.setClearColor(0, 0); renderer.toneMapping = THREE.NeutralToneMapping;
  const made = {}, get = (id) => (made[id] ||= id === 'astro' ? orbits() : rack(renderer)), ray = new THREE.Raycaster(), m = new THREE.Vector2();
  let tone = 'dark', cur = null, W = 1, H = 1, seen = true, last = 0, drag = null, idle = 0, base = 0;
  const size = () => { W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight - (box.clientWidth < 520 ? 50 : 26)); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(W, H, false); canvas.style.height = H + 'px'; };
  new ResizeObserver(() => { size(); draw(0); }).observe(box); new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(box);
  function draw(dt) { if (!cur) return; cur.cam.aspect = W / H; cur.cam.updateProjectionMatrix(); cur.frame(dt, W, H); renderer.render(cur.scene, cur.cam); }
  (function loop(t) { requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; if (!seen || document.hidden || !cur) return; if (still()) { if (drag || cur.dirty) { draw(0); cur.dirty = false; } return; } idle += dt; if (!drag) cur.yaw += (base + Math.sin(idle * 0.22) * 0.1 - cur.yaw) * Math.min(1, dt * 1.2); draw(dt); })(0);
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: cur?.yaw || 0 }; canvas.setPointerCapture(e.pointerId); tip(); });
  canvas.addEventListener('pointermove', (e) => { if (!cur) return; if (drag) { cur.yaw = base = clamp(drag.y + (e.clientX - drag.x) * 0.006, -1.1, 1.1); return; } const r = canvas.getBoundingClientRect(); m.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(m, cur.cam); cur.hover(ray, e, labels, W, H); cur.dirty = true; });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
  canvas.addEventListener('pointerleave', () => { cur?.hover(ray, null, labels); if (cur) cur.dirty = true; tip(); });
  size();
  return { mode(m) { tone = m; if (cur) { cur.mode(m); cur.dirty = true; } }, show(vm) { cur = get(vm.site); cur.mode(tone); labels.classList.remove('dim'); base = cur.yaw; const cap = cur.set(vm, labels); size(); draw(still() ? 9 : 0); return cap; } };
}
