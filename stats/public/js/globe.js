// The traffic globe. One small shader draws the sphere: coastlines and borders come from img/earth.webp (distances, so
// they stay sharp at any zoom), and each place glows by its share of visitors. Labels and picking use the same math.
import { plural } from './model.js';
import { el, still, tip } from './charts.js';

const MAX = 32, RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), turn = (a) => ((a + 540) % 360 + 360) % 360 - 180;
const VS = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}';
const FS = `#version 300 es
precision highp float;
uniform vec2 mid,view;uniform float R,px,t,dark,hot;uniform int count;uniform vec4 spots[${MAX}];uniform vec3 sea,land,line,rim,glow,core,edge;uniform sampler2D map;out vec4 o;
void main(){
  vec2 s=(gl_FragCoord.xy-mid)/R;float r2=dot(s,s),r=sqrt(r2),a=1.-smoothstep(-.75,.75,(r-1.)*R);
  float air=exp(-max(r-1.,0.)*mix(26.,34.,dark))*mix(.22,.5,dark)*smoothstep(-1.3,.9,dot(normalize(s+1e-5),vec2(-.6,.8)));
  if(a<=0.){o=vec4(rim*air,air);return;}
  float z=sqrt(max(0.,1.-min(r2,1.)));vec3 v=vec3(s,z);
  float cy=cos(view.x),sy=sin(view.x),cx=cos(view.y),sx=sin(view.y),y=v.y*cy+z*sy,w=z*cy-v.y*sy;
  vec3 d=vec3(v.x*cx+w*sx,y,w*cx-v.x*sx);
  vec3 m=textureLod(map,vec2(atan(d.x,d.z)/6.2831853+.5,.5-asin(clamp(d.y,-1.,1.))/3.14159265),0.).rgb;
  float tpp=326./R/max(z,.12);
  float inland=(m.r-.5)*12./tpp,L=smoothstep(-.7,.7,inland);
  float coast=(1.-smoothstep(px*.5,px*1.3,abs(inland)))*step(.02,m.r)*smoothstep(.05,.4,z);
  float border=(1.-smoothstep(px*.35,px*1.1,(1.-m.g)*6./tpp))*L*smoothstep(.1,.5,z)*step(.02,m.g);
  float state=(1.-smoothstep(px*.3,px*1.,(1.-m.b)*6./tpp))*L*smoothstep(.1,.5,z)*step(.02,m.b)*clamp(R/px/330.-.35,0.,1.);
  vec3 c=mix(sea,land,L);c=mix(c,line,max(coast*.9,max(border*.6,state*.38)));
  float lit=dot(v,normalize(vec3(-.55,.6,.62)));c*=mix(mix(.86,.5,dark),mix(1.02,1.18,dark),smoothstep(-.35,.95,lit));
  float heat=0.,sig=.075/sqrt(max(R/px/250.,1.));
  for(int i=0;i<count;i++)heat+=spots[i].w*exp(-(1.-dot(d,spots[i].xyz))/(sig*sig));
  c=mix(c,glow,clamp(heat,0.,1.)*.82);c=mix(c,core,smoothstep(.8,1.9,heat)*.55);
  for(int i=0;i<count;i++){
    float q=sqrt(max(0.,2.*(1.-dot(d,spots[i].xyz))))*R/px,k=sqrt(spots[i].w),p=2.4+4.6*k+(abs(hot-float(i))<.5?2.:0.);if(q>p+30.)continue;
    float f=fract(t*.32+float(i)*.381),pr=p+f*24.*k;
    c=mix(c,glow,(1.-smoothstep(.6,1.8,abs(q-pr)))*(1.-f)*(1.-f)*.9*step(.001,t));
    c=mix(c,edge,1.-smoothstep(p+1.,p+2.,q));c=mix(c,core,1.-smoothstep(p-.6,p+.6,q));
  }
  c=mix(c,rim,pow(1.-z,3.2)*mix(.45,.75,dark)*smoothstep(-.7,.8,lit));
  o=vec4(c*a+rim*air*(1.-a),a+air*(1.-a));
}`;

