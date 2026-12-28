/* BOOM RANGE: REIMAGINED — v2 gameplay: THE PROVING GROUND (floating in the void)
   Loaded by remake.js when START is pressed. RMK.game.start(ctx) / RMK.game.stop().
   Own renderer (ACES + soft shadows + hand-built cubemap reflections + optional motion-blur pass), a two-pass viewmodel,
   movement (walk / run / crouch / slide / jump / ledge grab / mantle), real projectiles, a choreographed reload,
   hologram projectors, a shader nebula + two planets, and zombies with verlet ragdolls, hit reactions, get-ups,
   hopping / crawling, headless walkers, neck grabs (choke / red mist / slam) and attacks that actually reach you. */
(() => {
'use strict';
const RMK = window.RMK, T = window.THREE;
const PI = Math.PI, TAU = PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), pick = a => a[(Math.random() * a.length) | 0];
const lerpAngle = (a, b, k) => { const d = ((b - a + PI) % TAU + TAU) % TAU - PI; return a + d * Math.min(1, k); };
const QKEY = 'boomrange.remake.g1';
const Q = { ultra: true, sens: 1, blur: true };
try { Object.assign(Q, JSON.parse(localStorage.getItem(QKEY) || '{}')); } catch (_) {}
const saveQ = () => { try { localStorage.setItem(QKEY, JSON.stringify(Q)); } catch (_) {} };

let G = null, L = null; // G = game state (null when off), L = the remake's audio studio

/* ================= 1 · procedural textures ================= */
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function fbm(n, base = 4, oct = 5) { // tileable value-noise fbm, 0..1
  const out = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const g = base << o, grid = new Float32Array(g * g); for (let i = 0; i < grid.length; i++) grid[i] = Math.random();
    for (let y = 0; y < n; y++) { const fy = y / n * g, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % g;
      for (let x = 0; x < n; x++) { const fx = x / n * g, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % g;
        const a = grid[y0 * g + x0], b = grid[y0 * g + x1], c = grid[y1 * g + x0], d = grid[y1 * g + x1], top = a + (b - a) * sx;
        out[y * n + x] += amp * (top + (c + (d - c) * sx - top) * sy); } }
    tot += amp; amp *= .5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
function mkTex(c, rep = 1, srgb = true) {
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep);
  if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = G ? G.aniso : 4; return t;
}
function colorCanvas(n, h, fn) { const c = cnv(n, n), g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const [r, gg, b] = fn(h[i], i % n, (i / n) | 0); im.data[i * 4] = r; im.data[i * 4 + 1] = gg; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c; }
function heightFromCanvas(c) { const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data, h = new Float32Array(n * n); for (let i = 0; i < n * n; i++) h[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765; return h; }
function normalCanvas(h, n, str) { const c = cnv(n, n), g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = h[y * n + (x - 1 + n) % n], r = h[y * n + (x + 1) % n], u = h[((y - 1 + n) % n) * n + x], d = h[((y + 1) % n) * n + x];
    const nx = (l - r) * str, ny = (d - u) * str, k = 1 / Math.hypot(nx, ny, 1), i = (y * n + x) * 4;
    im.data[i] = (nx * k * .5 + .5) * 255; im.data[i + 1] = (ny * k * .5 + .5) * 255; im.data[i + 2] = (k * .5 + .5) * 255; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c; }
function pbr(c, rep, str, o = {}) { // color canvas → {map, normalMap}
  const h = o.h || heightFromCanvas(c), n = c.width;
  return Object.assign({ map: mkTex(c, rep), normalMap: mkTex(normalCanvas(h, n, str), rep, false) }, o.extra || {});
}
function buildTextures() {
  const X = {};
  // polymer stipple + fabric
  { const n = 128, h = fbm(n, 32, 2), c = colorCanvas(n, h, v => { const s = lerp(22, 40, v) | 0; return [s, s, s + 2]; }); X.stipple = pbr(c, 2, 10, { h }); }
  { const n = 128, c = cnv(n, n), g = c.getContext('2d'); g.fillStyle = '#7d7d7d'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) { g.fillStyle = (x + y) % 4 ? '#6e6e6e' : '#8c8c8c'; g.fillRect(x, y, 2, 2); } X.fabric = pbr(c, 6, 3); }
  // zombie skin (veins, bruises) — tinted per palette
  { const n = 256, h = fbm(n, 6, 5), c = colorCanvas(n, h, v => { const s = lerp(150, 215, v) | 0; return [s, s, s]; }), g = c.getContext('2d');
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(70,60,110,${rnd(.15, .35)})`; g.lineWidth = rnd(.6, 1.4); g.beginPath(); let x = Math.random() * n, y = Math.random() * n; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rnd(-12, 12); y += rnd(-12, 12); g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 22; i++) { const x = Math.random() * n, y = Math.random() * n, r = rnd(6, 20), gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, `rgba(${pick(['90,40,70', '70,80,40', '110,30,30'])},.45)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    X.skin = pbr(c, 1, 2.5); }
  // torn, blood-stained cloth (tinted per palette)
  { const n = 256, h = fbm(n, 8, 4), c = colorCanvas(n, h, v => { const s = lerp(170, 235, v) | 0; return [s, s, s]; }), g = c.getContext('2d');
    for (let i = 0; i < 14; i++) { const x = Math.random() * n, y = Math.random() * n, r = rnd(8, 30); for (let k = 0; k < 8; k++) { g.fillStyle = `rgba(${rnd(90, 130) | 0},10,10,${rnd(.25, .5)})`; g.beginPath(); g.ellipse(x + rnd(-r, r) * .6, y + rnd(-r, r) * .6, rnd(2, r * .5), rnd(2, r * .4), rnd(0, PI), 0, TAU); g.fill(); } }
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(40,30,20,${rnd(.1, .3)})`; g.fillRect(Math.random() * n, Math.random() * n, rnd(4, 20), rnd(2, 6)); }
    X.cloth = pbr(c, 1, 2); }
  // sprites: puff, spark, flash star, blood splat, bullet hole, chain-link
  X.puff = mkTex((() => { const c = cnv(64, 64), g = c.getContext('2d'); for (let i = 0; i < 14; i++) { const x = 32 + rnd(-10, 10), y = 32 + rnd(-10, 10), r = rnd(10, 22), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); } return c; })());
  X.spark = mkTex((() => { const c = cnv(32, 32), g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(.25, 'rgba(255,200,90,.9)'); gr.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return c; })());
  X.flash = mkTex((() => { const c = cnv(128, 128), g = c.getContext('2d'); g.translate(64, 64); for (let i = 0; i < 9; i++) { g.rotate(TAU / 9 + rnd(-.2, .2)); const gr = g.createLinearGradient(0, 0, 60, 0); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(.4, 'rgba(255,190,80,.8)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -5); g.lineTo(rnd(40, 62), 0); g.lineTo(0, 5); g.fill(); }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(1, 'rgba(255,180,60,0)'); g.fillStyle = gr; g.fillRect(-64, -64, 128, 128); return c; })());
  X.splat = [0, 1, 2].map(() => { const c = cnv(128, 128), g = c.getContext('2d'); const col = () => `rgba(${rnd(80, 120) | 0},${rnd(4, 12) | 0},${rnd(4, 10) | 0},${rnd(.75, .95)})`;
    g.fillStyle = col(); g.beginPath(); g.arc(64, 64, rnd(18, 28), 0, TAU); g.fill(); for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), d = rnd(15, 58), r = rnd(1.5, 7) * (1 - d / 80); g.fillStyle = col(); g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, Math.max(1, r), 0, TAU); g.fill(); }
    const t = mkTex(c); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; });
  X.hole = (() => { const c = cnv(64, 64), g = c.getContext('2d'); let gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.22, 'rgba(15,12,10,1)'); gr.addColorStop(.35, 'rgba(40,34,28,.7)'); gr.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(20,16,12,.6)'; for (let i = 0; i < 7; i++) { const a = rnd(0, TAU); g.beginPath(); g.moveTo(32 + Math.cos(a) * 7, 32 + Math.sin(a) * 7); g.lineTo(32 + Math.cos(a) * rnd(14, 26), 32 + Math.sin(a) * rnd(14, 26)); g.stroke(); } const t = mkTex(c); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; })();
  X.target = (() => { const c = cnv(128, 128), g = c.getContext('2d'); [[60, '#f4efe4'], [48, '#1c1c1c'], [36, '#f4efe4'], [24, '#1c1c1c'], [12, '#d8342a']].forEach(([r, f]) => { g.fillStyle = f; g.beginPath(); g.arc(64, 64, r, 0, TAU); g.fill(); }); const t = mkTex(c); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; })();
  return X;
}

/* ================= 2 · audio: the training-grounds sound studio ================= */
const CURVES = {};
function curve(k) { if (CURVES[k]) return CURVES[k]; const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } return CURVES[k] = c; }
// filtered + optionally driven noise burst. o: {hp, lp, lp1, bp, q, drive, a, when, pan, wet}
function burst(dur, vol, o = {}) {
  const ac = L.audio(); if (!ac) return; const t = L.now() + (o.when || 0), s = ac.createBufferSource(); s.buffer = L.A.noise; let node = s;
  const filt = (type, f, f1) => { const b = ac.createBiquadFilter(); b.type = type; b.Q.value = o.q ?? .7; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); node.connect(b); node = b; };
  if (o.hp) filt('highpass', o.hp); if (o.bp) filt('bandpass', o.bp, o.bp1); if (o.lp) filt('lowpass', o.lp, o.lp1);
  if (o.drive) { const w = ac.createWaveShaper(); w.curve = curve(o.drive); node.connect(w); node = w; }
  const g = ac.createGain(), a = o.a || .002; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dur);
  node.connect(g); g.connect(L.vout(o)); s.start(t, Math.random() * 2); s.stop(t + a + dur + .05);
}
// a throat: saw + breath noise through formant filters and a soft clipper (zombies)
function voice(dur, vol, f0, f1, forms, o = {}) {
  const ac = L.audio(); if (!ac) return; const t = L.now() + (o.when || 0), s = ac.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = o.vib || rnd(4, 7); vg.gain.value = f0 * (o.vd || .05); vib.connect(vg); vg.connect(s.frequency);
  const n = ac.createBufferSource(); n.buffer = L.A.noise; const ng = ac.createGain(); ng.gain.value = o.breath ?? .6; n.connect(ng);
  const sh = ac.createWaveShaper(); sh.curve = curve(o.drive || 2.5); const out = ac.createGain();
  out.gain.setValueAtTime(.0001, t); out.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), t + (o.a || .07)); out.gain.setValueAtTime(Math.max(.0002, vol), t + dur * .55); out.gain.exponentialRampToValueAtTime(.0001, t + dur);
  forms.forEach(([f, q, gn]) => { const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = ac.createGain(); g.gain.value = gn; s.connect(bp); ng.connect(bp); bp.connect(g); g.connect(sh); });
  sh.connect(out); out.connect(L.vout(o)); [s, vib, n].forEach(x => { x.start(t, x === n ? Math.random() * 2 : 0); x.stop(t + dur + .1); });
}
const AU = {
  pan(p) { if (!G) return 0; const d = p.clone().sub(G.cam.position); const r = V3(Math.cos(G.pl.yaw), 0, -Math.sin(G.pl.yaw)); return clamp(d.normalize().dot(r), -1, 1) * .8; },
  vol(p) { if (!G) return 1; return 1 / (1 + p.distanceTo(G.cam.position) * .12); },
  shot() { // crack + driven blast + sub thump + slide clack + void tail with island echoes
    burst(.014, 1.1, { hp: 2500, wet: 0 }); burst(.17, 1.0, { lp: 6000, lp1: 320, drive: 7, wet: .1 }); burst(.06, .5, { bp: 1800, q: 1.2, drive: 4, wet: 0 });
    L.tone('sine', 170, 36, .3, 1.0, { wet: .03 }); L.tone('triangle', 520, 80, .07, .3, { wet: 0 });
    burst(.025, .3, { hp: 1800, lp: 4500, when: .03, wet: 0 }); L.modal(rnd(2700, 3100), [[1, .07, .5], [2.4, .045, .3]], .045, { when: .032, wet: .05 });
    burst(1.5, .15, { lp: 1100, lp1: 160, when: .04, wet: 1 }); burst(.6, .055, { lp: 1300, lp1: 260, when: .42, wet: 1, pan: -.6 }); burst(.6, .035, { lp: 1000, lp1: 220, when: .83, wet: 1, pan: .55 }); },
  dry() { L.tone('square', 2400, 1900, .015, .07, { wet: 0 }); burst(.02, .12, { hp: 2500, wet: 0 }); },
  magRel() { burst(.02, .25, { hp: 2200, wet: 0 }); L.modal(1900, [[1, .05, .4], [2.6, .03, .2]], .05, { wet: .05 }); },
  magFloor(p) { const v = AU.vol(p) * .9, pn = AU.pan(p); L.modal(rnd(900, 1200), [[1, .12, .5], [2.3, .08, .3], [3.9, .05, .2]], .06 * v, { pan: pn, wet: .2 }); burst(.05, .25 * v, { bp: 2200, q: 1, pan: pn, wet: .1 });
    L.modal(rnd(1100, 1400), [[1, .08, .4], [2.7, .05, .2]], .035 * v, { pan: pn, wet: .2, when: .16 }); },
  toss() { burst(.22, .09, { bp: 900, bp1: 2400, q: 2, wet: .05 }); },
  catchM() { burst(.05, .35, { lp: 900, wet: 0 }); L.tone('sine', 180, 90, .06, .2, { wet: 0 }); },
  magIn() { burst(.018, .45, { hp: 1500, lp: 5000, wet: 0 }); L.modal(1500, [[1, .06, .5], [2.2, .04, .3]], .06, { wet: .04 }); burst(.02, .5, { hp: 1200, wet: 0, when: .05 }); L.tone('sine', 240, 110, .07, .25, { wet: 0, when: .05 }); },
  smack() { burst(.04, .55, { lp: 1400, wet: 0 }); L.tone('sine', 150, 70, .09, .35, { wet: 0 }); burst(.015, .2, { hp: 3000, wet: 0, when: .005 }); },
  rackBack() { burst(.09, .3, { bp: 2600, q: 1.5, wet: .03 }); L.modal(2100, [[1, .04, .4]], .04, { wet: 0, when: .07 }); },
  rackFwd() { burst(.02, .6, { hp: 1400, lp: 6000, wet: .05 }); L.modal(1700, [[1, .08, .5], [2.5, .05, .3], [4.2, .03, .2]], .07, { wet: .08 }); L.tone('sine', 300, 140, .05, .25, { wet: 0 }); },
  slide() { AU.rackBack(); setTimeout(() => AU.rackFwd(), 90); },
  tink(p) { const v = AU.vol(p) * .5, f = rnd(3600, 4400); L.modal(f, [[1, .18, .5], [2.7, .09, .3], [4.1, .05, .2]], .05 * v, { pan: AU.pan(p), wet: .2 }); },
  step(run, side) { // boots on a steel deck: heel thump, deck ring, grit
    const pn = side ? .18 : -.18, v = run ? 1.25 : 1; L.tone('sine', rnd(85, 105), 45, .07, .22 * v, { wet: 0, pan: pn }); burst(.045, .14 * v, { bp: rnd(1700, 2300), q: 1.4, wet: .03, pan: pn });
    L.modal(rnd(380, 460), [[1, .12, .3], [2.76, .06, .15]], .022 * v, { pan: pn, wet: .1 }); if (run) burst(.03, .05, { hp: 4000, wet: 0, pan: pn, when: .02 }); },
  land() { L.tone('sine', 110, 40, .16, .55, { wet: 0 }); burst(.12, .35, { lp: 1200, wet: .05 }); L.modal(330, [[1, .3, .4], [2.6, .18, .2]], .05, { wet: .2 }); },
  slideS() { burst(.7, .2, { bp: 1300, bp1: 600, q: .8, wet: .08 }); burst(.5, .06, { hp: 4500, wet: 0 }); },
  grabLedge() { burst(.05, .3, { lp: 1600, wet: 0 }); L.tone('sine', 200, 120, .05, .15, { wet: 0 }); },
  mantle() { burst(.18, .16, { lp: 900, wet: .05 }); L.tone('sine', 140, 90, .1, .18, { wet: 0, when: .1 }); },
  flesh(p, big) { const v = AU.vol(p), pn = AU.pan(p); burst(.11, .6 * v, { lp: 1300, lp1: 250, q: 3, drive: 2, pan: pn, wet: .08 }); L.tone('sine', 140, 55, .1, .38 * v, { pan: pn, wet: 0 });
    burst(.2, .2 * v, { bp: 700, bp1: 300, q: 4, pan: pn, wet: .15, when: .03 }); if (big) { burst(.02, .5 * v, { hp: 2500, pan: pn, wet: 0 }); L.modal(rnd(600, 800), [[1, .05, .5], [3.1, .03, .3]], .06 * v, { pan: pn, wet: .05 }); } },
  sever(p) { const v = AU.vol(p), pn = AU.pan(p); for (let i = 0; i < 4; i++) burst(.02, .45 * v, { hp: 1800, lp: 6000, pan: pn, wet: 0, when: i * .018 }); // bone crunch
    burst(.35, .55 * v, { bp: 900, bp1: 200, q: 2.5, drive: 3, pan: pn, wet: .2, when: .04 }); L.tone('sine', 180, 50, .15, .3 * v, { pan: pn, wet: 0 }); },
  mist(p) { const v = AU.vol(p), pn = AU.pan(p); burst(.04, 1.0 * v, { hp: 800, drive: 6, pan: pn, wet: .1 }); burst(.6, .7 * v, { lp: 1800, lp1: 120, q: 2, drive: 4, pan: pn, wet: .3 }); L.tone('sine', 120, 30, .4, .7, { wet: .1 }); },
  hitTick(kill, head) { L.tone('sine', head ? 3000 : 2300, head ? 2900 : 2200, .035, .07, { wet: 0 }); if (kill) L.tone('sine', 1500, 900, .14, .08, { wet: .1, when: .03 }); },
  groan(p, k = 1) { const v = AU.vol(p) * k, pn = AU.pan(p), f = rnd(70, 110), d = rnd(.9, 1.7), o = rnd(.85, 1.15); voice(d, .22 * v, f, f * rnd(.65, .85), [[480 * o, 6, 1], [900 * o, 8, .5], [2400 * o, 10, .15]], { pan: pn, wet: .35, a: .2, breath: .9 }); },
  snarl(p) { const v = AU.vol(p), pn = AU.pan(p), f = rnd(140, 190); voice(.55, .32 * v, f, f * 1.4, [[700, 5, 1], [1300, 7, .6], [2900, 9, .3]], { pan: pn, wet: .2, a: .04, drive: 5, breath: 1.3, vib: 18, vd: .12 }); },
  gurgle(p) { const v = AU.vol(p), pn = AU.pan(p); voice(.4, .18 * v, rnd(90, 120), 70, [[350, 5, 1], [800, 7, .5]], { pan: pn, wet: .1, a: .03, breath: 1.6, vib: 22, vd: .2 }); },
  whoosh(p) { burst(.18, .2 * AU.vol(p), { bp: 600, bp1: 1800, q: 1.4, pan: AU.pan(p), wet: .05 }); },
  bite() { burst(.05, .7, { lp: 2200, drive: 3, wet: 0 }); for (let i = 0; i < 3; i++) burst(.015, .35, { hp: 2000, wet: 0, when: .02 + i * .02 }); burst(.3, .35, { bp: 500, bp1: 200, q: 3, wet: .1, when: .05 }); },
  punchHit() { L.tone('sine', 120, 45, .12, .7, { wet: 0 }); burst(.06, .6, { lp: 900, drive: 3, wet: 0 }); },
  hurt() { L.tone('sine', 110, 45, .22, .55, { wet: 0 }); burst(.12, .3, { lp: 500, wet: 0 }); L.tone('sine', 1000, 990, .35, .012, { wet: 0, when: .05 }); },
  ding(p, big) { const v = AU.vol(p) * 1.6, f = big ? rnd(700, 820) : rnd(1100, 1400); L.modal(f, [[1, 1.4, .6], [2.76, .8, .35], [5.4, .4, .2], [8.9, .2, .12]], .12 * v, { pan: AU.pan(p), wet: .5 }); burst(.01, .3 * v, { hp: 3000, wet: 0 }); },
  thud(p, s) { const v = AU.vol(p); burst(.2, s * v, { lp: 700, lp1: 120, pan: AU.pan(p), wet: .1 }); L.tone('sine', 90, 40, .12, s * v * .6, { pan: AU.pan(p), wet: 0 }); },
  ric(p) { const v = AU.vol(p); L.tone('sine', rnd(2600, 3800), rnd(700, 1200), .4, .06 * v, { pan: AU.pan(p), wet: .45 }); },
  impact(p, surf) { const v = AU.vol(p), pn = AU.pan(p);
    if (surf === 'metal') { burst(.012, .5 * v, { hp: 2500, pan: pn, wet: 0 }); L.modal(rnd(1400, 2400), [[1, .3, .5], [2.3, .16, .3], [3.7, .08, .2]], .07 * v, { pan: pn, wet: .25 }); }
    else if (surf === 'burlap') { burst(.06, .45 * v, { lp: 1800, pan: pn, wet: .05 }); L.tone('sine', 130, 70, .06, .2 * v, { pan: pn, wet: 0 }); }
    else { burst(.012, .45 * v, { hp: 2000, pan: pn, wet: 0 }); burst(.08, .35 * v, { bp: 1600, q: 1, pan: pn, wet: .15 }); L.modal(rnd(500, 700), [[1, .15, .4]], .03 * v, { pan: pn, wet: .2 }); } },
  button() { L.tone('square', 800, 600, .05, .08, { wet: 0 }); L.tone('sine', 1200, 1200, .12, .06, { when: .06 }); },
  slamBtn() { L.tone('sine', 120, 50, .15, .7, { wet: 0 }); burst(.05, .5, { lp: 1500, drive: 3, wet: .05 }); L.modal(900, [[1, .2, .5], [2.4, .1, .3]], .06, { wet: .2 }); },
  slam(p) { L.tone('sine', 90, 28, .6, 1.0, { wet: .1 }); burst(.4, .9, { lp: 1500, lp1: 90, drive: 5, wet: .25 }); for (let i = 0; i < 5; i++) burst(.02, .4, { hp: 1500, wet: 0, when: .01 + i * .015 }); burst(1.2, .12, { lp: 600, lp1: 100, wet: 1, when: .1 }); },
  squawk() { if (RMK._lib.SFX && RMK._lib.SFX.cluck) RMK._lib.SFX.cluck(); L.tone('square', 900, 1500, .12, .06, { wet: .2, when: .05 }); },
  portal() { L.tone('sawtooth', 50, 220, .7, .06, { wet: .5 }); burst(.8, .25, { bp: 300, bp1: 2600, q: 3, wet: .6 }); L.tone('sine', 880, 110, .55, .05, { wet: .6, when: .1 }); voice(.9, .12, 70, 55, [[400, 4, 1], [800, 6, .5]], { wet: .7, a: .2, when: .15 }); },
  chime() { [880, 1108, 1318, 1760].forEach((f, i) => L.tone('sine', f, f, .5, .07, { when: i * .07, wet: .5 })); },
  jingle() { // the lose screen: a sad little descending tune
    [[523, 0], [494, .28], [466, .56], [440, .84]].forEach(([f, w]) => { L.tone('triangle', f, f, .3, .1, { when: w, wet: .4 }); L.tone('sine', f / 2, f / 2, .32, .06, { when: w, wet: .3 }); });
    L.tone('triangle', 415, 400, 1.2, .1, { when: 1.15, wet: .6, a: .02 }); L.tone('sine', 207, 200, 1.3, .07, { when: 1.15, wet: .6 }); L.tone('sine', 104, 98, 1.5, .1, { when: 1.15, wet: .5 }); },
  quick() { [1318, 1568, 2093].forEach((f, i) => L.tone('sine', f, f, .35, .07, { when: i * .05, wet: .5 })); },
};
// ambience: the hum of the void (drone + slow wind + distant whale-like calls)
function ambientStart() {
  const ac = L.A.ac; if (!ac || G.amb) return; const out = ac.createGain(); out.gain.value = .06; out.connect(L.A.sfx); const nodes = [];
  [[55, 0], [55.35, 0], [82.6, 0], [110.2, 0]].forEach(([f], i) => { const o = ac.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f; const g = ac.createGain(); g.gain.value = [.5, .5, .18, .12][i]; o.connect(g); g.connect(out); o.start(); nodes.push(o); });
  const src = ac.createBufferSource(); src.buffer = L.A.noise; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.value = 380; const wg = ac.createGain(); wg.gain.value = .7;
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .07; lg.gain.value = 220; lfo.connect(lg); lg.connect(f.frequency); src.connect(f); f.connect(wg); wg.connect(out); src.start(); lfo.start(); nodes.push(src, lfo);
  G.amb = { nodes, out };
}
function ambientStop() { if (!G || !G.amb) return; try { G.amb.nodes.forEach(n => n.stop()); G.amb.out.disconnect(); } catch (_) {} G.amb = null; }
function voidCalls(dt) { G.birdT -= dt; if (G.birdT > 0) return; G.birdT = rnd(9, 18); const pn = rnd(-.9, .9);
  if (Math.random() < .5) { const f = rnd(160, 240); L.tone('sine', f, f * rnd(.6, .8), rnd(2, 3.5), .02, { pan: pn, wet: 1, a: .8 }); L.tone('sine', f * 1.5, f * 1.1, rnd(1.5, 2.5), .008, { pan: pn, wet: 1, a: .6, when: .3 }); }
  else { const f = rnd(2000, 3200); for (let i = 0; i < 5; i++) L.tone('sine', f * (1 + i * .12), f * (1 + i * .12), .5, .006, { when: i * .09, pan: pn, wet: 1 }); } }

/* ================= 3 · world ================= */
const MS = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: .8, metalness: 0 }, o));
function mesh(geo, mat, p, parent, o = {}) {
  const m = new T.Mesh(geo, mat); if (p) m.position.set(p[0], p[1], p[2]); if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]); if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]);
  m.castShadow = o.cast !== false; m.receiveShadow = true; (parent || G.scene).add(m); return m;
}
function solid(m, surf, pad = 0) { m.updateWorldMatrix(true, true); const b = new T.Box3().setFromObject(m); if (pad) b.expandByScalar(pad); G.sol.push(b); if (surf) shootable(m, surf); return b; }
function shootable(m, surf) { m.traverse(o => { if (o.isMesh) { o.userData.kind = o.userData.kind || 'static'; o.userData.surf = surf; G.stat.push(o); } }); }
function boxGeo(w, h, d) { return new T.BoxGeometry(w, h, d); }
function uvScale(geo, sx, sy) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); return geo; }
const hsh = (x, y, z) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return v - Math.floor(v); };
const PH = 30; // platform half-size: step off and you fall into the void
function onPlat(x, z) { if (G && G.zones) return !!zoneAt(x, z); return Math.abs(x) < PH && Math.abs(z) < PH; }
const ADD = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
function stripeTex(a, b, n = 64) { const c = cnv(n, n / 4), g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, n, n / 4); g.fillStyle = b; for (let x = -n; x < n * 2; x += n / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + n / 8, 0); g.lineTo(x + n / 8 - n / 4, n / 4); g.lineTo(x - n / 4, n / 4); g.fill(); } return mkTex(c); }
function scanTex() { const c = cnv(8, 64), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 64);
  g.fillStyle = 'rgba(0,0,0,.55)'; for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 8, 2); const t = mkTex(c); t.wrapS = T.ClampToEdgeWrapping; return t; }
const GLSL_NOISE = `float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
 float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
 float fb(vec3 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.07+vec3(1.7,9.2,3.1); a*=.5; } return s; }`;
function buildSky() {
  const sunDir = G.sunDir = V3(.35, .85, .4).normalize();
  G.scene.background = new T.Color(0x05070c); G.scene.fog = new T.FogExp2(0x06080d, .0062);
  // 🌌 a real nebula: a shader sky-dome (fbm gas, dust lanes, glowing cores), cyan + magenta
  G.neb = new T.Mesh(new T.SphereGeometry(2400, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; uniform float t; ${GLSL_NOISE}
     void main(){ vec3 d = normalize(vD); vec3 N = normalize(vec3(.35, .9, -.25));
      float band = exp(-pow(dot(d, N) / .42, 2.));
      vec3 p = d * 2.4 + vec3(0., t * .003, 0.); float w = fb(p * 1.3 + fb(p * 2.) * 1.6);
      float gas = smoothstep(.3, .72, w) * band; float lanes = smoothstep(.42, .62, fb(p * 4.3 + 7.));
      float hue = fb(p * .9 + 3.); vec3 cA = vec3(.05, .55, .7), cB = vec3(.55, .12, .6), cC = vec3(.9, .45, .25);
      vec3 col = mix(cA, cB, smoothstep(.35, .65, hue)); col = mix(col, cC, smoothstep(.62, .8, fb(p * 1.7 + 11.)) * .5);
      float core = pow(smoothstep(.55, .95, w), 3.) * band;
      vec3 c = vec3(.006, .008, .014) + col * gas * (1.25 * mix(.3, 1., lanes)) + vec3(.8, .9, 1.) * core * .6 + col * band * .06;
      c += vec3(.02, .05, .07) * pow(max(0., 1. - abs(d.y)), 6.) * .6;
      gl_FragColor = vec4(c, 1.); }` }));
  G.neb.renderOrder = -10; G.neb.frustumCulled = false; G.scene.add(G.neb);
  // stars + drifting dust
  { const n = 3200, pos = new Float32Array(n * 3), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(1700, 2200)); pos.set([v.x, v.y, v.z], i * 3); const k = rnd(.5, 1); col.set(pick([[k, k, k], [k * .7, k * .85, k], [k, k * .85, k * .7]]), i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); const st = new T.Points(g, new T.PointsMaterial({ vertexColors: true, size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: .9, depthWrite: false })); st.renderOrder = -9; st.frustumCulled = false; G.scene.add(st); G.stars = st; }
  { const n = 400, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([rnd(-45, 45), rnd(-8, 14), rnd(-45, 45)], i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    G.dust = new T.Points(g, new T.PointsMaterial({ color: 0x7fdcff, size: .05, transparent: true, opacity: .55, depthWrite: false })); G.scene.add(G.dust); }
  // reflections: a hand-built cubemap of the void (cyan horizon glow) — PMREM's float targets go black on some GPUs
  const skyC = (x, y, z) => { const mx = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), zen = [.015, .02, .04], hor = [.06, .2, .26], gnd = [.01, .012, .02];
    let c = y > 0 ? mx(hor, zen, Math.pow(y, .5)) : mx(hor, gnd, Math.pow(-y, .5)); const sd = Math.max(1e-4, x * sunDir.x + y * sunDir.y + z * sunDir.z);
    return c.map((v, i) => v + [.9, .95, 1][i] * Math.pow(sd, 60) * 1.4); };
  const N = 32, faces = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]].map(f => {
    const c = cnv(N, N), g = c.getContext('2d'), im = g.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = f((i + .5) / N * 2 - 1, (j + .5) / N * 2 - 1), l = Math.hypot(...d), col = skyC(d[0] / l, d[1] / l, d[2] / l), k = (j * N + i) * 4;
      for (let q = 0; q < 3; q++) im.data[k + q] = clamp(Math.pow(col[q], 1 / 2.2), 0, 1) * 255; im.data[k + 3] = 255; }
    g.putImageData(im, 0, 0); return c; });
  G.env = new T.CubeTexture(faces); G.env.encoding = T.sRGBEncoding; G.env.needsUpdate = true;
  G.scene.environment = G.env; G.vmScene.environment = G.env;
  buildPlanets();
}
/* 🪐 planet BOOM RANGE in the distance + your HOME PLANET far below the platform */
function atmo(r, col, pow = 3, k = 1.1) { return new T.Mesh(new T.SphereGeometry(r, 64, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: { c: { value: new T.Color(col) } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: `uniform vec3 c; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - max(0., dot(vN, vV)), ${pow.toFixed(1)}); gl_FragColor = vec4(c * f * ${k.toFixed(2)}, 1.); }` })); }
function buildPlanets() {
  const n = 512;
  // home: oceans, continents, ice caps, clouds
  { const h = fbm(n, 4, 6), c = colorCanvas(n, h, (v, x, y) => { const lat = Math.abs(y / n - .5) * 2; if (lat > .86 - v * .12) return [230, 238, 245];
      if (v < .5) { const k = v / .5; return [lerp(8, 30, k), lerp(28, 90, k), lerp(70, 150, k)]; } if (v < .53) return [194, 178, 128];
      const k = (v - .53) / .47; return v > .72 ? [lerp(110, 150, k), lerp(100, 140, k), lerp(90, 130, k)] : [lerp(50, 120, k) * (1 - lat * .3), lerp(110, 95, k), lerp(40, 60, k)]; });
    const cl = fbm(n, 6, 5), cc = cnv(n, n), cg = cc.getContext('2d'), im = cg.createImageData(n, n); for (let i = 0; i < n * n; i++) { const a = clamp((cl[i] - .58) * 3.2, 0, .7); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = a * 255; } cg.putImageData(im, 0, 0);
    const g = new T.Group(); g.position.set(120, -1380, -180); g.rotation.set(PI / 2 - .3, 0, .4); G.scene.add(g);
    const pm = MS({ map: mkTex(c), color: 0x8c8c8c, roughness: .75, metalness: 0, fog: false, emissive: 0x0a1830, emissiveIntensity: .25 }); pm.map.repeat.set(1, 1);
    const pl = new T.Mesh(new T.SphereGeometry(900, 96, 64), pm); g.add(pl);
    const clouds = new T.Mesh(new T.SphereGeometry(908, 96, 64), MS({ map: mkTex(cc), transparent: true, depthWrite: false, fog: false, roughness: 1 })); g.add(clouds);
    g.add(atmo(960, 0x4aa8ff, 2.6, 1.3)); G.home = { g, pl, clouds }; }
  // planet BOOM RANGE: black volcanic crust, glowing lava cracks, a cyan orbital ring
  { const h = fbm(n, 8, 5), cr = fbm(n, 16, 3), c = colorCanvas(n, h, (v, x, y) => { const k = cr[y * n + x]; const crack = Math.abs(k - .5) < .025 ? 1 : 0; return crack ? [255, 110, 30] : [lerp(30, 70, v), lerp(22, 44, v), lerp(20, 34, v)]; });
    const e = colorCanvas(n, cr, v => Math.abs(v - .5) < .025 ? [255, 90, 20] : Math.abs(v - .5) < .05 ? [90, 20, 0] : [0, 0, 0]);
    const g = new T.Group(); g.position.set(-760, 300, -1150); G.scene.add(g);
    const pl = new T.Mesh(new T.SphereGeometry(170, 64, 48), MS({ map: mkTex(c), emissiveMap: mkTex(e), emissive: 0xffffff, emissiveIntensity: 1.3, roughness: .9, fog: false })); g.add(pl);
    g.add(atmo(182, 0xff6a2a, 2.2, 1.2));
    const rc = cnv(256, 8), rg = rc.getContext('2d'); for (let x = 0; x < 256; x++) { const a = (Math.sin(x * .3) * .3 + .5) * (x > 20 && x < 236 ? 1 : 0) * (Math.random() * .4 + .6); rg.fillStyle = `rgba(80,230,255,${a * .55})`; rg.fillRect(x, 0, 1, 8); }
    const rt = mkTex(rc); rt.wrapS = T.ClampToEdgeWrapping; const rgeo = new T.RingGeometry(220, 330, 96, 1), uv = rgeo.attributes.uv, pp = rgeo.attributes.position; for (let i = 0; i < uv.count; i++) { const r = Math.hypot(pp.getX(i), pp.getY(i)); uv.setXY(i, (r - 220) / 110, .5); }
    const ring = new T.Mesh(rgeo, new T.MeshBasicMaterial({ map: rt, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false, blending: T.AdditiveBlending })); ring.rotation.set(PI / 2 - .35, .2, 0); g.add(ring);
    // its name, floating beside it
    const lc = cnv(1024, 128), lg = lc.getContext('2d'); lg.font = 'italic 900 72px Saira, Russo One, sans-serif'; lg.fillStyle = '#ffb36a'; lg.shadowColor = '#ff6a2a'; lg.shadowBlur = 18; lg.textAlign = 'center'; lg.fillText('PLANET BOOM RANGE', 512, 92);
    const lab = new T.Sprite(new T.SpriteMaterial({ map: mkTex(lc), transparent: true, fog: false, depthWrite: false, opacity: .85 })); lab.scale.set(340, 42, 1); lab.position.set(0, 230, 0); g.add(lab);
    G.br = { g, pl, ring }; }
  [G.home.g, G.br.g].forEach(g => g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } }));
}
function buildPlatform() {
  // floor: dark steel panels with seams + a glowing cyan grid (Boom Range!)
  const n = 512, h = fbm(n, 8, 5), c = colorCanvas(n, h, v => { const s = lerp(20, 36, v) | 0; return [s, s + 2, s + 5]; }), g = c.getContext('2d'), hm = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) hm[i] = h[i] * .3;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { [i * n + k, k * n + i].forEach(q => hm[q] = 0); }
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, n, 3); g.fillRect(0, 0, 3, n); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 3, n, 1); g.fillRect(3, 0, 1, n);
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(160,190,210,.06)'; g.beginPath(); g.arc(rnd(40, n - 40), rnd(40, n - 40), rnd(20, 60), 0, TAU); g.fill(); }
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(150,170,190,${rnd(.03, .08)})`; g.lineWidth = 1; g.beginPath(); const x = rnd(0, n), y = rnd(0, n); g.moveTo(x, y); g.lineTo(x + rnd(-40, 40), y + rnd(-6, 6)); g.stroke(); } // scuffs
  [[24, 24], [n - 24, 24], [24, n - 24], [n - 24, n - 24]].forEach(([x, y]) => { g.fillStyle = '#0c0e12'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); g.fillStyle = '#5a6068'; g.beginPath(); g.arc(x - 1, y - 1, 3.5, 0, TAU); g.fill(); });
  const e = cnv(n, n), eg = e.getContext('2d'); eg.fillStyle = '#000'; eg.fillRect(0, 0, n, n); eg.fillStyle = '#37e6ff'; eg.fillRect(0, 0, n, 2); eg.fillRect(0, 0, 2, n); eg.fillStyle = 'rgba(55,230,255,.25)'; eg.fillRect(n / 2, 0, 1, n); eg.fillRect(0, n / 2, n, 1);
  const geo = new T.PlaneGeometry(PH * 2, PH * 2); geo.rotateX(-PI / 2); uvScale(geo, PH / 2, PH / 2);
  const fm = MS({ map: mkTex(c), normalMap: mkTex(normalCanvas(hm, n, 4), 1, false), emissiveMap: mkTex(e), emissive: 0xffffff, emissiveIntensity: 1.5, roughness: .58, metalness: .35, envMapIntensity: .35 });
  const fl = mesh(geo, fm, [0, 0, 0], null, { cast: false }); fl.userData.kind = 'static'; fl.userData.surf = 'floor'; G.stat.push(fl); G.floorM = fm;
  // hazard stripes along the drop
  { const st = MS({ map: stripeTex('#f2c230', '#15171a'), roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }); st.map.repeat.set(PH * 2 / .9, 1);
    [[0, PH - .22, 0], [0, -PH + .22, PI], [PH - .22, 0, -PI / 2], [-PH + .22, 0, PI / 2]].forEach(([x, z, r]) => { const m = mesh(new T.PlaneGeometry(PH * 2 - .9, .36), st, [x, .006, z], null, { r: [-PI / 2, 0, r], cast: false }); void m; }); }
  // the slab, its glowing rims, thrusters underneath and a jagged rock root hanging into the void
  const side = MS({ color: 0x1a1d22, metalness: .7, roughness: .5 }); mesh(boxGeo(PH * 2, 1.4, PH * 2), side, [0, -.71, 0], null, { cast: false });
  const glow = new T.MeshBasicMaterial({ color: 0x37e6ff }); [[0, PH, PH * 2 + .1, .06], [0, -PH, PH * 2 + .1, .06]].forEach(([x, z, w, d]) => { mesh(boxGeo(w, .06, d), glow, [x, -.05, z], null, { cast: false }); mesh(boxGeo(d, .06, w), glow, [z, -.05, x], null, { cast: false }); });
  [[0, PH], [0, -PH]].forEach(([x, z]) => { mesh(boxGeo(PH * 2 + .1, .04, .04), glow, [x, -1.4, z], null, { cast: false }); mesh(boxGeo(.04, .04, PH * 2 + .1), glow, [z, -1.4, x], null, { cast: false }); });
  for (let i = -PH + 3; i < PH; i += 6) [[i, PH + .01, 0], [i, -PH - .01, PI], [PH + .01, i, PI / 2], [-PH - .01, i, -PI / 2]].forEach(([x, z, r]) => mesh(boxGeo(1.6, .5, .05), MS({ color: 0x0e1014, emissive: 0x37e6ff, emissiveIntensity: .25, metalness: .8, roughness: .4 }), [x, -.7, z], null, { r: [0, r, 0], cast: false }));
  G.thr = []; const noz = MS({ color: 0x2a2e35, metalness: .85, roughness: .35 }); [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.1], [0, 1.1], [-1.1, 0], [1.1, 0]].forEach(([a, b]) => {
    const x = a * (PH - 6), z = b * (PH - 6), gT = new T.Group(); gT.position.set(x, -1.4, z); G.scene.add(gT); mesh(new T.CylinderGeometry(1.1, 1.4, .8, 16), noz, [0, -.4, 0], gT, { cast: false }); mesh(new T.CylinderGeometry(.75, 1.05, .9, 16, 1, true), MS({ color: 0x15171b, metalness: .9, roughness: .3, side: T.DoubleSide }), [0, -1.2, 0], gT, { cast: false });
    const f1 = mesh(new T.ConeGeometry(.8, 5, 16, 1, true), ADD(0x37c8ff, .45), [0, -4.1, 0], gT, { r: [PI, 0, 0], cast: false }), f2 = mesh(new T.ConeGeometry(.45, 3, 12, 1, true), ADD(0xd8f6ff, .6), [0, -3.1, 0], gT, { r: [PI, 0, 0], cast: false });
    G.thr.push({ f1, f2, ph: rnd(0, TAU) }); });
  const rg = new T.ConeGeometry(PH * .98, 46, 9, 6), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const y = rp.getY(i); if (y < 22) { const j = .8 + hsh(rp.getX(i), y, rp.getZ(i)) * .3; rp.setX(i, rp.getX(i) * j); rp.setZ(i, rp.getZ(i) * j); rp.setY(i, y + (hsh(y, rp.getX(i), 1) - .5) * 4); } }
  rg.computeVertexNormals(); mesh(rg, MS({ color: 0x2a2624, roughness: 1, flatShading: true }), [0, -25, 0], null, { r: [PI, PI / 9, 0], cast: false });
  const vein = new T.MeshBasicMaterial({ color: 0x1fa8c8 }); for (let i = 0; i < 14; i++) { const a = rnd(0, TAU), y = rnd(-30, -6), r = (y + 48) / 46 * PH * .92; mesh(boxGeo(rnd(.15, .3), rnd(3, 8), .2), vein, [Math.cos(a) * r, y, Math.sin(a) * r], null, { r: [rnd(-.3, .3), -a, rnd(-.3, .3)], cast: false }); }
  // corner pylons with blinking beacons
  G.beacons = []; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const x = a * (PH - .5), z = b * (PH - .5); const p = mesh(new T.CylinderGeometry(.09, .14, 1.5, 8), MS({ color: 0x23272e, metalness: .8, roughness: .4 }), [x, .75, z]); solid(p, 'metal');
    const bc = mesh(new T.SphereGeometry(.1, 12, 8), new T.MeshBasicMaterial({ color: 0xff2a1a }), [x, 1.56, z], null, { cast: false }); G.beacons.push(bc); });
  buildIsles(); buildVolcano();
}
/* floating islands: layered strata rock, crystal clusters, ruins, orbiting pebbles */
function buildIsles() {
  G.isles = []; const strata = [[.2, .18, .17], [.3, .26, .22], [.17, .16, .16], [.36, .3, .25], [.24, .21, .2]];
  const capM = MS({ color: 0x2a3038, metalness: .3, roughness: .75, flatShading: true }), crysM = MS({ color: 0x0b4250, emissive: 0x37e6ff, emissiveIntensity: 1.4, roughness: .2, metalness: .1, transparent: true, opacity: .92 });
  const ruinM = MS({ color: 0x3b3f46, roughness: .85, flatShading: true }), rockM = MS({ vertexColors: true, roughness: 1, flatShading: true }), glow = new T.MeshBasicMaterial({ color: 0x37e6ff });
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rnd(-.2, .2), r = G.ctx && !(G.ctx.level > 0) ? rnd(200, 300) : rnd(70, 150), gI = new T.Group(); gI.position.set(Math.cos(a) * r, rnd(-25, 25), Math.sin(a) * r); gI.rotation.y = rnd(0, TAU); G.scene.add(gI); const s = rnd(4.5, 11);
    const hgt = s * rnd(1.8, 2.6), geo = new T.ConeGeometry(s, hgt, 11, 9); geo.rotateX(PI); geo.translate(0, -hgt / 2, 0); const p = geo.attributes.position, cols = [];
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), top = y > -.01; if (!top) { const hx = hsh(p.getX(k), y, p.getZ(k)), j = (.72 + hx * .46) * (1 + Math.sin(y * 1.7) * .08); p.setX(k, p.getX(k) * j); p.setZ(k, p.getZ(k) * j); p.setY(k, y + (hsh(y, p.getZ(k), 3) - .5) * s * .05); }
      const band = strata[Math.abs(Math.floor(y * .9 + Math.sin(p.getX(k) * .3) * .6)) % strata.length], sh = top ? 1.15 : 1 + y / hgt * .35; cols.push(band[0] * sh, band[1] * sh, band[2] * sh); }
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals(); mesh(geo, rockM, [0, 0, 0], gI, { cast: false });
    mesh(new T.CylinderGeometry(s * 1.04, s * .98, .5, 11), capM, [0, -.2, 0], gI, { cast: false }); mesh(new T.TorusGeometry(s * 1.03, .05, 6, 44), glow, [0, .05, 0], gI, { r: [PI / 2, 0, 0], cast: false });
    const nc = 3 + (Math.random() * 4 | 0); for (let k = 0; k < nc; k++) { const ca = rnd(0, TAU), cr = rnd(.2, .8) * s, cs = rnd(.3, .9) * Math.sqrt(s / 6); const cl = new T.Group(); cl.position.set(Math.cos(ca) * cr, 0, Math.sin(ca) * cr); gI.add(cl);
      for (let q = 0; q < 3; q++) mesh(new T.OctahedronGeometry(cs * rnd(.5, 1), 0), crysM, [rnd(-.3, .3) * cs, cs * rnd(.6, 1.2), rnd(-.3, .3) * cs], cl, { s: [.45, 1.6, .45], r: [rnd(-.4, .4), rnd(0, TAU), rnd(-.4, .4)], cast: false }); }
    for (let k = 0; k < 2; k++) { const ca = rnd(0, TAU); mesh(new T.OctahedronGeometry(rnd(.5, 1.1), 0), crysM, [Math.cos(ca) * s * .5, -hgt * rnd(.3, .6), Math.sin(ca) * s * .5], gI, { s: [.5, 1.8, .5], r: [PI + rnd(-.5, .5), 0, rnd(-.5, .5)], cast: false }); }
    if (i % 2 === 0) { const np = 2 + (Math.random() * 3 | 0); for (let k = 0; k < np; k++) { const ca = k / np * TAU + rnd(-.3, .3), pr = s * .62, ph2 = rnd(1, 4); mesh(new T.CylinderGeometry(.35, .42, ph2, 8), ruinM, [Math.cos(ca) * pr, ph2 / 2, Math.sin(ca) * pr], gI, { r: [rnd(-.06, .06), 0, rnd(-.06, .06)], cast: false });
        if (Math.random() < .5) mesh(boxGeo(1, .3, 1), ruinM, [Math.cos(ca) * pr, ph2 + .15, Math.sin(ca) * pr], gI, { cast: false }); }
      mesh(boxGeo(2.4, .4, .6), ruinM, [rnd(-1, 1), .2, rnd(-1, 1)], gI, { r: [0, rnd(0, PI), .15], cast: false }); }
    const peb = []; for (let k = 0; k < 3; k++) { const pg = new T.Group(); gI.add(pg); const pm = mesh(new T.DodecahedronGeometry(rnd(.3, .8), 0), rockM, [s * rnd(1.2, 1.6), -hgt * rnd(.1, .5), 0], pg, { cast: false }); pm.geometry.setAttribute('color', new T.Float32BufferAttribute(new Array(pm.geometry.attributes.position.count * 3).fill(.25), 3)); pg.rotation.y = rnd(0, TAU); peb.push({ g: pg, w: rnd(.1, .3) * (Math.random() < .5 ? -1 : 1) }); }
    G.isles.push({ g: gI, y0: gI.position.y, ph: rnd(0, TAU), peb }); }
}
function buildVolcano() {
  const gV = new T.Group(); gV.position.set(-140, -10, -230); G.scene.add(gV); const rock = MS({ color: 0x37322e, roughness: 1, flatShading: true });
  mesh(new T.DodecahedronGeometry(30, 1), rock, [0, -20, 0], gV, { s: [1.3, .8, 1.3], cast: false });
  const cg = new T.CylinderGeometry(7, 28, 42, 22, 6, true), cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) { const y = cp.getY(i); if (y < 20) { const j = .9 + hsh(cp.getX(i), y, cp.getZ(i)) * .2; cp.setX(i, cp.getX(i) * j); cp.setZ(i, cp.getZ(i) * j); } } cg.computeVertexNormals();
  mesh(cg, MS({ color: 0x231b18, roughness: 1, flatShading: true, side: T.DoubleSide }), [0, 18, 0], gV, { cast: false });
  mesh(new T.CircleGeometry(7.2, 20), new T.MeshBasicMaterial({ color: 0xff5a14 }), [0, 38.5, 0], gV, { r: [-PI / 2, 0, 0], cast: false });
  const lava = new T.MeshBasicMaterial({ color: 0xff6a1a }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd(-.3, .3), sg = new T.Group(); sg.rotation.y = a; gV.add(sg); const len = rnd(14, 34); mesh(boxGeo(rnd(.6, 1.4), len, .3), lava, [0, 38 - len * .447, 7.8 + len * .2236], sg, { r: [-.4636, 0, 0], cast: false }); }
  const halo = new T.Sprite(new T.SpriteMaterial({ map: G.X.spark, color: 0xff7a2a, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(36); halo.position.set(0, 42, 0); gV.add(halo);
  G.volc = gV; G.smoke = []; for (let i = 0; i < 12; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: G.X.puff, color: 0x3a3634, transparent: true, opacity: .5, depthWrite: false })); sp.userData.t = i / 12; G.scene.add(sp); G.smoke.push(sp); }
  G.embers = []; for (let i = 0; i < 24; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: G.X.spark, color: 0xffa040, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); sp.userData = { t: Math.random(), a: rnd(0, TAU), r: rnd(0, 6), h: rnd(20, 50) }; G.scene.add(sp); G.embers.push(sp); }
}
function coverBlock(x, z, w, h, d, yaw = 0) { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; G.scene.add(g);
  const b = mesh(boxGeo(w, h - .06, d), MS({ color: 0x20242b, metalness: .65, roughness: .4 }), [0, (h - .06) / 2, 0], g); const glow = new T.MeshBasicMaterial({ color: 0x37e6ff });
  mesh(boxGeo(w + .05, .06, d + .05), MS({ color: 0x3a404a, metalness: .8, roughness: .3 }), [0, h - .03, 0], g); mesh(boxGeo(w + .012, .03, d + .012), MS({ color: 0x0a2830, emissive: 0x37e6ff, emissiveIntensity: .6 }), [0, h * .45, 0], g, { cast: false });
  mesh(boxGeo(w + .03, .08, d + .03), MS({ color: 0x15181c, metalness: .5, roughness: .6 }), [0, .04, 0], g, { cast: false });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => mesh(boxGeo(.045, h, .045), glow, [sx * w / 2, h / 2, sz * d / 2], g, { cast: false })); mesh(boxGeo(w + .02, .04, .04), glow, [0, h, d / 2], g, { cast: false }); mesh(boxGeo(w + .02, .04, .04), glow, [0, h, -d / 2], g, { cast: false });
  [-1, 1].forEach(s => [-1, 1].forEach(t2 => mesh(new T.CylinderGeometry(.018, .018, .01, 8), MS({ color: 0x8a929c, metalness: 1, roughness: .3 }), [s * (w / 2 - .08), h * .8, t2 * (d / 2 + .003)], g, { r: [PI / 2, 0, 0], cast: false })));
  const bb = solid(b, 'metal'); bb.max.y = h; return b; }
/* the info board: a hologram, beamed up from a floor projector */
function scoreboard() { const c = cnv(512, 320), m = new T.MeshBasicMaterial({ map: mkTex(c), transparent: true, opacity: .92, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
  const gB = new T.Group(); gB.position.set(-9, 0, 13); gB.rotation.y = .55; G.scene.add(gB);
  const b = mesh(new T.PlaneGeometry(2.6, 1.6), m, [0, 2.6, 0], gB, { cast: false }); G.board = { c, t: m.map, m: b };
  const steel = MS({ color: 0x23272e, metalness: .8, roughness: .35 }); const ped = mesh(new T.CylinderGeometry(.3, .42, .26, 6), steel, [0, .13, .6], gB); solid(ped, 'metal');
  mesh(new T.CylinderGeometry(.16, .2, .12, 16), MS({ color: 0x14171b, metalness: .9, roughness: .2 }), [0, .32, .6], gB); const lens = mesh(new T.SphereGeometry(.09, 16, 10), new T.MeshBasicMaterial({ color: 0x9ff4ff }), [0, .38, .6], gB, { cast: false });
  mesh(new T.TorusGeometry(.42, .02, 6, 6), new T.MeshBasicMaterial({ color: 0x37e6ff }), [0, .27, .6], gB, { r: [PI / 2, 0, 0], cast: false });
  const L0 = [0, .4, .6], C = [[-1.3, 1.8, 0], [1.3, 1.8, 0], [1.3, 3.4, 0], [-1.3, 3.4, 0]], pos = [], col = [];
  for (let i = 0; i < 4; i++) { const a = C[i], b2 = C[(i + 1) % 4]; pos.push(...L0, ...a, ...b2); col.push(.9, 1, 1, .05, .25, .3, .05, .25, .3); }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const fan = new T.Mesh(fg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); gB.add(fan);
  G.boardFx = { lens, fan, m }; }
function drawBoard() { if (!G.board) return; const S = G.stats, g = G.board.c.getContext('2d'); g.clearRect(0, 0, 512, 320);
  g.fillStyle = 'rgba(10,60,80,.55)'; g.fillRect(0, 0, 512, 320); g.strokeStyle = '#5ff0ff'; g.lineWidth = 3; g.strokeRect(3, 3, 506, 314); g.fillStyle = 'rgba(95,240,255,.9)'; g.fillRect(0, 0, 512, 54);
  g.fillStyle = '#04202a'; g.font = 'bold 34px Russo One, sans-serif'; g.fillText('BOOM RANGE', 20, 40); g.font = '16px Chakra Petch, monospace'; g.fillText('PROVING GROUND · HOLO-BOARD', 270, 34);
  const acc = S.shots ? Math.round(S.hits / S.shots * 100) : 0; [['SHOTS', S.shots], ['HITS', S.hits], ['ACCURACY', acc + '%'], ['HEADSHOTS', S.heads], ['ZOMBIES DOWN', S.kills], ['LIMBS OFF', S.limbs], ['VOIDED', S.voided], ['SLAMS', S.slams]].forEach(([k, v], i) => {
    const x = i % 2 ? 270 : 20, y = 92 + (i >> 1) * 58; g.fillStyle = '#7fe6f5'; g.font = '19px Chakra Petch, monospace'; g.fillText(k, x, y); g.fillStyle = '#e8fdff'; g.font = 'bold 26px Chakra Petch, monospace'; g.fillText(String(v), x, y + 28); });
  g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < 320; y += 3) g.fillRect(0, y, 512, 1);
  G.board.t.needsUpdate = true; }
function consolePad() { const g = new T.Group(); g.position.set(5.5, 0, 16.8); g.rotation.y = -.5; G.scene.add(g);
  const body = MS({ color: 0x22262d, roughness: .4, metalness: .7 }), red = MS({ color: 0xd8231c, roughness: .35, emissive: 0x500000 });
  const b = mesh(new T.CylinderGeometry(.28, .36, 1.0, 8), body, [0, .5, 0], g); solid(b, 'metal'); mesh(new T.TorusGeometry(.3, .02, 6, 24), new T.MeshBasicMaterial({ color: 0xff3b30 }), [0, .9, 0], g, { r: [PI / 2, 0, 0], cast: false });
  const st = MS({ map: stripeTex('#f2c230', '#15171a'), roughness: .6 }); st.map.repeat.set(6, 1); mesh(new T.CylinderGeometry(.62, .66, .06, 24), st, [0, .03, 0], g, { cast: false }); mesh(new T.CylinderGeometry(.5, .5, .065, 24), body, [0, .035, 0], g, { cast: false });
  [-1, 1].forEach(s => mesh(boxGeo(.03, .7, .03), new T.MeshBasicMaterial({ color: 0xff3b30 }), [s * .3, .45, .05], g, { cast: false }));
  const c = cnv(256, 128), sg = c.getContext('2d'); sg.fillStyle = 'rgba(30,4,4,.85)'; sg.fillRect(0, 0, 256, 128); sg.strokeStyle = '#ff3b30'; sg.lineWidth = 3; sg.strokeRect(2, 2, 252, 124); sg.fillStyle = '#ff6a5a'; sg.font = 'bold 26px Chakra Petch, monospace'; sg.fillText('ZOMBIE PORTAL', 18, 46); sg.font = '20px Chakra Petch, monospace'; sg.fillText('STATUS · ARMED', 18, 82); sg.fillText('PRESS [E]', 18, 112);
  mesh(new T.PlaneGeometry(.6, .3), new T.MeshBasicMaterial({ map: mkTex(c), transparent: true, side: T.DoubleSide }), [0, 1.45, 0], g, { cast: false }); mesh(boxGeo(.03, .42, .03), body, [0, 1.2, -.02], g);
  const btn = mesh(new T.CylinderGeometry(.08, .09, .06, 20), red, [0, 1.03, 0], g); mesh(new T.CylinderGeometry(.12, .12, .03, 20), body, [0, 1.0, 0], g);
  const lid = new T.Group(); lid.position.set(0, 1.02, -.12); lid.rotation.x = -1.9; g.add(lid); mesh(boxGeo(.24, .1, .24), MS({ color: 0xffb0a0, transparent: true, opacity: .25, roughness: .05, metalness: .1, depthWrite: false }), [0, .05, .12], lid, { cast: false });
  G.btn = btn; G.consoleP = V3(5.5, 0, 16.8); }
function portal(px = 17, pz = -12, py = -.7) { const g = new T.Group(); g.position.set(px, 0, pz); g.rotation.y = py; G.scene.add(g); const P = G.portal = { g, x: px, z: pz };
  const steel = MS({ color: 0x1c1f25, metalness: .7, roughness: .45 }); mesh(new T.CylinderGeometry(2.3, 2.5, .16, 40), steel, [0, .08, 0], g);
  mesh(new T.TorusGeometry(2.2, .02, 6, 60), new T.MeshBasicMaterial({ color: 0xff3b30 }), [0, .17, 0], g, { r: [PI / 2, 0, 0], cast: false });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; mesh(boxGeo(.35, .03, .1), new T.MeshBasicMaterial({ color: 0xff4a30 }), [Math.cos(a) * 1.9, .17, Math.sin(a) * 1.9], g, { r: [0, -a, 0], cast: false }); }
  const ring = mesh(new T.TorusGeometry(1.75, .13, 12, 60), MS({ color: 0x2a0806, emissive: 0xff2a1a, emissiveIntensity: 1.6, metalness: .5, roughness: .3 }), [0, 2, 0], g); shootable(ring, 'metal');
  mesh(new T.TorusGeometry(1.98, .07, 8, 60), steel, [0, 2, 0], g); P.runes = new T.Group(); P.runes.position.y = 2; g.add(P.runes);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; mesh(boxGeo(.16, .26, .16), MS({ color: 0x1a0404, emissive: 0xff3020, emissiveIntensity: .9, metalness: .6, roughness: .4 }), [Math.cos(a) * 2.12, Math.sin(a) * 2.12, 0], P.runes, { r: [0, 0, a], cast: false }); }
  [-1, 1].forEach(s => { const py = mesh(new T.CylinderGeometry(.14, .22, 4.2, 8), steel, [s * 2.7, 2.1, 0], g); solid(py, 'metal'); mesh(new T.SphereGeometry(.2, 12, 8), new T.MeshBasicMaterial({ color: 0xff4a30 }), [s * 2.7, 4.3, 0], g, { cast: false }); mesh(boxGeo(.6, .08, .08), steel, [s * 2.35, 2, 0], g); });
  const sw = cnv(128, 128), sg = sw.getContext('2d'); sg.translate(64, 64); for (let i = 0; i < 60; i++) { sg.rotate(.35); const gr = sg.createLinearGradient(0, 0, 60, 0); gr.addColorStop(0, 'rgba(255,80,40,.0)'); gr.addColorStop(.5, 'rgba(255,60,30,.25)'); gr.addColorStop(1, 'rgba(120,0,0,0)'); sg.strokeStyle = gr; sg.lineWidth = 3; sg.beginPath(); sg.arc(0, 0, 10 + i * .8, 0, 1.2); sg.stroke(); }
  const tex = mkTex(sw); tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping; const dm = () => new T.MeshBasicMaterial({ map: tex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  mesh(new T.CircleGeometry(1.64, 40), new T.MeshBasicMaterial({ color: 0x120202, side: T.DoubleSide }), [0, 2, -.02], g, { cast: false });
  P.disc = mesh(new T.CircleGeometry(1.65, 40), dm(), [0, 2, 0], g, { cast: false }); P.disc2 = mesh(new T.CircleGeometry(1.4, 40), dm(), [0, 2, .02], g, { cast: false }); P.disc2.material.color.setHex(0xff9070);
  P.light = new T.PointLight(0xff3020, 2.2, 14, 2); P.light.position.set(0, 2, .6); g.add(P.light); }
/* ---- training dummies on hologram projectors + steel ---- */
function makeDummy(x, z, yaw = 0) {
  const X = G.X, g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; G.scene.add(g);
  const steel = MS({ color: 0x23272e, metalness: .8, roughness: .35 }), bur = MS({ color: 0xdcdcd6, roughness: .55, metalness: .05 }), glow = new T.MeshBasicMaterial({ color: 0x37e6ff });
  // projector: hex pedestal, lens, rotating rings, animated scanline beam
  mesh(new T.CylinderGeometry(.34, .42, .12, 6), steel, [0, .06, 0], g); mesh(new T.CylinderGeometry(.24, .28, .05, 24), MS({ color: 0x14171b, metalness: .9, roughness: .2 }), [0, .145, 0], g);
  mesh(new T.CircleGeometry(.15, 24), new T.MeshBasicMaterial({ color: 0x9ff4ff }), [0, .172, 0], g, { r: [-PI / 2, 0, 0], cast: false }); mesh(new T.TorusGeometry(.38, .012, 6, 6), glow, [0, .121, 0], g, { r: [PI / 2, 0, 0], cast: false });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6; mesh(boxGeo(.05, .03, .02), glow, [Math.cos(a) * .37, .06, Math.sin(a) * .37], g, { r: [0, -a + PI / 2, 0], cast: false }); }
  const bm = new T.MeshBasicMaterial({ map: G.scanT, color: 0x5ff0ff, transparent: true, opacity: .4, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const beam = mesh(new T.CylinderGeometry(.27, .14, .3, 24, 1, true), bm, [0, .32, 0], g, { cast: false });
  const r1 = mesh(new T.TorusGeometry(.22, .008, 4, 32), ADD(0x5ff0ff, .8), [0, .3, 0], g, { r: [PI / 2, 0, 0], cast: false }), r2 = mesh(new T.TorusGeometry(.26, .006, 4, 32), ADD(0x5ff0ff, .5), [0, .4, 0], g, { r: [PI / 2, 0, 0], cast: false });
  const piv = new T.Group(); piv.position.y = .44; g.add(piv);
  const d = { g, piv, ax: 0, az: 0, vx: 0, vz: 0, meshes: [], ph: rnd(0, TAU), beam, r1, r2 };
  const tag = (m, part) => { m.userData.kind = 'dummy'; m.userData.ref = d; m.userData.surf = 'burlap'; m.userData.part = part; d.meshes.push(m); return m; };
  const prof = [[.0, 0], [.16, .02], [.2, .15], [.21, .35], [.24, .5], [.22, .6], [.12, .68], [.06, .7]].map(([r, y]) => new T.Vector2(r, y));
  tag(mesh(new T.LatheGeometry(prof, 20), bur, [0, .62, 0], piv), 'body'); mesh(new T.CylinderGeometry(.1, .14, .12, 16), steel, [0, .6, 0], piv);
  tag(mesh(new T.CylinderGeometry(.06, .06, .58, 10), bur, [0, 1.17, 0], piv, { r: [0, 0, PI / 2] }), 'body'); [-1, 1].forEach(s => tag(mesh(new T.SphereGeometry(.07, 12, 8), bur, [s * .3, 1.17, 0], piv), 'body'));
  tag(mesh(new T.CylinderGeometry(.045, .05, .1, 10), bur, [0, 1.36, 0], piv), 'head');
  tag(mesh(new T.SphereGeometry(.13, 18, 14), bur, [0, 1.48, 0], piv, { s: [1, 1.12, 1] }), 'head');
  tag(mesh(new T.CircleGeometry(.15, 28), MS({ map: X.target, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 1.0, .225], piv, { cast: false }), 'body');
  const face = cnv(64, 64), fg = face.getContext('2d'); fg.strokeStyle = '#2a2a2a'; fg.lineWidth = 4; [[18, 24], [42, 24]].forEach(([x2, y]) => { fg.beginPath(); fg.moveTo(x2 - 5, y - 5); fg.lineTo(x2 + 5, y + 5); fg.moveTo(x2 + 5, y - 5); fg.lineTo(x2 - 5, y + 5); fg.stroke(); }); fg.beginPath(); fg.arc(32, 40, 10, .2, PI - .2); fg.stroke();
  const ft = mkTex(face); ft.wrapS = ft.wrapT = T.ClampToEdgeWrapping; tag(mesh(new T.PlaneGeometry(.16, .16), MS({ map: ft, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 1.49, .128], piv, { cast: false }), 'head');
  [-1, 1].forEach(s => tag(mesh(new T.CircleGeometry(.04, 16), MS({ map: G.quadT, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 }), [s * .131, 1.48, 0], piv, { r: [0, s * PI / 2, 0], cast: false }), 'head')); // crash-test markers
  G.sol.push(new T.Box3(V3(x - .35, 0, z - .35), V3(x + .35, 2, z + .35))); G.dummies.push(d); return d;
}
function dummyTick(d, dt, t) { const k = 60, c = 5; d.vx += (-k * d.ax - c * d.vx) * dt; d.vz += (-k * d.az - c * d.vz) * dt; d.ax += d.vx * dt; d.az += d.vz * dt; d.piv.rotation.x = d.ax; d.piv.rotation.z = d.az; d.ph += dt * 1.6; d.piv.position.y = .44 + Math.sin(d.ph) * .03;
  d.r1.rotation.z += dt * 1.5; d.r2.rotation.z -= dt * 1; d.r1.position.y = .22 + ((t * .35 + d.ph) % 1) * .22; d.beam.material.opacity = .32 + Math.sin(t * 13 + d.ph) * .04 + (Math.random() < .01 ? -.25 : 0); }
function makePlate(x, z, kind) {
  const st = MS({ color: 0x2a2c2f, metalness: .7, roughness: .5 }), paint = MS({ color: 0xeeeeea, metalness: .3, roughness: .55 });
  const g = new T.Group(); g.position.set(x, 0, z); G.scene.add(g);
  [-.55, .55].forEach(s => { mesh(new T.CylinderGeometry(.04, .045, 2.2, 8), st, [s, 1.1, 0], g); mesh(boxGeo(.12, .05, .6), st, [s, .025, 0], g); [-1, 1].forEach(q => mesh(boxGeo(.03, .5, .03), st, [s, .22, q * .14], g, { r: [q * .5, 0, 0] })); });
  mesh(new T.CylinderGeometry(.035, .035, 1.2, 8), st, [0, 2.15, 0], g, { r: [0, 0, PI / 2] });
  const hinge = new T.Group(); hinge.position.y = 2.15; g.add(hinge); const link = new T.TorusGeometry(.016, .004, 4, 10);
  [-.12, .12].forEach(s => { for (let i = 0; i < 9; i++) mesh(link, st, [s, -.03 - i * .052, 0], hinge, { r: [0, i % 2 ? PI / 2 : 0, 0], cast: false }); });
  const geo = kind === 'round' ? new T.CylinderGeometry(.25, .25, .025, 32) : new T.BoxGeometry(.45, .025, .6); const p = mesh(geo, paint, [0, kind === 'round' ? -.75 : -.8, 0], hinge, { r: [PI / 2, 0, 0] });
  p.userData.kind = 'plate'; const pl = { hinge, a: 0, v: 0, mesh: p, big: kind !== 'round', lastHit: -99 }; p.userData.ref = pl; G.plates.push(pl); G.stat.push(p);
}
/* ---- Gary, range safety officer (classic form; gear only) ---- */
function makeGary() {
  if (typeof window.makeChicken !== 'function') return null;
  const O = new T.Group(), g = window.makeChicken(false); g.position.y = .29; O.add(g); O.scale.setScalar(1.7);
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.userData.kind = 'gary'; } });
  const muff = new T.Group(); muff.position.set(0, .2 + .29, .22); O.add(muff); const red = MS({ color: 0xc8231b, roughness: .5 }), blk = MS({ color: 0x1a1a1a, roughness: .7 });
  const band = new T.Mesh(new T.TorusGeometry(.135, .014, 8, 20, PI), blk); band.position.y = .02; band.rotation.y = PI / 2; muff.add(band);
  [-1, 1].forEach(s => { const c = new T.Mesh(new T.CylinderGeometry(.055, .055, .045, 16), red); c.rotation.z = PI / 2; c.position.set(s * .135, .0, 0); muff.add(c); const pad = new T.Mesh(new T.CylinderGeometry(.05, .05, .012, 16), blk); pad.rotation.z = PI / 2; pad.position.set(s * .11, 0, 0); muff.add(pad);
    const lt = new T.Mesh(new T.SphereGeometry(.008, 8, 6), new T.MeshBasicMaterial({ color: 0x37e6ff })); lt.position.set(s * .16, .01, 0); muff.add(lt); });
  const mic = new T.Mesh(new T.CylinderGeometry(.004, .004, .1, 6), blk); mic.rotation.set(PI / 2, 0, -.3); mic.position.set(-.14, -.03, .05); muff.add(mic); const mb = new T.Mesh(new T.SphereGeometry(.012, 8, 6), blk); mb.position.set(-.12, -.035, .1); muff.add(mb);
  muff.traverse(m => { if (m.isMesh) { m.userData.kind = 'gary'; m.userData.own = true; } });
  O.position.set(-7, 0, 18); G.scene.add(O);
  const meshes = []; O.traverse(m => { if (m.isMesh) meshes.push(m); });
  return { O, g, L: g.children, meshes, x: -7, z: 18, tx: -6, tz: 17.5, yaw: 0, mode: 'walk', mt: 0, ph: 0, glare: 0 };
}

function garyTick(dt, t) { const R = G.gary; if (!R) return; R.mt -= dt; const P = G.pl.p;
  if (R.mode === 'walk') { const dx = R.tx - R.x, dz = R.tz - R.z, d = Math.hypot(dx, dz); if (d < .2) { R.mode = 'idle'; R.mt = rnd(1.5, 4); } else { R.yaw = lerpAngle(R.yaw, Math.atan2(dx, dz), dt * 6); R.x += Math.sin(R.yaw) * dt * 1.1; R.z += Math.cos(R.yaw) * dt * 1.1; R.ph += dt * 12; } }
  else if (R.mode === 'idle' && R.mt <= 0) { if (R.home) { R.tx = R.home.x + rnd(-R.home.r, R.home.r); R.tz = R.home.z + rnd(-R.home.r, R.home.r); } else { R.tx = rnd(-9, -4.5); R.tz = rnd(16, 20); } R.mode = 'walk'; }
  else if (R.mode === 'glare') { R.yaw = lerpAngle(R.yaw, Math.atan2(P.x - R.x, P.z - R.z), dt * 10); if (R.mt <= 0) R.mode = 'idle'; }
  R.O.position.set(R.x, R.mode === 'glare' ? Math.abs(Math.sin(t * 14)) * .08 : 0, R.z); R.O.rotation.y = R.yaw;
  if (R.L[6]) { R.L[6].rotation.x = R.mode === 'walk' ? Math.sin(R.ph) * .5 : 0; R.L[7].rotation.x = R.mode === 'walk' ? -Math.sin(R.ph) * .5 : 0; }
  R.g.rotation.x = R.mode === 'idle' ? Math.max(0, Math.sin(t * 3)) * .35 : 0; }

/* ================= 4 · particles + decals ================= */
function fxInit() {
  // blood droplets (instanced)
  const N = 700, bm = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), MS({ color: 0x4e0604, roughness: .25, metalness: .1 }), N); bm.frustumCulled = false; bm.castShadow = false; G.scene.add(bm);
  G.blood = { m: bm, n: N, i: 0, p: new Float32Array(N * 3), v: new Float32Array(N * 3), s: new Float32Array(N), life: new Float32Array(N) };
  const z = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) bm.setMatrixAt(i, z);
  // sprites (smoke, dust, mist, sparks)
  G.spr = []; for (let i = 0; i < 160; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: G.X.puff, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; G.scene.add(s); G.spr.push({ s, life: 0 }); } G.sprI = 0;
  // decals
  G.dec = []; G.decI = 0; const dg = new T.PlaneGeometry(1, 1);
  G.holeM = MS({ map: G.X.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 1 });
  G.splatM = G.X.splat.map(t => MS({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: .3, metalness: .1 }));
  for (let i = 0; i < 140; i++) { const m = new T.Mesh(dg, G.holeM); m.visible = false; m.receiveShadow = true; G.scene.add(m); G.dec.push(m); }
  // wounds share one material
  G.woundM = MS({ color: 0x4a0606, roughness: .35, emissive: 0x1a0000 }); G.boneM = MS({ color: 0xe8dcc4, roughness: .6 }); G.goreM = MS({ color: 0x7a0c0c, roughness: .3, emissive: 0x200000 });
  // casings
  G.cas = []; const cg = new T.CylinderGeometry(.0048, .0048, .019, 8), cm = MS({ color: 0xc8a24a, metalness: 1, roughness: .28 });
  for (let i = 0; i < 40; i++) { const m = new T.Mesh(cg, cm); m.visible = false; m.castShadow = true; G.scene.add(m); G.cas.push({ m, v: V3(), w: V3(), b: 0, t: 0 }); } G.casI = 0;
  // tracer
  G.tracer = new T.Mesh(new T.CylinderGeometry(.006, .006, 1, 5, 1, true), new T.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); G.tracer.visible = false; G.scene.add(G.tracer);
  // world muzzle light
  G.mLight = new T.PointLight(0xffb05a, 0, 9, 2); G.scene.add(G.mLight);
}
function bloodBurst(p, dir, n, sp = 3) { const B = G.blood; for (let k = 0; k < n; k++) { const i = B.i = (B.i + 1) % B.n; B.p[i * 3] = p.x; B.p[i * 3 + 1] = p.y; B.p[i * 3 + 2] = p.z;
  B.v[i * 3] = dir.x * sp * rnd(.3, 1) + rnd(-1, 1) * sp * .45; B.v[i * 3 + 1] = dir.y * sp * rnd(.3, 1) + rnd(-.3, 1.4) * sp * .45; B.v[i * 3 + 2] = dir.z * sp * rnd(.3, 1) + rnd(-1, 1) * sp * .45; B.s[i] = rnd(.004, .012); B.life[i] = rnd(.8, 1.6); } }
function bloodTick(dt) { const B = G.blood, m = new T.Matrix4(), z = new T.Matrix4().makeScale(0, 0, 0); let any = false;
  for (let i = 0; i < B.n; i++) { if (B.life[i] <= 0) continue; any = true; B.life[i] -= dt; B.v[i * 3 + 1] -= 9.8 * dt; B.p[i * 3] += B.v[i * 3] * dt; B.p[i * 3 + 1] += B.v[i * 3 + 1] * dt; B.p[i * 3 + 2] += B.v[i * 3 + 2] * dt;
    if (B.p[i * 3 + 1] < .01 && (B.p[i * 3 + 1] < -20 || onPlat(B.p[i * 3], B.p[i * 3 + 2]))) { if (B.p[i * 3 + 1] > -1) { if (Math.random() < .06) decal(V3(B.p[i * 3], .012, B.p[i * 3 + 2]), V3(0, 1, 0), rnd(.1, .26), 'blood'); } B.life[i] = 0; }
    if (B.life[i] <= 0) { B.m.setMatrixAt(i, z); continue; } const s = B.s[i]; m.makeScale(s, s * 1.4, s); m.setPosition(B.p[i * 3], B.p[i * 3 + 1], B.p[i * 3 + 2]); B.m.setMatrixAt(i, m); }
  if (any || B.dirty) { B.m.instanceMatrix.needsUpdate = true; B.dirty = any; } }
function puff(p, o = {}) { const S = G.spr[G.sprI = (G.sprI + 1) % G.spr.length]; S.s.visible = true; S.s.position.copy(p); S.life = S.max = o.life || 1.2; S.v = (o.v || V3(0, .4, 0)).clone(); S.g = o.g || 0;
  S.s0 = o.s0 || .2; S.s1 = o.s1 || .8; S.o = o.o ?? .5; S.s.material.map = o.spark ? G.X.spark : G.X.puff; S.s.material.blending = o.spark ? T.AdditiveBlending : T.NormalBlending; S.s.material.color.setHex(o.c ?? 0xbcb4a6); S.s.material.rotation = rnd(0, TAU); S.s.material.needsUpdate = true; }
function sprTick(dt) { G.spr.forEach(S => { if (!S.s.visible) return; S.life -= dt; if (S.life <= 0) { S.s.visible = false; return; } const k = 1 - S.life / S.max; S.v.y -= S.g * dt; S.v.multiplyScalar(1 - dt * (S.g ? .2 : 1.5)); S.s.position.addScaledVector(S.v, dt); S.s.scale.setScalar(lerp(S.s0, S.s1, Math.sqrt(k))); S.s.material.opacity = S.o * (1 - k) * Math.min(1, k * 8 + .3); }); }
function decal(p, n, size, kind, parent) { const m = G.dec[G.decI = (G.decI + 1) % G.dec.length]; m.visible = true; m.material = kind === 'blood' ? pick(G.splatM) : G.holeM; (parent || G.scene).add(m);
  const wp = p.clone().addScaledVector(n, .004); if (parent) { parent.updateMatrixWorld(true); m.position.copy(parent.worldToLocal(wp)); const q = parent.getWorldQuaternion(new T.Quaternion()).invert(); const ln = n.clone().applyQuaternion(q); m.lookAt(m.position.clone().add(ln)); m.scale.setScalar(size / parent.getWorldScale(V3()).x); }
  else { m.position.copy(wp); m.lookAt(wp.clone().add(n)); m.scale.setScalar(size); } m.rotateZ(rnd(0, TAU)); }
function casing() { const C = G.cas[G.casI = (G.casI + 1) % G.cas.length], cam = G.vr ? G.aim : G.cam, f = V3(0, 0, -1).applyQuaternion(cam.quaternion), r = V3(1, 0, 0).applyQuaternion(cam.quaternion), u = V3(0, 1, 0).applyQuaternion(cam.quaternion);
  C.m.visible = true; C.m.position.copy(cam.position).addScaledVector(f, .4).addScaledVector(r, .12).addScaledVector(u, -.06);
  C.v.copy(r).multiplyScalar(rnd(1.8, 2.8)).addScaledVector(u, rnd(1.8, 2.6)).addScaledVector(f, rnd(-.4, .3)).add(G.pl.v); C.w.set(rnd(-30, 30), rnd(-30, 30), rnd(-30, 30)); C.b = 0; C.t = 0; }
function casTick(dt) { G.cas.forEach(C => { if (!C.m.visible) return; C.t += dt; if (C.b < 4) { C.v.y -= 9.8 * dt; C.m.position.addScaledVector(C.v, dt); C.m.rotation.x += C.w.x * dt; C.m.rotation.y += C.w.y * dt; C.m.rotation.z += C.w.z * dt;
    if (C.m.position.y < .005 && C.m.position.y > -.3 && onPlat(C.m.position.x, C.m.position.z)) { C.m.position.y = .005; C.v.y *= -.35; C.v.x *= .5; C.v.z *= .5; C.w.multiplyScalar(.5); C.b++; if (C.b < 3) AU.tink(C.m.position); if (C.b >= 4) { C.m.rotation.set(PI / 2, C.m.rotation.y, 0); } } } if (C.t > 14) C.m.visible = false; }); }

/* ================= 5 · the pistol ================= */
function buildPistol() {
  const X = G.X, vm = new T.Group(), gun = new T.Group(); vm.add(gun); G.vmScene.add(vm);
  const slideM = MS({ color: 0x141518, metalness: .75, roughness: .38, envMapIntensity: .35 }), frameM = MS({ map: X.stipple.map, normalMap: X.stipple.normalMap, color: 0x2a2b2e, roughness: .7, envMapIntensity: .4 }), polyM = MS({ color: 0x18191b, roughness: .55, envMapIntensity: .4 }),
    barrelM = MS({ color: 0xb08a3a, metalness: 1, roughness: .3, envMapIntensity: .6 }), darkM = MS({ color: 0x0c0c0d, roughness: .9 }), pinM = MS({ color: 0x9aa0a6, metalness: 1, roughness: .3 }), triM = MS({ color: 0x57ff7c, emissive: 0x2eff5a, emissiveIntensity: 1.6 });
  const ex = (shape, depth, bev = .0015) => { const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -depth / 2); g.rotateY(PI / 2); return g; };
  // frame (x fwd → -z after rotation; y up)
  const fs = new T.Shape(); fs.moveTo(-.055, -.004); fs.lineTo(.135, -.004); fs.lineTo(.138, -.024); fs.lineTo(.062, -.026); fs.quadraticCurveTo(.06, -.058, .03, -.062); fs.lineTo(.0, -.06);
  fs.lineTo(-.01, -.07); fs.lineTo(-.034, -.135); fs.lineTo(-.078, -.135); fs.lineTo(-.066, -.02); fs.quadraticCurveTo(-.074, -.006, -.082, .0); fs.lineTo(-.06, .0); fs.closePath();
  const hole = new T.Path(); hole.moveTo(.006, -.028); hole.lineTo(.052, -.028); hole.quadraticCurveTo(.05, -.052, .03, -.054); hole.lineTo(.008, -.052); hole.closePath(); fs.holes.push(hole);
  const frame = new T.Mesh(ex(fs, .026), frameM); gun.add(frame);
  // slide (group so it can cycle)
  const slide = new T.Group(); gun.add(slide); const ss = new T.Shape(); ss.moveTo(-.062, 0); ss.lineTo(.135, 0); ss.lineTo(.14, .006); ss.lineTo(.14, .022); ss.lineTo(.132, .029); ss.lineTo(-.058, .029); ss.lineTo(-.064, .02); ss.closePath();
  slide.add(new T.Mesh(ex(ss, .024, .0012), slideM));
  for (let i = 0; i < 7; i++) [-1, 1].forEach(s => { const m = new T.Mesh(boxGeo(.0016, .018, .0022), darkM); m.position.set(s * .0127, .014, .052 - i * .0045); slide.add(m); }); // rear serrations
  for (let i = 0; i < 4; i++) [-1, 1].forEach(s => { const m = new T.Mesh(boxGeo(.0016, .014, .0022), darkM); m.position.set(s * .0127, .016, -.1 + i * .0045); slide.add(m); }); // front serrations
  const port = new T.Mesh(boxGeo(.012, .004, .03), darkM); port.position.set(.004, .029, -.03); slide.add(port);
  const hood = new T.Mesh(boxGeo(.01, .006, .026), barrelM); hood.position.set(.002, .026, -.03); gun.add(hood); G.hood = hood;
  const fsight = new T.Mesh(boxGeo(.0035, .006, .006), polyM); fsight.position.set(0, .032, -.128); slide.add(fsight); const fd = new T.Mesh(new T.SphereGeometry(.0013, 8, 6), triM); fd.position.set(0, .0335, -.125); slide.add(fd);
  [-1, 1].forEach(s => { const r = new T.Mesh(boxGeo(.0055, .0065, .008), polyM); r.position.set(s * .0048, .0325, .052); slide.add(r); const d = new T.Mesh(new T.SphereGeometry(.0012, 8, 6), triM); d.position.set(s * .0048, .0335, .0483); slide.add(d); });
  const muz = new T.Mesh(new T.CylinderGeometry(.0068, .0068, .006, 16), barrelM); muz.rotation.x = PI / 2; muz.position.set(0, .015, -.14); gun.add(muz); const bore = new T.Mesh(new T.CircleGeometry(.0045, 14), darkM); bore.position.set(0, .015, -.1431); bore.rotation.y = PI; gun.add(bore);
  // controls: trigger, slide stop, mag release, pins, rail
  const trg = new T.Mesh(new T.TorusGeometry(.012, .0028, 6, 10, PI * .7), polyM); trg.position.set(0, -.04, -.03); trg.rotation.set(0, PI / 2, PI * .55); gun.add(trg); G.trigger = trg;
  const stop = new T.Mesh(boxGeo(.003, .004, .022), polyM); stop.position.set(-.0145, -.007, -.012); gun.add(stop);
  const rel = new T.Mesh(new T.CylinderGeometry(.004, .004, .003, 10), polyM); rel.rotation.z = PI / 2; rel.position.set(-.0143, -.034, .005); gun.add(rel);
  [[-.045, .02], [-.025, -.012], [.004, -.012]].forEach(([z, y]) => [-1, 1].forEach(s => { const p = new T.Mesh(new T.CylinderGeometry(.0018, .0018, .002, 8), pinM); p.rotation.z = PI / 2; p.position.set(s * .0141, y, z); gun.add(p); }));
  for (let i = 0; i < 4; i++) { const r = new T.Mesh(boxGeo(.02, .003, .004), polyM); r.position.set(0, -.026, -.085 - i * .01); gun.add(r); }
  // magazine (baseplate shows; whole mag drops on reload)
  const mag = new T.Group(); gun.add(mag); const mb = new T.Mesh(boxGeo(.02, .1, .03), MS({ color: 0x1b1c1e, metalness: .6, roughness: .4 })); mb.position.set(0, -.075, .052); mb.rotation.x = -.21; mag.add(mb);
  const bp = new T.Mesh(boxGeo(.026, .009, .046), polyM); bp.position.set(0, -.137, .062); bp.rotation.x = -.05; mag.add(bp);
  const rnd9 = new T.Mesh(new T.CylinderGeometry(.0045, .0045, .012, 10), barrelM); rnd9.rotation.x = PI / 2; rnd9.position.set(0, -.024, .045); mag.add(rnd9);
  G.mag = mag; G.slide = slide;
  // hands + sleeves
  const glove = MS({ map: X.fabric.map, normalMap: X.fabric.normalMap, color: 0x3a3c38, roughness: .9 }), sleeve = MS({ map: X.fabric.map, normalMap: X.fabric.normalMap, color: 0x4b5340, roughness: .95 }), knuckle = MS({ color: 0x2a2b28, roughness: .7 });
  const cap = (r, len, m, p, rot, par) => { const g = new T.Group(); g.position.set(...p); g.rotation.set(...rot); par.add(g); const c = new T.Mesh(new T.CylinderGeometry(r, r * .92, len, 10), m); c.position.y = -len / 2; g.add(c); const e = new T.Mesh(new T.SphereGeometry(r * .95, 10, 8), m); e.position.y = -len; g.add(e); const b = new T.Mesh(new T.SphereGeometry(r, 10, 8), m); g.add(b); return g; };
  const rh = new T.Group(); rh.position.set(0, -.06, .05); gun.add(rh);
  const palm = new T.Mesh(new T.SphereGeometry(1, 16, 12), glove); palm.scale.set(.028, .05, .036); palm.position.set(.006, -.01, .012); rh.add(palm);
  for (let i = 0; i < 3; i++) { const f = cap(.0085, .026, glove, [.015, .012 - i * .021, -.02], [0, 0, 0], rh); f.rotation.set(-PI / 2, 0, 0); cap(.008, .02, glove, [0, -.026, 0], [0, 0, -1.5], f); }
  const idx = cap(.0082, .03, glove, [.016, .032, -.018], [-PI / 2 - .05, 0, 0], rh); idx.rotation.z = -.05;
  const th = cap(.009, .032, glove, [-.016, .03, .0], [-PI / 2 - .3, 0, .4], rh);
  const lh = new T.Group(); lh.position.set(-.025, -.07, .03); gun.add(lh); const lp = new T.Mesh(new T.SphereGeometry(1, 16, 12), glove); lp.scale.set(.026, .05, .034); lp.rotation.z = .3; lh.add(lp);
  for (let i = 0; i < 4; i++) { const f = cap(.0078, .032, glove, [.01, .008 - i * .016, -.018], [-PI / 2, .3, 0], lh); f.rotateY(.9); }
  const lth = cap(.0085, .034, glove, [-.004, .03, -.012], [-PI / 2 + .1, 0, -.15], lh);
  const kn = new T.Mesh(boxGeo(.024, .008, .03), knuckle); kn.position.set(-.024, .004, .01); lh.add(kn);
  [[rh, .05, -.002], [lh, .05, .0]].forEach(([h]) => { const w = new T.Mesh(new T.CylinderGeometry(.03, .034, .05, 12), glove); w.position.set(0, -.05, .045); w.rotation.x = -.9; h.add(w); });
  const sr = new T.Mesh(new T.CylinderGeometry(.04, .05, .4, 14), sleeve); sr.position.set(.03, -.18, .24); sr.rotation.x = -1.1; rh.add(sr); G.slR = sr;
  const sl = new T.Mesh(new T.CylinderGeometry(.04, .05, .4, 14), sleeve); sl.position.set(-.12, -.16, .24); sl.rotation.set(-1.05, 0, .55); lh.add(sl); G.slL = sl;
  // muzzle flash + smoke (viewmodel space)
  const fm = new T.MeshBasicMaterial({ map: X.flash, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0, side: T.DoubleSide }); const flash = new T.Group(); flash.position.set(0, .015, -.15); gun.add(flash);
  for (let i = 0; i < 3; i++) { const p = new T.Mesh(new T.PlaneGeometry(.12, .12), fm); p.rotation.y = i * PI / 3; p.rotation.x = PI / 2 * (i === 0 ? 1 : 0); flash.add(p); } const fl2 = new T.Mesh(new T.PlaneGeometry(.09, .09), fm); flash.add(fl2);
  G.flash = flash; G.flashM = fm; G.vmLight = new T.PointLight(0xffb05a, 0, 1.2, 2); G.vmLight.position.set(0, .03, -.2); gun.add(G.vmLight);
  G.vmSmoke = []; for (let i = 0; i < 10; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: X.puff, transparent: true, depthWrite: false, opacity: 0, color: 0xd8d8d8 })); s.visible = false; G.vmScene.add(s); G.vmSmoke.push({ s, life: 0 }); }
  gun.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  G.vm = vm; G.gun = gun; G.lh = lh; G.goldM = MS({ color: 0xffcf3a, metalness: 1, roughness: .18 }); G.slideMesh = slide.children[0]; G.slideM0 = slideM;
}
// viewmodel spring state
const SPR = () => ({ x: 0, v: 0 });
function vmInit() { G.rec = { kz: SPR(), rx: SPR(), ry: SPR() }; G.vmPos = V3(.11, -.105, -.3); G.sway = { x: 0, y: 0 }; G.slideK = 0; G.ads = 0; G.insp = 0; }
function spring(s, k, c, dt) { s.v += (-k * s.x - c * s.v) * dt; s.x += s.v * dt; }

/* ================= 6 · zombies: proper rotting humans, ragdolls, reactions, attacks ================= */
const ZNAMES = ['Greg', 'Kevin', 'Brenda', 'Doug', 'Steve', 'Linda', 'Phil', 'Karen', 'Todd', 'Barb', 'Chad', 'Dennis', 'Marge', 'Ron', 'Debbie', 'Larry', 'Sheila', 'Walter', 'Pam', 'Big Mike', 'Tina', 'Gordon', 'Nana Joan', 'Jeff (again)'];
const _t = new T.Vector3(), _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3(), _d = new T.Vector3(), _e = new T.Vector3(), _xb = new T.Vector3(), _yb = new T.Vector3(), _zb = new T.Vector3();
const _m4 = new T.Matrix4(), _q1 = new T.Quaternion(), _q2 = new T.Quaternion(), _q3 = new T.Quaternion(), Qh = new T.Quaternion(), Qs = new T.Quaternion(), Qn = new T.Quaternion();
const smooth = k => k * k * (3 - 2 * k);
function qFrom(y, xr, out) { _yb.copy(y).normalize(); _xb.copy(xr).addScaledVector(_yb, -xr.dot(_yb)); if (_xb.lengthSq() < 1e-6) { _xb.set(1, 0, 0).addScaledVector(_yb, -_yb.x); if (_xb.lengthSq() < 1e-6) _xb.set(0, 0, 1); } _xb.normalize(); _zb.crossVectors(_xb, _yb); _m4.makeBasis(_xb, _yb, _zb); return out.setFromRotationMatrix(_m4); }
function zPalettes() { const X = G.X;
  const holes = () => { const c = cnv(128, 128), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#000';
    for (let i = 0; i < 7; i++) { const x = rnd(0, 128), y = rnd(14, 112); g.beginPath(); g.ellipse(x, y, rnd(5, 15), rnd(4, 11), rnd(0, PI), 0, TAU); g.fill(); for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + rnd(-15, 15), y + rnd(-15, 15), rnd(1, 5), rnd(1, 4), 0, 0, TAU); g.fill(); } }
    g.beginPath(); g.moveTo(0, 128); for (let x = 0; x <= 128; x += 4) g.lineTo(x, 128 - rnd(0, 16)); g.lineTo(128, 128); g.fill(); return mkTex(c, 1, false); };
  const hA = [holes(), holes(), holes()];
  const skin = [0x7d8a72, 0x8a8676, 0x6f7d68, 0x9a9282, 0x76806e, 0x8c8a7a].map(c => MS({ map: X.skin.map, normalMap: X.skin.normalMap, color: c, roughness: .62 }));
  const shirt = [0x46566a, 0x6a3a2e, 0x6e6e62, 0x34492f, 0x7a7052, 0x4a3448, 0x8a8a84].map(c => MS({ map: X.cloth.map, normalMap: X.cloth.normalMap, color: c, roughness: .95, alphaMap: pick(hA), alphaTest: .5, side: T.DoubleSide }));
  const pants = [0x2f3a52, 0x4a4234, 0x3a3a3a, 0x5a4a3a, 0x283040].map(c => MS({ map: X.cloth.map, normalMap: X.cloth.normalMap, color: c, roughness: .95, side: T.DoubleSide }));
  return { skin, shirt, pants, hair: [0x1e1712, 0x2a2a28, 0x3a2e20, 0x141414, 0x6a6660].map(c => MS({ color: c, roughness: .95 })), shoe: MS({ color: 0x1e1c1a, roughness: .7 }), belt: MS({ color: 0x1a1410, roughness: .6 }),
    eye: MS({ color: 0xcfd2bd, emissive: 0x2a2c20, roughness: .15 }), socket: MS({ color: 0x120d0c, roughness: 1 }), teeth: MS({ color: 0xb8a878, roughness: .5 }), mouth: MS({ color: 0x220405, roughness: .6 }) }; }
function spawnZombie(at) {
  if (G.zombies.filter(z => !z.dead && !z.dorm).length >= 14) { hudToast('🧟 the portal is at max capacity (14)'); return; }
  const P = G.zp, sk = pick(P.skin), sh = pick(P.shirt), pa = pick(P.pants), hr = pick(P.hair);
  const z = { g: new T.Group(), body: new T.Group(), parts: {}, meshes: [], hp: 100, dead: false, stun: 0, stunK: 0, fl: 0, fdir: V3(), kb: V3(), ph: rnd(0, TAU), atk: null, atkCd: 0, groan: rnd(1, 3), life: 0, bleed: [], limp: rnd(.8, 1), hitN: 0, hitT: 0, legs: 2, name: pick(ZNAMES), re: {}, jawOpen: rnd(.25, .42), headless: 0 };
  ['aL', 'aR', 'head', 'lL', 'lR', 'gut', 'tw'].forEach(k => z.re[k] = { x: 0, v: 0 });
  z.runner = Math.random() < .22; z.speed = z.runner ? rnd(2.8, 3.4) : rnd(1.05, 1.5);
  const PO = G.portal, p = at || V3(PO.x + rnd(-.6, .6), 0, PO.z + rnd(-.6, .6)); z.g.position.copy(p); z.g.add(z.body); G.scene.add(z.g);
  const SP = G.geo.sph, CY = (rt, rb, h, open) => new T.CylinderGeometry(rt, rb, h, 14, 1, !!open);
  const part = (name, grp, hp, sev) => { z.parts[name] = { name, grp, hp, max: hp, sev, gone: false }; grp.userData.part = name; return grp; };
  const m = (geo, mat, p2, s, grp, nm, r) => { const o = new T.Mesh(geo, mat); o.position.set(...p2); if (s) o.scale.set(...s); if (r) o.rotation.set(...r); o.castShadow = true; o.receiveShadow = true; o.userData.kind = 'zombie'; o.userData.z = z; o.userData.part = nm; o.userData.surf = 'flesh'; grp.add(o); z.meshes.push(o); return o; };
  const M = (grp, nm) => (geo, mat, p2, s, r) => m(geo, mat, p2, s, grp, nm, r);
  const grp = (par, p2) => { const g = new T.Group(); g.position.set(...p2); par.add(g); return g; };
  const hips = z.hips = part('pelvis', grp(z.body, [0, .95, 0]), 999, false); { const h = M(hips, 'pelvis'); h(SP, pa, [0, 0, 0], [.165, .11, .115]); h(CY(.17, .17, .05), P.belt, [0, .06, 0]); }
  const spine = z.spine = part('torso', grp(hips, [0, .05, 0]), 999, false);
  { const s = M(spine, 'torso'); s(SP, sk, [0, .16, 0], [.142, .17, .1]); s(SP, sk, [0, .37, .005], [.188, .158, .112]);
    for (let i = 0; i < 3; i++) s(boxGeo(.07, .008, .02), G.boneM, [rnd(-.07, .07), .26 + i * .035, .102], null, [0, rnd(-.3, .3), 0]);
    s(CY(.155, .163, .3, true), sh, [0, .17, 0], [1, 1, .74]); s(SP, sh, [0, .37, .005], [.198, .168, .122]); s(SP, sk, [0, .5, .04], [.06, .025, .035]);
    if (Math.random() < .6) s(SP, G.woundM, [rnd(-.1, .1), rnd(.1, .4), .115], [.035, .028, .012]); }
  const neck = z.neck = part('head', grp(spine, [0, .55, .02]), 50, true); { const n = M(neck, 'head'); n(CY(.042, .05, .11), sk, [0, .05, 0]); [-1, 1].forEach(s => n(CY(.008, .008, .1), sk, [s * .025, .05, .03], null, [-.2, 0, s * .2])); }
  const head = z.head = grp(neck, [0, .1, .015]);
  { const h = M(head, 'head'); h(SP, sk, [0, .11, -.005], [.096, .112, .106]); h(SP, sk, [0, .07, .035], [.074, .06, .078]); h(SP, sk, [0, .128, .077], [.082, .02, .032]);
    [-1, 1].forEach(s => { h(SP, P.socket, [s * .034, .107, .082], [.026, .021, .014]); h(SP, P.eye, [s * .034, .105, .087], [.0105, .0105, .008]); h(SP, sk, [s * .052, .08, .068], [.022, .016, .02]); h(SP, sk, [s * .094, .1, 0], [.012, .027, .02]); });
    h(SP, sk, [0, .09, .099], [.011, .02, .016]); h(SP, P.mouth, [0, .075, .104], [.012, .006, .006]); h(boxGeo(.054, .014, .014), P.teeth, [0, .05, .087]); h(SP, P.mouth, [0, .045, .068], [.045, .03, .03]);
    const np = 2 + (Math.random() * 3 | 0); for (let i = 0; i < np; i++) h(SP, hr, [rnd(-.06, .06), .165 + rnd(-.02, .03), rnd(-.07, .03)], [rnd(.03, .06), .028, rnd(.03, .06)]);
    h(SP, G.woundM, [rnd(-.05, .05), .2, rnd(-.03, .06)], [.028, .01, .022]); }
  const jaw = z.jaw = grp(head, [0, .055, .02]); { const j = M(jaw, 'head'); j(SP, sk, [0, -.022, .04], [.064, .025, .055]); j(boxGeo(.05, .013, .012), P.teeth, [0, -.004, .078]); j(SP, P.mouth, [0, 0, .058], [.044, .012, .03]); }
  const arm = s => { const sd = s < 0 ? 'L' : 'R';
    const sho = part('uArm' + sd, grp(spine, [s * .205, .45, 0]), 45, true); { const a = M(sho, 'uArm' + sd); a(SP, sh, [0, 0, 0], [.066, .066, .066]); a(CY(.052, .047, Math.random() < .5 ? .14 : .08, true), sh, [0, -.05, 0]); a(CY(.042, .035, .25), sk, [0, -.135, 0]); }
    const elb = part('fArm' + sd, grp(sho, [0, -.27, 0]), 34, true); { const a = M(elb, 'fArm' + sd); a(SP, sk, [0, 0, 0], [.037, .037, .037]); a(CY(.035, .025, .25), sk, [0, -.125, 0]); }
    const hand = grp(elb, [0, -.26, 0]); { const a = M(hand, 'fArm' + sd); a(SP, sk, [0, -.03, 0], [.03, .045, .016]); for (let i = 0; i < 4; i++) a(CY(.0065, .005, .065), sk, [(i - 1.5) * .014, -.09, .014], null, [.55, 0, 0]); a(CY(.0075, .006, .045), sk, [-s * .032, -.04, .018], null, [.4, 0, s * .6]); }
    return { sho, elb, hand }; };
  z.aL = arm(-1); z.aR = arm(1);
  const leg = s => { const sd = s < 0 ? 'L' : 'R';
    const hip = part('thigh' + sd, grp(hips, [s * .092, -.03, 0]), 65, true); M(hip, 'thigh' + sd)(CY(.07, .054, .44), pa, [0, -.22, 0]);
    const kn = part('shin' + sd, grp(hip, [0, -.44, 0]), 42, true); { const k = M(kn, 'shin' + sd); k(SP, pa, [0, 0, 0], [.056, .056, .056]); k(CY(.052, .047, Math.random() < .5 ? .3 : .4, true), pa, [0, -.15, 0]); k(CY(.035, .03, .2), sk, [0, -.33, 0]); }
    const ft = grp(kn, [0, -.44, 0]); { const f = M(ft, 'shin' + sd); if (Math.random() < .22) { f(SP, sk, [0, -.015, .035], [.04, .03, .11]); } else { f(SP, P.shoe, [0, -.01, .04], [.048, .042, .125]); } }
    return { hip, kn, ft }; };
  z.lL = leg(-1); z.lR = leg(1);
  G.zombies.push(z); z.yaw = Math.atan2(G.pl.p.x - p.x, G.pl.p.z - p.z); z.g.rotation.set(0, z.yaw, 0);
  if (!at) { AU.groan(p); AU.portal(); G.portal.flash = 1; for (let i = 0; i < 10; i++) puff(V3(p.x, rnd(.3, 2), p.z), { c: 0xff3020, life: .8, s0: .3, s1: 1.4, o: .5, v: V3(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)) }); }
  return z;
}
const ZG = z => [z.hips, z.spine, z.neck, z.head, z.aL.sho, z.aL.elb, z.aR.sho, z.aR.elb, z.lL.hip, z.lL.kn, z.lL.ft, z.lR.hip, z.lR.kn, z.lR.ft];
function partDesc(z, grp) { const out = []; Object.values(z.parts).forEach(P => { let o = P.grp; while (o) { if (o === grp) { out.push(P); break; } o = o.parent; } }); return out; }
function legCount(z) { return (z.parts.thighL.gone || z.parts.shinL.gone ? 0 : 1) + (z.parts.thighR.gone || z.parts.shinR.gone ? 0 : 1); }
function sever(z, P, dir, hitP, mist) {
  if (P.gone || !P.sev) return; const grp = P.grp, par = grp.parent; partDesc(z, grp).forEach(q => q.gone = true);
  const capR = P.name === 'head' ? .05 : P.name.startsWith('thigh') ? .07 : P.name.startsWith('shin') ? .055 : P.name.startsWith('uArm') ? .055 : .042;
  const cap = new T.Mesh(G.geo.sph, G.goreM); cap.scale.set(capR, capR * .55, capR); cap.position.copy(grp.position); par.add(cap);
  const bone = new T.Mesh(G.geo.sph, G.boneM); bone.scale.set(capR * .35, capR * .5, capR * .35); bone.position.copy(grp.position); bone.position.y -= capR * .2; par.add(bone);
  z.bleed.push({ o: cap, t: P.name === 'head' ? 10 : 3, r: capR, big: P.name === 'head' });
  const wp = grp.getWorldPosition(V3());
  if (mist) par.remove(grp);
  else { G.scene.attach(grp); const g = { o: grp, v: dir.clone().setY(0).normalize().multiplyScalar(rnd(2, 4)).add(V3(0, rnd(2.2, 3.6), 0)), w: V3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), t: 0, rest: false, r: capR, z };
    grp.traverse(o => { if (o.isMesh) o.userData.gib = g; }); G.gibs.push(g);
    bloodBurst(wp, dir, 60, 3.5); for (let i = 0; i < 5; i++) puff(wp.clone().add(V3(rnd(-.1, .1), rnd(-.1, .1), rnd(-.1, .1))), { c: 0x7a0a0a, life: .7, s0: .08, s1: .5, o: .55, v: dir.clone().multiplyScalar(1.2).add(V3(0, .3, 0)) }); }
  AU.sever(wp); G.stats.limbs++; drawBoard();
  if (P.name === 'head') { G.slowmo = Math.max(G.slowmo, .4); if (!z.dead && !mist) { z.headless = 10; z.hp = Math.max(z.hp, 45); z.stun = Math.max(z.stun, .5); z.atk = null; hudToast(pick(['🩸 headless… and STILL coming', '🫥 no head, no problem (for 10 s)'])); } }
  if (P.name.startsWith('thigh') || P.name.startsWith('shin')) { z.legs = legCount(z); if (!z.dead) { hudToast(z.legs === 1 ? '🦵 one leg left — it\'s HOPPING' : '🐛 no legs — it\'s CRAWLING on its arms'); if (!z.grabbed) { startRag(z, dir, 1.6, hitP); z.downT = .5; } } }
}
function zKill(z, dir, head, p, pw = 3.2) { if (z.dead) return; z.dead = true; z.deadT = 0; z.headless = 0; G.stats.kills++; drawBoard(); hitmarker(true, head); if (!head) AU.thud(z.g.position, .5); z.jawOpen = .55;
  if (G.grab && G.grab.z === z) releaseGrab(true); startRag(z, dir, pw, p); }
/* ---- where you hit it decides how it reacts (spring impulses) ---- */
function react(z, part, p, dir) { const R = z.re, loc = z.g.worldToLocal(p.clone()), side = loc.x < 0 ? 'L' : 'R', sg = loc.x < 0 ? -1 : 1;
  if (part.startsWith('uArm') || part.startsWith('fArm')) { const s = part.endsWith('L') ? 'L' : 'R'; R['a' + s].v += 10; R.tw.v += (s === 'L' ? -1 : 1) * 5; }
  else if (part === 'head') R.head.v += 11;
  else if (part.startsWith('thigh') || part.startsWith('shin')) { R['l' + (part.endsWith('L') ? 'L' : 'R')].v += 9; z.kb.add(V3(rnd(-.6, .6), 0, rnd(-.6, .6))); }
  else if (part === 'torso') { const ly = z.spine.worldToLocal(p.clone()).y; if (ly > .3) { R.tw.v += sg * 8; R['a' + side].v += 4; } else R.gut.v += 10; }
  else if (part === 'pelvis') { R.lL.v += 5; R.lR.v += 5; R.gut.v += 4; } }
function zHit(z, part, p, n, dir, dmg) {
  const P = z.parts[part]; if (!P || P.gone) return; const head = part === 'head';
  const w = new T.Mesh(G.geo.sph, G.woundM); const pg = P.grp; pg.updateMatrixWorld(true); w.position.copy(pg.worldToLocal(p.clone().addScaledVector(n, -.004))); const s = rnd(.012, .022); w.scale.set(s, s, s * .45);
  const ln = n.clone().applyQuaternion(pg.getWorldQuaternion(new T.Quaternion()).invert()); w.lookAt(w.position.clone().add(ln)); pg.add(w);
  bloodBurst(p, n.clone().multiplyScalar(.6).add(dir.clone().multiplyScalar(.7)), head ? 40 : 18, head ? 3 : 2.2); puff(p, { c: 0x6a0a0a, life: .45, s0: .05, s1: head ? .5 : .28, o: .6, v: dir.clone().multiplyScalar(.8) });
  bloodBurst(p.clone().addScaledVector(dir, .15), dir, head ? 30 : 10, 4); AU.flesh(p, head);
  if (z.boss) { bossHit(z, p, head, dmg); return; }
  if (z.dead) { if (P.sev) { P.hp -= dmg; if (P.hp <= 0) sever(z, P, dir, p); } if (z.rag) ragImpulse(z, p, dir, 2.2); return; }
  if (head) G.stats.heads++;
  if (z.grabbed && head) { redMist(z, dir); return; }
  if (head && upOn('fuse')) { fuseArm(z, dir); return; }
  z.hp -= dmg * (head ? 3.2 : part === 'torso' ? 1 : part === 'pelvis' ? .9 : .7); P.hp -= dmg * (head ? 1.6 : 1);
  if (part.startsWith('thigh') || part.startsWith('shin')) z.limp = Math.max(.35, z.limp - .3);
  if (P.sev && P.hp <= 0 && (!head || Math.random() < .55)) { sever(z, P, dir, p); if (!z.dead && z.hp <= 0 && !z.headless) zKill(z, dir, head, p); }
  else if (z.hp <= 0) zKill(z, dir, head, p);
  if (z.dead) return;
  if (z.rag) { ragImpulse(z, p, dir, 2.5); hitmarker(false, head); return; }
  if (z.getup) { if (Math.random() < .5) { startRag(z, dir, 2.2, p); z.downT = .8; } hitmarker(false, head); return; }
  react(z, part, p, dir);
  const close = clamp(1.6 - p.distanceTo(G.cam.position) / 8, .4, 1.6); if (!z.grabbed) z.kb.addScaledVector(dir.clone().setY(0).normalize(), (head ? 2 : 1.5) * close);
  z.fl = Math.min(1.2, z.fl + (head ? .7 : .45)); z.fdir.copy(dir); z.stun = Math.max(z.stun, .45 + dmg / 100 * .7); z.atk = null;
  z.hitN = z.hitT > 0 ? z.hitN + 1 : 1; z.hitT = 1.1;
  if (z.hitN >= 3 && !z.grabbed) { z.hitN = 0; startRag(z, dir, 3, p); z.downT = 1.2; hudToast(pick(['💥 knocked down!', '💥 ragdolled!', '💥 down he goes'])); }
  hitmarker(false, head);
}
function circlePush(pos, r, boxes, h = 1.7, y = 0) { for (const b of boxes) { if (y > b.max.y - .05 || y + h < b.min.y) continue; const cx = clamp(pos.x, b.min.x, b.max.x), cz = clamp(pos.z, b.min.z, b.max.z), dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
  if (d2 < r * r) { if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; pos.x += dx * k; pos.z += dz * k; } else { const ox = Math.min(pos.x - b.min.x, b.max.x - pos.x), oz = Math.min(pos.z - b.min.z, b.max.z - pos.z); if (ox < oz) pos.x = pos.x - b.min.x < b.max.x - pos.x ? b.min.x - r : b.max.x + r; else pos.z = pos.z - b.min.z < b.max.z - pos.z ? b.min.z - r : b.max.z + r; } } } }
/* ---- verlet ragdoll: 15 particles, distance constraints, floor + cover-block collisions ---- */
const RJ = [['pel', z => z.hips.getWorldPosition(V3()), null], ['chest', z => z.spine.localToWorld(V3(0, .45, 0)), null], ['head', z => z.head.localToWorld(V3(0, .1, 0)), 'head'],
  ['sL', z => z.aL.sho.getWorldPosition(V3()), null], ['eL', z => z.aL.elb.getWorldPosition(V3()), 'uArmL'], ['hL', z => z.aL.hand.getWorldPosition(V3()), 'fArmL'],
  ['sR', z => z.aR.sho.getWorldPosition(V3()), null], ['eR', z => z.aR.elb.getWorldPosition(V3()), 'uArmR'], ['hR', z => z.aR.hand.getWorldPosition(V3()), 'fArmR'],
  ['hipL', z => z.lL.hip.getWorldPosition(V3()), null], ['kL', z => z.lL.kn.getWorldPosition(V3()), 'thighL'], ['fL', z => z.lL.ft.getWorldPosition(V3()), 'shinL'],
  ['hipR', z => z.lR.hip.getWorldPosition(V3()), null], ['kR', z => z.lR.kn.getWorldPosition(V3()), 'thighR'], ['fR', z => z.lR.ft.getWorldPosition(V3()), 'shinR']];
const RC = [[0, 1], [1, 2], [1, 3], [1, 6], [3, 6], [3, 4], [4, 5], [6, 7], [7, 8], [0, 9], [0, 12], [9, 12], [9, 10], [10, 11], [12, 13], [13, 14], [3, 0], [6, 0], [9, 1], [12, 1], [2, 3], [2, 6], [3, 12], [6, 9]];
function startRag(z, dir, pw, hitP) {
  if (z.rag) { ragImpulse(z, hitP || z.rag.P[0].p, dir, pw); return; }
  z.getup = null; z.atk = null; z.g.updateMatrixWorld(true);
  const P = RJ.map(([n, get, req]) => ({ n, p: get(z), v: V3(), o: V3(), req, on: true, ground: false, r: n === 'head' ? .1 : n === 'pel' || n === 'chest' ? .11 : .055 }));
  const d = dir.clone().setY(0); if (d.lengthSq() > 1e-4) d.normalize(); const base = z.kb.clone().multiplyScalar(.7);
  P.forEach((q, i) => { const up = i === 1 || i === 2 || i === 3 || i === 6 ? 1.3 : i >= 9 ? .45 : .85; q.v.copy(base).addScaledVector(d, pw * up * rnd(.8, 1.1)).add(V3(rnd(-.3, .3), pw * .22 * rnd(.6, 1.2), rnd(-.3, .3))); });
  if (hitP) P.forEach(q => { const k = Math.max(0, 1 - q.p.distanceTo(hitP) / .35); q.v.addScaledVector(dir, pw * k * .8); });
  z.rag = { P, C: RC.map(([a, b]) => [a, b, P[a].p.distanceTo(P[b].p)]), t: 0, still: 0, sink: 0 }; z.kb.set(0, 0, 0); z.downT = z.downT || 0;
  z.g.rotation.set(0, 0, 0); z.body.rotation.set(0, 0, 0); z.body.position.set(0, 0, 0); z.hips.position.set(0, .95, 0);
  ragApply(z);
}
function ragImpulse(z, p, dir, pw) { if (!z.rag) return; z.rag.still = 0; z.rag.P.forEach(q => { const k = Math.max(0, 1 - q.p.distanceTo(p) / .4); q.v.addScaledVector(dir, pw * (.25 + k * 1.3)); }); }
function ragCollide(q) { q.ground = false;
  if (onPlat(q.p.x, q.p.z) && q.p.y < q.r && q.o.y > -.6) { q.p.y = q.r; q.ground = true; }
  for (const b of G.sol) { const r = q.r; if (q.p.x < b.min.x - r || q.p.x > b.max.x + r || q.p.z < b.min.z - r || q.p.z > b.max.z + r || q.p.y < b.min.y - r || q.p.y > b.max.y + r) continue;
    const pens = [q.p.x - (b.min.x - r), (b.max.x + r) - q.p.x, (b.max.y + r) - q.p.y, q.p.z - (b.min.z - r), (b.max.z + r) - q.p.z]; let mi = 0; for (let i = 1; i < 5; i++) if (pens[i] < pens[mi]) mi = i;
    if (mi === 0) q.p.x = b.min.x - r; else if (mi === 1) q.p.x = b.max.x + r; else if (mi === 2) { q.p.y = b.max.y + r; q.ground = true; } else if (mi === 3) q.p.z = b.min.z - r; else q.p.z = b.max.z + r; } }
function ragStep(z, dt) { const R = z.rag; R.t += dt; const sub = 2, h = dt / sub; let maxV = 0;
  for (const q of R.P) q.on = !q.req || !z.parts[q.req].gone;
  for (let s = 0; s < sub; s++) {
    for (const q of R.P) { if (!q.on) continue; q.v.y -= 11 * h; q.v.multiplyScalar(1 - .3 * h); q.o.copy(q.p); q.p.addScaledVector(q.v, h); }
    for (let it = 0; it < 6; it++) { for (const [a, b, L0] of R.C) { const A = R.P[a], B = R.P[b]; if (!A.on || !B.on) continue; _t.subVectors(B.p, A.p); const l = _t.length(); if (l < 1e-6) continue; const k = (l - L0) / l * .5; A.p.addScaledVector(_t, k); B.p.addScaledVector(_t, -k); }
      for (const q of R.P) if (q.on) ragCollide(q); }
    for (const q of R.P) { if (!q.on) continue; q.v.subVectors(q.p, q.o).divideScalar(h); if (q.ground) { const f = Math.max(0, 1 - 8 * h); q.v.x *= f; q.v.z *= f; if (q.v.y < 0) q.v.y = 0; } if (s === sub - 1) maxV = Math.max(maxV, q.v.length()); } }
  if (R.t > .3 && maxV > 3.5 && !R.thudT && R.P[1].ground) { R.thudT = 1; AU.thud(R.P[1].p, .45); bloodBurst(R.P[1].p, V3(0, 1, 0), 6, 1.2); }
  R.still = maxV < .4 ? R.still + dt : 0; }
function ragApply(z) { const R = z.rag, P = R.P, p = i => P[i].p, on = i => P[i].on;
  z.g.position.set(p(0).x, p(0).y - .95 - R.sink, p(0).z);
  _a.subVectors(p(1), p(0)); _b.subVectors(p(12), p(9)); qFrom(_a, _b, Qh); z.hips.quaternion.copy(Qh);
  _c.subVectors(p(6), p(3)); qFrom(_a, _c, Qs); z.spine.quaternion.copy(Qh).invert().multiply(Qs);
  if (!z.parts.head.gone && on(2)) { qFrom(_d.subVectors(p(2), p(1)), _c, Qn); z.neck.quaternion.copy(Qs).invert().multiply(Qn); z.head.quaternion.identity(); }
  [[z.aL, 3, 4, 5, 'uArmL', 'fArmL'], [z.aR, 6, 7, 8, 'uArmR', 'fArmR']].forEach(([A, si, ei, hi, pu, pf]) => { if (z.parts[pu].gone || !on(ei)) return; qFrom(_d.subVectors(p(si), p(ei)), _c, _q1); A.sho.quaternion.copy(Qs).invert().multiply(_q1);
    if (!z.parts[pf].gone && on(hi)) { qFrom(_e.subVectors(p(ei), p(hi)), _c, _q2); A.elb.quaternion.copy(_q1).invert().multiply(_q2); } });
  [[z.lL, 9, 10, 11, 'thighL', 'shinL'], [z.lR, 12, 13, 14, 'thighR', 'shinR']].forEach(([Lg, hi, ki, fi, pt, ps]) => { if (z.parts[pt].gone || !on(ki)) return; qFrom(_d.subVectors(p(hi), p(ki)), _b, _q1); Lg.hip.quaternion.copy(Qh).invert().multiply(_q1);
    if (!z.parts[ps].gone && on(fi)) { qFrom(_e.subVectors(p(ki), p(fi)), _b, _q2); Lg.kn.quaternion.copy(_q1).invert().multiply(_q2); Lg.ft.rotation.set(-.4, 0, 0); } }); }
/* ---- getting back up: roll over → push up → knee → stand ---- */
const GU = [ // t, tilt, bodyY, spineX, neckX, shoX, shoZ, elbX, hipL, knL, hipR, knR, roll
  [0, 1.5, .12, 0, 0, -.2, .35, -.1, 0, .1, 0, .1, 1], [.45, 1.5, .12, .1, -.3, -1.5, .2, -1.2, .1, .3, .1, .3, 0], [.95, 1.05, .18, .25, -.6, -1.35, .15, -.05, -.2, .4, -.2, .5, 0],
  [1.45, .55, -.42, .35, -.3, -.7, .2, -.3, -1.5, 1.7, -.3, 1.9, 0], [1.95, .15, -.15, .25, -.1, -.6, .2, -.25, -.6, 1.0, -.2, .45, 0], [2.35, 0, 0, .22, -.1, -1.3, .16, -.25, 0, 0, 0, 0, 0]];
function beginGetUp(z) { const R = z.rag, pel = R.P[0].p.clone(), top = R.P[2].on ? R.P[2].p : R.P[1].p;
  const yaw = Math.atan2(top.x - pel.x, top.z - pel.z), fwd = V3(0, 0, 1).applyQuaternion(z.spine.getWorldQuaternion(new T.Quaternion())), up = fwd.y > 0;
  const hipsW = z.hips.getWorldQuaternion(new T.Quaternion()), snap = ZG(z).map(o => o.quaternion.clone());
  z.rag = null; z.yaw = yaw; z.g.rotation.set(0, yaw, 0); z.g.position.set(pel.x - Math.sin(yaw) * .95, Math.max(0, pel.y - .2), pel.z - Math.cos(yaw) * .95);
  z.body.rotation.set(1.5, up ? PI : 0, 0); z.body.position.set(0, .12, 0); z.g.updateMatrixWorld(true);
  snap[0] = z.body.getWorldQuaternion(new T.Quaternion()).invert().multiply(hipsW);
  z.getup = { t: 0, roll: up ? PI : 0, snap, crawl: z.legs === 0 }; z.stun = 0; z.atk = null; }
function getupTick(z, dt) { const U = z.getup; U.t += dt; const K = U.crawl ? GU.slice(0, 2) : GU, end = K[K.length - 1][0];
  let i = 0; while (i < K.length - 2 && U.t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], k = smooth(clamp((U.t - a[0]) / (b[0] - a[0]), 0, 1)), v = j => lerp(a[j], b[j], k);
  z.body.rotation.set(v(1), U.roll * v(12), 0); z.body.position.set(0, v(2), 0); z.hips.position.set(0, .95, 0); z.hips.rotation.set(0, 0, 0);
  z.spine.rotation.set(v(3), 0, 0); z.neck.rotation.set(v(4), 0, 0); z.head.rotation.set(0, 0, 0);
  [z.aL, z.aR].forEach((A, j) => { A.sho.rotation.set(v(5), 0, (j ? 1 : -1) * v(6)); A.elb.rotation.set(v(7), 0, 0); });
  z.lL.hip.rotation.set(v(8), 0, 0); z.lL.kn.rotation.set(v(9), 0, 0); z.lR.hip.rotation.set(v(10), 0, 0); z.lR.kn.rotation.set(v(11), 0, 0); z.lL.ft.rotation.set(0, 0, 0); z.lR.ft.rotation.set(0, 0, 0);
  if (U.t < .35) { const bk = smooth(U.t / .35); ZG(z).forEach((o, j) => { _q3.copy(o.quaternion); o.quaternion.copy(U.snap[j]).slerp(_q3, bk); }); }
  if (U.t >= end) { z.getup = null; z.stun = .3; z.hitN = 0; z.body.rotation.set(0, 0, 0); z.body.position.set(0, 0, 0);
    if (U.crawl) { z.g.position.x += Math.sin(z.yaw) * .92; z.g.position.z += Math.cos(z.yaw) * .92; } z.g.position.y = 0; if (Math.random() < .6) AU.snarl(z.g.position); } }
/* ---- attacks that actually reach you ---- */
const ATK = { punch: { dur: .75, c: .55, dmg: 12, reach: 1.15 }, grab: { dur: 1.5, c: .88, dmg: 22, reach: 1.1 }, bite: { dur: .85, c: .6, dmg: 16, reach: 1.1 }, kick: { dur: .8, c: .5, dmg: 14, reach: 1.3 },
  headbutt: { dur: .75, c: .55, dmg: 11, reach: 1.05 }, flail: { dur: .7, c: .5, dmg: 9, reach: 1.15 }, ankle: { dur: .95, c: .6, dmg: 9, reach: 1.6 } };
const LUNGE = { punch: .25, grab: .2, bite: .4, kick: .05, headbutt: .35, flail: .2, ankle: .3 };
function pickAtk(z, armsN) { if (z.legs === 0) return 'ankle'; const o = [];
  if (z.headless > 0) { o.push('flail', 'flail'); if (z.legs === 2) o.push('kick'); return pick(o); }
  if (armsN) o.push('punch', 'punch'); if (armsN === 2) o.push('grab'); o.push('bite'); if (!armsN) o.push('headbutt', 'headbutt'); if (z.legs === 2) o.push('kick'); return pick(o); }
function atkTick(z, dt, dist, armsN) { const pos = z.g.position, onTg = z.tg && !z.tgOff, P = onTg ? z.tg : G.pl.p;
  if (z.atk) { const A = z.atk, D = ATK[A.type], u0 = A.t / D.dur; A.t += dt; const u = A.t / D.dur;
    if (A.type === 'grab' && !onTg && u > .3 && u < .86 && dist < 1.25) G.pl.held = .12;
    if (u0 < D.c && u >= D.c) { const facing = Math.cos(Math.atan2(P.x - pos.x, P.z - pos.z) - z.yaw) > .45; if (dist < D.reach && facing && !G.pl.dead && !(onTg && G.pl.p.y > 1.5)) { if (onTg) { if (G.lvHitTg) G.lvHitTg(z, D.dmg); } else if (G.pl.p.y < 1.4) hurtPlayer(D.dmg, z, A.type); else AU.whoosh(pos); } else AU.whoosh(pos); }
    if (u >= 1) { z.atk = null; z.atkCd = rnd(.5, 1.1); } return; }
  if (z.stun <= 0 && z.atkCd <= 0 && !G.pl.dead && dist < (z.legs === 0 ? 1.45 : 1.0)) { const type = pickAtk(z, armsN);
    z.atk = { type, t: 0, side: !z.parts.fArmR.gone && (z.parts.fArmL.gone || Math.random() < .5) ? 1 : -1 }; if (z.headless <= 0) AU.snarl(pos); } }
function zTick(z, dt, t) {
  z.life += dt; z.hitT -= dt; z.atkCd -= dt; const pos = z.g.position; if (z.tg && !z.tgOff && Math.hypot(G.pl.p.x - pos.x, G.pl.p.z - pos.z) < 3.2) z.tgOff = true; const P = z.tg && !z.tgOff ? z.tg : G.pl.p;
  for (const k in z.re) { const s = z.re[k]; s.v += (-90 * s.x - 11 * s.v) * dt; s.x += s.v * dt; }
  z.bleed.forEach(b => { if (b.t <= 0) return; b.t -= dt; if (Math.random() < (b.big ? 1 : b.t * .9) * dt * 20) { const wp = b.o.getWorldPosition(V3()), up = V3(0, 1, 0).applyQuaternion(b.o.getWorldQuaternion(new T.Quaternion())); bloodBurst(wp, up, b.big ? 4 : 2, (b.big ? 2.6 : 1.6) * Math.min(1, b.t)); } });
  if (z.biting) { biteTick(z, dt, t); return; }
  if (z.fin) { finTick(z, dt, t); return; }
  if (z.boss) { bossTick(z, dt, t); return; }
  if (z.dorm && !z.rag) { if (Math.hypot(G.pl.p.x - z.g.position.x, G.pl.p.z - z.g.position.z) > 15 && z.hp >= 100) { z.g.rotation.set(0, z.yaw, 0); zPose(z, t, 0); return; } z.dorm = false; AU.snarl(z.g.position); }
  if (z.rag) { ragStep(z, dt); ragApply(z); const pel = z.rag.P[0].p;
    if (pel.y < -2.5 && !z.voidC) { z.voidC = 1; G.stats.voided++; if (!z.dead) { z.dead = true; z.deadT = 0; G.stats.kills++; } drawBoard(); hudToast(pick(['🕳️ YEETED INTO THE VOID', '🕳️ bye bye ' + z.name + ' 👋', '🕳️ the void says thanks'])); AU.groan(pel, 1.5); }
    if (pel.y < -70) { zRemove(z); return; }
    if (z.dead) { z.deadT += dt; if (z.jaw) z.jaw.rotation.x = z.jawOpen; if (z.deadT > 24) z.rag.sink += dt * .25; if (z.deadT > 28) zRemove(z); return; }
    z.downT -= dt; if (z.downT <= 0 && (z.rag.still > .3 || z.rag.t > 6) && onPlat(pel.x, pel.z)) { z.ko = false; beginGetUp(z); } return; }
  if (z.getup) { getupTick(z, dt); return; }
  if (z.grabbed) return;
  if (!onPlat(pos.x, pos.z)) { const d = z.kb.lengthSq() > .01 ? z.kb.clone().normalize() : V3(Math.sin(z.yaw), 0, Math.cos(z.yaw)); startRag(z, d, Math.max(1.5, z.kb.length())); return; }
  if (z.headless > 0) { z.headless -= dt; if (z.headless <= 0) { zKill(z, V3(Math.sin(z.yaw), 0, Math.cos(z.yaw)), false, null, 1); hudToast('🫥 …and down it goes'); return; } }
  const dx = P.x - pos.x, dz = P.z - pos.z, dist = Math.max(0, Math.hypot(dx, dz) - (P === G.pl.p ? 0 : z.tgR || 0));
  z.stun -= dt; z.stunK += ((z.stun > 0 ? 1 : 0) - z.stunK) * Math.min(1, dt * 3); z.fl = Math.max(0, z.fl - dt * 2.2);
  const armsN = (z.parts.fArmL.gone ? 0 : 1) + (z.parts.fArmR.gone ? 0 : 1);
  let sp = 0, want = Math.atan2(dx, dz); if (z.headless > 0) want += Math.sin(z.life * 1.3) * .5;
  const reachD = z.legs === 0 ? 1.2 : .78;
  if (z.stun > 0) { sp = .3 * z.stunK; want = z.yaw + Math.sin(t * 1.7 + z.ph) * .9; }
  else if (!z.atk) { sp = z.legs === 2 ? z.speed * (.65 + .35 * z.limp) : z.legs === 1 ? z.speed * .6 * (.3 + .7 * Math.abs(Math.sin(z.ph))) : armsN ? .6 * (.25 + .75 * Math.max(0, -Math.cos(z.ph))) : .18;
    if (z.headless > 0) sp *= .65; if (dist < reachD) sp = 0; }
  z.yaw = lerpAngle(z.yaw, want, dt * (z.runner ? 5 : 2.5) * (z.stun > 0 ? .4 : 1));
  if (G.zones && sp > 0) { const ok = a => onPlat(pos.x + Math.sin(a) * 1.4, pos.z + Math.cos(a) * 1.4); if (!ok(z.yaw)) for (const dd of [.5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) if (ok(z.yaw + dd)) { z.yaw += dd * Math.min(1, dt * 6); break; } }
  const ox0 = pos.x, oz0 = pos.z; pos.x += Math.sin(z.yaw) * sp * dt; pos.z += Math.cos(z.yaw) * sp * dt; if (z.kb.lengthSq() < .3) { if (G.zones) { if (!(onPlat(pos.x + .4, pos.z) && onPlat(pos.x - .4, pos.z) && onPlat(pos.x, pos.z + .4) && onPlat(pos.x, pos.z - .4))) { pos.x = ox0; pos.z = oz0; } } else { pos.x = clamp(pos.x, -PH + .4, PH - .4); pos.z = clamp(pos.z, -PH + .4, PH - .4); } } pos.addScaledVector(z.kb, dt); z.kb.multiplyScalar(Math.exp(-5 * dt));
  G.zombies.forEach(o => { if (o === z || o.dead || o.rag) return; const ex = pos.x - o.g.position.x, ez = pos.z - o.g.position.z, d = Math.hypot(ex, ez), rr = o.boss ? 1.2 : .6, kk = o.boss ? 1 : .5; if (d < rr && d > 1e-4) { pos.x += ex / d * (rr - d) * kk; pos.z += ez / d * (rr - d) * kk; } });
  circlePush(pos, .3, G.sol); { const Q2 = G.pl.p, pd = Math.hypot(pos.x - Q2.x, pos.z - Q2.z), mn = z.legs === 0 ? .9 : .5; if (pd < mn && pd > 1e-4 && Q2.y < 1) { pos.x = Q2.x + (pos.x - Q2.x) / pd * mn; pos.z = Q2.z + (pos.z - Q2.z) / pd * mn; } }
  pos.y = 0; z.g.rotation.set(0, z.yaw, 0); z.ph += dt * (z.legs === 0 ? 3.4 : z.legs === 1 ? 5.2 : sp * (z.runner ? 3.4 : 4.2) + .4);
  { const sv = Math.floor(z.ph / PI); if (sv !== z.sv) { z.sv = sv; if (sp > .2 && Math.hypot(pos.x - G.pl.p.x, pos.z - G.pl.p.z) < 16 && (G.zsN = (G.zsN || 0) + 1) <= 3) AU.zstep(pos, z.runner, z.legs); } }
  atkTick(z, dt, dist, armsN);
  z.groan -= dt; if (z.groan <= 0) { z.groan = rnd(2.5, 6); if (z.headless > 0) AU.gurgle(pos); else { AU.groan(pos); z.talk = 1; } } z.talk = Math.max(0, (z.talk || 0) - dt);
  zPose(z, t, sp);
  if (dist > 140) zRemove(z);
}
function zPose(z, t, sp) {
  const R = z.re, w = z.ph, amp = clamp(sp / 1.4, 0, 1.2), sk = z.stunK, c = Math.cos(z.yaw), s = Math.sin(z.yaw);
  const A = z.atk, D = A && ATK[A.type], u = A ? clamp(A.t / D.dur, 0, 1) : 0;
  const wind = A ? smooth(clamp(u / (D.c * .8), 0, 1)) * (1 - smooth(clamp((u - D.c * .8) / .12, 0, 1))) : 0;
  const str = A ? smooth(clamp((u - D.c * .8) / (D.c * .2 + .03), 0, 1)) * (1 - smooth(clamp((u - D.c - .05) / (1 - D.c), 0, 1))) : 0;
  const lunge = A ? str * LUNGE[A.type] : 0, crawl = z.legs === 0, hop = z.legs === 1, lostL = z.parts.thighL.gone || z.parts.shinL.gone;
  z.body.rotation.set(crawl ? 1.42 : 0, 0, sk * Math.sin(t * 2.1 + z.ph) * .09 + (hop ? (lostL ? -.1 : .1) : 0));
  z.body.position.set(0, 0, crawl ? -.92 + lunge : lunge);
  z.hips.position.set(0, .95 + (hop ? -.08 + Math.abs(Math.sin(w)) * .13 : Math.abs(Math.cos(w)) * .03 * amp) - sk * .05 - (R.lL.x + R.lR.x) * .1, 0);
  z.hips.rotation.set(0, crawl ? 0 : Math.sin(w) * .12 * amp, crawl ? Math.sin(w) * .15 : Math.sin(w) * .07 * amp);
  const flx = z.fdir.x * c - z.fdir.z * s, flz = z.fdir.x * s + z.fdir.z * c;
  let spX = (z.runner ? .35 : .22) + z.fl * flz * .5 + sk * .25 + R.gut.x * .8, spY = Math.sin(w) * -.1 * amp + R.tw.x * .5, spZ = Math.sin(w * .5) * .08 - z.fl * flx * .4;
  let nkX = -.1 + z.fl * flz * .4 + sk * .35 - R.head.x * .8 - R.gut.x * .3, nkY = -R.tw.x * .5, nkZ = Math.sin(t * .6 + z.ph * .1) * .2 + sk * Math.sin(t * 1.3 + z.ph) * .4;
  if (crawl) { spX = -.35 + Math.sin(w) * .1; nkX = -1.0 - R.head.x * .5; }
  if (A) { switch (A.type) { case 'bite': spX += -.2 * wind + .75 * str; nkX += .45 * str; break; case 'headbutt': spX += -.35 * wind + .85 * str; nkX += .35 * str; break;
    case 'grab': spX += .25 * wind + .3 * str; nkX += .5 * str; break; case 'kick': spX -= .35 * (wind + str); break; case 'punch': spY += A.side * (.45 * wind - .55 * str); break; case 'ankle': nkX += .4 * str; break; } }
  z.spine.rotation.set(spX, spY, spZ); z.neck.rotation.set(nkX, nkY, nkZ);
  if (z.jaw) z.jaw.rotation.x = z.jawOpen + (z.talk > 0 ? .2 + Math.sin(t * 18) * .1 : 0) + (A && (A.type === 'bite' || A.type === 'grab' || A.type === 'ankle') ? .5 * wind - .3 * str : 0);
  const reach = (z.runner ? -1.0 : -1.35) * (1 - sk * .85);
  [z.aL, z.aR].forEach((ar, i) => { const sg = i ? 1 : -1, ph = w + (i ? PI : 0), ra = i ? R.aR.x : R.aL.x; let sx, sz, ex;
    if (crawl) { const kk = (Math.sin(ph) + 1) / 2; sx = lerp(-1.55, -3.0, kk); sz = sg * .25; ex = -.15 - (1 - kk) * 1.3; }
    else { sx = reach + Math.sin(ph * .5 + i) * .12 + (z.runner ? Math.sin(ph) * .6 * amp : 0) + sk * Math.sin(t * 1.1 + i) * .1; sz = sg * (.16 + sk * .05); ex = -.25 - (z.runner ? .6 : 0) - sk * .1;
      if (hop) { sz = sg * (.5 + Math.sin(w * 2 + i) * .15); sx = -.6 + Math.sin(ph) * .3; }
      if (z.headless > 0) { sx = -1.2 + Math.sin(t * 6 + i * 2) * .9; sz = sg * (.3 + Math.sin(t * 4 + i) * .3); ex = -.4 + Math.sin(t * 7 + i) * .4; } }
    sx += ra * 1.1 + R.gut.x * .5; sz += sg * ra * .35; ex -= R.gut.x * .8;
    if (A) { const me = A.side === sg, k2 = Math.max(wind, str);
      if (A.type === 'punch' && me) { sx = lerp(lerp(sx, .35, wind), -1.7, str); ex = lerp(lerp(ex, -1.7, wind), -.05, str); sz = sg * .05; }
      else if (A.type === 'grab') { sx = lerp(sx, -1.55, k2); sz = lerp(sz, -sg * .22, k2); ex = lerp(ex, -.9, wind); }
      else if (A.type === 'flail') { sx = lerp(lerp(sx, me ? .4 : -1.8, wind), me ? -1.9 : -.4, str); }
      else if (A.type === 'kick') { sz = sg * .45 * k2; }
      else if (A.type === 'ankle' && me) { sx = lerp(sx, -3.1, str); ex = lerp(ex, 0, str); } }
    ar.sho.rotation.set(sx, 0, sz); ar.elb.rotation.set(ex, 0, 0); });
  if (crawl) { [z.lL, z.lR].forEach((l, i) => { l.hip.rotation.set(.1 + Math.sin(w + i) * .08, 0, 0); l.kn.rotation.set(.2, 0, 0); }); return; }
  [z.lL, z.lR].forEach((l, i) => { const ph = w + (i ? PI : 0), lim = i ? z.limp : 1, rl = i ? R.lR.x : R.lL.x, lost = i ? (z.parts.thighR.gone || z.parts.shinR.gone) : lostL; let hx, kx;
    if (hop) { if (lost) { hx = .25 + Math.sin(w * 2) * .25; kx = .3; } else { const hp2 = Math.abs(Math.sin(w)); hx = -.15 - (1 - hp2) * .25; kx = (1 - hp2) * .7; } }
    else { hx = -Math.sin(ph) * .5 * amp * lim - sk * .12 + sk * Math.sin(t * 1.7 + i * 2) * .15; kx = Math.max(0, Math.sin(ph - .9)) * .9 * amp * lim + sk * .25; }
    hx -= rl * .5; kx += rl * 1.1;
    if (A && A.type === 'kick' && i === 1) { hx = lerp(lerp(hx, -.4, wind), -1.45, str); kx = lerp(lerp(kx, 1.7, wind), .05, str); }
    l.hip.rotation.set(hx, 0, 0); l.kn.rotation.set(kx, 0, 0); l.ft.rotation.set(-.1 * amp, 0, 0); });
}
/* ---- ✊ neck grab: choke, red mist, slam ---- */
function buildGrabHand() { const g = new T.Group(), glove = MS({ map: G.X.fabric.map, normalMap: G.X.fabric.normalMap, color: 0x3a3c38, roughness: .9 }), sleeve = MS({ map: G.X.fabric.map, color: 0x4b5340, roughness: .95 });
  const palm = new T.Mesh(G.geo.sph, glove); palm.scale.set(.045, .05, .022); palm.position.set(0, 0, .06); g.add(palm);
  for (let i = 0; i < 4; i++) { const f = new T.Mesh(new T.TorusGeometry(.056, .0095, 6, 12, PI * .85), glove); f.rotation.set(PI / 2, 0, PI * .1); f.position.y = -.028 + i * .019; g.add(f); }
  const th = new T.Mesh(new T.TorusGeometry(.056, .011, 6, 10, PI * .6), glove); th.rotation.set(PI / 2, 0, PI * 1.05); g.add(th);
  const arm = new T.Mesh(new T.CylinderGeometry(.036, .042, .16, 12), glove); arm.rotation.x = PI / 2 - .25; arm.position.set(.01, -.02, .14); g.add(arm); void sleeve;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
function tryGrab() { const pl = G.pl; if (G.grab || pl.dead || G.reloading || pl.hang || pl.mantle) return false; let best = null, bd = 9;
  for (const z of G.zombies) { if (z.dead || z.boss || z.rag || z.getup || z.biting || z.headless > 0 || z.legs === 0) continue; const dx = z.g.position.x - pl.p.x, dz = z.g.position.z - pl.p.z, d = Math.hypot(dx, dz); if (d > 1.75) continue;
    const ang = Math.abs(((Math.atan2(-dx, -dz) - pl.yaw + PI) % TAU + TAU) % TAU - PI); if (ang < .65 && d < bd) { bd = d; best = z; } }
  if (!best) return false; G.grab = { z: best, t: 0, choke: 0, gurg: 0, slam: false }; best.grabbed = true; G.grab.z0 = best.g.position.clone(); best.atk = null; best.stun = 0; best.kb.set(0, 0, 0);
  best.neck.add(G.gHand); G.gHand.position.set(0, .05, 0); G.gHand.rotation.set(0, 0, 0); G.lhVis = false; G.gArm.visible = true; AU.whoosh(G.cam.position); setTimeout(() => G && G.grab && AU.catchM(), 150); AU.snarl(best.g.position);
  if (!G.grabTip) { G.grabTip = 1; hudToast('✊ NECK GRAB · hold = choke · hold LMB = gun in mouth · jump + look down = SLAM'); } return true; }
function releaseGrab(keep) { const Gb = G.grab; if (!Gb) return; G.grab = null; const z = Gb.z; z.grabbed = false; z.g.rotation.set(0, z.yaw, 0); if (G.gHand.parent) G.gHand.parent.remove(G.gHand); G.lhVis = true; G.gArm.visible = false; G.gHand.scale.setScalar(1); G.fovAdd = 0;
  if (!keep && !z.dead && !z.rag) { z.g.position.y = 0; z.stun = 1.1; z.kb.set(-Math.sin(G.pl.yaw) * 1.5, 0, -Math.cos(G.pl.yaw) * 1.5); } }
function grabPose(z, t, k) {
  z.body.rotation.set(0, 0, Math.sin(t * 5) * .12 * k); z.body.position.set(0, 0, 0); z.hips.position.set(0, .95, 0); z.hips.rotation.set(0, 0, 0);
  z.spine.rotation.set(-.12 + Math.sin(t * 6) * .1 * k, Math.sin(t * 4) * .2 * k, 0); z.neck.rotation.set(-.5, 0, Math.sin(t * 3) * .2 * k);
  if (z.jaw) z.jaw.rotation.x = .3 + Math.abs(Math.sin(t * 14)) * .4 * k;
  [z.aL, z.aR].forEach((a, i) => { const sg = i ? 1 : -1; a.sho.rotation.set(-.9 + Math.sin(t * 7 + i * 2) * .5 * k, 0, sg * (.55 + Math.sin(t * 5 + i) * .3 * k)); a.elb.rotation.set(-.6 + Math.sin(t * 8 + i) * .5 * k, 0, 0); });
  [z.lL, z.lR].forEach((l, i) => { l.hip.rotation.set(Math.sin(t * 9 + i * PI) * .55 * k - .1, 0, 0); l.kn.rotation.set(.3 + Math.max(0, Math.sin(t * 9 + i * PI + 1)) * .8 * k, 0, 0); l.ft.rotation.set(.3, 0, 0); }); }
function grabTick(dt, t) { const Gb = G.grab; if (!Gb) return; const z = Gb.z, pl = G.pl, cam = G.cam;
  if (z.dead || z.rag || !G.zombies.includes(z) || pl.dead) { z.g.rotation.set(0, z.yaw, 0); releaseGrab(true); return; }
  Gb.t += dt; Gb.choke += dt; const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), k = 1 - clamp(Gb.choke / 4, 0, .85);
  z.yaw = Math.atan2(-fx, -fz); grabAim(Gb, z, pl, dt);
  z.g.position.set(cam.position.x + fx * .72, cam.position.y - 1.7 + clamp(pl.pitch * .5, -.35, .15), cam.position.z + fz * .58);
  if (Gb.z0) { const u = smooth(clamp(Gb.t / .2, 0, 1)), tp = z.g.position.clone(); z.g.position.lerpVectors(Gb.z0, tp, u); if (u >= 1) Gb.z0 = null; }
  grabPose(z, t, k); grabLean(Gb, z); chokeFx(Gb, z, t, dt); if (!G.grab) return; if (Gb.slam) slamFall(Gb, pl, dt);
  Gb.gurg -= dt; if (Gb.gurg <= 0) { Gb.gurg = rnd(.45, .8); AU.gurgle(z.g.position); }
  if (!pl.onG && pl.pitch < -.45) { if (!Gb.slam) hudToast('⬇️ SLAM INCOMING'); Gb.slam = true; }
  if (Gb.slam && pl.onG) { doSlam(z); return; }
  if (Gb.choke >= 4) { releaseGrab(true); z.ko = true; z.g.position.y = Math.max(0, z.g.position.y); startRag(z, V3(fx, 0, fz), .5); z.downT = 7; hudToast('😵 lights out… (for now)'); AU.thud(z.g.position, .4); } }
/* ---- 🫳 choke v2: lunge, connected arm, tilt, gun-in-mouth finisher ---- */
function buildGrabArm() { const g = new T.Group(), m = MS({ map: G.X.fabric.map, color: 0x4b5340, roughness: .95 }), gl = MS({ map: G.X.fabric.map, color: 0x3a3c38, roughness: .9 });
  const up = new T.Mesh(new T.CylinderGeometry(.034, .04, 1, 14, 1, true), m), lo = new T.Mesh(new T.CylinderGeometry(.028, .034, 1, 14, 1, true), m), el = new T.Mesh(G.geo.sph, m); el.scale.set(.036, .04, .036);
  const cuff = new T.Mesh(new T.TorusGeometry(.03, .008, 6, 14), gl);
  [up, lo, el, cuff].forEach(o => { o.castShadow = true; g.add(o); }); g.userData = { up, lo, el, cuff }; g.visible = false; G.scene.add(g); return g; }
const _Y = new T.Vector3(0, 1, 0);
function seg(o, a, b) { const d = b.clone().sub(a), L = d.length(); o.position.copy(a).addScaledVector(d, .5); o.scale.set(1, Math.max(.001, L), 1); o.quaternion.setFromUnitVectors(_Y, d.normalize()); }
function chokeFx(Gb, z, t, dt) { const cam = G.cam, H = G.gHand, lu = smooth(clamp(Gb.t / .16, 0, 1));
  cam.updateMatrixWorld(); z.g.updateMatrixWorld(true); { const mk = Gb.mk || 0, tgt = cam.localToWorld(V3(lerp(.05, .1, mk), lerp(-.15, -.05, mk), lerp(-.6, -.58, mk))), src = (mk > .5 ? z.head : z.neck).getWorldPosition(V3());
    const d = tgt.sub(src), w = smooth(clamp(Gb.t / .2, 0, 1)); Gb.pin = Gb.pin || V3(); Gb.pin.lerp(d.multiplyScalar(w), Math.min(1, dt * 18)); z.g.position.add(Gb.pin); z.g.position.y = Math.max(z.g.position.y, G.pl.p.y - .2); z.g.updateMatrixWorld(true); }
  // the hand LEAPS from your shoulder to the neck
  if (lu < 1) { const st = z.neck.worldToLocal(cam.localToWorld(V3(-.16, -.2, -.2))); H.position.lerpVectors(st, V3(0, .05, 0), lu); }
  else { const mk = Gb.mk || 0; H.position.set(Math.sin(t * 40) * .004 - mk * .17, .05 - mk * .2, mk * .04); const sq = 1 - Math.max(0, Math.sin(t * 7)) * .12; H.scale.set(sq, 1, sq); }
  G.fovAdd = Math.sin(lu * PI) * 7 - (Gb.mk || 0) * 14;
  // view tilts sideways while you choke
  G.camRoll = lerp(G.camRoll || 0, (-.3 + Math.sin(t * 6) * .03) * lu * (1 - (Gb.mk || 0) * .5), Math.min(1, dt * 14));
  // arm: your shoulder → elbow → the glove's wrist
  const A = G.gArm, sh = cam.localToWorld(V3(-.36, -.3, .02)), wr = H.localToWorld(V3(.01, -.02, .22)), mid = sh.clone().lerp(wr, .5);
  const out = V3(-1, -.6, 0).applyQuaternion(cam.quaternion).multiplyScalar(Math.max(0, .5 - sh.distanceTo(wr)) * .4); mid.add(out);
  seg(A.userData.up, sh, mid); seg(A.userData.lo, mid, wr); A.userData.el.position.copy(mid); A.userData.cuff.position.copy(wr); A.userData.cuff.quaternion.copy(A.userData.lo.quaternion).multiply(new T.Quaternion().setFromAxisAngle(V3(1, 0, 0), PI / 2));
  // 🔫 gun in the mouth
  if (Gb.mouth !== undefined) { Gb.mouth += dt; Gb.mk = smooth(clamp(Gb.mouth / .25, 0, 1)); Gb.choke = Math.min(Gb.choke, 3.5);
    if (z.jaw) z.jaw.rotation.x = .85 + Math.sin(t * 20) * .05; z.neck.rotation.x = -.3; z.head.rotation.x = -.15; [z.aL, z.aR].forEach((a, i) => { a.sho.rotation.set(-1.45 + Math.sin(t * 16 + i) * .2, 0, (i ? 1 : -1) * .35); a.elb.rotation.x = -.9 + Math.sin(t * 13 + i) * .2; }); z.body.rotation.z = Math.sin(t * 11) * .06 * Gb.mk;
    Gb.gag = (Gb.gag || 0) - dt; if (Gb.gag <= 0) { Gb.gag = rnd(.25, .4); AU.gurgle(z.g.position); } G.shake = Math.max(G.shake, .08 * Gb.mk);
    if (!G.trigHeld) Gb.rel = true; if (Gb.rel && Gb.mouth > .28) mouthShot(z); } }
function mouthShot(z) { const Gb = G.grab, cam = G.cam, fx = -Math.sin(G.pl.yaw), fz = -Math.cos(G.pl.yaw);
  if (G.ammo <= 0) { AU.dry(); Gb.mouth = undefined; Gb.mk = 0; hudToast('🫥 *click* … awkward'); return; }
  G.ammo--; G.stats.shots++; G.stats.hits++; G.stats.heads = (G.stats.heads || 0) + 1; G.slideK = 1; G.trigK = 1; G.flashT = .07; AU.shot(); casing(); G.smokeN = 8;
  const hp = z.head.localToWorld(V3(0, .1, 0)); G.mLight.position.copy(hp); G.mLight.intensity = 8;
  bloodBurst(hp, V3(fx, .4, fz).normalize(), 90, 3.6); for (let i = 0; i < 14; i++) puff(hp, { c: pick([0x8a0606, 0xa01010]), life: rnd(.8, 1.6), s0: .1, s1: rnd(.6, 1.2), o: .6, v: V3(fx * rnd(2, 5) + rnd(-.6, .6), rnd(0, 1.5), fz * rnd(2, 5) + rnd(-.6, .6)) });
  decal(V3(hp.x + fx * 2.2, .012, hp.z + fz * 2.2), V3(0, 1, 0), .8, 'blood'); AU.flesh(hp, true); AU.mist(hp); G.shake = Math.max(G.shake, .7); G.slowmo = .4; G.camRoll = .12; G.splat = .4; G.camKick += .03;
  releaseGrab(true); z.g.position.y = Math.max(0, G.pl.p.y); z.g.position.x += fx * .35; z.g.position.z += fz * .35; z.fin = { t: 0 }; z.atk = null; z.stun = 0; hitmarker(true, true);
  hudToast(pick(['🔫 SAY AHHH', '🔫 open wide!', '🔫 ' + z.name + ' had a big mouth'])); }
function finTick(z, dt, t) { if (z.rag || z.dead) { z.fin = null; return; } const F = z.fin; F.t += dt; const k = smooth(clamp(F.t / .45, 0, 1)); z.body.rotation.set(0, 0, 0); z.body.position.set(0, 0, 0);
  z.hips.position.set(0, lerp(.95, .5, k), -.05 * k); z.hips.rotation.set(0, 0, 0); z.spine.rotation.set(lerp(-.1, .35, k), 0, Math.sin(F.t * 3) * .05); z.neck.rotation.set(F.t < .1 ? lerp(-.85, -1.35, F.t / .1) : lerp(-1.35, .95, smooth(clamp((F.t - .1) / .35, 0, 1))), 0, .2 * k); if (F.t > .45) z.spine.rotation.x += Math.sin((F.t - .45) * 9) * .06 * Math.max(0, 1 - (F.t - .45) * 1.5); if (z.jaw) z.jaw.rotation.x = .7;
  [z.aL, z.aR].forEach((a, i) => { a.sho.rotation.set(lerp(-1.2, .15, k), 0, (i ? -1 : 1) * .12); a.elb.rotation.set(-.15, 0, 0); });
  [z.lL, z.lR].forEach((l, i) => { l.hip.rotation.set(lerp(0, -.05, k), 0, (i ? -1 : 1) * .06 * k); l.kn.rotation.set(lerp(.1, 1.55, k), 0, 0); l.ft.rotation.set(.5 * k, 0, 0); });
  if (F.t > .45 && !F.thud) { F.thud = 1; AU.thud(z.g.position, .45); puff(z.g.position.clone().setY(z.g.position.y + .05), { c: 0x8a96a3, life: .8, s0: .2, s1: .8, o: .35, v: V3(0, .3, 0) }); }
  if (F.t > 1.15) { z.fin = null; const fx = -Math.sin(G.pl.yaw), fz = -Math.cos(G.pl.yaw); zKill(z, V3(-fx, -.4, -fz).normalize(), true, z.head.getWorldPosition(V3()), .9); hudToast('🪦 ' + z.name + ' has left the chat'); } }
function doSlam(z) { const pl = G.pl, fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), Gb0 = G.grab; releaseGrab(true);
  z.g.position.set(pl.p.x + fx * .9, pl.p.y, pl.p.z + fz * .9); z.g.updateMatrixWorld(true); G.stats.slams++; z.hp -= 85;
  startRag(z, V3(fx, 0, fz), .5); z.rag.P.forEach(q => q.v.set(fx * 1.2 + rnd(-.5, .5), -10, fz * 1.2 + rnd(-.5, .5)));
  const p = V3(pl.p.x + fx * .9, pl.p.y + .05, pl.p.z + fz * .9); bloodBurst(p.clone().setY(p.y + .3), V3(0, 1, 0), 60, 3); decal(V3(p.x, p.y + .012, p.z), V3(0, 1, 0), .9, 'blood');
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; puff(p, { c: 0x8a96a3, life: 1, s0: .2, s1: 1, o: .45, v: V3(Math.cos(a) * 4, .4, Math.sin(a) * 4) }); }
  AU.slam(p); AU.flesh(p, true); G.shake = 1; G.slowmo = .3; G.camKick -= .05; G.splat = .6; slamBoom(p, z, Gb0);
  if (z.hp <= 0) zKill(z, V3(fx, -1, fz).normalize(), false, p, .5); else z.downT = 3; hudToast(pick(['🤼 SLAMMED!', '🤼 BODY SLAM!', '🤼 ' + z.name + ' felt that'])); drawBoard(); }
function redMist(z, dir) { const P = z.parts.head; if (P.gone) return; const hp = z.head.localToWorld(V3(0, .1, 0)); sever(z, P, dir, hp, true);
  bloodBurst(hp, V3(0, 1, 0), 200, 4.5); for (let i = 0; i < 28; i++) puff(hp.clone().add(V3(rnd(-.15, .15), rnd(-.15, .15), rnd(-.15, .15))), { c: pick([0x8a0606, 0xa01010, 0x6a0404]), life: rnd(1.2, 2.4), s0: .2, s1: rnd(1.2, 2.6), o: .65, v: V3(rnd(-2, 2), rnd(-.5, 2.5), rnd(-2, 2)) });
  for (let i = 0; i < 6; i++) decal(V3(hp.x + rnd(-1.5, 1.5), .012, hp.z + rnd(-1.5, 1.5)), V3(0, 1, 0), rnd(.3, .7), 'blood');
  AU.mist(hp); G.splat = 1; G.slowmo = .55; G.stats.mists = (G.stats.mists || 0) + 1; hudToast('💥 RED MIST'); zKill(z, dir, true, hp, 1.2); }
/* ---- the killer zombie bites your head (death cinematic) ---- */
function biteTick(z, dt, t) { const pl = G.pl, cam = G.cam, fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
  z.yaw = Math.atan2(-fx, -fz); z.g.rotation.set(0, z.yaw, 0); z.atk = null;
  if (z.legs === 0) { z.g.position.set(pl.p.x + fx * .8, 0, pl.p.z + fz * .8); zPose(z, t, 0); z.neck.rotation.x = -1.2; }
  else { z.g.position.set(cam.position.x + fx * .55, cam.position.y - 1.5, cam.position.z + fz * .55); z.body.rotation.set(0, 0, Math.sin(t * 6) * .06); z.body.position.set(0, 0, 0);
    z.spine.rotation.set(.5, 0, 0); z.neck.rotation.set(.15 + Math.sin(t * 9) * .1, 0, Math.sin(t * 4) * .15); [z.aL, z.aR].forEach((a, i) => { a.sho.rotation.set(-1.75, 0, (i ? -1 : 1) * .3); a.elb.rotation.set(-.7, 0, 0); }); }
  const ch = Math.abs(Math.sin(t * 9)); if (z.jaw) z.jaw.rotation.x = .15 + ch * .7;
  z.chompT = (z.chompT || 0) - dt; if (z.chompT <= 0 && G.deathT < 1.4) { z.chompT = .35; AU.bite(); G.splat = 1; G.shake = Math.max(G.shake, .6); bloodBurst(cam.position.clone().add(V3(fx * .25, -.05, fz * .25)), V3(0, 1, 0), 16, 1.6); } }
function zRemove(z) { const i = G.zombies.indexOf(z); if (i >= 0) G.zombies.splice(i, 1); if (G.grab && G.grab.z === z) releaseGrab(true); G.scene.remove(z.g); }
function gibTick(dt) { for (let i = G.gibs.length - 1; i >= 0; i--) { const g = G.gibs[i]; g.t += dt;
  if (!g.rest) { g.v.y -= 9.8 * dt; g.o.position.addScaledVector(g.v, dt); g.o.rotation.x += g.w.x * dt; g.o.rotation.y += g.w.y * dt; g.o.rotation.z += g.w.z * dt; g.o.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(g.o); if (bb.min.y < 0 && bb.min.y > -.8 && onPlat(g.o.position.x, g.o.position.z)) { g.o.position.y -= bb.min.y; if (g.v.y < -1.2) { AU.thud(g.o.position, .25); bloodBurst(g.o.position, V3(0, 1, 0), 6, 1.2); if (Math.random() < .7) decal(V3(g.o.position.x, .012, g.o.position.z), V3(0, 1, 0), rnd(.25, .5), 'blood'); }
      g.v.y *= -.3; g.v.x *= .55; g.v.z *= .55; g.w.multiplyScalar(.5); if (Math.abs(g.v.y) < .4 && g.v.lengthSq() < .3) { g.rest = true; const up = V3(0, 1, 0).applyQuaternion(g.o.quaternion); if (Math.abs(up.y) > .45) g.lay = new T.Quaternion().setFromUnitVectors(up, V3(up.x, 0, up.z).lengthSq() > 1e-3 ? V3(up.x, 0, up.z).normalize() : V3(1, 0, 0)).multiply(g.o.quaternion); } }
    const p = g.o.position; circlePush(p, .1, G.sol, .3, p.y); }
  if (g.rest && g.lay) { g.o.quaternion.slerp(g.lay, Math.min(1, dt * 7)); g.o.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(g.o); g.o.position.y -= bb.min.y; if (g.o.quaternion.angleTo(g.lay) < .02) { g.lay = null; AU.thud(g.o.position, .15); } }
  if (g.o.position.y < -60) g.t = 99;
  if (g.t > 30) { g.o.position.y -= dt * .2; if (g.t > 33) { G.scene.remove(g.o); G.gibs.splice(i, 1); } } } }

/* ================= 7 · player: movement, ledge grabs, mantling, death ================= */
function hurtPlayer(d, z, type) { const pl = G.pl; if (pl.dead || (G.lv && G.lv.st !== 'play')) return; buzz(type === 'shock' ? 140 : 45); if (z) G.lastBy = z; pl.hp -= d; pl.regenT = 4.5; G.dmgK = Math.min(1, G.dmgK + .6); G.shake = Math.max(G.shake, .4); AU.hurt();
  if (z) { const k = V3(pl.p.x - z.g.position.x, 0, pl.p.z - z.g.position.z).normalize(); G.dmgDir = Math.atan2(k.x, k.z);
    if (type === 'shock') { pl.v.addScaledVector(k, 7); pl.v.y = 4.2; pl.onG = false; G.rec.rx.v += 8; G.shake = Math.max(G.shake, .8); AU.punchHit(); hudToast('💥 SHOCKWAVE — jump over it!'); }
    else if (type === 'kick') { pl.v.addScaledVector(k, 6); pl.v.y = 2.6; pl.onG = false; G.rec.rx.v += 6; AU.punchHit(); hudToast('🦶 KICKED'); }
    else if (type === 'punch' || type === 'headbutt' || type === 'flail') { pl.v.addScaledVector(k, 2.5); G.rec.ry.v += (Math.random() < .5 ? -1 : 1) * 7; G.camRoll = (Math.random() < .5 ? -1 : 1) * .14; AU.punchHit(); }
    else { pl.v.addScaledVector(k, 1.5); G.rec.rx.v += 3; AU.bite(); G.splat = 1; bloodBurst(G.cam.position.clone().add(V3(-Math.sin(pl.yaw) * .4, -.1, -Math.cos(pl.yaw) * .4)), V3(0, 1, 0), 14, 1.5); }
    if (type === 'ankle') { pl.slowT = 1.2; hudToast('🦶 it grabbed your ankle!'); } }
  if (pl.hp <= 0) die(z); }
function die(z) { const pl = G.pl; pl.dead = true; pl.hp = 0; G.deathT = 0; G.lost = false; if (G.grab) releaseGrab(true); pl.hang = null; pl.mantle = null;
  G.killer = z && !z.boss && !z.dead && !z.rag && !z.getup ? z : null; if (G.killer) { G.killer.biting = true; G.killer.atk = null; } }
function deathTick(dt) { const pl = G.pl; G.deathT += dt; const d = G.deathT, k = G.killer, low = k && k.legs === 0;
  pl.eye += ((low ? .3 : d < 1.35 ? 1.45 : .4) - pl.eye) * Math.min(1, dt * (d < 1.35 ? 3 : 2));
  pl.roll += ((d < 1.35 ? .22 + Math.sin(d * 7) * .07 : .95) - pl.roll) * Math.min(1, dt * 3);
  if (k) pl.pitch += ((low ? -.55 : -.04) - pl.pitch) * Math.min(1, dt * 4);
  if (d < 1.35) G.shake = Math.max(G.shake, .45);
  G.ui.fade.style.opacity = clamp((d - 1.35) / 1.1, 0, 1);
  if (d > 2.6 && !G.lost) showLose(); }
function showLose() { G.lost = true; const S = G.stats, acc = S.shots ? Math.round(S.hits / S.shots * 100) : 0;
  const kb = G.killer || G.lastBy; G.ui.lname.textContent = G.loseMsg || (kb && kb.boss ? '👹 BIG GREG flattened you' : kb ? `🧟 ${kb.name} had you for dinner` : '🧟 the horde got you'); G.ui.lretry.textContent = G.lv ? 'RETRY LEVEL ' + G.lv.n : 'TRY AGAIN';
  G.ui.lstats.innerHTML = `<span>🧟 <b>${S.kills}</b> down</span><span>🎯 <b>${acc}%</b> accuracy</span><span>💀 <b>${S.heads}</b> headshots</span><span>🦴 <b>${S.limbs}</b> limbs</span>`;
  G.ui.lose.classList.add('on'); AU.jingle(); unlock(); }
function respawn() { const pl = G.pl; pl.dead = false; pl.hp = 100; pl.p.set(0, 0, 17.2); pl.v.set(0, 0, 0); pl.yaw = 0; pl.pitch = 0; pl.roll = 0; pl.eye = 1.62; pl.hang = null; pl.mantle = null;
  G.zombies.slice().forEach(zRemove); G.killer = null; G.lost = false; G.ui.lose.classList.remove('on'); G.ui.fade.style.opacity = 0; G.ammo = GL().mag; G.dmgK = 0; G.splat = 0; G.reloading = false; G.mag.visible = true; G.mag.position.set(0, 0, 0); hudToast('🩹 back on the line'); }
function groundAt(x, z, prevY) { let g = -Infinity; if (onPlat(x, z) && prevY > -1.2) g = 0;
  for (const b of G.sol) if (x > b.min.x - .1 && x < b.max.x + .1 && z > b.min.z - .1 && z < b.max.z + .1 && prevY >= b.max.y - .3 && b.max.y > g) g = b.max.y; return g; }
function tryMantle(pl, fwd) { if (pl.mantleCd > 0) return false; const px = pl.p.x + fwd.x * .5, pz = pl.p.z + fwd.z * .5;
  for (const b of G.sol) { if (px < b.min.x - .06 || px > b.max.x + .06 || pz < b.min.z - .06 || pz > b.max.z + .06) continue; const h = b.max.y - pl.p.y; if (h >= .3 && h <= 1.35 && Math.hypot(pl.v.x, pl.v.z) > 5) { const V = vaultPlan(pl, fwd, b, h); if (V) { pl.mantle = V; pl.v.set(0, 0, 0); pl.onG = false; AU.vault(); pkCombo('🏃 VAULT'); return true; } }
    if (h < .45 || h > 2.15) continue;
    const ax = (lo, hi, v) => hi - lo < .5 ? (lo + hi) / 2 : clamp(v, lo + .22, hi - .22);
    pl.mantle = { t: 0, dur: .3 + h * .17, a: pl.p.clone(), b: V3(ax(b.min.x, b.max.x, pl.p.x + fwd.x * .85), b.max.y, ax(b.min.z, b.max.z, pl.p.z + fwd.z * .85)), h }; pl.v.set(0, 0, 0); pl.onG = false; AU.mantle(); return true; }
  return false; }
function tryHang(pl) { if (pl.hangCd > 0 || pl.v.y > 0 || pl.p.y > -.15 || pl.p.y < -2.3 || onPlat(pl.p.x, pl.p.z)) return false;
  const E = zoneEdge(pl.p.x, pl.p.z), cx = E.x, cz = E.z, d = E.d; if (d > .85 || d < 1e-4) return false;
  pl.hang = { c: V3(cx, 0, cz), n: V3((pl.p.x - cx) / d, 0, (pl.p.z - cz) / d), t: 0 }; pl.v.set(0, 0, 0); AU.grabLedge(); G.shake = Math.max(G.shake, .25);
  if (!G.hangTip) { G.hangTip = 1; hudToast('🧗 LEDGE GRAB · W/SPACE climb · A/D shimmy · SPACE+A/D/S or look away = LEAP · S drop'); } return true; }
function playerTick(dt) {
  const pl = G.pl, K = G.keys, pr = G.press; if (pl.dead) { pl.v.set(0, 0, 0); for (const k in pr) delete pr[k]; return; }
  const f = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
  const fwd = V3(-Math.sin(pl.yaw), 0, -Math.cos(pl.yaw)), right = V3(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw));
  pl.mantleCd -= dt; pl.hangCd -= dt; pl.slowT -= dt; pl.held -= dt;
  // 🧗 hanging off the platform edge
  if (pl.hang) { const H = pl.hang; H.t += dt; const tan = V3(-H.n.z, 0, H.n.x), mv = right.dot(tan) * s * 1.3 * dt; if (H.box) hangBoxMove(H, mv); else { H.c.addScaledVector(tan, mv); const q = H.c.clone().addScaledVector(H.n, .4), E = zoneEdge(q.x, q.z); H.c.set(E.x, 0, E.z); if (E.d > 1e-4) H.n.set((q.x - E.x) / E.d, 0, (q.z - E.z) / E.d); }
    pl.p.set(H.c.x + H.n.x * .32, (H.y || 0) - 1.42 + Math.sin(H.t * 2) * .01, H.c.z + H.n.z * .32); pl.v.set(0, 0, 0); pl.onG = false;
    if (H.t > .2 && pr.Space && (s !== 0 || K.KeyS || fwd.dot(H.n) > .35)) hangLeap(pl, H, fwd, right, s);
    else if (H.t > .25 && (pr.Space || (K.KeyW && H.t > .35))) { pl.hang = null; pl.mantle = { t: 0, dur: .65, a: pl.p.clone(), b: hangTop(H), h: 1.4 }; AU.mantle(); }
    else if (pr.KeyS || pr.KeyC || pr.ControlLeft) { pl.hang = null; pl.hangCd = .7; pl.v.y = -1; }
    for (const k in pr) delete pr[k]; pl.bobA *= .9; return; }
  // ⬆️ mantling up onto a ledge
  if (pl.mantle && pl.mantle.vault) { vaultTick(pl, dt); for (const k2 in pr) delete pr[k2]; return; }
  if (pl.mantle) { const M = pl.mantle; M.t += dt; const k = clamp(M.t / M.dur, 0, 1), ku = 1 - Math.pow(1 - clamp(k * 1.5, 0, 1), 3), kf = smooth(clamp((k - .35) / .65, 0, 1));
    pl.p.set(lerp(M.a.x, M.b.x, kf), lerp(M.a.y, M.b.y, ku) + Math.sin(k * PI) * .12, lerp(M.a.z, M.b.z, kf)); pl.v.set(0, 0, 0);
    if (k >= 1) { pl.mantle = null; pl.p.copy(M.b); pl.onG = true; pl.mantleCd = .35; pl.land = .06; AU.step(false, 1); }
    for (const k2 in pr) delete pr[k2]; return; }
  const wish = fwd.clone().multiplyScalar(f).addScaledVector(right, s); if (wish.lengthSq() > 1) wish.normalize();
  const cHeld = K.KeyC || K.ControlLeft || K.ControlRight, hsp = Math.hypot(pl.v.x, pl.v.z);
  pl.sprint = K.ShiftLeft && f > 0 && !G.adsHeld && !G.grab && pl.slide <= 0 && !pl.crouch && pl.onG && pl.held <= 0;
  if ((pr.KeyC || pr.ControlLeft) && pl.onG && pl.slide <= 0 && hsp > 5 && (K.ShiftLeft || pl.sprintMem > 0) && G.t - pl.lastSlide > .7) {
    pl.slide = .95; pl.lastSlide = G.t; const d = V3(pl.v.x, 0, pl.v.z).normalize(); pl.v.x = d.x * Math.max(hsp, 9.2); pl.v.z = d.z * Math.max(hsp, 9.2); AU.slideS(); G.rec.rx.v -= 1; pl.slideRoll = (s || (Math.random() < .5 ? -1 : 1)) * 1; }
  pl.sprintMem = pl.sprint ? .15 : pl.sprintMem - dt;
  if (pl.slide > 0) { pl.slide -= dt; const k = Math.exp(-1.35 * dt); pl.v.x *= k; pl.v.z *= k; pl.v.addScaledVector(right, s * dt * 2.5);
    if (Math.random() < .5) puff(V3(pl.p.x, pl.p.y + .05, pl.p.z), { c: 0x8a96a3, life: .9, s0: .2, s1: .9, o: .3, v: V3(-pl.v.x * .1, .3, -pl.v.z * .1) });
    if (Math.random() < .35) puff(V3(pl.p.x + rnd(-.2, .2), pl.p.y + .03, pl.p.z + rnd(-.2, .2)), { spark: true, c: 0x9fe8ff, life: .25, s0: .03, s1: .01, o: 1, g: 4, v: V3(-pl.v.x * .2 + rnd(-1, 1), rnd(.5, 1.5), -pl.v.z * .2 + rnd(-1, 1)) });
    if (pl.slide <= 0 || Math.hypot(pl.v.x, pl.v.z) < 2.6) pl.slide = 0; }
  else { let want = pl.crouch ? 2.3 : pl.sprint ? 7.2 : G.adsHeld ? 2.9 : 4.5; if (G.grab) want = Math.min(want, 2.8); if (pl.slowT > 0) want *= .45; if (pl.held > 0) want *= .2;
    const acc = pl.onG ? 11 : pl.launch ? 0 : 1.8; pl.v.x += (wish.x * want - pl.v.x) * Math.min(1, acc * dt); pl.v.z += (wish.z * want - pl.v.z) * Math.min(1, acc * dt); }
  pl.crouch = pl.slide <= 0 && !!cHeld;
  if (pr.Space && pl.onG && !(f > 0 && tryMantle(pl, fwd))) { pl.v.y = pl.crouch ? 3.6 : 5.1; pl.onG = false; AU.jump(); if (pl.slide > 0) { pl.slide = 0; pl.v.x *= 1.05; pl.v.z *= 1.05; } }
  if (pl.mantle) { for (const k in pr) delete pr[k]; return; }
  if (!pl.onG && f > 0 && pl.v.y < 3.5 && tryMantle(pl, fwd)) { for (const k in pr) delete pr[k]; return; }
  const prevY = pl.p.y; pl.v.y -= 16.5 * dt; pl.p.addScaledVector(pl.v, dt);
  const gy = groundAt(pl.p.x, pl.p.z, prevY);
  if (pl.p.y <= gy) { pl.launch = false; if (!pl.onG && pl.v.y < -4.5) { AU.land(-pl.v.y); pl.land = Math.min(.12, -pl.v.y * .014); } pl.p.y = gy; pl.v.y = 0; pl.onG = true; } else if (pl.p.y > gy + .02) pl.onG = false;
  if (!pl.onG && !tryHang(pl)) tryHangBox(pl, fwd);
  if (pl.p.y < -28) { if (G.safeP) pl.p.copy(G.safeP).setY(6); else pl.p.set(0, 6, 17.2); pl.launch = false; pl.v.set(0, 0, 0); if (!G.safeP) pl.yaw = 0; G.stats.voided++; drawBoard(); hudToast('🕳️ the void spat you back out'); AU.portal(); }
  circlePush(pl.p, .33, G.sol, pl.crouch || pl.slide > 0 ? 1 : 1.7, pl.p.y);
  const eye = pl.slide > 0 ? .72 : pl.crouch ? 1.02 : 1.62; pl.eye += (eye - pl.eye) * Math.min(1, dt * (pl.slide > 0 ? 14 : 10));
  pl.land = Math.max(0, pl.land - dt * .5);
  const sp = Math.hypot(pl.v.x, pl.v.z); if (pl.onG && pl.slide <= 0 && sp > .6) { const prev = pl.stepPh; pl.stepPh += dt * sp * (pl.sprint ? 1.55 : 1.85); if (Math.floor(prev / PI) !== Math.floor(pl.stepPh / PI)) AU.step(pl.sprint, Math.floor(pl.stepPh / PI) % 2); pl.bobA += (Math.min(1, sp / 4.5) - pl.bobA) * dt * 8; } else pl.bobA += (0 - pl.bobA) * dt * 6;
  pl.roll += ((pl.slide > 0 ? -.1 * pl.slideRoll : -s * .018) - pl.roll) * Math.min(1, dt * 8);
  for (const k in pr) delete pr[k];
}
function cameraTick(dt) {
  if (G.vr) { G.shake = 0; G.camRoll = 0; vrRig(); return; }
  const pl = G.pl, cam = G.cam, bobY = Math.sin(pl.stepPh * 2) * .035 * pl.bobA * (pl.sprint ? 1.6 : 1), bobX = Math.cos(pl.stepPh) * .025 * pl.bobA * (pl.sprint ? 1.6 : 1);
  const sh = G.shake > 0 ? G.shake * .05 : 0; G.shake = Math.max(0, G.shake - dt * 1.6); G.camRoll = (G.camRoll || 0) * Math.exp(-dt * 6);
  const mdip = pl.mantle ? Math.sin(clamp(pl.mantle.t / pl.mantle.dur, 0, 1) * PI) * .12 : 0;
  cam.position.set(pl.p.x + Math.cos(pl.yaw) * bobX + rnd(-sh, sh), pl.p.y + pl.eye + bobY - pl.land - mdip + rnd(-sh, sh), pl.p.z - Math.sin(pl.yaw) * bobX);
  cam.rotation.order = 'YXZ'; cam.rotation.set(pl.pitch + G.rec.rx.x * .6 + G.camKick - mdip * .8, pl.yaw + G.rec.ry.x * .4, pl.roll + G.camRoll + (pl.hang ? Math.sin(pl.hang.t * 1.7) * .015 : 0));
  G.camKick *= Math.exp(-dt * 7);
  const fov = (pl.slide > 0 ? 84 : pl.sprint ? 80 : 74) - G.ads * 22 + (G.grab ? G.fovAdd || 0 : 0); cam.fov += (fov - cam.fov) * Math.min(1, dt * 9); cam.updateProjectionMatrix();
  G.vmCam.fov = 54 - G.ads * 8; G.vmCam.updateProjectionMatrix();
  if (G.neb) G.neb.position.copy(cam.position); if (G.stars) G.stars.position.copy(cam.position);
}

/* ================= 8 · shooting: real projectiles (speed + drop + tracers) ================= */
function canFire() { return !(G.tab && G.tab.st0 !== 'off') && !G.pl.dead && !G.reloading && !G.pl.hang && !G.pl.mantle && G.t - G.lastShot > GL().rate && G.locked; }
function bulletsInit() { G.bul = []; const geo = new T.CylinderGeometry(.009, .003, 1, 6, 1, true); geo.translate(0, -.5, 0);
  for (let i = 0; i < 24; i++) { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false })); m.visible = false; m.frustumCulled = false; G.scene.add(m);
    G.bul.push({ m, on: false, p: V3(), v: V3(), off: V3(), dist: 0, t: 0 }); } G.bulI = 0; }
function rayList() { return G.stat.concat(G.dummies.flatMap(d => d.meshes), ...G.zombies.map(z => z.meshes.filter(m => m.parent && !(z.parts[m.userData.part] || {}).gone)), G.gibs.flatMap(g => { const o = []; g.o.traverse(m => { if (m.isMesh) o.push(m); }); return o; }), G.gary ? G.gary.meshes : [], G.duck && G.duck.visible ? G.duck.children : []); }
function fire() {
  if (G.grab && !G.grab.slam && !G.pl.dead) { if (G.grab.mouth === undefined) { G.grab.mouth = 0; G.grab.rel = false; AU.whoosh(G.cam.position); } return; }
  if (!canFire()) return; if (G.ammo <= 0) { AU.dry(); G.lastShot = G.t; if (!G.reloading) setTimeout(() => G && reload(), 220); return; }
  G.insp = 0; G.ammo--; G.lastShot = G.t; G.stats.shots++; G.slideK = 1; G.trigK = 1;
  const ads = G.ads, rk = GL().rk; G.rec.kz.v += (9 - ads * 3) * rk; G.rec.rx.v += (7 - ads * 2.5) * rk; G.rec.ry.v += rnd(-2, 2) * rk; G.camKick += (.022 - ads * .008) * rk; G.pl.pitch += .0045 * rk; G.bloom = Math.min(.035, G.bloom + .009);
  G.flashT = .05; G.flash.rotation.z = rnd(0, TAU); G.flash.scale.setScalar(rnd(.85, 1.25));
  AU.shot(); casing(); G.smokeN = 6;
  const cam = G.vr ? G.aim : G.cam, spr = G.vr ? .003 : (ads > .5 ? .0012 : .011) + Math.hypot(G.pl.v.x, G.pl.v.z) * .0028 * (1 - ads * .7) + (G.pl.onG ? 0 : .03) + G.bloom * (1 - ads * .6) - (G.pl.crouch ? .003 : 0);
  const dir = V3(0, 0, -1); const a = rnd(0, TAU), rr = Math.sqrt(Math.random()) * Math.max(.0006, spr); dir.x += Math.cos(a) * rr; dir.y += Math.sin(a) * rr; dir.normalize().applyQuaternion(cam.quaternion);
  const r = V3(1, 0, 0).applyQuaternion(cam.quaternion), u = V3(0, 1, 0).applyQuaternion(cam.quaternion);
  const muzzle = G.vr ? cam.position.clone() : cam.position.clone().addScaledVector(dir, .5).addScaledVector(r, .1 * (1 - ads)).addScaledVector(u, -.07 * (1 - ads * .6)); if (G.vr) vrPulse('right', .75, 45); G.mLight.position.copy(muzzle); G.mLight.intensity = 6;
  const B = G.bul[G.bulI = (G.bulI + 1) % G.bul.length]; B.on = true; B.p.copy(cam.position); B.v.copy(dir).multiplyScalar(170); B.off.copy(muzzle).sub(cam.position); B.dist = 0; B.t = 0; B.m.visible = false; B.m.material.color.setHex(G.qd ? 0xffc21a : 0xffd9a0);
  bulletStep(B, 1 / 120, rayList()); // the first sliver happens right away (point blank)
}
function bulletStep(B, dt, list) { B.t += dt; B.v.y -= 9.8 * dt; _t.copy(B.v).multiplyScalar(dt); const len = _t.length(); G.rc.set(B.p, _t.clone().divideScalar(len)); G.rc.far = len;
  const hits = G.rc.intersectObjects(list, false); let h = null; for (const x of hits) { if (x.object.visible) { h = x; break; } }
  if (h) { B.on = false; B.m.visible = false; hitResolve(h, _t.clone().normalize()); return; }
  B.p.add(_t); B.dist += len; if (B.t > 2.5 || B.p.y < -150) { B.on = false; B.m.visible = false; return; }
  const off = B.off.clone().multiplyScalar(Math.exp(-B.dist / 4)), vd = B.v.clone().normalize(); B.m.visible = B.dist > .8; B.m.position.copy(B.p).add(off); B.m.scale.set(1, Math.min(B.dist * .6, 4.5), 1); B.m.quaternion.setFromUnitVectors(V3(0, 1, 0), vd); }
function bulletsTick(dt) { if (!G.bul.some(b => b.on)) return; const list = rayList(); for (const B of G.bul) if (B.on) bulletStep(B, dt, list); }
function hitResolve(h, dir) {
  const o = h.object, n = h.face ? h.face.normal.clone().transformDirection(o.matrixWorld) : dir.clone().negate(), ud = o.userData; if (n.dot(dir) > 0) n.negate();
  if (ud.gib && ud.kind === 'zombie') { const g = ud.gib; g.rest = false; g.v.addScaledVector(dir, 3).y += 1.5; bloodBurst(h.point, n, 8, 2); AU.flesh(h.point); G.stats.hits++; drawBoard(); return; }
  if (ud.kind === 'zombie') { G.stats.hits++; zHit(ud.z, ud.part, h.point, n, dir, GL().dmg); if (G.gl >= 5 && ud.part === 'head' && !upOn('fuse')) boomHead(ud.z, h.point, dir); drawBoard(); return; }
  if (ud.kind === 'dummy') { const d = ud.ref; d.lvHit = 1; const loc = d.piv.worldToLocal(h.point.clone()); d.vx += dir.z * (1 + loc.y) * 1.6; d.vz += -dir.x * (1 + loc.y) * 1.6; d.vx = clamp(d.vx, -6, 6); d.vz = clamp(d.vz, -6, 6);
    decal(h.point, n, .045, 'hole', d.piv); puff(h.point, { c: 0xbfc4c8, life: .7, s0: .05, s1: .35, o: .5, v: n.clone().multiplyScalar(.7) }); for (let i = 0; i < 4; i++) puff(h.point, { c: 0x9aa0a6, life: .9, s0: .02, s1: .03, o: .9, g: 9.8, v: n.clone().multiplyScalar(1.2).add(V3(rnd(-1, 1), rnd(0, 1.4), rnd(-1, 1))) });
    AU.impact(h.point, 'burlap'); const head = ud.part === 'head'; G.stats.hits++; if (head) G.stats.heads++; dmgNum(h.point, Math.round(GL().dmg * (head ? 3 : 1)), head); hitmarker(false, head); drawBoard(); return; }
  if (ud.kind === 'plate') { const pl = ud.ref; pl.v += 6 * (dir.z < 0 ? 1 : -1); AU.ding(h.point, pl.big); for (let i = 0; i < 6; i++) puff(h.point, { spark: true, c: 0xffd27a, life: .25, s0: .05, s1: .02, o: 1, g: 6, v: n.clone().multiplyScalar(3).add(V3(rnd(-2, 2), rnd(0, 2), rnd(-2, 2))) }); decal(h.point, n, .05, 'hole', pl.hinge); G.stats.hits++; drawBoard(); hitmarker(false, false);
    pl.lastHit = G.t; if (!G.qd && G.plates.every(q => G.t - q.lastHit < 3)) { G.qd = true; AU.quick(); hudToast('⚡ QUICKDRAW · golden tracers unlocked'); } return; }
  if (ud.kind === 'gary') { garyShot(h.point); return; }
  if (ud.kind === 'duck') { duckShot(); return; }
  const surf = ud.surf || 'floor'; AU.impact(h.point, surf);
  if (surf === 'metal' || surf === 'floor') { decal(h.point, n, .035, 'hole'); for (let i = 0; i < 8; i++) puff(h.point, { spark: true, c: 0xffcf7a, life: .3, s0: .04, s1: .015, o: 1, g: 7, v: n.clone().multiplyScalar(2.5).add(V3(rnd(-2.5, 2.5), rnd(0, 2.5), rnd(-2.5, 2.5))) }); puff(h.point, { c: 0x9aa4ae, life: .8, s0: .05, s1: .35, o: .35, v: n.clone().multiplyScalar(.8) }); if (Math.random() < .35) AU.ric(h.point); }
  else { decal(h.point, n, .05, 'hole'); const c = 0xb8b4ac; puff(h.point, { c, life: 1.3, s0: .1, s1: .9, o: .55, v: n.clone().multiplyScalar(1.1).add(V3(0, .3, 0)) }); for (let i = 0; i < 5; i++) puff(h.point, { c: c - 0x202020, life: .8, s0: .025, s1: .03, o: 1, g: 9.8, v: n.clone().multiplyScalar(2).add(V3(rnd(-1.5, 1.5), rnd(.5, 2.5), rnd(-1.5, 1.5))) }); }
}
/* reload: old mag drops → new mag flips through the air → catch → SLAM it home → smack it again → rack the slide */
const RLD = 2.25;
function reload() { if (G.reloading || G.ammo >= GL().mag || G.pl.dead || G.pl.hang || G.pl.mantle) return; G.reloading = true; G.reloadT = 0; G.insp = 0; G.rsfx = {}; G.nRl = (G.nRl || 0) + 1; G.trick = G.nRl % 10 === 0; if (G.trick) hudToast('🌀 TRICK RELOAD!'); }
function reloadTick(dt) { if (!G.reloading) return; G.reloadT += dt; const t = G.reloadT, R = G.rsfx;
  if (t > .2 && !R.out) { R.out = 1; AU.magRel(); G.magDrop = { y: 0, v: -.4 }; dropWorldMag(); }
  if (t > .55 && !R.toss) { R.toss = 1; AU.toss(); }
  if (t > 1.0 && !R.ct) { R.ct = 1; AU.catchM(); }
  if (t > 1.25 && !R.in) { R.in = 1; AU.magIn(); G.magDrop = null; G.jolt.v += 2.4; G.rec.rx.v -= 3; }
  if (t > 1.5 && !R.sm) { R.sm = 1; AU.smack(); G.jolt.v += 1.8; }
  if (t > 1.68 && !R.rb) { R.rb = 1; AU.rackBack(); }
  if (t > 1.82 && !R.rf) { R.rf = 1; AU.rackFwd(); G.jolt.v += 1.2; G.rec.kz.v += 4; }
  if (t >= RLD) { G.reloading = false; G.ammo = GL().mag; if (upOn('loose')) looseBullet(); } }
function dropWorldMag() { const W = G.wmag, cam = G.cam, f = V3(-Math.sin(G.pl.yaw), 0, -Math.cos(G.pl.yaw)); W.m.visible = true; W.m.position.copy(cam.position).addScaledVector(f, .35).add(V3(0, -.35, 0)); W.v.set(f.x * .6 + G.pl.v.x, -1, f.z * .6 + G.pl.v.z); W.w.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)); W.b = 0; W.t = 0; }
function wmagTick(dt) { const W = G.wmag; if (!W.m.visible) return; W.t += dt; if (W.b < 3) { W.v.y -= 9.8 * dt; W.m.position.addScaledVector(W.v, dt); W.m.rotation.x += W.w.x * dt; W.m.rotation.y += W.w.y * dt; W.m.rotation.z += W.w.z * dt;
    const gy = onPlat(W.m.position.x, W.m.position.z) ? .015 : -999; if (W.m.position.y < gy && W.m.position.y > -.3) { W.m.position.y = gy; W.v.y *= -.3; W.v.x *= .5; W.v.z *= .5; W.w.multiplyScalar(.4); W.b++; if (W.b === 1) AU.magFloor(W.m.position); if (W.b >= 3) W.m.rotation.set(PI / 2, W.m.rotation.y, 0); } }
  if (W.t > 20 || W.m.position.y < -80) W.m.visible = false; }
function garyShot(p) { const R = G.gary; for (let i = 0; i < 12; i++) puff(p, { c: 0xfff6d8, life: 1.6, s0: .05, s1: .06, o: 1, g: 1.2, v: V3(rnd(-1.5, 1.5), rnd(.5, 2.5), rnd(-1.5, 1.5)) }); AU.squawk(); R.mode = 'glare'; R.mt = 2.5; G.garyHits = (G.garyHits || 0) + 1;
  hudToast(['🐔 CEASE FIRE!! (he\'s fine, he\'s transcendent)', '🐔 Gary is filing a complaint', '🐔 bullets simply pass through Gary', '🐔 the range officer is NOT a target'][Math.min(3, G.garyHits - 1)]); }
function duckShot() { if (G.golden) return; G.golden = true; G.duck.visible = false; AU.chime(); hudToast('🦆✨ you found the duck… GOLDEN VIPER unlocked'); G.gun.traverse(o => { if (o.isMesh && o.material === G.slideM0) o.material = G.goldM; }); }

/* ================= 9 · HUD ================= */
const CSS = `
.g1 .compass{position:absolute;top:10px;left:50%;transform:translateX(-50%);width:min(440px,60vw);height:30px;overflow:hidden;pointer-events:none;border-bottom:1px solid rgba(55,230,255,.35);background:linear-gradient(90deg,transparent,rgba(8,11,16,.55),transparent)}.g1 .compass i{position:absolute;left:50%;bottom:0;width:2px;height:8px;background:#f2c230}.g1 .compass b{position:absolute;left:50%;top:3px;width:40px;margin-left:-20px;text-align:center;font:700 14px 'Chakra Petch',monospace;color:#cfe9f2;line-height:1}.g1 .compass b.lm{font-size:15px}.g1 .compass b small{display:block;font-size:9px;opacity:.7;margin-top:1px}.g1.touch .compass{top:4px;transform:translateX(-50%) scale(.8)}
.g1 .vrbtn{position:absolute;top:14px;right:14px;z-index:60;display:none;padding:9px 16px;border-radius:999px;border:1px solid rgba(55,230,255,.6);background:rgba(8,14,20,.8);color:#bff4ff;font:600 15px 'Chakra Petch',monospace;letter-spacing:1px;cursor:pointer}.g1.vrok .vrbtn{display:block}.g1.invr .vrbtn{display:none}.g1 .vrbtn:hover{background:rgba(55,230,255,.25)}
.g1{position:fixed;inset:0;z-index:10;background:#000;cursor:crosshair;font-family:'Chakra Petch',monospace;color:#eef2f6;user-select:none;-webkit-user-select:none}
.g1 canvas.g1c{position:absolute;inset:0;width:100%;height:100%;display:block}
.g1 .vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(0,0,0,.42) 100%)}
.g1 .grain{position:absolute;inset:-50%;pointer-events:none;opacity:.05;background-image:var(--grain);animation:g1grain .5s steps(4) infinite}
@keyframes g1grain{0%{transform:translate(0,0)}25%{transform:translate(-3%,2%)}50%{transform:translate(2%,-3%)}75%{transform:translate(-2%,-1%)}100%{transform:translate(0,0)}}
.g1 .dmg{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(120,0,0,0) 40%,rgba(150,0,0,.75) 100%)}
.g1 .splat{position:absolute;inset:0;pointer-events:none;opacity:0;background:var(--splat) center/cover no-repeat}
.g1 .fade{position:absolute;inset:0;pointer-events:none;opacity:0;background:#000}
.g1 .xh{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;transition:opacity .12s}
.g1 .xh i{position:absolute;background:#fff;box-shadow:0 0 2px rgba(0,0,0,.9)}
.g1 .xh .t,.g1 .xh .b{width:2px;height:8px;left:-1px}.g1 .xh .l,.g1 .xh .r{height:2px;width:8px;top:-1px}
.g1 .xh b{position:absolute;width:2px;height:2px;left:-1px;top:-1px;background:#fff;box-shadow:0 0 2px #000}
.g1 .hm{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;pointer-events:none;opacity:0}
.g1 .hm:before,.g1 .hm:after{content:'';position:absolute;left:50%;top:0;width:2px;height:100%;margin-left:-1px;background:linear-gradient(#fff 0 35%,transparent 35% 65%,#fff 65%);transform:rotate(45deg)}
.g1 .hm:after{transform:rotate(-45deg)}.g1 .hm.k:before,.g1 .hm.k:after{background:linear-gradient(#ff3b30 0 35%,transparent 35% 65%,#ff3b30 65%)}.g1 .hm.h:before,.g1 .hm.h:after{background:linear-gradient(#ffd23a 0 35%,transparent 35% 65%,#ffd23a 65%)}
.g1 .ammo{position:absolute;right:34px;bottom:28px;text-align:right;text-shadow:0 2px 6px rgba(0,0,0,.7)}
.g1 .ammo .mag{font:700 54px 'Russo One',sans-serif;letter-spacing:1px}.g1 .ammo .res{font-size:22px;opacity:.7;margin-left:6px}.g1 .ammo small{display:block;font-size:12px;letter-spacing:3px;opacity:.75}
.g1 .ammo.low .mag{color:#ff5a3a}
.g1 .hp{position:absolute;left:34px;bottom:34px;width:240px;height:8px;background:rgba(255,255,255,.12);border-radius:4px;overflow:hidden}
.g1 .hp i{position:absolute;inset:0;background:linear-gradient(90deg,#e8edf2,#ffffff);transform-origin:left;transition:transform .15s}
.g1 .hpl{position:absolute;left:34px;bottom:48px;font-size:12px;letter-spacing:3px;opacity:.75}
.g1 .prompt.low{top:auto;bottom:21%;font-size:13px}.g1 .prompt{position:absolute;left:50%;top:58%;transform:translateX(-50%);padding:6px 14px;background:rgba(10,12,16,.65);border:1px solid rgba(255,255,255,.2);border-radius:6px;font-size:15px;opacity:0;transition:opacity .15s;white-space:nowrap}
.g1 .prompt b{color:#f2c230}
.g1 .ztag{position:absolute;padding:3px 9px;font:600 13px 'Chakra Petch',monospace;background:rgba(10,12,16,.6);border-left:3px solid #ff5a3a;border-radius:3px;transform:translate(-50%,-100%);pointer-events:none;opacity:0;white-space:nowrap;text-shadow:0 1px 2px #000}
.g1 .ztag i{display:block;height:3px;margin-top:3px;background:#ff5a3a;transform-origin:left}
.g1 .hint{position:absolute;left:24px;top:20px;font-size:13px;line-height:1.7;background:rgba(10,12,16,.55);padding:10px 14px;border-radius:8px;border-left:3px solid #f2c230;transition:opacity 1s}
.g1 .hint b{color:#f2c230}
.g1 .gtoast{position:absolute;left:50%;top:max(16%,118px);transform:translateX(-50%);font:600 18px 'Chakra Petch',monospace;text-shadow:0 2px 8px #000;opacity:0;transition:opacity .25s;white-space:nowrap}
.g1 .num{position:absolute;font:700 16px 'Russo One',sans-serif;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none;transform:translate(-50%,-50%)}
.g1 .num.h{color:#ffd23a;font-size:19px}
.g1 .over{position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;background:rgba(6,8,12,.72);backdrop-filter:blur(6px);cursor:default}
.g1 .over.on{display:flex}
.g1 .over h1{font:italic 900 64px 'Saira','Russo One',sans-serif;margin:0;letter-spacing:2px;background:linear-gradient(#fff,#9fd4ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.g1 .over h3{margin:0 0 6px;font-weight:600;letter-spacing:4px;opacity:.75}
.g1 .over button{min-width:280px;padding:12px 20px;font:700 16px 'Chakra Petch',monospace;letter-spacing:3px;color:#fff;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.25);border-radius:6px;cursor:pointer}
.g1 .over button:hover{background:#f2c230;color:#111;border-color:#f2c230}
.g1 .over label{font-size:14px;letter-spacing:2px;display:flex;gap:10px;align-items:center}
.g1 .over.lose{background:radial-gradient(ellipse,rgba(40,0,0,.75),rgba(0,0,0,.97));animation:g1in 1s ease both}
.g1 .over.lose h1{font-size:76px;background:linear-gradient(#ff6a5a,#8a0a0a);-webkit-background-clip:text;background-clip:text;animation:g1drop .9s cubic-bezier(.2,1.6,.4,1) both}
.g1 .lstats{display:flex;gap:22px;flex-wrap:wrap;justify-content:center;font-size:15px;letter-spacing:1px;opacity:.9;margin:4px 0 10px}.g1 .lstats b{color:#ffd23a}
@keyframes g1in{from{opacity:0}to{opacity:1}}@keyframes g1drop{from{transform:translateY(-40px) scale(1.3);opacity:0}to{transform:none;opacity:1}}
.g1 .ddir{position:absolute;left:50%;top:50%;width:220px;height:220px;margin:-110px;border-radius:50%;pointer-events:none;opacity:0;background:conic-gradient(from -20deg,rgba(255,30,20,.85) 0 40deg,transparent 40deg);-webkit-mask:radial-gradient(circle,transparent 62%,#000 63%,#000 70%,transparent 71%);mask:radial-gradient(circle,transparent 62%,#000 63%,#000 70%,transparent 71%)}
.g1 .obj{position:absolute;left:50%;top:16px;transform:translateX(-50%);min-width:320px;max-width:92vw;text-align:center;padding:7px 18px 9px;background:rgba(10,12,16,.62);border:1px solid rgba(255,255,255,.14);border-radius:8px;display:none;pointer-events:none}
.g1 .obj.on{display:block}.g1 .obj small{display:block;font-size:11px;letter-spacing:3px;color:#f2c230;margin-bottom:2px}.g1 .obj span{font-size:16px;font-weight:600}
.g1 .obj i{display:block;height:4px;margin-top:6px;background:rgba(255,255,255,.12);border-radius:2px;overflow:hidden}.g1 .obj i b{display:block;height:100%;background:#37e6ff;transform-origin:left;transition:transform .2s}
.g1 .obj.boss{min-width:min(520px,92vw);border-color:rgba(255,60,40,.5)}.g1 .obj.boss small{color:#ff6a5a;font-size:14px}.g1 .obj.boss i{height:10px}.g1 .obj.boss i b{background:linear-gradient(90deg,#ff3b30,#ff9a3a)}
.g1 .sub{position:absolute;left:50%;bottom:15%;transform:translateX(-50%);max-width:min(600px,58vw);padding:9px 16px;background:rgba(10,12,16,.72);border-left:3px solid #f2c230;border-radius:6px;font-size:17px;line-height:1.45;opacity:0;transition:opacity .2s;pointer-events:none}
.g1 .sub b{color:#f2c230;margin-right:10px;letter-spacing:2px;font-size:13px}
.g1 .over.lvsel{background:radial-gradient(ellipse at 50% 30%,rgba(20,40,60,.7),rgba(4,6,10,.94));overflow:auto;justify-content:flex-start;padding:5vh 16px}
.g1 .lvg{display:grid;grid-template-columns:repeat(3,minmax(0,250px));gap:14px;margin:8px 0 6px}
.g1 .over button.lvc{min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;padding:14px 16px;letter-spacing:1px;border-radius:10px;background:rgba(255,255,255,.05);position:relative;overflow:hidden}
.g1 .lvc em{font-style:normal;font-size:30px;line-height:1}.g1 .lvc small{font-size:11px;letter-spacing:3px;opacity:.6}.g1 .lvc b{font:italic 800 21px 'Saira','Russo One',sans-serif;letter-spacing:1px}
.g1 .lvc i{font-style:normal;font-size:12px;font-weight:400;opacity:.75;letter-spacing:0}.g1 .lvc u{text-decoration:none;font-size:13px;color:#ffd23a;margin-top:4px}
.g1 .over button.lvc:hover{background:rgba(242,194,48,.16);color:#fff;border-color:#f2c230;transform:translateY(-2px)}.g1 .over button.lvc.tr{border-color:rgba(55,230,255,.4)}
.g1 .over button.lvc.lock{opacity:.35;cursor:not-allowed}.g1 .over button.lvc.lock:hover{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.25);transform:none}
.g1 .over.win{background:radial-gradient(ellipse,rgba(40,34,6,.72),rgba(0,0,0,.95));animation:g1in .8s ease both}
.g1 .over.win h1{background:linear-gradient(#fff6c0,#f2c230);-webkit-background-clip:text;background-clip:text;animation:g1drop .9s cubic-bezier(.2,1.6,.4,1) both}
.g1 .stars span{display:inline-block;font-size:54px;margin:0 6px;color:rgba(255,255,255,.18);animation:g1star .5s cubic-bezier(.2,1.8,.4,1) both}.g1 .stars span.on{color:#ffd23a;text-shadow:0 0 18px rgba(255,200,40,.8)}
@keyframes g1star{from{transform:scale(0) rotate(-90deg);opacity:0}to{transform:none;opacity:1}}
.g1 .gxp{position:absolute;right:34px;bottom:108px;display:flex;align-items:center;gap:8px;font-size:12px;letter-spacing:2px;text-shadow:0 1px 3px #000}
.g1 .gxp b{color:#f2c230;font:700 14px 'Russo One',sans-serif}.g1 .gxp i{width:110px;height:5px;background:rgba(255,255,255,.15);border-radius:3px;overflow:hidden}.g1 .gxp u{display:block;height:100%;background:linear-gradient(90deg,#f2c230,#ffe27a);transform-origin:left;transition:transform .3s}
.g1 .gxp small{opacity:.7;min-width:86px;text-align:right}.g1 .xpp{position:absolute;right:34px;bottom:134px;font:700 15px 'Russo One',sans-serif;color:#ffd23a;text-shadow:0 1px 4px #000;opacity:0;transition:opacity .2s}
.g1 .lvup{position:absolute;left:50%;top:24%;transform:translate(-50%,-50%);text-align:center;opacity:0;pointer-events:none;padding:12px 30px 14px;background:rgba(12,10,4,.78);border:1px solid rgba(242,194,48,.6);border-radius:12px;box-shadow:0 0 40px rgba(242,194,48,.25)}
.g1 .lvup small{display:block;font-size:13px;letter-spacing:5px;color:#ffd23a}.g1 .lvup b{display:block;font:italic 900 42px 'Saira','Russo One',sans-serif;color:#ffe27a;text-shadow:0 2px 0 #8a5a00,0 0 18px rgba(255,200,40,.6);white-space:nowrap}
.g1 .lvup span{display:block;font-size:15px;opacity:.92;margin-top:4px;white-space:nowrap}.g1 .lvup.go{animation:g1lv 5s ease both}
@keyframes g1lv{0%{opacity:0;transform:translate(-50%,-50%) scale(.5)}8%{opacity:1;transform:translate(-50%,-50%) scale(1.08)}14%{opacity:1;transform:translate(-50%,-50%) scale(1)}88%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-60%) scale(1)}}
.g1 .cf{position:absolute;top:34%;pointer-events:none;border-radius:2px;animation:g1cf 2.4s cubic-bezier(.2,.6,.4,1) both}
@keyframes g1cf{0%{transform:translate(0,0) rotate(0);opacity:1}40%{transform:translate(calc(var(--dx)*.8),var(--dy)) rotate(calc(var(--r)*.5))}100%{transform:translate(var(--dx),70vh) rotate(var(--r));opacity:0}}
.g1 .gsel{font-size:14px;letter-spacing:2px;opacity:.85;margin:-4px 0 4px}.g1 .gsel b{color:#ffd23a}
.g1 .brow{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;max-width:760px}.g1 .brow button{min-width:0;padding:12px 18px}.g1 .brow button.wnext{background:#f2c230;color:#111;border-color:#f2c230}
.g1 .over.win h1{font-size:clamp(36px,7vw,64px)}.g1 .wg{max-width:560px;text-align:center;font-size:15px;line-height:1.5;opacity:.9;margin-bottom:6px}.g1 .wg b{color:#ffd23a}.g1 .lstats em{opacity:.55;font-style:normal}
.g1 .over{z-index:6}.g1 .tc{position:absolute;inset:0;z-index:4;display:none;touch-action:none}.g1 .tc.on{display:block}.g1.touch{touch-action:none;cursor:default}
.g1 .tlook{position:absolute;inset:0}
.g1 .tjoy{position:absolute;left:120px;top:calc(100% - 120px);width:116px;height:116px;margin:-58px 0 0 -58px;border-radius:50%;border:2px solid rgba(255,255,255,.28);background:rgba(255,255,255,.05);opacity:.5;pointer-events:none;transition:opacity .15s}
.g1 .tjoy.on{opacity:1}.g1 .tjoy i{position:absolute;left:32px;top:32px;width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.38);box-shadow:0 0 12px rgba(55,230,255,.4)}
.g1 .tb{position:absolute;width:60px;height:60px;border-radius:50%;display:flex;align-items:center;justify-content:center;padding:0;background:rgba(10,12,16,.42);border:2px solid rgba(255,255,255,.32);color:#fff;font:700 22px 'Chakra Petch',sans-serif;touch-action:none;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;backdrop-filter:blur(2px)}
.g1 .tb.dn{background:rgba(242,194,48,.55);transform:scale(.94)}.g1 .tb.act{border-color:#f2c230;background:rgba(242,194,48,.32)}
.g1 .tfire{right:28px;bottom:92px;width:86px;height:86px;font-size:34px;border-color:rgba(255,90,58,.7)}.g1 .tads{right:128px;bottom:136px}.g1 .tjump{right:122px;bottom:30px}.g1 .tcro{right:196px;bottom:22px;width:54px;height:54px}
.g1 .trel{right:42px;bottom:196px;width:52px;height:52px}.g1 .tuse{right:206px;bottom:100px;display:none;border-color:#f2c230;color:#f2c230}.g1 .tgrab{right:128px;bottom:210px;display:none;border-color:#ff5a3a}
.g1 .tzom{left:70px;top:40px;width:44px;height:44px;font-size:18px;display:none}.g1 .tpause{left:16px;top:40px;width:44px;height:44px;font-size:16px}.g1 .tb.show{display:flex}
.g1 .rot{position:absolute;inset:0;z-index:20;display:none;flex-direction:column;gap:10px;align-items:center;justify-content:center;background:#05070c;font-size:20px;text-align:center;padding:20px}.g1 .rot b{font-size:56px}
@media (orientation:portrait){.g1.touch .rot{display:flex}}
.g1.touch .hint{display:none}.g1.touch .ammo{top:10px;right:16px;bottom:auto}.g1.touch .ammo .mag{font-size:30px}.g1.touch .ammo .res{font-size:14px}.g1.touch .ammo small{font-size:9px;letter-spacing:2px}
.g1.touch .gxp{top:64px;right:16px;bottom:auto;font-size:10px}.g1.touch .gxp i{width:70px}.g1.touch .gxp small{min-width:0}.g1.touch .xpp{top:82px;bottom:auto;right:16px;font-size:12px}
.g1.touch .hp{left:16px;top:22px;bottom:auto;width:150px;height:6px}.g1.touch .hpl{left:16px;top:8px;bottom:auto;font-size:9px}
.g1.touch .obj{top:6px;min-width:0;max-width:46vw;padding:4px 12px 6px}.g1.touch .obj small{font-size:9px;letter-spacing:2px}.g1.touch .obj span{font-size:12px}.g1.touch .obj.boss{min-width:0;width:46vw}
.g1.touch .sub{bottom:auto;top:64px;font-size:13px;max-width:52vw;padding:6px 12px}.g1.touch .gtoast{font-size:14px;top:34%}.g1.touch .prompt{font-size:12px;top:46%}
.g1.touch .lvup b{font-size:28px}.g1.touch .lvup{padding:8px 18px}.g1.touch .lvup span{font-size:12px}
@media (max-height:520px){.g1 .over{gap:8px}.g1 .over h1{font-size:38px}.g1 .over h3{font-size:12px;margin:0}.g1 .over button{padding:9px 14px;font-size:13px;min-width:200px}.g1 .stars span{font-size:36px}.g1 .lstats{font-size:12px;gap:12px;margin:0}.g1 .wg{font-size:12px}
  .g1 .lvg{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:100%;max-width:760px}.g1 .over button.lvc{padding:8px 10px}.g1 .lvc em{font-size:20px}.g1 .lvc b{font-size:15px}.g1 .lvc i{display:none}.g1 .over.lvsel{padding:10px 16px}.g1 .over.lose h1{font-size:40px}}
@media (max-width:820px){.g1 .lvg{grid-template-columns:repeat(2,minmax(0,1fr));width:100%}}
@media (max-width:700px){.g1 .hint{font-size:11px}.g1 .over h1{font-size:40px}.g1 .over.lose h1{font-size:46px}}
`;
function hudInit(root) {
  if (!document.getElementById('g1css')) { const s = document.createElement('style'); s.id = 'g1css'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'g1';
  el.innerHTML = `<canvas class="g1c"></canvas><div class="vig"></div><div class="grain"></div><div class="dmg"></div><div class="splat"></div><div class="ddir"></div>
  <div class="xh"><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i><b></b></div><div class="hm"></div><div class="ztag"><span></span><i></i></div>
  <div class="hpl">HEALTH</div><div class="hp"><i></i></div><div class="ammo"><span class="mag">12</span><span class="res">/ ∞</span><small class="gname">P-9 “VIPER” · 9MM</small></div><div class="gxp"></div><div class="xpp"></div><div class="lvup"></div>
  <div class="prompt"></div><div class="gtoast"></div><div class="obj"></div><div class="sub"></div>
  <div class="hint"><b>WASD</b> move · <b>SHIFT</b> run · <b>C</b> crouch · <b>C while running</b> slide · <b>SPACE</b> jump / climb<br><b>LMB</b> fire · <b>RMB</b> aim · <b>RMB up close</b> neck grab · <b>R</b> reload · <b>F</b> inspect · <b>E</b> use · <b>Z</b> spawn zombie<br>🕳️ the edge drops into the void — grab it on the way down 🧗</div>
  <div class="fade"></div><div class="rot"><b>📱↻</b>Turn your phone sideways to play<small style="opacity:.6">landscape works best</small></div>
  <div class="over click on"><h3>BOOM RANGE · THE VOID</h3><h1>CLICK TO PLAY</h1><h3 style="opacity:.55;font-size:13px">ESC to pause</h3></div>
  <div class="over pause"><h3>PAUSED</h3><h1>BOOM RANGE</h1><button type="button" data-a="resume">RESUME</button><button type="button" data-a="gfx">GRAPHICS: ULTRA</button><button type="button" data-a="blur">MOTION BLUR: ON</button><button type="button" data-a="lvsel">LEVEL SELECT</button>
    <label>SENSITIVITY <input type="range" min="0.3" max="2.5" step="0.05"></label><button type="button" data-a="menu">BACK TO MENU</button></div>
  <div class="over lose"><h3 class="lname">🧟</h3><h1>YOU GOT EATEN</h1><div class="lstats"></div><div class="brow"><button type="button" data-a="retry" class="lretry">TRY AGAIN</button><button type="button" data-a="lvsel">LEVEL SELECT</button><button type="button" data-a="menu">BACK TO MENU</button></div></div>
  <div class="over lvsel"><h3>BOOM RANGE: REIMAGINED</h3><h1>SELECT LEVEL</h1><div class="gsel"></div><div class="lvg"></div><button type="button" data-a="back">BACK</button></div>
  <div class="over win"><h3 class="wh">LEVEL COMPLETE</h3><h1 class="wn"></h1><div class="stars"></div><div class="lstats wst"></div><div class="wg"></div><div class="brow"><button type="button" data-a="next" class="wnext">NEXT LEVEL ▶</button><button type="button" data-a="replay">REPLAY</button><button type="button" data-a="lvsel">LEVEL SELECT</button><button type="button" data-a="menu">BACK TO MENU</button></div></div>`;
  root.appendChild(el);
  const q = s => el.querySelector(s);
  G.ui = { el, cv: q('canvas'), xh: q('.xh'), xs: [q('.xh .t'), q('.xh .b'), q('.xh .l'), q('.xh .r')], hm: q('.hm'), mag: q('.ammo .mag'), ammo: q('.ammo'), hp: q('.hp i'), prompt: q('.prompt'), toast: q('.gtoast'), hint: q('.hint'), click: q('.over.click'), pause: q('.over.pause'),
    lose: q('.over.lose'), lname: q('.lname'), lstats: q('.lstats'), fade: q('.fade'), splat: q('.splat'), dmg: q('.dmg'), ddir: q('.ddir'), sens: q('input[type=range]'), gfx: q('[data-a=gfx]'), blur: q('[data-a=blur]'), obj: q('.obj'), sub: q('.sub'), lvsel: q('.over.lvsel'), lvg: q('.lvg'), win: q('.over.win'), wh: q('.wh'), wn: q('.wn'), ws: q('.stars'), wst: q('.wst'), wg: q('.wg'), wnext: q('.wnext'), lretry: q('.lretry'), gxp: q('.gxp'), xpp: q('.xpp'), lvup: q('.lvup'), gname: q('.gname'), tag: q('.ztag'), tagT: q('.ztag span'), tagB: q('.ztag i') };
  const gc = cnv(128, 128), gg = gc.getContext('2d'), im = gg.createImageData(128, 128); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } gg.putImageData(im, 0, 0); q('.grain').style.setProperty('--grain', `url(${gc.toDataURL()})`);
  { const c = cnv(512, 320), g = c.getContext('2d'); for (let i = 0; i < 40; i++) { const edge = Math.random() < .5, x = edge ? (Math.random() < .5 ? rnd(0, 90) : rnd(422, 512)) : rnd(0, 512), y = edge ? rnd(0, 320) : (Math.random() < .5 ? rnd(0, 60) : rnd(260, 320)), r = rnd(6, 34);
      g.fillStyle = `rgba(${rnd(110, 160) | 0},0,0,${rnd(.5, .85)})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + rnd(-r * 2, r * 2), y + rnd(-r * 2, r * 2), rnd(2, r * .4), 0, TAU); g.fill(); } }
    q('.splat').style.setProperty('--splat', `url(${c.toDataURL()})`); }
  G.ui.sens.value = Q.sens; G.ui.sens.addEventListener('input', () => { Q.sens = +G.ui.sens.value; saveQ(); });
  G.ui.gfx.textContent = 'GRAPHICS: ' + (Q.ultra ? 'ULTRA' : 'HIGH'); G.ui.blur.textContent = 'MOTION BLUR: ' + (Q.blur ? 'ON' : 'OFF');
  el.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.over button'); if (!b || b.disabled) return; e.stopPropagation(); const a = b.dataset.a;
    if (a === 'resume') lock(); if (a === 'menu') { const ex = G.exit; stop(); if (ex) ex(); return; }
    if (a === 'retry') { if (G.lv) { lvGo(G.lv.n); return; } respawn(); lock(); }
    if (a === 'lvsel') { lvSelShow(true, G.pl.dead ? 'lose' : G.ui.win.classList.contains('on') ? 'win' : 'pause'); G.ui.lose.classList.remove('on'); G.ui.win.classList.remove('on'); }
    if (a === 'back') lvSelBack();
    if (a === 'lv') { const n = +b.dataset.n; if (n === 0 && !G.lv && !G.pl.dead) { lvSelShow(false); G.ui.click.classList.add('on'); G.hintT = 16; hudToast('🎯 training ground · free play'); return; } AU.button(); lvGo(n); return; }
    if (a === 'next') { lvGo(Math.min(5, G.lv.n + 1)); return; } if (a === 'replay') { lvGo(G.lv.n); return; }
    if (a === 'gfx') { Q.ultra = !Q.ultra; saveQ(); b.textContent = 'GRAPHICS: ' + (Q.ultra ? 'ULTRA' : 'HIGH'); applyQuality(); }
    if (a === 'blur') { Q.blur = !Q.blur; saveQ(); b.textContent = 'MOTION BLUR: ' + (Q.blur ? 'ON' : 'OFF'); } });
  G.hintT = 16;
}
function hudToast(s) { if (!G) return; G.ui.toast.textContent = s; G.ui.toast.style.opacity = 1; clearTimeout(G.toastId); G.toastId = setTimeout(() => G && (G.ui.toast.style.opacity = 0), 2600); }
function hitmarker(kill, head) { const h = G.ui.hm; h.className = 'hm' + (kill ? ' k' : head ? ' h' : ''); h.style.opacity = 1; h.style.transform = `scale(${kill ? 1.35 : 1})`; G.hmT = kill ? .35 : .18; AU.hitTick(kill, head); }
function dmgNum(p, v, head) { const e = document.createElement('div'); e.className = 'num' + (head ? ' h' : ''); e.textContent = head ? v + ' ✦' : v; G.ui.el.appendChild(e); G.nums.push({ e, p: p.clone(), t: 0, dx: rnd(-.15, .15) }); }
function hudTick(dt) {
  const U = G.ui, pl = G.pl;
  const sp = Math.hypot(pl.v.x, pl.v.z), gap = (6 + (1 - G.ads) * (sp * 3 + G.bloom * 500 + (pl.onG ? 0 : 14))) * (1 - G.ads * .5);
  U.xs[0].style.top = (-gap - 8) + 'px'; U.xs[1].style.top = gap + 'px'; U.xs[2].style.left = (-gap - 8) + 'px'; U.xs[3].style.left = gap + 'px';
  U.xh.style.opacity = G.ads > .6 || pl.sprint || pl.slide > 0 || G.insp > .2 || pl.dead || pl.hang ? 0 : 1;
  G.hmT -= dt; if (G.hmT <= 0) U.hm.style.opacity = 0;
  U.mag.textContent = G.reloading ? '··' : G.ammo; U.ammo.classList.toggle('low', G.ammo <= 3 && !G.reloading);
  U.hp.style.transform = `scaleX(${Math.max(0, pl.hp) / 100})`;
  G.dmgK = Math.max(0, G.dmgK - dt * .9); U.dmg.style.opacity = Math.max(G.dmgK, pl.hp < 35 && !pl.dead ? .35 + Math.sin(G.t * 4) * .1 : 0, pl.dead ? .6 : 0);
  G.splat = Math.max(0, (G.splat || 0) - dt * .7); U.splat.style.opacity = G.splat;
  if (G.dmgDir !== undefined) { const rel = G.dmgDir - pl.yaw + PI; U.ddir.style.transform = `rotate(${-rel}rad)`; U.ddir.style.opacity = pl.dead ? 0 : G.dmgK; }
  G.hintT -= dt; if (G.hintT < 0) U.hint.style.opacity = 0;
  const near = !pl.dead && G.consoleP && Math.hypot(pl.p.x - G.consoleP.x, pl.p.z - G.consoleP.z) < 2.4; G.nearConsole = near;
  const msg = G.grab ? (G.grab.slam ? '⬇️ <b>LAND</b> TO SLAM' : (G.grab.mouth !== undefined ? '🔫 <b>RELEASE</b> TO FIRE' : `✊ CHOKING ${Math.min(100, G.grab.choke / 4 * 100 | 0)}% &nbsp; <b>[HOLD LMB]</b> gun in mouth &nbsp; <b>[SPACE]</b> + look down = SLAM`)) : pl.hang ? '🧗 <b>[W]</b> CLIMB &nbsp; <b>[A/D]</b> SHIMMY &nbsp; <b>[SPACE]+dir</b> LEAP &nbsp; <b>[S]</b> DROP' : near && !(G.fistT < .62) ? '<b>[E]</b> OPEN THE PORTAL &nbsp; <b>[SHIFT+E]</b> ×5' : '';
  if (U.prompt._m !== msg) { U.prompt.innerHTML = msg; U.prompt._m = msg; } U.prompt.style.opacity = msg ? 1 : 0; U.prompt.classList.toggle('low', !!G.grab);
  // 🏷️ zombie name tags when you aim at one
  G.tagT -= dt; if (G.tagT <= 0) { G.tagT = .08; let best = null, ba = .07; const f = V3(0, 0, -1).applyQuaternion(G.cam.quaternion);
    if (!pl.dead) for (const z of G.zombies) { if (z.dead || z.biting) continue; const hp = (z.parts.head.gone ? z.spine : z.head).getWorldPosition(V3()), d = hp.distanceTo(G.cam.position); if (d > 45) continue; const a = f.angleTo(hp.sub(G.cam.position)); if (a < ba * (1 + 2 / d)) { ba = a; best = z; } }
    G.tagZ = best; }
  const z = G.tagZ; if (z && !z.dead && G.zombies.includes(z)) { const hp = (z.parts.head.gone ? z.spine : z.head).localToWorld(V3(0, .32, 0)).project(G.cam);
    U.tag.style.left = ((hp.x + 1) / 2 * G.W) + 'px'; U.tag.style.top = ((1 - hp.y) / 2 * G.H) + 'px'; U.tag.style.opacity = hp.z < 1 ? 1 : 0;
    const st = z.headless > 0 ? ' · 🫥 headless' : z.legs === 0 ? ' · 🐛 crawling' : z.legs === 1 ? ' · 🦵 hopping' : z.rag ? ' · 💫 down' : z.stun > 0 ? ' · 💫 dazed' : z.runner ? ' · 🏃 runner' : '';
    const txt = (z.boss ? '👹 ' : '🧟 ') + z.name + st; if (U.tagT._t !== txt) { U.tagT.textContent = txt; U.tagT._t = txt; } U.tagB.style.transform = `scaleX(${clamp(z.hp / (z.max || 100), 0, 1)})`; } else U.tag.style.opacity = 0;
  const W = G.W, H = G.H; for (let i = G.nums.length - 1; i >= 0; i--) { const n = G.nums[i]; n.t += dt; const v = n.p.clone().add(V3(n.dx * n.t, n.t * .5, 0)).project(G.cam);
    n.e.style.left = ((v.x + 1) / 2 * W) + 'px'; n.e.style.top = ((1 - v.y) / 2 * H) + 'px'; n.e.style.opacity = v.z < 1 ? 1 - n.t / .9 : 0; if (n.t > .9) { n.e.remove(); G.nums.splice(i, 1); } }
}

/* ================= 10 · viewmodel extras: ledge hands, button fist, reload hands ================= */
function gloveParts() { return { glove: MS({ map: G.X.fabric.map, normalMap: G.X.fabric.normalMap, color: 0x3a3c38, roughness: .9 }), sleeve: MS({ map: G.X.fabric.map, normalMap: G.X.fabric.normalMap, color: 0x4b5340, roughness: .95 }) }; }
function vmHand(glove, sleeve, curl) { const h = new T.Group(), palm = new T.Mesh(G.geo.sph, glove); palm.scale.set(.045, .022, .05); h.add(palm);
  for (let i = 0; i < 4; i++) { const f = new T.Group(); f.position.set((i - 1.5) * .022, 0, -.045); h.add(f); const a = new T.Mesh(new T.CylinderGeometry(.0095, .009, .04, 8), glove); a.rotation.x = -PI / 2; a.position.z = -.02; f.add(a);
    const tip = new T.Group(); tip.position.z = -.04; tip.rotation.x = -curl; f.add(tip); const b = new T.Mesh(new T.CylinderGeometry(.009, .008, .032, 8), glove); b.rotation.x = -PI / 2; b.position.z = -.016; tip.add(b); }
  const th = new T.Mesh(new T.CylinderGeometry(.01, .009, .045, 8), glove); th.rotation.set(-PI / 2, 0, .9); th.position.set(-.045, -.005, -.01); h.add(th);
  const s = new T.Mesh(new T.CylinderGeometry(.042, .05, .32, 12), sleeve); s.rotation.x = PI / 2; s.position.z = .19; h.add(s); return h; }
function vmExtrasInit() { const { glove, sleeve } = gloveParts();
  G.ledgeH = new T.Group(); G.vmScene.add(G.ledgeH); [-1, 1].forEach(s => { const h = vmHand(glove, sleeve, 1.4); h.position.set(s * .17, -.2, -.42); h.rotation.set(.35, s * -.25, 0); h.userData.s = s; G.ledgeH.add(h); }); G.ledgeH.visible = false;
  // the button fist
  const F = G.fist = new T.Group(); G.vmScene.add(F); const pg = new T.Group(); F.add(pg); const palm = new T.Mesh(G.geo.sph, glove); palm.scale.set(.05, .045, .055); pg.add(palm);
  for (let i = 0; i < 4; i++) { const k = new T.Mesh(new T.CylinderGeometry(.013, .013, .05, 10), glove); k.rotation.z = PI / 2; k.position.set(0, .02 - i * .022, -.05); pg.add(k); const c2 = new T.Mesh(G.geo.sph, glove); c2.scale.setScalar(.014); c2.position.set(0, .02 - i * .022, -.03); pg.add(c2); }
  const th = new T.Mesh(new T.CylinderGeometry(.012, .011, .05, 8), glove); th.position.set(-.04, -.03, -.03); th.rotation.set(.4, 0, .9); pg.add(th);
  const kM = MS({ color: 0x2a2b28, roughness: .6 }); for (let i = 0; i < 4; i++) { const kb = new T.Mesh(G.geo.sph, kM); kb.scale.set(.012, .011, .008); kb.position.set(.012, .02 - i * .022, -.074); pg.add(kb); }
  const wr = new T.Mesh(new T.CylinderGeometry(.036, .04, .06, 12), glove); wr.rotation.x = PI / 2; wr.position.z = .05; pg.add(wr);
  const sl = new T.Mesh(new T.CylinderGeometry(.045, .055, .4, 12), sleeve); sl.rotation.x = PI / 2; sl.position.z = .24; F.add(sl); F.visible = false;
  // reload: the fresh mag (gun space)
  const m2 = G.mag2 = G.mag.clone(); G.gun.add(m2); m2.visible = false;
  // world copy of the dropped mag
  const wm = new T.Mesh(boxGeo(.02, .1, .03), MS({ color: 0x1b1c1e, metalness: .6, roughness: .4 })); wm.castShadow = true; wm.visible = false; G.scene.add(wm); G.wmag = { m: wm, v: V3(), w: V3(), b: 0, t: 0 };
  G.lh0 = G.lh.position.clone(); G.jolt = { x: 0, v: 0 }; G.lhVis = true; }
function kf(keys, t) { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], k = smooth(clamp((t - a[0]) / (b[0] - a[0]), 0, 1)); return _d.set(lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)); }
const MH = [0, -.135, .075]; // left hand offset from the mag
function vmTick(dt) {
  const pl = G.pl, R = G.rec; spring(R.kz, 260, 22, dt); spring(R.rx, 200, 18, dt); spring(R.ry, 160, 16, dt); spring(G.jolt, 300, 16, dt);
  G.ads += ((G.adsHeld && !G.grab && !pl.sprint && !G.reloading && pl.slide <= 0 && !pl.hang ? 1 : 0) - G.ads) * Math.min(1, dt * 12);
  G.sway.x *= Math.exp(-dt * 9); G.sway.y *= Math.exp(-dt * 9); G.bloom = Math.max(0, G.bloom - dt * .05);
  const vm = G.vm, a = G.ads, sprintK = (G.sprK = lerp(G.sprK || 0, pl.sprint && !G.reloading ? 1 : 0, Math.min(1, dt * 8))), slideK = (G.sldK = lerp(G.sldK || 0, pl.slide > 0 ? 1 : 0, Math.min(1, dt * 10)));
  const busy = !!(pl.hang || pl.mantle) || pl.dead; G.busyK = lerp(G.busyK || 0, busy ? 1 : 0, Math.min(1, dt * 12));
  const bob = pl.bobA * (1 - a * .85), bx = Math.cos(pl.stepPh) * .008 * bob, by = Math.abs(Math.sin(pl.stepPh)) * .008 * bob;
  const hip = V3(.115, -.112, -.31), aim = V3(0, -.0335, -.26);
  vm.position.copy(hip).lerp(aim, a); vm.position.x += bx - G.sway.x * (1 - a * .7) + sprintK * -.03 + slideK * -.02; vm.position.y += -by + G.sway.y * (1 - a * .7) - sprintK * .03 - pl.land * .3 + slideK * .01 + G.jolt.x * .012 - G.busyK * .35; vm.position.z += R.kz.x * .006;
  vm.rotation.set(R.rx.x * .045 + sprintK * -.5 + G.sway.y * 2 + slideK * .1 - G.busyK * .6, -G.sway.x * 2 + sprintK * .55 + R.ry.x * .02, sprintK * .25 + slideK * .45 + pl.roll * .5);
  if (G.grab) { vm.position.x += .03; vm.rotation.z -= .12; const m = G.grab.mk || 0; if (m > 0) { vm.position.x -= m * .16; vm.position.y += m * .06; vm.position.z -= m * .07; vm.rotation.y += m * .05; vm.rotation.x += m * .08 + Math.sin(G.t * 30) * .01 * m; } }
  if (G.insp > 0) { G.insp -= dt; const k = Math.sin(clamp(1 - G.insp / 3.2, 0, 1) * PI); vm.rotation.y += k * 1.2; vm.rotation.z += k * .5; vm.rotation.x += Math.sin(G.t * 1.5) * .1 * k; vm.position.x -= k * .06; vm.position.z += k * .04; }
  // ✊ the portal button punch
  if (G.fistT !== undefined && G.fistT < .62) { G.fistT += dt; const t = G.fistT, F = G.fist; F.visible = true;
    F.position.copy(kf([[0, .3, -.46, -.22], [.12, .17, -.15, -.3], [.2, .04, -.085, -.5], [.32, .045, -.095, -.48], [.62, .3, -.52, -.24]], t)); F.rotation.set(lerp(-.15, .55, smooth(clamp((t - .08) / .12, 0, 1))) - (t > .32 ? (t - .32) * 1.5 : 0), .1, lerp(.5, .15, smooth(clamp(t / .2, 0, 1))));
    const env = Math.sin(clamp(t / .62, 0, 1) * PI); vm.position.y -= env * .16; vm.rotation.z += env * .35;
    if (t >= .2 && !G.fistHit) { G.fistHit = true; AU.slamBtn(); AU.button(); G.btnK = 1; G.shake = Math.max(G.shake, .3); G.camKick -= .02; const n = G.fistN || 1; for (let i = 0; i < n; i++) setTimeout(() => G && spawnZombie(), i * 350); }
    if (G.fistT >= .62) F.visible = false; }
  // 🔄 reload choreography
  const lh = G.lh; lh.visible = G.lhVis; lh.position.copy(G.lh0); lh.rotation.set(0, 0, 0); G.mag2.visible = false;
  if (G.reloading) { const t = G.reloadT, env = smooth(clamp(t / .3, 0, 1)) * (1 - smooth(clamp((t - 1.9) / .35, 0, 1))); G.camRoll = Math.max(G.camRoll || 0, env * .035);
    vm.rotation.z += env * .15; vm.rotation.x += env * .25; vm.rotation.y += env * 1.45; vm.position.y += env * .11; vm.position.x -= env * .15; vm.position.z -= env * .13;
    if (G.magDrop) { G.magDrop.v -= 9.8 * dt; G.magDrop.y += G.magDrop.v * dt; G.mag.position.y = G.magDrop.y; G.mag.visible = G.magDrop.y > -.7; } else if (t > 1.25) { G.mag.visible = true; G.mag.position.y = 0; } else if (t > .2) G.mag.visible = false;
    const T0 = [-.05, -.14, .05], C = [0, -.11, .04], H = (p, o = MH) => [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
    lh.position.copy(kf([[0, ...G.lh0.toArray()], [.2, -.03, -.09, .03], [.5, -.07, -.26, .1], [.6, ...H(T0)], [.75, -.03, -.27, .1], [.95, ...H(C)], [1.0, ...H(C)], [1.25, ...H([0, 0, 0])], [1.33, ...H([0, -.06, .01])], [1.44, 0, -.23, .09], [1.5, ...H([0, 0, 0])], [1.56, ...H([0, -.03, 0])],
      [1.68, .045, .06, .03], [1.82, .045, .06, .07], [1.9, .07, .03, .08], [2.25, ...G.lh0.toArray()]], t));
    if (t > 1.6 && t < 1.95) lh.rotation.set(-.4, -.5, .5);
    if (t > .55 && t < 1.25) { const m2 = G.mag2; m2.visible = true; if (t < 1.0) { const u = (t - .55) / .45; m2.position.set(lerp(T0[0], C[0], u), lerp(T0[1], C[1], u) + 4 * .1 * u * (1 - u), lerp(T0[2], C[2], u)); m2.rotation.set(smooth(u) * TAU * (G.trick ? 5 : 2), Math.sin(u * PI) * .4, 0); }
      else { const u = Math.pow((t - 1.0) / .25, 2); m2.position.set(lerp(C[0], 0, u), lerp(C[1], 0, u), lerp(C[2], 0, u)); m2.rotation.set(0, 0, 0); } } }
  else { G.mag.position.y = 0; G.mag.visible = true; }
  // slide: cycles on a shot, locked back on empty, racked by hand during the reload
  if (G.slideK > 0) G.slideK = Math.max(0, G.slideK - dt * 14);
  const rt = G.reloading ? G.reloadT : -1, rack = rt > 1.68 && rt < 1.82 ? smooth((rt - 1.68) / .1) : 0, locked = G.ammo === 0 && !(rt > 1.82);
  G.slide.position.z = Math.max(locked ? .028 : Math.sin(G.slideK * PI) * .03, rack * .03);
  G.hood.position.y = .026 - (locked || G.slideK > .3 || rack > .5 ? .003 : 0); G.trigK = Math.max(0, (G.trigK || 0) - dt * 10); G.trigger.rotation.z = PI * .55 + G.trigK * .2;
  G.flashT -= dt; const fv = G.flashT > 0; G.flashM.opacity = fv ? 1 : 0; G.vmLight.intensity = fv ? 3 : 0; G.mLight.intensity = Math.max(0, G.mLight.intensity - dt * 120);
  if (G.smokeN > 0 && Math.random() < .5) { G.smokeN--; const S = G.vmSmoke.find(x => x.life <= 0); if (S) { S.life = 1.2; S.s.visible = true; G.gun.updateMatrixWorld(true); S.s.position.copy(G.gun.localToWorld(V3(0, .02, -.15))); S.s.scale.setScalar(.02); } }
  G.vmSmoke.forEach(S => { if (S.life <= 0) return; S.life -= dt; S.s.position.y += dt * .05; S.s.position.x += dt * .01; S.s.scale.setScalar(.02 + (1.2 - S.life) * .05); S.s.material.opacity = Math.max(0, S.life / 1.2) * .25; if (S.life <= 0) S.s.visible = false; });
  // 🧗 ledge hands
  const LH = G.ledgeH; LH.visible = !!(pl.hang || pl.mantle) && !pl.dead;
  if (LH.visible) { const mk = pl.mantle ? clamp(pl.mantle.t / pl.mantle.dur, 0, 1) : 0; LH.children.forEach(h => { const s = h.userData.s, ht = pl.hang ? pl.hang.t : 0;
    h.position.set(s * (.17 - mk * .04), -.2 - mk * .35 + (pl.hang ? Math.sin(ht * 2 + s) * .006 : 0), -.42 + mk * .12); h.rotation.set(.35 + mk * .9, s * -.25, 0); }); }
}

/* ================= 15 · AUDIO 2: ⚡ zaps + lightning, gunshot v2, footsteps v2 ================= */
const SNX = { last: 0 };
AU.shot = function () { const now = L.now(), gap = now - SNX.last; SNX.last = now; const rf = rnd(.94, 1.06), tail = clamp(gap / .25, .35, 1), lv = G.gl || 1;
  burst(.004, .35, { hp: 5000, wet: 0 }); // hammer drop
  burst(.007, 1.25, { hp: 2800, drive: 3, wet: 0 }); L.tone('square', 2200 * rf, 500, .012, .2, { wet: 0 }); // supersonic crack
  burst(lv >= 4 ? .16 : .21, 1.05, { lp: 7000, lp1: 260, drive: 8, wet: .08 }); burst(.09, .55, { bp: 950 * rf, q: .9, drive: 5, wet: .04 }); // muzzle blast
  L.tone('sine', 150 * rf, 38, .32, 1.0, { wet: .02 }); L.tone('sine', 62, 30, .45, .45, { wet: 0 }); // chest thump + sub
  L.modal(2900 * rf, [[1, .05, .5], [2.3, .03, .3]], .05, { when: .022, wet: .03 }); burst(.012, .3, { hp: 2200, when: .022, wet: 0 }); // slide back
  L.modal(2350 * rf, [[1, .06, .5], [2.7, .04, .3]], .06, { when: .058, wet: .04 }); burst(.014, .36, { hp: 1800, when: .058, wet: 0 }); // slide home
  if (lv >= 5) L.modal(5200, [[1, .35, .5], [2.4, .2, .3]], .035, { wet: .3, when: .01 }); // golden ring
  burst(.14, .3 * tail, { lp: 2400, lp1: 500, when: .085, wet: .2, pan: rnd(-.3, .3) }); // slapback off the deck
  burst(1.7, .16 * tail, { lp: 1200, lp1: 140, when: .05, wet: 1 }); // void tail
  [[.38, -.65, .07], [.71, .6, .05], [1.12, -.3, .03]].forEach(([w, pn, v]) => burst(.55, v * tail, { lp: 1100, lp1: 220, when: w + rnd(-.04, .04), wet: 1, pan: pn })); }; // island echoes
AU.zap = function (p, big) { const v = AU.vol(p) * (big ? 1.3 : .8), pn = AU.pan(p);
  burst(.006, .9 * v, { hp: 3500, pan: pn, wet: .05 });
  for (let i = 0, n = big ? 14 : 8; i < n; i++) burst(rnd(.004, .012), rnd(.2, .6) * v, { hp: rnd(1800, 5000), pan: clamp(pn + rnd(-.3, .3), -1, 1), wet: .15, when: rnd(0, big ? .22 : .12) }); // crackle
  L.tone('sawtooth', 120, 100, big ? .22 : .12, .09 * v, { wet: .2, pan: pn }); L.tone('square', 240 * rnd(.9, 1.1), 180, big ? .18 : .1, .035 * v, { wet: .2, pan: pn }); // mains buzz
  burst(big ? .25 : .12, .25 * v, { bp: 2200, bp1: 900, q: 3, drive: 6, pan: pn, wet: .3 });
  if (big) { L.tone('sine', 90, 35, .4, .5 * v, { wet: .2 }); burst(1.2, .1 * v, { lp: 900, lp1: 150, wet: 1, when: .05 }); } };
AU.thunder = function (dl, k) { burst(.05, .25 * k, { hp: 1500, lp: 4000, when: dl, wet: .4 }); burst(3.2, .38 * k, { lp: 520, lp1: 55, drive: 2, when: dl + .03, wet: .7 }); L.tone('sine', 52, 28, 2.6, .28 * k, { when: dl + .1, wet: .4 });
  for (let i = 0; i < 4; i++) burst(rnd(.5, 1), rnd(.08, .18) * k, { lp: 380, when: dl + .3 + i * rnd(.3, .6), wet: .8, pan: rnd(-.7, .7) }); };
AU.step = function (run, side) { const pl = G.pl, pn = side ? .18 : -.18, v = (run ? 1.25 : 1) * (pl.crouch ? .5 : 1), f = rnd(.92, 1.08), zq = zoneAt(pl.p.x, pl.p.z), surf = !onPlat(pl.p.x, pl.p.z) || (zq && zq.surf === 'rock' && pl.p.y < .3) ? 'rock' : pl.p.y > .3 ? 'crate' : 'deck';
  if (surf === 'deck') { L.tone('sine', 95 * f, 45, .07, .22 * v, { wet: 0, pan: pn }); burst(.04, .13 * v, { bp: 2000 * f, q: 1.4, wet: .03, pan: pn }); L.modal(420 * f, [[1, .14, .3], [2.76, .07, .15]], .024 * v, { pan: pn, wet: .12 }); burst(.025, .07 * v, { bp: 3200 * f, q: 1.2, pan: pn, wet: .02, when: .06 }); }
  else if (surf === 'crate') { L.tone('sine', 70 * f, 35, .14, .3 * v, { wet: 0, pan: pn }); L.modal(180 * f, [[1, .25, .5], [2.2, .12, .25]], .05 * v, { pan: pn, wet: .15 }); burst(.05, .15 * v, { lp: 1500, pan: pn, wet: .05 }); burst(.02, .06 * v, { bp: 2600, pan: pn, wet: 0, when: .06 }); }
  else { burst(.06, .18 * v, { bp: 900 * f, q: .8, pan: pn, wet: .05 }); for (let i = 0; i < 3; i++) burst(.012, .06 * v, { hp: 3000, pan: pn, wet: 0, when: .015 + i * rnd(.012, .03) }); L.tone('sine', 80, 40, .06, .15 * v, { wet: 0, pan: pn }); }
  if (!pl.crouch) L.modal(rnd(4200, 5200), [[1, .05, .5], [1.9, .03, .3]], .01 * v, { pan: -pn, wet: .05, when: .03 }); // gear jingle
  if (run) burst(.12, .05, { bp: 1400, bp1: 700, q: .7, pan: -pn, wet: 0, when: .01 }); }; // cloth swish
AU.jump = function () { burst(.15, .08, { bp: 700, bp1: 1500, q: 1, wet: 0 }); burst(.03, .1, { bp: 1800, q: 1.4, wet: 0 }); voice(.13, .05, 150, 190, [[500, 5, 1], [1500, 8, .3]], { breath: 2.5, a: .02, wet: 0 }); };
{ const land0 = AU.land; AU.land = function (s = 6) { const k = clamp((s - 4) / 6, .5, 1.5); land0(); if (k > .9) { L.tone('sine', 70, 30, .25, .35 * k, { wet: .05 }); burst(.2, .15 * k, { lp: 600, wet: .1 }); } L.modal(rnd(4200, 5200), [[1, .06, .5]], .015, { wet: .05, when: .02 }); }; }
AU.zstep = function (p, run, legs) { const v = AU.vol(p) * .75, pn = AU.pan(p); if (legs === 0) { burst(.28, .1 * v, { bp: 500, bp1: 300, q: .8, pan: pn, wet: .1 }); return; } // belly drag
  L.tone('sine', rnd(70, 90), 40, .08, .16 * v, { pan: pn, wet: 0 }); burst(.05, .1 * v, { bp: rnd(1200, 1800), q: 1.2, pan: pn, wet: .08 }); if (!run && Math.random() < .5) burst(.2, .05 * v, { bp: 900, bp1: 500, q: .7, pan: pn, wet: .05, when: .03 }); }; // shuffle scrape
// ⚡ lightning bolts: jagged additive line segments, re-jittered while they live
function zapInit() { G.bolts = []; const idx = []; for (let q = 0; q < 64; q++) idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3);
  for (let i = 0; i < 8; i++) { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(64 * 4 * 3), 3)); geo.setAttribute('color', new T.BufferAttribute(new Float32Array(64 * 4 * 3), 3)); geo.setIndex(idx);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xcff6ff, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; G.scene.add(m); G.bolts.push({ m, t: 0, life: 1 }); }
  G.zapL = new T.PointLight(0x9fe8ff, 0, 9, 2); G.scene.add(G.zapL); G.skyL = new T.HemisphereLight(0xcfe8ff, 0x101020, 0); G.scene.add(G.skyL); G.skyFlash = 0; G.skyT = rnd(6, 11); }
function boltGen(B) { const arr = B.m.geometry.attributes.position.array, col = B.m.geometry.attributes.color.array, a = B.a, b = B.b, L0 = a.distanceTo(b), amp = L0 * .08, cam = G.cam.position, W = B.w; let k = 0; const segs = [];
  const put = (p, q) => segs.push([p, q]);
  const path = (p, q, n, am) => { const pts = [p]; for (let i = 1; i < n; i++) pts.push(p.clone().lerp(q, i / n).add(V3(rnd(-am, am), rnd(-am, am), rnd(-am, am)))); pts.push(q); for (let i = 0; i < pts.length - 1; i++) put(pts[i], pts[i + 1]); return pts; };
  const main = path(a, b, 12, amp); for (let j = 0; j < 3; j++) { const st = main[2 + (Math.random() * 8 | 0)], e = st.clone().add(b.clone().sub(a).multiplyScalar(rnd(.12, .3))).add(V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(L0 * .18)); path(st, e, 4, amp * .6); }
  // camera-facing ribbons: wide faint glow (first pass) + thin white-hot core (second pass)
  [[1, .35, .55, .85], [.3, 1, 1, 1]].forEach(([wk, r, g2, b2]) => segs.forEach(([p, q], si) => { if (k >= 64) return; const d = q.clone().sub(p), side = d.clone().cross(cam.clone().sub(p)).normalize().multiplyScalar(W * wk * (si < 13 ? 1 : .6) * .5);
    [p.clone().add(side), p.clone().sub(side), q.clone().add(side), q.clone().sub(side)].forEach((v, j) => { const o = (k * 4 + j) * 3; arr[o] = v.x; arr[o + 1] = v.y; arr[o + 2] = v.z; col[o] = r; col[o + 1] = g2; col[o + 2] = b2; }); k++; }));
  B.m.geometry.setDrawRange(0, k * 6); B.m.geometry.attributes.position.needsUpdate = true; B.m.geometry.attributes.color.needsUpdate = true; }
function zap(a, b, o = {}) { if (!G || !G.bolts) return; const B = G.bolts.reduce((m, x) => x.t < m.t ? x : m); B.a = a.clone(); B.b = b.clone(); B.w = o.w || (o.big ? 4 : Math.max(.04, a.distanceTo(b) * .05)); B.life = B.t = o.life || (o.big ? .4 : .17); B.m.material.color.setHex(o.c || 0xcff6ff); boltGen(B);
  if (o.big) G.skyFlash = 1; else { G.zapL.position.copy(a).lerp(b, .5); G.zapL.color.setHex(o.c || 0x9fe8ff); G.zapL.intensity = 5; for (let i = 0; i < 4; i++) puff(b, { spark: true, c: o.c || 0xbfefff, life: .25, s0: .05, s1: .015, o: 1, g: 5, v: V3(rnd(-2, 2), rnd(0, 2.5), rnd(-2, 2)) }); } }
function skyBolt(a0) { const a = a0 ?? rnd(0, TAU), d = a0 !== undefined ? 200 : rnd(170, 320), top = V3(Math.cos(a) * d, rnd(70, 140), Math.sin(a) * d), bot = top.clone().add(V3(rnd(-50, 50), -rnd(130, 210), rnd(-50, 50)));
  zap(top, bot, { big: true, life: .45 }); setTimeout(() => G && zap(top, bot.clone().add(V3(rnd(-20, 20), 0, rnd(-20, 20))), { big: true, life: .3 }), 90); AU.thunder(Math.min(2.2, d / 160), 1); }
function zapTick(dt) { if (!G.bolts) return; G.bolts.forEach(B => { if (B.t <= 0) { B.m.visible = false; return; } B.t -= dt; B.m.visible = Math.random() > .18; B.m.material.opacity = clamp(B.t / B.life, 0, 1) * (.6 + Math.random() * .4); if (Math.random() < dt * 25) boltGen(B); });
  G.zapL.intensity = Math.max(0, G.zapL.intensity - dt * 30); G.skyFlash = Math.max(0, G.skyFlash - dt * 2.5); G.skyL.intensity = G.skyFlash * (Math.random() > .3 ? 1.5 : .3); G.zsN = 0;
  if (!G.pl.dead) { G.skyT -= dt; if (G.skyT <= 0) { G.skyT = rnd(11, 24); skyBolt(); } }
  const P = G.portal; if (P && P.g.parent) { P.zt = (P.zt ?? 1.5) - dt; if (P.zt <= 0) { P.zt = rnd(1, 3.2); const a = rnd(0, TAU), b2 = a + rnd(.7, 2.2), r2 = rnd(.4, 1.7);
      const A = P.g.localToWorld(V3(Math.cos(a) * 1.75, 2 + Math.sin(a) * 1.75, .06)), Bp = P.g.localToWorld(V3(Math.cos(b2) * r2, 2 + Math.sin(b2) * r2, .06)); zap(A, Bp, { c: 0xffa080 }); if (A.distanceTo(G.cam.position) < 28) AU.zap(A); } } }

/* ================= 16 · 🥽 VR (WebXR — Quest browser etc.) ================= */
// gun = your right controller (barrel follows the controller ray), left controller = glove + E/use, floating info panel follows your gaze lazily.
// L stick move (click = sprint) · R stick snap-turn (click = crouch/slide) · R trigger fire · R grip neck-grab · A jump · B reload · L trigger use (E) · X spawn zombie · Y exit VR
function vrInit() { const b = document.createElement('button'); b.type = 'button'; b.className = 'vrbtn'; b.textContent = '🥽 ENTER VR'; b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('mousedown', e => e.stopPropagation());
  b.addEventListener('click', e => { e.stopPropagation(); vrEnter(); }); G.ui.el.appendChild(b); G.ui.vrb = b;
  if (/OculusBrowser|Quest|Pico|Wolvic|VR/.test(navigator.userAgent || '')) G.ui.el.classList.add('vrok'); // headsets: always offer it (an iframe can hide support)
  try { if (navigator.xr && navigator.xr.isSessionSupported) navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (ok && G) G.ui.el.classList.add('vrok'); }).catch(() => {}); } catch (_) {} }
async function vrEnter() { if (!G || G.vr) return; if (!navigator.xr) { hudToast('🥽 no WebXR here — use a VR headset browser (Quest)'); return; } let S = null;
  try { S = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] }); } catch (e) { hudToast('🥽 VR is blocked in this frame — open the game in its own tab'); return; }
  if (!G) { S.end(); return; } const r = G.r; r.xr.enabled = true; try { r.xr.setFramebufferScaleFactor(.85); } catch (_) {}
  try { r.xr.setReferenceSpaceType('local-floor'); await r.xr.setSession(S); } catch (e) { try { r.xr.setReferenceSpaceType('local'); await r.xr.setSession(S); } catch (e2) { hudToast('🥽 VR failed to start'); try { S.end(); } catch (_) {} return; } }
  G.vrS = S; S.addEventListener('end', vrExit); vrSetup(); cancelAnimationFrame(G.raf); r.setAnimationLoop(frame); }
function vrSetup() { const r = G.r; G.vr = true; G.vrTurn = G.pl.yaw; G.vrPrev = null; G.vrBtn = {}; G.vrSprint = false; G.ui.el.classList.add('invr');
  G.rig = new T.Group(); G.scene.add(G.rig); G.xrCam = new T.PerspectiveCamera(74, 1, .05, 3200); G.xrCam.position.set(0, 1.62, 0); G.rig.add(G.xrCam);
  G.vrC = [0, 1].map(i => { const c = r.xr.getController(i), g = r.xr.getControllerGrip(i); G.rig.add(c, g); const H = { c, g, src: null, hand: i ? 'left' : 'right' };
    c.addEventListener('connected', e => { H.src = e.data; H.hand = e.data.handedness || H.hand; }); c.addEventListener('disconnected', () => { H.src = null; }); return H; });
  // the gun leaves the viewmodel pass and lives in the world, in your hand
  G.rig.add(G.vm); G.lhVis = false; [G.slR, G.slL].forEach(o => o && (o.visible = false)); G.vm.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  G.aim = new T.Object3D(); G.vrHandL = buildGrabHand(); G.vrHandL.scale.setScalar(.9); G.rig.add(G.vrHandL);
  const cv = cnv(1024, 400); G.vrCv = cv; G.vrTex = new T.CanvasTexture(cv); G.vrTex.encoding = T.sRGBEncoding;
  G.vrPanel = new T.Mesh(new T.PlaneGeometry(1.1, .43), new T.MeshBasicMaterial({ map: G.vrTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); G.vrPanel.renderOrder = 20; G.rig.add(G.vrPanel); G.vrPY = G.vrTurn; G.vrDrawT = 0;
  G.sun.shadow.mapSize.set(1024, 1024); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; }
  G.locked = true; G.ui.click.classList.remove('on'); G.ui.pause.classList.remove('on'); if (G.ui.lvsel.classList.contains('on')) lvSelShow(false); if (G.lv && G.lv.st === 'brief') lvBegin();
  hudToast('🥽 VR ON · trigger = fire · grip = grab · Y = exit'); }
function vrExit() { if (!G || !G.vr) return; const r = G.r; r.setAnimationLoop(null); G.vr = false; G.vrS = null; G.ui.el.classList.remove('invr');
  G.vmScene.add(G.vm); G.vm.position.set(0, 0, 0); G.vm.quaternion.identity(); G.vm.rotation.set(0, 0, 0); G.lhVis = true; [G.slR, G.slL].forEach(o => o && (o.visible = true));
  G.scene.remove(G.rig); G.rig = null; G.pl.pitch = 0; for (const k in G.keys) G.keys[k] = false; G.trigHeld = false; if (G.grab) releaseGrab();
  G.locked = false; onLockChange(); resize(); G.last = 0; G.raf = requestAnimationFrame(frame); }
function vrPulse(hand, v, ms) { if (!G || !G.vrC) return; G.vrC.forEach(H => { if (H.hand !== hand || !H.src || !H.src.gamepad) return; const a = H.src.gamepad.hapticActuators; try { if (a && a[0]) a[0].pulse(v, ms); } catch (_) {} }); }
function vrPads() { const out = {}; (G.vrFake || G.vrC.map(H => H.src && { hand: H.hand, gp: H.src.gamepad })).forEach(x => { if (x && x.gp) out[x.hand] = x.gp; }); return out; }
function vrTick(dt) { const P = vrPads(), L0 = P.left, R0 = P.right, B = G.vrBtn, K = G.keys, pl = G.pl;
  const btn = (gp, i) => !!(gp && gp.buttons[i] && gp.buttons[i].pressed), edge = (id, on, down, up) => { if (on && !B[id]) down && down(); if (!on && B[id]) up && up(); B[id] = on; };
  // head pose (local to the rig) → yaw/pitch for movement; physical walking moves you too
  const hp = G.xrCam.position, he = new T.Euler().setFromQuaternion(G.xrCam.quaternion, 'YXZ'); pl.yaw = G.vrTurn + he.y; pl.pitch = he.x;
  if (G.vrPrev && !pl.dead && !pl.hang && !pl.mantle) { const d = V3(hp.x - G.vrPrev.x, 0, hp.z - G.vrPrev.z).applyAxisAngle(V3(0, 1, 0), G.vrTurn); if (d.length() < .3) { pl.p.add(d); circlePush(pl.p, .3, G.sol); } } G.vrPrev = hp.clone();
  // left stick → WASD, click → sprint
  const ax = L0 ? (L0.axes.length > 3 ? [L0.axes[2], L0.axes[3]] : [L0.axes[0], L0.axes[1]]) : [0, 0];
  K.KeyW = ax[1] < -.35; K.KeyS = ax[1] > .35; K.KeyA = ax[0] < -.35; K.KeyD = ax[0] > .35; edge('ls', btn(L0, 3), () => G.vrSprint = !G.vrSprint); if (!K.KeyW) G.vrSprint = false; K.ShiftLeft = G.vrSprint;
  edge('lt', btn(L0, 0), () => vkey('KeyE', true), () => vkey('KeyE', false)); edge('x', btn(L0, 4), () => vkey('KeyZ', true), () => vkey('KeyZ', false)); edge('y', btn(L0, 5), () => { try { G.vrS && G.vrS.end(); } catch (_) {} });
  // right: fire, grab, jump, reload, snap turn, crouch
  const rx = R0 ? (R0.axes.length > 3 ? R0.axes[2] : R0.axes[0]) : 0; edge('turnL', rx < -.7, () => G.vrTurn += PI / 6); edge('turnR', rx > .7, () => G.vrTurn -= PI / 6);
  edge('rt', btn(R0, 0), () => { if (pl.dead && G.lost) return vrRetry(); G.trigHeld = true; G.trigger0 = true; fire(); }, () => G.trigHeld = false);
  edge('rg', btn(R0, 1), () => { if (!tryGrab()) vrPulse('right', .2, 20); }, () => { if (G.grab) releaseGrab(); });
  edge('a', btn(R0, 4), () => { if (pl.dead && G.lost) return vrRetry(); if (G.lv && G.lv.st === 'won') { try { G.vrS && G.vrS.end(); } catch (_) {} return; } vkey('Space', true); }, () => vkey('Space', false));
  edge('b', btn(R0, 5), () => vkey('KeyR', true), () => vkey('KeyR', false)); edge('rs', btn(R0, 3), () => vkey('KeyC', true), () => vkey('KeyC', false)); }
function vrRetry() { if (G.lv) { try { G.vrS && G.vrS.end(); } catch (_) {} return; } respawn(); G.ui.lose.classList.remove('on'); G.locked = true; }
function vrRig() { const pl = G.pl, hp = G.xrCam.position, rg = G.rig; rg.rotation.set(0, G.vrTurn, 0); const o = V3(hp.x, 0, hp.z).applyAxisAngle(V3(0, 1, 0), G.vrTurn);
  rg.position.set(pl.p.x - o.x, pl.p.y - (pl.crouch ? .45 : 0), pl.p.z - o.z); rg.updateMatrixWorld(true); G.cam.position.copy(G.xrCam.getWorldPosition(V3())); G.cam.quaternion.copy(G.xrCam.getWorldQuaternion(new T.Quaternion())); G.cam.updateMatrixWorld(); }
function vrVm() { const vm = G.vm, H = G.vrC.find(h => h.hand === 'right') || G.vrC[0], Lh = G.vrC.find(h => h.hand === 'left') || G.vrC[1];
  vm.quaternion.copy(H.c.quaternion); vm.position.copy(H.g.position).add(V3(0, .06, -.04).applyQuaternion(H.c.quaternion)); vm.rotateX(G.rec.rx.x * .03 + (G.reloading ? Math.sin(clamp(G.reloadT / RLD, 0, 1) * PI) * .7 : 0)); vm.translateZ(G.rec.kz.x * .005); vm.updateMatrixWorld(true);
  G.flash.getWorldPosition(G.aim.position); vm.getWorldQuaternion(G.aim.quaternion); G.aim.updateMatrixWorld();
  const LH = G.vrHandL; LH.visible = !G.grab; LH.position.copy(Lh.g.position); LH.quaternion.copy(Lh.g.quaternion); LH.translateZ(-.06); if (G.gArm) G.gArm.visible = false;
  // 🙌 high-five Gary with your left hand
  G.h5 = (G.h5 || 0) - .016; if (G.gary && G.gary.O.parent && G.h5 <= 0 && LH.visible) { const hw = LH.getWorldPosition(V3()), gp = G.gary.O.getWorldPosition(V3());
    if (Math.hypot(hw.x - gp.x, hw.z - gp.z) < .5 && hw.y < gp.y + 1.1) { G.h5 = 3; AU.squawk(); AU.punchHit(); vrPulse('left', 1, 80); hudToast(pick(['🙌 HIGH FIVE, GARY!', '🐔🙌 Gary: "BAWK! Up top!"', '🙌 bro-five with a chicken'])); for (let i = 0; i < 24; i++) puff(hw, { spark: true, c: pick([0xf2c230, 0x37e6ff, 0xff5a3a, 0x7cff6a]), life: .7, s0: .05, s1: .02, o: 1, g: 3, v: V3(rnd(-2, 2), rnd(.5, 3), rnd(-2, 2)) }); } } }
function vrPanelTick(dt) { const U = G.ui, pl = G.pl, P = G.vrPanel, hp = G.xrCam.position, he = new T.Euler().setFromQuaternion(G.xrCam.quaternion, 'YXZ');
  let d = ((he.y - G.vrPY + PI) % TAU + TAU) % TAU - PI; if (Math.abs(d) > .55) G.vrPY += d * Math.min(1, dt * 3);
  P.position.set(hp.x - Math.sin(G.vrPY) * 1.5, hp.y - .5, hp.z - Math.cos(G.vrPY) * 1.5); P.rotation.set(-.32, G.vrPY, 0, 'YXZ');
  G.vrDrawT -= dt; if (G.vrDrawT > 0) return; G.vrDrawT = .12; const op = e => e && parseFloat(e.style.opacity || 0) > .5;
  const st = pl.dead ? (G.lost ? (G.lv ? '💀 YOU DIED — trigger / A = exit VR to retry' : '💀 YOU DIED — trigger / A = respawn') : '💀 …') : G.lv && G.lv.st === 'won' ? '🏆 LEVEL CLEAR! — A = exit VR for your stars' : '';
  const lines = [st, op(U.toast) ? U.toast.textContent : '', op(U.sub) ? U.sub.textContent : '', op(U.prompt) ? U.prompt.textContent : ''].filter(Boolean);
  const o = G.lv && G.lv.obj, key = [pl.hp | 0, G.ammo, G.reloading, o && o.text, o && o.k != null ? (o.k * 50 | 0) : '', ...lines].join('|'); if (key === G.vrKey) return; G.vrKey = key;
  const g = G.vrCv.getContext('2d'), W = 1024; g.clearRect(0, 0, W, 400); g.fillStyle = 'rgba(8,11,16,.78)'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, W, 116, 22) : g.rect(0, 0, W, 116); g.fill();
  g.fillStyle = '#9aa4ae'; g.font = '600 26px "Chakra Petch",monospace'; g.fillText('HEALTH', 30, 42); g.fillStyle = '#2a2f36'; g.fillRect(30, 56, 330, 22); g.fillStyle = pl.hp > 35 ? '#e8ecf0' : '#ff4a3a'; g.fillRect(30, 56, 330 * clamp(pl.hp / 100, 0, 1), 22);
  g.textAlign = 'right'; g.fillStyle = G.ammo === 0 ? '#ff4a3a' : '#fff'; g.font = '700 64px "Chakra Petch",monospace'; g.fillText(G.reloading ? '⟳' : String(G.ammo), W - 120, 86); g.font = '600 26px "Chakra Petch",monospace'; g.fillStyle = '#9aa4ae'; g.fillText('/ ∞', W - 34, 86); g.fillText(GL().name, W - 34, 34);
  g.textAlign = 'left'; if (o) { g.fillStyle = '#f2c230'; g.font = '600 24px "Chakra Petch",monospace'; g.fillText(o.title, 400, 42); g.fillStyle = '#fff'; g.font = '22px "Chakra Petch",monospace'; g.fillText(String(o.text).slice(0, 34), 400, 76); if (o.k != null) { g.fillStyle = '#2a2f36'; g.fillRect(400, 90, 300, 8); g.fillStyle = '#f2c230'; g.fillRect(400, 90, 300 * clamp(o.k, 0, 1), 8); } }
  let y = 132; lines.slice(0, 3).forEach((t, i) => { g.font = (i === 0 && st ? '700 40px' : '600 32px') + ' "Chakra Petch",monospace'; const w = Math.min(W - 40, g.measureText(t).width + 50); g.fillStyle = 'rgba(8,11,16,.8)'; g.fillRect((W - w) / 2, y, w, 70); g.fillStyle = i === 0 && st ? '#f2c230' : '#fff'; g.textAlign = 'center'; g.fillText(t.length > 52 ? t.slice(0, 50) + '…' : t, W / 2, y + 48); g.textAlign = 'left'; y += 84; });
  G.vrTex.needsUpdate = true; }

/* ================= 17 · 🗺️ THE WIDE RANGE — the training ground grows: 4 regions + a sky island ================= */
// walkable floor is y = 0 everywhere; G.zones = rects {x,z,hx,hz} and circles {x,z,r} (+ name, surf). Levels keep the classic single slab (G.zones = null).
function zoneAt(x, z) { const Z = G && G.zones; if (!Z) return null; for (const q of Z) if (q.r ? (x - q.x) ** 2 + (z - q.z) ** 2 < q.r * q.r : Math.abs(x - q.x) < q.hx && Math.abs(z - q.z) < q.hz) return q; return null; }
function zoneEdge(x, z) { const Z = G.zones || [{ x: 0, z: 0, hx: PH, hz: PH }]; let best = { x, z, d: 1e9 };
  for (const q of Z) { let cx, cz; if (q.r) { const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz) || 1e-4; if (d <= q.r) { cx = x; cz = z; } else { cx = q.x + dx / d * q.r; cz = q.z + dz / d * q.r; } } else { cx = clamp(x, q.x - q.hx, q.x + q.hx); cz = clamp(z, q.z - q.hz, q.z + q.hz); }
    const d = Math.hypot(x - cx, z - cz); if (d < best.d) best = { x: cx, z: cz, d }; } return best; }
const WIDE = { N: { x: 0, z: -112, r: 32, name: '💎 CRYSTAL SPIRES', col: 0xb35cff, surf: 'rock' }, E: { x: 112, z: 0, r: 32, name: '🚀 THE SCRAPYARD', col: 0xff8a2a, surf: 'deck' },
  W: { x: -112, z: 0, r: 30, name: '🏛️ ANCIENT RUINS', col: 0x9cff6a, surf: 'rock' }, S: { x: 0, z: 112, r: 30, name: '🌋 LAVA FORGE', col: 0xff3a1a, surf: 'rock' }, B: { x: 150, z: -150, r: 15, name: '📡 SKY BEACON', col: 0x37e6ff, surf: 'deck' } };
function wideBuild() { const W = WIDE; G.zones = [{ x: 0, z: 0, hx: PH, hz: PH, name: '🎯 THE PROVING GROUND', surf: 'deck' }]; G.pads = []; G.shards = []; G.lava = []; G.wideFx = [];
  ['N', 'E', 'W', 'S', 'B'].forEach(k => { const q = W[k]; G.zones.push({ x: q.x, z: q.z, r: q.r, name: q.name, surf: q.surf }); islandBase(q); });
  bridge(0, -30, 0, W.N.z + W.N.r - 1.5, 'z', -1); bridge(30, 0, W.E.x - W.E.r + 1.5, 0, 'x', 1); bridge(-30, 0, -(-W.W.x - W.W.r + 1.5), 0, 'x', -1); bridge(0, 30, 0, W.S.z - W.S.r + 1.5, 'z', 1);
  crystalSpires(W.N); scrapyard(W.E); ruins(W.W); lavaForge(W.S); skyBeacon(W.B);
  // jump-pad hops: Scrapyard → 2 stepping stones → Sky Beacon, and a big launch home
  const st1 = { x: 128, z: -58, r: 4.5 }, st2 = { x: 142, z: -100, r: 4.5 }; [st1, st2].forEach(q => { G.zones.push({ ...q, surf: 'rock' }); islandBase({ ...q, col: 0x37e6ff, small: true }); });
  jumpPad(118, -26, st1.x, st1.z, 13); jumpPad(st1.x, st1.z + 1, st2.x, st2.z, 13); jumpPad(st2.x, st2.z + 1, 150, -140, 13); jumpPad(146, -141, 6, 20, 30);
  // 💎 12 shards hidden around the regions
  [[0, -96, 0], [-20, -125, 0], [22, -118, 2.6], [126, 12, 4], [130, -8, 0], [96, -20, 0], [-112, 0, 3.8], [-130, 12, 0], [-96, -18, 0], [12, 120, 0], [-18, 104, 0], [150, -150, 0]].forEach(([x, z, y]) => shard(x, y, z));
  // dormant zombies loitering out there (they wake when you get close)
  [[126, 22], [100, -16], [98, 12], [-104, 14], [-122, -10], [-108, -22], [8, 98]].forEach(([x, z]) => { const zb = spawnZombie(V3(x, 0, z)); if (zb) { zb.dorm = true; zb.yaw = rnd(0, TAU); } });
  // 🤫
  jumpPad(124, 18, -70, 170, 34, true); G.zones.push({ x: -70, z: 170, r: 5, surf: 'rock' }); islandBase({ x: -70, z: 170, r: 5, col: 0xffd21a, small: true }); duckKing(-70, 170); jumpPad(-70, 166, 0, 12, 30);
  G.wideZ = G.zones[0]; G.compass = [['N', 0, 0, -1e6], ['E', 0, 1e6, 0], ['S', 0, 0, 1e6], ['W', 0, -1e6, 0], ['💎', 1, W.N.x, W.N.z], ['🚀', 1, W.E.x, W.E.z], ['🏛️', 1, W.W.x, W.W.z], ['🌋', 1, W.S.x, W.S.z], ['📡', 1, W.B.x, W.B.z]];
  const c = document.createElement('div'); c.className = 'compass'; c.innerHTML = '<i></i>' + G.compass.map(m => `<b class="${m[1] ? 'lm' : ''}">${m[0]}<small></small></b>`).join(''); G.ui.el.appendChild(c); G.ui.comp = c; G.ui.compB = [...c.querySelectorAll('b')]; }
function islandBase(q) { const r = q.r, top = G.floorM.clone(); top.emissive = new T.Color(q.col); top.emissiveIntensity = q.small ? .9 : 1.1;
  const geo = new T.CircleGeometry(r, 48); geo.rotateX(-PI / 2); uvScale(geo, r / 2, r / 2); const fl = mesh(geo, top, [q.x, 0, q.z], null, { cast: false }); fl.userData.kind = 'static'; fl.userData.surf = 'floor'; G.stat.push(fl);
  const rim = new T.MeshBasicMaterial({ color: q.col }); mesh(new T.TorusGeometry(r, .06, 6, 64), rim, [q.x, -.04, q.z], null, { r: [PI / 2, 0, 0], cast: false }); mesh(new T.CylinderGeometry(r, r * .97, 1.3, 48, 1, true), MS({ color: 0x1a1d22, metalness: .7, roughness: .5 }), [q.x, -.66, q.z], null, { cast: false });
  const hgt = r * (q.small ? 1.6 : 1.3), rg = new T.ConeGeometry(r * .97, hgt, 10, 5), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const y = rp.getY(i); if (y < hgt / 2 - .1) { const j = .75 + hsh(rp.getX(i), y, rp.getZ(i)) * .35; rp.setX(i, rp.getX(i) * j); rp.setZ(i, rp.getZ(i) * j); } }
  rg.computeVertexNormals(); mesh(rg, MS({ color: 0x2a2624, roughness: 1, flatShading: true }), [q.x, -1.3 - hgt / 2, q.z], null, { r: [PI, rnd(0, TAU), 0], cast: false });
  if (!q.small) for (let i = 0; i < 8; i++) { const a = rnd(0, TAU), y = rnd(-hgt * .7, -3), rr = r * .9 * (1 + y / hgt); mesh(boxGeo(rnd(.15, .3), rnd(3, 7), .2), rim, [q.x + Math.cos(a) * rr, y, q.z + Math.sin(a) * rr], null, { r: [rnd(-.3, .3), -a, rnd(-.3, .3)], cast: false }); } }
// glass light-bridge with rails you can't fall through (zombies can follow you across)
function bridge(x1, z1, x2, z2, ax, sg) { const w = 2.4, len = ax === 'x' ? Math.abs(x2 - x1) : Math.abs(z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2; G.zones.push(ax === 'x' ? { x: cx, z: cz, hx: len / 2 + .5, hz: w, surf: 'deck' } : { x: cx, z: cz, hx: w, hz: len / 2 + .5, surf: 'deck' });
  const deckM = MS({ color: 0x0c1820, metalness: .6, roughness: .25, emissive: 0x0a3a48, emissiveIntensity: .6, transparent: true, opacity: .9 }), glow = new T.MeshBasicMaterial({ color: 0x37e6ff }), frame = MS({ color: 0x23272e, metalness: .8, roughness: .4 });
  const g = new T.Group(); g.position.set(cx, 0, cz); if (ax === 'x') g.rotation.y = PI / 2; G.scene.add(g); const d = mesh(boxGeo(w * 2, .25, len + 1), deckM, [0, -.11, 0], g, { cast: false }); shootable(d, 'metal');
  [-1, 1].forEach(s2 => { mesh(boxGeo(.05, .05, len), glow, [s2 * (w - .1), 1.05, 0], g, { cast: false }); mesh(boxGeo(.08, .04, len), glow, [s2 * w, -.01, 0], g, { cast: false }); const rl = mesh(boxGeo(.06, 1.1, len), MS({ color: 0x37e6ff, transparent: true, opacity: .12, depthWrite: false }), [s2 * (w - .1), .55, 0], g, { cast: false }); solid(rl);
    for (let k = -len / 2; k <= len / 2; k += 4) mesh(boxGeo(.1, 1.1, .1), frame, [s2 * (w - .1), .55, k], g); });
  for (let k = -len / 2 + 2; k < len / 2; k += 3) mesh(new T.ConeGeometry(.35, .6, 3), MS({ color: 0x0a2830, emissive: 0x37e6ff, emissiveIntensity: .9 }), [0, .03, k], g, { r: [-PI / 2, 0, sg > 0 === (ax === 'z') ? 0 : PI], s: [1, 1, .05], cast: false });
  mesh(boxGeo(.6, .9, len), frame, [0, -.7, 0], g, { cast: false }); }
function jumpPad(x, z, tx, tz, vy, hidden) { const g = new T.Group(); g.position.set(x, 0, z); G.scene.add(g); const c = hidden ? 0xffd21a : 0x7cff6a;
  mesh(new T.CylinderGeometry(1.05, 1.2, .14, 24), MS({ color: 0x1b1f25, metalness: .8, roughness: .35 }), [0, .07, 0], g, { cast: false }); const ring = mesh(new T.TorusGeometry(.85, .06, 8, 32), new T.MeshBasicMaterial({ color: c }), [0, .15, 0], g, { r: [PI / 2, 0, 0], cast: false });
  const core = mesh(new T.CircleGeometry(.72, 24), ADD(c, hidden ? .25 : .55), [0, .145, 0], g, { r: [-PI / 2, 0, 0], cast: false }); const col = hidden ? null : mesh(new T.CylinderGeometry(.8, .8, 3, 20, 1, true), ADD(c, .08), [0, 1.6, 0], g, { cast: false });
  const a = Math.atan2(tx - x, tz - z); if (!hidden) mesh(new T.ConeGeometry(.3, .5, 3), new T.MeshBasicMaterial({ color: c }), [Math.sin(a) * .5, .16, Math.cos(a) * .5], g, { r: [PI / 2, 0, -a], s: [1, 1, .1], cast: false });
  G.pads.push({ x, z, tx, tz, vy, ring, core, col, cd: 0 }); }
function shard(x, y, z) { const g = new T.Group(); g.position.set(x, y + 1, z); G.scene.add(g); const m = mesh(new T.OctahedronGeometry(.28, 0), MS({ color: 0x3a1050, emissive: 0xd46bff, emissiveIntensity: 2.2, roughness: .15, transparent: true, opacity: .95 }), [0, 0, 0], g, { s: [.7, 1.3, .7], cast: false });
  const halo = mesh(new T.RingGeometry(.35, .42, 24), ADD(0xd46bff, .5), [0, 0, 0], g, { cast: false }); G.shards.push({ g, m, halo, y0: y + 1, got: false }); }
function wideFx(o, f) { G.wideFx.push({ o, f }); }
// 💎 N — Crystal Spires: a giant crystal landmark, crystal fields, a floating ring
function crystalSpires(q) { const cM = MS({ color: 0x2a0a40, emissive: 0xb35cff, emissiveIntensity: 1.6, roughness: .15, metalness: .1, transparent: true, opacity: .9 }), cM2 = MS({ color: 0x0b4250, emissive: 0x37e6ff, emissiveIntensity: 1.4, roughness: .2, transparent: true, opacity: .9 });
  const big = new T.Group(); big.position.set(q.x, 0, q.z - 6); G.scene.add(big); [[0, 0, 44, 4.2, 0], [5, 3, 30, 3, .25], [-5, 2, 26, 2.6, -.3], [2, -5, 22, 2.4, .2], [-3, -4, 17, 2, -.25]].forEach(([dx, dz, h, r, tl]) => {
    const m = mesh(new T.OctahedronGeometry(1, 0), cM, [dx, h / 2, dz], big, { s: [r, h / 2, r], r: [tl, rnd(0, TAU), tl * .6], cast: true }); solid(new T.Mesh(boxGeo(r * 1.1, h * .6, r * 1.1)).translateX(q.x + dx).translateZ(q.z - 6 + dz).translateY(h * .3)); void m; });
  const L = new T.PointLight(0xb35cff, 3, 60, 2); L.position.set(q.x, 12, q.z - 6); G.scene.add(L); beam(q.x, 40, q.z - 6, 0xb35cff, 160, .5);
  const geo = new T.OctahedronGeometry(1, 0), N = 70, im = new T.InstancedMesh(geo, cM2, N), o = new T.Object3D(); let n = 0;
  for (let i = 0; i < 400 && n < N; i++) { const a = rnd(0, TAU), rr = Math.sqrt(Math.random()) * (q.r - 2), x = q.x + Math.cos(a) * rr, z = q.z + Math.sin(a) * rr; if (Math.hypot(x - q.x, z - q.z + 6) < 9 || Math.abs(x - q.x) < 3.2 && z > q.z) continue;
    const h = rnd(.6, 3.2); o.position.set(x, h * .45, z); o.rotation.set(rnd(-.35, .35), rnd(0, TAU), rnd(-.35, .35)); o.scale.set(h * .28, h, h * .28); o.updateMatrix(); im.setMatrixAt(n++, o.matrix); if (h > 2.2) G.sol.push(new T.Box3(V3(x - .4, 0, z - .4), V3(x + .4, h * 1.2, z + .4))); }
  im.count = n; im.castShadow = true; G.scene.add(im); shootable(im, 'metal');
  const ring = mesh(new T.TorusGeometry(7, .35, 10, 48), cM2, [q.x + 16, 9, q.z + 10], null, { cast: false }); wideFx(ring, (o2, t) => { o2.rotation.x = t * .3; o2.rotation.y = t * .2; o2.position.y = 9 + Math.sin(t * .6) * .8; });
  coverBlock(q.x + 22, q.z - 6, 2.2, 1.6, 2.2); coverBlock(q.x + 22, q.z - 3.4, 2, 1, 2); // stepping blocks to the high shard
  for (let i = 0; i < 6; i++) { const f = mesh(new T.OctahedronGeometry(rnd(.4, .9), 0), cM, [q.x + rnd(-20, 20), rnd(5, 14), q.z + rnd(-20, 20)], null, { s: [.6, 1.4, .6], cast: false }); const y0 = f.position.y, ph = rnd(0, TAU); wideFx(f, (o2, t) => { o2.position.y = y0 + Math.sin(t * .8 + ph) * .6; o2.rotation.y = t * .5 + ph; }); } }
// 🚀 E — Scrapyard: a crashed cargo ship, stacked containers, scrap piles, sparks
function scrapyard(q) { const hullM = MS({ color: 0x5a5f66, metalness: .75, roughness: .5 }), darkM = MS({ color: 0x1b1d21, metalness: .7, roughness: .5 }), rust = MS({ color: 0x6a3a22, metalness: .4, roughness: .9 });
  const ship = new T.Group(); ship.position.set(q.x + 4, 0, q.z - 4); ship.rotation.set(0, -.5, .14); G.scene.add(ship);
  const hull = mesh(new T.CylinderGeometry(5.5, 6.5, 34, 14), hullM, [0, 3.2, 0], ship, { r: [0, 0, PI / 2] }); mesh(new T.ConeGeometry(5.5, 10, 14), hullM, [-22, 3.2, 0], ship, { r: [0, 0, PI / 2] });
  mesh(new T.CylinderGeometry(6.7, 6.7, 1, 14), rust, [8, 3.2, 0], ship, { r: [0, 0, PI / 2] }); mesh(new T.CylinderGeometry(6.6, 6.6, 1, 14), rust, [-6, 3.2, 0], ship, { r: [0, 0, PI / 2] });
  [-1, 1].forEach(s2 => { mesh(boxGeo(12, .5, 9), hullM, [4, 2.2, s2 * 9], ship, { r: [s2 * .25, 0, 0] }); mesh(boxGeo(3, 4, .4), darkM, [10, 6, s2 * 13], ship); });
  mesh(boxGeo(8, 1.6, 4), MS({ color: 0x10161c, emissive: 0x37e6ff, emissiveIntensity: .35, metalness: .3, roughness: .1 }), [-15, 7.2, 0], ship, { r: [0, 0, .25] }); // cockpit glass
  [[-2.4, 1.6], [2.4, 1.6], [0, 5]].forEach(([dz, dy]) => { mesh(new T.CylinderGeometry(1.6, 2.1, 3, 14, 1, true), darkM, [18.5, dy + 1.4, dz], ship, { r: [0, 0, PI / 2] }); const eg = mesh(new T.CircleGeometry(1.5, 16), ADD(0xff6a1a, .5), [20, dy + 1.4, dz], ship, { r: [0, PI / 2, 0], cast: false }); wideFx(eg, (o2, t) => o2.material.opacity = .25 + Math.random() * .3 * (Math.sin(t * 7) > 0 ? 1 : .3)); });
  ship.updateMatrixWorld(true); for (let k = -24; k <= 18; k += 3.5) { const c = ship.localToWorld(V3(k, 3.2, 0)), hw = k < -17 ? 2.4 : 4.2; G.sol.push(new T.Box3(V3(c.x - hw, 0, c.z - hw), V3(c.x + hw, 7, c.z + hw))); } shootable(ship, 'metal');
  const smk = V3(q.x - 6, 8, q.z + 6); wideFx(null, () => { if (Math.random() < .15) puff(smk.clone().add(V3(rnd(-2, 2), 0, rnd(-2, 2))), { c: 0x2a2a2e, life: 3, s0: 1, s1: 5, o: .35, v: V3(rnd(-.3, .3), 2, rnd(-.3, .3)) }); if (Math.random() < .03) { const sp = V3(q.x + rnd(-6, 10), rnd(1, 5), q.z + rnd(-8, 4)); for (let i = 0; i < 10; i++) puff(sp, { spark: true, c: 0xffc070, life: .4, s0: .05, s1: .02, o: 1, g: 9, v: V3(rnd(-3, 3), rnd(0, 3), rnd(-3, 3)) }); } });
  const cols = [0xc0392b, 0x2471a3, 0xd4ac0d, 0x1e8449, 0x7d3c98, 0xca6f1e]; const box = (x, z, y, yaw, c) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; G.scene.add(g); const m = MS({ color: c, metalness: .5, roughness: .6 });
    const b = mesh(boxGeo(6, 2, 2.4), m, [0, 1, 0], g); for (let k = -2.7; k <= 2.7; k += .45) mesh(boxGeo(.08, 1.9, 2.45), m, [k, 1, 0], g); mesh(boxGeo(.05, 1.8, 2.2), darkM, [3.01, 1, 0], g); g.updateMatrixWorld(true); solid(b, 'metal'); };
  box(q.x + 14, q.z + 12, 0, 0, cols[0]); box(q.x + 14, q.z + 12, 2, .1, cols[1]); box(q.x + 6, q.z + 16, 0, PI / 2, cols[2]); box(q.x + 22, q.z - 2, 0, PI / 2, cols[3]); box(q.x + 22, q.z - 2, 2, PI / 2 + .1, cols[4]); box(q.x - 12, q.z + 14, 0, .3, cols[5]); box(q.x + 3, q.z - 20, 0, -.2, cols[1]);
  for (let i = 0; i < 9; i++) { const x = q.x + rnd(-24, 24), z = q.z + rnd(-24, 24); if (Math.hypot(x - q.x, z - q.z) > q.r - 3 || Math.hypot(x - q.x - 4, z - q.z + 4) < 12) continue; const pile = new T.Group(); pile.position.set(x, 0, z); G.scene.add(pile);
    for (let k = 0; k < 6; k++) mesh(pick([boxGeo(rnd(.4, 1.4), rnd(.2, .6), rnd(.4, 1.2)), new T.CylinderGeometry(rnd(.2, .5), rnd(.2, .5), rnd(.5, 1.5), 8)]), pick([rust, hullM, darkM]), [rnd(-.8, .8), rnd(.1, .7), rnd(-.8, .8)], pile, { r: [rnd(0, PI), rnd(0, PI), rnd(0, PI)] }); } }
// 🏛️ W — Ancient Ruins: a rune obelisk, a stepped pyramid, broken colonnade, arches
function ruins(q) { const st = MS({ color: 0x5a5648, roughness: .95, flatShading: true }), st2 = MS({ color: 0x46433a, roughness: 1, flatShading: true }), rune = MS({ color: 0x1a2a10, emissive: 0x9cff6a, emissiveIntensity: 1.8 });
  const ob = new T.Group(); ob.position.set(q.x - 14, 0, q.z - 8); G.scene.add(ob); const o1 = mesh(new T.CylinderGeometry(1.3, 2.4, 28, 4), st, [0, 14, 0], ob, { r: [0, PI / 4, 0] }); mesh(new T.ConeGeometry(1.35, 3, 4), rune, [0, 29.5, 0], ob, { r: [0, PI / 4, 0] });
  for (let i = 0; i < 9; i++) [0, 1, 2, 3].forEach(f => { const a = f * PI / 2, rr = 2.3 - i * .1; mesh(boxGeo(.9, .5, .05), rune, [Math.sin(a) * rr * .72, 3 + i * 2.6, Math.cos(a) * rr * .72], ob, { r: [-.04, a, 0], cast: false }); });
  ob.updateMatrixWorld(true); solid(o1, 'metal'); beam(q.x - 14, 31, q.z - 8, 0x9cff6a, 140, .35); const L = new T.PointLight(0x9cff6a, 2.2, 40, 2); L.position.set(q.x - 14, 6, q.z - 8); G.scene.add(L);
  // stepped pyramid (mantle up the tiers) with a shard on top
  [[12, 1.2], [8.4, 2.4], [5, 3.6]].forEach(([w, h]) => { const b = mesh(boxGeo(w, h, w), st2, [q.x, h / 2, q.z], null); solid(b, 'metal'); mesh(boxGeo(w + .1, .12, w + .1), rune, [q.x, h - .02, q.z], null, { cast: false, s: [1, .3, 1] }); });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = q.x + Math.cos(a) * 21, z = q.z + Math.sin(a) * 21, h = i % 3 === 1 ? rnd(1.2, 3) : 6; const c = mesh(new T.CylinderGeometry(.7, .8, h, 10), st, [x, h / 2, z], null); solid(c, 'metal');
    if (h === 6 && i % 2 === 0) { const n2 = (i + 2) % 12, a2 = n2 / 12 * TAU; mesh(boxGeo(1.4, .8, 11.2), st, [(x + q.x + Math.cos(a2) * 21) / 2, 6.4, (z + q.z + Math.sin(a2) * 21) / 2], null, { r: [0, -(a + a2) / 2, 0] }); } else if (h < 6) mesh(new T.CylinderGeometry(.7, .7, 1.2, 10), st, [x + 1.2, .35, z + .6], null, { r: [PI / 2, rnd(0, PI), 0] }); }
  for (let i = 0; i < 14; i++) { const x = q.x + rnd(-24, 24), z = q.z + rnd(-24, 24); if (Math.hypot(x - q.x, z - q.z) > q.r - 2 || Math.hypot(x - q.x, z - q.z) < 9) continue; mesh(new T.DodecahedronGeometry(rnd(.3, .8), 0), st2, [x, .2, z], null, { r: [rnd(0, PI), rnd(0, PI), 0] }); } }
// 🌋 S — Lava Forge: a smokestack forge tower, lava pools that burn, embers
function lavaForge(q) { const iron = MS({ color: 0x2a2724, metalness: .7, roughness: .55 }), lavaM = MS({ color: 0x3a0800, emissive: 0xff4a10, emissiveIntensity: 2.2, roughness: .6 });
  const tw = new T.Group(); tw.position.set(q.x + 10, 0, q.z + 10); G.scene.add(tw); const c1 = mesh(new T.CylinderGeometry(3.2, 5, 30, 16), iron, [0, 15, 0], tw); mesh(new T.TorusGeometry(3.4, .3, 8, 20), lavaM, [0, 29.8, 0], tw, { r: [PI / 2, 0, 0], cast: false });
  [6, 14, 22].forEach(y => mesh(new T.TorusGeometry(5 - y * .055, .22, 6, 24), iron, [0, y, 0], tw, { r: [PI / 2, 0, 0] })); const mouth = mesh(boxGeo(3, 2.6, .3), lavaM, [0, 1.6, 4.75], tw, { cast: false });
  tw.updateMatrixWorld(true); solid(c1, 'metal'); const L = new T.PointLight(0xff5a1a, 3, 45, 2); L.position.set(q.x + 10, 4, q.z + 16); G.scene.add(L); wideFx(mouth, (o2, t) => { o2.material.emissiveIntensity = 1.8 + Math.sin(t * 3) * .5 + Math.random() * .3; L.intensity = 2.6 + Math.sin(t * 3) * .6; });
  const top = V3(q.x + 10, 30.5, q.z + 10); wideFx(null, () => { if (Math.random() < .25) puff(top.clone().add(V3(rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5))), { c: 0x1a1414, life: 4, s0: 1.5, s1: 7, o: .4, v: V3(rnd(-.5, .5) + .6, 3, rnd(-.5, .5)) }); if (Math.random() < .4) puff(V3(q.x + rnd(-20, 20), .2, q.z + rnd(-20, 20)), { spark: true, c: 0xff8a3a, life: 1.6, s0: .05, s1: .02, o: 1, g: -1.2, v: V3(rnd(-.3, .3), rnd(1, 2.5), rnd(-.3, .3)) }); });
  [[-10, -6, 5], [6, -12, 3.5], [-14, 12, 4], [14, 0, 2.6]].forEach(([dx, dz, r]) => { const geo = new T.CircleGeometry(r, 28); geo.rotateX(-PI / 2); const p2 = mesh(geo, lavaM.clone(), [q.x + dx, .02, q.z + dz], null, { cast: false });
    mesh(new T.TorusGeometry(r, .25, 6, 28), iron, [q.x + dx, .05, q.z + dz], null, { r: [PI / 2, 0, 0], cast: false }); G.lava.push({ x: q.x + dx, z: q.z + dz, r: r - .2 }); const ph = rnd(0, TAU); wideFx(p2, (o2, t) => o2.material.emissiveIntensity = 2 + Math.sin(t * 1.3 + ph) * .5); });
  [[-4, 6], [4, 4]].forEach(([dx, dz]) => { const g = new T.Group(); g.position.set(q.x + dx, 0, q.z + dz); G.scene.add(g); mesh(boxGeo(.6, .7, .5), iron, [0, .35, 0], g); const a = mesh(boxGeo(1.4, .35, .55), iron, [0, .85, 0], g); mesh(new T.ConeGeometry(.27, .6, 4), iron, [.95, .85, 0], g, { r: [0, 0, -PI / 2] }); g.updateMatrixWorld(true); solid(a, 'metal'); }); }
// 📡 far out — the Sky Beacon: a lattice tower with a light beam into the sky
function skyBeacon(q) { const fr = MS({ color: 0x23272e, metalness: .85, roughness: .35 }), glow = new T.MeshBasicMaterial({ color: 0x37e6ff }); const g = new T.Group(); g.position.set(q.x, 0, q.z - 4); G.scene.add(g);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => mesh(new T.CylinderGeometry(.18, .3, 34, 6), fr, [a * 1.6, 17, b * 1.6], g, { r: [-b * .05, 0, a * .05] }));
  for (let y = 3; y < 34; y += 3.4) { mesh(boxGeo(3.6 - y * .03, .12, .12), fr, [0, y, 1.6 - y * .015], g); mesh(boxGeo(3.6 - y * .03, .12, .12), fr, [0, y, -1.6 + y * .015], g); mesh(boxGeo(.12, .12, 3.6 - y * .03), fr, [1.6 - y * .015, y, 0], g); mesh(boxGeo(.12, .12, 3.6 - y * .03), fr, [-1.6 + y * .015, y, 0], g); }
  const lamp = mesh(new T.SphereGeometry(1, 16, 12), glow, [0, 35, 0], g, { cast: false }); const sp = new T.Group(); sp.position.set(0, 35, 0); g.add(sp); mesh(new T.ConeGeometry(4, 40, 16, 1, true), ADD(0x9fe8ff, .1), [0, 0, -20], sp, { r: [-PI / 2, 0, 0], cast: false });
  wideFx(sp, (o2, t) => o2.rotation.y = t * .6); wideFx(lamp, (o2, t) => o2.scale.setScalar(1 + Math.sin(t * 4) * .15)); beam(q.x, 36, q.z - 4, 0x37e6ff, 600, .8);
  const cb = new T.Mesh(boxGeo(3.6, 34, 3.6)); cb.position.set(q.x, 17, q.z - 4); solid(cb); }
// 🤫
function duckKing(x, z) { const d = new T.Group(); d.position.set(x, 0, z); G.scene.add(d); const y = MS({ color: 0xffd21a, roughness: .35 }), gold = MS({ color: 0xffcf3a, metalness: 1, roughness: .2 });
  mesh(G.geo.sph, y, [0, 1.2, 0], d, { s: [1.6, 1.2, 2] }); mesh(G.geo.sph, y, [0, 2.6, .9], d, { s: [.9, .9, .9] }); mesh(new T.ConeGeometry(.35, .8, 8), MS({ color: 0xff7a1a }), [0, 2.5, 1.9], d, { r: [PI / 2, 0, 0] });
  [-1, 1].forEach(s2 => mesh(G.geo.sph, MS({ color: 0x111111 }), [s2 * .4, 2.85, 1.6], d, { s: [.12, .14, .08] })); const cr = mesh(new T.CylinderGeometry(.55, .45, .5, 5, 1, true), gold, [0, 3.65, .9], d); for (let i = 0; i < 5; i++) mesh(new T.ConeGeometry(.12, .35, 4), gold, [Math.cos(i / 5 * TAU) * .5, 4.05, .9 + Math.sin(i / 5 * TAU) * .5], d);
  wideFx(d, (o2, t) => o2.rotation.y = Math.sin(t * .5) * .4); void cr; G.duckK = { x, z, got: false }; }
function wideTick(dt) { if (!G.zones || !G.pads) return; const pl = G.pl, t = G.t; G.wideFx.forEach(F => F.f(F.o, t));
  // zone banner
  const zq = zoneAt(pl.p.x, pl.p.z); if (zq && zq.name && zq !== G.wideZ && pl.onG) { G.wideZ = zq; hudToast('🗺️ ' + zq.name); AU.chime(); }
  if (pl.onG && zq && !pl.dead) { G.safeT = (G.safeT || 0) - dt; if (G.safeT <= 0) { G.safeT = .5; const E = zoneEdge(pl.p.x, pl.p.z); void E; G.safeP = (G.safeP || V3()).copy(pl.p); if (zq.r) G.safeP.lerp(V3(zq.x, 0, zq.z), .15); else { G.safeP.x = clamp(pl.p.x, zq.x - zq.hx + 1.5, zq.x + zq.hx - 1.5); G.safeP.z = clamp(pl.p.z, zq.z - zq.hz + 1.5, zq.z + zq.hz - 1.5); } } }
  // jump pads
  G.pads.forEach(P => { P.cd -= dt; P.ring.position.y = .15 + Math.sin(t * 4) * .03; P.core.material.opacity = (P.col ? .45 : .2) + Math.sin(t * 6) * .1; if (P.col) P.col.material.opacity = .06 + Math.sin(t * 3) * .03;
    if (P.cd <= 0 && pl.onG && !pl.dead && pl.p.y < .4 && Math.hypot(pl.p.x - P.x, pl.p.z - P.z) < 1.15) { P.cd = 1; const T2 = 2 * P.vy / 16.5; pl.v.set((P.tx - pl.p.x) / T2, P.vy, (P.tz - pl.p.z) / T2); pl.p.y += .05; pl.onG = false; pl.launch = true; pl.slide = 0;
      L.tone('sine', 180, 900, .35, .25, { wet: .3 }); burst(.3, .2, { bp: 500, bp1: 2500, q: 2, wet: .3 }); G.shake = Math.max(G.shake, .3); for (let i = 0; i < 16; i++) puff(V3(P.x, .2, P.z), { spark: true, c: 0x7cff6a, life: .5, s0: .06, s1: .02, o: 1, g: 4, v: V3(rnd(-2, 2), rnd(2, 5), rnd(-2, 2)) }); if (P.vy > 20) hudToast('🚀 WHEEEEE'); } });
  // 💎 shards
  G.shards.forEach(S => { if (S.got) return; S.m.rotation.y += dt * 2; S.g.position.y = S.y0 + Math.sin(t * 2 + S.y0) * .15; S.halo.lookAt(G.cam.position);
    if (S.g.position.distanceTo(V3(pl.p.x, pl.p.y + 1, pl.p.z)) < 1.3) { S.got = true; S.g.visible = false; const n = G.shards.filter(x => x.got).length; AU.pickup ? AU.pickup() : AU.chime(); gainXP(5); buzz(30);
      for (let i = 0; i < 14; i++) puff(S.g.position, { spark: true, c: 0xd46bff, life: .5, s0: .06, s1: .02, o: 1, g: 2, v: V3(rnd(-2, 2), rnd(0, 3), rnd(-2, 2)) }); if (n === G.shards.length) { gainXP(150); hudToast('💎 ALL 12 SHARDS! +150 XP'); AU.win && AU.win(); } else hudToast(`💎 crystal shard ${n}/${G.shards.length}`); } });
  // 🔥 lava burns
  if (pl.onG && !pl.dead && pl.p.y < .3) { const lv = G.lava.find(P => Math.hypot(pl.p.x - P.x, pl.p.z - P.z) < P.r); if (lv) { G.burnT = (G.burnT || 0) - dt; if (G.burnT <= 0) { G.burnT = .4; hurtPlayer(7, null, 'lava'); burst(.3, .2, { hp: 1500, wet: .1 }); if (!G.lavaTip) { G.lavaTip = 1; hudToast('🔥 THE LAVA IS HOT (who knew)'); } } } }
  // 🤫
  const K = G.duckK; if (K && !K.got && Math.hypot(pl.p.x - K.x, pl.p.z - K.z) < 3.5) { K.got = true; gainXP(100); AU.squawk(); AU.win && AU.win(); hudToast('👑🦆 YOU FOUND THE DUCK KING · +100 XP'); }
  // 🧭 compass
  const U = G.ui; if (U.comp && (G.compT = (G.compT || 0) - dt) <= 0) { G.compT = .05; const W2 = U.comp.clientWidth / 2;
    G.compass.forEach((m, i) => { const b = U.compB[i], dx = m[2] - pl.p.x, dz = m[3] - pl.p.z, rel = ((Math.atan2(-dx, -dz) - pl.yaw + PI) % TAU + TAU) % TAU - PI; const on = Math.abs(rel) < 1.4; b.style.opacity = on ? 1 - Math.abs(rel) / 1.6 : 0;
      b.style.transform = `translateX(${(-rel / 1.4 * W2).toFixed(1)}px)`; if (m[1]) b.lastChild.textContent = Math.round(Math.hypot(dx, dz)) + 'm'; }); } }

/* ================= 18 · MOVES 2: 🏃 vault / hurdle, 🧗 block grip + corners + leap, 🧟 grab follows aim, 💥 slam 2.0 ================= */
AU.vault = () => { AU.jump(); burst(.25, .22, { lp: 2600, lp1: 500, wet: .05, when: .05 }); L.tone('sine', 160, 90, .06, .14, { wet: 0, when: .12 }); };
// 🏃 sprinting + SPACE at something low and thin = hurdle it and keep your speed
function vaultPlan(pl, fwd, b, h) { if (G.grab || pl.crouch) return null; let ent = -1, ex = -1;
  for (let d = .1; d <= 2.8; d += .05) { const x = pl.p.x + fwd.x * d, z = pl.p.z + fwd.z * d, ins = x > b.min.x - .02 && x < b.max.x + .02 && z > b.min.z - .02 && z < b.max.z + .02; if (ins && ent < 0) ent = d; if (!ins && ent >= 0) { ex = d; break; } }
  if (ent < 0 || ex < 0 || ex - ent > 1.9) return null;
  const Lp = V3(pl.p.x + fwd.x * (ex + .75), 0, pl.p.z + fwd.z * (ex + .75)), gy = groundAt(Lp.x, Lp.z, pl.p.y + .35);
  if (!isFinite(gy) || gy < pl.p.y - .9 || gy > pl.p.y + .35) return null;
  for (const o of G.sol) if (Lp.x > o.min.x - .3 && Lp.x < o.max.x + .3 && Lp.z > o.min.z - .3 && Lp.z < o.max.z + .3 && o.max.y > gy + .3 && o.min.y < gy + 1.7) return null;
  const mx = pl.p.x + fwd.x * (ent + ex) / 2, mz = pl.p.z + fwd.z * (ent + ex) / 2;
  for (const o of G.sol) if (o !== b && mx > o.min.x && mx < o.max.x && mz > o.min.z && mz < o.max.z && o.min.y < b.max.y + 1.5 && o.max.y > b.max.y + .2) return null;
  Lp.y = gy; const sp = Math.max(6.2, Math.hypot(pl.v.x, pl.v.z));
  return { t: 0, dur: clamp((ex + .75) / sp * 1.25, .36, .62), a: pl.p.clone(), b: Lp, h, vault: { top: b.max.y + .32, sp, f: V3(fwd.x, 0, fwd.z).normalize(), side: Math.random() < .5 ? -1 : 1 } }; }
function vaultTick(pl, dt) { const M = pl.mantle, V = M.vault; M.t += dt; const k = clamp(M.t / M.dur, 0, 1);
  const arc = Math.pow(Math.sin(k * PI), .6) * Math.max(0, V.top - Math.max(M.a.y, M.b.y));
  pl.p.set(lerp(M.a.x, M.b.x, k), lerp(M.a.y, M.b.y, k) + arc, lerp(M.a.z, M.b.z, k)); pl.v.set(0, 0, 0); pl.onG = false;
  G.camRoll = (G.camRoll || 0) + (V.side * .17 * Math.sin(k * PI) - (G.camRoll || 0)) * Math.min(1, dt * 20);
  if (k >= 1) { pl.mantle = null; pl.p.copy(M.b); pl.onG = true; pl.mantleCd = .25; pl.land = .05; pl.v.x = V.f.x * V.sp; pl.v.z = V.f.z * V.sp; AU.step(false, 1);
    for (let i = 0; i < 4; i++) puff(V3(pl.p.x + rnd(-.3, .3), pl.p.y + .05, pl.p.z + rnd(-.3, .3)), { c: 0x8a96a3, life: .7, s0: .2, s1: .7, o: .3, v: V3(V.f.x * 1.5, .3, V.f.z * 1.5) }); } }
// 🐒 chain vaults / leaps / corner swings for a parkour combo
function pkCombo(n) { const t = G.t; G.pk = G.pk && t - G.pk.t < 2.6 ? { n: G.pk.n + 1, t } : { n: 1, t }; G.stats.pk = (G.stats.pk || 0) + 1;
  if (G.pk.n >= 2) { hudToast(`${n} · PARKOUR ×${G.pk.n}`); gainXP(3 * G.pk.n, 'parkour'); if (G.pk.n % 5 === 0) { AU.chime(); hudToast('🐒 PARKOUR MONKEY ×' + G.pk.n); } } }
// 🧗 grab the top edge of tall blocks, shimmy around their corners
function tryHangBox(pl, fwd) { if (pl.hangCd > 0 || pl.v.y > .5 || pl.v.y < -9 || pl.mantle || pl.hang || G.grab) return false;
  for (const b of G.sol) { const top = b.max.y, dy = top - pl.p.y; if (dy < 1.0 || dy > 2.4 || b.max.y - b.min.y < 1.5) continue;
    const cx = clamp(pl.p.x, b.min.x, b.max.x), cz = clamp(pl.p.z, b.min.z, b.max.z), dx = pl.p.x - cx, dz = pl.p.z - cz, d = Math.hypot(dx, dz); if (d > .62 || d < 1e-3) continue;
    if (-(dx * fwd.x + dz * fwd.z) / d < .3) continue;
    const n = Math.abs(dx) > Math.abs(dz) ? V3(Math.sign(dx), 0, 0) : V3(0, 0, Math.sign(dz)), c = V3(Math.abs(n.x) ? (n.x > 0 ? b.max.x : b.min.x) : cx, 0, Math.abs(n.z) ? (n.z > 0 ? b.max.z : b.min.z) : cz);
    if (G.sol.some(o => o !== b && c.x - n.x * .3 > o.min.x && c.x - n.x * .3 < o.max.x && c.z - n.z * .3 > o.min.z && c.z - n.z * .3 < o.max.z && o.min.y <= top + .1 && o.max.y > top + .3)) continue;
    pl.hang = { c, n, t: 0, y: top, box: b }; pl.v.set(0, 0, 0); AU.grabLedge(); G.shake = Math.max(G.shake, .25); buzz(30);
    if (!G.hangTip) { G.hangTip = 1; hudToast('🧗 LEDGE GRAB · W/SPACE climb · A/D shimmy · SPACE+A/D/S or look away = LEAP · S drop'); } return true; }
  return false; }
function hangBoxMove(H, mv) { const b = H.box, tan = V3(-H.n.z, 0, H.n.x); if (H.yawT !== undefined) { const pl = G.pl; pl.yaw = lerpAngle(pl.yaw, H.yawT, .18); if (Math.abs(Math.atan2(Math.sin(H.yawT - pl.yaw), Math.cos(H.yawT - pl.yaw))) < .02) H.yawT = undefined; return; } H.c.addScaledVector(tan, mv);
  const ax = Math.abs(H.n.x) > .5 ? 'z' : 'x', lo = b.min[ax], hi = b.max[ax], v = H.c[ax];
  if (v > hi + .05 || v < lo - .05) { const sg = v > hi ? 1 : -1; H.c[ax] = sg > 0 ? hi : lo; H.n.set(ax === 'x' ? sg : 0, 0, ax === 'z' ? sg : 0); H.yawT = Math.atan2(H.n.x, H.n.z); AU.grabLedge(); G.camRoll = (G.camRoll || 0) + sg * .08; pkCombo('🔄 CORNER'); } }
function hangTop(H) { if (!H.box) return V3(H.c.x - H.n.x * .55, 0, H.c.z - H.n.z * .55); const b = H.box, f = (v, lo, hi) => hi - lo < .5 ? (lo + hi) / 2 : clamp(v, lo + .25, hi - .25);
  return V3(f(H.c.x - H.n.x * .55, b.min.x, b.max.x), H.y, f(H.c.z - H.n.z * .55, b.min.z, b.max.z)); }
// 🐸 leap off a ledge: sideways along it, straight back, or wherever you look
function hangLeap(pl, H, fwd, right, s) { const tan = V3(-H.n.z, 0, H.n.x), sd = Math.sign(right.dot(tan) * s) || 0;
  const dir = sd ? tan.clone().multiplyScalar(sd).addScaledVector(H.n, .1).normalize() : fwd.dot(H.n) > .35 ? V3(fwd.x, 0, fwd.z).normalize() : H.n.clone();
  pl.hang = null; pl.hangCd = .4; pl.p.addScaledVector(H.n, .12); pl.v.set(dir.x * 5.6, 6.8, dir.z * 5.6); pl.onG = false; AU.vault(); G.shake = Math.max(G.shake, .2); G.camRoll = (G.camRoll || 0) - sd * .12; buzz(25);
  pkCombo(sd ? '🐸 SIDE LEAP' : '🐸 LEAP'); }
// 🧟 the zombie you're holding swings with your aim (his back/body follows where you look)
function grabAim(Gb, z, pl, dt) { Gb.yl = Gb.yl === undefined ? z.yaw : lerpAngle(Gb.yl, z.yaw, dt * 6); const lag = clamp(Math.atan2(Math.sin(z.yaw - Gb.yl), Math.cos(z.yaw - Gb.yl)), -.6, .6);
  Gb.lag = lag; z.g.rotation.order = 'YXZ'; z.g.rotation.set(-clamp(pl.pitch, -1, .7) * .55, Gb.yl, -lag * .5); }
function grabLean(Gb, z) { const l = Gb.lag || 0; z.spine.rotation.y += l * .7; z.body.rotation.z += l * .25; [z.lL, z.lR].forEach((L2, i) => { L2.hip.rotation.x += Math.abs(l) * .5; L2.hip.rotation.z += -l * .3; }); }
// 💥 the slam: you drive down hard, the impact rocks the whole platform
function slamFall(Gb, pl, dt) { if (pl.onG) return; pl.v.y = Math.max(-24, pl.v.y - 16 * dt); Gb.maxV = Math.max(Gb.maxV || 0, -pl.v.y); Gb.fall = (Gb.fall || 0) + dt;
  G.fovAdd = (G.fovAdd || 0) + Math.min(14, Gb.fall * 35); G.shake = Math.max(G.shake, .12); if (!Gb.wh) { Gb.wh = 1; AU.whoosh(G.cam.position); }
  if (Math.random() < .6) { const c = G.cam.position; puff(V3(c.x + rnd(-1.5, 1.5), c.y - rnd(0, 1.5), c.z + rnd(-1.5, 1.5)), { spark: true, c: 0xcfefff, life: .25, s0: .03, s1: .01, o: .8, v: V3(0, 14, 0) }); } }
function slamBoom(p, z, Gb) { const pw = clamp(((Gb && Gb.maxV) || 8) / 11, .75, 1.6), pl = G.pl;
  G.shake = 1.3 * pw; G.slowmo = .45; G.camKick -= .1 * pw; pl.land = .22; G.camRoll = (Math.random() < .5 ? -1 : 1) * .1 * pw; buzz(160); if (G.vr) { vrPulse('right', 1, 160); vrPulse('left', 1, 160); }
  L.tone('sine', 55, 22, .9, .9 * Math.min(1, pw), { wet: .15 }); AU.thud(p, .8);
  const ring = new T.Mesh(new T.RingGeometry(.7, 1, 48), new T.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  ring.rotation.x = -PI / 2; ring.position.set(p.x, p.y + .06, p.z); G.scene.add(ring); (G.mfx || (G.mfx = [])).push({ m: ring, t: 0, life: .55, s: 6.5 * pw });
  for (let i = 0; i < 22; i++) { const a = rnd(0, TAU), v = rnd(3, 7) * pw; puff(p.clone().setY(p.y + .1), { spark: i % 2 === 0, c: i % 2 ? 0x6a6f78 : 0xffd9a0, life: rnd(.5, 1.1), s0: rnd(.06, .15), s1: .02, o: 1, g: 14, v: V3(Math.cos(a) * v * .5, rnd(4, 8), Math.sin(a) * v * .5) }); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; puff(p.clone().setY(p.y + .2), { c: 0x9aa4ae, life: 1.3, s0: .4, s1: 1.6, o: .4, v: V3(Math.cos(a) * 7 * pw, .5, Math.sin(a) * 7 * pw) }); }
  let n = 0; G.zombies.forEach(o => { if (o === z || o.dead || o.rag || o.grabbed) return; const dx = o.g.position.x - p.x, dz = o.g.position.z - p.z, d = Math.hypot(dx, dz); if (d > 5 * pw || Math.abs(o.g.position.y - p.y) > 2) return;
    const dir = V3(dx / (d || 1), .35, dz / (d || 1)); n++; o.dorm = false; if (d < 2.6 * pw && !o.boss) { o.hp -= 20; startRag(o, dir, .8 * pw); o.downT = 2.5; } else { o.stun = Math.max(o.stun || 0, 1.2); o.kb.set(dir.x * 5, 0, dir.z * 5); } });
  if (n) { hudToast('💥 SHOCKWAVE ×' + n); gainXP(4 * n, 'shockwave'); } }
function moveFxTick(dt) { const A = G.mfx; if (!A) return; for (let i = A.length - 1; i >= 0; i--) { const f = A[i]; f.t += dt; const k = f.t / f.life;
  if (k >= 1) { G.scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); A.splice(i, 1); continue; } f.m.scale.setScalar(1 + (1 - Math.pow(1 - k, 3)) * f.s); f.m.material.opacity = .8 * Math.pow(1 - k, 1.5); } }

/* ================= 19 · 📱 THE TABLET (J): pocket → static tablet → fills the screen → ARMORY UI ================= */
const TAB_CSS = `.g1 .tab{position:absolute;inset:0;z-index:9;display:none;overflow:hidden;background:#020818;color:#fff;opacity:0;transition:opacity .3s;cursor:default}
.g1 .tab.on{display:block}.g1 .tab.vis{opacity:1}
.g1 .tab .tgrid{position:absolute;inset:-80px;background-image:linear-gradient(rgba(55,230,255,.38) 1.5px,transparent 1.5px),linear-gradient(90deg,rgba(55,230,255,.38) 1.5px,transparent 1.5px);background-size:56px 56px;filter:blur(1.6px);animation:tgr 5s linear infinite;-webkit-mask-image:radial-gradient(ellipse at 50% 45%,#000 20%,transparent 78%);mask-image:radial-gradient(ellipse at 50% 45%,#000 20%,transparent 78%)}
@keyframes tgr{to{transform:translate(56px,56px)}}
.g1 .tab .tglow{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,rgba(30,120,200,.25),transparent 65%),linear-gradient(180deg,rgba(2,8,24,0) 60%,rgba(2,8,24,.9))}
.g1 .tab canvas.tst{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;opacity:1;transition:opacity .45s;pointer-events:none}
.g1 .tab .tin{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:16px}
.g1 .tab .thead{position:absolute;top:14px;left:20px;right:20px;display:flex;justify-content:space-between;font-size:13px;letter-spacing:.18em;color:rgba(255,255,255,.75)}
.g1 .tab .thead b{color:#37e6ff;font-weight:600}
.g1 .tab .tboot{font-size:12px;letter-spacing:.12em;color:rgba(55,230,255,.85);min-height:16px}
.g1 .tab h1{margin:0;font-size:54px;letter-spacing:.22em;font-weight:700;text-shadow:0 0 24px rgba(55,230,255,.55)}
.g1 .tab .tbtns{display:flex;gap:20px;flex-wrap:wrap;justify-content:center}
.g1 .tab .tbtns button{width:210px;height:190px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(2,10,30,.55);border:2px solid #fff;border-radius:14px;color:#fff;font-family:inherit;cursor:pointer;transition:transform .15s,box-shadow .15s,background .15s}
.g1 .tab .tbtns button:hover{transform:translateY(-4px);background:rgba(55,230,255,.12);box-shadow:0 0 0 1px #37e6ff,0 0 26px rgba(55,230,255,.45)}
.g1 .tab .tbtns svg{width:64px;height:64px;stroke:#fff;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.g1 .tab .tbtns b{font-size:22px;letter-spacing:.2em}.g1 .tab .tbtns i{font-style:normal;font-size:11px;letter-spacing:.14em;color:rgba(255,255,255,.6)}
.g1 .tab .tfoot{position:absolute;bottom:16px;font-size:12px;letter-spacing:.2em;color:rgba(255,255,255,.55)}
.g1 .tab .tfoot span{border:1.5px solid rgba(255,255,255,.7);border-radius:4px;padding:1px 6px;margin:0 4px;color:#fff}
.g1 .tab .tpg{display:none;flex-direction:column;align-items:center;gap:16px}.g1 .tab.pg .tpg{display:flex}.g1 .tab.pg .tmain{display:none}
.g1 .tab .tmain{display:flex;flex-direction:column;align-items:center;gap:18px}
.g1 .tab .tpg .tbox{width:min(560px,86vw);height:220px;border:2px dashed rgba(255,255,255,.55);border-radius:14px;display:flex;align-items:center;justify-content:center;letter-spacing:.16em;color:rgba(255,255,255,.7);font-size:14px}
.g1 .tab .tback{background:transparent;border:2px solid #fff;border-radius:10px;color:#fff;font-family:inherit;font-size:14px;letter-spacing:.2em;padding:9px 22px;cursor:pointer}
.g1 .tab .tback:hover{background:rgba(55,230,255,.15);box-shadow:0 0 18px rgba(55,230,255,.4)}
@media (max-height:520px){.g1 .tab h1{font-size:34px}.g1 .tab .tbtns button{width:150px;height:130px}.g1 .tab .tbtns svg{width:42px;height:42px}.g1 .tab .tbtns b{font-size:16px}}`;
const TAB_IC = {
  guns: '<svg viewBox="0 0 64 64"><path d="M8 22h40l4 4h4v8H40l-3 4h-7l-2 14H18l4-18H8z"/><path d="M30 34v4"/><circle cx="46" cy="18" r="2"/></svg>',
  upgrades: '<svg viewBox="0 0 64 64"><path d="M32 8l14 14h-8v14H26V22h-8z"/><path d="M14 46h36M18 54h28"/></svg>',
  passives: '<svg viewBox="0 0 64 64"><path d="M32 6l20 8v16c0 14-9 22-20 28C21 52 12 44 12 30V14z"/><path d="M24 31l6 6 11-12"/></svg>' };
function tabInit() { if (!document.getElementById('g1tab')) { const s = document.createElement('style'); s.id = 'g1tab'; s.textContent = TAB_CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'tab';
  el.innerHTML = `<div class="tgrid"></div><div class="tglow"></div><div class="tin"><div class="thead"><span><b>⬡ VIPER</b> OS</span><span class="tclk"></span></div>
    <div class="tmain"><div class="tboot"></div><h1>ARMORY</h1><div class="tbtns">${['guns', 'upgrades', 'passives'].map(k => `<button type="button" data-t="${k}">${TAB_IC[k]}<b>${k.toUpperCase()}</b><i>${{ guns: 'YOUR ARSENAL', upgrades: 'MAKE IT HURT', passives: 'ALWAYS ON' }[k]}</i></button>`).join('')}</div></div>
    <div class="tpg"><h1 class="tpt"></h1><div class="tbox">🔒 COMING SOON</div><button type="button" class="tback">◀ BACK</button></div>
    <div class="tfoot"><span>J</span> / <span>ESC</span> CLOSE</div></div><canvas class="tst" width="160" height="90"></canvas>`;
  G.ui.el.appendChild(el); const st = el.querySelector('canvas.tst');
  el.querySelectorAll('.tbtns button').forEach(b => { b.onmouseenter = () => AU.tick ? AU.tick() : L.tone('sine', 1400, 1400, .03, .05, { wet: 0 }); b.onclick = () => { tabBeep(); el.querySelector('.tpt').textContent = b.dataset.t.toUpperCase(); tabPage(b.dataset.t); el.classList.add('pg'); }; });
  el.querySelector('.tback').onclick = () => { tabBeep(); el.classList.remove('pg'); };
  // the tablet you hold (viewmodel scene)
  const g = new T.Group(), body = MS({ color: 0x1b1f26, metalness: .6, roughness: .4 }), cv = document.createElement('canvas'); cv.width = 160; cv.height = 100; const tx = new T.CanvasTexture(cv);
  mesh(boxGeo(.34, .225, .014), body, [0, 0, 0], g); mesh(boxGeo(.344, .229, .006), MS({ color: 0x0b0d10, roughness: .3 }), [0, 0, .006], g);
  const scr = mesh(new T.PlaneGeometry(.318, .2), new T.MeshBasicMaterial({ map: tx, toneMapped: false }), [0, 0, .0095], g); mesh(new T.CylinderGeometry(.004, .004, .002, 10), MS({ color: 0x050505 }), [0, .107, .0092], g, { r: [PI / 2, 0, 0] });
  [-1, 1].forEach(s => { const h = mesh(G.geo.sph, MS({ map: G.X.fabric.map, color: 0x3a3c38, roughness: .9 }), [s * .158, -.055, -.02], g); h.scale.set(.026, .048, .016); h.userData.hand = 1; const th = mesh(G.geo.sph, h.material, [s * .152, -.04, .011], g); th.scale.set(.009, .024, .006); th.rotation.z = s * .5; th.userData.hand = 1; });
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } }); g.visible = false; G.vmScene.add(g);
  G.tab = { el, st, stx: st.getContext('2d'), g, cv, cx: cv.getContext('2d'), tx, st0: 'off', t: 0, k: 0 }; }
function tabBeep() { L.tone('sine', 1320, 1320, .05, .08, { wet: .05 }); L.tone('sine', 1980, 1980, .05, .05, { wet: .05, when: .05 }); }
function tabNoise(c, w, h) { const d = c.createImageData(w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const v = Math.random() * 255 | 0, b = Math.random() < .5; a[i] = v * .55; a[i + 1] = v * (b ? .9 : .8); a[i + 2] = v; a[i + 3] = 255; } c.putImageData(d, 0, 0);
  if (Math.random() < .04) { c.font = '28px serif'; c.fillText('🐔', rnd(10, w - 40), rnd(30, h - 5)); } }
function tabCanOpen() { const pl = G.pl; return G.locked && !pl.dead && !G.grab && !pl.hang && !pl.mantle && !G.reloading && !G.vr && !(G.lv && G.lv.st !== 'play' && G.lv.st !== 'brief'); }
function tabOpen() { const B = G.tab; if (!B || B.st0 !== 'off' || !tabCanOpen()) return; B.st0 = 'opening'; B.t = 0; G.trigHeld = false; G.adsHeld = false; AU.whoosh(G.cam.position); L.tone('square', 90, 60, .12, .04, { wet: .1, when: .25 }); }
function tabClose() { const B = G.tab; if (!B || B.st0 !== 'on') return; B.st0 = 'closing'; B.t = 0; tabBeep(); B.el.classList.remove('vis'); setTimeout(() => G && G.tab && G.tab.st0 !== 'on' && (G.tab.el.classList.remove('on', 'pg')), 300); lock(); }
function tabKey(e) { const B = G.tab; if (!B) return false; if (B.st0 === 'on' && (e.code === 'KeyJ' || e.code === 'Escape')) { if (e.code === 'Escape' && B.el.classList.contains('pg')) { B.el.classList.remove('pg'); tabBeep(); return true; } tabClose(); return true; }
  if (e.code === 'KeyJ' && B.st0 === 'off') { tabOpen(); return true; } return B.st0 !== 'off'; }
function tabTick(dt) { const B = G.tab; if (!B) return; B.t += dt; const sm = x => x * x * (3 - 2 * x);
  if (B.st0 === 'opening') { B.k = Math.min(1, B.t / .3); tabNoise(B.cx, 160, 100); B.tx.needsUpdate = true;
    if (B.t >= 1.05) { B.st0 = 'on'; B.g.visible = false; B.el.classList.add('on'); B.el.offsetWidth; B.el.classList.add('vis'); B.st.style.opacity = 1; tabNoise(B.stx, 160, 90); B.boot = 0; B.el.querySelector('.tboot').textContent = '';
      setTimeout(() => G && G.tab && (G.tab.st.style.opacity = 0), 120); unlock(); L.tone('sine', 660, 990, .12, .08, { wet: .1 }); } }
  else if (B.st0 === 'on') { if (B.st.style.opacity !== '0') { tabNoise(B.stx, 160, 90); }
    const msg = '> booting ARMORY.exe … ok   🔋 69%'; if (B.boot < msg.length) { B.boot += dt * 38; B.el.querySelector('.tboot').textContent = msg.slice(0, B.boot | 0); }
    const d = new Date(); B.el.querySelector('.tclk').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  else if (B.st0 === 'closing') { B.k = Math.max(0, 1 - B.t / .45); if (B.t > .45) { B.st0 = 'off'; B.k = 0; } }
  // tablet pose: rises from your pocket, then pulls up to fill the screen
  const g = B.g, o = B.st0 === 'opening' ? B.t : B.st0 === 'closing' ? 1 - B.t / .45 * .6 : 0; g.visible = B.st0 === 'opening' || (B.st0 === 'closing' && B.t < .4);
  if (g.visible) { const up = sm(clamp((o - .2) / .4, 0, 1)), pull = sm(clamp((o - .62) / .38, 0, 1));
    g.position.set(lerp(.12, 0, up), lerp(-.42, -.015, up), lerp(-.4, -.33, up) + pull * .23); g.rotation.set(lerp(-1.2, 0, up) + Math.sin(o * 9) * .02 * (1 - pull), lerp(.4, 0, up), lerp(.3, 0, up)); g.children.forEach(c => { if (c.userData.hand) c.visible = pull < .3; }); } }
function tabVm() { const B = G.tab; if (!B || !B.k) return; const k = B.k * B.k * (3 - 2 * B.k); G.vm.position.y -= k * .45; G.vm.position.x += k * .08; G.vm.rotation.x -= k * .9; }

/* ================= 20 · ⬆️ UPGRADES: LOOSE BULLET (end of every reload → a bullet pops out and hunts the nearest zombie) ================= */
const UPG = [{ id: 'loose', name: 'LOOSE BULLET', desc: 'Every reload, one bullet pops out at the end and homes in on the nearest zombie.',
  ic: '<svg viewBox="0 0 64 64"><path d="M26 50V24c0-8 3-14 6-18 3 4 6 10 6 18v26z"/><path d="M24 50h16v6H24zM26 30h12"/><path d="M46 14c4 2 7 6 8 10M50 8c6 3 9 8 10 14" opacity=".7"/></svg>' }];
let UP = (() => { try { return JSON.parse(localStorage.getItem('boomrange.remake.upg')) || { eq: {} }; } catch (_) { return { eq: {} }; } })();
const saveUP = () => { try { localStorage.setItem('boomrange.remake.upg', JSON.stringify(UP)); } catch (_) {} };
const upOn = id => !!UP.eq[id];
const UPG_CSS = `.g1 .tab .tbox.cards{border:none;height:auto;gap:18px;flex-wrap:wrap}
.g1 .tab .ucard{width:250px;padding:18px 16px;border:2px solid #fff;border-radius:14px;background:rgba(2,10,30,.6);display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;letter-spacing:.06em;color:#fff;transition:box-shadow .2s}
.g1 .tab .ucard.on{box-shadow:0 0 0 1px #37e6ff,0 0 28px rgba(55,230,255,.45)}
.g1 .tab .ucard svg{width:56px;height:56px;stroke:#fff;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.g1 .tab .ucard.on svg{stroke:#37e6ff}
.g1 .tab .ucard b{font-size:18px;letter-spacing:.18em}.g1 .tab .ucard p{margin:0;font-size:12px;line-height:1.45;color:rgba(255,255,255,.72);letter-spacing:.04em}
.g1 .tab .ucard button{margin-top:6px;background:transparent;border:2px solid #fff;border-radius:9px;color:#fff;font-family:inherit;font-size:13px;letter-spacing:.2em;padding:7px 18px;cursor:pointer}
.g1 .tab .ucard.on button{background:#37e6ff;border-color:#37e6ff;color:#021025;font-weight:700}
.g1 .tab .ucard .ust{font-size:11px;letter-spacing:.16em;color:rgba(55,230,255,.9)}
.g1 .tab .ulock{width:250px;border:2px dashed rgba(255,255,255,.35);border-radius:14px;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.45);font-size:12px;letter-spacing:.18em;min-height:200px}`;
function tabPage(t) { const B = G.tab, box = B.el.querySelector('.tbox'); if (!document.getElementById('g1upg')) { const s = document.createElement('style'); s.id = 'g1upg'; s.textContent = UPG_CSS; document.head.appendChild(s); }
  if (t !== 'upgrades') { box.className = 'tbox'; box.innerHTML = '🔒 COMING SOON'; return; }
  box.className = 'tbox cards'; box.innerHTML = UPG.map(u => `<div class="ucard${upOn(u.id) ? ' on' : ''}" data-u="${u.id}">${u.ic}<b>${u.name}</b><p>${u.desc}</p><span class="ust">${upOn(u.id) ? '● ACTIVE' : '○ OFF'}</span><button type="button">${upOn(u.id) ? 'EQUIPPED' : 'EQUIP'}</button></div>`).join('') + '<div class="ulock">🔒 MORE SOON</div>';
  box.querySelectorAll('.ucard button').forEach(b => b.onclick = () => { const id = b.parentNode.dataset.u; UP.eq[id] = !UP.eq[id]; saveUP(); if (UP.eq[id]) { L.tone('sine', 660, 1320, .15, .1, { wet: .1 }); L.tone('sine', 1320, 1980, .12, .06, { wet: .1, when: .08 }); } else tabBeep(); tabPage('upgrades'); }); }
// 🎯 the loose bullet itself
function looseBullet() { const cam = G.vr ? G.aim : G.cam; cam.updateMatrixWorld();
  if (!G.lbM) { G.lbM = { brass: MS({ color: 0xd9a441, metalness: 1, roughness: .25, emissive: 0x3a2200 }), tip: MS({ color: 0xb87333, metalness: 1, roughness: .3, emissive: 0x2a1200 }) }; G.lbs = []; }
  const g = new T.Group(); mesh(new T.CylinderGeometry(.03, .03, .1, 12), G.lbM.brass, [0, -.02, 0], g); mesh(new T.ConeGeometry(.03, .07, 12), G.lbM.tip, [0, .065, 0], g); g.scale.setScalar(.85);
  const p = cam.localToWorld(V3(.16, -.12, -.45)); g.position.copy(p); G.scene.add(g);
  const up = V3(0, 1, 0), r = V3(1, 0, 0).applyQuaternion(cam.quaternion), f = V3(0, 0, -1).applyQuaternion(cam.quaternion);
  G.lbs.push({ g, v: up.multiplyScalar(4.2).addScaledVector(r, 1.4).addScaledVector(f, 1.2), t: 0, z: null, part: null, lost: Math.random() < .05 });
  L.tone('triangle', 1800, 2600, .08, .05, { wet: .1 }); L.tone('sine', 3200, 3200, .05, .03, { wet: .2, when: .03 }); hudToast('🎯 LOOSE BULLET!'); }
function lbTarget(p) { let best = null, bd = 60; G.zombies.forEach(z => { if (z.dead || z.fin) return; const d = z.g.position.distanceTo(p); if (d < bd) { bd = d; best = z; } }); return best; }
function lbTick(dt) { const A = G.lbs; if (!A || !A.length) return;
  for (let i = A.length - 1; i >= 0; i--) { const B = A[i]; B.t += dt; const g = B.g;
    if (B.t < .28 || B.lost) { // pops out spinning
      B.v.y -= 9 * dt; g.position.addScaledVector(B.v, dt); g.rotation.x += dt * 22; g.rotation.z += dt * 9;
      if (B.lost && B.t > 1.2) { hudToast('🫠 the loose bullet got lost'); AU.casing ? AU.casing() : 0; G.scene.remove(g); A.splice(i, 1); } continue; }
    if (!B.z || B.z.dead) { B.z = lbTarget(g.position); B.part = B.z ? (Math.random() < .35 && !B.z.parts.head.gone ? 'head' : 'torso') : null; if (B.z && B.t < .32) { L.tone('sine', 500, 1400, .5, .035, { wet: .3 }); } }
    if (!B.z || B.t > 6) { B.v.y -= 9 * dt; g.position.addScaledVector(B.v, dt); g.rotation.x += dt * 10; if (g.position.y < -30 || B.t > 6) { G.scene.remove(g); A.splice(i, 1); } continue; }
    const P = B.z.parts[B.part] && !B.z.parts[B.part].gone ? B.z.parts[B.part] : B.z.parts.torso, tp = P.grp.getWorldPosition(V3()), to = tp.clone().sub(g.position), d = to.length();
    const sp = Math.min(48, 10 + (B.t - .28) * 60), want = to.normalize().multiplyScalar(sp); B.v.lerp(want, Math.min(1, dt * (4 + B.t * 6)));
    g.position.addScaledVector(B.v, dt); g.quaternion.setFromUnitVectors(V3(0, 1, 0), B.v.clone().normalize());
    if (Math.random() < .9) puff(g.position.clone(), { spark: true, c: 0xffc04a, life: .22, s0: .09, s1: .01, o: 1, v: V3() });
    if (d < .35) { const dir = B.v.clone().normalize(), dmg = GL().dmg * 1.6, was = B.z.dead; G.stats.hits++; zHit(B.z, P === B.z.parts[B.part] ? B.part : 'torso', tp, dir.clone().negate(), dir, dmg);
      puff(tp, { spark: true, c: 0xffd27a, life: .3, s0: .4, s1: .05, o: 1, v: V3() }); AU.flesh ? AU.flesh(tp, false) : 0; buzz(20);
      if (!was && B.z.dead) { hudToast('🎯 LOOSE BULLET got ' + B.z.name + '!'); gainXP(5, 'loose'); } drawBoard(); G.scene.remove(g); A.splice(i, 1); } } }

/* ================= 21 · ⬆️ upgrade 2: BEEP BEEP BOOM (headshots don't kill → 3 quick red beeps → 0.2 s → the head explodes) ================= */
UPG.push({ id: 'fuse', name: 'BEEP BEEP BOOM', desc: "Headshots don't kill. They plant a fuse: 3 quick red beeps, then 0.2 s later the head blows up and hits zombies nearby.",
  ic: '<svg viewBox="0 0 64 64"><circle cx="30" cy="36" r="16"/><path d="M40 24l6-6"/><path d="M46 18c2-4 6-4 8-2M50 10l1 4M56 14l-4 1"/><circle cx="24" cy="34" r="2"/><circle cx="36" cy="34" r="2"/></svg>' });
const FUSE_B = [0, .12, .24], FUSE_BOOM = .24 + .2;
function fuseArm(z, dir) { if (z.fuse) return; if (!G.fuseM) G.fuseM = new T.MeshBasicMaterial({ color: 0xff1a1a, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false });
  const gl = new T.Mesh(G.geo.sph, G.fuseM); gl.scale.setScalar(.16); gl.position.set(0, .1, 0); gl.visible = false; z.head.add(gl);
  z.fuse = { t: 0, b: 0, dir: dir.clone(), gl }; z.stun = Math.max(z.stun || 0, .5); hitmarker(false, true); }
function fuseTick(dt) { G.zombies.slice().forEach(z => { const F = z.fuse; if (!F) return; F.t += dt;
    if (F.b < 3 && F.t >= FUSE_B[F.b]) { F.b++; F.flash = .06; const hp = z.head.getWorldPosition(V3()), v = AU.vol(hp), pn = AU.pan(hp); L.tone('square', 2300, 2300, .055, .09 * v, { wet: .05, pan: pn }); L.tone('sine', 4600, 4600, .04, .03 * v, { wet: 0, pan: pn }); }
    F.flash -= dt; F.gl.visible = F.flash > 0 || F.t > FUSE_B[2] + .05; F.gl.scale.setScalar(.16 + Math.max(0, F.t - FUSE_B[2]) * .9);
    // 😱 they know.
    if (!z.dead && !z.rag && z.aL) { [z.aL, z.aR].forEach((a, i) => { const s = i ? 1 : -1; a.sho.rotation.set(-2.7 + Math.sin(F.t * 40) * .08, 0, s * .45); a.elb.rotation.set(-1.7, 0, 0); }); }
    if (F.t >= FUSE_BOOM) { z.fuse = null; if (F.gl.parent) F.gl.parent.remove(F.gl); if (!G.zombies.includes(z)) return; const hp = z.head.getWorldPosition(V3());
      if (!z.dead && !z.parts.head.gone) { boomHead(z, hp, F.dir); hudToast(pick(['💣 BEEP BEEP BOOM', '💣 ' + z.name + ' heard the beeps', '💣 tick… tick… KABOOM'])); }
      else { AU.slam(hp); for (let i = 0; i < 10; i++) puff(hp, { spark: true, c: 0xff5a2a, life: .4, s0: .06, s1: .02, o: 1, g: 8, v: V3(rnd(-5, 5), rnd(0, 5), rnd(-5, 5)) }); }
      G.shake = Math.max(G.shake, .35); buzz(40); drawBoard(); } }); }

/* ================= 11 · post: motion blur ================= */
function blurInit() { const r = G.r, Rt = r.capabilities.isWebGL2 && T.WebGLMultisampleRenderTarget ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget;
  G.rt = new Rt(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, encoding: T.sRGBEncoding }); if (G.rt.samples !== undefined) G.rt.samples = 4; G.rt.texture.encoding = T.sRGBEncoding;
  G.post = new T.Scene(); G.postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  G.postM = new T.ShaderMaterial({ uniforms: { tex: { value: G.rt.texture }, vel: { value: new T.Vector2() }, rad: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tex; uniform vec2 vel; uniform float rad; varying vec2 vUv;
      void main(){ vec4 c = vec4(0.); vec2 d = vUv - .5; for (int i = 0; i < 12; i++) { float k = float(i) / 11. - .5; c += texture2D(tex, clamp(vUv + vel * k - d * rad * (k + .5), .001, .999)); } gl_FragColor = c / 12.; }` });
  G.post.add(new T.Mesh(new T.PlaneGeometry(2, 2), G.postM)); G.blurA = { y: 0, p: 0, v: new T.Vector2(), r: 0 }; }
function blurAmount(dt) { const B = G.blurA, pl = G.pl, cam = G.cam; let dy = ((pl.yaw - B.y + PI) % TAU + TAU) % TAU - PI, dp = pl.pitch - B.p; B.y = pl.yaw; B.p = pl.pitch; if (dt <= 0) return 0;
  const sh = 1 / 60 * .7, hf = 2 * Math.atan(Math.tan(cam.fov * PI / 360) * cam.aspect), vf = cam.fov * PI / 180;
  const tx = clamp(dy / dt * sh / hf, -.06, .06), ty = clamp(dp / dt * sh / vf, -.06, .06); B.v.x = lerp(B.v.x, tx, .5); B.v.y = lerp(B.v.y, ty, .5);
  const sp = Math.hypot(pl.v.x, pl.v.z), rt = (pl.slide > 0 ? .035 : pl.sprint ? .012 : 0) + (!pl.onG && pl.v.y < -8 ? clamp(-pl.v.y * .0015, 0, .04) : 0) + (sp > 7.5 ? .004 : 0); B.r = lerp(B.r, rt, Math.min(1, dt * 8));
  return Math.max(Math.hypot(B.v.x, B.v.y), B.r); }

/* ================= 12 · loop + lifecycle ================= */
function applyQuality() { if (!G) return; const r = G.r; r.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.ultra ? 2 : 1)); const s = Q.ultra ? 4096 : 2048;
  if (G.sun.shadow.mapSize.x !== s) { G.sun.shadow.mapSize.set(s, s); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } } resize(); }
function resize() { if (!G) return; const W = window.innerWidth, H = window.innerHeight; G.W = W; G.H = H; G.r.setSize(W, H, false); G.cam.aspect = W / H; G.cam.updateProjectionMatrix(); G.vmCam.aspect = W / H; G.vmCam.updateProjectionMatrix();
  if (G.rt) { const sz = G.r.getDrawingBufferSize(new T.Vector2()); G.rt.setSize(sz.x, sz.y); } }
function lock() { if (G.touch) { G.tLock = true; onLockChange(); return; } try { const p = G.ui.cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
function onLockChange() { if (!G) return; G.locked = G.touch ? !!G.tLock : document.pointerLockElement === G.ui.cv; if (G.touch && G.tt) { G.tt.joy = null; G.tt.look.clear(); } G.ui.click.classList.remove('on'); G.ui.pause.classList.toggle('on', !G.locked && !G.pl.dead && !overlayUp() && !(G.lv && G.lv.st === 'won')); if (G.locked && G.lv) lvBegin(); if (!G.locked) { G.adsHeld = false; G.trigHeld = false; if (G.grab) releaseGrab(); for (const k in G.keys) G.keys[k] = false; } }
function key(e) {
  if (!G) return; const down = e.type === 'keydown'; if (['Space', 'Tab', 'KeyC', 'ControlLeft'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault();
  if (down && !e.repeat) G.press[e.code] = true; if (e.type === 'keydown' || e.type === 'keyup') G.keys[e.code] = down;
  if (!down || e.repeat) return;
  if (tabKey(e)) return;
  if (e.code === 'Escape' && !G.locked && G.ui.pause.classList.contains('on')) { lock(); return; }
  if (G.ui.lvsel.classList.contains('on')) { G.cheat = ((G.cheat || '') + (e.key || '').toUpperCase()).slice(-4); if (G.cheat === 'GARY' && LP.u < 6) { LP.u = 6; saveLP(); lvSelDraw(); AU.squawk(); AU.chime(); hudToast('🐔 Gary pulled some strings… everything unlocked'); } if (e.code === 'Escape') lvSelBack(); return; }
  if (G.ui.win.classList.contains('on')) return;
  if (G.pl.dead && G.lost && (e.code === 'Space' || e.code === 'Enter')) { if (G.lv) { lvGo(G.lv.n); return; } respawn(); lock(); return; }
  if (!G.locked || G.pl.dead) return;
  if (e.code === 'KeyR') reload();
  if (e.code === 'KeyF' && !G.reloading) G.insp = G.insp > 0 ? 0 : 3.2;
  if (e.code === 'KeyZ' && !G.lv) spawnZombie();
  if (e.code === 'KeyE' && G.nearConsole && !(G.fistT < .62)) { G.fistT = 0; G.fistHit = false; G.fistN = e.shiftKey ? 5 : 1; AU.whoosh(G.cam.position); }
}
function ptr(e) {
  if (!G) return; if (e.target && e.target.closest && e.target.closest('.over button,.over input,.vrbtn')) return;
  if (G.touch) { if (e.type === 'pointerdown' && !G.locked && !G.pl.dead && !overlayUp()) lock(); if (e.type === 'contextmenu' || e.type === 'touchmove') e.preventDefault && e.cancelable && e.preventDefault(); return; }
  if (e.type === 'mousemove' && G.locked) { if (G.pl.dead) return; const k = .0021 * Q.sens * (1 - G.ads * .4); G.pl.yaw -= e.movementX * k; G.pl.pitch = clamp(G.pl.pitch - e.movementY * k, -1.52, 1.52); G.sway.x += e.movementX * .00012; G.sway.y += e.movementY * .00012; return; }
  if (e.type === 'mousedown') { if (!G.locked) { if (!G.pl.dead && !overlayUp()) lock(); return; } if (e.button === 0) { G.trigger0 = true; G.trigHeld = true; fire(); } if (e.button === 2 && !tryGrab()) G.adsHeld = true; }
  if (e.type === 'mouseup') { if (e.button === 0) G.trigHeld = false; if (e.button === 2) { G.adsHeld = false; if (G.grab) releaseGrab(); } }
  if (e.type === 'contextmenu') e.preventDefault();
}
function frame(ts) {
  if (!G) return; if (!G.vr) G.raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (ts - (G.last || ts)) / 1000); G.last = ts; tabTick(dt); if (G.lv && !G.locked && !G.pl.dead && G.lv.st !== 'won') { render(0); return; } logic(dt); render(dt);
}
function render(dt) { const r = G.r; if (G.vr) { r.autoClear = true; r.setRenderTarget(null); r.render(G.scene, G.xrCam); return; } const amt = blurAmount(dt); r.autoClear = false;
  if (Q.blur && G.rt && amt > .0015 && !G.pl.dead) { G.postM.uniforms.vel.value.copy(G.blurA.v); G.postM.uniforms.rad.value = G.blurA.r;
    r.setRenderTarget(G.rt); r.clear(); r.render(G.scene, G.cam); r.setRenderTarget(null); r.clear(); r.render(G.post, G.postCam); }
  else { r.setRenderTarget(null); r.clear(); r.render(G.scene, G.cam); }
  r.clearDepth(); r.render(G.vmScene, G.vmCam); }
function logic(dt) {
  if (G.slowmo > 0) { G.slowmo -= dt; dt *= .35; } G.t += dt; const t = G.t;
  if (G.touch) touchTick(); if (G.vr) vrTick(dt); if (G.trigHeld && GL().auto && G.ammo > 0) fire(); xpTick(dt); laserTick();
  playerTick(dt); grabTick(dt, t); if (G.pl.dead) deathTick(dt); cameraTick(dt); vmTick(dt); tabVm(); if (G.vr) { vrVm(); vrPanelTick(dt); } reloadTick(dt); bulletsTick(dt);
  if (!G.pl.dead && G.pl.regenT !== undefined) { G.pl.regenT -= dt; if (G.pl.regenT <= 0) G.pl.hp = Math.min(100, G.pl.hp + dt * 14); }
  G.zombies.slice().forEach(z => zTick(z, dt, t)); gibTick(dt); zapTick(dt); wideTick(dt); moveFxTick(dt); lbTick(dt); fuseTick(dt); G.dummies.forEach(d => dummyTick(d, dt, t));
  G.plates.forEach(p => { p.v += (-30 * p.a - 1.2 * p.v) * dt; p.a += p.v * dt; p.hinge.rotation.x = p.a; });
  garyTick(dt, t);
  if (G.portal) { const P = G.portal; P.disc.rotation.z -= dt * 2.5; P.disc2.rotation.z += dt * 4; P.runes.rotation.z += dt * .4; P.flash = Math.max(0, (P.flash || 0) - dt * 1.5); P.light.intensity = 2.2 + Math.sin(t * 5) * .4 + P.flash * 8; P.disc.scale.setScalar(1 + P.flash * .25); }
  G.isles.forEach(I => { I.g.position.y = I.y0 + Math.sin(t * .3 + I.ph) * 1.2; I.g.rotation.y += dt * .01; I.peb.forEach(p => p.g.rotation.y += p.w * dt); });
  if (G.dust) G.dust.rotation.y += dt * .004; bloodTick(dt); sprTick(dt); casTick(dt); wmagTick(dt); voidCalls(dt);
  if (G.btnK > 0) { G.btnK = Math.max(0, G.btnK - dt * 4); G.btn.position.y = 1.03 - G.btnK * .025; }
  G.smoke.forEach(s => { s.userData.t = (s.userData.t + dt * .02) % 1; const k = s.userData.t; s.position.set(-140 + k * 30, 30 + k * 50, -230 + k * 5); s.scale.setScalar(8 + k * 30); s.material.opacity = .45 * Math.sin(k * PI); });
  G.embers.forEach(e => { const u = e.userData; u.t = (u.t + dt * .12) % 1; e.position.set(-140 + Math.cos(u.a) * u.r * (1 + u.t * 2), 30 + u.t * u.h, -230 + Math.sin(u.a) * u.r * (1 + u.t * 2)); e.scale.setScalar(1.6 * (1 - u.t)); e.material.opacity = Math.sin(u.t * PI); });
  G.thr.forEach(th => { const f = .85 + Math.sin(t * 31 + th.ph) * .08 + Math.random() * .08; th.f1.scale.set(f, f * (1 + Math.sin(t * 7 + th.ph) * .05), f); th.f2.scale.setScalar(f); });
  G.beacons.forEach((b, i) => { b.visible = ((t * 1.2 + i * .25) % 1) < .45; });
  if (G.boardFx) { G.boardFx.m.opacity = .85 + Math.sin(t * 17) * .04 + (Math.random() < .015 ? -.4 : 0); G.boardFx.fan.material.opacity = .28 + Math.sin(t * 9) * .05; }
  if (G.neb) G.neb.material.uniforms.t.value = t; if (G.home) { G.home.pl.rotation.y += dt * .004; G.home.clouds.rotation.y += dt * .006; } if (G.br) { G.br.pl.rotation.y += dt * .01; G.br.ring.rotation.z += dt * .005; }
  if (G.duck) G.duck.rotation.y = Math.sin(t * .8) * .4;
  const sp = G.pl.p, ts2 = 90 / G.sun.shadow.mapSize.x * 2; G.sun.target.position.set(Math.round(sp.x / ts2) * ts2, 0, Math.round(sp.z / ts2) * ts2); G.sun.position.copy(G.sun.target.position).addScaledVector(G.sunDir, 120);
  if (G.lv) lvTick(dt);
  hudTick(dt);
}
/* ================= 12 · LEVELS 1–5 — the campaign ================= */
const LKEY = 'boomrange.remake.levels';
const LP = (() => { try { return Object.assign({ u: 1, best: {} }, JSON.parse(localStorage.getItem(LKEY) || '{}')); } catch (_) { return { u: 1, best: {} }; } })();
const saveLP = () => { try { localStorage.setItem(LKEY, JSON.stringify(LP)); } catch (_) {} };
const LVL = [
  { name: 'TRAINING GROUND', sub: 'free play · dummies, plates, the portal console', icon: '🎯' },
  { name: 'WAKE-UP CALL', sub: 'Gary shows you the ropes', obj: 'Shoot the targets · stop the zombies · climb the tower', par: 150, icon: '🐔', build: l1Build, tick: l1Tick },
  { name: 'CRYSTAL RUN', sub: 'grab 6 void crystals while the rifts leak', obj: 'Collect all 6 void crystals — some are up high', par: 150, icon: '💎', build: l2Build, tick: l2Tick },
  { name: 'HOLD THE LINE', sub: 'protect Gary\'s generator for 90 s', obj: 'Keep the zombies off the generator for 90 seconds', par: 0, icon: '⚡', build: l3Build, tick: l3Tick },
  { name: 'LIGHTS OUT', sub: 'the power\'s out — and they\'re in here with you', obj: 'Find the 3 fuse boxes in the dark · hold [E] to restore power', par: 170, icon: '🔦', build: l4Build, tick: l4Tick },
  { name: 'THE BIG ONE', sub: 'something BIG is coming through', obj: 'Take down BIG GREG', par: 200, icon: '👹', build: l5Build, tick: l5Tick },
];
AU.radio = () => { L.tone('square', 1900, 1700, .035, .025, { wet: 0 }); burst(.06, .05, { bp: 2400, q: 2, wet: 0 }); };
AU.win = () => { [[523, 0], [659, .12], [784, .24], [1047, .38]].forEach(([f, w]) => { L.tone('triangle', f, f, .45, .11, { when: w, wet: .4 }); L.tone('sine', f / 2, f / 2, .5, .06, { when: w, wet: .3 }); });
  [1047, 1319, 1568].forEach(f => L.tone('triangle', f, f, 1.4, .07, { when: .6, wet: .6, a: .02 })); L.tone('sine', 262, 262, 1.6, .1, { when: .6, wet: .5 }); };
AU.pickup = p => { [1318, 1760, 2637].forEach((f, i) => L.tone('sine', f, f * 1.01, .35, .08, { when: i * .05, wet: .5 })); burst(.25, .08, { hp: 4000, wet: .6 }); };
AU.power = () => { L.tone('sawtooth', 60, 240, 1.1, .08, { wet: .3 }); L.tone('sine', 120, 480, 1.1, .1, { wet: .2 }); burst(.05, .5, { lp: 2500, drive: 4, wet: .1, when: 1.05 }); L.tone('sine', 70, 40, .5, .6, { wet: .2, when: 1.05 }); };
AU.alarm = () => { L.tone('square', 880, 660, .18, .04, { wet: .2 }); L.tone('square', 880, 660, .18, .04, { wet: .2, when: .22 }); };
AU.roar = p => { const v = 1.2 * AU.vol(p), pn = AU.pan(p); voice(1.6, .5 * v, 95, 55, [[380, 5, 1], [800, 6, .7], [1500, 8, .3]], { pan: pn, wet: .5, a: .08 }); burst(1.4, .35 * v, { lp: 900, lp1: 200, drive: 6, pan: pn, wet: .4 }); L.tone('sine', 55, 35, 1.5, .5 * v, { wet: .2 }); };
AU.stomp = p => { const v = AU.vol(p) * 1.4; L.tone('sine', 70, 30, .35, .8 * v, { wet: .1 }); burst(.2, .5 * v, { lp: 400, lp1: 80, wet: .15 }); };

/* ---- Gary on the radio: subtitles held long enough to read (138 wpm) ---- */
function say(...lines) { lines.forEach(s => G.sayQ.push(s)); }
function sayTick(dt) { const U = G.ui; if (G.pl.dead) { U.sub.style.opacity = 0; return; } if (G.sayT > 0) { G.sayT -= dt; if (G.sayT <= 0) U.sub.style.opacity = 0; return; }
  if (G.sayGap > 0) { G.sayGap -= dt; return; } const s = G.sayQ.shift(); if (!s) return;
  U.sub.innerHTML = '<b>🐔 GARY</b>' + s; U.sub.style.opacity = 1; G.sayT = Math.max(2.4, s.split(/\s+/).length * 60 / 138 + 1.4); G.sayGap = .25; AU.radio(); if (Math.random() < .6) AU.squawk(); }

/* ---- rifts: little red tears in space that zombies stumble out of ---- */
function rift(x, z) { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); G.scene.add(g); const R = { g, x, z, k: 0, open: false, flash: 0 };
  const inner = new T.Group(); inner.scale.setScalar(.001); g.add(inner); R.inner = inner;
  mesh(new T.TorusGeometry(1.15, .09, 10, 48), MS({ color: 0x2a0806, emissive: 0xff2a1a, emissiveIntensity: 2, metalness: .4, roughness: .3 }), [0, 1.35, 0], inner, { cast: false });
  if (!G.swirlT) { const sw = cnv(128, 128), sg = sw.getContext('2d'); sg.translate(64, 64); for (let i = 0; i < 60; i++) { sg.rotate(.35); const gr = sg.createLinearGradient(0, 0, 60, 0); gr.addColorStop(0, 'rgba(255,80,40,0)'); gr.addColorStop(.5, 'rgba(255,60,30,.3)'); gr.addColorStop(1, 'rgba(120,0,0,0)'); sg.strokeStyle = gr; sg.lineWidth = 3; sg.beginPath(); sg.arc(0, 0, 10 + i * .8, 0, 1.2); sg.stroke(); }
    G.swirlT = mkTex(sw); G.swirlT.wrapS = G.swirlT.wrapT = T.ClampToEdgeWrapping; }
  mesh(new T.CircleGeometry(1.08, 36), new T.MeshBasicMaterial({ color: 0x120202, side: T.DoubleSide }), [0, 1.35, -.02], inner, { cast: false });
  R.disc = mesh(new T.CircleGeometry(1.1, 36), new T.MeshBasicMaterial({ map: G.swirlT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), [0, 1.35, 0], inner, { cast: false });
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; mesh(new T.ConeGeometry(.07, rnd(.3, .6), 5), MS({ color: 0x1a0404, emissive: 0xff3020, emissiveIntensity: 1.2 }), [Math.cos(a) * 1.3, 1.35 + Math.sin(a) * 1.3, 0], inner, { r: [0, 0, a - PI / 2], cast: false }); }
  R.floor = mesh(new T.RingGeometry(.6, 1.5, 40), ADD(0xff2a1a, .0), [0, .02, .8], g, { r: [-PI / 2, 0, 0], cast: false });
  R.light = new T.PointLight(0xff3020, 0, 12, 2); R.light.position.set(0, 1.4, .8); g.add(R.light); G.lv.rifts.push(R); return R; }
function riftTick(R, dt) { R.k += ((R.open ? 1 : 0) - R.k) * Math.min(1, dt * (R.open ? 2.2 : 3.5)); const k = R.k, e = k * k * (3 - 2 * k);
  R.inner.scale.setScalar(Math.max(.001, e * (1 + R.flash * .25))); R.inner.visible = k > .01; R.disc.rotation.z -= dt * 3; R.flash = Math.max(0, R.flash - dt * 1.6); if (R.open && k > .9 && Math.random() < dt * .7) { const A = V3(R.x, 1.35, R.z), a = rnd(0, TAU); zap(A, V3(R.x + Math.cos(a) * 1.3, 1.35 + Math.sin(a) * 1.2, R.z + rnd(-.4, .4)), { c: 0xff7a5a }); AU.zap(A); }
  R.light.intensity = (1.6 + Math.sin(G.t * 6 + R.x) * .3 + R.flash * 5) * e; R.floor.material.opacity = .35 * e + R.flash * .3; }
function riftOpen(R) { if (R.open) return; R.open = true; AU.portal(); for (let i = 0; i < 16; i++) puff(V3(R.x, rnd(.4, 2.4), R.z), { c: 0xff3020, life: 1, s0: .3, s1: 1.6, o: .55, v: V3(rnd(-1.5, 1.5), rnd(0, 1.5), rnd(-1.5, 1.5)) }); }
function lvAlive() { return G.zombies.filter(z => !z.dead && !z.boss).length; }
function lvSpawn(R, o = {}) { if (!R || !R.open || lvAlive() >= (o.cap || 10)) return null; const f = V3(-R.x, 0, -R.z).normalize();
  const z = spawnZombie(V3(R.x + f.x * .8 + rnd(-.3, .3), 0, R.z + f.z * .8 + rnd(-.3, .3))); if (!z) return null;
  if (o.runner !== undefined) { z.runner = o.runner; z.speed = z.runner ? rnd(2.8, 3.4) : rnd(1.05, 1.5); } z.yaw = Math.atan2(f.x, f.z); z.g.rotation.y = z.yaw;
  R.flash = 1; AU.groan(z.g.position); burst(.4, .12, { bp: 400, bp1: 1600, q: 2, wet: .5, pan: AU.pan(z.g.position) });
  for (let i = 0; i < 8; i++) puff(V3(R.x, rnd(.4, 2.2), R.z), { c: 0xff3020, life: .8, s0: .3, s1: 1.2, o: .5, v: V3(f.x * 2 + rnd(-1, 1), rnd(0, 1), f.z * 2 + rnd(-1, 1)) });
  if (G.lv.eyes) z.meshes.forEach(m => { if (m.material === G.zp.eye) m.material = G.lv.eyes; }); return z; }

/* ---- shared level helpers ---- */
function setObj(title, text, k, boss) { G.lv.obj = { title, text, k, boss }; }
function objDraw() { const o = G.lv.obj, U = G.ui; if (!o || G.pl.dead) { U.obj.classList.remove('on'); return; } U.obj.classList.add('on'); U.obj.classList.toggle('boss', !!o.boss);
  const h = `<small>${o.title}</small><span>${o.text}</span>` + (o.k == null ? '' : `<i><b style="transform:scaleX(${clamp(o.k, 0, 1).toFixed(3)})"></b></i>`); if (U.obj._h !== h) { U.obj.innerHTML = h; U.obj._h = h; } }
function lvTitle() { return `LEVEL ${G.lv.n} · ${LVL[G.lv.n].name}`; }
function gary(x, z, r = 1.5) { const R = G.gary; if (!R) return; R.x = R.tx = x; R.z = R.tz = z; R.home = { x, z, r }; R.mode = 'idle'; R.mt = 1; }
function beam(x, y, z, col, h = 40, r = .2) { return mesh(new T.CylinderGeometry(r, r, h, 12, 1, true), ADD(col, .13), [x, y + h / 2, z], null, { cast: false }); }
function killAll() { G.zombies.forEach(z => { if (!z.dead && !z.boss) zKill(z, V3(rnd(-1, 1), 0, rnd(-1, 1)).normalize(), false, null, 2); }); }
function lvBuild(n) { G.lv = { n, t: 0, pt: 0, st: 'brief', rifts: [], step: 0, k0: 0, obj: null, spT: 2 }; G.sayQ = []; G.sayT = 0; G.sayGap = 0; G.pl.p.set(0, 0, 17.2); LVL[n].build(G.lv); setObj(lvTitle(), LVL[n].obj); }
function lvBegin() { const lv = G.lv; if (!lv || lv.st !== 'brief') return; lv.st = 'play'; lv.k0 = G.stats.kills; if (lv.begin) lv.begin(lv); }
function lvTick(dt) { const lv = G.lv; lv.t += dt; if (lv.st === 'play') lv.pt += dt; sayTick(dt); lv.rifts.forEach(R => riftTick(R, dt));
  if (lv.st === 'play') LVL[lv.n].tick(lv, dt); if (lv.anim) lv.anim(lv, dt);
  if (lv.st === 'won') { lv.wonT += dt; if (lv.wonT > 2.6 && !lv.shown) { lv.shown = true; showWin(); } }
  objDraw(); }
function lvWin(line) { const lv = G.lv; if (lv.st !== 'play') return; lv.st = 'won'; lv.wonT = 0; G.slowmo = Math.max(G.slowmo, 1.2); AU.win(); killAll(); lv.rifts.forEach(R => R.open = false); if (line) say(line);
  const S = G.stats, acc = S.shots ? S.hits / S.shots : 0, n = lv.n, D = LVL[n];
  const st = [true, n === 3 ? lv.gen.hp >= 50 : lv.pt <= D.par, acc >= .45]; lv.stars = st.filter(Boolean).length; lv.acc = acc;
  const B = LP.best[n] || {}; LP.best[n] = { s: Math.max(B.s || 0, lv.stars), t: Math.min(B.t || 1e9, lv.pt) }; LP.u = Math.max(LP.u, n + 1); saveLP(); gainXP(n === 5 ? 200 : 50);
  setObj(lvTitle(), '✅ COMPLETE', 1); }
function fmtT(s) { s = Math.round(s); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); }
function showWin() { const lv = G.lv, U = G.ui, S = G.stats, n = lv.n, D = LVL[n];
  const grade = lv.stars === 3 ? (S.heads >= 8 ? ['A+', 'BAWK-TASTIC! 🐔✨'] : ['A', 'egg-cellent work']) : lv.stars === 2 ? ['B', 'decent… for a human'] : ['C', 'chicken scratch 🐾 (but you made it)'];
  U.wh.textContent = `LEVEL ${n} COMPLETE`; U.wn.textContent = D.name;
  U.ws.innerHTML = [0, 1, 2].map(i => `<span class="${i < lv.stars ? 'on' : ''}" style="animation-delay:${.25 + i * .22}s">★</span>`).join('');
  U.wst.innerHTML = `<span>⏱️ <b>${fmtT(lv.pt)}</b>${D.par ? ` <em>(par ${fmtT(D.par)})</em>` : ''}</span><span>🧟 <b>${S.kills}</b> down</span><span>🎯 <b>${Math.round(lv.acc * 100)}%</b> accuracy</span><span>💀 <b>${S.heads}</b> headshots</span>` + (n === 3 ? `<span>⚡ generator <b>${Math.max(0, Math.round(lv.gen.hp))}%</b></span>` : '');
  U.wg.innerHTML = `🐔 Gary's report card: <b>${grade[0]}</b> — “${grade[1]}”` + (n === 5 ? '<br><br>🏆 <b>BOOM RANGE: REIMAGINED · LEVELS 1–5 CLEARED!</b><br>Chapter 2 coming soon 👀' : '');
  U.wnext.style.display = n < 5 ? '' : 'none'; U.win.classList.add('on'); unlock(); }
function lvGo(n) { const ctx = G.ctx; stop(); start(Object.assign({}, ctx, { level: n })); }
function lvSelDraw() { const U = G.ui, gn = gunLv(), nx = GUN[gn + 1]; U.el.querySelector('.gsel').innerHTML = `🔫 <b>LV ${gn} · ${GUN[gn].name}</b> · ${GX.xp} XP` + (nx ? ` · next: ${nx.name} at ${nx.xp} XP` : ' · MAXED 👑'); U.lvg.innerHTML = LVL.map((D, i) => { const lock = i > LP.u, B = LP.best[i];
    return `<button type="button" class="lvc${lock ? ' lock' : ''}${i === 0 ? ' tr' : ''}" data-a="lv" data-n="${i}"${lock ? ' disabled' : ''}><em>${lock ? '🔒' : D.icon}</em><small>${i ? 'LEVEL ' + i : 'FREE PLAY'}</small><b>${D.name}</b><i>${D.sub}</i>`
      + (i && B ? `<u>${'★'.repeat(B.s)}${'☆'.repeat(3 - B.s)} · ${fmtT(B.t)}</u>` : i && !lock ? '<u>NEW</u>' : '') + '</button>'; }).join(''); }
function lvSelShow(on, back) { const U = G.ui; if (on) { lvSelDraw(); U.click.classList.remove('on'); U.pause.classList.remove('on'); G.selBack = back; } U.lvsel.classList.toggle('on', on); }
function lvSelBack() { const b = G.selBack; if (b === 'menu') { const ex = G.exit; stop(); if (ex) ex(); return; } lvSelShow(false);
  if (b === 'lose') G.ui.lose.classList.add('on'); else if (b === 'win') G.ui.win.classList.add('on'); else G.ui.pause.classList.add('on'); }
const overlayUp = () => G.ui.lvsel.classList.contains('on') || G.ui.win.classList.contains('on') || !!(G.tab && G.tab.st0 !== 'off');

/* ---- props ---- */
function crystal(x, y, z) { const g = new T.Group(); g.position.set(x, y, z); G.scene.add(g);
  const c = mesh(new T.OctahedronGeometry(.28, 0), MS({ color: 0x0b4250, emissive: 0x37e6ff, emissiveIntensity: 2.4, roughness: .15, metalness: .2, flatShading: true, transparent: true, opacity: .9 }), [0, 0, 0], g, { s: [1, 1.7, 1] });
  mesh(new T.OctahedronGeometry(.12, 0), new T.MeshBasicMaterial({ color: 0xffffff }), [0, 0, 0], g, { s: [1, 1.7, 1], cast: false });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; mesh(new T.OctahedronGeometry(.08, 0), MS({ color: 0x0b4250, emissive: 0x37e6ff, emissiveIntensity: 2 }), [Math.cos(a) * .5, 0, Math.sin(a) * .5], c, { cast: false }); }
  const halo = mesh(new T.SphereGeometry(.55, 16, 12), ADD(0x37e6ff, .12), [0, 0, 0], g, { cast: false });
  const bm = beam(x, y - .9, z, 0x37e6ff, 45, .16); const rg = mesh(new T.RingGeometry(.35, .6, 32), ADD(0x37e6ff, .5), [x, y - .88, z], null, { r: [-PI / 2, 0, 0], cast: false });
  return { g, c, halo, bm, rg, x, y, z, got: false, ph: rnd(0, TAU) }; }
function towerBeacon(x, y, z) { const g = new T.Group(); g.position.set(x, y, z); G.scene.add(g);
  mesh(new T.CylinderGeometry(.35, .45, .2, 16), MS({ color: 0x23272e, metalness: .8, roughness: .35 }), [0, .1, 0], g); const core = mesh(new T.SphereGeometry(.2, 16, 12), new T.MeshBasicMaterial({ color: 0xffd23a }), [0, .45, 0], g, { cast: false });
  const ring = mesh(new T.TorusGeometry(.45, .03, 8, 32), new T.MeshBasicMaterial({ color: 0xffd23a }), [0, .45, 0], g, { r: [PI / 2, 0, 0], cast: false });
  const b = beam(x, y, z, 0xffd23a, 50, .25); return { g, core, ring, b }; }
function fuseBox(x, z) { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); G.scene.add(g); const steel = MS({ color: 0x2a2e35, metalness: .75, roughness: .45 });
  const post = mesh(boxGeo(.9, 1.5, .4), steel, [0, .75, 0], g); solid(post, 'metal'); mesh(boxGeo(.7, .9, .05), MS({ color: 0x15171b, metalness: .6, roughness: .5 }), [0, 1.05, .22], g);
  const st = MS({ map: stripeTex('#f2c230', '#15171a'), roughness: .6 }); st.map.repeat.set(3, 1); mesh(boxGeo(.92, .12, .42), st, [0, .06, 0], g, { cast: false });
  const lev = new T.Group(); lev.position.set(.18, 1.05, .26); g.add(lev); mesh(boxGeo(.05, .3, .05), MS({ color: 0x8a929c, metalness: 1, roughness: .3 }), [0, .12, 0], lev); mesh(new T.SphereGeometry(.05, 10, 8), MS({ color: 0xd8231c }), [0, .28, 0], lev);
  lev.rotation.x = 1.2; const lampM = new T.MeshBasicMaterial({ color: 0xff2a1a }); const lamp = mesh(new T.SphereGeometry(.14, 12, 8), lampM, [0, 1.66, 0], g, { cast: false }); const fb = beam(x, 1.6, z, 0xff2a1a, 30, .1);
  const tw = new T.Group(); tw.position.set(1.6, 0, -.6); g.add(tw); mesh(new T.CylinderGeometry(.08, .12, 6, 8), steel, [0, 3, 0], tw); mesh(boxGeo(1.2, .5, .3), steel, [0, 6.1, .15], tw);
  const lens = mesh(boxGeo(1.05, .38, .04), new T.MeshBasicMaterial({ color: 0x222222 }), [0, 6.1, .31], tw, { cast: false });
  const sp = new T.SpotLight(0xfff2d8, 0, 55, .85, .5, 1.2); sp.position.set(x + Math.cos(g.rotation.y) * 1.6, 6.1, z - Math.sin(g.rotation.y) * 1.6); sp.target.position.set(x * .2, 0, z * .2); G.scene.add(sp, sp.target);
  const ring = mesh(new T.RingGeometry(.9, 1.3, 36), ADD(0xff2a1a, .35), [x, .02, z], null, { r: [-PI / 2, 0, 0], cast: false });
  return { g, x, z, lev, lamp, lens, sp, ring, fb, k: 0, done: false }; }
function generator() { const g = new T.Group(); G.scene.add(g); const steel = MS({ color: 0x23272e, metalness: .8, roughness: .35 }), dark = MS({ color: 0x15171b, metalness: .6, roughness: .5 });
  const base = mesh(boxGeo(2.4, .5, 2.4), steel, [0, .25, 0], g); mesh(boxGeo(2.6, .08, 2.6), dark, [0, .04, 0], g, { cast: false });
  const core = mesh(new T.CylinderGeometry(.42, .42, 1.6, 20), MS({ color: 0x0b4250, emissive: 0x37e6ff, emissiveIntensity: 2.2, transparent: true, opacity: .85, roughness: .1 }), [0, 1.3, 0], g);
  [0, 1, 2, 3].forEach(i => { const a = i / 4 * TAU + PI / 4; mesh(boxGeo(.18, 1.8, .18), steel, [Math.cos(a) * .8, 1.15, Math.sin(a) * .8], g); });
  [.75, 1.3, 1.85].forEach(y => mesh(new T.TorusGeometry(.55, .05, 8, 28), MS({ color: 0x8a6a3a, metalness: 1, roughness: .3 }), [0, y, 0], g, { r: [PI / 2, 0, 0] }));
  mesh(boxGeo(1.4, .25, 1.4), steel, [0, 2.2, 0], g); const lamp = mesh(new T.SphereGeometry(.14, 12, 8), new T.MeshBasicMaterial({ color: 0x37e6ff }), [0, 2.45, 0], g, { cast: false });
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; const cb = new T.Mesh(new T.TorusGeometry(1.4, .045, 6, 16, PI / 2), dark); cb.position.set(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3); cb.rotation.set(0, -a, 0); g.add(cb); }
  const hit = mesh(boxGeo(2, 2.4, 2), new T.MeshBasicMaterial({ visible: false }), [0, 1.2, 0], g, { cast: false }); hit.userData.kind = 'static'; hit.userData.surf = 'metal'; G.stat.push(hit); solid(base, null);
  G.sol[G.sol.length - 1].max.y = 2.3;
  const light = new T.PointLight(0x37e6ff, 1.6, 14, 2); light.position.set(0, 2, 0); g.add(light);
  return { g, core, lamp, light, hp: 100, hitT: 0 }; }

/* ---- LEVEL 1 · WAKE-UP CALL ---- */
function l1Build(lv) { gary(-3, 15); lv.dum = [makeDummy(-5, 6), makeDummy(0, 3.5), makeDummy(5, 6)]; lv.R = rift(0, -17);
  coverBlock(-6, -4, 3, 1.1, .8); coverBlock(7, -6, .8, 1.6, 3); coverBlock(12, 6, 3, .9, .8, .2);
  coverBlock(-17, -12, 2.2, 1.1, 2.2); coverBlock(-17, -14.2, 2.2, 2.2, 2.2); coverBlock(-17, -16.4, 2.2, 3.3, 2.2); lv.bc = towerBeacon(-17, 3.3, -16.4); lv.bc.g.visible = lv.bc.b.visible = false;
  lv.begin = () => say('Rise and shine, recruit! Welcome to Boom Range.', G.touch ? 'Left thumb moves, right thumb looks, the 🔫 button shoots.' : 'WASD to move, mouse to look, click to shoot. SHIFT runs, C crouches.', 'Three holo-targets just popped up. Shoot all three.'); }
function l1Tick(lv, dt) { const T1 = lvTitle();
  if (lv.step === 0) { const n = lv.dum.filter(d => d.lvHit).length; setObj(T1, `🎯 Shoot the holo-targets ${n}/3`, n / 3);
    if (n === 3) { lv.step = 1; lv.wait = 2.2; say('Nice shooting! Now for the real thing…', 'Opening a rift. Zombies incoming — aim for the head!'); AU.chime(); } return; }
  if (lv.step === 1) { lv.wait -= dt; if (lv.wait > 0) return; riftOpen(lv.R); lv.step = 2; lv.spawned = 0; lv.k0 = G.stats.kills; lv.spT = 1.5; }
  if (lv.step === 2) { const k = G.stats.kills - lv.k0; setObj(T1, `🧟 Put down the zombies ${Math.min(5, k)}/5`, k / 5); lv.spT -= dt;
    if (lv.spawned < 5 && lv.spT <= 0 && lvAlive() < (lv.spawned < 2 ? 1 : 2)) { lvSpawn(lv.R, { runner: false, cap: 3 }); lv.spawned++; lv.spT = 2.5; if (lv.spawned === 2) say('Tip: get up close and RIGHT-CLICK to grab one by the neck!'); }
    if (k >= 5) { lv.step = 3; lv.R.open = false; lv.bc.g.visible = lv.bc.b.visible = true; AU.chime(); say('Not bad for a human! Last test:', 'Climb the tower and touch the beacon. SPACE climbs ledges.'); } return; }
  if (lv.step === 3) { const P = G.pl.p, d = Math.hypot(P.x + 17, P.z + 16.4); setObj(T1, `🧗 Climb the tower · ${Math.max(0, d).toFixed(0)} m`, P.y / 3.3);
    lv.bc.core.scale.setScalar(1 + Math.sin(G.t * 6) * .15); lv.bc.ring.rotation.z += dt * 2;
    if (P.y > 3 && d < 1.4) lvWin('BAWK! You\'re officially a Boom Ranger!'); } }

/* ---- LEVEL 2 · CRYSTAL RUN ---- */
function l2Build(lv) { gary(-3, 15); lv.R = [rift(24, 6), rift(-26, -14), rift(6, -26)];
  coverBlock(14, 4, 2.2, 2.0, 2.2); coverBlock(-10, -18, 2, 1.5, 2); coverBlock(-22, 20, 2.2, 1.2, 2.2); coverBlock(-22, 17.8, 2.2, 2.4, 2.2);
  coverBlock(6, -8, 3, 1.1, .8); coverBlock(-6, 9, .8, 1.4, 3); coverBlock(-14, 2, 2.4, 2.4, 2.4, .4); coverBlock(18, -14, .8, 1.3, 4); coverBlock(-2, -12, 2, 1, .8);
  lv.cr = [crystal(0, .9, 4), crystal(-20, .9, -6), crystal(14, 2.9, 4), crystal(25, .9, -25), crystal(-10, 2.4, -18), crystal(-22, 3.3, 17.8)];
  lv.begin = () => { say('Those rifts are leaking void crystals.', 'Grab all 6 before the zombies grab you. Some are up high — climb!'); lv.R.forEach(riftOpen); }; }
function l2Tick(lv, dt) { const P = G.pl.p, got = lv.cr.filter(c => c.got).length;
  lv.cr.forEach(c => { if (c.got) { c.k = (c.k || 0) + dt * 3; const s = Math.max(.001, 1 - c.k); c.g.scale.setScalar(s); c.g.position.y += dt * 3; c.bm.material.opacity = .13 * s; c.rg.visible = s > .01; return; }
    c.ph += dt; c.g.position.y = c.y + Math.sin(c.ph * 2) * .12; c.c.rotation.y += dt * 1.5; c.halo.scale.setScalar(1 + Math.sin(c.ph * 5) * .12);
    if (Math.hypot(P.x - c.x, P.z - c.z) < 1.1 && Math.abs(P.y + .9 - c.y) < 1.4) { c.got = true; AU.pickup(); gainXP(5);
      for (let i = 0; i < 18; i++) puff(V3(c.x, c.y, c.z), { spark: true, c: 0x9ff4ff, life: .6, s0: .06, s1: .02, o: 1, g: 2, v: V3(rnd(-3, 3), rnd(0, 4), rnd(-3, 3)) });
      const n = got + 1; if (n === 3) say('Halfway there! The rifts are getting angry.'); if (n === 5) say('One left! Look for the light beam.'); } });
  setObj(lvTitle(), `💎 Void crystals ${got}/6`, got / 6);
  lv.spT -= dt; if (lv.spT <= 0) { lv.spT = lerp(3.6, 2.2, got / 6); lvSpawn(pick(lv.R), { runner: Math.random() < .15 + got * .05, cap: 6 }); }
  if (got === 6) lvWin('That\'s all six! Rifts collapsing!'); }

/* ---- LEVEL 3 · HOLD THE LINE ---- */
function l3Build(lv) { lv.gen = generator(); gary(2.4, 2.6, 1); G.pl.p.set(0, 0, 9);
  coverBlock(0, 5.2, 3, 1, .6); coverBlock(0, -5.2, 3, 1, .6); coverBlock(5.2, 0, .6, 1, 3); coverBlock(-5.2, 0, .6, 1, 3);
  coverBlock(-14, -10, 2.4, 2.4, 2.4, .4); coverBlock(14, 10, 2.4, 2.4, 2.4, .4); coverBlock(14, -12, .8, 1.3, 4); coverBlock(-14, 12, .8, 1.3, 4);
  lv.R = [rift(-24, -24), rift(24, -24), rift(26, 14), rift(-26, 14)]; lv.dur = 90; lv.left = 90;
  G.lvHitTg = (z, d) => { const g = lv.gen; if (lv.st !== 'play') return; g.hp -= d * .18; g.hitT = .3; AU.impact(V3(0, 1.2, 0), 'metal'); zap(V3(0, 1.3, 0), z.g.position.clone().setY(1.3), { c: 0x9fe8ff }); AU.zap(V3(0, 1.3, 0), true); if (Math.random() < .3) AU.alarm();
    for (let i = 0; i < 6; i++) puff(V3(rnd(-.5, .5), rnd(.8, 2), rnd(-.5, .5)), { spark: true, c: 0x9ff4ff, life: .35, s0: .05, s1: .02, o: 1, g: 6, v: V3(rnd(-3, 3), rnd(0, 3), rnd(-3, 3)) });
    if (g.hp < 50 && !lv.warn) { lv.warn = 1; say('It\'s taking hits! Shoot the ones on the generator!'); } if (g.hp <= 0) l3Boom(); };
  lv.begin = () => { say('This is my generator. It powers the whole range.', 'Keep the zombies off it for 90 seconds. Please. It took me three weeks and one egg.'); lv.R.forEach(riftOpen); lv.spT = 3; }; }
function l3Boom() { const lv = G.lv; lv.st = 'lost'; lv.gen.core.visible = false; lv.gen.light.intensity = 0; AU.slam(V3()); G.shake = 1.2;
  for (let i = 0; i < 40; i++) puff(V3(rnd(-1, 1), rnd(.5, 2.5), rnd(-1, 1)), { c: pick([0xff8a3a, 0x37e6ff, 0x333333]), life: 1.6, s0: .4, s1: 2.6, o: .7, v: V3(rnd(-4, 4), rnd(1, 5), rnd(-4, 4)) });
  G.loseMsg = '⚡💥 the generator blew up'; setObj(lvTitle(), '💥 GENERATOR DESTROYED', 0); G.pl.hp = 0; die(null); }
function l3Tick(lv, dt) { const g = lv.gen; lv.left -= dt; const el = lv.dur - lv.left;
  g.core.material.emissiveIntensity = 1.6 + Math.sin(G.t * 8) * .5 + (g.hitT > 0 ? 3 : 0); g.core.material.emissive.setHex(g.hitT > 0 ? 0xff5030 : 0x37e6ff); g.hitT -= dt; g.core.rotation.y += dt * 2;
  setObj(lvTitle(), `⚡ Protect the generator · ${Math.ceil(Math.max(0, lv.left))} s · ${Math.max(0, Math.round(g.hp))}%`, g.hp / 100);
  lv.spT -= dt; if (lv.spT <= 0) { lv.spT = lerp(3.6, 1.8, el / lv.dur); const z = lvSpawn(pick(lv.R), { runner: Math.random() < lerp(.1, .35, el / lv.dur), cap: 8 }); if (z && Math.random() < .6) { z.tg = V3(0, 0, 0); z.tgR = 1.35; } }
  if (!lv.m60 && lv.left < 60) { lv.m60 = 1; say('One minute left. You got this!'); }
  if (!lv.fw && lv.left < 15) { lv.fw = 1; say('FINAL WAVE! Hold on!'); for (let i = 0; i < 4; i++) { const z = lvSpawn(lv.R[i], { runner: true, cap: 14 }); if (z) { z.tg = V3(0, 0, 0); z.tgR = 1.35; } } }
  if (lv.left <= 0) lvWin('Power\'s stable! You saved my egg-nergy. Get it? Egg-nergy.'); }

/* ---- LEVEL 4 · LIGHTS OUT ---- */
const L4LV = [[.04, .08, .15, .042, .86], [.55, .16, .45, .028, .9], [1.2, .3, .9, .016, .97], [2.3, .5, 1.5, .0062, 1.05]]; // sun, hemi, grid, fog, exposure
function l4Light(i) { const v = L4LV[i]; G.lv.lt = v; }
function l4Build(lv) { gary(-3, 15); lv.F = [fuseBox(-24, 8), fuseBox(-6, -25), fuseBox(24, -8)]; lv.R = [rift(-25, -22), rift(25, 20), rift(10, -14)];
  coverBlock(-6, 2, 3, 1.1, .8); coverBlock(7, -2, .8, 1.6, 3); coverBlock(-12, -10, 2.4, 2.4, 2.4, .4); coverBlock(12, 8, 4, .9, .8, .2); coverBlock(-18, 6, .8, 1.3, 4); coverBlock(2, -14, 2, 1, .8); coverBlock(16, -20, 2.4, 2.4, 2.4, .3);
  lv.cur = L4LV[0].slice(); l4Light(0); lv.eyes = MS({ color: 0xfff0b0, emissive: 0xffc030, emissiveIntensity: 2.4, roughness: .2 });
  const fl = lv.fl = new T.SpotLight(0xfff0d8, 6, 45, .5, .45, 1); fl.castShadow = true; fl.shadow.mapSize.set(Q.ultra ? 1024 : 512, Q.ultra ? 1024 : 512); fl.shadow.bias = -.0004; fl.shadow.camera.near = .3; G.scene.add(fl, fl.target);
  lv.anim = l4Anim; lv.begin = () => { say('Uh oh. Somebody tripped the breaker. It\'s pitch black.', 'Your flashlight\'s on. Find the 3 fuse boxes — hold E to restore power.'); lv.R.forEach(riftOpen); lv.spT = 4; }; }
function l4Anim(lv, dt) { const c = lv.cur, v = lv.lt, k = Math.min(1, dt * 1.5); for (let i = 0; i < 5; i++) c[i] += (v[i] - c[i]) * k;
  G.sun.intensity = c[0]; G.hemi.intensity = c[1]; G.rim.intensity = c[1] * .8; if (G.floorM) G.floorM.emissiveIntensity = c[2]; G.scene.fog.density = c[3]; G.r.toneMappingExposure = c[4];
  const cam = G.cam, f = V3(0, 0, -1).applyQuaternion(cam.quaternion), r = V3(1, 0, 0).applyQuaternion(cam.quaternion);
  lv.fl.position.copy(cam.position).addScaledVector(r, .18).add(V3(0, -.12, 0)); lv.fl.target.position.copy(cam.position).addScaledVector(f, 10); lv.fl.intensity = G.pl.dead ? 0 : 6 * (1 - lv.F.filter(F => F.done).length * .2) * (Math.random() < .004 ? .2 : 1);
  lv.F.forEach((F, i) => { F.lamp.material.color.setHex(F.done ? 0x3aff6a : ((G.t * 2 + i * .3) % 1 < .5 ? 0xff2a1a : 0x400a06)); F.ring.material.color.setHex(F.done ? 0x3aff6a : 0xff2a1a); F.ring.material.opacity = F.done ? .25 : .25 + F.k * .5; F.fb.visible = !F.done; F.fb.material.opacity = (G.t * 2 + i * .3) % 1 < .5 ? .3 : .1;
    F.lev.rotation.x = F.done ? -1.2 : 1.2 - F.k * 2.4; F.sp.intensity += ((F.done ? 2.6 : 0) - F.sp.intensity) * Math.min(1, dt * 3); F.lens.material.color.setHex(F.done ? 0xfff2d8 : 0x222222); }); }
function l4Tick(lv, dt) { const P = G.pl.p, done = lv.F.filter(F => F.done).length; let near = null;
  lv.F.forEach(F => { if (F.done) return; const d = Math.hypot(P.x - F.x, P.z - F.z); if (d < 2.2) near = F; else F.k = Math.max(0, F.k - dt * .5); });
  if (near && G.keys.KeyE && !G.pl.dead && !G.grab) { lv.zap = (lv.zap || 0) - dt; if (lv.zap <= 0) { lv.zap = rnd(.2, .45); const zp = V3(near.x, 1.6, near.z); zap(zp, V3(near.x + rnd(-.9, .9), rnd(.4, 2.4), near.z + rnd(-.9, .9))); AU.zap(zp); } near.k += dt / 2.5;
    if (Math.random() < .2) puff(V3(near.x, 1.1, near.z), { spark: true, c: 0xffe08a, life: .3, s0: .04, s1: .02, o: 1, g: 5, v: V3(rnd(-2, 2), rnd(0, 2), rnd(-2, 2)) });
    if (near.k >= 1) { near.done = true; near.k = 1; AU.power(); G.shake = Math.max(G.shake, .3); const n = done + 1; l4Light(n);
      if (n === 1) say('One down! Their eyes glow in the dark… that\'s not great.'); if (n === 2) say('Two! One more fuse box!'); } }
  else if (near && !G.keys.KeyE) near.k = Math.max(0, near.k - dt * .5);
  lv.near = near; if (lv.hurtK !== G.pl.hp) { if (near && G.pl.hp < (lv.hurtK || 100)) near.k = Math.max(0, near.k - .35); lv.hurtK = G.pl.hp; }
  setObj(lvTitle(), `🔦 Restore power ${done}/3` + (near ? ` · ⚡ ${Math.round(near.k * 100)}%` : ' · find the blinking red lights'), near ? near.k : done / 3);
  lv.spT -= dt; if (lv.spT <= 0) { lv.spT = lerp(3.4, 2.2, done / 3); lvSpawn(pick(lv.R), { runner: Math.random() < .3, cap: 7 }); }
  if (done === 3) { G.zombies.forEach(z => { if (!z.dead) z.stun = 3; }); lvWin('LIGHTS ON! They hate that.'); } }

/* ---- LEVEL 5 · THE BIG ONE: boss BIG GREG ---- */
function l5Build(lv) { gary(-3, 16); portal(0, -20, 0); G.portal.g.scale.setScalar(1.7);
  coverBlock(-8, -4, 1.6, 2.4, 1.6); coverBlock(8, -4, 1.6, 2.4, 1.6); coverBlock(-13, 8, 1.6, 2.4, 1.6); coverBlock(13, 8, 1.6, 2.4, 1.6); coverBlock(-19, -2, 1.6, 2.4, 1.6); coverBlock(19, -2, 1.6, 2.4, 1.6);
  coverBlock(-20, -14, 3, 1, .8); coverBlock(20, -14, 3, 1, .8); coverBlock(-4, 18, 3, 1, .8, .2); lv.R = rift(0, -18.5); lv.R.g.visible = false; lv.R.open = true; lv.R.k = 1;
  G.hemi.color.setHex(0xff8a6a); G.hemi.intensity = .45; G.sun.color.setHex(0xffc0a0); G.sun.intensity = 2; G.scene.fog.color.setHex(0x1a0605); G.scene.fog.density = .009; if (G.floorM) G.floorM.emissive.setHex(0xff8a6a);
  lv.waves = []; lv.wGeo = new T.RingGeometry(.92, 1, 64);
  lv.begin = () => { say('…Do you feel that? The ground is shaking.', 'Something BIG is coming through the portal.'); lv.introT = 5; G.shake = .6; };
  lv.anim = (lv2, dt) => { lv2.waves.forEach(W => { W.r += dt * 11; W.m.scale.setScalar(Math.max(.01, W.r)); W.m.material.opacity = .85 * (1 - W.r / 13); const pl = G.pl, d = Math.hypot(pl.p.x - W.x, pl.p.z - W.z);
      if (!W.hit && pl.p.y < .35 && Math.abs(d - W.r) < .7 && lv2.st === 'play') { W.hit = true; hurtPlayer(24, lv2.boss, 'shock'); } });
    for (let i = lv2.waves.length - 1; i >= 0; i--) if (lv2.waves[i].r > 13) { G.scene.remove(lv2.waves[i].m); lv2.waves[i].m.material.dispose(); lv2.waves.splice(i, 1); } }; }
function bossSpawn(lv) { const z = spawnZombie(V3(0, 0, -19)); if (!z) return; lv.boss = z; z.boss = true; z.name = 'BIG GREG'; z.hp = z.max = 1400; z.runner = false; z.speed = 1.45;
  z.g.scale.setScalar(2.3); z.body.scale.set(1.18, 1, 1.15); Object.values(z.parts).forEach(P => P.sev = false);
  const eye = MS({ color: 0xffb0a0, emissive: 0xff2010, emissiveIntensity: 3 }), armor = MS({ color: 0x2b2e33, metalness: .85, roughness: .4 });
  z.meshes.forEach(m => { if (m.material === G.zp.eye) m.material = eye; });
  const add = (grp, part, geo, p, s, r) => { const o = new T.Mesh(geo, armor); o.position.set(...p); if (s) o.scale.set(...s); if (r) o.rotation.set(...r); o.castShadow = true; o.userData = { kind: 'zombie', z, part, surf: 'metal' }; grp.add(o); z.meshes.push(o); };
  [z.aL, z.aR].forEach((a, i) => { add(a.sho, i ? 'uArmR' : 'uArmL', G.geo.sph, [0, .03, 0], [.1, .07, .1]); for (let k = 0; k < 3; k++) add(a.sho, i ? 'uArmR' : 'uArmL', new T.ConeGeometry(.025, .09, 6), [(i ? 1 : -1) * .04, .09, (k - 1) * .04], null, [0, 0, (i ? -1 : 1) * .5]); });
  add(z.spine, 'torso', boxGeo(.3, .16, .05), [0, .32, .12]); add(z.spine, 'torso', new T.TorusGeometry(.17, .02, 6, 16), [0, .5, .02], null, [PI / 2 - .2, 0, 0]);
  z.bs = 'intro'; z.bt = 2.2; z.cd = 2; z.chCd = 6; z.ph2 = 0; z.yaw = 0; G.portal.flash = 1.5; AU.portal(); AU.roar(z.g.position); G.shake = 1; z.jawOpen = .6;
  for (let i = 0; i < 30; i++) puff(V3(rnd(-2, 2), rnd(.5, 5), -19), { c: 0xff3020, life: 1.4, s0: .5, s1: 2.6, o: .5, v: V3(rnd(-2, 2), rnd(0, 2), rnd(0, 3)) }); }
function bossSlam(z) { const lv = G.lv, f = V3(Math.sin(z.yaw), 0, Math.cos(z.yaw)), x = z.g.position.x + f.x * 1.6, zz = z.g.position.z + f.z * 1.6;
  const m = new T.Mesh(lv.wGeo, ADD(0xffa040, .85)); m.rotation.x = -PI / 2; m.position.set(x, .05, zz); G.scene.add(m); lv.waves.push({ x, z: zz, r: .5, m, hit: false });
  AU.slam(V3(x, 0, zz)); G.shake = Math.max(G.shake, .9 * Math.max(.2, 1 - Math.hypot(G.pl.p.x - x, G.pl.p.z - zz) / 20));
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; puff(V3(x + Math.cos(a) * .8, .2, zz + Math.sin(a) * .8), { c: 0x8a7a6a, life: 1.2, s0: .4, s1: 1.8, o: .45, v: V3(Math.cos(a) * 5, .6, Math.sin(a) * 5) }); }
  for (let i = 0; i < 10; i++) puff(V3(x, .2, zz), { spark: true, c: 0xffb060, life: .5, s0: .07, s1: .03, o: 1, g: 9, v: V3(rnd(-4, 4), rnd(3, 7), rnd(-4, 4)) }); }
function bossTick(z, dt, t) { const lv = G.lv, pos = z.g.position, pl = G.pl, P = pl.p, dx = P.x - pos.x, dz = P.z - pos.z, dist = Math.hypot(dx, dz), want = Math.atan2(dx, dz), rage = z.hp < z.max * .35;
  if (z.dead) { z.fallT = (z.fallT || 0) + dt; const k = Math.min(1, z.fallT / 1.5), e = k * k; z.body.rotation.set(-e * PI / 2 * .96, 0, 0); z.body.position.set(0, 0, 0);
    z.aL.sho.rotation.set(-2.6 * e, 0, -.6 * e); z.aR.sho.rotation.set(-2.6 * e, 0, .6 * e); z.neck.rotation.set(-.6 * e, 0, .3 * e); if (z.jaw) z.jaw.rotation.x = .7;
    if (k >= 1 && !z.landed) { z.landed = true; AU.slam(pos); G.shake = 1.4; const b = V3(-Math.sin(z.yaw), 0, -Math.cos(z.yaw)); for (let i = 0; i < 30; i++) puff(pos.clone().addScaledVector(b, rnd(0, 4)).add(V3(rnd(-1, 1), .2, rnd(-1, 1))), { c: 0x8a7a6a, life: 1.6, s0: .5, s1: 2.4, o: .5, v: V3(rnd(-2, 2), rnd(.3, 1.5), rnd(-2, 2)) }); }
    return; }
  z.bt -= dt; z.cd -= dt; z.chCd -= dt; let sp = 0;
  if (z.bs === 'intro') { sp = .9; z.yaw = lerpAngle(z.yaw, want, dt * 1.5); if (z.bt <= 0) { z.bs = 'walk'; z.jawOpen = .35; } }
  else if (z.bs === 'walk') { sp = z.speed * (rage ? 1.45 : 1); z.yaw = lerpAngle(z.yaw, want, dt * 2.2);
    if (z.ph2 < 1 && z.hp < z.max * .66 || z.ph2 < 2 && z.hp < z.max * .33) { z.ph2++; z.bs = 'roar'; z.bt = 1.8; AU.roar(pos); G.shake = .8; say(z.ph2 === 1 ? 'He\'s calling his friends!' : 'He\'s ANGRY now. Keep moving!'); }
    else if (dist < 4.2 && z.cd <= 0) { z.bs = 'wind'; z.bt = rage ? .7 : .95; AU.roar(pos); }
    else if (dist > 12 && z.chCd <= 0) { z.bs = 'prep'; z.bt = .8; AU.roar(pos); if (!lv.chTip) { lv.chTip = 1; say('He\'s charging! Make him run into a pillar — free hits!'); } } }
  else if (z.bs === 'wind') { z.yaw = lerpAngle(z.yaw, want, dt * 3); if (z.bt <= 0) { z.bs = 'slam'; z.bt = .55; bossSlam(z); if (dist < 3 && Math.cos(want - z.yaw) > .3) hurtPlayer(30, z, 'shock'); } }
  else if (z.bs === 'slam') { if (z.bt <= 0) { z.bs = 'walk'; z.cd = rage ? 1.6 : 2.6; } }
  else if (z.bs === 'roar') { if (Math.abs(z.bt - 1.0) < dt) for (let i = 0; i < 3; i++) lvSpawn(lv.R, { runner: z.ph2 > 1 && i === 0, cap: 8 }); if (z.bt <= 0) z.bs = 'walk'; }
  else if (z.bs === 'prep') { z.yaw = lerpAngle(z.yaw, want, dt * 4); if (z.bt <= 0) { z.bs = 'charge'; z.bt = 1.8; z.chHit = false; } }
  else if (z.bs === 'charge') { sp = 8.5; if (Math.random() < dt * 9) AU.stomp(pos); if (Math.random() < .5) puff(V3(pos.x, .1, pos.z), { c: 0x8a7a6a, life: .9, s0: .3, s1: 1.4, o: .4, v: V3(rnd(-1, 1), .5, rnd(-1, 1)) });
    if (!z.chHit && dist < 2.2) { z.chHit = true; hurtPlayer(26, z, 'shock'); } if (z.bt <= 0) { z.bs = 'walk'; z.chCd = rand2(); } }
  else if (z.bs === 'dazed') { sp = 0; if (z.bt <= 0) { z.bs = 'walk'; z.chCd = rand2(); z.cd = 1; } }
  const ox = pos.x, oz = pos.z; pos.x += Math.sin(z.yaw) * sp * dt; pos.z += Math.cos(z.yaw) * sp * dt; circlePush(pos, .95, G.sol, 4, 0); pos.x = clamp(pos.x, -PH + 1.5, PH - 1.5); pos.z = clamp(pos.z, -PH + 1.5, PH - 1.5);
  if (z.bs === 'charge') { const moved = Math.hypot(pos.x - ox, pos.z - oz); if (moved < sp * dt * .35) { z.bs = 'dazed'; z.bt = 3; AU.slam(pos); G.shake = Math.max(G.shake, .8); say('BONK! He\'s dazed — unload on him!'); hudToast('💫 BIG GREG bonked a pillar'); for (let i = 0; i < 12; i++) puff(V3(pos.x, rnd(2, 4), pos.z), { spark: true, c: 0xffe08a, life: .6, s0: .08, s1: .03, o: 1, g: 3, v: V3(rnd(-3, 3), rnd(1, 3), rnd(-3, 3)) }); } }
  if (pl.p.y < 3 && !pl.dead) { const pd = Math.hypot(P.x - pos.x, P.z - pos.z), mn = 1.25; if (pd < mn && pd > 1e-4) { P.x = pos.x + (P.x - pos.x) / pd * mn; P.z = pos.z + (P.z - pos.z) / pd * mn; } }
  z.g.rotation.set(0, z.yaw, 0); z.ph += dt * (sp * 2.6 + .4); if (sp > .5) { const pv = z.stepV || 0; z.stepV = Math.floor(z.ph / PI); if (z.stepV !== pv) { AU.stomp(pos); if (dist < 14) G.shake = Math.max(G.shake, .12); } }
  z.stun = z.bs === 'dazed' ? 1 : 0; z.stunK += (z.stun - z.stunK) * Math.min(1, dt * 3); z.fl = Math.max(0, z.fl - dt * 2.2); zPose(z, t, Math.min(sp, 2));
  const bt = z.bt; if (z.bs === 'wind' || z.bs === 'slam') { const k = z.bs === 'wind' ? smooth(clamp(1 - bt / .9, 0, 1)) : 1 - smooth(clamp(1 - bt / .55, 0, 1)), up = z.bs === 'wind';
    [z.aL, z.aR].forEach((a, i) => { a.sho.rotation.set(up ? -2.9 * k : -.4 - 2.5 * k, 0, (i ? 1 : -1) * .25); a.elb.rotation.set(-.3, 0, 0); }); z.spine.rotation.x = up ? -.3 * k : .55 * (1 - k * .5); z.jawOpen = .5; }
  if (z.bs === 'roar' || z.bs === 'intro' || z.bs === 'prep') { [z.aL, z.aR].forEach((a, i) => { a.sho.rotation.set(-.5, 0, (i ? 1 : -1) * 1.25); a.elb.rotation.set(-.8, 0, 0); }); z.spine.rotation.x = -.25; z.neck.rotation.x = -.5 + Math.sin(t * 30) * .03; z.jawOpen = .75; }
  if (z.bs === 'charge') { z.spine.rotation.x = .55; [z.aL, z.aR].forEach(a => a.sho.rotation.x = .7); }
  if (z.jaw) z.jaw.rotation.x = z.jawOpen; z.groan -= dt; if (z.groan <= 0) { z.groan = rnd(4, 7); voice(1.1, .25 * AU.vol(pos), 80, 60, [[350, 5, 1], [700, 6, .6]], { pan: AU.pan(pos), wet: .4 }); } }
function rand2() { return rnd(5, 8); }
function bossHit(z, p, head, dmg) { if (z.dead) return; const m = (head ? 2.6 : 1) * (z.bs === 'dazed' ? 1.5 : 1), d = Math.round(dmg * m); z.hp -= d; if (head) G.stats.heads++;
  z.re.head.v += head ? 5 : 0; z.re.tw.v += rnd(-2, 2); z.fl = Math.min(.5, z.fl + .1); hitmarker(false, head); dmgNum(p, d, head);
  if (z.hp <= 0) { z.dead = true; z.hp = 0; G.stats.kills++; drawBoard(); hitmarker(true, true); G.slowmo = 2; AU.roar(z.g.position); hudToast('👹 BIG GREG IS DOWN'); if (G.lv) G.lv.bossT = 3; } }
function l5Tick(lv, dt) { const z = lv.boss;
  if (lv.introT > 0) { lv.introT -= dt; G.portal.flash = Math.max(G.portal.flash, .6); if (Math.random() < dt * 3) G.shake = Math.max(G.shake, .3);
    if (lv.introT <= 0) { bossSpawn(lv); say('That\'s BIG GREG. Aim for the head!', 'When he raises his arms — JUMP over the shockwave!'); } setObj(lvTitle(), '⚠️ something is coming…', null); return; }
  if (!z) return; setObj('👹 BIG GREG', z.dead ? '💀 DOWN' : `${Math.ceil(z.hp)} / ${z.max}` + (z.bs === 'dazed' ? ' · 💫 DAZED ×1.5' : ''), z.hp / z.max, true);
  if (!z.dead) { lv.mT = (lv.mT || 8) - dt; if (lv.mT <= 0) { lv.mT = rnd(8, 11); if (lvAlive() < 3) lvSpawn(lv.R, { runner: false, cap: 6 }); } }
  if (z.dead) { lv.bossT -= dt; if (lv.bossT <= 0) lvWin('You took down BIG GREG! Boom Range is safe… for now.'); } }

/* ================= 13 · GUN LEVELS 1–5 — earn XP, the Viper evolves ================= */
const GKEY = 'boomrange.remake.gun';
const GX = (() => { try { return Object.assign({ xp: 0 }, JSON.parse(localStorage.getItem(GKEY) || '{}')); } catch (_) { return { xp: 0 }; } })();
const saveGX = () => { try { localStorage.setItem(GKEY, JSON.stringify(GX)); } catch (_) {} };
const GUN = [null,
  { name: 'VIPER', xp: 0, mag: 12, dmg: 34, rate: .105, rk: 1, auto: false, perk: 'the classic P-9' },
  { name: 'VIPER-R', xp: 100, mag: 15, dmg: 40, rate: .1, rk: .92, auto: false, perk: '🔴 red-dot sight · 15-round mag · +damage' },
  { name: 'VIPER-X', xp: 300, mag: 18, dmg: 44, rate: .085, rk: .7, auto: false, perk: '🔺 compensator (less kick) · laser sight · faster trigger' },
  { name: 'VIPER-AUTO', xp: 650, mag: 24, dmg: 46, rate: .075, rk: .62, auto: true, perk: '⚡ FULL AUTO (hold LMB) · 24-round drum · glowing slide' },
  { name: 'GOLDEN VIPER', xp: 1200, mag: 30, dmg: 52, rate: .068, rk: .55, auto: true, perk: '👑 EXPLOSIVE HEADSHOTS · 30 rounds · solid gold' }];
const gunLv = () => { let n = 1; for (let i = 2; i <= 5; i++) if (GX.xp >= GUN[i].xp) n = i; return n; };
const GL = () => GUN[G && G.gl || 1];
const XPV = { kills: 10, heads: 3, limbs: 2, voided: 6, slams: 8 };
AU.levelup = () => { [523, 659, 784, 1047, 1319].forEach((f, i) => { L.tone('square', f, f, .16, .045, { when: i * .07, wet: .3 }); L.tone('sine', f * 2, f * 2, .3, .04, { when: i * .07, wet: .5 }); });
  L.tone('sawtooth', 220, 880, .5, .05, { wet: .4 }); [1047, 1568, 2093].forEach(f => L.tone('triangle', f, f, 1.2, .06, { when: .4, wet: .7, a: .02 })); burst(.6, .1, { hp: 5000, wet: .8, when: .35 }); };
function gainXP(v, why) { if (!G || v <= 0) return; const before = gunLv(); GX.xp += v; saveGX(); G.xpPop = (G.xpPop || 0) + v; G.xpPopT = 1.4;
  const after = gunLv(); if (after > before) gunLevelUp(after); }
function xpTick(dt) { const S = G.stats, P = G.xpS || (G.xpS = Object.assign({}, S)); let v = 0;
  for (const k in XPV) { const d = S[k] - (P[k] || 0); if (d > 0) v += d * XPV[k]; P[k] = S[k]; } if (v) gainXP(v);
  const U = G.ui, n = G.gl, nx = GUN[n + 1], cur = GUN[n].xp, k = nx ? (GX.xp - cur) / (nx.xp - cur) : 1;
  const h = `<b>LV ${n}</b><i><u style="transform:scaleX(${clamp(k, 0, 1).toFixed(3)})"></u></i><small>${nx ? `${GX.xp - cur} / ${nx.xp - cur} XP` : 'MAX ★'}</small>`; if (U.gxp._h !== h) { U.gxp.innerHTML = h; U.gxp._h = h; }
  G.xpPopT = (G.xpPopT || 0) - dt; U.xpp.style.opacity = G.xpPopT > 0 ? Math.min(1, G.xpPopT * 2) : 0; if (G.xpPopT > 0 && U.xpp._v !== G.xpPop) { U.xpp.textContent = '+' + G.xpPop + ' XP'; U.xpp._v = G.xpPop; } if (G.xpPopT <= 0) G.xpPop = 0; }
function gunLevelUp(n) { G.gl = n; const D = GUN[n]; applyGun(); G.ammo = D.mag; G.reloading = false; G.mag.visible = true; G.mag.position.set(0, 0, 0); AU.levelup(); G.insp = 3.2; buzz([40, 60, 40, 60, 120]);
  const U = G.ui; U.lvup.innerHTML = `<small>🔫 GUN LEVEL UP!</small><b>LV ${n} · ${D.name}</b><span>${D.perk}</span>`; U.lvup.classList.remove('go'); void U.lvup.offsetWidth; U.lvup.classList.add('go');
  clearTimeout(G.lvupId); G.lvupId = setTimeout(() => G && G.ui.lvup.classList.remove('go'), 5200); confetti();
  if (G.gary) { G.gary.mode = 'glare'; G.gary.mt = 1.5; } }
function confetti() { const U = G.ui; for (let i = 0; i < 46; i++) { const e = document.createElement('i'); e.className = 'cf'; const c = pick(['#f2c230', '#37e6ff', '#ff5a3a', '#7cff6a', '#ffffff', '#ff6ad5']);
    e.style.cssText = `left:${rnd(20, 80)}%;background:${c};--dx:${rnd(-260, 260) | 0}px;--dy:${rnd(-320, -120) | 0}px;--r:${rnd(-720, 720) | 0}deg;animation-delay:${rnd(0, .25).toFixed(2)}s;width:${rnd(6, 11) | 0}px;height:${rnd(10, 18) | 0}px`; U.el.appendChild(e); setTimeout(() => e.remove(), 2600); } }
/* attachments: built fresh for the current level (everything from lower levels stays) */
function applyGun() { const n = G.gl, g = G.gun; (G.gAtt || []).forEach(o => o.parent && o.parent.remove(o)); G.gAtt = [];
  const add = (o, par) => { (par || g).add(o); G.gAtt.push(o); o.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); return o; };
  const blk = MS({ color: n >= 5 ? 0xffcf3a : 0x16171a, metalness: .7, roughness: n >= 5 ? .2 : .45 }), red = new T.MeshBasicMaterial({ color: 0xff2a1a }), glass = MS({ color: 0x5a1010, transparent: true, opacity: .28, roughness: .05, metalness: .2, depthWrite: false });
  // slide / frame finish
  G.slideMesh.material = n >= 5 || G.golden ? G.goldM : G.slideM0;
  if (n >= 2) { const rd = new T.Group(); rd.position.set(0, .029, .03); add(rd, G.slide); const hb = new T.Mesh(boxGeo(.02, .004, .026), blk); hb.position.y = .002; rd.add(hb);
    [-1, 1].forEach(s => { const w = new T.Mesh(boxGeo(.0025, .016, .006), blk); w.position.set(s * .0088, .011, -.008); rd.add(w); }); const top = new T.Mesh(boxGeo(.02, .0025, .008), blk); top.position.set(0, .019, -.008); rd.add(top);
    const gl = new T.Mesh(new T.PlaneGeometry(.016, .014), glass); gl.position.set(0, .011, -.008); gl.rotation.x = -.15; rd.add(gl); const dot = new T.Mesh(new T.SphereGeometry(.0009, 8, 6), red); dot.position.set(0, .0115, -.006); rd.add(dot);
    // extended baseplate on both mags
    [G.mag, G.mag2].forEach(M => { if (!M) return; const e = new T.Mesh(boxGeo(.024, .016, .044), blk); e.position.set(0, -.148, .064); e.rotation.x = -.05; add(e, M); }); }
  if (n >= 3) { const comp = new T.Group(); comp.position.set(0, .015, -.15); add(comp); const cb = new T.Mesh(boxGeo(.024, .026, .03), blk); comp.add(cb);
    [-1, 1].forEach(s => [0, 1].forEach(k => { const p = new T.Mesh(boxGeo(.002, .006, .005), MS({ color: 0x050505 })); p.position.set(s * .0121, .006, -.006 + k * .009); comp.add(p); }));
    const tp = new T.Mesh(boxGeo(.012, .002, .006), MS({ color: 0x050505 })); tp.position.set(0, .0131, -.004); comp.add(tp);
    const lz = new T.Group(); lz.position.set(0, -.032, -.1); add(lz); const lb = new T.Mesh(boxGeo(.02, .014, .036), blk); lz.add(lb); const le = new T.Mesh(new T.CylinderGeometry(.0025, .0025, .002, 10), red); le.rotation.x = PI / 2; le.position.set(.004, 0, -.0185); lz.add(le);
    G.flash.position.z = -.18; } else G.flash.position.z = -.15;
  if (n >= 4) { const cy = new T.MeshBasicMaterial({ color: n >= 5 ? 0xfff2a0 : 0x37e6ff }); [-1, 1].forEach(s => { const st = new T.Mesh(boxGeo(.0012, .003, .1), cy); st.position.set(s * .0124, .008, -.03); add(st, G.slide); });
    [G.mag, G.mag2].forEach(M => { if (!M) return; const d = new T.Group(); d.position.set(0, -.158, .064); if (M === G.mag2) d.scale.setScalar(.75); add(d, M); const dr = new T.Mesh(new T.CylinderGeometry(.031, .031, .026, 22), blk); dr.rotation.z = PI / 2; d.add(dr);
      const cap = new T.Mesh(new T.CylinderGeometry(.021, .021, .028, 22), MS({ color: n >= 5 ? 0xfff0b0 : 0x2a2e35, metalness: .9, roughness: .3 })); cap.rotation.z = PI / 2; d.add(cap); const rg = new T.Mesh(new T.TorusGeometry(.031, .0018, 6, 22), cy); rg.rotation.y = PI / 2; rg.position.x = .013; d.add(rg); }); }
  if (n >= 4 && G.wmag) { const wd = new T.Mesh(new T.CylinderGeometry(.031, .031, .026, 16), blk); wd.rotation.z = PI / 2; wd.position.y = -.07; add(wd, G.wmag.m); wd.castShadow = true; }
  if (n >= 5) G.gun.traverse(o => { if (o.isMesh && o.material && o.material.color && o.material.map && o.material.map === G.X.stipple.map) o.material = G.goldFrame || (G.goldFrame = MS({ map: G.X.stipple.map, normalMap: G.X.stipple.normalMap, color: 0xe8b830, metalness: .9, roughness: .3 })); });
  G.ui.gname.textContent = `P-9 “${GUN[n].name}” · 9MM`; }
/* the laser (LV 3+): a thin red line from the muzzle + a dot where it lands */
function laserInit() { const geo = new T.CylinderGeometry(.0035, .0035, 1, 6, 1, true); geo.translate(0, .5, 0); geo.rotateX(PI / 2);
  G.lzB = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false })); G.lzB.frustumCulled = false; G.scene.add(G.lzB);
  G.lzD = new T.Mesh(new T.SphereGeometry(.025, 10, 8), new T.MeshBasicMaterial({ color: 0xff3a2a })); G.scene.add(G.lzD); G.lzN = 0; }
function laserTick() { const on = (G.gl >= 3 || G.vr) && !G.pl.dead && !G.reloading && G.insp <= 0 && !G.pl.hang && !G.pl.mantle && (G.busyK || 0) < .5 && (G.sprK || 0) < .5; G.lzB.visible = G.lzD.visible = on; if (!on) return;
  const cam = G.vr ? G.aim : G.cam, ads = G.ads, f = V3(0, 0, -1).applyQuaternion(cam.quaternion), r = V3(1, 0, 0).applyQuaternion(cam.quaternion), u = V3(0, 1, 0).applyQuaternion(cam.quaternion);
  const m = G.vr ? cam.position.clone() : cam.position.clone().addScaledVector(f, .45).addScaledVector(r, .11 * (1 - ads)).addScaledVector(u, -.12 * (1 - ads * .4));
  if (++G.lzN % 3 === 0 || !G.lzHit) { G.lzList = rayList(); }
  G.rc.set(cam.position, f); G.rc.far = 80; const hs = G.rc.intersectObjects(G.lzList, false); let h = null; for (const x of hs) if (x.object.visible) { h = x; break; }
  const end = h ? h.point : cam.position.clone().addScaledVector(f, 80); G.lzHit = !!h; G.lzD.position.copy(end); G.lzD.visible = !!h; G.lzD.scale.setScalar(.6 + end.distanceTo(cam.position) * .04);
  const d = end.clone().sub(m), len = d.length(); G.lzB.position.copy(m); G.lzB.lookAt(end); G.lzB.scale.set(1, 1, len); G.lzB.material.opacity = .28 * (1 - ads * .6); }
/* 👑 LV 5: headshots explode */
function boomHead(z, p, dir) { AU.slam(p); G.shake = Math.max(G.shake, .25);
  for (let i = 0; i < 10; i++) puff(p, { c: pick([0xffb040, 0xff6a20, 0x5a0a0a]), life: .6, s0: .1, s1: .9, o: .7, v: V3(rnd(-2, 2), rnd(-.5, 2.5), rnd(-2, 2)) });
  for (let i = 0; i < 10; i++) puff(p, { spark: true, c: 0xffd27a, life: .4, s0: .05, s1: .02, o: 1, g: 8, v: V3(rnd(-5, 5), rnd(0, 5), rnd(-5, 5)) });
  if (!z.boss) { if (!z.parts.head.gone) { const sp = G.splat, sm = G.slowmo; redMist(z, dir); G.splat = sp; G.slowmo = Math.max(sm, .15); hudToast(pick(['👑💥 HEAD-BOOM', '👑💥 golden pop', '👑💥 KABLOOEY'])); } } else bossHit(z, p, false, 30);
  G.zombies.forEach(o => { if (o === z || o.dead || o.boss) return; const d = o.g.position.distanceTo(p); if (d < 3.2) { const k = V3(o.g.position.x - p.x, 0, o.g.position.z - p.z).normalize(); if (o.rag) ragImpulse(o, p, k, 3); else { o.kb.addScaledVector(k, 4 * (1 - d / 3.2)); o.stun = Math.max(o.stun, 1); o.hp -= 20; } } }); }

/* ================= 14 · 📱 phone: touch controls ================= */
const isTouch = () => !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
function unlock() { if (G.touch) { G.tLock = false; onLockChange(); } else { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) {} } }
function vkey(code, down) { key({ type: down ? 'keydown' : 'keyup', code, key: code === 'Space' ? ' ' : code.slice(-1).toLowerCase(), repeat: false, shiftKey: false, preventDefault() {} }); }
const buzz = ms => { try { if (G && G.vr) { vrPulse('right', .5, ms); vrPulse('left', .5, ms); } if (G && G.touch && navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
function touchInit() {
  const U = G.ui, tc = U.tc = document.createElement('div'); tc.className = 'tc';
  tc.innerHTML = `<div class="tlook"></div><div class="tjoy"><i></i></div>
  <button type="button" class="tb tfire" data-k="fire">🔫</button><button type="button" class="tb tads" data-k="ads">🎯</button><button type="button" class="tb tjump" data-k="Space">⤒</button>
  <button type="button" class="tb tcro" data-k="KeyC">⤓</button><button type="button" class="tb trel" data-k="KeyR">↻</button><button type="button" class="tb tuse" data-k="KeyE">E</button>
  <button type="button" class="tb tgrab" data-k="grab">✊</button><button type="button" class="tb tzom" data-k="KeyZ">🧟</button><button type="button" class="tb tpause" data-k="pause">⏸</button>`;
  U.el.appendChild(tc);
  const q = s => tc.querySelector(s); Object.assign(U, { tJoy: q('.tjoy'), tKnob: q('.tjoy i'), tUse: q('.tuse'), tGrab: q('.tgrab'), tZom: q('.tzom'), tAds: q('.tads') });
  const S = G.tt = { joy: null, look: new Map() };
  const look = (id, x, y) => { const L0 = S.look.get(id); if (!L0) return; const dx = x - L0.x, dy = y - L0.y; L0.x = x; L0.y = y; if (!G.locked || G.pl.dead) return;
    const k = .0062 * Q.sens * (1 - G.ads * .45); G.pl.yaw -= dx * k; G.pl.pitch = clamp(G.pl.pitch - dy * k, -1.52, 1.52); G.sway.x += dx * .0003; G.sway.y += dy * .0003; };
  const stop = e => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); };
  // left 45% = a joystick that appears under your thumb · the rest = drag to look
  const lz = q('.tlook');
  lz.addEventListener('pointerdown', e => { stop(e); try { lz.setPointerCapture(e.pointerId); } catch (_) {}
    if (e.clientX < G.W * .45 && !S.joy) { S.joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; U.tJoy.style.left = e.clientX + 'px'; U.tJoy.style.top = e.clientY + 'px'; U.tJoy.classList.add('on'); }
    else S.look.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  lz.addEventListener('pointermove', e => { stop(e); const J = S.joy; if (J && J.id === e.pointerId) { let dx = e.clientX - J.x, dy = e.clientY - J.y; const d = Math.hypot(dx, dy), m = 52; if (d > m) { dx *= m / d; dy *= m / d; } J.dx = dx / m; J.dy = dy / m; U.tKnob.style.transform = `translate(${dx}px,${dy}px)`; } else look(e.pointerId, e.clientX, e.clientY); });
  const up = e => { stop(e); const J = S.joy; if (J && J.id === e.pointerId) { S.joy = null; U.tKnob.style.transform = ''; U.tJoy.classList.remove('on'); U.tJoy.style.left = U.tJoy.style.top = ''; } S.look.delete(e.pointerId); };
  lz.addEventListener('pointerup', up); lz.addEventListener('pointercancel', up);
  tc.querySelectorAll('.tb').forEach(b => { const k = b.dataset.k;
    b.addEventListener('pointerdown', e => { stop(e); try { b.setPointerCapture(e.pointerId); } catch (_) {} b.classList.add('dn'); if (!G.locked || G.pl.dead) return;
      if (k === 'fire') { G.trigHeld = true; G.trigger0 = true; fire(); S.look.set(e.pointerId, { x: e.clientX, y: e.clientY }); } // drag the fire button to aim while shooting
      else if (k === 'ads') G.adsHeld = !G.adsHeld;
      else if (k === 'grab') { if (G.grab) releaseGrab(); else if (!tryGrab()) hudToast('✊ get closer'); }
      else if (k === 'pause') unlock();
      else vkey(k, true); });
    b.addEventListener('pointermove', e => { stop(e); if (k === 'fire') look(e.pointerId, e.clientX, e.clientY); });
    const bu = e => { stop(e); b.classList.remove('dn'); if (k === 'fire') { G.trigHeld = false; S.look.delete(e.pointerId); } else if (!['ads', 'grab', 'pause'].includes(k)) vkey(k, false); };
    b.addEventListener('pointerup', bu); b.addEventListener('pointercancel', bu);
    ['click', 'contextmenu'].forEach(t => b.addEventListener(t, stop)); });
}
function touchTick() { const U = G.ui, J = G.tt.joy, K = G.keys, on = G.locked && !G.pl.dead && !overlayUp(); U.tc.classList.toggle('on', on); if (!on) return;
  const dx = J ? J.dx : 0, dy = J ? J.dy : 0; K.KeyW = dy < -.3; K.KeyS = dy > .3; K.KeyA = dx < -.3; K.KeyD = dx > .3; K.ShiftLeft = dy < -.82;
  const P = G.pl.p, nearZ = !G.pl.hang && G.zombies.some(z => !z.dead && !z.boss && !z.rag && !z.getup && Math.hypot(z.g.position.x - P.x, z.g.position.z - P.z) < 1.9);
  U.tGrab.classList.toggle('show', nearZ || !!G.grab); U.tGrab.classList.toggle('act', !!G.grab);
  U.tUse.classList.toggle('show', !!G.nearConsole || !!(G.lv && G.lv.near)); U.tZom.classList.toggle('show', !G.lv);
  if (!!G.adsHeld !== U.tAds.classList.contains('act')) U.tAds.classList.toggle('act', !!G.adsHeld); }

function start(ctx) {
  if (G) return; L = RMK._lib; if (!L) return; ctx = ctx || {}; const lvN = ctx.level | 0;
  G = { ctx, exit: ctx && ctx.exit, keys: {}, press: {}, t: 0, sol: [], stat: [], dummies: [], plates: [], zombies: [], gibs: [], nums: [], stats: { shots: 0, hits: 0, heads: 0, kills: 0, limbs: 0, voided: 0, slams: 0 }, ammo: 12, lastShot: -1, bloom: 0, camKick: 0, shake: 0, dmgK: 0, hmT: 0, slowmo: 0, birdT: 6, flashT: 0, tracerT: 0, smokeN: 0, tagT: 0, locked: false };
  G.pl = { p: V3(0, 0, 17.2), v: V3(), yaw: 0, pitch: 0, eye: 1.62, onG: true, crouch: false, slide: 0, lastSlide: -9, sprint: false, sprintMem: 0, stepPh: 0, bobA: 0, land: 0, roll: 0, slideRoll: 1, hp: 100, dead: false, hang: null, mantle: null, mantleCd: 0, hangCd: 0, slowT: 0, held: 0 };
  G.touch = isTouch(); if (G.touch) { let saved = null; try { saved = localStorage.getItem(QKEY); } catch (_) {} if (!saved) { Q.ultra = false; Q.blur = false; Q.sens = 1.1; } }
  hudInit(ctx.root); if (G.touch) { G.ui.el.classList.add('touch'); touchInit(); }
  G.onVis = () => { if (document.hidden && G && G.touch && G.locked) unlock(); }; document.addEventListener('visibilitychange', G.onVis);
  const r = G.r = new T.WebGLRenderer({ canvas: G.ui.cv, antialias: true, powerPreference: 'high-performance' }); r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.physicallyCorrectLights = false; G.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
  G.scene = new T.Scene(); G.vmScene = new T.Scene(); G.cam = new T.PerspectiveCamera(74, 1, .05, 3200); G.vmCam = new T.PerspectiveCamera(54, 1, .005, 5); G.rc = new T.Raycaster();
  G.geo = { sph: new T.SphereGeometry(1, 14, 10) };
  G.X = buildTextures(); G.scanT = scanTex(); G.quadT = (() => { const c = cnv(64, 64), g = c.getContext('2d'); g.fillStyle = '#f2c230'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#111'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); const t2 = mkTex(c); return t2; })();
  buildSky();
  const hemi = G.hemi = new T.HemisphereLight(0x8fb4d8, 0x10141a, .5); G.scene.add(hemi); const sun = G.sun = new T.DirectionalLight(0xe6f0ff, 2.3); sun.castShadow = true; const sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 300; sun.shadow.bias = -.00035; sun.shadow.normalBias = .025; G.scene.add(sun, sun.target);
  const rim = G.rim = new T.DirectionalLight(0x37e6ff, .6); rim.position.set(-1, .3, -1); G.scene.add(rim);
  G.vmScene.add(new T.HemisphereLight(0x8fb4d8, 0x10141a, .8)); const vs = new T.DirectionalLight(0xe6f0ff, 1.5); vs.position.set(1, 2, 1); G.vmScene.add(vs); const vr = new T.DirectionalLight(0x37e6ff, .5); vr.position.set(-1, 0, -1); G.vmScene.add(vr);
  fxInit(); buildPlatform(); scoreboard(); G.gary = makeGary(); G.zp = zPalettes();
  if (lvN > 0) lvBuild(lvN); else { consolePad(); portal();
  coverBlock(-6, 2, 3, 1.1, .8); coverBlock(7, -2, .8, 1.6, 3); coverBlock(-12, -10, 2.4, 2.4, 2.4, .4); coverBlock(12, 8, 4, .9, .8, .2); coverBlock(-18, 6, .8, 1.3, 4); coverBlock(2, -14, 2, 1, .8);
  [-10, -5, 0, 5, 10].forEach(x => makeDummy(x, 5)); [-7.5, 2.5, 7.5].forEach(x => makeDummy(x, -6)); makeDummy(-2.5, -16);
  [[-9, 'round'], [-3, 'rect'], [3, 'round'], [9, 'rect']].forEach(([x, k]) => makePlate(x, -26, k));
  // 🤫 a rubber duck, somewhere out in the void
  { const d = new T.Group(), y = MS({ color: 0xffd21a, roughness: .35 }); mesh(G.geo.sph, y, [0, 0, 0], d, { s: [.16, .12, .2] }); mesh(G.geo.sph, y, [0, .13, .1], d, { s: [.09, .09, .09] }); mesh(new T.ConeGeometry(.035, .08, 8), MS({ color: 0xff7a1a }), [0, .12, .2], d, { r: [PI / 2, 0, 0] });
    const I = G.isles[3]; d.position.set(0, .4, 0); I.g.add(d); d.traverse(o => { if (o.isMesh) o.userData.kind = 'duck'; }); G.duck = d; } }
  buildPistol(); vmInit(); vmExtrasInit(); bulletsInit(); G.gl = gunLv(); applyGun(); G.ammo = GL().mag; laserInit(); G.gHand = buildGrabHand(); G.gArm = buildGrabArm(); zapInit(); blurInit(); vrInit();
  applyQuality(); G.onResize = () => resize(); window.addEventListener('resize', G.onResize); document.addEventListener('pointerlockchange', onLockChange);
  if (lvN === 0) wideBuild(); tabInit(); ambientStart(); drawBoard(); G.last = 0; G.raf = requestAnimationFrame(frame);
  if (lvN > 0) { const D = LVL[lvN], U = G.ui; U.click.innerHTML = `<h3>LEVEL ${lvN} ${D.icon}</h3><h1>${D.name}</h1><h3 style="opacity:.8;letter-spacing:1px">${D.obj}</h3><h3 style="opacity:.55;font-size:13px">CLICK TO START · ESC to pause</h3>`;
    U.hint.innerHTML = U.hint.innerHTML.replace(' · <b>Z</b> spawn zombie', ''); G.hintT = 0; U.hint.style.display = 'none'; G.pl.yaw = 0; }
  if (G.touch) G.ui.click.innerHTML = G.ui.click.innerHTML.replace('CLICK TO PLAY', 'TAP TO PLAY').replace('CLICK TO START', 'TAP TO START').replace('ESC to pause', '⏸ to pause');
  if (lvN > 0) {} else if (ctx.level === undefined) lvSelShow(true, 'menu'); else hudToast('🎯 BOOM RANGE: REIMAGINED · training ground');
}
function stop() {
  if (!G) return; cancelAnimationFrame(G.raf); if (G.vr) { try { G.r.setAnimationLoop(null); G.vrS && G.vrS.removeEventListener('end', vrExit); G.vrS && G.vrS.end(); } catch (_) {} G.vr = false; } ambientStop(); try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) {}
  window.removeEventListener('resize', G.onResize); document.removeEventListener('pointerlockchange', onLockChange); document.removeEventListener('visibilitychange', G.onVis); clearTimeout(G.toastId);
  if (G.gary) G.scene.remove(G.gary.O); // Gary's parts are shared with the classic game: never dispose them
  if (G.gHand && !G.gHand.parent) G.scene.add(G.gHand);
  const seen = new Set(); [G.scene, G.vmScene, G.post].forEach(s => s && s.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) [].concat(o.material).forEach(m => { if (seen.has(m)) return; seen.add(m); ['map', 'normalMap', 'emissiveMap', 'alphaMap'].forEach(k => m[k] && !seen.has(m[k]) && (seen.add(m[k]), m[k].dispose())); m.dispose(); }); }));
  if (G.rt) G.rt.dispose(); if (G.env) G.env.dispose(); G.r.dispose(); G.ui.el.remove(); G = null;
}
RMK.game = { start, stop, key, ptr, get on() { return !!G; }, _: () => G, _UP: () => UP, _fire: () => fire(), _sim: (n, dt = .033) => { for (let i = 0; i < n && G; i++) logic(dt); }, _spawn: p => spawnZombie(p), _hit: (z, part) => zHit(z, part, z.parts[part].grp.getWorldPosition(V3()), V3(0, 0, 1), V3(0, 0, -1), 34),
  _vrSim: () => vrSetup(), _vrExit: () => vrExit(), _sky: a => skyBolt(a), _grab: () => tryGrab(), _release: () => releaseGrab(), _die: z => { G.pl.hp = 1; hurtPlayer(5, z || null, 'bite'); }, _render: () => render(.016), _lv: n => lvGo(n), _lvBegin: () => lvBegin(), _LP: LP, _LVL: LVL, _GX: GX, _xp: v => gainXP(v), _boom: z => boomHead(z, z.head.getWorldPosition(V3()), V3(0, 0, -1)) };
})();
