// Home hero light layer: starfield and the atmosphere glow along Earth's limb, drawn on the GPU.
// The static SVG scene underneath carries the same composition, so if WebGL is missing nothing is lost.
const canvas = document.querySelector('[data-hero-gl]');
const hero = document.querySelector('[data-hero]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowPower = (navigator.hardwareConcurrency || 4) <= 2 || navigator.connection?.saveData;

if (canvas && hero && !lowPower) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (gl) start(gl);
}

function start(gl) {
  const vs = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const fs = `precision mediump float;
uniform vec2 R; uniform float T; uniform float P; uniform float S;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
  vec2 f=gl_FragCoord.xy;
  // map to the SVG scene's 1600x900 coordinates (preserveAspectRatio xMidYMax slice)
  float ox=(R.x-1600.*S)*.5;
  float sx=(f.x-ox)/S; float sy=900.-f.y/S;
  float t=(sx+200.)/2000.; float yc=900.-680.*t*(1.-t);
  float above=yc-sy;
  vec3 col=vec3(0.); float a=0.;
  if(above>0.){
    // stars
    vec2 g=f/(2.2*S+1.);
    vec2 cell=floor(g/3.); float r=h(cell);
    if(r>.985){ vec2 c=(cell+.5)*3.; float d=length(g-c);
      float tw=.65+.35*sin(T*1.3+r*60.);
      float s=smoothstep(1.2,0.,d)*tw*(r-.985)*60.;
      s*=smoothstep(0.,160.,above);
      col+=vec3(.85,.9,1.)*s; a+=s; }
    // atmosphere glow, brighter as the launch climbs (P)
    float glow=exp(-above/(26.+18.*P))*(.55+.45*P);
    float spread=exp(-pow((sx-800.)/900.,2.));
    col+=vec3(.56,.83,1.)*glow*spread; a+=glow*spread*.9;
    // warm scatter near the pad side
    float warm=exp(-above/14.)*exp(-pow((sx-520.)/240.,2.))*(.35+.4*P);
    col+=vec3(1.,.36,0.)*warm; a+=warm*.7;
  } else {
    float rim=exp(above/10.)*.35;
    col+=vec3(.25,.45,.6)*rim; a+=rim;
  }
  gl_FragColor=vec4(col,clamp(a,0.,1.));
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return;
  const prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(prog, 'R'), uT = gl.getUniformLocation(prog, 'T'), uP = gl.getUniformLocation(prog, 'P'), uS = gl.getUniformLocation(prog, 'S');
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let w = 0, hgt = 0, visible = true, raf = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const resize = () => {
    w = Math.round(canvas.clientWidth * dpr); hgt = Math.round(canvas.clientHeight * dpr);
    canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt);
    if (reduced) frame(0);
  };
  const frame = (t) => {
    const p = parseFloat(getComputedStyle(hero).getPropertyValue('--p')) || 0;
    gl.uniform2f(uR, w, hgt); gl.uniform1f(uT, t / 1000); gl.uniform1f(uP, p);
    gl.uniform1f(uS, Math.max(w / 1600, hgt / 900));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // twinkle runs for a few seconds only (no endless ambient loop); afterwards the glow follows scroll
  let t0 = null, last = 0;
  const loop = (t) => { if (t0 === null) t0 = t; last = t; frame(t); if (visible && !document.hidden && t - t0 < 6000) raf = requestAnimationFrame(loop); };
  window.addEventListener('scroll', () => { if (visible && t0 !== null) { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => frame(last)); } }, { passive: true });
  new ResizeObserver(resize).observe(canvas);
  resize();
  canvas.classList.add('is-ready');
  if (reduced) { frame(0); return; }
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && t0 === null) raf = requestAnimationFrame(loop); }).observe(hero);
  
}