export function createGlobe(box, canvas, labels, onFocus) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true }); if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray());
  const at = {}, u = (n) => (at[n] ??= gl.getUniformLocation(pr, n));
  let shown, W = 1, H = 1, dpr = 1, ready = false, seen = false, dirty = true, last = 0, t = 0, idle = 0, drag = null, moved = 0;
  let spots = [], tags = [], hot = -1, focus = -1, home = { lat: 24, lon: -98 }, lat = 20, lon = 60, zoom = 1, to = { ...home, zoom: 1 }, free = true;
  const img = new Image(); img.onload = () => { gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); ready = dirty = true; }; img.src = '/img/earth.webp';
  const radius = () => Math.min(W, H) * 0.455 * zoom;
  const project = (s) => { const w = s.z * Math.cos(lon * RAD) + s.x * Math.sin(lon * RAD), x = s.x * Math.cos(lon * RAD) - s.z * Math.sin(lon * RAD), a = lat * RAD, R = radius(); return { x: W / 2 + x * R, y: H / 2 - (s.y * Math.cos(a) - w * Math.sin(a)) * R, z: w * Math.cos(a) + s.y * Math.sin(a) }; };
  function colors() {
    const css = getComputedStyle(document.documentElement), hex = (n) => { const h = css.getPropertyValue(n).trim().slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
    for (const [n, v] of [['sea', '--g-sea'], ['land', '--g-land'], ['line', '--g-line'], ['rim', '--g-rim'], ['glow', '--main'], ['core', '--g-core'], ['edge', '--g-edge']]) gl.uniform3fv(u(n), hex(v));
    gl.uniform1f(u('dark'), document.documentElement.dataset.mode === 'dark' ? 1 : 0); dirty = true;
  }
  function size() { W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight); dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height); dirty = true; }
  function draw() {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!ready) return;
    gl.uniform2f(u('mid'), canvas.width / 2, canvas.height / 2); gl.uniform2f(u('view'), lat * RAD, lon * RAD); gl.uniform1f(u('R'), radius() * dpr); gl.uniform1f(u('px'), dpr); gl.uniform1f(u('t'), still() ? 0 : t); gl.uniform1f(u('hot'), hot >= 0 ? hot : focus); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const used = [], keep = zoom > 1.4 ? 9 : 5, order = tags.map((_, i) => i).sort((a, b) => (b === hot || b === focus) - (a === hot || a === focus) || a - b); let named = 0;
    for (const i of order) { // the busiest places are named first, and a name that would touch another is left out
      const g = tags[i], p = project(spots[i]); let x = p.x + 13, y = p.y - 9; if (x + g.w > W - 6) x = p.x - 13 - g.w;
      const ok = p.z > 0.22 && y > 0 && y < H - 18 && x > 4 && (named < keep || i === hot) && !used.some((q) => x < q.x + q.w + 8 && q.x < x + g.w + 8 && Math.abs(q.y - y) < 18);
      g.el.style.opacity = ok ? 1 : 0; if (ok) { named++; used.push({ x, y, w: g.w }); g.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
    }
  }
  new ResizeObserver(() => { size(); if (still()) draw(); }).observe(box); new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(box);
  (function loop(now) {
    requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (!seen || document.hidden) return;
    if (still()) { if (!drag && free) { lat = to.lat; lon = to.lon; zoom = to.zoom; } if (dirty) { draw(); dirty = false; } return; }
    t += dt; idle += dt; const k = 1 - Math.exp(-dt * 2.6); zoom += (to.zoom - zoom) * k;
    if (!drag && free) { if (!spots.length) to.lon = turn(to.lon + dt * 7); const sway = spots.length && focus < 0 ? Math.sin(idle * 0.25) * 9 : 0; lat += (to.lat - lat) * k; lon = turn(lon + turn(to.lon + sway - lon) * k); }
    draw();
  })(0);
  function look(i) { focus = i; free = true; idle = 0; const s = spots[i]; to = s ? { lat: clamp(s.lat, -70, 70), lon: s.lon, zoom: 2.3 } : { ...home, zoom: 1 }; dirty = true; onFocus?.(i); }
  const nearest = (e) => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = -1, near = 20; spots.forEach((s, i) => { const p = project(s), d = Math.hypot(p.x - x, p.y - y); if (p.z > 0.05 && d < near) { near = d; best = i; } }); return best; };
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, lat, lon }; moved = 0; canvas.setPointerCapture(e.pointerId); tip(); });
  canvas.addEventListener('pointermove', (e) => {
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 57.3 / radius(); moved = Math.max(moved, Math.hypot(dx, dy)); if (moved > 4) { free = false; lon = turn(drag.lon - dx * k); lat = clamp(drag.lat + dy * k, -80, 80); } dirty = true; return; }
    hot = nearest(e); dirty = true; canvas.classList.toggle('over', hot >= 0); if (hot >= 0) { const s = spots[hot]; tip(e, plural(s.n, 'visitor'), [s.name, s.area].filter(Boolean)); } else tip();
  });
  canvas.addEventListener('pointerup', (e) => { if (drag && moved <= 4) { const i = nearest(e); if (i >= 0) look(i); } drag = null; }); canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerleave', () => { hot = -1; dirty = true; tip(); });
  size(); colors();
  return {
    colors, look,
    show(places, key) {
      const same = key === shown, kept = spots[focus]?.name; shown = key;
      const top = Math.max(1, ...places.map((p) => p.n)); hot = -1;
      spots = places.slice(0, MAX).map((p) => ({ ...p, x: Math.cos(p.lat * RAD) * Math.sin(p.lon * RAD), y: Math.sin(p.lat * RAD), z: Math.cos(p.lat * RAD) * Math.cos(p.lon * RAD) }));
      const a = new Float32Array(MAX * 4); spots.forEach((s, i) => a.set([s.x, s.y, s.z, 0.12 + 0.88 * s.n / top], i * 4)); gl.uniform4fv(u('spots'), a); gl.uniform1i(u('count'), spots.length);
      labels.replaceChildren(); tags = spots.slice(0, 14).map((s) => { const n = el('span', { html: 1 }, s.name, el('b', {}, s.n.toLocaleString('en-US'))); labels.append(n); return { el: n, w: n.offsetWidth }; });
      home = spots.length ? { lat: clamp(spots[0].lat * 0.75, -40, 40), lon: spots[0].lon } : { lat: 24, lon: -98 }; 
      if (!same) look(-1); else { focus = spots.findIndex((s) => s.name === kept); dirty = true; onFocus?.(focus); } // a refresh leaves the view where the reader put it
    },
  };
}
