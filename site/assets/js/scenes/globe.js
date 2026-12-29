// Home hero: Earth from orbit. A dotted globe (land from a baked Natural Earth 110m mask), the
// atmosphere on the lit limb, and a launch arc from Los Angeles climbing to a parking orbit.
// Intro ~3 s on first view, then a rocket keeps flying the arc until motion is paused or the scene leaves the screen.
import * as THREE from 'three';
import { motionOff } from './studio.js';

const MW = 240, MH = 120; // Natural Earth 110m land (public domain), 1.5 degree cells
const MASK = '~#~#~#~#~#~#~#~#~#~#~#p-~#~#65%?&&~#~#+*&,%E<*1%@)~#.$(&$%$($+(F9)Z&~#$%7*+E:&]%~#&($%&&&%($3?X(724(b&N<W%73y($&$$$%%&$%%*5:V%-%*D+%=%1$:$&,*%%018V&+&$I%16$/3*(%$&/$$$%)$(+-8A-6$(&$^+)%%+G(%(%$(%%*(.3B4&%&%$,$&$n$%*Y*,)1D6&6$l&%(Y$$(+%$+,0*5*&*(~#(1S%%$%))-+1%6+%~#3/T*$&&&%/)D,%~#*$,0/$G/*3%D-%~#$))6).B/*%%R,(u%$%%(%>$$$1?/.I$/&)r0&=$6B+.I%+%$&&s0)9$:D%3E$$%+$($$r2(O$%C%4C%$&&~#&-&TC$3G(%~#&-$VM%%H%&~#($$aJ$%(&E$$~#)eL+$E~#*eOK9%$%+&^fI%$N-%-+)&^&%bHM,)%&+-(&Y)&bGN+,%%*%(%*&VlFO*.$%%&3&P$$$%,%dDP*.$&%%3&O(&+$fBS&&$$&/d&%)&fBS%$,-%($$](%%*h?S05],&l<T4&%,_*$p$$9T6$iw$$0%$)$SK%Sw%$-.$QC%-%Ry$$,.%$$ME$-(Oz$%+[E%-%%+F~#$*ZG%1+D%$~)0$MH$2*1%2~#*))%*&JH%0.-(-~#/)&&.%GH%//++,$%~#.,TI%-0*,,-%~#($%*QI%+2)-$$+,$~#-*PK$(5&0,+$~#0%QM8&1+-$~#/$+$$$HK&%5%4&-$$$~#/$)%$*DO5%5$~#=$%0CN8$/%3%~#31CM8$1$3$~#35A*&AD$%%,%~#95L>D%$%+%~#96L=F%$$))~#78K;I&(*$&%$~#/;I:K%()+$%$~#,<H9L&&)$%,$$%~#(@E8M&)$($%$(+~#$BD6O%9)~CC6P%%$2$%**$wBD5T&3($%+$v@E6[$3%}?F6~#n>F6a(($~#(=F7)$W$$)&%~#)<F7(&U,&&~#*:F5((U/$&~#+9F4)(T5~#*8H2+%S8.$x8H3)&Q;.$w6K2)&P=~#&3N1*%Q>~#%3N0Z>~#%3N0Z>~#$3P.]=~#$2R,^=~#$1S+_,(1~#$0T)a*+$$-~#%.~#M,3$p/~#N+4$o.~#P%$$6&m,~#i%n*~#W%5$o*~#W%3%o*~#h%q)~#h&q*~#~#])~#~#^(~#~#_()%~#~#X(~#~#`)~#~#~#~#~#~#~#~#~#~#~#~#~#~#~#~#7%~#~#^$~#~#`%r(8$,(%)&.~#3$n5+R~#(*d=(]z&$(H$%%$Q%fh$2(D~#FS(,>C~#DCYC~#F=$$%%VB~#L:%&X7()~#RCT-$(*/~#IBb-%&~#SB~#~#H,.3~#~#~#~#~#~#~#~#~#~#Q';
const D = Math.PI / 180;
const LA_LAT = 34.05, LA_LON = -118.24;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOut = (x) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2; };
const backOut = (x) => { x = clamp01(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
// body frame: +y north, lon 0 at +z, east toward +x
const ll = (lat, lon) => new THREE.Vector3(Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D));

const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
const ORANGE = 'vec3(1.,.361,0.)', CRYO = 'vec3(.561,.827,1.)';

export default function mount({ canvas, host, reduced, getProgress }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default' });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1.6, 0.01, 200);
  const globe = new THREE.Group();
  scene.add(globe);
  const small = (host.clientWidth || innerWidth) < 700;

  const shared = { uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uSun: { value: new THREE.Vector3(0.5, 0.78, -0.42).normalize() }, uCalm: { value: new THREE.Vector4(0.25, 0.55, 0.3, 0) } };
  // keeps the copy area calm: fades sky elements over the left (desktop) or top (portrait) of the frame
  const CALM = `uniform vec4 uCalm; float calm(){ vec2 q=gl_FragCoord.xy/(uRes*2.); float k=uCalm.w>.5?1.-q.y:q.x; return mix(uCalm.z,1.,smoothstep(uCalm.x,uCalm.y,k)); }`;
  const mat = (u, vs, fs, extra) => new THREE.ShaderMaterial({ uniforms: { ...shared, ...u }, vertexShader: vs, fragmentShader: fs, ...ADD, ...extra });
  const mesh = (Ctor, g, m, order) => { const o = new Ctor(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

  // ---- land mask
  // run-length decode: alternating ocean/land runs, one char each (ASCII 35..126 without ' and \\)
  const RA = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== "'" && c !== '\\').join('');
  const bits = new Uint8Array(MW * MH);
  for (let k = 0, v = 0, i = 0; i < MASK.length; i++, v ^= 1) { const n = RA.indexOf(MASK[i]); bits.fill(v, k, k + n); k += n; }
  const isLand = (lat, lon) => bits[Math.min(MH - 1, Math.floor((90 - lat) / 180 * MH)) * MW + Math.min(MW - 1, Math.floor((lon + 180) / 360 * MW))];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- globe body (opaque, matches the page ground; occludes the far side and the stars)
  const body = mesh(THREE.Mesh, new THREE.SphereGeometry(0.996, 128, 96), mat({ uA: { value: 0 } },
    `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    `uniform vec3 uSun; uniform float uA; varying vec3 vW;
     void main(){ vec3 n=normalize(vW), v=normalize(cameraPosition-vW); float f=clamp(dot(n,v),0.,1.);
       float lit=smoothstep(-.3,.9,dot(n,uSun));
       vec3 c=vec3(.0196,.0275,.039)+vec3(.018,.045,.075)*pow(1.-f,2.5)*(.2+.8*lit)+vec3(.006,.012,.02)*lit;
       gl_FragColor=vec4(c*uA,uA); }`,
    { transparent: false, depthWrite: true, blendDst: THREE.OneMinusSrcAlphaFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }), 0);
  globe.add(body);

  // ---- dots (Fibonacci sphere; land brighter)
  const N = small ? 26000 : 44000;
  const dp = new Float32Array(N * 3), dl = new Float32Array(N), dr = new Float32Array(N);
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + 0.5) * 2 / N, r = Math.sqrt(1 - y * y), a = i * ga, x = Math.cos(a) * r, z = Math.sin(a) * r;
    dp[i * 3] = x; dp[i * 3 + 1] = y; dp[i * 3 + 2] = z;
    dl[i] = isLand(Math.asin(y) / D, Math.atan2(x, z) / D); dr[i] = rnd();
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  dg.setAttribute('aL', new THREE.BufferAttribute(dl, 1));
  dg.setAttribute('aR', new THREE.BufferAttribute(dr, 1));
  const dotsMat = mat({ uA: { value: 0 }, uSize: { value: small ? 3 : 3.4 } },
    `attribute float aL; attribute float aR; uniform float uDpr,uSize,uA; uniform vec3 uSun; varying float vA; varying vec3 vC;
     void main(){ vec4 w=modelMatrix*vec4(position,1.); vec3 n=normalize(w.xyz); vec3 v=normalize(cameraPosition-w.xyz);
       float f=dot(n,v); vec4 mv=viewMatrix*w; gl_Position=projectionMatrix*mv;
       if(f<-.01){ gl_Position=vec4(2.,2.,2.,1.); vA=0.; return; }
       float rim=1.-f, lit=smoothstep(-.35,.8,dot(n,uSun));
       float a=mix(.13,.78,aL)*(.45+1.*rim*rim)*(.5+.5*lit)*smoothstep(-.01,.1,f)*(.8+.4*aR);
       float city=aL*step(.93,aR)*(1.-smoothstep(-.15,.45,dot(n,uSun)))*smoothstep(.02,.2,f); a=max(a,city*.95);
       vA=a*uA; vC=mix(mix(vec3(.84,.89,.95),vec3(.56,.83,1.),clamp(rim*.7+(1.-aL)*.5,0.,1.)),vec3(1.,.66,.32),city);
       gl_PointSize=uSize*uDpr*mix(.72,1.,aL)*(1.+city*.7)*(1.6/-mv.z); }`,
    `varying float vA; varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5); float a=vA*smoothstep(.5,.15,r); gl_FragColor=vec4(vC*a,a); }`);
  globe.add(mesh(THREE.Points, dg, dotsMat, 3));

  // ---- graticule, 15 degrees
  const gv = [];
  const push = (a, b) => { gv.push(a.x * 1.001, a.y * 1.001, a.z * 1.001, b.x * 1.001, b.y * 1.001, b.z * 1.001); };
  for (let lat = -75; lat <= 75; lat += 15) for (let lon = -180; lon < 180; lon += 3) push(ll(lat, lon), ll(lat, lon + 3));
  for (let lon = -180; lon < 180; lon += 15) for (let lat = -84; lat < 84; lat += 3) push(ll(lat, lon), ll(lat + 3, lon));
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gv, 3));
  const gratMat = mat({ uA: { value: 0 } },
    `varying float vF; void main(){ vec4 w=modelMatrix*vec4(position,1.); vF=dot(normalize(w.xyz),normalize(cameraPosition-w.xyz)); gl_Position=projectionMatrix*viewMatrix*w; }`,
    `uniform float uA; varying float vF; void main(){ float a=uA*smoothstep(0.,.2,vF)*(.45+.9*(1.-vF)); gl_FragColor=vec4(${CRYO}*a,a); }`);
  globe.add(mesh(THREE.LineSegments, gg, gratMat, 2));

  // ---- atmosphere: analytic limb glow from the ray's closest approach to the centre
  const atmoMat = mat({ uA: { value: 0 } },
    `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    `uniform vec3 uSun; uniform float uA; varying vec3 vW;
     void main(){ vec3 rd=normalize(vW-cameraPosition); vec3 cp=cameraPosition+rd*(-dot(cameraPosition,rd)); float h=length(cp);
       float g = h>1. ? exp(-(h-1.)/.028)*.95+exp(-(h-1.)/.08)*.2 : exp(-(1.-h)/.008)*.8+exp(-(1.-h)/.05)*.16;
       float lit=.12+.88*smoothstep(-.55,.75,dot(normalize(cp),uSun));
       float a=clamp(g*lit*uA,0.,1.); vec3 c=mix(${CRYO},vec3(.92,.97,1.),smoothstep(.55,1.,g*lit)*.6);
       gl_FragColor=vec4(c*a,a); }`);
  scene.add(mesh(THREE.Mesh, new THREE.SphereGeometry(1.5, 128, 96), atmoMat, 4));

  // ---- stars (static, camera-space cone)
  const SN = 420, sp = new Float32Array(SN * 3), ss = new Float32Array(SN), sx = new Float32Array(SN * 2);
  for (let i = 0; i < SN; i++) { sx[i * 2] = rnd() * 2 - 1; sx[i * 2 + 1] = rnd() * 2 - 1; ss[i] = Math.pow(rnd(), 3); }
  const placeStars = (tx, ty) => { // spread over the current frustum, far behind the globe
    for (let i = 0; i < SN; i++) {
      const v = new THREE.Vector3(sx[i * 2] * tx * 1.1, sx[i * 2 + 1] * ty * 1.15, -1).normalize().multiplyScalar(60).add(camera.position);
      sp[i * 3] = v.x; sp[i * 3 + 1] = v.y; sp[i * 3 + 2] = v.z;
    }
    sg.attributes.position.needsUpdate = true;
  };
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(ss, 1));
  const starMat = mat({ uA: { value: 0 } },
    `attribute float aS; uniform float uDpr; varying float vA; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); vA=.18+.6*aS; gl_PointSize=(1.1+1.6*aS)*uDpr; }`,
    `uniform vec2 uRes; ${CALM} uniform float uA; varying float vA; void main(){ float r=length(gl_PointCoord-.5); float a=vA*uA*calm()*smoothstep(.5,.1,r); gl_FragColor=vec4(vec3(.86,.9,.96)*a,a); }`);
  const stars = mesh(THREE.Points, sg, starMat, 1);
  scene.add(stars);

  // ---- screen-space ribbons (constant pixel width, draw-on via u)
  const RV = `attribute vec3 prev; attribute vec3 next; attribute float side; attribute float u; uniform vec2 uRes; uniform float uW,uDpr; varying float vU; varying float vS;
    void main(){ mat4 m=projectionMatrix*modelViewMatrix; vec4 c=m*vec4(position,1.), a=m*vec4(prev,1.), b=m*vec4(next,1.);
      vec2 d=(b.xy/b.w-a.xy/a.w)*uRes; float l=length(d); d=l>1e-6?d/l:vec2(1.,0.);
      c.xy+=vec2(-d.y,d.x)*side*uW*uDpr/uRes*c.w; gl_Position=c; vU=u; vS=side; }`;
  const RF = `uniform vec2 uRes; uniform float uCalmOn; ${CALM} uniform vec3 uC; uniform float uW,uDpr,uCore,uGlow,uHead,uDash,uA,uHot,uTail; varying float vU; varying float vS;
    void main(){ if(vU>uHead) discard; float d=abs(vS)*uW*uDpr, cw=uCore*uDpr;
      float core=clamp(cw+.5-d,0.,1.), g=uGlow*exp(-d*d/(uW*uW*uDpr*uDpr*.14));
      float a=(core+g)*uA; if(uDash>0.) a*=step(fract(vU*uDash),.5);
      a*=mix(uTail,1.,smoothstep(uHead-.3,uHead,vU)); a*=mix(1.,calm(),uCalmOn);
      a=clamp(a,0.,1.); vec3 c=mix(uC,vec3(1.,.9,.8),core*uHot); gl_FragColor=vec4(c*a,a); }`;
  const ribbonMat = (o) => mat({
    uC: { value: new THREE.Vector3((o.c >> 16 & 255) / 255, (o.c >> 8 & 255) / 255, (o.c & 255) / 255) }, uW: { value: o.w }, uCore: { value: o.core }, uGlow: { value: o.glow || 0 },
    uHead: { value: 1 }, uDash: { value: o.dash || 0 }, uA: { value: o.a }, uHot: { value: o.hot || 0 }, uTail: { value: o.tail ?? 1 }, uCalmOn: { value: o.calm || 0 },
  }, RV, RF, { side: THREE.DoubleSide });
  const ribbon = (pts, m, order) => {
    const n = pts.length, P = new Float32Array(n * 6), A = new Float32Array(n * 6), B = new Float32Array(n * 6), S = new Float32Array(n * 2), U = new Float32Array(n * 2), idx = [];
    let len = 0; const us = [0];
    for (let i = 1; i < n; i++) us.push(len += pts[i].distanceTo(pts[i - 1]));
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      for (let k = 0; k < 2; k++) {
        const o = (i * 2 + k) * 3;
        P[o] = p.x; P[o + 1] = p.y; P[o + 2] = p.z; A[o] = a.x; A[o + 1] = a.y; A[o + 2] = a.z; B[o] = b.x; B[o + 1] = b.y; B[o + 2] = b.z;
        S[i * 2 + k] = k ? 1 : -1; U[i * 2 + k] = us[i] / len;
      }
      if (i < n - 1) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('prev', new THREE.BufferAttribute(A, 3));
    g.setAttribute('next', new THREE.BufferAttribute(B, 3)); g.setAttribute('side', new THREE.BufferAttribute(S, 1));
    g.setAttribute('u', new THREE.BufferAttribute(U, 1)); g.setIndex(idx);
    const o = mesh(THREE.Mesh, g, m, order); o.userData.u = us.map((x) => x / len); globe.add(o); return o;
  };

  // ---- launch geometry (body frame): LA, heading, ascent arc to a 1.3 R orbit in the same plane
  const ORB = 1.3, ALPHA = 30 * D, BETA = 42 * D, HEADING = -35 * D;
  const nB = ll(LA_LAT, LA_LON);
  const eB = new THREE.Vector3(0, 1, 0).cross(nB).normalize(), noB = nB.clone().cross(eB);
  const tB = noB.clone().multiplyScalar(Math.cos(HEADING)).addScaledVector(eB, Math.sin(HEADING));
  const onPlane = (phi, r) => nB.clone().multiplyScalar(Math.cos(phi) * r).addScaledVector(tB, Math.sin(phi) * r);
  const path = [];
  const AN = 140;
  for (let i = 0; i <= AN; i++) { const x = Math.pow(i / AN, 1.7); path.push(onPlane(x * ALPHA, 1.002 + (ORB - 1.002) * Math.pow(2 * x - x * x, 0.62))); }
  for (let i = 1; i <= 90; i++) path.push(onPlane(ALPHA + BETA * i / 90, ORB));
  const ring = [];
  for (let i = 0; i <= 360; i++) ring.push(onPlane(ALPHA + i * D, ORB));
  const ringMat = ribbonMat({ c: 0x8fd3ff, w: 1.1, core: 0.55, a: 0.5, dash: 150, calm: 1 });
  ribbon(ring, ringMat, 5);
  const trackMat = ribbonMat({ c: 0xff5c00, w: 1.2, core: 0.6, a: 0.5, dash: 60, tail: 0.5 });
  ribbon(path.map((p) => p.clone().normalize().multiplyScalar(1.003)), trackMat, 6);
  const pathMat = ribbonMat({ c: 0xff5c00, w: small ? 7 : 9, core: 1.05, glow: 0.42, a: 1, hot: 0.55, tail: 0.35 });
  const pathMesh = ribbon(path, pathMat, 7);
  const pathU = pathMesh.userData.u, arcU = pathU[AN];
  const site = [];
  for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2; site.push(nB.clone().addScaledVector(eB, Math.cos(a) * 0.016).addScaledVector(noB, Math.sin(a) * 0.016).normalize().multiplyScalar(1.003)); }
  const siteMat = ribbonMat({ c: 0xff5c00, w: 1.1, core: 0.55, a: 0.0 });
  ribbon(site, siteMat, 6);

  // ---- markers: LA (index 0) and the payload (index 1)
  const mp = new Float32Array(6); mp.set([nB.x * 1.004, nB.y * 1.004, nB.z * 1.004], 0);
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aK', new THREE.BufferAttribute(new Float32Array([0, 1]), 1));
  const markMat = mat({ uM: { value: new THREE.Vector4() } },
    `attribute float aK; uniform float uDpr; uniform vec4 uM; varying float vK; varying float vA;
     void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); vK=aK; vA=aK<.5?uM.y:uM.w; gl_PointSize=(aK<.5?20.*uM.x:36.*uM.z)*uDpr; }`,
    `varying float vK; varying float vA;
     void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float core,halo;
       if(vK<.5){ core=smoothstep(.3,.2,r); halo=exp(-r*r*10.)*.3+smoothstep(.06,0.,abs(r-.7))*.55; }
       else { core=smoothstep(.17,.07,r); halo=exp(-r*r*7.)*.75+exp(-r*r*60.)*.5; }
       vec3 c=mix(${ORANGE},vec3(1.,.95,.88),core*(vK<.5?.15:.85)); float a=clamp((core+halo)*vA,0.,1.); gl_FragColor=vec4(c*a,a); }`,
    { depthTest: false });
  const marks = mesh(THREE.Points, mg, markMat, 8);
  globe.add(marks);

  // ---- rocket: body, nose, fins, plume (scaled up to be readable)
  const rocket = new THREE.Group(), RS = small ? 0.05 : 0.044; globe.add(rocket); rocket.scale.setScalar(RS);
  const litMat = (c) => { const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(c) }, uSun: shared.uSun, uA: { value: 0 } }, transparent: true, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN,vV;void main(){vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec3 uC,uSun;uniform float uA;varying vec3 vN,vV;void main(){vec3 n=normalize(vN),v=normalize(vV);float d=max(0.,dot(n,uSun)),k=max(0.,dot(n,normalize(vec3(-.5,.35,.8)))),r=pow(1.-abs(dot(n,v)),2.5);vec3 c=uC*(.22+.75*d+.55*k)+vec3(.45,.7,1.)*r*.55;gl_FragColor=vec4(c,uA);}' }); m.toneMapped = false; return m; };
  const hull = litMat(0xf2f4f7), black = litMat(0x20262e), hot = litMat(0xff5c00);
  const rp = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.renderOrder = 9; o.frustumCulled = false; rocket.add(o); return o; };
  rp(new THREE.CylinderGeometry(0.115, 0.115, 1.1, 24), hull, 0); rp(new THREE.CylinderGeometry(0.117, 0.117, 0.09, 24), black, 0.18); rp(new THREE.CylinderGeometry(0.117, 0.117, 0.05, 24), hot, -0.36);
  rp(new THREE.LatheGeometry([[0.115, 0], [0.108, 0.1], [0.085, 0.22], [0.05, 0.32], [0.018, 0.38], [0, 0.395]].map(([x, y]) => new THREE.Vector2(x, y)), 24), hull, 0.55);
  rp(new THREE.CylinderGeometry(0.07, 0.1, 0.12, 20, 1, true), black, -0.61);
  for (let i = 0; i < 4; i++) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.17, -0.12); s.lineTo(0.17, -0.24); s.lineTo(0, -0.2); const f = rp(new THREE.ShapeGeometry(s), black, -0.32); f.rotation.y = i * Math.PI / 2 + Math.PI / 4; f.position.x = Math.cos(f.rotation.y) * 0.11; f.position.z = -Math.sin(f.rotation.y) * 0.11; }
  const plumeMat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'uniform float uT;varying float vY;varying vec3 vN,vV;void main(){vY=uv.y;vec3 p=position;float k=1.-vY;p.xz*=1.+.12*sin(uT*37.+k*9.)*k;p.y-=k*.25*sin(uT*23.);vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform float uA;varying float vY;varying vec3 vN,vV;void main(){float f=abs(dot(normalize(vN),normalize(vV)));float a=pow(vY,1.6)*pow(f,1.4)*uA;vec3 c=mix(vec3(1.,.3,.02),vec3(1.,.93,.78),smoothstep(.55,1.,vY)*f);gl_FragColor=vec4(c*a,a);}' });
  plumeMat.toneMapped = false;
  rp(new THREE.CylinderGeometry(0.085, 0.3, 2.1, 24, 12, true), plumeMat, -1.7); rp(new THREE.CylinderGeometry(0.05, 0.1, 1.0, 20, 6, true), plumeMat, -1.15);
  const ahead = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  // ---- overlay label (the only text: the lab's city)
  const label = document.createElement('div');
  label.className = 'scene-label is-on';
  label.setAttribute('aria-hidden', 'true');
  label.innerHTML = 'Los Angeles <small>34.05°N 118.24°W</small>';
  label.style.cssText = 'opacity:0;transition:opacity .6s ease;pointer-events:none;left:0;top:0;white-space:nowrap;transform:translate(calc(-100% - 16px),-50%);text-align:right';
  host.appendChild(label);

  // ---- framing
  const qBase = new THREE.Quaternion(), qSpin = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  let F = null, W = 1, H = 1;
  function framingFor(aspect) {
    const portrait = aspect < 1.25;
    let halfV = Math.atan(Math.tan((portrait ? 20 : 17) * D) / aspect);
    halfV = portrait ? Math.min(halfV, 38 * D) : Math.min(Math.max(halfV, 8.5 * D), 14 * D);
    const rho = (portrait ? 24 : 22) * D;
    shared.uCalm.value.set(portrait ? 0.45 : 0.22, portrait ? 0.66 : 0.55, 0.28, portrait ? 1 : 0);
    return { portrait, halfV, d: 1 / Math.sin(rho), rho, k: portrait ? 0.34 : 0.3, yaw: (portrait ? 2 : 5) * D, la: portrait ? [0.32, -0.62] : [0.36, -0.62] };
  }
  function placeCamera(f, k, d, yaw, px, py) {
    const theta = f.rho + Math.atan(k * Math.tan(f.halfV));
    const c = new THREE.Vector3(Math.sin(yaw) * Math.cos(theta), -Math.sin(theta), -Math.cos(yaw) * Math.cos(theta));
    camera.position.copy(c).multiplyScalar(-d);
    camera.position.x += px; camera.position.y += py;
    camera.rotation.set(0, 0, 0);
  }
  function orient(f) {
    placeCamera(f, f.k, f.d, f.yaw, 0, 0);
    const t = Math.tan(f.halfV);
    const dir = new THREE.Vector3(f.la[0] * t * camera.aspect, f.la[1] * t, -1).normalize();
    const o = camera.position, b = o.dot(dir), cc = o.lengthSq() - 1, disc = b * b - cc;
    const nW = disc > 0 ? o.clone().addScaledVector(dir, -b - Math.sqrt(disc)).normalize() : o.clone().normalize();
    const north = Y.clone().addScaledVector(nW, -Y.dot(nW)).normalize().applyAxisAngle(nW, -12 * D);
    const east = north.clone().cross(nW);
    const mW = new THREE.Matrix4().makeBasis(east, north, nW), mB = new THREE.Matrix4().makeBasis(eB, noB, nB);
    qBase.setFromRotationMatrix(mW.multiply(mB.transpose()));
  }

  // ---- state + loop
  let fly = 0, raf = 0, visible = false, dead = false, t0 = -1, ps = reduced ? 0 : clamp01(getProgress()), pxT = 0, pyT = 0, px = 0, py = 0, last = 0;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  function update(now) {
    if (t0 < 0 && visible) t0 = now;
    const t = reduced ? 99 : t0 < 0 ? 0 : (now - t0) / 1000;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const live = !reduced && !motionOff();
    let busy = t < 3.2 || live;
    if (live && t > 3.0) fly += dt;
    if (!reduced) {
      const p = clamp01(getProgress());
      ps += (p - ps) * Math.min(1, dt * 7);
      if (Math.abs(p - ps) < 1e-4) ps = p; else busy = true;
      px += (pxT - px) * Math.min(1, dt * 4); py += (pyT - py) * Math.min(1, dt * 4);
      if (Math.abs(pxT - px) + Math.abs(pyT - py) > 1e-4) busy = true;
    }
    const s = sstep(0, 1, ps), eG = easeOut(t / 1.6);
    placeCamera(F, F.k - 0.2 * s + 0.12 * (1 - eG), F.d * (1 - 0.06 * s) * (1 + 0.06 * (1 - eG)), F.yaw - 2.5 * D * s, px * 0.035, py * 0.025);
    globe.quaternion.copy(qBase).multiply(qSpin.setFromAxisAngle(Y, 7 * D * s));
    body.material.uniforms.uA.value = eG;
    dotsMat.uniforms.uA.value = eG;
    gratMat.uniforms.uA.value = 0.075 * easeOut((t - 0.4) / 1.4);
    starMat.uniforms.uA.value = easeOut(t / 1.2);
    atmoMat.uniforms.uA.value = easeOut((t - 0.25) / 1.5) * (1 + 0.15 * s);
    ringMat.uniforms.uHead.value = easeInOut((t - 0.8) / 1.3);
    // trajectory head (u along path): intro draws to 60% of the ascent, scroll completes it and flies the orbit
    const arcF = reduced ? 1 : easeInOut((t - 1.5) / 1.5) * (0.6 + 0.4 * sstep(0, 0.4, ps));
    const cyc = (fly / 9) % 1.25; // up the arc, around the orbit, then a short wait before the next launch
    const head = reduced ? arcU : fly > 0 ? Math.min(1, cyc < 0.0001 ? 0 : (0.6 * arcU + cyc * 1.05) % 1.32) : Math.max(0, arcF) * arcU;
    pathMat.uniforms.uHead.value = trackMat.uniforms.uHead.value = head;
    const la = backOut((t - 1.1) / 0.6);
    siteMat.uniforms.uA.value = 0.55 * clamp01((t - 1.3) / 0.5);
    let i = 1; while (i < pathU.length - 1 && pathU[i] < head) i++;
    const f = clamp01((head - pathU[i - 1]) / Math.max(1e-6, pathU[i] - pathU[i - 1]));
    tmp.copy(path[i - 1]).lerp(path[i], f);
    mp[3] = tmp.x; mp[4] = tmp.y; mp[5] = tmp.z; mg.attributes.position.needsUpdate = true;
    globe.updateMatrixWorld(); camera.updateMatrixWorld();
    // the payload sprite ignores depth (so its halo is never clipped); hide it once it sets behind the limb
    tmp.applyQuaternion(globe.quaternion).sub(camera.position);
    const L = tmp.length(), b = camera.position.dot(tmp.normalize()), disc = b * b - camera.position.lengthSq() + 1;
    const hidden = disc > 0 && -b - Math.sqrt(disc) < L;
    const gone = sstep(0.93, 1, head), on = head > 0.004 && !hidden ? (1 - gone) * clamp01(head / 0.03) : 0;
    markMat.uniforms.uM.value.set(la, clamp01(la), 0.8, on * 0.5);
    pathMat.uniforms.uA.value = 1 - gone; trackMat.uniforms.uA.value = 0.5 * (1 - gone);
    // rocket: sits at the head of the path, nose along the direction of flight
    const i2 = Math.min(path.length - 1, i + 1); ahead.copy(path[i2]).sub(path[Math.max(0, i2 - 2)]).normalize();
    rocket.position.set(mp[3], mp[4], mp[5]); rocket.quaternion.setFromUnitVectors(UP, ahead); rocket.visible = on > 0.01;
    hull.uniforms.uA.value = black.uniforms.uA.value = hot.uniforms.uA.value = on; plumeMat.uniforms.uA.value = on * (1 - 0.75 * sstep(arcU * 0.92, arcU * 1.12, head)); plumeMat.uniforms.uT.value = t;
    // label
    tmp.copy(nB).applyQuaternion(globe.quaternion);
    const facing = tmp.dot(tmp2.copy(camera.position).sub(tmp)) > 0;
    tmp2.copy(tmp).project(camera);
    label.style.left = ((tmp2.x + 1) / 2 * W).toFixed(1) + 'px';
    label.style.top = ((1 - tmp2.y) / 2 * H).toFixed(1) + 'px';
    label.style.opacity = facing && t > 1.4 ? '1' : '0';
    return busy;
  }
  function draw(now) { update(now); renderer.render(scene, camera); }
  function frame(now) {
    raf = 0;
    const busy = update(now);
    renderer.render(scene, camera);
    if (busy && visible && !dead) raf = requestAnimationFrame(frame); else last = 0;
  }
  const kick = () => { if (!raf && visible && !dead) raf = requestAnimationFrame(frame); };

  function resize() {
    const w = canvas.clientWidth || host.clientWidth, h = canvas.clientHeight || host.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    const dpr = Math.min(window.devicePixelRatio || 1, w < 700 ? 1.25 : 1.5);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    shared.uDpr.value = dpr; shared.uRes.value.set(w * dpr / 2, h * dpr / 2);
    camera.aspect = w / h; F = framingFor(camera.aspect);
    camera.fov = 2 * F.halfV / D; camera.updateProjectionMatrix();
    orient(F);
    placeStars(Math.tan(F.halfV) * camera.aspect, Math.tan(F.halfV));
    if (reduced || !raf) draw(performance.now());
    kick();
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) kick(); });
  io.observe(host);
  const onScroll = () => { if (!reduced) kick(); };
  const fine = window.matchMedia('(pointer: fine)').matches;
  const onMove = (e) => { pxT = (e.clientX / innerWidth - 0.5) * 2; pyT = -(e.clientY / innerHeight - 0.5) * 2; kick(); };
  window.addEventListener('scroll', onScroll, { passive: true });
  if (fine && !reduced) window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('astro:motion', kick);

  return {
    destroy() {
      dead = true; cancelAnimationFrame(raf); raf = 0;
      ro.disconnect(); io.disconnect();
      window.removeEventListener('astro:motion', kick); window.removeEventListener('scroll', onScroll); window.removeEventListener('pointermove', onMove);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      renderer.dispose(); label.remove();
    },
  };
}
