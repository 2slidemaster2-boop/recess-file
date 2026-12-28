/* =====================================================================================
   BOOM RANGE: REIMAGINED  ·  remake/remake.js
   A whole-game remake that lives next to the classic game. Loaded by the classic game's
   "✨ Reimagine" button (fix308.js), drawn on its own layer, with its own renderer + audio.

   Flow:  🌌 hyperspace jump → ⚪ flash → ⚡ BOOM / RANGE slam in (hot streaks + sparks)
          → ⌨️ PRESS ANY KEY → 🏠 start screen (live 3D volcano world, Gary, START / SETTINGS / BACK TO BOOM)

   Sections:  0 setup · 1 settings · 2 audio · 3 fx canvas (sparks, bolts) · 4 hyperspace · 5 title slam
              6 3D world · 7 Gary · 8 start screen UI · 9 lifecycle
   ===================================================================================== */
(() => {
'use strict';
const RMK = window.RMK = window.RMK || { on: false };
const T = window.THREE;
const PI = Math.PI, TAU = PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;

/* ---------------- 0 · setup: fonts + styles ---------------- */
{
  const l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Saira:ital,wght@1,900&family=Russo+One&family=Chakra+Petch:wght@500;700&display=swap';
  document.head.appendChild(l);
  const st = document.createElement('style'); st.textContent = `
#rmkRoot{position:fixed;inset:0;z-index:2147483000;background:#000;overflow:hidden;font-family:'Chakra Petch',system-ui,sans-serif;color:#eaf6ff;user-select:none;-webkit-user-select:none;outline:none;cursor:default}
#rmkRoot canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#rmkRoot .fx{pointer-events:none;z-index:5}
#rmkRoot .press{position:absolute;left:0;right:0;bottom:12%;text-align:center;font:700 clamp(14px,2.2vw,22px) 'Chakra Petch',sans-serif;transition:opacity .35s;letter-spacing:.5em;color:#bff6ff;text-shadow:0 0 12px #37e6ff;opacity:0;z-index:6}
#rmkRoot .press.on{animation:rmkBlink 1.1s steps(2,end) infinite}
#rmkRoot .press.on{opacity:1}
@keyframes rmkBlink{50%{visibility:hidden}}
#rmkRoot .menu{position:absolute;inset:0;z-index:4}
#rmkRoot .menu .logo{opacity:0;transition:opacity .35s}
#rmkRoot .menu.show .logo{opacity:1}
#rmkRoot .menu .btn{opacity:0;translate:-80px 0;transition:opacity .4s ease var(--d,0s),translate .6s cubic-bezier(.2,.9,.25,1.12) var(--d,0s),transform .12s,border-color .12s,box-shadow .12s,background .12s}
#rmkRoot .menu.show .btn{opacity:1;translate:0 0}
#rmkRoot .menu .btn:nth-child(2){--d:.09s}#rmkRoot .menu .btn:nth-child(3){--d:.18s}
#rmkRoot .menu .ticker{translate:0 40px;transition:translate .6s cubic-bezier(.2,.9,.3,1) .3s}
#rmkRoot .menu.show .ticker{translate:0 0}
#rmkRoot .menu .ver{opacity:0;transition:opacity .8s .5s}#rmkRoot .menu.show .ver{opacity:1}
#rmkRoot .logo{position:absolute;left:50%;top:4%;transform:translateX(-50%);text-align:center;cursor:pointer;font-family:'Saira',Impact,sans-serif;font-weight:900;font-style:italic;line-height:.84;white-space:nowrap;filter:drop-shadow(0 0 14px #2a9bff)}
#rmkRoot .logo .w{display:block;font-size:clamp(46px,10vw,124px);transform:skewX(-6deg);padding:0 .08em;background:linear-gradient(180deg,#fff 10%,#9ff3ff 45%,#2a7bff 80%,#1a3a9a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px #061026;letter-spacing:.02em}
#rmkRoot .logo .w2{margin-left:.9em}
#rmkRoot .logo .tag{display:inline-block;margin-top:8px;font:700 clamp(10px,1.3vw,14px) 'Chakra Petch',sans-serif;letter-spacing:.6em;color:#ffb36b;text-shadow:0 0 10px #ff6a1a;transform:skewX(-14deg)}
#rmkRoot .logo .tag{animation:rmkNeon 6s infinite}
@keyframes rmkNeon{0%,61%,63%,65%,100%{opacity:1;text-shadow:0 0 10px #ff6a1a}62%,64%{opacity:.25;text-shadow:none}}
#rmkRoot .logo.hit{animation:rmkHit .32s}
@keyframes rmkHit{0%{transform:translateX(-50%) scale(1.06,.88)}35%{transform:translateX(-50%) scale(.96,1.06)}100%{transform:translateX(-50%) scale(1)}}
#rmkRoot .logo.zap .w{filter:brightness(1.8) drop-shadow(0 0 6px #fff)}
#rmkRoot .btns{position:absolute;left:clamp(16px,7vw,110px);top:50%;transform:translateY(-30%);display:flex;flex-direction:column;gap:14px;width:min(390px,calc(100vw - 32px))}
#rmkRoot .btn{white-space:nowrap}
#rmkRoot.inMenu .skip{display:none}
#rmkRoot .btn{position:relative;display:flex;align-items:center;gap:14px;padding:14px 22px;font:700 clamp(17px,2vw,22px) 'Chakra Petch',sans-serif;letter-spacing:.18em;color:#eaf6ff;text-align:left;cursor:pointer;
  background:linear-gradient(100deg,rgba(8,22,46,.92),rgba(20,12,44,.86));border:2px solid #2a6aa8;transform:skewX(-14deg);transition:transform .12s,border-color .12s,box-shadow .12s,background .12s;box-shadow:0 6px 0 #04101f,0 0 0 #37e6ff}
#rmkRoot .btn>span{display:inline-block;transform:skewX(14deg)}
#rmkRoot .btn i{font-style:normal;font-size:.8em;width:1.4em;display:inline-block;transform:skewX(14deg)}
#rmkRoot .btn small{margin-left:auto;font:500 11px 'Chakra Petch',sans-serif;letter-spacing:.1em;color:#8fb6d8;transform:skewX(14deg)}
#rmkRoot .btn:hover,#rmkRoot .btn.sel{transform:skewX(-14deg) translateX(10px);border-color:#7df9ff;box-shadow:0 6px 0 #04101f,0 0 24px -2px #37e6ff;background:linear-gradient(100deg,rgba(14,46,90,.95),rgba(40,18,80,.9))}
#rmkRoot .btn:active{transform:skewX(-14deg) translate(10px,4px);box-shadow:0 2px 0 #04101f,0 0 24px -2px #37e6ff}
#rmkRoot .btn.start{border-color:#ff8a2a;background:linear-gradient(100deg,rgba(70,22,6,.94),rgba(40,10,30,.9))}
#rmkRoot .btn.start:hover,#rmkRoot .btn.start.sel{border-color:#ffd02b;box-shadow:0 6px 0 #1f0804,0 0 26px -2px #ff8a2a}
#rmkRoot .ticker{position:absolute;left:0;right:0;bottom:0;height:34px;background:linear-gradient(90deg,#120608,#1a0a06 50%,#120608);border-top:2px solid #ff6a1a;overflow:hidden;display:flex;align-items:center;font:600 13px 'Chakra Petch',sans-serif;letter-spacing:.08em}
#rmkRoot .ticker b{position:relative;z-index:2;flex:none;height:100%;display:flex;align-items:center;padding:0 14px;background:#ff3a1a;color:#fff;letter-spacing:.2em;transform:skewX(-14deg);margin-left:-6px}
#rmkRoot .ticker .tr{white-space:nowrap;padding-left:100%;animation:rmkTick 70s linear infinite;color:#ffd8b0}
#rmkRoot .ticker .tr span{margin-right:70px}
@keyframes rmkTick{to{transform:translateX(-100%)}}
#rmkRoot .ver{position:absolute;right:14px;bottom:44px;font:500 11px 'Chakra Petch',sans-serif;color:#8a7a90;letter-spacing:.1em}
#rmkRoot .card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.9);opacity:0;pointer-events:none;width:min(460px,calc(100vw - 32px));max-height:calc(100vh - 60px);overflow:auto;padding:22px 24px;z-index:8;
  background:linear-gradient(160deg,rgba(10,20,40,.97),rgba(24,10,36,.97));border:2px solid #37e6ff;box-shadow:0 0 40px -6px #37e6ff,0 20px 60px #000;transition:opacity .18s,transform .18s}
#rmkRoot .card.on{opacity:1;transform:translate(-50%,-50%) scale(1);pointer-events:auto}
#rmkRoot .card h2{margin:0 0 4px;font:400 26px 'Russo One',sans-serif;transform:skewX(-10deg);color:#9ff3ff;letter-spacing:.04em}
#rmkRoot .card p{margin:8px 0;color:#c8d8ea;font-size:14px;line-height:1.45}
#rmkRoot .card .row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 0;border-bottom:1px solid #ffffff14;font-size:14px;letter-spacing:.05em}
#rmkRoot .card input[type=range]{width:150px;accent-color:#37e6ff}
#rmkRoot .card .tg{min-width:64px;padding:6px 10px;font:700 12px 'Chakra Petch',sans-serif;letter-spacing:.12em;background:#0a1a30;color:#9aa3b5;border:1px solid #2a4a6a;cursor:pointer}
#rmkRoot .card .tg.on{color:#061026;background:#37e6ff;border-color:#9ff3ff}
#rmkRoot .card .ok{margin-top:16px;width:100%;padding:11px;font:700 14px 'Chakra Petch',sans-serif;letter-spacing:.2em;background:#37e6ff;color:#061026;border:0;cursor:pointer;transform:skewX(-10deg)}
#rmkRoot .card .ok.alt{background:transparent;color:#9ff3ff;border:1px solid #37e6ff;margin-top:8px}
#rmkRoot .toast{position:absolute;left:50%;top:38%;transform:translateX(-50%);font:700 20px 'Chakra Petch',sans-serif;color:#ffd02b;text-shadow:0 0 14px #ff8a2a;z-index:9;pointer-events:none;opacity:0;transition:opacity .25s}
#rmkRoot .toast.on{opacity:1}
#rmkRoot .bub{position:absolute;left:0;top:0;z-index:3;pointer-events:none;padding:6px 12px;background:#fff;color:#111;border-radius:14px;font:700 15px 'Chakra Petch',sans-serif;box-shadow:0 4px 0 #0005;opacity:0;transition:opacity .2s;white-space:nowrap}
#rmkRoot .bub::after{content:'';position:absolute;left:50%;bottom:-7px;margin-left:-7px;border:7px solid transparent;border-top-color:#fff;border-bottom:0}
#rmkRoot .bub.on{opacity:1}
#rmkRoot .wflash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:1}
#rmkRoot .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:7}
#rmkRoot .skip{position:absolute;right:14px;top:12px;z-index:9;font:600 11px 'Chakra Petch',sans-serif;letter-spacing:.15em;color:#6a8aa8;background:none;border:1px solid #2a3a50;padding:5px 9px;cursor:pointer}
@media (max-height:520px){#rmkRoot .logo{top:3%}#rmkRoot .logo .w{font-size:clamp(30px,12vh,64px);-webkit-text-stroke:1px #061026}#rmkRoot .logo .tag{margin-top:4px;font-size:9px}#rmkRoot .btns{top:auto;bottom:44px;transform:none;gap:8px;width:min(300px,44vw)}#rmkRoot .btn{padding:8px 14px}#rmkRoot .btn small{display:none}#rmkRoot .card{max-height:88vh;overflow:auto}}
@media (max-width:640px){#rmkRoot .btns{left:16px;top:auto;bottom:56px;transform:none}#rmkRoot .btn{padding:11px 16px}#rmkRoot .btn small{display:none}}
`;
  document.head.appendChild(st);
}

/* ---------------- 1 · settings (saved per browser, best effort) ---------------- */
const SKEY = 'boomrange.remake.settings';
const S = { music: .6, sfx: .8, hi: true, skip: false };
try { Object.assign(S, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (_) {}
const saveS = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (_) {} };

/* ---------------- 2 · audio: a small studio (all synthesized) ----------------
   master → compressor → speakers · a convolution reverb (generated hall impulse) on a send bus ·
   every sound is layered (transient + body + tail), stereo-panned, and sent to the reverb. */
const A = { ac: null };
function impulse(ac, dur, decay) {
  const n = ac.sampleRate * dur | 0, b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp = lp * .6 + (Math.random() * 2 - 1) * .4; d[i] = lp * Math.pow(1 - k, decay) * (i < 90 ? i / 90 : 1); } }
  return b;
}
function audio() {
  if (A.ac) { if (A.ac.state === 'suspended') A.ac.resume().catch(() => {}); return A.ac; }
  try {
    const ac = A.ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .25; comp.connect(ac.destination);
    A.master = ac.createGain(); A.master.gain.value = .95; A.master.connect(comp);
    A.verb = ac.createConvolver(); A.verb.buffer = impulse(ac, 3.2, 2.6); A.verbOut = ac.createGain(); A.verbOut.gain.value = .55; A.verb.connect(A.verbOut); A.verbOut.connect(A.master);
    A.mus = ac.createGain(); A.mus.gain.value = S.music * .55; A.mus.connect(A.master);
    const ms = ac.createGain(); ms.gain.value = .18; A.mus.connect(ms); ms.connect(A.verb);
    A.sfx = ac.createGain(); A.sfx.gain.value = S.sfx; A.sfx.connect(A.master);
    A.sfxVerb = ac.createGain(); A.sfxVerb.gain.value = S.sfx; A.sfxVerb.connect(A.verb);
    const len = ac.sampleRate * 3, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; A.noise = b;
    const ws = A.crunch = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; ws[i] = Math.tanh(x * 3); }
  } catch (_) { A.ac = null; }
  return A.ac;
}
const now = () => A.ac ? A.ac.currentTime : 0;
// a voice's output: dry (panned) into the sfx bus + a reverb send. o: {pan, wet, out}
function vout(o = {}) {
  const ac = A.ac, g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null;
  if (p) { p.pan.value = clamp(o.pan || 0, -1, 1); g.connect(p); p.connect(o.out || A.sfx); } else g.connect(o.out || A.sfx);
  if (!o.out && (o.wet ?? .2) > 0) { const w = ac.createGain(); w.gain.value = o.wet ?? .2; g.connect(w); w.connect(A.sfxVerb); }
  return g;
}
function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
// tone: o = {when, a (attack), pan, wet, out}
function tone(type, f0, f1, dur, vol, o = {}) {
  const ac = audio(); if (!ac) return; const t = now() + (o.when || 0), s = ac.createOscillator(), g = ac.createGain();
  s.type = type; s.frequency.setValueAtTime(f0, t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  if (o.det) s.detune.value = o.det;
  env(g, t, o.a || .004, vol, dur); s.connect(g); g.connect(vout(o)); s.start(t); s.stop(t + (o.a || 0) + dur + .05);
}
// filtered noise: o = {type, q, when, a, pan, pan1, wet, out}
function nz(dur, vol, f0, f1, o = {}) {
  const ac = audio(); if (!ac) return; const t = now() + (o.when || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = A.noise; f.type = o.type || 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, o.a || .006, vol, dur); s.connect(f); f.connect(g);
  const out = vout(o); g.connect(out);
  if (o.pan1 !== undefined && out.context.createStereoPanner) { /* moving pan: rebuild with an automated panner */ g.disconnect(); const p = ac.createStereoPanner(); p.pan.setValueAtTime(clamp(o.pan || 0, -1, 1), t); p.pan.linearRampToValueAtTime(clamp(o.pan1, -1, 1), t + dur); g.connect(p); p.connect(out); }
  s.start(t, Math.random() * 2); s.stop(t + (o.a || 0) + dur + .05);
}
// modal (metal / bell): sine partials with their own decays. o = {when, pan, wet}
function modal(f, parts, vol, o = {}) { parts.forEach(([r, dec, amp]) => { tone('sine', f * r, f * r * .998, dec, vol * amp, { when: o.when, a: .001, pan: o.pan, wet: o.wet ?? .35 }); tone('sine', f * r * 1.004, f * r * 1.002, dec * .8, vol * amp * .4, { when: o.when, a: .001, pan: -(o.pan || 0) * .5, wet: o.wet ?? .35 }); }); }
// legacy helpers used by the music
function osc(type, f0, f1, dur, vol, when = 0, out) { tone(type, f0, f1, dur, vol, { when, out }); }
function noise(dur, vol, type, f0, f1, when = 0, q = 1, out) { nz(dur, vol, f0, f1, { type, when, q, out }); }
const SFX = {
  hyper() { // 2.6 s: sub swell + engine roar + rushing air + star whooshes flying past both ears + rising shimmer
    const ac = audio(); if (!ac) return; const t = now(), D = 2.55;
    { const s = ac.createOscillator(), g = ac.createGain(); s.type = 'sine'; s.frequency.setValueAtTime(30, t); s.frequency.exponentialRampToValueAtTime(58, t + D); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55, t + D * .9); g.gain.exponentialRampToValueAtTime(.0001, t + D + .15); s.connect(g); g.connect(vout({ wet: 0 })); s.start(t); s.stop(t + D + .2); }
    [-9, 9].forEach((det, i) => { const s = ac.createOscillator(), f = ac.createBiquadFilter(), sh = ac.createWaveShaper(), g = ac.createGain(); s.type = 'sawtooth'; s.detune.value = det; s.frequency.setValueAtTime(48, t); s.frequency.exponentialRampToValueAtTime(190, t + D);
      f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(140, t); f.frequency.exponentialRampToValueAtTime(3200, t + D); sh.curve = A.crunch;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.11, t + D * .85); g.gain.exponentialRampToValueAtTime(.0001, t + D + .1); s.connect(sh); sh.connect(f); f.connect(g); g.connect(vout({ pan: i ? .35 : -.35, wet: .15 })); s.start(t); s.stop(t + D + .2); });
    nz(D, .32, 250, 7000, { q: .7, a: D * .8, wet: .25 });
    for (let i = 0; i < 22; i++) { const k = Math.pow(i / 22, .55), side = i % 2 ? 1 : -1; nz(.22, .12 + k * .14, 3200, 500, { q: 1.6, when: .35 + k * 2.05, pan: side * .2, pan1: side, wet: .1 }); }
    [220, 330].forEach((f, i) => tone('sine', f, f * 4, D, .035, { a: D * .7, wet: .6, pan: i ? .5 : -.5 }));
  },
  boom() { // arrival: crack + sub drop + debris roar + big hall tail
    nz(.05, .5, 6000, 3000, { type: 'highpass', wet: .4 });
    tone('sine', 110, 26, 1.8, .7, { wet: .2 }); tone('triangle', 70, 30, .9, .25, { wet: .2 });
    nz(2.2, .45, 1400, 50, { type: 'lowpass', q: .5, wet: .6 });
  },
  whoosh(pan0 = -.9, pan1 = .2) { nz(.3, .35, 700, 2800, { q: 1.2, pan: pan0, pan1, a: .2, wet: .15 }); nz(.3, .12, 5000, 9000, { type: 'highpass', pan: pan0, pan1, a: .2, wet: 0 }); },
  clang(pan = 0) { // hammer on an anvil: strike transient + inharmonic ringing modes (with beating) + body thump + hall
    nz(.035, .6, 4000, 2500, { type: 'highpass', pan, wet: .2 });
    tone('sine', 190, 55, .18, .45, { pan, wet: .1 });
    modal(523, [[1, 2.4, 1], [2.32, 1.7, .6], [4.25, 1.2, .45], [6.63, .8, .3], [9.38, .55, .2], [12.6, .35, .14]], .13, { pan, wet: .4 });
  },
  sizzle(pan = 0) { // red-hot metal cooling off
    nz(1.6, .07, 7000, 3500, { type: 'highpass', a: .05, pan, wet: .15 });
    for (let i = 0; i < 12; i++) nz(.02, .08, rnd(3000, 8000), 2000, { q: 4, when: rnd(.05, 1.4), pan: pan + rnd(-.3, .3), wet: .1 });
  },
  zap(v = .05, pan = rnd(-.6, .6)) { // electric arc: stuttering square + crackling noise
    const ac = audio(); if (!ac) return; const t = now(), s = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); s.type = 'square';
    for (let i = 0; i < 14; i++) s.frequency.setValueAtTime(rnd(90, 1800), t + i * .012);
    f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = .8;
    g.gain.setValueAtTime(.0001, t); for (let i = 0; i < 14; i++) g.gain.setValueAtTime(Math.random() < .7 ? v : .0001, t + i * .012); g.gain.exponentialRampToValueAtTime(.0001, t + .2);
    s.connect(f); f.connect(g); g.connect(vout({ pan, wet: .3 })); s.start(t); s.stop(t + .22);
    nz(.18, v * 1.6, 9000, 5000, { type: 'highpass', pan, wet: .2 });
  },
  hover() { tone('sine', 1568, 1568, .12, .035, { wet: .35, pan: -.2 }); tone('sine', 2349, 2349, .09, .02, { when: .02, wet: .35, pan: .2 }); nz(.012, .05, 6000, 6000, { type: 'highpass', wet: 0 }); },
  click() { nz(.025, .35, 3200, 3200, { q: 2, wet: .1 }); tone('sine', 200, 60, .14, .4, { wet: .05 }); [523, 659, 784].forEach((f, i) => tone('triangle', f, f, .22, .045, { when: .01 + i * .012, wet: .4 })); },
  thunder(d = 0) { const p = rnd(-.7, .7);
    nz(.3, .35, 3000, 500, { type: 'highpass', when: d, pan: p, wet: .5 });
    nz(3.4, .4, 500, 45, { type: 'lowpass', q: .4, when: d + .05, a: .25, pan: p * .6, wet: .7 });
    tone('sine', 55, 28, 2.4, .3, { when: d + .05, a: .2, wet: .3 });
    for (let i = 0; i < 4; i++) nz(.5, .2, 300, 80, { type: 'lowpass', when: d + rnd(.3, 1.8), pan: p + rnd(-.3, .3), wet: .6 });
  },
  erupt(pan = 0) { tone('sine', 72, 24, 2.2, .5, { wet: .3 }); nz(2.4, .35, 650, 70, { type: 'lowpass', q: .5, pan, wet: .5 }); nz(1.6, .12, 400, 250, { q: 1.5, pan, a: .2, wet: .4 });
    for (let i = 0; i < 12; i++) nz(.05, .09, rnd(900, 2600), 700, { q: 3, when: rnd(.4, 2.2), pan: pan + rnd(-.5, .5), wet: .3 }); },
  cluck(pan = .4) { // Gary: "buk… buk… b-GAWK!" — sawtooth voice through two beak/throat formants, a little grit
    const ac = audio(); if (!ac) return; const t0 = now();
    const syl = (t, f0, fm, f1, dur, vol) => { const s = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), sh = ac.createWaveShaper(), f1n = ac.createBiquadFilter(), f2n = ac.createBiquadFilter(), g = ac.createGain(), o = vout({ pan, wet: .18 });
      s.type = 'sawtooth'; s.frequency.setValueAtTime(f0, t); s.frequency.linearRampToValueAtTime(fm, t + dur * .35); s.frequency.exponentialRampToValueAtTime(f1, t + dur);
      lfo.frequency.value = 34; lg.gain.value = 22; lfo.connect(lg); lg.connect(s.frequency); sh.curve = A.crunch;
      f1n.type = 'bandpass'; f1n.frequency.value = 1150; f1n.Q.value = 4; f2n.type = 'bandpass'; f2n.frequency.value = 2700; f2n.Q.value = 6;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.setValueAtTime(vol, t + dur * .7); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(sh); sh.connect(f1n); sh.connect(f2n); f1n.connect(g); f2n.connect(g); g.connect(o); s.start(t); lfo.start(t); s.stop(t + dur + .02); lfo.stop(t + dur + .02); };
    syl(t0, 520, 640, 480, .07, .35); syl(t0 + .16, 540, 660, 500, .07, .35); syl(t0 + .36, 560, 1180, 640, .26, .5);
    nz(.03, .12, 2500, 2500, { q: 2, when: .36, pan, wet: .1 });
  },
  // --- Aude's show ---
  mumble(pan = 0) { const n = 3 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) { const f = rnd(240, 420); tone('triangle', f, f * rnd(.85, 1.2), .07, .05, { when: i * .085, pan, wet: .15 }); } },
  ding() { tone('triangle', 1046, 1046, .7, .06, { wet: .5 }); tone('sine', 1568, 1568, .6, .04, { when: .08, wet: .6 }); },
  mclick(pan = 0) { nz(.02, .45, 4000, 3000, { type: 'highpass', pan, wet: .1 }); tone('square', 1300, 500, .035, .07, { pan, wet: .1 }); tone('sine', 150, 55, .18, .4, { pan, wet: .2 }); },
  rustle() { for (let i = 0; i < 10; i++) nz(.12, .1, rnd(1800, 3500), rnd(900, 1500), { q: .7, when: i * .09 + rnd(0, .05), pan: rnd(-.9, -.3), wet: .2 }); },
  thoom(pan = 0) { tone('sine', 72, 34, .45, .55, { pan, wet: .3 }); nz(.4, .3, 320, 60, { type: 'lowpass', pan, wet: .3 }); },
  roar(pan = 0) { const ac = audio(); if (!ac) return; const t = now(); const s = ac.createOscillator(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), sh = ac.createWaveShaper(), g = ac.createGain();
    s.type = 'sawtooth'; s.frequency.setValueAtTime(95, t); s.frequency.linearRampToValueAtTime(150, t + .3); s.frequency.exponentialRampToValueAtTime(60, t + 1.5); sh.curve = A.crunch;
    f.type = 'bandpass'; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(700, t + .4); f.frequency.exponentialRampToValueAtTime(300, t + 1.5); f.Q.value = 2; f2.type = 'lowpass'; f2.frequency.value = 2200;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .15); g.gain.setValueAtTime(.45, t + 1); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
    s.connect(sh); sh.connect(f); f.connect(f2); f2.connect(g); g.connect(vout({ pan, wet: .45 })); s.start(t); s.stop(t + 1.7);
    nz(1.5, .25, 900, 250, { q: 1.2, pan, a: .1, wet: .4 }); tone('sine', 60, 35, 1.4, .3, { pan, wet: .2 }); },
  chomp(pan = 0) { nz(.04, .6, 3500, 2000, { type: 'highpass', pan, wet: .3 }); tone('sine', 220, 70, .12, .5, { pan, wet: .3 }); tone('square', 900, 400, .03, .08, { when: .01, pan, wet: .2 }); },
  tink(pan = 0) { tone('sine', 3400, 3300, .3, .07, { pan, wet: .4 }); tone('sine', 5100, 5000, .2, .04, { pan, wet: .4 }); nz(.01, .2, 7000, 7000, { type: 'highpass', pan, wet: 0 }); },
  clunk(pan = 0) { tone('sine', 190, 85, .25, .45, { pan, wet: .3 }); nz(.18, .3, 900, 200, { type: 'lowpass', pan, wet: .3 }); modal(420, [[1, .4, 1], [2.6, .25, .5], [4.1, .15, .3]], .05, { pan }); },
  pop(pan = 0) { tone('sine', 110, 420, .09, .12, { pan, wet: .2 }); nz(.06, .1, 500, 200, { type: 'lowpass', pan, wet: .1 }); },
  tinker(pan = 0) { tone('triangle', rnd(2200, 2800), 2000, .06, .045, { pan, wet: .3 }); },
  bonk(pan = 0, f = 2) { nz(.05, .45, 1800, 900, { q: 1.5, pan, wet: .25 }); modal(640 * rnd(.95, 1.05) + f * 8, [[1, .35, 1], [2.4, .25, .6], [3.9, .15, .4], [5.7, .1, .25]], .08, { pan, wet: .3 }); },
  whiff(pan = 0) { nz(.12, .07, 1600, 700, { q: 1.2, pan, wet: .2 }); },
  sigh(pan = 0) { nz(1.1, .14, 900, 450, { q: 2, a: .3, pan, wet: .3 }); tone('sine', 210, 170, .9, .02, { a: .2, pan, wet: .3 }); },
  beep() { tone('square', 1320, 1320, .1, .05, { wet: .3 }); tone('square', 1760, 1760, .12, .05, { when: .14, wet: .3 }); tone('square', 880, 880, .3, .05, { when: .3, wet: .3 }); },
  chirp(pan = 0) { const f = rnd(2600, 3800); for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) tone('sine', f, f * rnd(1.1, 1.3), .06, .03, { when: i * .09, pan, wet: .35 }); },
  portal(pan = 0) { nz(.45, .4, 250, 7000, { q: .8, a: .3, pan, wet: .4 }); tone('sine', 90, 28, .9, .45, { when: .3, wet: .4 }); modal(880, [[1, .8, 1], [1.5, .6, .6], [2, .5, .4]], .04, { when: .3, wet: .7 }); SFX.zap(.05, pan); },
  chime() { modal(1318, [[1, 1.6, 1], [2, 1.1, .5], [2.76, .8, .35], [5.4, .4, .2]], .06, { wet: .6 }); [1568, 2093, 2637].forEach((f, i) => tone('sine', f, f, .5, .03, { when: .12 + i * .09, wet: .7, pan: (i - 1) * .5 })); },
};
// menu music: dark 4-chord loop, 108 bpm, bass + arp + kick/hat. Scheduled ahead with a small look-ahead timer.
const MU = { on: false, step: 0, next: 0, id: 0 };
const CH = [[45, 52, 57, 60], [41, 48, 53, 57], [48, 55, 60, 64], [43, 50, 55, 59]]; // Am F C G (midi)
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
function muStart() {
  if (MU.on || !audio()) return; MU.on = true; MU.step = 0; MU.next = now() + .1;
  { const g = A.mus.gain, t = now(); g.cancelScheduledValues(t); g.setValueAtTime(.0001, t); g.exponentialRampToValueAtTime(Math.max(.0002, S.music * .55), t + 2.5); }
  MU.id = setInterval(() => {
    const spb = 60 / 108 / 4;
    while (MU.next < now() + .2) {
      const s = MU.step, bar = Math.floor(s / 16) % 4, c = CH[bar], w = MU.next - now(), k = s % 16;
      if (k % 4 === 0) { osc('sine', 150, 42, .28, .5, w, A.mus); }
      if (k % 2 === 1) noise(.04, .07, 'highpass', 7000, 9000, w, 1, A.mus);
      if (k % 8 === 4) noise(.18, .14, 'bandpass', 1800, 900, w, 1, A.mus);
      if (k % 4 === 0 || k === 14) osc('sawtooth', mf(c[0] - 12), mf(c[0] - 12), spb * 3.2, .09, w, A.mus);
      osc('triangle', mf(c[(k * 3) % 4] + 12), mf(c[(k * 3) % 4] + 12), spb * .9, .035, w, A.mus);
      MU.step++; MU.next += spb;
    }
  }, 40);
}
function muStop() { MU.on = false; clearInterval(MU.id); }

