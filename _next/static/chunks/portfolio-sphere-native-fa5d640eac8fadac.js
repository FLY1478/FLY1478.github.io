(function (global) {
if (global.__PortfolioSphereEngine) return;
const VS =`precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uTime;
varying vec2 vUv;
varying float vDisplacement;
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
const vec2 C = vec2(1.0/6.0, 1.0/3.0);
const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
vec3 i = floor(v + dot(v, C.yyy));
vec3 x0 = v - i + dot(i, C.xxx);
vec3 g = step(x0.yzx, x0.xyz);
vec3 l = 1.0 - g;
vec3 i1 = min(g.xyz, l.zxy);
vec3 i2 = max(g.xyz, l.zxy);
vec3 x1 = x0 - i1 + C.xxx;
vec3 x2 = x0 - i2 + C.yyy;
vec3 x3 = x0 - D.yyy;
i = mod289(i);
vec4 p = permute(permute(permute(
i.z + vec4(0.0, i1.z, i2.z, 1.0))
+ i.y + vec4(0.0, i1.y, i2.y, 1.0))
+ i.x + vec4(0.0, i1.x, i2.x, 1.0));
float n_ = 0.142857142857;
vec3 ns = n_ * D.wyz - D.xzx;
vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
vec4 x_ = floor(j * ns.z);
vec4 y_ = floor(j - 7.0 * x_);
vec4 x = x_ *ns.x + ns.yyyy;
vec4 y = y_ *ns.x + ns.yyyy;
vec4 h = 1.0 - abs(x) - abs(y);
vec4 b0 = vec4(x.xy, y.xy);
vec4 b1 = vec4(x.zw, y.zw);
vec4 s0 = floor(b0)*2.0 + 1.0;
vec4 s1 = floor(b1)*2.0 + 1.0;
vec4 sh = -step(h, vec4(0.0));
vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
vec3 p0 = vec3(a0.xy, h.x);
vec3 p1 = vec3(a0.zw, h.y);
vec3 p2 = vec3(a1.xy, h.z);
vec3 p3 = vec3(a1.zw, h.w);
vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
p0 *= norm.x;
p1 *= norm.y;
p2 *= norm.z;
p3 *= norm.w;
vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
m = m * m;
return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
void main() {
vUv = uv;
float noise = snoise(position * 1.5 + uTime * 0.15);
float displacement = noise * 0.13;
vDisplacement = displacement;
vec3 newPosition = position + normal * displacement;
gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
}`;
const FS =`precision highp float;
varying vec2 vUv;
varying float vDisplacement;
void main() {
float intensity = 0.3 + vDisplacement * 2.0;
vec3 color = vec3(intensity);
float line = smoothstep(0.0, 0.02, abs(fract(vUv.x * 20.0) - 0.5));
line *= smoothstep(0.0, 0.02, abs(fract(vUv.y * 20.0) - 0.5));
float edge = 1.0 - smoothstep(0.3, 0.5, abs(vUv.y - 0.5));
color += vec3(0.06, 0.06, 0.12) * edge;
gl_FragColor = vec4(color * (1.0 - line * 0.5), 0.6);
}`;
function buildIcosahedron(radius, detail) {
const t = (1 + Math.sqrt(5)) / 2;
const baseV = [-1,t,0, 1,t,0, -1,-t,0, 1,-t,0, 0,-1,t, 0,1,t, 0,-1,-t, 0,1,-t, t,0,-1, t,0,1, -t,0,-1, -t,0,1];
const baseI = [0,11,5, 0,5,1, 0,1,7, 0,7,10, 0,10,11, 1,5,9, 5,11,4, 11,10,2, 10,7,6, 7,1,8, 3,9,4, 3,4,2, 3,2,6, 3,6,8, 3,8,9, 4,9,5, 2,4,11, 6,2,10, 8,6,7, 9,8,1];
const cols = detail + 1;
const triCount = 20 * cols * cols;
const vertCount = triCount * 3;
const pos = new Float32Array(vertCount * 3);
const norm = new Float32Array(vertCount * 3);
const uv = new Float32Array(vertCount * 2);
const idx = new Uint16Array(triCount * 6);
let vp = 0;
function lerp3(ax, ay, az, bx, by, bz, f) {
return [ax + (bx - ax) * f, ay + (by - ay) * f, az + (bz - az) * f];
}
function pushV(p) {
pos[vp] = p[0]; pos[vp + 1] = p[1]; pos[vp + 2] = p[2];
vp += 3;
}
for (let f = 0; f < baseI.length; f += 3) {
const ia = baseI[f] * 3, ib = baseI[f + 1] * 3, ic = baseI[f + 2] * 3;
const ax = baseV[ia], ay = baseV[ia + 1], az = baseV[ia + 2];
const bx = baseV[ib], by = baseV[ib + 1], bz = baseV[ib + 2];
const cx = baseV[ic], cy = baseV[ic + 1], cz = baseV[ic + 2];
const grid = new Array(cols + 1);
for (let i = 0; i <= cols; i++) {
const row = new Array(cols - i + 1);
const a = lerp3(ax, ay, az, cx, cy, cz, i / cols);
const b = lerp3(bx, by, bz, cx, cy, cz, i / cols);
const rows = cols - i;
for (let j = 0; j <= rows; j++) {
row[j] = (j === 0 && i === cols) ? a : lerp3(a[0], a[1], a[2], b[0], b[1], b[2], j / rows);
}
grid[i] = row;
}
for (let i = 0; i < cols; i++) {
const n = 2 * (cols - i) - 1;
for (let j = 0; j < n; j++) {
const k = j >> 1;
if ((j & 1) === 0) {
pushV(grid[i][k + 1]); pushV(grid[i + 1][k]); pushV(grid[i][k]);
} else {
pushV(grid[i][k + 1]); pushV(grid[i + 1][k + 1]); pushV(grid[i + 1][k]);
}
}
}
}
const TWO_PI = Math.PI * 2;
const azi = (x, z) => Math.atan2(z, -x);
for (let i = 0, u = 0; i < pos.length; i += 3, u += 2) {
const x = pos[i], y = pos[i + 1], z = pos[i + 2];
const inv = 1 / Math.hypot(x, y, z);
const nx = x * inv, ny = y * inv, nz = z * inv;
norm[i] = nx; norm[i + 1] = ny; norm[i + 2] = nz;
const px = nx * radius, py = ny * radius, pz = nz * radius;
pos[i] = px; pos[i + 1] = py; pos[i + 2] = pz;
uv[u] = azi(px, pz) / TWO_PI + 0.5;
uv[u + 1] = 1 - (Math.atan2(-py, Math.sqrt(px * px + pz * pz)) / Math.PI + 0.5);
}
function fixUV(uIdx, x, z, az) {
if (az < 0 && uv[uIdx] === 1) uv[uIdx] = 0;
if (x === 0 && z === 0) uv[uIdx] = az / TWO_PI + 0.5;
}
for (let i = 0, u = 0; i < pos.length; i += 9, u += 6) {
const mx = (pos[i] + pos[i + 3] + pos[i + 6]) / 3;
const mz = (pos[i + 2] + pos[i + 5] + pos[i + 8]) / 3;
const az = azi(mx, mz);
fixUV(u, pos[i], pos[i + 2], az);
fixUV(u + 2, pos[i + 3], pos[i + 5], az);
fixUV(u + 4, pos[i + 6], pos[i + 8], az);
const u0 = uv[u], u1 = uv[u + 2], u2 = uv[u + 4];
if (Math.max(u0, u1, u2) > 0.9 && Math.min(u0, u1, u2) < 0.1) {
if (u0 < 0.2) uv[u] += 1;
if (u1 < 0.2) uv[u + 2] += 1;
if (u2 < 0.2) uv[u + 4] += 1;
}
}
for (let v = 0, k = 0; v < vertCount; v += 3, k += 6) {
idx[k] = v; idx[k + 1] = v + 1;
idx[k + 2] = v + 1; idx[k + 3] = v + 2;
idx[k + 4] = v + 2; idx[k + 5] = v;
}
return { pos, norm, uv, idx };
}
function createEngine() {
const mq = global.matchMedia('(max-width: 1023px)');
let mobile = mq.matches;
const canvas = document.createElement('canvas');
canvas.style.cssText = 'display:block;width:100%;height:100%';
const glOpts = { alpha: true, antialias: false, depth: true, stencil: false, premultipliedAlpha: true, powerPreference: mobile ? 'low-power' : 'high-performance' };
const gl = canvas.getContext('webgl2', glOpts) || canvas.getContext('webgl', glOpts);
if (!gl) return null;
function compile(type, src) {
const sh = gl.createShader(type);
gl.shaderSource(sh, src);
gl.compileShader(sh);
return sh;
}
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(prog);
gl.useProgram(prog);
const aPos = gl.getAttribLocation(prog, 'position');
const aNorm = gl.getAttribLocation(prog, 'normal');
const aUv = gl.getAttribLocation(prog, 'uv');
const uProj = gl.getUniformLocation(prog, 'projectionMatrix');
const uMV = gl.getUniformLocation(prog, 'modelViewMatrix');
const uTimeLoc = gl.getUniformLocation(prog, 'uTime');
const bPos = gl.createBuffer();
const bNorm = gl.createBuffer();
const bUv = gl.createBuffer();
const bIdx = gl.createBuffer();
let indexCount = 0;
let builtDetail = -1;
function uploadGeo(detail) {
if (detail === builtDetail) return;
builtDetail = detail;
const g = buildIcosahedron(1.8, detail);
indexCount = g.idx.length;
gl.bindBuffer(gl.ARRAY_BUFFER, bPos);
gl.bufferData(gl.ARRAY_BUFFER, g.pos, gl.STATIC_DRAW);
gl.enableVertexAttribArray(aPos);
gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
gl.bindBuffer(gl.ARRAY_BUFFER, bNorm);
gl.bufferData(gl.ARRAY_BUFFER, g.norm, gl.STATIC_DRAW);
gl.enableVertexAttribArray(aNorm);
gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);
gl.bindBuffer(gl.ARRAY_BUFFER, bUv);
gl.bufferData(gl.ARRAY_BUFFER, g.uv, gl.STATIC_DRAW);
gl.enableVertexAttribArray(aUv);
gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW);
}
uploadGeo(mobile ? 12 : 24);
gl.enable(gl.DEPTH_TEST);
gl.depthFunc(gl.LEQUAL);
gl.depthMask(true);
gl.enable(gl.BLEND);
gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
gl.clearColor(0, 0, 0, 0);
const proj = new Float32Array(16);
const mv = new Float32Array(16);
mv[15] = 1;
let uTime = 0, rx = 0, ry = 0, rz = 0, px = 0, py = 0;
let host = null, evTarget = null, visible = true, raf = 0, lastTs = 0, ro = null, destroyed = false;
function resize() {
if (!host || destroyed) return;
const w = host.clientWidth || global.innerWidth;
const h = host.clientHeight || global.innerHeight;
if (!w || !h) return;
const dpr = mobile ? 1 : Math.min(global.devicePixelRatio || 1, 1.5);
const cw = Math.max(1, Math.round(w * dpr));
const ch = Math.max(1, Math.round(h * dpr));
if (canvas.width !== cw || canvas.height !== ch) {
canvas.width = cw;
canvas.height = ch;
}
gl.viewport(0, 0, cw, ch);
const f = 1 / Math.tan(Math.PI / 8);
const near = 0.1, far = 1000, nf = 1 / (near - far);
proj.fill(0);
proj[0] = f / (w / h);
proj[5] = f;
proj[10] = (far + near) * nf;
proj[11] = -1;
proj[14] = 2 * far * near * nf;
gl.uniformMatrix4fv(uProj, false, proj);
}
function draw() {
const a = Math.cos(rx), b = Math.sin(rx);
const c = Math.cos(ry), d = Math.sin(ry);
const e = Math.cos(rz), f = Math.sin(rz);
mv[0] = c * e;       mv[1] = a * f + b * d * e; mv[2] = b * f - a * d * e; mv[3] = 0;
mv[4] = -c * f;      mv[5] = a * e - b * d * f; mv[6] = b * e + a * d * f; mv[7] = 0;
mv[8] = d;           mv[9] = -b * c;            mv[10] = a * c;            mv[11] = 0;
mv[12] = 0;          mv[13] = 0;                mv[14] = mobile ? -5.8 : -5; mv[15] = 1;
gl.uniformMatrix4fv(uMV, false, mv);
gl.uniform1f(uTimeLoc, uTime);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
gl.drawElements(gl.LINES, indexCount, gl.UNSIGNED_SHORT, 0);
}
function step(ts) {
raf = 0;
if (!visible || document.hidden || destroyed || !canvas.isConnected) return;
const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.033) : 0;
lastTs = ts;
uTime += dt;
ry += 0.04 * dt;
rx += (0.18 * py - rx) * 0.04;
rz += (0.18 * px - rz) * 0.04;
draw();
raf = requestAnimationFrame(step);
}
function start() {
if (!raf && visible && !document.hidden && !destroyed && canvas.isConnected) {
lastTs = 0;
raf = requestAnimationFrame(step);
}
}
function stop() {
if (raf) { cancelAnimationFrame(raf); raf = 0; }
}
const onPtr = e => {
const el = evTarget || host;
if (!el) return;
const r = el.getBoundingClientRect();
if (!r.width || !r.height) return;
px = ((e.clientX - r.left) / r.width) * 2 - 1;
py = -((e.clientY - r.top) / r.height) * 2 + 1;
};
const onMq = () => {
mobile = mq.matches;
uploadGeo(mobile ? 12 : 24);
resize();
if (visible && !document.hidden) draw();
};
const onVis = () => { document.hidden ? stop() : start(); };
mq.addEventListener('change', onMq);
document.addEventListener('visibilitychange', onVis);
return {
canvas,
attach(nextHost, nextEvTarget, isVisible) {
if (destroyed) return;
if (evTarget && evTarget !== nextEvTarget) {
evTarget.removeEventListener('pointermove', onPtr);
}
if (ro) { ro.disconnect(); ro = null; }
host = nextHost;
evTarget = nextEvTarget || nextHost;
if (evTarget) evTarget.addEventListener('pointermove', onPtr, { passive: true });
if (host && canvas.parentNode !== host) {
host.appendChild(canvas);
}
if (host && 'ResizeObserver' in global) {
ro = new ResizeObserver(resize);
ro.observe(host);
}
visible = isVisible !== false;
resize();
draw();
visible ? start() : stop();
},
setVisible(v) {
visible = !!v;
visible ? start() : stop();
},
renderAt(t, _rx, _ry, _rz) {
stop();
uTime = t; rx = _rx || 0; ry = _ry || 0; rz = _rz || 0;
resize();
draw();
},
dispose() {
destroyed = true;
stop();
if (ro) { ro.disconnect(); ro = null; }
if (evTarget) { evTarget.removeEventListener('pointermove', onPtr); evTarget = null; }
mq.removeEventListener('change', onMq);
document.removeEventListener('visibilitychange', onVis);
if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
}
};
}
let shared = null;
global.__PortfolioSphereEngine = {
getOrCreate() {
if (!shared) shared = createEngine();
return shared;
},
release() {
if (shared) { shared.dispose(); shared = null; }
}
};
})(window);
"use strict";(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[722],{3722:(e,n,t)=>{t.r(n);t.d(n,{SentientSphere:()=>S});var o=t(5155),r=t(2115);function S({visible=true,eventSource}){const h=r.useRef(null),g=r.useRef(null);r.useEffect(()=>{const eng=window.__PortfolioSphereEngine&&window.__PortfolioSphereEngine.getOrCreate();if(!eng||!h.current)return;g.current=eng;const early=document.getElementById("portfolio-sphere-early");eng.attach(h.current,eventSource&&eventSource.current||null,visible);if(early&&early.parentNode)early.parentNode.removeChild(early);return()=>{window.__PortfolioSphereEngine&&window.__PortfolioSphereEngine.release();g.current=null}},[]);r.useEffect(()=>{g.current&&g.current.setVisible(visible)},[visible]);return(0,o.jsx)("div",{ref:h,className:"w-full my-0 h-full py-0",style:{position:"relative",width:"100%",height:"100%",overflow:"hidden"}})}}}] );
