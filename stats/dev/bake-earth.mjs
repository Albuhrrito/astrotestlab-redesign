// Bakes Natural Earth (public domain) into one image of distances: R = land, G = country borders, B = US state lines.
// Only needed to redraw the map. In an empty folder: npm i world-atlas us-atlas topojson-client d3-geo pngjs canvas, run this, then save earth.png as lossless WebP.
import { createCanvas } from 'canvas'; import * as topo from 'topojson-client'; import { geoEquirectangular, geoPath } from 'd3-geo'; import fs from 'fs'; import { PNG } from 'pngjs';
const J = (p) => JSON.parse(fs.readFileSync('node_modules/' + p)), S = 3, W = 2048, H = 1024, R = 6;
const land = J('world-atlas/land-50m.json'), c = J('world-atlas/countries-50m.json'), us = J('us-atlas/states-10m.json');
const proj = geoEquirectangular().translate([W * S / 2, H * S / 2]).scale(W * S / 2 / Math.PI).precision(0.1);
const paint = (f) => { const v = createCanvas(W * S, H * S), g = v.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W * S, H * S); g.fillStyle = g.strokeStyle = '#fff'; f(g, geoPath(proj, g)); const d = g.getImageData(0, 0, W * S, H * S).data, o = new Uint8Array(W * S * H * S); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] > 127; return o; };
// Exact squared distance to the nearest set pixel (Felzenszwalb), wrapping is not needed at this range.
function dist(m, val) { const w = W * S, h = H * S, INF = 1e9, f = new Float32Array(w * h); for (let i = 0; i < f.length; i++) f[i] = m[i] === val ? 0 : INF;
  const n = Math.max(w, h), d = new Float32Array(n), q = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
  const one = (len) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let i = 1; i < len; i++) { let s; do { const p = v[k]; s = ((q[i] + i * i) - (q[p] + p * p)) / (2 * i - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = i; z[k] = s; z[k + 1] = INF; } k = 0; for (let i = 0; i < len; i++) { while (z[k + 1] < i) k++; d[i] = (i - v[k]) ** 2 + q[v[k]]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) q[y] = f[y * w + x]; one(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) q[x] = f[y * w + x]; one(w); for (let x = 0; x < w; x++) f[y * w + x] = d[x]; } return f; }
const L = paint((g, p) => { g.beginPath(); p(topo.feature(land, land.objects.land)); g.fill(); });
const line = (t, k) => paint((g, p) => { g.lineWidth = 1.2; g.beginPath(); p(topo.mesh(t, t.objects[k], (a, b) => a !== b)); g.stroke(); });
const inn = dist(L, 0), out = dist(L, 1), B = dist(line(c, 'countries'), 1), U = dist(line(us, 'states'), 1);
const png = new PNG({ width: W, height: H, colorType: 2 }), q = (x) => Math.max(0, Math.min(255, Math.round(x)));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * S + 1) * W * S + x * S + 1, o = (y * W + x) * 4; png.data[o] = q(127.5 + (Math.sqrt(inn[i]) - Math.sqrt(out[i])) / S / R * 127.5); png.data[o + 1] = q(255 - Math.sqrt(B[i]) / S / R * 255); png.data[o + 2] = q(255 - Math.sqrt(U[i]) / S / R * 255); png.data[o + 3] = 255; }
fs.writeFileSync('earth.png', PNG.sync.write(png, { colorType: 2, deflateLevel: 9 }));