/* ---------------- 3 · fx canvas: sparks, hot streaks, lightning ---------------- */
const FX = { parts: [], bolts: [] };
function sparks(x, y, n, dir = 0, spread = PI, speed = 600, hot = true) {
  for (let i = 0; i < n; i++) {
    const a = dir + rnd(-spread, spread), v = rnd(.3, 1) * speed;
    FX.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rnd(0, speed * .3), life: rnd(.35, .9), t: 0, hot, w: rnd(1.2, 2.8) });
  }
}
function boltPts(x0, y0, x1, y1, jag) {
  const pts = [[x0, y0]], n = 9;
  for (let i = 1; i < n; i++) { const k = i / n; pts.push([lerp(x0, x1, k) + rnd(-jag, jag), lerp(y0, y1, k) + rnd(-jag, jag)]); }
  pts.push([x1, y1]); return pts;
}
function bolt(x0, y0, x1, y1, life = .14, width = 2, color = '#bff6ff') { FX.bolts.push({ pts: boltPts(x0, y0, x1, y1, Math.hypot(x1 - x0, y1 - y0) * .08), t: 0, life, width, color }); }
function fxDraw(g, dt, W, H) {
  g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  for (let i = FX.parts.length - 1; i >= 0; i--) {
    const p = FX.parts[i]; p.t += dt; if (p.t > p.life) { FX.parts.splice(i, 1); continue; }
    p.vy += 1400 * dt; p.vx *= .985; const ox = p.x, oy = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
    const k = 1 - p.t / p.life; g.strokeStyle = p.hot ? `rgba(255,${180 + 75 * k | 0},${80 * k | 0},${k})` : `rgba(160,240,255,${k})`;
    g.lineWidth = p.w; g.beginPath(); g.moveTo(ox - p.vx * .02, oy - p.vy * .02); g.lineTo(p.x, p.y); g.stroke();
  }
  for (let i = FX.bolts.length - 1; i >= 0; i--) {
    const b = FX.bolts[i]; b.t += dt; if (b.t > b.life) { FX.bolts.splice(i, 1); continue; }
    const k = 1 - b.t / b.life; g.shadowColor = '#37e6ff'; g.shadowBlur = 14;
    g.strokeStyle = b.color; g.globalAlpha = k; g.lineWidth = b.width; g.beginPath(); b.pts.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
    g.globalAlpha = 1; g.shadowBlur = 0;
  }
  g.globalCompositeOperation = 'source-over';
}

/* ---------------- shared state ---------------- */
const R = { root: null, bg: null, bgG: null, fx: null, fxG: null, W: 0, H: 0, dpr: 1, phase: 'off', t: 0, last: 0, raf: 0, shake: 0, flash: null, typed: '' };

/* ---------------- 4 · hyperspace ---------------- */
const HY = { stars: [], dur: 2.5 };
function hyperInit() {
  HY.stars = []; for (let i = 0; i < 700; i++) HY.stars.push({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(.05, 1), c: Math.random() < .2 ? '#9fd8ff' : '#ffffff' });
  SFX.hyper();
}
function hyperDraw(g, dt, W, H) {
  const t = R.t, k = clamp(t / HY.dur, 0, 1), speed = .04 + Math.pow(k, 2.4) * 3.2, cx = W / 2, cy = H / 2, sc = Math.max(W, H) * .5;
  g.fillStyle = `rgba(0,0,${8 + k * 20 | 0},${k > .2 ? .55 : 1})`; g.fillRect(0, 0, W, H);
  g.lineCap = 'round';
  for (const s of HY.stars) {
    const z0 = s.z; s.z -= speed * dt; if (s.z <= .02) { s.x = rnd(-1, 1); s.y = rnd(-1, 1); s.z = 1; continue; }
    const tail = Math.min(1, z0 + speed * (.02 + k * .09));
    const x1 = cx + s.x / s.z * sc * .5, y1 = cy + s.y / s.z * sc * .5, x0 = cx + s.x / tail * sc * .5, y0 = cy + s.y / tail * sc * .5;
    const b = clamp(1.2 - s.z, 0, 1); g.strokeStyle = s.c; g.globalAlpha = b; g.lineWidth = 1 + (1 - s.z) * 2.2 * (1 + k);
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + .5, y1 + .5); g.stroke();
  }
  g.globalAlpha = 1;
  // tunnel glow
  const rg = g.createRadialGradient(cx, cy, 0, cx, cy, sc); rg.addColorStop(0, `rgba(120,200,255,${k * k * .35})`); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  if (t > HY.dur) { R.flash.style.transition = 'none'; R.flash.style.opacity = 1; SFX.boom(); requestAnimationFrame(() => { R.flash.style.transition = 'opacity .9s'; R.flash.style.opacity = 0; }); titleInit(); }
}

/* ---------------- 5 · title slam: BOOM (from top-left) + RANGE (from bottom-left) ---------------- */
const TI = { words: [], bg: [], pressT: 0, bgBolt: 1 };
const SKEW = -.12; // Saira Black Italic is already slanted; a little extra lean
const TFONT = fs => `italic 900 ${fs}px 'Saira', Impact, sans-serif`;
function titleInit() {
  R.phase = 'title'; R.t = 0; FX.parts.length = 0;
  const W = R.W, H = R.H, fs = Math.min(W * .2, H * .27);
  TI.fs = fs; TI.pressT = 0; TI.ready = false;
  // final positions (left edge baseline); words offset like a stacked logo
  R.bgG.font = TFONT(fs);
  const w1 = R.bgG.measureText('BOOM').width, w2 = R.bgG.measureText('RANGE').width;
  const x1 = W / 2 - (w1 + fs * .2) / 2 - fs * .25, x2 = W / 2 - w2 / 2 + fs * .3;
  TI.words = [
    { s: 'BOOM', x: x1, y: H / 2 - fs * .1, from: [-W * 1.1, -H * .9], t0: .3, dur: .26, w: w1, trail: [], landed: false, heat: 0 },
    { s: 'RANGE', x: x2, y: H / 2 + fs * .82, from: [-W * 1.1, H * .9], t0: .95, dur: .26, w: w2, trail: [], landed: false, heat: 0 },
  ];
  TI.bg = []; for (let i = 0; i < 90; i++) TI.bg.push({ x: Math.random() * W, y: Math.random() * H, r: rnd(.5, 1.8), tw: rnd(0, TAU) });
}
function wordPos(w) {
  const k = clamp((R.t - w.t0) / w.dur, 0, 1); // LINEAR = no easing, so it stops dead
  return [w.x + w.from[0] * (1 - k), w.y + w.from[1] * (1 - k), k];
}
function drawWord(g, w, x, y, k) {
  const fs = TI.fs; g.save(); g.translate(x, y); g.transform(1, 0, SKEW, 1, 0, 0);
  g.font = TFONT(fs); g.textBaseline = 'alphabetic';
  const heat = w.heat; // 1 = white-hot from the hit, cools to electric blue
  const gr = g.createLinearGradient(0, -fs * .8, 0, 0);
  if (heat > .01) {
    gr.addColorStop(0, `rgb(255,255,${lerp(255, 230, heat) | 0})`);
    gr.addColorStop(.5, `rgb(${lerp(160, 255, heat) | 0},${lerp(240, 170, heat) | 0},${lerp(255, 60, heat) | 0})`);
    gr.addColorStop(1, `rgb(${lerp(42, 255, heat) | 0},${lerp(123, 60, heat) | 0},${lerp(255, 10, heat) | 0})`);
  } else { gr.addColorStop(0, '#ffffff'); gr.addColorStop(.45, '#9ff3ff'); gr.addColorStop(1, '#2a7bff'); }
  g.shadowColor = heat > .3 ? '#ff7a1a' : '#2a9bff'; g.shadowBlur = 30 + heat * 30;
  g.lineWidth = fs * .05; g.strokeStyle = '#061026'; g.strokeText(w.s, 0, 0);
  g.fillStyle = gr; g.fillText(w.s, 0, 0); g.shadowBlur = 0;
  // inner electric sheen
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = .25 + Math.sin(R.t * 9 + x) * .1; g.fillStyle = '#37e6ff'; g.fillText(w.s, 2, -2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.restore();
}
function drawStreaks(g, w) {
  // hot streaks: glowing lines from the trail points to the word, white-hot at the head, cooling to red, fading out
  const fs = TI.fs, tr = w.trail; if (tr.length < 2) return; const age = w.landed ? R.t - w.tLand : 0, fade = clamp(1 - age / 1.3, 0, 1); if (fade <= 0) return;
  const head = tr[tr.length - 1], tail = tr[0];
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const lanes = 7;
  for (let i = 0; i < lanes; i++) {
    const fy = -fs * (.06 + .62 * i / (lanes - 1)), off = fy * SKEW; // follow the slant
    const hx = head[0] + w.w * .15 + off, hy = head[1] + fy, txp = tail[0] + off, typ = tail[1] + fy;
    const gr = g.createLinearGradient(hx, hy, txp, typ), cool = 1 - fade;
    gr.addColorStop(0, `rgba(255,255,${220 - cool * 200 | 0},${.9 * fade})`); gr.addColorStop(.25, `rgba(255,${190 - cool * 120 | 0},40,${.75 * fade})`);
    gr.addColorStop(.6, `rgba(220,50,10,${.4 * fade})`); gr.addColorStop(1, 'rgba(120,10,0,0)');
    g.strokeStyle = gr; g.lineWidth = (i % 2 ? fs * .05 : fs * .09) * (.6 + fade * .4);
    g.beginPath(); g.moveTo(txp, typ); g.lineTo(hx, hy); g.stroke();
  }
  g.restore();
}
function titleDraw(g, dt, W, H) {
  // background: deep electric night + stars + faint perspective grid
  titleBg(g, W, H, 1);
  TI.bgBolt -= dt; if (TI.bgBolt <= 0 && TI.words[1].landed) { TI.bgBolt = rnd(1.2, 3); const x = rnd(0, W); bolt(x, 0, x + rnd(-120, 120), H * rnd(.2, .45), .18, 1.5, '#7fc8ff'); SFX.zap(.015); }
  for (const w of TI.words) {
    const [x, y, k] = wordPos(w);
    if (k > 0 && !w.whoosh) { w.whoosh = true; SFX.whoosh(-.95, w.s === 'BOOM' ? .1 : .2); }
    if (k > 0 && !w.landed) { w.trail.push([x, y]); if (k >= 1) {
      const pn = clamp((x + w.w / 2) / W * 2 - 1, -1, 1); w.landed = true; w.tLand = R.t; w.heat = 1; R.shake = .45; SFX.clang(pn); SFX.sizzle(pn); tone('sine', 90, 30, .7, .5, { wet: .3 });
      // impact sparks from the leading (right) edge + under the word, like a hammer on hot metal
      const fs = TI.fs; sparks(x + w.w * .9, y - fs * .35, 46, -.3, 1.2, 900); sparks(x + w.w * .5, y, 30, -PI / 2, 1.1, 700);
      bolt(x + w.w, y - fs * .6, x + w.w + rnd(60, 160), y - fs * rnd(.9, 1.4), .2, 2.5);
    } }
    if (w.landed) w.heat = Math.max(0, w.heat - dt * 1.1);
    drawStreaks(g, w);
    if (k > 0) drawWord(g, w, x, y, k);
    // electric crackle on landed words
    if (w.landed && Math.random() < dt * 4) { const fs = TI.fs, px = x + rnd(0, w.w) - fs * .3, py = y - rnd(0, fs * .7); bolt(px, py, px + rnd(-50, 50), py + rnd(-40, 40), .1, 1.4); }
  }
  // "REIMAGINED" tag + press any key
  const w2 = TI.words[1];
  if (w2.landed) {
    const a = clamp((R.t - w2.tLand - .35) / .5, 0, 1); g.save(); g.globalAlpha = a; g.font = `700 ${Math.max(12, TI.fs * .14)}px 'Chakra Petch', sans-serif`; g.textAlign = 'center';
    g.fillStyle = '#ffb36b'; g.shadowColor = '#ff6a1a'; g.shadowBlur = 12; g.translate(W / 2, w2.y + TI.fs * .32); g.transform(1, 0, SKEW * .6, 1, 0, 0);
    g.fillText('— R E I M A G I N E D —', 0, 0); g.restore();
    if (!TI.ready && R.t - w2.tLand > .8) { TI.ready = true; R.press.classList.add('on'); setTimeout(prebuild, 60); }
  }
}

/* ---------------- 6 · 3D world: the volcano valley ---------------- */
const WD = {};
function texCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); return t; }
function worldInit() {
  const W = R.W, H = R.H;
  const r = WD.r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, S.hi ? 2 : 1)); r.setSize(W, H); r.shadowMap.enabled = S.hi; r.shadowMap.type = T.PCFSoftShadowMap;
  r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
  r.domElement.className = 'w3d'; R.root.insertBefore(r.domElement, R.bg);
  const sc = WD.sc = new T.Scene(); sc.fog = new T.FogExp2(0x2a0e12, .0042);
  // sky dome: gradient from ash-red horizon to near-black
  const sky = new T.Mesh(new T.SphereGeometry(900, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, map: texCanvas(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#050309'); gr.addColorStop(.38, '#1a0a14'); gr.addColorStop(.5, '#6a1e10'); gr.addColorStop(.56, '#2a0e10'); gr.addColorStop(1, '#0a0406'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }));
  sc.add(sky);
  const cam = WD.cam = new T.PerspectiveCamera(55, W / H, .1, 2000); cam.position.set(0, 4.2, 18);
  // lights
  sc.add(WD.hemi = new T.HemisphereLight(0x6a4a7a, 0x2a0c06, .55));
  const key = WD.key = new T.DirectionalLight(0xffb58a, 1.1); key.position.set(-40, 60, 30); key.castShadow = S.hi; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 }); sc.add(key);
  const lava = WD.lavaL = new T.PointLight(0xff5a1a, 3, 900, 1.6); lava.position.set(0, 170, -380); sc.add(lava);
  const flash = WD.flashL = new T.DirectionalLight(0xbfe8ff, 0); flash.position.set(30, 200, -100); sc.add(flash);
  // ground: dark cracked rock, glowing cracks, gentle hills
  const crack = (glow) => texCanvas(512, 512, (g, w, h) => {
    if (!glow) { g.fillStyle = '#2a1a16'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { const v = 30 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v + 18},${v},${v - 8},${Math.random() * .5})`; const s = 1 + Math.random() * 4; g.fillRect(Math.random() * w, Math.random() * h, s, s); } }
    else { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }
    let sd = 99; const R2 = () => (sd = (sd * 16807) % 2147483647) / 2147483647; g.lineCap = 'round';
    for (let i = 0; i < 30; i++) { let x = R2() * w, y = R2() * h, a = R2() * TAU; const pts = [[x, y]]; for (let k = 0; k < 12; k++) { a += (R2() - .5) * 1.2; x += Math.cos(a) * 20; y += Math.sin(a) * 20; pts.push([x, y]); }
      if (glow) { g.strokeStyle = '#ff7a1a'; g.lineWidth = 3; g.shadowColor = '#ff4a00'; g.shadowBlur = 10; } else { g.strokeStyle = '#120806'; g.lineWidth = 5; }
      for (let ox = -w; ox <= w; ox += w) for (let oy = -h; oy <= h; oy += h) { g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(p[0] + ox, p[1] + oy) : g.moveTo(p[0] + ox, p[1] + oy)); g.stroke(); } } // drawn 9× so cracks wrap = no tile seams
  });
  const gm = crack(false), ge = crack(true); [gm, ge].forEach(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(60, 60); t.anisotropy = 4; }); gm.encoding = T.sRGBEncoding;
  const gg = new T.PlaneGeometry(1600, 1600, 120, 120); gg.rotateX(-PI / 2);
  const gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i), d = Math.hypot(x, z - 10); const hgt = d < 30 ? 0 : (Math.sin(x * .02) * Math.cos(z * .025) * 6 + Math.sin(x * .07 + z * .05) * 2) * clamp((d - 30) / 60, 0, 1); gp.setY(i, hgt); }
  gg.computeVertexNormals();
  WD.gMat = new T.MeshStandardMaterial({ map: gm, emissiveMap: ge, emissive: 0xff6a1a, emissiveIntensity: 1, roughness: .95 });
  const ground = new T.Mesh(gg, WD.gMat); ground.receiveShadow = true; sc.add(ground);
  // the big volcano
  WD.volc = volcano(new T.Vector3(0, 0, -380), 230, 260, 46, 72); sc.add(WD.volc.g);
  // smaller volcanoes around it + far peaks
  WD.small = [];
  [[-260, -330, 90, 120], [250, -300, 80, 110], [-420, -200, 60, 90], [430, -180, 70, 95], [-150, -520, 70, 100], [160, -560, 75, 105]].forEach(([x, z, h, rB]) => { const v = volcano(new T.Vector3(x, 0, z), h, rB, rB * .2, 40); sc.add(v.g); WD.small.push(v); });
  const rockM = new T.MeshStandardMaterial({ color: 0x1e1214, roughness: 1, flatShading: true });
  for (let i = 0; i < 40; i++) { const a = PI + (i / 39) * PI + rnd(-.04, .04), d = rnd(650, 820), h = rnd(80, 220); const m = new T.Mesh(new T.ConeGeometry(h * rnd(.7, 1.2), h, 7), rockM); m.position.set(Math.cos(a) * d, h / 2 - 4, Math.sin(a) * d * .9 - 120); m.rotation.y = rnd(0, TAU); sc.add(m); }
  // foreground: a rocky ledge for Gary + scattered boulders and glowing vents
  const ledgeM = new T.MeshStandardMaterial({ color: 0x3a2a26, roughness: .9, flatShading: true });
  for (let i = 0; i < 26; i++) { const s = rnd(.4, 2.2), m = new T.Mesh(new T.DodecahedronGeometry(s, 0), ledgeM); const side = Math.random() < .5 ? -1 : 1; m.position.set(side * rnd(8, 26), s * .3, rnd(-12, 8)); m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); m.castShadow = m.receiveShadow = true; sc.add(m); }
  WD.vents = []; for (let i = 0; i < 6; i++) { const v = new T.Mesh(new T.CircleGeometry(rnd(.5, 1.1), 16), new T.MeshBasicMaterial({ color: 0xff6a1a, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); v.rotation.x = -PI / 2; v.position.set(rnd(-18, 18), .06, rnd(-20, 4)); sc.add(v); WD.vents.push(v); }
  // embers: additive points rising
  const N = S.hi ? 900 : 350, pos = new Float32Array(N * 3), sp = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = rnd(-80, 80); pos[i * 3 + 1] = rnd(0, 60); pos[i * 3 + 2] = rnd(-90, 16); sp[i] = rnd(1, 4); }
  const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(pos, 3)); WD.emSp = sp;
  const dot = texCanvas(32, 32, (g, w, h) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(.3, '#ffb36b'); gr.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  WD.em = new T.Points(eg, new T.PointsMaterial({ size: .5, map: dot, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: 0xffa04a })); sc.add(WD.em);
  // smoke puffs above the big crater (sprites)
  const puff = texCanvas(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(70,56,60,.9)'); gr.addColorStop(1, 'rgba(40,30,34,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  WD.smoke = []; for (let i = 0; i < 26; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: .8 })); s.userData.t = i / 26; sc.add(s); WD.smoke.push(s); }
  // dark clouds drifting overhead
  const cl = texCanvas(256, 128, (g, w, h) => { for (let i = 0; i < 40; i++) { const x = rnd(30, w - 30), y = rnd(30, h - 30), r0 = rnd(18, 40), gr = g.createRadialGradient(x, y, 0, x, y, r0); gr.addColorStop(0, 'rgba(40,24,34,.8)'); gr.addColorStop(1, 'rgba(40,24,34,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  WD.clouds = []; for (let i = 0; i < 9; i++) { const m = new T.Mesh(new T.PlaneGeometry(420, 200), new T.MeshBasicMaterial({ map: cl, transparent: true, depthWrite: false, fog: false })); m.position.set(rnd(-500, 500), rnd(230, 330), rnd(-600, -250)); m.lookAt(0, -200, 300); sc.add(m); WD.clouds.push(m); }
  // flying lava rocks for eruptions
  WD.rocks = []; WD.eT = 3; WD.ltT = 2.5;
  // everything built so far (except the shared lights) is the volcano world
  { const Vg = WD.wV = new T.Group(); [...sc.children].forEach(o => { if (o !== WD.hemi && o !== WD.key && o !== WD.flashL) Vg.add(o); }); sc.add(Vg); }
  WD.gary = makeGary(); WD.gary.g.position.set(2, 0, 6); WD.gary.x = 2; sc.add(WD.gary.g);
  buildPrimal(); buildSpace(); buildShowCommon();
  WD.wP.visible = WD.wS.visible = true; // (all visible once so prebuild compiles every shader)
}
function volcano(c, H, R0, R1, seg) {
  const g = new T.Group(); g.position.copy(c);
  const geo = new T.CylinderGeometry(R1, R0, H, seg, 24, true), pa = geo.attributes.position, col = new Float32Array(pa.count * 3), cc = new T.Color();
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), a = Math.atan2(z, x), hn = (y + H / 2) / H, rr = Math.hypot(x, z);
    const ridge = 1 + Math.sin(a * 9) * .05 + Math.sin(a * 23 + hn * 7) * .035 + Math.sin(hn * 31 + a * 3) * .02; pa.setX(i, Math.cos(a) * rr * ridge); pa.setZ(i, Math.sin(a) * rr * ridge);
    const band = Math.sin(hn * 34 + Math.sin(a * 5) * 2) * .5 + .5; cc.setRGB(.13, .08, .07).lerp(new T.Color(.28, .22, .2), band * .45); if (hn > .8) cc.lerp(new T.Color(.55, .16, .05), (hn - .8) / .2 * .8); col.set([cc.r, cc.g, cc.b], i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const body = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })); body.position.y = H / 2 - 2; g.add(body);
  const lake = new T.Mesh(new T.CircleGeometry(R1 * .95, 32), new T.MeshBasicMaterial({ color: 0xff7a1a })); lake.rotation.x = -PI / 2; lake.position.y = H - 8; g.add(lake);
  const rv = new T.MeshBasicMaterial({ color: 0xff5a10, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const n = Math.max(3, seg / 12 | 0); for (let i = 0; i < n; i++) { const th = rnd(0, TAU), s = new T.Mesh(new T.CylinderGeometry(R1 * 1.01, R0 * 1.003, H * .86, seg, 1, true, th, rnd(.03, .06)), rv); s.position.y = H * .55 - 2; g.add(s); }
  return { g, lake, H, top: new T.Vector3(c.x, H - 4, c.z) };
}
function bounce(obj, amp, dur, onPeak) { WD.bnc = WD.bnc || []; WD.bnc.push({ obj, amp, dur, t: 0, onPeak, fired: false }); }
function bounceTick(dt) {
  if (!WD.bnc) return;
  for (let i = WD.bnc.length - 1; i >= 0; i--) {
    const b = WD.bnc[i]; b.t += dt; const k = b.t / b.dur, a = b.amp; let sy, sx;
    if (k < .3) { const e = k / .3; sy = 1 - a * e; sx = 1 + a * .5 * e; }
    else if (k < .55) { const e = (k - .3) / .25; sy = 1 - a + a * 1.7 * e; sx = 1 + a * .5 - a * .85 * e; if (!b.fired && e > .85) { b.fired = true; b.onPeak && b.onPeak(); } }
    else { const e = (k - .55) / .45, w = Math.sin(e * PI * 3) * (1 - e) * a * .6; sy = 1 + a * .7 * (1 - e) + w; sx = 1 - a * .35 * (1 - e) - w * .4; }
    b.obj.scale.set(sx, sy, sx); if (k >= 1) { b.obj.scale.set(1, 1, 1); WD.bnc.splice(i, 1); }
  }
}
const rockGeo = () => WD.rockGeo || (WD.rockGeo = new T.DodecahedronGeometry(1, 0));
function erupt(v, big) {
  bounce(v.g, big ? .1 : .07, big ? 1.4 : 1, () => {
    if (big) { SFX.erupt(0); WD.lavaL.intensity = 9; R.shake = Math.max(R.shake, .12); }
    for (let i = 0; i < (big ? 18 : 7); i++) {
      const m = new T.Mesh(rockGeo(), new T.MeshBasicMaterial({ color: Math.random() < .5 ? 0xff8a2a : 0xffc24a })); const s = big ? rnd(2, 6) : rnd(1, 3); m.scale.setScalar(s);
      m.position.copy(v.top); const a = rnd(0, TAU), sp = big ? rnd(20, 60) : rnd(10, 30); WD.sc.add(m);
      WD.rocks.push({ m, v: new T.Vector3(Math.cos(a) * sp, rnd(big ? 70 : 40, big ? 130 : 70), Math.sin(a) * sp), t: 0 });
    }
  });
}
function lightning() {
  const sc = WD.sc, x0 = rnd(-300, 300), z0 = rnd(-500, -250), pts = [];
  let x = x0, y = 300, z = z0; pts.push(new T.Vector3(x, y, z)); while (y > rnd(40, 160)) { x += rnd(-25, 25); y -= rnd(15, 35); z += rnd(-10, 10); pts.push(new T.Vector3(x, y, z)); }
  const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xdff6ff, fog: false })); sc.add(l);
  WD.flashL.intensity = 2.4; setTimeout(() => { sc.remove(l); l.geometry.dispose(); }, 140); setTimeout(() => { if (WD.flashL) WD.flashL.intensity = .9; }, 70);
  SFX.thunder(rnd(.3, 1.1));
}
function worldTick(dt, t) {
  const cam = WD.cam;
  // slow cinematic drift
  cam.position.set(Math.sin(t * .07) * 2.2, 4.2 + Math.sin(t * .11) * .4, 18 + Math.cos(t * .05) * 1.2);
  if (WD.introT !== undefined && WD.introT < 2.6) { WD.introT += dt; const k = clamp(WD.introT / 2.6, 0, 1), e = 1 - Math.pow(1 - k, 3); cam.position.z += (1 - e) * 22; cam.position.y += (1 - e) * 9; }
  cam.lookAt(Math.sin(t * .05) * 6, 22 + Math.sin(t * .09) * 2, -200);
  if (WD.aude && WD.mach) { cam.updateMatrixWorld(); const hf = Math.tan(cam.fov * PI / 360) * cam.aspect; let mx = -1;
    [WD.aude.head, WD.mach.g].forEach(o => { const v = o.getWorldPosition(V3(0, 0, 0)).project(cam); mx = Math.max(mx, v.x); });
    const lim = cam.aspect < 1 ? .55 : .78; if (mx > lim) cam.rotateY(-(Math.atan(Math.min(mx, 3) * hf) - Math.atan(lim * hf))); }
  if (R.shake > 0) { cam.position.x += rnd(-1, 1) * R.shake * .6; cam.position.y += rnd(-1, 1) * R.shake * .6; }
  const VW = SH.w === 'V';
  WD.gMat.emissiveIntensity = .7 + Math.sin(t * 1.3) * .3;
  WD.vents.forEach((v, i) => v.material.color.setHSL(.06, 1, .45 + Math.sin(t * 3 + i) * .1));
  WD.volc.lake.material.color.setHSL(.06, 1, .5 + Math.sin(t * 2.5) * .06);
  WD.lavaL.intensity = lerp(WD.lavaL.intensity, 3 + Math.sin(t * 2) * .4, dt * 2);
  WD.flashL.intensity = Math.max(0, WD.flashL.intensity - dt * 4);
  // embers rise and swirl
  const p = WD.em.geometry.attributes.position.array, sp = WD.emSp;
  for (let i = 0; i < sp.length; i++) { p[i * 3 + 1] += sp[i] * dt; p[i * 3] += Math.sin(t + i) * dt * .8; if (p[i * 3 + 1] > 60) { p[i * 3 + 1] = 0; p[i * 3] = rnd(-80, 80); p[i * 3 + 2] = rnd(-90, 16); } }
  WD.em.geometry.attributes.position.needsUpdate = true;
  // smoke column
  WD.smoke.forEach(s => { s.userData.t = (s.userData.t + dt * .04) % 1; const k = s.userData.t; s.position.set(WD.volc.top.x + Math.sin(k * 6 + s.id) * 30 * k + k * 90, WD.volc.top.y + k * 260, WD.volc.top.z + Math.cos(k * 5) * 20 * k); s.scale.setScalar(40 + k * 160); s.material.opacity = .85 * (1 - k) * Math.min(1, k * 8); });
  WD.clouds.forEach((c, i) => { c.position.x += dt * (3 + i % 3); if (c.position.x > 600) c.position.x = -600; });
  // eruptions + lightning
  if (VW) { WD.eT -= dt; } if (VW && WD.eT <= 0) { WD.eT = rnd(5, 9); erupt(WD.volc, true); }
  if (VW && Math.random() < dt * .25) erupt(WD.small[(Math.random() * WD.small.length) | 0], false);
  if (VW) WD.ltT -= dt; if (VW && WD.ltT <= 0) { WD.ltT = rnd(2.5, 6); lightning(); }
  bounceTick(dt);
  for (let i = WD.rocks.length - 1; i >= 0; i--) { const r = WD.rocks[i]; r.t += dt; r.v.y -= 40 * dt; r.m.position.addScaledVector(r.v, dt); r.m.rotation.x += dt * 4; r.m.rotation.y += dt * 3; if (r.m.position.y < -5 || r.t > 9) { WD.sc.remove(r.m); r.m.material.dispose(); WD.rocks.splice(i, 1); } }
  garyTick(dt, t);
  try { showTick(dt, t); } catch (e) { if (!WD.showErr) { WD.showErr = 1; console.warn('show', e); } }
  WD.r.render(WD.sc, cam);
}

/* ---------------- 7 · Gary 🐔 ----------------
   Gary is transcendent: his form never changes. This is the exact classic Gary (the game's own makeChicken
   model, same parts, same proportions, same inner offset as the story's Gary), just placed in the new world.
   Parts (classic order): 0 body · 1 head · 2 beak · 3 comb · 4–5 eyes · 6–7 legs · 8 tail */
function makeGary() {
  const O = new T.Group(); let g;
  if (typeof window.makeChicken === 'function') g = window.makeChicken(false);
  else { // standalone fallback: the same 9 parts built the same way
    g = new T.Group(); const sp = new T.SphereGeometry(1, 16, 12), co = new T.ConeGeometry(1, 1, 8), cy = new T.CylinderGeometry(1, 1, 1, 6);
    const w = new T.MeshLambertMaterial({ color: 0xfff1b8 }), o = new T.MeshLambertMaterial({ color: 0xff9a2e }), r = new T.MeshLambertMaterial({ color: 0xe0352b }), k = new T.MeshLambertMaterial({ color: 0x111111 });
    const add = (geo, m, s, p, rt) => { const x = new T.Mesh(geo, m); x.scale.set(...s); x.position.set(...p); if (rt) x.rotation.set(...rt); x.castShadow = true; g.add(x); };
    add(sp, w, [.2, .18, .28], [0, 0, 0]); add(sp, w, [.12, .13, .12], [0, .2, .22]); add(co, o, [.05, .12, .05], [0, .19, .37], [PI / 2, 0, 0]); add(sp, r, [.03, .08, .08], [0, .34, .22]);
    add(sp, k, [.025, .025, .025], [-.075, .24, .3]); add(sp, k, [.025, .025, .025], [.075, .24, .3]); add(cy, o, [.018, .16, .018], [-.07, -.2, 0]); add(cy, o, [.018, .16, .018], [.07, -.2, 0]); add(sp, w, [.08, .12, .1], [0, .08, -.26], [-.6, 0, 0]);
  }
  g.position.y = .29; O.add(g); O.scale.setScalar(1.7 * 1.6); // classic Gary is 1.7×; the menu camera sits further back
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  const L = g.children;
  return { g: O, inner: g, L, x: 6.5, z: 6, tx: 6, tz: 6, mode: 'walk', mt: 0, hop: 0, yaw: 0 };
}
function garyPick() { const G = WD.gary; G.tx = rnd(-2, 3.2); G.tz = rnd(6, 9); G.mode = 'walk'; }
function garyReact(quiet) { const G = WD.gary; if (!G || G.mode === 'react') return; G.mode = 'react'; G.mt = 1.1; G.hop = 0; if (!quiet) SFX.cluck(clamp(G.x / 12, -1, 1)); }
function garyTick(dt, t) {
  const G = WD.gary; if (!G) return; G.mt -= dt; const L = G.L;
  let walking = false;
  if (G.mode === 'walk') {
    const dx = G.tx - G.x, dz = G.tz - G.z, d = Math.hypot(dx, dz);
    if (d < .15) { G.mode = Math.random() < .6 ? 'peck' : 'idle'; G.mt = rnd(1.2, 2.6); }
    else { const sp = 1.6; G.x += dx / d * sp * dt; G.z += dz / d * sp * dt; G.yaw = lerpAngle(G.yaw, Math.atan2(dx, dz), dt * 8); walking = true; }
  } else if (G.mt <= 0) { if (G.mode === 'egg') G.egg = null; garyPick(); }
  if (G.mode === 'react') { const toCam = Math.atan2(WD.cam.position.x - G.x, WD.cam.position.z - G.z); G.yaw = lerpAngle(G.yaw, toCam, dt * 10); G.hop += dt; }
  // the classic Gary walk: legs swing (parts 6/7), little hop-bob; peck = tip forward
  const a = walking ? .7 : 0; if (L[6]) { L[6].rotation.x = Math.sin(t * 14) * a; L[7].rotation.x = -Math.sin(t * 14) * a; }
  const bob = walking ? Math.abs(Math.sin(t * 14)) * .03 : 0, hop = G.mode === 'react' ? Math.max(0, Math.sin(G.hop * 9)) * .12 : 0;
  G.inner.position.y = .29 + bob + hop;
  const peck = G.mode === 'peck' ? Math.max(0, Math.sin(t * 9)) : 0; G.inner.rotation.x = peck * .55;
  G.inner.rotation.z = G.mode === 'react' ? Math.sin(t * 30) * .08 : 0;
  const sp = G.spin || 0; if (sp > 0) G.spin = Math.max(0, sp - dt * 1.4);
  G.g.position.set(G.x, 0, G.z); G.g.rotation.y = G.yaw + (sp > 0 ? (1 - sp) * TAU : 0);
  if (G.egg) { G.egg.position.y = Math.max(.25, G.egg.position.y - dt * 3); G.egg.rotation.y += dt * 2; }
}
function lerpAngle(a, b, k) { let d = ((b - a + PI) % TAU + TAU) % TAU - PI; return a + d * Math.min(1, k); }

/* ---------------- 10 · 🔧🌀 Aude's dimension machine (the start screen show) ----------------
   Dr. Aude (get it, (Cl)aude) keeps fixing his machine and it keeps flinging him (and Gary) across worlds:
   🌋 VOLCANO  on a lump of rock in the lava, panics → idea 💡 → unscrews the panel → CLICK → FLASH
   🦖 PRIMAL   wakes in a palm-leaf hammock → confused → shrug → back to work → a T-rex charges →
               bonks the machine with a rock faster and faster → FLASH just before CHOMP
   🚀 SPACE    floats in a helmet, tools drifting off → drops the wrench, grabs for it over and over → sigh →
               back to work → accidentally presses the big red button → FLASH → back to the volcano (loop)
   Gary 🐔 keeps his form everywhere (green + scaly in the primal world, a helmet + full gravity in space). */
const C0 = new T.Vector3(9.5, 0, .5);
const CAM0 = new T.Vector3(0, 4.2, 18);
function segD(p, a, b) { const abx = b.x - a.x, abz = b.z - a.z, t = clamp(((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz), 0, 1); return Math.hypot(p.x - a.x - abx * t, p.z - a.z - abz * t); }
const SK = 1.8; // stage scale: Aude's whole stage is scaled about C0 so he towers over Gary
function stageGrp(par) { const g = new T.Group(); g.position.set(C0.x * (1 - SK), 0, C0.z * (1 - SK)); g.scale.setScalar(SK); par.add(g); return g; }
const inView = (x, z, r = 3.5) => segD({ x, z }, CAM0, C0) < r; // in the camera's line of sight to the stage
const SH = { w: 'V', t: 0, ev: [], act: '', at: 0, wave: 0 };
const V3 = (x, y, z) => new T.Vector3(x, y, z);
const MS = (c, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .75 }, o));
const SPH = () => WD.sph || (WD.sph = new T.SphereGeometry(1, 16, 12));
function mk(geo, mat, p, s, r, parent) { const m = new T.Mesh(geo, mat); if (p) m.position.set(p[0], p[1], p[2]); if (s) m.scale.set(s[0], s[1], s[2]); if (r) m.rotation.set(r[0], r[1], r[2]); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }
const cyl = (rt, rb, h, s = 12, open = false, t0 = 0, tl = TAU) => new T.CylinderGeometry(rt, rb, h, s, 1, open, t0, tl);

/* ---- Dr. Aude: a real-proportioned scientist (≈1.8 m), jointed for animation ---- */
function makeAude() {
  const sp = SPH(), skin = MS(0xd9a27e, { roughness: .6 }), hair = MS(0x3b2a20, { roughness: .95 }), coat = MS(0xf2f2ee, { roughness: .85, side: T.DoubleSide }),
    trim = MS(0xe07a5f, { roughness: .6 }), shirt = MS(0x2b3a55), pants = MS(0x34373e), shoe = MS(0x221c18, { roughness: .5 }), belt = MS(0x5a3a22),
    metal = MS(0x9aa3ad, { metalness: .8, roughness: .3 }), lens = MS(0xffb36b, { metalness: .3, roughness: .1, emissive: 0x3a1a00 }), dark = MS(0x161616), white = MS(0xffffff, { roughness: .3 }), lip = MS(0x7a3030);
  const g = new T.Group(), hips = new T.Group(); hips.position.y = .95; g.add(hips);
  const leg = s => { const hip = new T.Group(); hip.position.set(s * .095, 0, 0); hips.add(hip);
    mk(cyl(.078, .064, .44), pants, [0, -.22, 0], 0, 0, hip);
    const knee = new T.Group(); knee.position.y = -.44; hip.add(knee); mk(sp, pants, [0, 0, 0], [.066, .066, .066], 0, knee);
    mk(cyl(.062, .05, .42), pants, [0, -.21, 0], 0, 0, knee);
    const foot = new T.Group(); foot.position.y = -.44; knee.add(foot); mk(sp, shoe, [0, -.025, .05], [.066, .048, .135], 0, foot); mk(cyl(.068, .068, .02, 12), MS(0xe8e0d0), [0, -.06, .03], [1, 1, 1.9], 0, foot);
    return { hip, knee }; };
  const L = leg(-1), R = leg(1);
  const spine = new T.Group(); hips.add(spine);
  mk(sp, pants, [0, .03, 0], [.17, .1, .12], 0, spine);
  mk(sp, shirt, [0, .28, 0], [.165, .25, .115], 0, spine);
  mk(sp, shirt, [0, .44, 0], [.2, .08, .11], 0, spine); // shoulders line
  // lab coat: an open shell (gap at the front) + coral trims + collar + pocket + pen
  mk(cyl(.2, .25, .74, 20, true, .38, TAU - .76), coat, [0, .13, 0], 0, 0, spine);
  mk(cyl(.205, .2, .3, 20, true, .55, TAU - 1.1), coat, [0, .38, 0], 0, 0, spine);
  [-1, 1].forEach(s => { const a = .38 * s; mk(new T.BoxGeometry(.03, .74, .012), trim, [Math.sin(a) * .226, .13, Math.cos(a) * .226], 0, [0, a, 0], spine); });
  mk(cyl(.252, .252, .035, 20, true, .38, TAU - .76), trim, [0, -.22, 0], 0, 0, spine);
  mk(new T.TorusGeometry(.12, .025, 6, 16, PI * 1.3), trim, [0, .5, -.01], 0, [PI / 2, 0, PI * .85], spine);
  mk(new T.BoxGeometry(.08, .07, .01), coat, [-.1, .3, .135], 0, 0, spine); mk(cyl(.007, .007, .09, 6), trim, [-.08, .33, .14], 0, 0, spine);
  mk(new T.TorusGeometry(.17, .022, 6, 20), belt, [0, .02, 0], [1, 1, .72], [PI / 2, 0, 0], spine); mk(new T.BoxGeometry(.05, .04, .02), metal, [0, .02, .125], 0, 0, spine);
  const arm = s => { const sh = new T.Group(); sh.position.set(s * .215, .45, 0); spine.add(sh);
    mk(sp, coat, [0, 0, 0], [.072, .072, .072], 0, sh); mk(cyl(.058, .05, .3), coat, [0, -.15, 0], 0, 0, sh);
    const el = new T.Group(); el.position.y = -.3; sh.add(el); mk(sp, coat, [0, 0, 0], [.05, .05, .05], 0, el); mk(cyl(.05, .046, .26), coat, [0, -.13, 0], 0, 0, el); mk(cyl(.052, .052, .04), trim, [0, -.25, 0], 0, 0, el);
    const hand = new T.Group(); hand.position.y = -.28; el.add(hand);
    mk(sp, skin, [0, -.045, 0], [.04, .055, .024], 0, hand); mk(sp, skin, [-s * .032, -.03, .018], [.015, .03, .015], [0, 0, -s * .5], hand); mk(sp, skin, [0, -.1, .004], [.034, .033, .019], 0, hand);
    return { sh, el, hand }; };
  const LA = arm(-1), RA = arm(1);
  mk(cyl(.046, .052, .1), skin, [0, .54, 0], 0, 0, spine);
  const head = new T.Group(); head.position.y = .6; spine.add(head);
  mk(sp, skin, [0, .11, 0], [.105, .125, .112], 0, head); mk(sp, skin, [0, .045, .025], [.085, .07, .09], 0, head);
  [-1, 1].forEach(s => mk(sp, skin, [s * .105, .1, -.005], [.022, .038, .02], 0, head));
  mk(sp, skin, [0, .095, .115], [.02, .03, .026], 0, head);
  const pup = []; [-1, 1].forEach(s => { mk(sp, white, [s * .04, .13, .093], [.023, .022, .012], 0, head); pup.push(mk(sp, dark, [s * .04, .13, .104], [.011, .012, .006], 0, head)); });
  const brows = [-1, 1].map(s => mk(new T.BoxGeometry(.045, .011, .01), hair, [s * .041, .163, .103], 0, [0, 0, s * -.08], head));
  const mouth = mk(sp, MS(0x5a1a1a, { roughness: .6 }), [0, .05, .114], [.03, .009, .012], 0, head);
  [[0, .215, -.01, .108, .07, .11], [-.07, .19, .04, .055, .05, .06], [.07, .195, .03, .06, .05, .06], [0, .17, -.08, .1, .1, .06], [-.09, .13, -.04, .04, .07, .07], [.09, .13, -.04, .04, .07, .07], [.03, .24, .05, .05, .04, .05]]
    .forEach(([x, y, z, a, b, c]) => mk(sp, hair, [x, y, z], [a, b, c], 0, head));
  [[-.03, .26, .02, -.4], [.04, .265, .0, .5], [.0, .27, -.05, .1]].forEach(([x, y, z, r]) => mk(new T.ConeGeometry(.025, .07, 6), hair, [x, y, z], 0, [r * .5, 0, r], head)); // messy tufts
  mk(new T.TorusGeometry(.112, .009, 6, 24), dark, [0, .195, 0], 0, [PI / 2 - .12, 0, 0], head); // goggles strap
  [-1, 1].forEach(s => { mk(cyl(.032, .032, .025, 16), metal, [s * .042, .21, .1], 0, [PI / 2 - .5, 0, 0], head); mk(cyl(.026, .026, .027, 16), lens, [s * .042, .21, .1], 0, [PI / 2 - .5, 0, 0], head); });
  // space gear (hidden until space)
  const helmet = mk(new T.SphereGeometry(.21, 24, 16), MS(0xd8f0ff, { transparent: true, opacity: .22, roughness: .05, metalness: .2, depthWrite: false }), [0, .11, .01], 0, 0, head); helmet.castShadow = false;
  const collar = mk(new T.TorusGeometry(.12, .025, 8, 20), metal, [0, .53, 0], 0, [PI / 2, 0, 0], spine), pack = mk(new T.BoxGeometry(.26, .32, .12), MS(0xdedede), [0, .3, -.17], 0, 0, spine);
  const space = [helmet, collar, pack]; space.forEach(o => o.visible = false);
  g.scale.setScalar(1.25); g.rotation.order = 'YXZ'; // so he can lie down along any direction
  return { g, hips, spine, head, L, R, LA, RA, pup, brows, mouth, helmet, space, yaw: 0 };
}
// pose targets → joints (smoothly)
function aPose(A, P, k) {
  const s = (o, ax, v) => { o.rotation[ax] += ((v || 0) - o.rotation[ax]) * k; };
  s(A.spine, 'x', P.sx); s(A.spine, 'z', P.sz); s(A.spine, 'y', P.sy); s(A.head, 'x', P.nx); s(A.head, 'y', P.ny); s(A.head, 'z', P.nz);
  s(A.LA.sh, 'x', P.lsx); s(A.LA.sh, 'z', P.lsz ?? -.08); s(A.LA.el, 'x', P.lex ?? -.15); s(A.RA.sh, 'x', P.rsx); s(A.RA.sh, 'z', P.rsz ?? .08); s(A.RA.el, 'x', P.rex ?? -.15);
  s(A.RA.hand, 'y', P.rhy);
  s(A.L.hip, 'x', P.lhx); s(A.L.knee, 'x', P.lkx); s(A.R.hip, 'x', P.rhx); s(A.R.knee, 'x', P.rkx); s(A.L.hip, 'z', P.lhz); s(A.R.hip, 'z', P.rhz);
  A.hips.position.y += ((.95 + (P.hy || 0)) - A.hips.position.y) * k;
  const br = P.brow || 0; A.brows.forEach((b, i) => { b.position.y += ((.163 + br * .02) - b.position.y) * k; b.rotation.z += (((i ? 1 : -1) * (-.08 - br * .25)) - b.rotation.z) * k; });
  const mo = P.mouth || 0; A.mouth.scale.y += ((.009 + mo * .024) - A.mouth.scale.y) * k; A.mouth.scale.x += ((.03 - mo * .008) - A.mouth.scale.x) * k;
}
function walkPose(P, ph, amp = 1) {
  const s = Math.sin(ph); P.lhx = s * .55 * amp; P.rhx = -s * .55 * amp; P.lkx = Math.max(0, Math.sin(ph + 1.3)) * .9 * amp; P.rkx = Math.max(0, Math.sin(ph + 1.3 + PI)) * .9 * amp;
  P.lsx = -s * .45 * amp; P.rsx = s * .45 * amp; P.lex = -.35; P.rex = -.35; return P;
}

/* ---- the dimension machine: tanks, console + screen, keyboard, big red button, tesla coil, tubes, screwed panel ---- */
function makeMachine() {
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const dk = MS(0x2a2e36, { metalness: .6, roughness: .45 }), mt = MS(0x8a939e, { metalness: .85, roughness: .3 }), cu = MS(0xc87a3a, { metalness: .9, roughness: .35 }),
    glass = MS(0xbfefff, { transparent: true, opacity: .22, roughness: .05, depthWrite: false }), fluid = MS(0x37e6ff, { emissive: 0x1aa8c8, emissiveIntensity: 1.4, transparent: true, opacity: .85 }),
    red = MS(0xff2a1a, { emissive: 0xaa0a00, emissiveIntensity: .8 });
  const haz = texCanvas(128, 16, (c, w, h) => { c.fillStyle = '#ffc21a'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; for (let x = -16; x < w + 16; x += 16) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 8, h); c.lineTo(x + 16, 0); c.lineTo(x + 8, 0); c.fill(); } });
  mk(new T.BoxGeometry(1.8, .24, 1.05), dk, [0, .12, 0], 0, 0, body); mk(new T.BoxGeometry(1.8, .06, .01), new T.MeshStandardMaterial({ map: haz }), [0, .2, .53], 0, 0, body);
  // tank
  mk(cyl(.33, .33, .08, 20), mt, [-.52, .28, 0], 0, 0, body); mk(cyl(.33, .33, .08, 20), mt, [-.52, 1.32, 0], 0, 0, body);
  const fl = mk(cyl(.27, .27, .9, 20), fluid, [-.52, .8, 0], 0, 0, body); mk(cyl(.3, .3, .98, 20, true), glass, [-.52, .8, 0], 0, 0, body).castShadow = false;
  const bubs = []; for (let i = 0; i < 6; i++) bubs.push(mk(SPH(), MS(0xe0ffff, { emissive: 0x9ff3ff }), [-.52 + rnd(-.15, .15), rnd(.4, 1.2), rnd(-.15, .15)], [.03, .03, .03], 0, body));
  // console + screen + keyboard + red button + gauges + lights
  mk(new T.BoxGeometry(.72, .9, .6), dk, [.18, .69, -.05], 0, 0, body);
  const scv = document.createElement('canvas'); scv.width = 128; scv.height = 80; const stex = new T.CanvasTexture(scv);
  mk(new T.BoxGeometry(.6, .4, .04), mt, [.18, .92, .25], 0, [-.25, 0, 0], body); const scr = mk(new T.PlaneGeometry(.52, .32), new T.MeshBasicMaterial({ map: stex }), [.18, .925, .275], 0, [-.25, 0, 0], body);
  mk(new T.BoxGeometry(.6, .05, .24), mt, [.18, .5, .36], 0, [.25, 0, 0], body);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) mk(new T.BoxGeometry(.05, .02, .045), dk, [-.05 + i * .062, .53 + j * .012, .3 + j * .06], 0, [.25, 0, 0], body);
  const btn = mk(cyl(.055, .06, .05, 16), red, [.43, .58, .3], 0, 0, body);
  const lights = []; [[-.05, 1.18], [.08, 1.18], [.21, 1.18], [.34, 1.18]].forEach(([x, y], i) => lights.push(mk(SPH(), MS(i % 2 ? 0x2dff7a : 0xff3a2a, { emissive: i % 2 ? 0x1a9a4a : 0x9a1a1a, emissiveIntensity: 1 }), [x, y, .16], [.025, .025, .025], 0, body)));
  [-.02, .38].forEach(x => { mk(cyl(.07, .07, .02, 20), MS(0xf0f0e0), [x, .7, .255], 0, [PI / 2, 0, 0], body); mk(new T.BoxGeometry(.008, .06, .005), red, [x, .72, .268], 0, [0, 0, rnd(-1, 1)], body); });
  // tesla coil
  mk(cyl(.16, .2, .3, 14), mt, [.72, .39, 0], 0, 0, body); mk(cyl(.06, .06, .7, 10), cu, [.72, .85, 0], 0, 0, body);
  for (let i = 0; i < 5; i++) mk(new T.TorusGeometry(.12 - i * .015, .025, 8, 18), cu, [.72, .6 + i * .13, 0], 0, [PI / 2, 0, 0], body);
  const top = mk(SPH(), MS(0xbff6ff, { emissive: 0x37e6ff, emissiveIntensity: 1.2, metalness: .5 }), [.72, 1.3, 0], [.1, .1, .1], 0, body);
  // tubes
  [[[-.52, 1.36, 0], [-.3, 1.6, 0], [.1, 1.4, -.1], [.18, 1.14, -.1]], [[-.75, .3, .2], [-.9, .4, .5], [-.4, .3, .55], [.72, .3, .2]]].forEach(pts => {
    mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(...p))), 24, .035, 8), cu, 0, 0, 0, body); });
  // the screwed side panel on the tank base (front)
  const panel = new T.Group(); panel.position.set(-.52, .5, .32); body.add(panel); mk(new T.BoxGeometry(.38, .28, .02), mt, [0, 0, 0], 0, 0, panel);
  const screws = [[-.15, .11], [.15, .11], [-.15, -.11], [.15, -.11]].map(([x, y]) => mk(cyl(.02, .02, .03, 8), MS(0xd0d6dc, { metalness: .9, roughness: .2 }), [x, y, .02], 0, [PI / 2, 0, 0], panel));
  mk(new T.BoxGeometry(.3, .2, .01), MS(0x111111, { emissive: 0x3a0a00 }), [-.52, .5, .31], 0, 0, body); // the guts behind the panel
  g.scale.setScalar(1.35);
  return { g, body, scr: scv.getContext('2d'), stex, scrT: 0, panel, screws, fl, bubs, btn, lights, top, msg: 'CALIBRATING' };
}
function machineTick(Mc, dt, t) {
  Mc.bubs.forEach((b, i) => { b.position.y += dt * (.3 + i * .05); if (b.position.y > 1.22) b.position.y = .38; });
  Mc.fl.material.emissiveIntensity = 1.2 + Math.sin(t * 4) * .3; Mc.lights.forEach((l, i) => l.visible = Math.sin(t * (3 + i) + i) > -.2);
  Mc.top.material.emissiveIntensity = 1 + Math.random() * .8;
  Mc.scrT -= dt; if (Mc.scrT <= 0) { Mc.scrT = .1; const c = Mc.scr; c.fillStyle = '#031a12'; c.fillRect(0, 0, 128, 80); c.strokeStyle = '#2dff7a'; c.lineWidth = 2; c.beginPath();
    for (let x = 0; x < 128; x += 4) c.lineTo(x, 46 + Math.sin(x * .15 + t * 8) * 10 * Math.random()); c.stroke();
    c.fillStyle = Mc.msg === 'ERROR' || Mc.msg === '!!!' ? '#ff5a3a' : '#9fffc0'; c.font = 'bold 14px monospace'; c.fillText(Mc.msg + (Math.floor(t * 3) % 2 ? '_' : ''), 6, 18);
    if (Math.random() < .25) { c.fillStyle = 'rgba(55,230,255,.6)'; c.fillRect(0, Math.random() * 80, 128, 3); } Mc.stex.needsUpdate = true; }
}

/* ---- the T-rex ---- */
function makeDino() {
  const scale = texCanvas(128, 128, (c, w, h) => { c.fillStyle = '#4f7a32'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 * 5; x < w; x += 10) { c.fillStyle = `rgba(20,40,10,${rnd(.25, .5)})`; c.beginPath(); c.arc(x, y, 5, 0, PI); c.fill(); c.fillStyle = 'rgba(160,200,90,.25)'; c.fillRect(x - 2, y + 1, 3, 1); } for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(40,60,20,.35)'; c.beginPath(); c.arc(rnd(0, w), rnd(0, h), rnd(6, 16), 0, TAU); c.fill(); } });
  scale.wrapS = scale.wrapT = T.RepeatWrapping; scale.repeat.set(2, 2);
  const sk = MS(0xffffff, { map: scale, roughness: .8 }), belly = MS(0xc8bc7a), teeth = MS(0xfffbe8, { roughness: .3 }), eye = MS(0xffd02b, { emissive: 0x553300 }), blk = MS(0x111111), claw = MS(0xeee8d8), mouth = MS(0x7a2020);
  const g = new T.Group(), body = new T.Group(); body.position.y = 2.2; g.add(body); const sp = SPH();
  mk(sp, sk, [0, 0, 0], [.95, .85, 1.55], 0, body); mk(sp, belly, [0, -.3, .3], [.75, .6, 1.1], 0, body);
  mk(cyl(.42, .62, 1.1, 14), sk, [0, .55, 1.15], 0, [.9, 0, 0], body);
  const head = new T.Group(); head.position.set(0, 1.05, 1.75); body.add(head);
  mk(sp, sk, [0, .05, .25], [.48, .42, .72], 0, head); mk(sp, sk, [0, -.02, .8], [.36, .26, .42], 0, head);
  [-1, 1].forEach(s => { mk(sp, eye, [s * .34, .2, .42], [.08, .08, .06], 0, head); mk(new T.BoxGeometry(.02, .1, .02), blk, [s * .4, .2, .44], 0, 0, head); mk(sp, sk, [s * .3, .3, .42], [.14, .06, .12], 0, head); mk(sp, blk, [s * .14, .08, 1.18], [.03, .02, .02], 0, head); });
  for (let i = 0; i < 9; i++) { const z = .35 + i * .09; [-1, 1].forEach(s => mk(new T.ConeGeometry(.035, .13, 6), teeth, [s * (.3 - i * .012), -.2, z], 0, [PI, 0, 0], head)); }
  const jaw = new T.Group(); jaw.position.set(0, -.18, .2); head.add(jaw); mk(sp, sk, [0, -.06, .42], [.34, .12, .62], 0, jaw); mk(sp, mouth, [0, .02, .42], [.28, .04, .55], 0, jaw);
  for (let i = 0; i < 8; i++) { const z = .2 + i * .09; [-1, 1].forEach(s => mk(new T.ConeGeometry(.03, .11, 6), teeth, [s * (.27 - i * .012), .06, z], 0, 0, jaw)); }
  [-1, 1].forEach(s => { const a = new T.Group(); a.position.set(s * .6, -.1, 1.1); body.add(a); mk(cyl(.07, .06, .4, 8), sk, [0, -.2, .05], 0, [.5, 0, 0], a); mk(cyl(.05, .04, .3, 8), sk, [0, -.45, .2], 0, [-.6, 0, 0], a); [-.04, .04].forEach(x => mk(new T.ConeGeometry(.02, .08, 5), claw, [x, -.58, .3], 0, [PI * .7, 0, 0], a)); });
  const legs = [-1, 1].map(s => { const th = new T.Group(); th.position.set(s * .6, -.25, -.2); body.add(th); mk(sp, sk, [0, -.35, 0], [.36, .68, .5], 0, th);
    const kn = new T.Group(); kn.position.set(0, -.85, -.1); th.add(kn); mk(cyl(.16, .11, .95, 10), sk, [0, -.42, -.12], 0, [-.25, 0, 0], kn);
    const ft = new T.Group(); ft.position.set(0, -.85, -.25); kn.add(ft); mk(new T.BoxGeometry(.32, .14, .55), sk, [0, -.03, .2], 0, 0, ft); [-.11, 0, .11].forEach(x => mk(new T.ConeGeometry(.04, .16, 6), claw, [x, -.04, .52], 0, [PI / 2, 0, 0], ft));
    return { th, kn }; });
  const tail = []; let par = body, z0 = -1.3; for (let i = 0; i < 5; i++) { const seg = new T.Group(); seg.position.set(0, i ? 0 : .1, z0); par.add(seg); const r = .55 - i * .1; mk(cyl(r * .75, r, 1.0, 10), sk, [0, 0, -.5], 0, [PI / 2, 0, 0], seg); tail.push(seg); par = seg; z0 = -.95; }
  for (let i = 0; i < 9; i++) mk(new T.ConeGeometry(.09, .28, 5), MS(0x2f4a1e), [0, .85 - Math.abs(i - 2) * .05, 1.0 - i * .3], 0, 0, body);
  g.visible = false; g.scale.setScalar(1.15);
  return { g, body, head, jaw, legs, tail, ph: 0 };
}

/* ---- jungle bits ---- */
function leafTex() { return WD.leafT || (WD.leafT = texCanvas(64, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#2f5a1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke();
  for (let y = 6; y < h - 6; y += 7) { const L = (1 - Math.abs(y / h - .45) * 1.6) * w * .48; [-1, 1].forEach(s => { const gr = c.createLinearGradient(w / 2, y, w / 2 + s * L, y + 14); gr.addColorStop(0, '#3f8a2a'); gr.addColorStop(1, '#7ac24a'); c.fillStyle = gr; c.beginPath(); c.moveTo(w / 2, y); c.lineTo(w / 2 + s * L, y + 12); c.lineTo(w / 2 + s * L * .9, y + 16); c.lineTo(w / 2, y + 5); c.fill(); }); } })); }
function bentLeaf(len, wid, droop) {
  const geo = new T.PlaneGeometry(wid, len, 1, 10); geo.translate(0, len / 2, 0); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) / len; p.setZ(i, -v * v * droop * len); p.setX(i, p.getX(i) * (1 - v * .3)); } geo.computeVertexNormals(); return geo;
}
function palm(par, x, z, h, lean, yaw) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; par.add(g);
  const bark = [MS(0x7a5a3a), MS(0x5e4228)], n = 10; let px = 0, py = 0;
  for (let i = 0; i < n; i++) { const k = i / n, k2 = (i + 1) / n, x1 = lean * k * k * h * .35, x2 = lean * k2 * k2 * h * .35, y1 = k * h, y2 = k2 * h, len = Math.hypot(x2 - x1, y2 - y1);
    const s = mk(cyl(.16 - k2 * .06, .19 - k * .06, len * 1.04, 8), bark[i % 2], [(x1 + x2) / 2, (y1 + y2) / 2, 0], 0, [0, 0, -Math.atan2(x2 - x1, y2 - y1)], g); px = x2; py = y2; }
  const lm = new T.MeshStandardMaterial({ map: leafTex(), transparent: true, alphaTest: .4, side: T.DoubleSide, roughness: .8 }), top = new T.Group(); top.position.set(px, py, 0); g.add(top);
  for (let i = 0; i < 9; i++) { const lf = new T.Mesh(bentLeaf(rnd(2.2, 3), .9, rnd(.35, .6)), lm); lf.rotation.set(rnd(-.9, -.5), i / 9 * TAU + rnd(-.2, .2), 0, 'YXZ'); lf.castShadow = true; top.add(lf); }
  for (let i = 0; i < 3; i++) mk(SPH(), MS(0x5a3a1a), [Math.cos(i * 2) * .14, -.15, Math.sin(i * 2) * .14], [.12, .12, .12], 0, top);
  return { g, top: g.localToWorld(V3(px, py, 0)) };
}
function fern(par, x, z, s) {
  const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); par.add(g); const lm = WD.fernM || (WD.fernM = new T.MeshStandardMaterial({ map: leafTex(), transparent: true, alphaTest: .4, side: T.DoubleSide, roughness: .85, color: 0xb8e0a0 }));
  for (let i = 0; i < 8; i++) { const lf = new T.Mesh(bentLeaf(rnd(1.1, 1.6), .5, rnd(.5, .9)), lm); lf.rotation.set(rnd(-1.1, -.6), i / 8 * TAU + rnd(-.2, .2), 0, 'YXZ'); lf.castShadow = true; g.add(lf); }
  return g;
}

/* ---- the three worlds ---- */
function buildPrimal() {
  let P = new T.Group(); P.visible = false; WD.sc.add(P); WD.wP = P;
  P.add(new T.Mesh(new T.SphereGeometry(900, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, map: texCanvas(4, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a8ac8'); gr.addColorStop(.42, '#9fd8e8'); gr.addColorStop(.5, '#f0e8b0'); gr.addColorStop(.56, '#6a9a5a'); gr.addColorStop(1, '#2a4a1a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }) })));
  const gt = texCanvas(256, 256, (c, w, h) => { c.fillStyle = '#4a6a2a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { const v = rnd(0, 1); c.fillStyle = v < .5 ? `rgba(90,140,50,${rnd(.2, .6)})` : v < .8 ? `rgba(40,70,20,${rnd(.2, .6)})` : `rgba(110,80,40,${rnd(.2, .5)})`; c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(2, 6)); } });
  gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(140, 140); gt.encoding = T.sRGBEncoding;
  const gr = new T.Mesh(new T.PlaneGeometry(1600, 1600), MS(0xffffff, { map: gt, roughness: 1 })); gr.rotation.x = -PI / 2; gr.receiveShadow = true; P.add(gr);
  // young volcanoes far away + misty mountains
  [[-200, -520, 240], [260, -600, 300], [40, -760, 380]].forEach(([x, z, h]) => { const m = mk(new T.ConeGeometry(h * .9, h, 9), MS(0x4a5a3a, { flatShading: true }), [x, h / 2 - 2, z], 0, 0, P); m.castShadow = false; mk(new T.CircleGeometry(h * .12, 12), new T.MeshBasicMaterial({ color: 0xff7a2a }), [x, h - 3, z], 0, [-PI / 2, 0, 0], P); });
  for (let i = 0; i < 30; i++) { const a = PI + i / 29 * PI, d = rnd(500, 700), h = rnd(60, 160); mk(new T.ConeGeometry(h, h, 7), MS(0x3a5a3a, { flatShading: true }), [Math.cos(a) * d, h / 2 - 3, Math.sin(a) * d * .9 - 100], 0, 0, P).castShadow = false; }
  // palms + ferns (kept off the camera's view lane and Gary's patch)
  const ok = (x, z) => !(Math.abs(x) < 9 && z > -6) && Math.hypot(x - C0.x, z - C0.z) > 4.5 && !inView(x, z, 4.5);
  for (let i = 0; i < 30; i++) { const x = rnd(-55, 55), z = rnd(-80, 6); if (!ok(x, z)) continue; palm(P, x, z, rnd(5, 9), rnd(-1, 1), rnd(0, TAU)); }
  for (let i = 0; i < 46; i++) { const x = rnd(-45, 45), z = rnd(-60, 10); if (!ok(x, z)) continue; fern(P, x, z, rnd(.8, 1.8)); }
  P.traverse(o => { if (o.isMesh && o.castShadow) { o.getWorldPosition(WD.tmpV || (WD.tmpV = V3(0, 0, 0))); if (WD.tmpV.distanceTo(C0) > 26) o.castShadow = false; } }); // shadows only near the stage
  // the dino's hiding spot: a thick fern wall
  const P0 = P; P = WD.pStage = stageGrp(P0);
  WD.dStart = V3(C0.x - 20, 0, C0.z - 30); WD.rustle = [];
  for (let i = 0; i < 9; i++) WD.rustle.push(fern(P, WD.dStart.x + rnd(-4, 4), WD.dStart.z + rnd(3, 6), rnd(1.6, 2.4)));
  // hammock between two palms
  const pa = palm(P, C0.x - 1.9, C0.z - 1, 6, -.3, .3), pb = palm(P, C0.x + 1.9, C0.z - 1.3, 6.5, .3, 2.1);
  const hg = new T.PlaneGeometry(2.7, .85, 20, 5), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), u = x / 1.35; hp.setZ(i, -(1 - u * u) * .45 + (y * y) * .5); }
  hg.computeVertexNormals();
  const ht = texCanvas(128, 64, (c, w, h) => { c.fillStyle = '#5a7a2a'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { c.fillStyle = (x / 8) % 2 ? '#7a9a3a' : '#4a6a1a'; c.fillRect(x, 0, 6, h); } for (let y = 0; y < h; y += 8) { c.fillStyle = 'rgba(40,50,10,.45)'; c.fillRect(0, y, w, 2); } });
  const hm = new T.Mesh(hg, MS(0xffffff, { map: ht, side: T.DoubleSide, roughness: .9 })); hm.rotation.x = -PI / 2; hm.position.set(C0.x, 1.25, C0.z - 1.15); hm.rotation.z = -.07; hm.castShadow = hm.receiveShadow = true; P.add(hm);
  const rope = MS(0x8a6a3a); [[-1, pa], [1, pb]].forEach(([s, p]) => { const a = V3(C0.x + s * 1.35, 1.3, C0.z - 1.15), b = V3(C0.x + s * 1.9, 2.4, C0.z - 1.1 - (s > 0 ? .2 : 0)); mk(new T.TubeGeometry(new T.LineCurve3(a, b), 2, .025, 6), rope, 0, 0, 0, P); });
  WD.hamPos = V3(C0.x + 1.1, .98, C0.z - 1.15); // his feet; lying down, his body runs 2.2 m toward −x
  // rocks to grab
  for (let i = 0; i < 6; i++) mk(new T.DodecahedronGeometry(rnd(.12, .25), 0), MS(0x6a6a62, { flatShading: true }), [C0.x + 1.2 + rnd(-.8, .8), .1, C0.z + 1.4 + rnd(-.4, .4)], 0, [rnd(0, 3), rnd(0, 3), 0], P);
  P = P0;
  // pterodactyls circling
  WD.pteros = []; for (let i = 0; i < 3; i++) { const p = new T.Group(), m = MS(0x6a4a3a, { side: T.DoubleSide }); mk(new T.ConeGeometry(.35, 2.2, 6), m, [0, 0, 0], 0, [PI / 2, 0, 0], p); mk(new T.ConeGeometry(.12, 1.2, 4), m, [0, .2, 1.4], 0, [PI / 2, 0, 0], p);
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute([0, 0, .6, 0, 0, -.6, 3.2, 0, -.2], 3)); wg.computeVertexNormals();
    const w1 = new T.Mesh(wg, m), w2 = new T.Mesh(wg, m); w2.scale.x = -1; p.add(w1, w2); P.add(p); WD.pteros.push({ p, w1, w2, r: rnd(60, 120), h: rnd(50, 90), sp: rnd(.08, .14) * (i % 2 ? 1 : -1), o: rnd(0, TAU) }); }
  // the dino
  WD.dino = makeDino(); WD.pStage.add(WD.dino.g);
}
function buildSpace() {
  const S = new T.Group(); S.visible = false; WD.sc.add(S); WD.wS = S; WD.sStage = stageGrp(S);
  S.add(new T.Mesh(new T.SphereGeometry(900, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, color: 0x01020a })));
  const N = 2500, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = rnd(0, TAU), b = Math.acos(rnd(-1, 1)), r = 800; pos[i * 3] = Math.sin(b) * Math.cos(a) * r; pos[i * 3 + 1] = Math.cos(b) * r; pos[i * 3 + 2] = Math.sin(b) * Math.sin(a) * r; }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3)); S.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
  const neb = texCanvas(128, 128, (c, w, h) => { const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(160,90,255,.55)'); gr.addColorStop(.5, 'rgba(60,90,220,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  [[-300, 260, -700, 700], [350, 120, -650, 520], [0, 380, -720, 600]].forEach(([x, y, z, s]) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: neb, blending: T.AdditiveBlending, depthWrite: false, fog: false, opacity: .8 })); sp.material.opacity = .3; sp.position.set(x, y, z); sp.scale.setScalar(s * .8); S.add(sp); });
  const pt = texCanvas(512, 256, (c, w, h) => { const cols = ['#c86a3a', '#e8a86a', '#a04a2a', '#f0c890', '#b85a3a', '#d8986a']; for (let y = 0; y < h; y += 6) { c.fillStyle = cols[(y / 6 + (Math.sin(y * .1) * 2 | 0)) % cols.length | 0] || cols[0]; c.fillRect(0, y, w, 6); } c.fillStyle = 'rgba(255,240,220,.35)'; c.beginPath(); c.ellipse(320, 150, 40, 18, 0, 0, TAU); c.fill(); });
  const planet = mk(new T.SphereGeometry(170, 48, 32), new T.MeshStandardMaterial({ map: pt, roughness: 1, fog: false }), [-260, 140, -640], 0, [0, 0, .3], S); planet.castShadow = planet.receiveShadow = false; WD.planet = planet;
  const atm = new T.Mesh(new T.SphereGeometry(182, 48, 32), new T.MeshBasicMaterial({ color: 0x6ab8ff, transparent: true, opacity: .18, side: T.BackSide, blending: T.AdditiveBlending, fog: false })); atm.position.copy(planet.position); S.add(atm);
  const rt = texCanvas(256, 8, (c, w, h) => { for (let x = 0; x < w; x++) { c.fillStyle = `rgba(230,200,160,${(Math.sin(x * .3) * .5 + .5) * .6 * (x > 20 ? 1 : 0)})`; c.fillRect(x, 0, 1, h); } });
  const ringG = new T.RingGeometry(220, 330, 96, 1); const rp = ringG.attributes.position, uv = ringG.attributes.uv; for (let i = 0; i < rp.count; i++) { const r = Math.hypot(rp.getX(i), rp.getY(i)); uv.setXY(i, (r - 220) / 110, .5); }
  const ring = new T.Mesh(ringG, new T.MeshBasicMaterial({ map: rt, transparent: true, side: T.DoubleSide, fog: false, depthWrite: false })); ring.position.copy(planet.position); ring.rotation.set(1.25, .2, .3); S.add(ring);
  WD.asts = []; const am = MS(0x3e3832, { flatShading: true, roughness: 1 });
  for (let i = 0; i < 26; i++) { const s = rnd(.6, 8), m = mk(new T.DodecahedronGeometry(s, 0), am, [rnd(-120, 120), rnd(-10, 60), rnd(-160, -30)], 0, [rnd(0, 3), rnd(0, 3), 0], S); WD.asts.push({ m, v: V3(rnd(-1, 1), rnd(-.3, .3), rnd(-.5, .5)), r: V3(rnd(-.4, .4), rnd(-.4, .4), 0) }); }
  // Gary's floating rock (he keeps his gravity)
  const pg = new T.CylinderGeometry(4.6, 2.2, 2.6, 10, 2); const pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) if (pp.getY(i) < 1.2) { pp.setX(i, pp.getX(i) * rnd(.85, 1.1)); pp.setZ(i, pp.getZ(i) * rnd(.85, 1.1)); pp.setY(i, pp.getY(i) + rnd(-.3, .3)); }
  pg.computeVertexNormals(); WD.gRock = mk(pg, MS(0x5a524a, { flatShading: true, roughness: 1 }), [1.5, -1.3, 7], 0, 0, S);
  // floating tools around Aude
  const steel = MS(0xb8c0c8, { metalness: .9, roughness: .25 }), grip = MS(0xe07a5f);
  const wrench = () => { const g = new T.Group(); mk(new T.BoxGeometry(.04, .32, .015), steel, [0, 0, 0], 0, 0, g); mk(new T.TorusGeometry(.045, .015, 6, 12, PI * 1.5), steel, [0, .18, 0], 0, [0, 0, PI * .25], g); return g; };
  const sdriver = () => { const g = new T.Group(); mk(cyl(.025, .025, .12, 8), grip, [0, .06, 0], 0, 0, g); mk(cyl(.007, .007, .14, 6), steel, [0, -.07, 0], 0, 0, g); return g; };
  const hammer = () => { const g = new T.Group(); mk(cyl(.015, .015, .3, 6), MS(0x8a5a3a), [0, 0, 0], 0, 0, g); mk(new T.BoxGeometry(.12, .05, .05), steel, [0, .15, 0], 0, 0, g); return g; };
  const bolt = () => { const g = new T.Group(); mk(cyl(.03, .03, .02, 6), steel, [0, 0, 0], 0, 0, g); mk(cyl(.012, .012, .08, 6), steel, [0, -.04, 0], 0, 0, g); return g; };
  WD.tools = [wrench, sdriver, hammer, bolt, bolt, sdriver].map((f, i) => { const g = f(); g.scale.setScalar(1.6); WD.sStage.add(g); return { g, o: V3(rnd(-1.4, 1.4), rnd(-.6, 1.4), rnd(-.8, .8)), ph: rnd(0, TAU), fly: null }; });
  WD.wrench = wrench(); WD.wrench.scale.setScalar(2.6); WD.sStage.add(WD.wrench);
}
function buildShowCommon() {
  // the volcano world gets the lava pool + the lump of rock
  const V = WD.wV, lava = new T.Mesh(new T.CircleGeometry(3.9, 40), new T.MeshBasicMaterial({ color: 0xe8480c, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  lava.rotation.x = -PI / 2; lava.position.set(C0.x, .07, C0.z); const VS = WD.vStage = stageGrp(V); VS.add(lava); WD.lavaPool = lava;
  const rg = new T.DodecahedronGeometry(2.9, 1), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const k = rnd(.9, 1.08); rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k, rp.getZ(i) * k); } rg.computeVertexNormals();
  WD.isle = mk(rg, MS(0x2e2422, { flatShading: true, roughness: .95 }), [C0.x, 0, C0.z], [1, .3, 1], 0, VS); WD.isleTop = .82;
  WD.pops = []; for (let i = 0; i < 7; i++) { const b = mk(SPH(), MS(0xffb34a, { emissive: 0xff6a1a, emissiveIntensity: 1.2 }), [0, -1, 0], [.2, .2, .2], 0, VS); b.castShadow = false; WD.pops.push({ b, t: rnd(0, 2) }); }
  [...V.children].forEach(o => { if (o.isMesh && o.geometry && /Dodecahedron|Circle/.test(o.geometry.type) && o !== WD.isle && o !== lava && (inView(o.position.x, o.position.z, 3.2) || Math.hypot(o.position.x - C0.x, o.position.z - C0.z) < 5.5)) V.remove(o); });
  WD.stage = stageGrp(WD.sc);
  WD.aude = makeAude(); WD.stage.add(WD.aude.g);
  WD.mach = makeMachine(); WD.stage.add(WD.mach.g);
  WD.held = { screw: null, rock: null };
  const sd = new T.Group(); mk(cyl(.025, .025, .12, 8), MS(0xe07a5f), [0, .06, 0], 0, 0, sd); mk(cyl(.007, .007, .14, 6), MS(0xb8c0c8, { metalness: .9 }), [0, -.07, 0], 0, 0, sd); sd.scale.setScalar(1.3); sd.visible = false; WD.stage.add(sd); WD.held.screw = sd;
  const rk = mk(new T.DodecahedronGeometry(.13, 0), MS(0x6a6a62, { flatShading: true }), 0, 0, 0, WD.stage); rk.visible = false; WD.held.rock = rk;
  const bub = document.createElement('div'); bub.className = 'bub'; R.root.insertBefore(bub, R.root.querySelector('.fx')); WD.bub = bub;
  const fl = document.createElement('div'); fl.className = 'wflash'; R.root.insertBefore(fl, R.bg); WD.wflash = fl;
  { const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(16 * 3), 3)); WD.tether = new T.Line(tg, new T.LineBasicMaterial({ color: 0xffd23a })); WD.tether.frustumCulled = false; WD.tether.visible = false; WD.stage.add(WD.tether);
    const gt = texCanvas(64, 64, (c, w, h) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,230,120,1)'); g.addColorStop(.4, 'rgba(255,190,60,.5)'); g.addColorStop(1, 'rgba(255,160,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    WD.wGlow = new T.Sprite(new T.SpriteMaterial({ map: gt, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); WD.wGlow.scale.setScalar(1.5); WD.wGlow.visible = false; WD.sStage.add(WD.wGlow); }
  garySkinInit();
}
/* ---- Gary's skins: same form, new look ---- */
function garySkinInit() {
  const G = WD.gary; if (!G || G.own) return; G.own = true;
  G.inner.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.userData.c0 = m.material.color.getHex(); m.userData.own = true; } });
  WD.scaleT = texCanvas(64, 64, (c, w, h) => { c.fillStyle = '#5aa03a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 6) for (let x = (y / 6) % 2 * 4; x < w; x += 8) { c.fillStyle = 'rgba(20,60,10,.5)'; c.beginPath(); c.arc(x, y, 4, 0, PI); c.fill(); c.fillStyle = 'rgba(190,240,120,.35)'; c.fillRect(x - 2, y + 1, 3, 1); } for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(30,70,20,.4)'; c.beginPath(); c.arc(rnd(0, w), rnd(0, h), rnd(4, 9), 0, TAU); c.fill(); } });
  const hel = new T.Group(); hel.position.set(0, .2, .22); G.inner.add(hel); G.helmet = hel;
  const hm = new T.Mesh(new T.SphereGeometry(.2, 20, 14), new T.MeshStandardMaterial({ color: 0xd8f0ff, transparent: true, opacity: .25, roughness: .05, metalness: .2, depthWrite: false })); hm.userData.own = true; hel.add(hm);
  const rim = new T.Mesh(new T.TorusGeometry(.13, .025, 8, 18), new T.MeshStandardMaterial({ color: 0xc8ccd2, metalness: .8, roughness: .3 })); rim.rotation.x = PI / 2 + .3; rim.position.y = -.12; rim.userData.own = true; hel.add(rim); hel.visible = false;
}
function garySkin(w) {
  const G = WD.gary; if (!G || !G.own) return; const L = G.L;
  L.forEach(m => { if (!m.isMesh) return; m.material.color.setHex(m.userData.c0); if (m.material.map) { m.material.map = null; m.material.needsUpdate = true; } });
  if (w === 'P') { [0, 1, 8].forEach(i => { if (L[i]) { L[i].material.map = WD.scaleT; L[i].material.color.setHex(0xffffff); L[i].material.needsUpdate = true; } }); [2, 6, 7].forEach(i => L[i] && L[i].material.color.setHex(0x8a5a2a)); if (L[3]) L[3].material.color.setHex(0x2f6a2a); }
  G.helmet.visible = w === 'S';
}

/* ---- the director ---- */
function bub(txt, dur = 2) { if (!WD.bub) return; WD.bub.textContent = txt; WD.bub.classList.add('on'); WD.bubT = dur; SFX.mumble(audePan()); }
function audePan() { if (!WD.aude) return 0; const v = WD.aude.g.getWorldPosition(V3(0, 0, 0)).project(WD.cam); return clamp(v.x, -1, 1); }
function sAct(a) { SH.act = a; SH.at = SH.t; SH.n = 0; }
function sched(list) { SH.ev = list.map(([t, f]) => ({ t, f, done: false })); }
function mLocal(x, y, z) { WD.mach.g.updateMatrixWorld(true); return WD.stage.worldToLocal(WD.mach.g.localToWorld(V3(x, y, z))); }
function flashTo(w, extra) {
  const f = WD.wflash; f.style.transition = 'none'; f.style.opacity = 1; SFX.portal(audePan()); extra && extra(); R.shake = Math.max(R.shake, .25);
  setTimeout(() => { if (!WD.wflash) return; goWorld(w); requestAnimationFrame(() => { f.style.transition = 'opacity .9s'; f.style.opacity = 0; }); }, 90);
}
function goWorld(w) {
  SH.w = w; SH.t = 0; SH.n = 0; const A = WD.aude, Mc = WD.mach;
  WD.wV.visible = w === 'V'; WD.wP.visible = w === 'P'; WD.wS.visible = w === 'S';
  A.space.forEach(o => o.visible = w === 'S'); if (WD.tether) { WD.tether.visible = false; WD.wGlow.visible = false; } A.g.rotation.set(0, 0, 0); WD.held.screw.visible = false; WD.held.rock.visible = false;
  Mc.g.rotation.set(0, -.52, 0); Mc.panel.visible = true; Mc.panel.position.set(-.52, .5, .32); Mc.panel.rotation.set(0, 0, 0); Mc.screws.forEach(s => { s.visible = true; s.position.z = .02; }); Mc.msg = 'CALIBRATING';
  const sc = WD.sc, hemi = WD.hemi, key = WD.key;
  if (w === 'V') { sc.fog.color.setHex(0x2a0e12); sc.fog.density = .0042; hemi.color.setHex(0x6a4a7a); hemi.groundColor.setHex(0x2a0c06); hemi.intensity = .55; key.color.setHex(0xffb58a); key.intensity = 1.1; WD.r.toneMappingExposure = 1.1;
    Mc.g.position.set(C0.x + 1.0, WD.isleTop, C0.z - .7); A.g.position.set(C0.x - .7, WD.isleTop, C0.z + .5); A.yaw = -.5; sAct('panic');
    sched([[.2, () => bub('!!!', 2.2)], [3.4, () => bub('the rock is SINKING', 2.4)], [5.4, () => { sAct('idea'); bub('💡', 1.8); SFX.ding(); }], [6.6, () => sAct('toPanel')],
      [7.6, () => sAct('unscrew')], [8.2, () => popScrew(0)], [8.8, () => popScrew(1)], [9.4, () => popScrew(2)], [10.0, () => popScrew(3)], [10.4, () => { dropPanel(); Mc.msg = 'ERROR'; }],
      [10.9, () => { SFX.mclick(); bub('…uh', 1.2); }], [11.5, () => flashTo('P')]]); }
  if (w === 'P') { sc.fog.color.setHex(0xcfe2c4); sc.fog.density = .0042; hemi.color.setHex(0xbfe8ff); hemi.groundColor.setHex(0x3a5a1a); hemi.intensity = .9; key.color.setHex(0xfff0c8); key.intensity = 1.5; WD.r.toneMappingExposure = 1.05;
    Mc.g.position.set(C0.x + 2.7, 0, C0.z + .5); A.g.position.copy(WD.hamPos); A.yaw = PI / 2; sAct('hammock');
    const D = WD.dino; D.g.visible = false; D.g.position.copy(WD.dStart); D.jaw.rotation.x = 0; D.run = undefined; D.bite = undefined; D.roar1 = D.dust = D.lunge = D.snap = false; D.runK = 0; D.ph = 0; SH.bph = 0; SH.lastHit = undefined;
    sched([[1.3, () => sAct('lookUp')], [1.5, () => bub('?', 2)], [3.6, () => { sAct('shrug'); bub('🤷', 1.8); }], [5.2, () => sAct('rollOut')], [6.3, () => sAct('toWork')], [7.6, () => sAct('work')],
      [10.2, () => { SH.rustle = 1.6; SFX.rustle(); }], [10.9, () => SFX.thoom(-.6)], [11.6, () => SFX.thoom(-.5)], [12.2, () => dinoGo()], [12.9, () => { sAct('see'); bub('!!!', 1.6); }],
      [13.8, () => sAct('grabRock')], [14.5, () => sAct('bonk')], [17.85, () => { if (WD.dino.run !== undefined) WD.dino.bite = 0; sAct('see'); bub('😱', 1); }], [18.7, () => flashTo('S')]]); }
  if (w === 'S') { sc.fog.color.setHex(0x000000); sc.fog.density = .0006; hemi.color.setHex(0x5a6aaa); hemi.groundColor.setHex(0x05050c); hemi.intensity = .3; key.color.setHex(0xfff4e8); key.intensity = 1.5; WD.r.toneMappingExposure = .95;
    Mc.g.position.set(C0.x + 1.8, 1.2, C0.z - .6); A.g.position.set(C0.x - .4, 1.4, C0.z + .3); A.yaw = -.4; sAct('float');
    WD.tools.forEach(t => { t.fly = null; t.g.visible = true; }); WD.wrench.visible = true; WD.wrenchV = null; WD.flyT = 2;
    sched([[.5, () => bub('whoa… SPACE?! 🚀', 2)], [2.6, () => { sAct('drop'); bub('my wrench!! 🔧', 1.8); }], [3.2, () => sAct('grab')], [4.9, () => bub('come… ON… 😫', 1.8)], [7.4, () => { sAct('sigh'); bub('*sigh*', 2.2); SFX.sigh(audePan()); }], [9.6, () => { sAct('spaceWork'); bub('fine. no wrench.', 1.9); }],
      [12, () => bub('hmm… what\'s this button? 🤔', 2.2)], [13.8, () => sAct('press')], [14.35, () => { SFX.beep(); WD.mach.msg = '!!!'; }], [14.8, () => bub('…uh oh', 1.8)], [16.4, () => flashTo('V')]]); }
  garySkin(w);
}
function popScrew(i) { const s = WD.mach.screws[i]; s.userData.v = V3(rnd(-.5, .5), 1.2, 1); s.userData.t = 0; SFX.tink(audePan()); }
function dropPanel() { WD.mach.panel.userData.fall = 0; SFX.clunk(audePan()); }
function dinoGo() { const D = WD.dino; D.g.visible = true; D.g.position.copy(WD.dStart); D.run = 0; D.bite = undefined; D.roar1 = D.dust = D.lunge = D.snap = false; R.shake = Math.max(R.shake, .2); }
function holdAt(obj, hand, off) { hand.updateMatrixWorld(true); const q = new T.Quaternion(); hand.getWorldQuaternion(q); obj.position.copy(obj.parent.worldToLocal(hand.localToWorld(off.clone()))); obj.quaternion.copy(q); }
function showTick(dt, t) {
  if (!WD.aude) return; SH.t += dt; const A = WD.aude, Mc = WD.mach, st = SH.t - SH.at;
  for (const e of SH.ev) if (!e.done && SH.t >= e.t) { e.done = true; e.f(); }
  if (WD.bubT > 0) { WD.bubT -= dt; if (WD.bubT <= 0) WD.bub.classList.remove('on'); }
  machineTick(Mc, dt, t);
  const P = { nx: 0, ny: 0 }; let k = Math.min(1, dt * 12);
  const face = (yaw, rate = 8) => { A.yaw = lerpAngle(A.yaw, yaw, dt * rate); };
  const toward = (p, sp) => { const d = V3(p.x - A.g.position.x, 0, p.z - A.g.position.z), L = d.length(); if (L > .05) { A.g.position.addScaledVector(d.normalize(), Math.min(L, sp * dt)); face(Math.atan2(d.x, d.z), 10); } return L; };
  const mYaw = Mc.g.rotation.y + PI; // facing the machine's front
  if (SH.w === 'V') {
    const sink = Math.min(.45, SH.t * .035); WD.isle.position.y = -sink; const top = WD.isleTop - sink; Mc.g.position.y = top; A.g.position.y = top;
    WD.lavaPool.material.color.setHSL(.045, 1, .42 + Math.sin(t * 3) * .05);
    WD.pops.forEach(p => { p.t -= dt; if (p.t <= 0) { p.t = rnd(.6, 2.2); const a = rnd(0, TAU), r = rnd(3.0, 3.8); p.b.position.set(C0.x + Math.cos(a) * r, .05, C0.z + Math.sin(a) * r); p.s = 0; if (Math.random() < .4) SFX.pop(audePan()); } p.s = (p.s || 0) + dt * 3; const s = Math.sin(Math.min(PI, p.s)) * .25; p.b.scale.setScalar(Math.max(.001, s)); });
    if (SH.act === 'panic') { const c = V3(C0.x - .5, 0, C0.z + .4), a = st * 3.2; const tgt = V3(c.x + Math.cos(a) * .8, 0, c.z + Math.sin(a) * .8); A.g.position.x = tgt.x; A.g.position.z = tgt.z; face(a + PI, 20);
      walkPose(P, t * 16, 1.1); P.lsx = -2.6 + Math.sin(t * 18) * .5; P.rsx = -2.6 + Math.cos(t * 17) * .5; P.lsz = -.4; P.rsz = .4; P.lex = -.4; P.rex = -.4; P.ny = Math.sin(t * 9) * .5; P.brow = 1; P.mouth = 1; }
    if (SH.act === 'idea') { P.rsx = -2.8; P.rex = -.3; P.rsz = .1; P.nx = -.2; P.nz = .15; P.brow = 1; P.mouth = .4; face(-.5); }
    if (SH.act === 'toPanel') { const L = toward(mLocal(-.52, 0, 1.1), 2.2); if (L > .05) walkPose(P, t * 12); }
    if (SH.act === 'unscrew') { face(mYaw); P.hy = -.28; P.lhx = -1.2; P.lkx = 1.6; P.rhx = -.5; P.rkx = 1.1; P.sx = .35; P.rsx = -1.35; P.rex = -.35; P.rhy = t * 14; P.lsx = -.6; P.lex = -.6; P.nx = .2;
      WD.held.screw.visible = true; holdAt(WD.held.screw, A.RA.hand, V3(0, -.12, .06)); }
    else WD.held.screw.visible = false;
  }
  if (SH.w === 'P') {
    if (Math.random() < dt * .7) SFX.chirp(rnd(-.8, .8));
    WD.pteros.forEach(p => { const a = t * p.sp + p.o; p.p.position.set(Math.cos(a) * p.r, p.h + Math.sin(t + p.o) * 4, Math.sin(a) * p.r - 150); p.p.rotation.y = -a + (p.sp > 0 ? 0 : PI); const f = Math.sin(t * 5 + p.o) * .5; p.w1.rotation.z = f; p.w2.rotation.z = -f; });
    if (SH.rustle > 0) { SH.rustle -= dt; WD.rustle.forEach((f, i) => { f.rotation.z = Math.sin(t * 30 + i) * .12 * SH.rustle; }); }
    if (SH.act === 'hammock' || SH.act === 'lookUp' || SH.act === 'shrug') {
      A.g.position.copy(WD.hamPos); A.g.rotation.x = -PI / 2 + (SH.act === 'shrug' ? .9 : SH.act === 'lookUp' ? .25 : 0) * Math.min(1, st * 2); A.yaw = PI / 2;
      P.lsx = -2.9; P.lex = -2.2; P.rsx = -2.9; P.rex = -2.2; P.lhx = 0; P.rhx = 0; P.lhz = -.05; P.rhz = .05;
      if (SH.act === 'lookUp') { P.nx = -.45; P.ny = Math.sin(st * 2.6) * .7; P.brow = .9; P.mouth = .3; P.lsx = -.4; P.rsx = -.4; P.lex = -.6; P.rex = -.6; }
      if (SH.act === 'shrug') { const s = Math.min(1, st * 3) * (1 - Math.max(0, st - 1.1)); P.lsz = -1.1 * s; P.rsz = 1.1 * s; P.lsx = -.6; P.rsx = -.6; P.lex = -1.3; P.rex = -1.3; P.nz = .35 * s; P.brow = .8 * s; P.lhx = -1.4; P.rhx = -1.4; P.lkx = 1.4; P.rkx = 1.4; }
    }
    if (SH.act === 'rollOut') { const e = Math.min(1, st / .9), to = V3(C0.x - .2, 0, C0.z + .6); A.g.position.lerpVectors(WD.hamPos, to, e); A.g.position.y = lerp(WD.hamPos.y, 0, e) + Math.sin(e * PI) * .4; A.g.rotation.x = lerp(-PI / 2 + .9, 0, e); A.g.rotation.z = Math.sin(e * PI) * .6; }
    else if (SH.act !== 'hammock' && SH.act !== 'lookUp' && SH.act !== 'shrug') { A.g.rotation.x = 0; A.g.rotation.z = 0; }
    if (SH.act === 'toWork') { const L = toward(mLocal(-.1, 0, .95), 2); if (L > .05) walkPose(P, t * 12); }
    if (SH.act === 'work') { face(mYaw); P.rsx = -1.3 + Math.sin(t * 7) * .35; P.rex = -.5; P.lsx = -1.1; P.lex = -.5; P.sx = .15; P.nx = .2; P.ny = Math.sin(t * .8) * .2;
      if (Math.sin(t * 7) < -.95 && (SH.n = (SH.n || 0) + 1) % 6 === 1) SFX.tinker(audePan()); }
    if (SH.act === 'see') { face(Math.atan2(WD.dino.g.position.x - A.g.position.x, WD.dino.g.position.z - A.g.position.z), 14); A.g.position.y = Math.max(0, Math.sin(Math.min(PI, st * 7)) * .35); P.lsx = -2.4; P.rsx = -2.4; P.lsz = -.5; P.rsz = .5; P.brow = 1; P.mouth = 1; P.sx = -.2; }
    if (SH.act === 'grabRock') { A.g.position.y = 0; face(mYaw); const e = Math.min(1, st / .4); P.hy = -.35 * Math.sin(e * PI); P.sx = .7 * Math.sin(e * PI); P.rsx = -1.2; P.lkx = .8 * Math.sin(e * PI); P.rkx = .8 * Math.sin(e * PI); P.brow = 1; P.mouth = 1; if (st > .25) WD.held.rock.visible = true; }
    if (SH.act === 'bonk') { face(mYaw); const f = 1.6 + st * 2.6, ph = SH.bph = (SH.bph || 0) + dt * f * TAU, s = Math.sin(ph); P.rsx = -2.3 + (s * .5 + .5) * 1.6; P.rex = -.4; P.lsx = -.9; P.lex = -.8; P.sx = .2 + (s * .5 + .5) * .2; P.brow = 1; P.mouth = 1; P.ny = Math.sin(t * 20) * .1;
      A.g.position.y = Math.abs(Math.sin(t * 9)) * .04; const hit = Math.floor(ph / TAU); if (hit !== SH.lastHit) { SH.lastHit = hit; SFX.bonk(audePan(), f); Mc.g.position.y = .04; const v = WD.stage.localToWorld(mLocal(-.1, .6, .3)).project(WD.cam); sparks((v.x + 1) / 2 * R.W, (1 - v.y) / 2 * R.H, 6 + Math.min(20, f * 1.5 | 0), -PI / 2, 1.2, 300); } Mc.g.position.y *= .8; }
    if (WD.held.rock.visible) holdAt(WD.held.rock, A.RA.hand, V3(0, -.12, .04));
    // the T-rex: ROAR → RUN → BITE
    const D = WD.dino; if (D.g.visible && D.run !== undefined) { D.run += dt; const to = A.g.position, d = V3(to.x - D.g.position.x, 0, to.z - D.g.position.z), L = d.length(), R0 = 3.4, RT = 1.3;
      D.g.rotation.y = Math.atan2(d.x, d.z); const sm = x => x * x * (3 - 2 * x);
      if (D.run < RT) { // 🦖 rears up and ROARS
        const r = D.run / RT, e = sm(Math.min(1, r * 4) * Math.min(1, (1 - r) * 3.5)), sh = Math.sin(t * 34) * .13 * e;
        D.body.position.y = 2.2 + .3 * e; D.body.rotation.set(-.32 * e, 0, sh * .3); D.head.rotation.set(-.55 * e, sh, sh * .6); D.jaw.rotation.x = .15 + 1.15 * e + Math.sin(t * 40) * .05 * e;
        D.legs[0].th.rotation.x = -.15 * e; D.legs[1].th.rotation.x = .2 * e; D.legs[0].kn.rotation.x = .25 * e; D.legs[1].kn.rotation.x = .1 * e; D.tail.forEach((sg, i) => { sg.rotation.x = .08 * e; sg.rotation.y = Math.sin(t * 9 + i * .7) * .1 * e; });
        if (r > .15 && r < .8) R.shake = Math.max(R.shake, .3 * e); if (!D.roar1 && r > .12) { D.roar1 = true; SFX.roar(audePan() - .3); }
        if (!D.dust && r > .2) { D.dust = true; const v = D.g.position.clone().project(WD.cam); sparks((v.x + 1) / 2 * R.W, (1 - v.y) / 2 * R.H, 14, -PI / 2, 1.4, 160); } }
      else if (D.bite === undefined) { // 🏃 the charge: big strides, forward lean, head steady, tail out for balance
        const sp = Math.min(11, 5 + (D.run - RT) * 3), mv = L > R0;
        if (mv) { D.g.position.addScaledVector(d.clone().normalize(), Math.min(L - R0, sp * dt)); D.ph += dt * sp * 1.05; if (Math.floor(D.ph / PI) !== D.lastStep) { D.lastStep = Math.floor(D.ph / PI); SFX.thoom(audePan() - .2); R.shake = Math.max(R.shake, .1); } }
        else D.ph += dt * 2.2;
        const k = D.runK = (D.runK || 0) + ((mv ? 1 : .2) - (D.runK || 0)) * Math.min(1, dt * 5), s = Math.sin(D.ph);
        D.legs[0].th.rotation.x = s * 1.0 * k; D.legs[1].th.rotation.x = -s * 1.0 * k; D.legs[0].kn.rotation.x = Math.max(0, Math.cos(D.ph)) * 1.3 * k; D.legs[1].kn.rotation.x = Math.max(0, -Math.cos(D.ph)) * 1.3 * k;
        D.body.position.y = 2.1 + Math.abs(Math.cos(D.ph)) * .25 * k; D.body.rotation.set(.28 * k + Math.sin(D.ph * 2) * .04 * k, 0, s * .07 * k);
        D.head.rotation.set(-.2 * k - Math.sin(D.ph * 2) * .06 * k, 0, -s * .05 * k); D.tail.forEach((sg, i) => { sg.rotation.y = -Math.sin(D.ph + i * .5) * .14 * k + (1 - k) * Math.sin(t * 2 + i) * .08; sg.rotation.x = -.1 * k; });
        D.jaw.rotation.x = mv ? .35 + Math.sin(D.ph * 2) * .1 : .5 + Math.sin(t * 3) * .35; }
      else { // 😬 the BITE: wind up → lunge → SNAP
        const b = D.bite += dt, w = sm(Math.min(1, b / .28)), l = sm(Math.max(0, Math.min(1, (b - .28) / .14)));
        D.body.rotation.set(-.2 * w + .62 * l, 0, 0); D.body.position.y = 2.2 + .15 * w - .35 * l; D.head.rotation.set(-.5 * w + .55 * l, 0, 0); D.jaw.rotation.x = b < .4 ? 1.25 * w : Math.max(0, 1.25 - (b - .4) * 14);
        if (l > 0 && !D.lunge) { D.lunge = D.g.position.clone(); } if (D.lunge) D.g.position.copy(D.lunge).addScaledVector(d.clone().normalize(), 1.3 * l);
        if (b > .46 && !D.snap) { D.snap = true; SFX.chomp(audePan()); SFX.thoom(audePan()); R.shake = Math.max(R.shake, .6); } } }
  } else if (WD.dino) { WD.dino.roared2 = false; }
  if (SH.w === 'S') {
    WD.asts.forEach(a => { a.m.position.addScaledVector(a.v, dt); a.m.rotation.x += a.r.x * dt; a.m.rotation.y += a.r.y * dt; if (Math.abs(a.m.position.x) > 140) a.v.x *= -1; });
    WD.planet.rotation.y += dt * .01;
    const base = V3(C0.x - .4, 1.4, C0.z + .3); A.g.position.set(base.x + Math.sin(t * .7) * .25, base.y + Math.sin(t * 1.1) * .2, base.z); A.g.rotation.z = Math.sin(t * .5) * .25; A.g.rotation.x = Math.sin(t * .4) * .12;
    Mc.g.position.y = 2.4 + Math.sin(t * .9 + 1) * .15; Mc.g.rotation.z = Math.sin(t * .6) * .08;
    P.lsz = -.6; P.rsz = .6; P.lhz = -.25; P.rhz = .25; P.lkx = .4; P.rkx = .3; P.lhx = -.2; P.lsx = Math.sin(t * .9) * .3; P.rsx = Math.cos(t * .8) * .3;
    // floating tools; every few seconds one drifts off forever
    WD.flyT -= dt; if (WD.flyT <= 0) { WD.flyT = rnd(6, 9); const c = WD.tools.filter(x => !x.fly && x.g.visible); if (c.length) { const x = c[(Math.random() * c.length) | 0]; x.fly = V3(rnd(-1, 1), rnd(.2, 1), rnd(-1, .3)).normalize().multiplyScalar(rnd(1.5, 3)); } }
    WD.tools.forEach(x => { if (x.fly) { x.g.position.addScaledVector(x.fly, dt); x.g.rotation.x += dt * 3; if (x.g.position.distanceTo(A.g.position) > 40) x.g.visible = false; return; } x.ph += dt; x.g.position.set(A.g.position.x + x.o.x + Math.sin(x.ph * .7) * .2, A.g.position.y + x.o.y + Math.sin(x.ph) * .15, A.g.position.z + x.o.z); x.g.rotation.set(x.ph * .5, x.ph * .3, x.ph * .4); });
    { const tp = WD.tether.geometry.attributes.position, a = WD.stage.worldToLocal(A.spine.localToWorld(V3(0, .35, -.16))), b = mLocal(-.35, .55, 0);
      for (let i = 0; i < 16; i++) { const u = i / 15, sg = Math.sin(u * PI); tp.setXYZ(i, lerp(a.x, b.x, u), lerp(a.y, b.y, u) - sg * .35 + Math.sin(t * 1.3 + u * 5) * .06 * sg, lerp(a.z, b.z, u)); } tp.needsUpdate = true; WD.tether.visible = true; }
    const W = WD.wrench;
    WD.wGlow.visible = SH.act === 'drop' || SH.act === 'grab'; if (WD.wGlow.visible) { WD.wGlow.position.copy(W.position); WD.wGlow.material.opacity = .55 + Math.sin(t * 8) * .35; }
    if (SH.act === 'float') { holdAt(W, A.RA.hand, V3(0, -.1, .05)); P.rsx = -.8; P.rex = -.8; }
    if (SH.act === 'drop') { if (!WD.wrenchV) WD.wrenchV = V3(.25, .05, .12); P.rsx = -.8; P.rex = -.6; P.brow = .6; }
    if (WD.wrenchV) { W.position.addScaledVector(WD.wrenchV, dt); W.rotation.x += dt * .8; W.rotation.z += dt * .5; }
    if (SH.act === 'grab') { const tw = W.position, d = V3(tw.x - A.g.position.x, 0, tw.z - A.g.position.z); face(Math.atan2(d.x, d.z), 10); const ph = st * 9, s = Math.sin(ph);
      P.rsx = -1.6 - Math.max(0, s) * .4; P.rsz = .3 + Math.max(0, s) * .5; P.rex = -.2; P.lsx = -1.3 - Math.max(0, -s) * .4; P.lsz = -.3; P.lex = -.3; P.sx = .3; P.brow = 1; P.mouth = .7;
      if (Math.floor(ph / PI) !== SH.gp) { SH.gp = Math.floor(ph / PI); WD.wrenchV.multiplyScalar(1.06).add(d.normalize().multiplyScalar(.04)); SFX.whiff(audePan()); } }
    if (SH.act === 'sigh') { const e = Math.min(1, st / .6); P.sx = .3 * e; P.nx = .5 * e; P.lsz = -.15; P.rsz = .15; P.lsx = .2; P.rsx = .2; A.helmet.material.opacity = .22 + Math.sin(Math.min(PI, st * 2)) * .5; A.helmet.material.color.setHex(0xffffff); }
    else { A.helmet.material.opacity += (.22 - A.helmet.material.opacity) * dt * 3; A.helmet.material.color.setHex(0xd8f0ff); }
    if (SH.act === 'spaceWork') { face(mYaw, 3); P.rsx = -1.3 + Math.sin(t * 6) * .3; P.rex = -.5; P.lsx = -1.1; P.lex = -.6; P.nx = .2; A.g.rotation.z = Math.sin(t * .5) * .25 + .5; }
    if (SH.act === 'press') { face(mYaw, 6); const e = Math.min(1, st / .5); P.rsx = -1.6 * e; P.rex = -.2; P.lsx = -.4; P.ny = st > .9 ? .5 : 0; P.brow = st > .9 ? 1 : 0; P.mouth = st > .9 ? .8 : 0; }
  }
  // wave back if you click him (fun extra)
  if (SH.wave > 0) { SH.wave -= dt; P.lsx = -2.9; P.lsz = -.6 + Math.sin(t * 14) * .35; P.lex = -.4; }
  // screws + panel physics (volcano)
  Mc.screws.forEach(s => { if (!s.userData.v) return; s.userData.t += dt; s.position.addScaledVector(s.userData.v, dt); s.userData.v.y -= 6 * dt; s.rotation.x += dt * 12; if (s.userData.t > 1.2) { s.visible = false; s.userData.v = null; } });
  if (Mc.panel.userData.fall !== undefined) { const p = Mc.panel; p.userData.fall += dt; p.position.y = Math.max(-.1, .5 - p.userData.fall * p.userData.fall * 4); p.position.z = .32 + p.userData.fall * .3; p.rotation.x = Math.min(PI / 2, p.userData.fall * 4); if (p.userData.fall > 1.5) { p.visible = false; delete p.userData.fall; } }
  A.g.rotation.y = A.yaw; aPose(A, P, k);
  // speech bubble follows his head
  if (WD.bub && WD.bub.classList.contains('on')) { const v = A.head.localToWorld(V3(0, .45, 0)).project(WD.cam); WD.bub.style.transform = `translate(${(v.x + 1) / 2 * R.W}px,${(1 - v.y) / 2 * R.H}px) translate(-50%,-100%)`; }
}

/* ---------------- 7½ · title → start screen handoff ----------------
   The world is built + its shaders compiled while PRESS ANY KEY waits (no hitch on the key press).
   Then over 1.1 s: the title glides + shrinks into the logo's spot while its dark sky dissolves into the 3D valley,
   the DOM logo takes over, buttons slide in one by one, the ticker rises, music fades in, the camera swoops down. */
function prebuild() {
  if (WD.r || !R.root) return;
  try { worldInit(); WD.r.compile(WD.sc, WD.cam); WD.r.render(WD.sc, WD.cam); goWorld('V'); } catch (e) { console.warn('remake 3D', e); }
}
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
function titleBg(g, W, H, a) {
  g.clearRect(0, 0, W, H); if (a <= 0) return; g.globalAlpha = a;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#02030c'); bg.addColorStop(.6, '#07081e'); bg.addColorStop(1, '#14061a'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (const s of TI.bg) { g.globalAlpha = a * (.4 + Math.sin(R.t * 2 + s.tw) * .3); g.fillStyle = '#cfe8ff'; g.fillRect(s.x, s.y, s.r, s.r); }
  g.globalAlpha = a; g.strokeStyle = 'rgba(55,230,255,.10)'; g.lineWidth = 1; const hz = H * .78;
  for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(W / 2 + i * 40, hz); g.lineTo(W / 2 + i * 260, H); g.stroke(); }
  for (let j = 0; j < 8; j++) { const y = hz + Math.pow(j / 8, 1.8) * (H - hz) + ((R.t * 30) % 20) * (j / 8); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.globalAlpha = 1;
}
function outDraw(g, dt, W, H) {
  R.outT += dt; const D = 1.1, k = clamp(R.outT / D, 0, 1), e = ease(k);
  titleBg(g, W, H, 1 - ease(clamp(k * 1.25, 0, 1)));
  const fs = TI.fs, wordA = k < .82 ? 1 : 1 - (k - .82) / .18;
  TI.words.forEach((w, i) => {
    const to = R.outTo && R.outTo[i]; if (!to) return; const x = w.px, y = w.py;
    const c0x = x + w.w / 2 + (-fs * .35) * SKEW, c0y = y - fs * .36, sc = lerp(1, to.h / (fs * .9), e);
    const cx = lerp(c0x, to.cx, e), cy = lerp(c0y, to.cy, e);
    g.save(); g.globalAlpha = wordA; g.translate(cx, cy); g.scale(sc, sc); w.heat = 0; drawWord(g, w, -w.w / 2 - (-fs * .35) * SKEW, fs * .36, 1); g.restore();
  });
  if (k > .75 && !R.menu.classList.contains('show')) { R.menu.classList.add('show'); SFX.zap(.03, 0); (R.outTo || []).forEach(t => { sparks(t.cx + t.h * 1.4, t.cy, 12, 0, .8, 380, false); sparks(t.cx - t.h * 1.4, t.cy, 12, PI, .8, 380, false); }); } // ⚡ it clicks into place
  if (k >= 1) { R.phase = 'menu'; R.bg.style.display = 'none'; }
}

/* ---------------- 8 · start screen UI ---------------- */
const NEWS = ['BREAKING: chicken spotted near active volcano 🐔🌋', 'Scientists confirm the teleporter is "mostly fine"', 'Local volcano bounces for the 400th time today, experts baffled',
  'Lowkey denies everything (suspicious)', 'Gary refuses all interviews 🐔', 'Weather: 100% chance of lava rocks · bring an umbrella (it will not help)',
  'Pip\'s two-step plan voted "very proud of it" for 3rd year running', 'Bay 8 lake still frozen, still haunted', 'Hint: the logo does not like being hit. Hit it anyway 🔨'];
function menuInit() {
  R.phase = 'menu'; R.t = 0; R.press.classList.remove('on'); R.root.classList.add('inMenu');
  prebuild(); if (WD.r) WD.introT = 0;
  const m = R.menu = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<div class="logo" title="🔨"><span class="w">BOOM</span><span class="w w2">RANGE</span><span class="tag">REIMAGINED</span></div>
  <div class="btns">
    <button type="button" class="btn start" data-a="start"><i>▶</i><span>START</span><small>new story</small></button>
    <button type="button" class="btn" data-a="set"><i>⚙</i><span>SETTINGS</span></button>
    <button type="button" class="btn" data-a="back"><i>⏪</i><span>BACK TO BOOM</span><small>classic</small></button>
  </div>
  <div class="ver">BOOM RANGE: REIMAGINED · build 0.1</div>
  <div class="ticker"><b>NEWS</b><div class="tr">${NEWS.map(n => '<span>⚡ ' + n + '</span>').join('')}</div></div>`;
  R.root.insertBefore(m, R.fx);
  m.classList.add('on'); R.phase = 'out'; R.outT = 0; R.press.classList.remove('on');
  const ws = [...m.querySelectorAll('.logo .w')].map(e => e.getBoundingClientRect()); R.outTo = ws.map(r => ({ cx: r.left + r.width / 2, cy: r.top + r.height / 2, h: r.height }));
  const logo = m.querySelector('.logo');
  logo.addEventListener('click', () => { // 🔨 fun extra: hammer the logo
    logo.classList.remove('hit'); void logo.offsetWidth; logo.classList.add('hit'); SFX.clang(0); SFX.sizzle(0); R.shake = .25;
    const b = logo.getBoundingClientRect(); sparks(b.left + b.width * rnd(.3, .8), b.top + b.height * rnd(.3, .7), 50, -PI / 2, PI, 800);
    R.hits = (R.hits || 0) + 1; if (R.hits % 10 === 0) toast('🔨 ×' + R.hits + ' · the logo felt that');
  });
  const btns = [...m.querySelectorAll('.btn')]; R.sel = 0;
  btns.forEach((b, i) => {
    b.addEventListener('mouseenter', () => { selBtn(i, true); });
    b.addEventListener('click', () => act(b.dataset.a));
  });
  selBtn(0, false);
  muStart();
}
function selBtn(i, fx) {
  const btns = [...R.menu.querySelectorAll('.btn')]; R.sel = (i + btns.length) % btns.length;
  btns.forEach((b, j) => b.classList.toggle('sel', j === R.sel));
  if (fx) { SFX.hover(); const r = btns[R.sel].getBoundingClientRect(); sparks(r.right - 6, r.top + r.height / 2, 14, 0, .9, 380, false); garyReact(true); } // Gary looks over, silently
}
function act(a) {
  SFX.click();
  if (a === 'start') startGame();
  if (a === 'set') settings();
  if (a === 'back') close();
}
/* ---- v1 gameplay: THE PROVING GROUND (remake/game1.js, loaded on START) ---- */
function startGame() {
  if (R.phase !== 'menu' || R.loadingGame) return;
  const go = () => { R.loadingGame = false; if (!R.root || !RMK.game) return; muStop(); R.phase = 'game'; R.root.classList.add('inGame'); RMK.game.start({ root: R.root, exit: endGame }); };
  if (RMK.game) return go();
  R.loadingGame = true; toast('🔫 loading the proving ground…');
  const s = document.createElement('script'); s.src = 'remake/game1.js'; s.onload = go; s.onerror = () => { R.loadingGame = false; toast('⚠️ could not load the game'); }; document.head.appendChild(s);
}
function endGame() { if (!R.root) return; R.phase = 'menu'; R.root.classList.remove('inGame'); R.last = 0; muStart(); R.root.focus(); }
function card(html, after) {
  let c = R.root.querySelector('.card'); if (!c) { c = document.createElement('div'); c.className = 'card'; R.root.appendChild(c); }
  c.innerHTML = html; c.classList.add('on'); R.cardOn = true;
  c.querySelectorAll('.ok').forEach(b => b.addEventListener('click', () => { if (!b.dataset.keep) closeCard(); SFX.click(); }));
  after && after(c);
}
function closeCard() { const c = R.root.querySelector('.card'); if (c) c.classList.remove('on'); R.cardOn = false; }
function settings() {
  card(`<h2>⚙ SETTINGS</h2>
  <div class="row"><span>🎵 Music</span><input type="range" min="0" max="1" step=".05" value="${S.music}" data-k="music"></div>
  <div class="row"><span>🔊 Sound effects</span><input type="range" min="0" max="1" step=".05" value="${S.sfx}" data-k="sfx"></div>
  <div class="row"><span>✨ Graphics</span><button type="button" class="tg ${S.hi ? 'on' : ''}" data-t="hi">${S.hi ? 'HIGH' : 'LOW'}</button></div>
  <div class="row"><span>⏩ Skip the intro next time</span><button type="button" class="tg ${S.skip ? 'on' : ''}" data-t="skip">${S.skip ? 'ON' : 'OFF'}</button></div>
  <button type="button" class="ok">DONE</button><button type="button" class="ok alt" data-replay="1">🌌 REPLAY INTRO</button>`, c => {
    c.querySelectorAll('input[type=range]').forEach(r => r.addEventListener('input', () => { S[r.dataset.k] = +r.value; if (A.ac) { A.mus.gain.value = S.music * .55; A.sfx.gain.value = S.sfx; A.sfxVerb.gain.value = S.sfx; } saveS(); }));
    c.querySelectorAll('.tg').forEach(b => b.addEventListener('click', () => { const k = b.dataset.t; S[k] = !S[k]; b.classList.toggle('on', S[k]); b.textContent = k === 'hi' ? (S[k] ? 'HIGH' : 'LOW') : (S[k] ? 'ON' : 'OFF'); saveS(); SFX.click();
      if (k === 'hi' && WD.r) { WD.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, S.hi ? 2 : 1)); WD.r.setSize(R.W, R.H); } }));
    const rp = c.querySelector('[data-replay]'); rp.addEventListener('click', () => { closeCard(); replayIntro(); });
  });
}
function toast(s) { let t = R.root.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; R.root.appendChild(t); } t.textContent = s; t.classList.add('on'); clearTimeout(R.toastT); R.toastT = setTimeout(() => t.classList.remove('on'), 2200); }
function goldenEgg() { // 🤫
  const G = WD.gary; if (!G || G.egg) return; const e = new T.Mesh(new T.SphereGeometry(.16, 16, 12), new T.MeshStandardMaterial({ color: 0xffd02b, metalness: .9, roughness: .2, emissive: 0x6a4a00 }));
  e.scale.set(1, 1.3, 1); e.position.set(G.x - Math.sin(G.yaw) * .9, 1.2, G.z - Math.cos(G.yaw) * .9); WD.sc.add(e); G.egg = e; G.mode = 'egg'; G.mt = 3; SFX.cluck(); SFX.chime(); toast('🥚 GOLDEN EGG!');
}
function replayIntro() { menuTeardown(); R.root.classList.remove('inMenu'); R.bg.style.display = ''; R.phase = 'hyper'; R.t = 0; hyperInit(); }
function menuTeardown() {
  muStop();
  if (R.menu) { R.menu.remove(); R.menu = null; } closeCard();
  if (WD.bub) WD.bub.remove(); if (WD.wflash) WD.wflash.remove();
  if (WD.gary) { WD.gary.g.traverse(m => { if (m.isMesh && m.userData.own) m.material.dispose(); }); if (WD.gary.helmet) WD.gary.helmet.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
  if (WD.gary) WD.sc.remove(WD.gary.g); // Gary's parts are shared with the classic game: never dispose them
  if (WD.r) { WD.sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); }); } }); WD.r.dispose(); WD.r.domElement.remove(); }
  for (const k in WD) delete WD[k];
}

/* ---------------- 9 · lifecycle ---------------- */
function resize() {
  const W = window.innerWidth, H = window.innerHeight, d = Math.min(window.devicePixelRatio || 1, 2); R.W = W; R.H = H; R.dpr = d;
  [R.bg, R.fx].forEach(c => { c.width = W * d; c.height = H * d; }); R.bgG.setTransform(d, 0, 0, d, 0, 0); R.fxG.setTransform(d, 0, 0, d, 0, 0);
  if (WD.r) { WD.r.setSize(W, H); WD.cam.aspect = W / H; WD.cam.updateProjectionMatrix(); }
  if (R.phase === 'title') { const ws = TI.words.map(w => ({ l: w.landed, h: w.heat, tl: w.tLand })); const t = R.t; titleInit(); R.t = t; TI.words.forEach((w, i) => { if (ws[i].l) { w.landed = true; w.heat = ws[i].h; w.tLand = ws[i].tl; } }); }
}
function loop(ts) {
  if (!R.root) return; R.raf = requestAnimationFrame(loop);
  const dt = Math.min(.05, (ts - (R.last || ts)) / 1000); R.last = ts; R.t += dt; R.shake = Math.max(0, R.shake - dt);
  const W = R.W, H = R.H, g = R.bgG;
  const sx = R.shake > 0 ? rnd(-1, 1) * R.shake * 40 : 0, sy = R.shake > 0 ? rnd(-1, 1) * R.shake * 40 : 0;
  if (R.phase === 'hyper') hyperDraw(g, dt, W, H);
  else if (R.phase === 'title') { g.save(); g.translate(sx, sy); titleDraw(g, dt, W, H); g.restore(); }
  else if (R.phase === 'out') { if (WD.r) worldTick(dt, R.t); outDraw(g, dt, W, H); }
  else if (R.phase === 'menu' && WD.r) worldTick(dt, R.t);
  R.root.style.transform = R.phase === 'menu' && R.shake > 0 ? `translate(${sx * .3}px,${sy * .3}px)` : '';
  fxDraw(R.fxG, dt, W, H);
}
function onKey(e) {
  if (R.phase === 'game') { if (RMK.game) RMK.game.key(e); return; }
  if (e.type !== 'keydown') return;
  if (R.phase === 'hyper' && (e.key === 'Escape' || e.key === ' ')) { R.t = HY.dur + .01; return; }
  if (R.phase === 'out') return;
  if (R.phase === 'title') { if (TI.ready) toMenu(); else if (R.t > .2) skipSlam(); return; }
  if (R.phase === 'menu') {
    if (R.cardOn) { if (e.key === 'Escape' || e.key === 'Enter') closeCard(); return; }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') selBtn(R.sel + 1, true);
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') selBtn(R.sel - 1, true);
    else if (e.key === 'Enter' || e.key === ' ') act(['start', 'set', 'back'][R.sel]);
    else if (e.key === 'Escape') close();
    if (e.key.length === 1) { R.typed = (R.typed + e.key.toLowerCase()).slice(-6); if (R.typed.endsWith('bawk')) goldenEgg(); if (R.typed === 'claude' && WD.aude) { SH.wave = 2.5; bub('hey… that\'s my cousin 👀', 2.6); } }
  }
}
function skipSlam() { TI.words.forEach(w => { if (R.t < w.t0 + w.dur) w.t0 = R.t - w.dur - .001; }); }
function toMenu() { if (R.phase === 'out' || R.phase === 'menu') return; TI.words.forEach(w => { const [x, y] = wordPos(w); w.px = x; w.py = y; }); SFX.whoosh(-.3, .3); tone('sine', 330, 660, .6, .03, { a: .2, wet: .7 }); menuInit(); }
function onPointer(e) {
  if (R.phase === 'game') { if (RMK.game) RMK.game.ptr(e); return; }
  if (e.type !== 'pointerdown') return;
  if (R.phase === 'menu' && WD.gary && !R.cardOn && !e.target.closest('.btn,.logo,.card')) { // 🪶 fun extra: click Gary
    const rc = new T.Raycaster(), b = R.root.getBoundingClientRect(); rc.setFromCamera({ x: (e.clientX - b.left) / R.W * 2 - 1, y: -(e.clientY - b.top) / R.H * 2 + 1 }, WD.cam);
    if (rc.intersectObject(WD.gary.g, true).length) { const G = WD.gary; garyReact(); G.spin = 1; sparks(e.clientX, e.clientY, 26, -PI / 2, PI, 420, false); R.pets = (R.pets || 0) + 1; if (R.pets === 5) toast('🐔 Gary appreciates you'); }
  }
  if (R.phase === 'menu' && WD.aude && !R.cardOn && !e.target.closest('.btn,.logo,.card')) { // 👋 fun extra: click Aude
    const rc = new T.Raycaster(), b = R.root.getBoundingClientRect(); rc.setFromCamera({ x: (e.clientX - b.left) / R.W * 2 - 1, y: -(e.clientY - b.top) / R.H * 2 + 1 }, WD.cam);
    if (rc.intersectObject(WD.aude.g, true).length) { SH.wave = 1.8; if (WD.gary) garyReact(true); bub(SH.w === 'S' ? ['houston, we have a chicken 🐔', 'don\'t let go of me 🧑‍🚀', 'is that my wrench??'][(Math.random() * 3) | 0] : ['👋 hi!', 'hey little buddy 🐔', 'I\'m 6 ft of pure science 📏', 'just calibrating!', 'please don\'t touch the machine', 'everything is fine 🙂'][(Math.random() * 4) | 0], 2); }
  }
  if (R.phase === 'title' && !e.target.closest('.skip')) { if (TI.ready) toMenu(); else if (R.t > .2) skipSlam(); }
}
function open() {
  if (R.root) return; try { document.fonts.load(TFONT(80)); } catch (_) {} RMK.on = true; audio();
  const root = R.root = document.createElement('div'); root.id = 'rmkRoot'; root.tabIndex = -1;
  root.innerHTML = '<canvas class="bg"></canvas><canvas class="fx"></canvas><div class="press">PRESS ANY KEY</div><div class="flash"></div><button type="button" class="skip">SKIP ⏩</button>';
  document.body.appendChild(root);
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches) root.querySelector('.press').textContent = 'TAP TO START';
  R.bg = root.querySelector('.bg'); R.fx = root.querySelector('.fx'); R.bgG = R.bg.getContext('2d'); R.fxG = R.fx.getContext('2d'); R.press = root.querySelector('.press'); R.flash = root.querySelector('.flash');
  // the classic game never sees remake input: stop everything at the root
  ['keydown', 'keyup', 'keypress', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'dblclick', 'wheel', 'contextmenu', 'touchstart', 'touchend', 'touchmove', 'mousemove', 'pointermove'].forEach(tp => root.addEventListener(tp, e => {
    if (tp.startsWith('key')) onKey(e); else onPointer(e);
    e.stopPropagation(); if (tp === 'contextmenu') e.preventDefault();
  }));
  R.onKeyDoc = e => { if (R.root && !R.root.contains(e.target)) { e.stopPropagation(); onKey(e); } };
  window.addEventListener('keydown', R.onKeyDoc, true); window.addEventListener('keyup', R.onKeyDoc, true);
  root.querySelector('.skip').addEventListener('click', () => { if (R.phase === 'hyper' || R.phase === 'title') { if (R.phase === 'hyper') titleInit(); TI.words.forEach(w => { w.t0 = -1; }); R.t = 2; toMenu(); } });
  R.onResize = () => resize(); window.addEventListener('resize', R.onResize);
  resize(); root.focus();
  if (S.skip) { titleInit(); TI.words.forEach(w => { w.t0 = -1; }); R.t = 2; toMenu(); } else { R.phase = 'hyper'; R.t = 0; hyperInit(); }
  R.last = 0; R.raf = requestAnimationFrame(loop);
}
function close() {
  if (!R.root) return; if (RMK.game && RMK.game.on) RMK.game.stop(); menuTeardown(); cancelAnimationFrame(R.raf);
  window.removeEventListener('resize', R.onResize); window.removeEventListener('keydown', R.onKeyDoc, true); window.removeEventListener('keyup', R.onKeyDoc, true);
  R.root.remove(); R.root = null; R.phase = 'off'; FX.parts.length = 0; FX.bolts.length = 0;
  if (A.ac) A.ac.suspend().catch(() => {});
  RMK.on = false;
}
RMK._lib = { A, audio, tone, nz, modal, vout, SFX, S, now };
RMK.start = open; RMK.close = close; RMK._ = { R, WD, TI, S, A, SFX, SH }; // _ = for tests
})();
