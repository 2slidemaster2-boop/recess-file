/* 🧑‍🚀 index.games accounts: username + password (Firebase Login), cloud save of everything, epic sign-in + 3D launch.
   Loaded on every page. The sign-in screen itself only appears on the hub. */
(function(){
'use strict';
if(window.claude&&claude.use)return;
const KEY='AIzaSyB1_akTmDfQE5pxazuamTBdXQvuNdvJvbE',AUTH='https://identitytoolkit.googleapis.com/v1/accounts:',TOK='https://securetoken.googleapis.com/v1/token?key='+KEY,
 FS='https://firestore.googleapis.com/v1/projects/index-game-50d9c/databases/(default)/documents',DOCP='projects/index-game-50d9c/databases/(default)/documents/',DOMAIN='@users.index.games';
const L={g(k){try{return localStorage.getItem(k)}catch(e){return null}},s(k,v){try{localStorage.setItem(k,v)}catch(e){}},d(k){try{localStorage.removeItem(k)}catch(e){}}};
const BAD=/(fuck|shit|bitch|asshole|dick|cunt|nigg|fag|retard|porn|sex|kys)/i;
// everything that is "you" (names, index-point id, Gary id, 3D Land id & ban, high scores, settings) — never the admin login
const SYNC=k=>/^(ra_|bel_|w_voter|ev10k_)/.test(k)&&!/^ra_(adm|acc|accsync|guest)$/.test(k);
function snap(){const o={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(SYNC(k))o[k]=localStorage.getItem(k)}}catch(e){}return o}
function wipe(){try{const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(SYNC(k))ks.push(k)}ks.forEach(k=>localStorage.removeItem(k))}catch(e){}}
function applySnap(o){wipe();for(const k in o||{})if(SYNC(k))L.s(k,String(o[k]))}
let A=null;try{A=JSON.parse(L.g('ra_acc')||'null')}catch(e){}
const saveA=()=>A?L.s('ra_acc',JSON.stringify(A)):L.d('ra_acc');
async function post(u,b,form){const r=await fetch(u,{method:'POST',headers:{'Content-Type':form?'application/x-www-form-urlencoded':'application/json'},body:form?b:JSON.stringify(b)});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));return j}
async function tok(){if(!A)return null;if(A.id&&A.exp>Date.now()+60000)return A.id;const j=await post(TOK,'grant_type=refresh_token&refresh_token='+encodeURIComponent(A.rf),true);A.id=j.id_token;A.rf=j.refresh_token;A.exp=Date.now()+j.expires_in*1000;saveA();return A.id}
const S=v=>({stringValue:String(v)}),I=v=>({integerValue:String(Math.round(v))});
async function fsGet(path,t){const r=await fetch(FS+'/'+path+(t?'':'?key='+KEY),{headers:t?{Authorization:'Bearer '+t}:{}});if(r.status==404)return null;if(!r.ok)throw new Error('HTTP '+r.status);return dec((await r.json()).fields)}
const dec=f=>{const o={};for(const k in f||{}){const v=f[k];o[k]=v.mapValue?dec(v.mapValue.fields):v.stringValue??(v.integerValue!=null?+v.integerValue:v.booleanValue)}return o};
const MAP=o=>({mapValue:{fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v=='boolean'?{booleanValue:v}:{stringValue:String(v)}]))}});
async function commit(writes,t){const r=await fetch(FS+':commit',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify({writes})});if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error((j.error&&j.error.message)||('HTTP '+r.status))}}
const nameOk=n=>/^[a-z0-9_]{3,16}$/.test(n)&&!BAD.test(n);
async function nameFree(n){return!(await fsGet('names/'+n))}
async function signUp(n,pw,e,c){
 const j=await post(AUTH+'signUp?key='+KEY,{email:n+DOMAIN,password:pw,returnSecureToken:true});
 A={uid:j.localId,id:j.idToken,rf:j.refreshToken,exp:Date.now()+j.expiresIn*1000,n,e,c};
 const ls=JSON.stringify(snap()),now=Date.now();
 try{await commit([{update:{name:DOCP+'accounts/'+A.uid,fields:{n:S(n),e:S(e),c:S(c),pid:S(L.g('ra_pid')||''),ls:S(ls),t:I(now)}},currentDocument:{exists:false}},
  {update:{name:DOCP+'names/'+n,fields:{u:S(A.uid)}},currentDocument:{exists:false}}],A.id)}
 catch(er){try{await post(AUTH+'delete?key='+KEY,{idToken:A.id})}catch(x){}A=null;throw er}
 L.s('ra_accsync',String(now));saveA();L.d('ra_guest');return{fresh:true}}
async function signIn(n,pw){
 const j=await post(AUTH+'signInWithPassword?key='+KEY,{email:n+DOMAIN,password:pw,returnSecureToken:true});
 A={uid:j.localId,id:j.idToken,rf:j.refreshToken,exp:Date.now()+j.expiresIn*1000,n};
 const d=await fsGet('accounts/'+A.uid,A.id);if(!d){A=null;throw new Error('ACCOUNT_MISSING')}
 A.e=d.e;A.c=d.c;let o={};try{o=JSON.parse(d.ls||'{}')}catch(e){}applySnap(o);if(d.pid)L.s('ra_pid',d.pid);
 L.s('ra_accsync',String(d.t||Date.now()));saveA();L.d('ra_guest');return d}
let lastPushed='';
async function push(force){if(!A)return;const ls=JSON.stringify(snap());if(!force&&ls===lastPushed)return;try{const t=await tok(),now=Date.now();
 const r=await fetch(FS+'/accounts/'+A.uid+'?updateMask.fieldPaths=ls&updateMask.fieldPaths=t&updateMask.fieldPaths=pid',{method:'PATCH',keepalive:ls.length<60000,headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify({fields:{ls:S(ls),t:I(now),pid:S(L.g('ra_pid')||'')}})});
 if(r.ok){lastPushed=ls;L.s('ra_accsync',String(now))}}catch(e){}}
// on the hub: if another device saved something newer, pull it first
async function pullIfNewer(){if(!A)return false;try{const t=await tok(),d=await fsGet('accounts/'+A.uid,t);if(!d)return false;if((d.t||0)>+(L.g('ra_accsync')||0)+1000){let o={};try{o=JSON.parse(d.ls||'{}')}catch(e){}applySnap(o);if(d.pid)L.s('ra_pid',d.pid);L.s('ra_accsync',String(d.t));return true}}catch(e){if(/TOKEN_EXPIRED|INVALID_REFRESH|USER_NOT_FOUND|USER_DISABLED/.test(e.message)){A=null;saveA()}}return false}
function logout(){push(true).finally(()=>{wipe();A=null;saveA();L.d('ra_accsync');try{sessionStorage.removeItem('ra_intro')}catch(e){}location.reload()})}
if(A){setInterval(()=>push(),45000);addEventListener('visibilitychange',()=>{if(document.hidden)push()});addEventListener('pagehide',()=>push())}

/* ---------- 🔊 sound effects (WebAudio, no files) ---------- */
let AC=null;const ac=()=>{try{AC=AC||new AudioContext();if(AC.state=='suspended')AC.resume()}catch(e){}return AC};
function tone(f,d,type,v,slide,at){const a=ac();if(!a)return;const t=a.currentTime+(at||0),o=a.createOscillator(),g=a.createGain();o.type=type||'square';o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+d);g.gain.setValueAtTime(v||.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(a.destination);o.start(t);o.stop(t+d+.02)}
function noise(d,f0,f1,v){const a=ac();if(!a)return null;const b=a.createBuffer(1,a.sampleRate*d,a.sampleRate),c=b.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=Math.random()*2-1;const s=a.createBufferSource();s.buffer=b;const fl=a.createBiquadFilter();fl.type='lowpass';fl.frequency.setValueAtTime(f0,a.currentTime);fl.frequency.exponentialRampToValueAtTime(f1,a.currentTime+d);const g=a.createGain();g.gain.setValueAtTime(v,a.currentTime);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+d);s.connect(fl).connect(g).connect(a.destination);s.start();return s}
const SFX={key:()=>tone(1200+Math.random()*300,.03,'square',.015),coin:()=>{tone(988,.08,'square',.05);tone(1319,.35,'square',.05,0,.08)},err:()=>tone(140,.25,'sawtooth',.05,90),
 ok:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.16,'square',.04,0,i*.09)),beep:h=>tone(h?1320:660,.18,'square',.06),rumble:d=>noise(d,180,900,.25),whoosh:()=>noise(1.6,4000,200,.35)};

/* ---------- 🕹️ hub UI ---------- */
const EMO=['🧑‍🚀','😎','🐱','🦊','🐸','🐼','🤖','👾','🦄','🐉','🍕','⚡'],COL=['#ff3d9a','#22e4ff','#ffe14d','#7dff6a','#c77dff','#ff8a3d','#ffffff','#ff4d4d'];
const CSS=`#acc{position:fixed;inset:0;z-index:9500;display:flex;flex-direction:column;align-items:center;justify-content:safe center;overflow-y:auto;padding:96px 0 24px;box-sizing:border-box;font-family:Rubik,system-ui,sans-serif;color:#fff;overflow:hidden;background:#03010a}
#acc>canvas{position:fixed;inset:0;width:100%;height:100%}
#acc .cab{position:relative;width:min(440px,92vw);background:linear-gradient(180deg,#2a0f55,#14062b);border-radius:26px 26px 14px 14px;padding:14px 16px 18px;box-shadow:0 0 0 4px #ff3d9a,0 0 50px #ff3d9a88,0 0 120px #22e4ff44,inset 0 0 30px #0008;animation:cabin .9s cubic-bezier(.2,1.4,.4,1) both}
@keyframes cabin{from{transform:translateY(60vh) scale(.6) rotate(-6deg);opacity:0}}
#acc .mq{text-align:center;font:900 22px Orbitron,system-ui;letter-spacing:.12em;padding:8px;border-radius:12px;background:linear-gradient(90deg,#ff3d9a,#ffe14d,#22e4ff);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 0 0 #0000;filter:drop-shadow(0 0 8px #ff3d9a)}
#acc .scr{position:relative;margin-top:8px;background:radial-gradient(#0c1a3a,#020611);border-radius:16px;padding:12px 14px 12px;border:3px solid #000;box-shadow:inset 0 0 40px #22e4ff33;overflow:hidden}
#acc .scr:after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,#0000 0 2px,#0004 2px 4px);animation:scan 6s linear infinite}@keyframes scan{to{background-position:0 40px}}
#acc h2{margin:0 0 8px;font:900 15px 'Press Start 2P',Orbitron,monospace;color:#7dff6a;text-shadow:0 0 10px #7dff6a;min-height:24px;text-align:center;letter-spacing:.04em}
#acc h2 i{display:inline-block;width:.6em;height:1em;background:#7dff6a;vertical-align:-2px;margin-left:3px;animation:bl 1s steps(1) infinite}@keyframes bl{50%{opacity:0}}
#acc .tabs{display:flex;gap:8px;margin-bottom:10px}#acc .tabs button{flex:1;padding:9px 6px;border-radius:10px;border:2px solid #22e4ff55;background:#0006;color:#bff4ff;font:800 14px Rubik,system-ui;cursor:pointer}#acc .tabs button.on{background:#22e4ff;color:#03010a;border-color:#22e4ff;box-shadow:0 0 16px #22e4ff}
#acc label{display:block;font:800 11px Rubik,system-ui;letter-spacing:.12em;color:#9fb3ff;margin:6px 0 3px}
#acc input{width:100%;box-sizing:border-box;padding:9px 12px;border-radius:10px;border:2px solid #ffffff2a;background:#000a;color:#fff;font:700 16px Rubik,system-ui;outline:none}#acc input:focus{border-color:#ffe14d;box-shadow:0 0 12px #ffe14d66}
#acc .st{min-height:17px;font:700 12px Rubik,system-ui;margin-top:4px}
#acc .pw{height:10px;border-radius:9px;background:#ffffff14;overflow:hidden;margin-top:6px}#acc .pw u{display:block;height:100%;width:0;transition:width .25s,background .25s;text-decoration:none}
#acc .av{display:flex;flex-wrap:wrap;gap:6px}#acc .av button{width:32px;height:32px;border-radius:10px;border:2px solid #ffffff22;background:#0006;font-size:19px;cursor:pointer;padding:0}#acc .av button.on{border-color:#ffe14d;box-shadow:0 0 10px #ffe14d;transform:scale(1.1)}
#acc .av .c{width:26px;height:26px;border-radius:50%}
#acc .go{margin-top:10px;width:100%;padding:13px;border:0;border-radius:12px;font:900 17px Orbitron,system-ui;letter-spacing:.06em;color:#03010a;background:linear-gradient(90deg,#ffe14d,#ff9f1a);box-shadow:0 5px 0 #a0520a,0 0 24px #ff9f1a88;cursor:pointer}#acc .go:active{transform:translateY(3px);box-shadow:0 2px 0 #a0520a}#acc .go:disabled{filter:grayscale(.7);opacity:.7}
#acc .er{min-height:18px;margin-top:8px;font:800 13px Rubik,system-ui;color:#ff6b8a;text-align:center}
#acc .pan{display:flex;justify-content:center;gap:16px;margin-top:12px}#acc .pan b{width:22px;height:22px;border-radius:50%;box-shadow:inset 0 -4px 0 #0005,0 0 10px currentColor}#acc .pan .stick{width:14px;height:30px;border-radius:8px 8px 4px 4px;background:#222;position:relative;top:-8px;box-shadow:0 -8px 0 4px #ff3d5a inset}
#acc .slot{margin:10px auto 0;width:44px;height:8px;border-radius:4px;background:#000;box-shadow:0 0 0 3px #555,0 0 12px #ffe14d}
#acc .gst{position:relative;margin-top:14px;background:none;border:0;color:#bbb;font:700 14px Rubik,system-ui;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
#acc .hint{font:600 11px Rubik,system-ui;color:#8a8aa8;margin-top:6px;text-align:center}
#acc .gary{position:absolute;right:-26px;top:-86px;width:110px;height:110px;cursor:pointer;filter:drop-shadow(0 6px 8px #0008)}
#acc .gary .wl,#acc .gary .wr{transition:transform .35s cubic-bezier(.3,1.5,.5,1);transform-box:fill-box}
#acc .gary .wl{transform-origin:100% 20%}#acc .gary .wr{transform-origin:0% 20%}
#acc .gary.wave .wr{animation:wv .5s ease-in-out 4}@keyframes wv{50%{transform:rotate(-70deg)}}
#acc .gary.cover .wl{transform:translate(14px,-30px) rotate(70deg)}#acc .gary.cover .wr{transform:translate(-14px,-30px) rotate(-70deg)}
#acc .gary.peek .wr{transform:translate(-14px,-22px) rotate(-40deg)}
#acc .gary.no{animation:no .5s}@keyframes no{25%{transform:rotate(-12deg)}75%{transform:rotate(12deg)}}
#acc .gary.spin{animation:gspin .8s cubic-bezier(.3,1.4,.5,1)}@keyframes gspin{to{transform:rotate(720deg) scale(1.3)}}#acc.gm .mq{animation:gmq .6s linear infinite}@keyframes gmq{to{filter:drop-shadow(0 0 8px #ff3d9a) hue-rotate(360deg)}}
#acc .gary.yay{animation:yay .45s ease-in-out 4}@keyframes yay{50%{transform:translateY(-22px) rotate(8deg)}}
#acc .ready{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#020611ee;text-align:center;z-index:3}
#acc .ready h3{margin:0;font:900 26px Orbitron,system-ui;color:#ffe14d;text-shadow:0 0 20px #ff9f1a;animation:bl .5s steps(1) 6}#acc .ready p{margin:10px 0 0;font:800 16px Rubik,system-ui;color:#bff4ff}
#acc.out{transition:opacity .5s;opacity:0}
#achip{position:fixed;right:12px;top:12px;z-index:900;display:flex;align-items:center;gap:8px;padding:6px 12px 6px 6px;border-radius:99px;background:#14062bdd;border:2px solid #ffffff2a;color:#fff;font:800 14px Rubik,system-ui;cursor:pointer;box-shadow:0 6px 20px #0006;backdrop-filter:blur(6px)}
#achip .a{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:17px;box-shadow:0 0 10px currentColor}
.playing #achip,.playing #amenu{display:none!important}
#amenu{position:fixed;right:12px;top:56px;z-index:901;background:#14062bf2;border:2px solid #ffffff2a;border-radius:14px;padding:8px;min-width:200px;box-shadow:0 10px 30px #000a;font:700 14px Rubik,system-ui;color:#fff}
#amenu button{display:block;width:100%;text-align:left;padding:9px 10px;border:0;border-radius:9px;background:none;color:#fff;font:700 14px Rubik,system-ui;cursor:pointer}#amenu button:hover{background:#ffffff14}#amenu .s{padding:6px 10px;color:#9fb3ff;font-size:12px}
#gshop{position:fixed;inset:0;z-index:9650;display:grid;place-items:center;background:#03010acc;backdrop-filter:blur(5px);font-family:Rubik,system-ui,sans-serif;color:#fff}
#gshop .sbox{position:relative;width:min(760px,95vw);max-height:92vh;overflow:auto;background:radial-gradient(120% 80% at 50% 0,#3a1470,#14062b 70%);border-radius:22px;padding:18px;box-shadow:0 0 0 3px #ffe14d,0 0 60px #ffe14d55}
#gshop .shd{display:flex;align-items:center;gap:12px}#gshop .keeper{font-size:46px;cursor:pointer;display:inline-block;animation:kb 2s ease-in-out infinite}@keyframes kb{50%{transform:translateY(-4px) rotate(-4deg)}}
#gshop h3{margin:0;font:900 24px Orbitron,system-ui;color:#ffe14d;letter-spacing:.04em}#gshop .shd small{color:#cfc6ff;font-weight:600}#gshop .bal{margin-left:auto;padding:8px 14px;border-radius:99px;background:#000a;border:2px solid #ffe14d;font:900 18px Rubik,system-ui;color:#ffe14d}
#gshop .x{width:38px;height:38px;border-radius:50%;border:0;background:#ffffff1a;color:#fff;font-size:18px;cursor:pointer}
#gshop .you{margin:12px 0 6px;padding:10px 14px;border-radius:12px;background:#0007;font:800 18px Rubik,system-ui;display:flex;gap:8px;align-items:center}#gshop .you>span:first-child{color:#9fb3ff;font-size:13px}#gshop .tag{margin-left:auto;font-size:12px;color:#ffb020}
#gshop .tabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}#gshop .tabs button{padding:8px 12px;border-radius:99px;border:2px solid #ffffff22;background:#ffffff10;color:#fff;font:800 13px Rubik,system-ui;cursor:pointer}#gshop .tabs .on{background:#ffe14d;color:#14062b;border-color:#ffe14d}
#gshop .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}#gshop .it{display:flex;flex-direction:column;gap:4px;padding:10px;border-radius:16px;background:#ffffff0d;border:2px solid #ffffff1a}
#gshop .it .pv{height:84px;border-radius:12px;background:#0008;display:grid;place-items:center;cursor:pointer;position:relative;overflow:hidden}#gshop .it .pv svg{width:90%;height:90%}#gshop .it .pv:hover{outline:2px solid #22e4ff}
#gshop .tr{width:86%;height:14px;border-radius:99px;background-size:200% 100%!important;animation:trm 1s linear infinite;box-shadow:0 0 14px #fff6}@keyframes trm{to{background-position:200% 0}}#gshop .hz{position:absolute;bottom:8px;font-size:13px}
#gshop .in{font:900 14px Rubik,system-ui}#gshop .it small{font:600 11.5px/1.35 Rubik,system-ui;color:#cfc6ff;min-height:30px}
#gshop .it .b{margin-top:auto;padding:8px;border-radius:10px;border:0;background:linear-gradient(90deg,#ffe14d,#ff9f1a);color:#14062b;font:900 14px Rubik,system-ui;cursor:pointer}#gshop .it .b:disabled{opacity:.45;cursor:default}#gshop .it .own{background:#22e4ff}#gshop .it .on{background:#7dff6a}#gshop .soon{opacity:.6}
#gshop .hp{position:relative;display:inline-block}#gshop .hh{position:absolute;left:50%;top:-16px;transform:translateX(-50%) rotate(-10deg);font-size:28px;animation:kb 1.6s ease-in-out infinite}#gshop .hh.f{top:auto;bottom:-4px;left:auto;right:-26px}
#gshop .smsg{min-height:20px;margin:10px 0 0;font:800 14px Rubik,system-ui;color:#ffe14d;text-align:center}
#gshop .coin{position:absolute;top:-20px;font-size:26px;font-style:normal;animation:cfall 1.4s ease-in forwards;pointer-events:none}@keyframes cfall{to{transform:translateY(105vh) rotate(540deg)}}
#gshop.dance .it{animation:gshuf .4s ease-in-out infinite alternate}#gshop.dance .it:nth-child(2n){animation-delay:.2s}@keyframes gshuf{from{transform:rotate(-4deg) translateY(0)}to{transform:rotate(4deg) translateY(-8px)}}
#amv{position:fixed;inset:0;z-index:9700;display:grid;place-items:center;background:#03010acc;backdrop-filter:blur(4px);font-family:Rubik,system-ui,sans-serif;color:#fff}
#amv .box{width:min(440px,92vw);background:linear-gradient(180deg,#2a0f55,#14062b);border-radius:20px;padding:20px;box-shadow:0 0 0 3px #ff3d5a,0 0 50px #ff3d5a66}
#amv h3{margin:0 0 8px;font:900 20px Orbitron,system-ui;color:#ffe14d}#amv p{margin:8px 0;font:600 14px/1.45 Rubik,system-ui;color:#e8e0ff}#amv label{display:block;margin-top:10px;font:700 13px Rubik,system-ui;color:#bff4ff}
#amv input:not([type=checkbox]){width:100%;box-sizing:border-box;margin-top:6px;padding:10px 12px;border-radius:10px;border:2px solid #ffffff2a;background:#000a;color:#fff;font:800 16px ui-monospace,monospace;letter-spacing:.06em;outline:none}#amv input:focus{border-color:#ffe14d}
#amv .row{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}#amv button{padding:10px 16px;border-radius:11px;border:0;font:800 14px Rubik,system-ui;cursor:pointer}#amv .no,#amv .cp{background:#ffffff1a;color:#fff}#amv .yes{background:linear-gradient(90deg,#ffe14d,#ff9f1a);color:#03010a}#amv .yes:disabled{opacity:.45;cursor:default}
#amv .er{min-height:18px;margin-top:6px;font:800 13px Rubik,system-ui;color:#ff6b8a}#amv .code{margin:12px 0 4px;padding:14px;border-radius:12px;background:#000;border:2px dashed #ffe14d;font:900 clamp(12px,3.6vw,19px) ui-monospace,monospace;letter-spacing:.04em;text-align:center;color:#7dff6a;user-select:all;white-space:nowrap;overflow-x:auto}
#amv .bx{font-size:54px;text-align:center;animation:amvb 1s ease-in-out infinite}@keyframes amvb{0%,100%{transform:rotate(-8deg) scale(1)}50%{transform:rotate(8deg) scale(1.15)}}
#rbar{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:9600;font-family:Rubik,system-ui,sans-serif;color:#fff;background:#14062bf0;border-radius:14px;box-shadow:0 0 0 2px #ffe14d,0 8px 26px #0008;max-width:96vw}
#rbar .rt{display:flex;align-items:center;gap:8px;padding:7px 8px 7px 12px;font:800 13px Rubik,system-ui;white-space:nowrap}#rbar .rt b{color:#ffe14d;font-family:Orbitron,system-ui}
#rbar button{border:0;border-radius:9px;padding:6px 9px;background:#ffffff1a;color:#fff;font:800 12px Rubik,system-ui;cursor:pointer}#rbar .lv{background:#ff3d5a}
#rbar .rl{display:none;padding:0 10px 10px;max-height:50vh;overflow:auto}#rbar.open .rl{display:block}#rbar .rp{display:flex;align-items:center;gap:8px;padding:6px 8px;margin-top:5px;border-radius:9px;background:#ffffff10;font:700 13px Rubik,system-ui}#rbar .rp span{flex:1}#rbar .kk{background:#ff3d5a!important}
#rbar select,#amv select{padding:6px;border-radius:8px;border:2px solid #ffffff2a;background:#000a;color:#fff;font:800 13px Rubik,system-ui}#amv .fadd select{flex:1}
@media (max-width:520px){#rbar .rt>span{display:none}}
#ftst{position:fixed;left:12px;bottom:12px;z-index:9800;display:flex;flex-direction:column;gap:8px;max-width:min(360px,92vw);font-family:Rubik,system-ui,sans-serif}
#ftst .ft{display:flex;align-items:center;gap:8px;padding:10px 10px 10px 14px;border-radius:14px;background:#14062bf0;color:#fff;font:700 14px Rubik,system-ui;box-shadow:0 0 0 2px #7dff6a,0 10px 30px #0008;animation:ftin .45s cubic-bezier(.3,1.5,.5,1)}
#ftst .ft button{border:0;border-radius:9px;padding:7px 10px;font:900 13px Rubik,system-ui;cursor:pointer;background:#7dff6a;color:#03010a;white-space:nowrap}#ftst .ft .fx{background:#ffffff1a;color:#fff;padding:7px 9px}#ftst .out{opacity:0;transform:translateX(-30px);transition:.4s}
@keyframes ftin{from{transform:translateX(-120%) scale(.8)}}
#amv .fadd{display:flex;gap:8px;margin-top:6px}#amv .fadd input{margin-top:0!important}#amv .fadd button{white-space:nowrap}
#amv .frq,#amv .fls{display:flex;flex-direction:column;gap:6px;margin-top:8px;max-height:46vh;overflow:auto}#amv .fi{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:12px;background:#ffffff10}#amv .fi.rq{background:#ffb02022;box-shadow:inset 0 0 0 2px #ffb02066}
#amv .fi>span:first-child{flex:1}#amv .fi .fn{flex:1;display:flex;flex-direction:column}#amv .fi .fn b{font:900 15px Rubik,system-ui}#amv .fi .fn small{font:600 12px Rubik,system-ui;color:#cfc6ff}#amv .fi .dot{flex:0 0 10px!important;height:10px;border-radius:50%;background:#666}#amv .fi.on .dot{background:#7dff6a;box-shadow:0 0 8px #7dff6a}
#amv .fi button{padding:7px 10px!important}#achip .fon{min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#7dff6a;color:#03010a;font:900 11px Rubik,system-ui;display:grid;place-items:center}
#amv .rp{display:grid;gap:10px;margin-top:10px}#amv .rp button{display:grid;grid-template-columns:44px 1fr;grid-template-rows:auto auto;column-gap:10px;text-align:left;padding:12px;border-radius:14px;background:#ffffff12;color:#fff;font-size:30px;align-items:center;border:2px solid #ffffff1f;transition:transform .15s,border-color .15s}#amv .rp button:not(:disabled):hover{transform:scale(1.03);border-color:#ffe14d}#amv .rp button b{grid-column:2;font:900 15px Rubik,system-ui}#amv .rp button span{grid-column:2;font:600 12px Rubik,system-ui;color:#cfc6ff}#amv .rp button{grid-template-areas:'i t' 'i s'}#amv .rp button:disabled{opacity:.5}
#amv .ck{display:flex;gap:8px;align-items:center;margin-top:12px}#amv .mvc{display:flex;flex-direction:column;gap:4px;margin-top:10px;padding:12px;border-radius:12px;background:#ffffff10;font:700 14px Rubik,system-ui}#amv .mvc b{font-size:17px}#amv .warn{color:#ffb020}
#lfx{position:fixed;inset:0;z-index:9600;background:#000}#lfx canvas{position:absolute;inset:0;width:100%;height:100%}
#lfx .cd{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);font:900 min(28vw,200px) Orbitron,system-ui;color:#fff;text-shadow:0 0 40px #22e4ff;pointer-events:none}
#lfx .cap{position:absolute;left:50%;bottom:9vh;transform:translateX(-50%);font:900 italic clamp(16px,3vw,26px) Orbitron,system-ui;letter-spacing:.14em;text-shadow:0 2px 0 #000,0 0 20px #9147ff;white-space:nowrap;opacity:0;transition:opacity .4s}#lfx .cap.on{opacity:1}
#lfx .skip{position:absolute;right:16px;top:16px;z-index:3;background:#fff2;border:2px solid #fff6;color:#fff;font:800 14px system-ui;padding:7px 14px;border-radius:99px;cursor:pointer}
#lfx .fl{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
@media (max-width:520px){#acc .gary{right:-6px;top:-74px;width:86px;height:86px}#acc .mq{font-size:17px}}`;
const GARY=`<svg class="gary" viewBox="0 0 120 120"><ellipse cx="60" cy="112" rx="30" ry="5" fill="#0005"/><g class="bd"><path d="M38 104l-4 8M44 104l0 9M76 104l0 9M82 104l4 8" stroke="#ff9a10" stroke-width="4" stroke-linecap="round"/><ellipse cx="60" cy="80" rx="32" ry="27" fill="#fbf8f0"/><path d="M28 72q-12-10-6-22 8 6 12 14z" fill="#fbf8f0"/>
<circle cx="60" cy="44" r="21" fill="#fbf8f0"/><circle cx="52" cy="22" r="6" fill="#e8202e"/><circle cx="60" cy="19" r="7" fill="#e8202e"/><circle cx="68" cy="22" r="6" fill="#e8202e"/><path d="M60 46l12 4-12 5z" fill="#ffb020"/><path d="M60 55q3 9 0 12q-3-3 0-12z" fill="#e8202e"/>
<g><circle cx="51" cy="40" r="6" fill="#fff" stroke="#ddd"/><circle cx="52" cy="41" r="3.2" fill="#111"/><circle cx="53" cy="39.5" r="1.1" fill="#fff"/><circle cx="69" cy="40" r="6" fill="#fff" stroke="#ddd"/><circle cx="68" cy="41" r="3.2" fill="#111"/><circle cx="69" cy="39.5" r="1.1" fill="#fff"/></g>
<circle cx="45" cy="50" r="3" fill="#ff8ab0" opacity=".6"/><circle cx="75" cy="50" r="3" fill="#ff8ab0" opacity=".6"/>
<path class="wl" d="M30 72q-6 14 6 22q10-6 10-20z" fill="#efeadf" stroke="#e2dccd"/><path class="wr" d="M90 72q6 14-6 22q-10-6-10-20z" fill="#efeadf" stroke="#e2dccd"/></g></svg>`;
let st=null;const $=s=>document.querySelector(s);
function addCss(){if(st)return;st=document.createElement('style');st.textContent=CSS;document.head.append(st)}
function gary(c,ms){const g=$('#acc .gary');if(!g)return;g.classList.remove('wave','no','yay','peek');void g.getBoundingClientRect();if(c)g.classList.add(c);if(ms)setTimeout(()=>g.classList.remove(c),ms)}
function bg(cv){const g=cv.getContext('2d');let W,H,raf,warp=0;const s=[...Array(320)].map(()=>({x:Math.random()*2-1,y:Math.random()*2-1,z:Math.random()}));
 const sz=()=>{const d=Math.min(2,devicePixelRatio||1);W=cv.width=innerWidth*d;H=cv.height=innerHeight*d};sz();addEventListener('resize',sz);
 const fr=()=>{g.fillStyle=warp?'rgba(3,1,10,.2)':'rgba(3,1,10,.5)';g.fillRect(0,0,W,H);const cx=W/2,cy=H/2,f=Math.max(W,H)*.5,sp=warp?.05:.0025;
  for(const p of s){const pz=p.z;p.z-=sp;if(p.z<.01){p.z=1;p.x=Math.random()*2-1;p.y=Math.random()*2-1;continue}const b=1-p.z;g.strokeStyle=`rgba(${190+b*65|0},${210+b*45|0},255,${b})`;g.lineWidth=b*2.5*(W/1200+.5);g.beginPath();g.moveTo(cx+p.x/pz*f*.5,cy+p.y/pz*f*.5);g.lineTo(cx+p.x/p.z*f*.5,cy+p.y/p.z*f*.5);g.stroke()}
  raf=requestAnimationFrame(fr)};fr();return{warp:v=>warp=v,stop:()=>cancelAnimationFrame(raf)}}
function typeTitle(el,txt){let i=0;el.innerHTML='<i></i>';const t=setInterval(()=>{i++;el.innerHTML=txt.slice(0,i).replace(/</g,'&lt;')+'<i></i>';if(i%2)SFX.key();if(i>=txt.length)clearInterval(t)},45)}

function openSignIn(){if($('#acc'))return;addCss();const R=document.createElement('div');R.id='acc';
 R.innerHTML=`<canvas></canvas><div class="cab">${GARY}<div class="mq">INDEX.GAMES</div><div class="scr"><h2></h2>
 <div class="tabs"><button class="on" data-m="in">🔑 CONTINUE</button><button data-m="up">✨ NEW PLAYER</button></div>
 <form autocomplete="on"><label>USERNAME</label><input id="aun" maxlength="16" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="3–16 letters, numbers or _"><div class="st" id="aus"></div>
 <label>PASSWORD</label><input id="apw2" type="password" autocomplete="current-password" placeholder="at least 6 characters"><div class="pw" hidden><u></u></div><div class="st" id="aps"></div>
 <div id="aavw" hidden><label>PICK YOUR PILOT</label><div class="av" id="aav"></div><label>SHIP COLOR</label><div class="av" id="acl"></div></div>
 <button class="go" type="submit">▶ START</button><div class="er"></div><div class="hint">🔒 No email needed. Your password goes straight to Google's secure login.</div></form></div>
 <div class="pan"><span class="stick"></span><b style="color:#ff3d5a;background:#ff3d5a"></b><b style="color:#22e4ff;background:#22e4ff"></b><b style="color:#ffe14d;background:#ffe14d"></b></div><div class="slot"></div></div>
 <button class="gst">👻 Play as guest</button><button class="gst mvl" style="margin-top:6px;font-size:12px">📥 Have a move code?</button>`;
 document.body.append(R);const B=bg(R.querySelector('canvas'));R._bg=B;
 const h2=R.querySelector('h2'),un=R.querySelector('#aun'),pw=R.querySelector('#apw2'),us=R.querySelector('#aus'),ps=R.querySelector('#aps'),bar=R.querySelector('.pw'),er=R.querySelector('.er'),go=R.querySelector('.go');
 let mode='in',av=EMO[0],col=COL[0],chk=0;
 typeTitle(h2,'PLAYER 1 — INSERT NAME');setTimeout(()=>gary('wave',2200),900);
 let gk=0;R.querySelector('.gary').addEventListener('click',()=>{if(++gk%5)return;gary('spin',800);R.classList.toggle('gm');SFX.ok();R.querySelector('.mq').textContent=R.classList.contains('gm')?'🐔 GARY MODE 🐔':'INDEX.GAMES'});
 R.querySelector('#aav').innerHTML=EMO.map((e,i)=>`<button type="button" data-e="${e}" class="${i?'':'on'}">${e}</button>`).join('');
 R.querySelector('#acl').innerHTML=COL.map((c,i)=>`<button type="button" data-c="${c}" class="${i?'':'on'}"><span class="c" style="display:block;margin:auto;background:${c};box-shadow:0 0 8px ${c}"></span></button>`).join('');
 R.querySelector('#aav').onclick=e=>{const b=e.target.closest('button');if(!b)return;av=b.dataset.e;R.querySelectorAll('#aav button').forEach(x=>x.classList.toggle('on',x==b));SFX.key()};
 R.querySelector('#acl').onclick=e=>{const b=e.target.closest('button');if(!b)return;col=b.dataset.c;R.querySelectorAll('#acl button').forEach(x=>x.classList.toggle('on',x==b));SFX.key()};
 const setMode=m=>{mode=m;R.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.m==m));bar.hidden=R.querySelector('#aavw').hidden=m!='up';go.textContent=m=='up'?'✨ CREATE PLAYER':'▶ START';pw.autocomplete=m=='up'?'new-password':'current-password';er.textContent='';us.textContent='';typeTitle(h2,m=='up'?'NEW CHALLENGER!':'PLAYER 1 — INSERT NAME');if(m=='up')checkName();SFX.beep()};
 R.querySelector('.tabs').onclick=e=>{const b=e.target.closest('button');if(b)setMode(b.dataset.m)};
 function checkName(){const n=un.value.trim().toLowerCase();clearTimeout(chk);if(!n){us.textContent='';return}
  if(!/^[a-z0-9_]*$/.test(n)){us.style.color='#ff6b8a';us.textContent='❌ Only letters, numbers and _';return}if(n.length<3){us.style.color='#9fb3ff';us.textContent='… at least 3 characters';return}
  if(BAD.test(n)){us.style.color='#ff6b8a';us.textContent='🧼 Pick a nicer name';return}if(mode!='up'){us.textContent='';return}
  us.style.color='#9fb3ff';us.textContent='🔎 Checking…';chk=setTimeout(async()=>{try{const f=await nameFree(n);if(un.value.trim().toLowerCase()!=n)return;us.style.color=f?'#7dff6a':'#ff6b8a';us.textContent=f?`✅ "${n}" is free!`:'❌ Taken. Try another!'}catch(e){us.textContent='⚠️ Could not check (offline?)'}},400)}
 un.addEventListener('input',()=>{SFX.key();checkName()});
 let peekT=0;pw.addEventListener('focus',()=>{const g=$('#acc .gary');g&&g.classList.add('cover');clearTimeout(peekT);peekT=setTimeout(()=>gary('peek'),5000)});
 pw.addEventListener('blur',()=>{const g=$('#acc .gary');g&&g.classList.remove('cover','peek');clearTimeout(peekT)});
 pw.addEventListener('input',()=>{SFX.key();const g=$('#acc .gary');if(g&&!g.classList.contains('cover')){g.classList.add('cover')}g&&g.classList.remove('peek');clearTimeout(peekT);peekT=setTimeout(()=>g&&g.classList.add('peek'),5000);
  if(mode!='up')return;const v=pw.value;let s=0;if(v.length>=6)s++;if(v.length>=10)s++;if(/[A-Z]/.test(v)&&/[a-z]/.test(v))s++;if(/\d/.test(v))s++;if(/[^A-Za-z0-9]/.test(v))s++;
  const u=bar.querySelector('u'),lv=[['#ff4d4d','🔋 weak'],['#ff8a3d','🔋 meh'],['#ffe14d','⚡ good'],['#7dff6a','⚡⚡ strong'],['#22e4ff','⚡⚡⚡ super strong'],['#ff3d9a','💥 MAX POWER']][s];u.style.width=(s+1)/6*100+'%';u.style.background=lv[0];ps.style.color=lv[0];ps.textContent=v?lv[1]:''});
 const MSG=m=>/INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL/.test(m)?'❌ Wrong username or password':/EMAIL_EXISTS|ALREADY_EXISTS/.test(m)?'❌ That username is taken':/WEAK_PASSWORD/.test(m)?'🔐 Password needs at least 6 characters':/TOO_MANY/.test(m)?'🐢 Too many tries. Wait a few minutes.':/ACCOUNT_MISSING/.test(m)?'😵 That account is broken. Make a new one?':/fetch|Network|HTTP 0/i.test(m)?'📶 Can\'t reach the login server (Wi-Fi blocking it?)':'😵 '+m;
 R.querySelector('form').onsubmit=async e=>{e.preventDefault();ac();const n=un.value.trim().toLowerCase(),p=pw.value;er.textContent='';
  if(!nameOk(n)){er.textContent=BAD.test(n)?'🧼 Pick a nicer name':'❌ Username: 3–16 letters, numbers or _';SFX.err();gary('no',500);return}
  if(p.length<6){er.textContent='🔐 Password needs at least 6 characters';SFX.err();gary('no',500);return}
  go.disabled=true;go.textContent='⏳ …';
  try{let d;if(mode=='up'){if(!(await nameFree(n)))throw new Error('EMAIL_EXISTS');await signUp(n,p,av,col);d={fresh:1}}else d=await signIn(n,p);
   pw.blur();SFX.coin();gary('yay');let pts=0;try{const pd=L.g('ra_pid')&&await fsGet('players/'+L.g('ra_pid'));pts=pd&&pd.p||0}catch(x){}
   const rd=document.createElement('div');rd.className='ready';rd.innerHTML=`<h3>${d.fresh?'PLAYER 1 READY!':'WELCOME BACK'}</h3><p></p>`;rd.querySelector('p').textContent=(A.e||'🧑‍🚀')+' '+n.toUpperCase()+(d.fresh?'':'  ·  ⚡ '+pts);R.querySelector('.scr').append(rd);SFX.ok();
   setTimeout(()=>launch(!!d.fresh,R),1900)}
  catch(x){er.textContent=MSG(x.message||String(x));SFX.err();gary('no',500);go.disabled=false;go.textContent=mode=='up'?'✨ CREATE PLAYER':'▶ START'}};
 R.querySelector('.mvl').onclick=()=>redeemUI();
 R.querySelector('.gst').onclick=()=>{L.s('ra_guest','1');SFX.beep();R.classList.add('out');setTimeout(()=>{B.stop();R.remove();chip()},500)};
 setTimeout(()=>un.focus(),700)}

/* ---------- 🚀 3D first-person launch ---------- */
async function launch(full,R){
 const F=document.createElement('div');F.id='lfx';F.innerHTML='<canvas></canvas><div class="cd"></div><div class="cap"></div><div class="fl"></div><button class="skip">Skip ⏭</button>';document.body.append(F);
 const done=()=>{if(F._d)return;F._d=1;try{sessionStorage.setItem('ra_intro','1')}catch(e){}F.querySelector('.fl').animate([{opacity:0},{opacity:1}],{duration:350,fill:'forwards'});setTimeout(()=>location.reload(),380)};
 F.querySelector('.skip').onclick=done;setTimeout(()=>{if(R){R._bg&&R._bg.stop();R.remove()}},300);
 const cap=(t,ms)=>{const c=F.querySelector('.cap');c.textContent=t;c.classList.add('on');setTimeout(()=>c.classList.remove('on'),ms)};
 let THREE=null;try{if(window.loadThree)THREE=await Promise.race([window.loadThree(),new Promise((_,r)=>setTimeout(()=>r('slow'),9000))])}catch(e){}
 if(!THREE){const b=bg(F.querySelector('canvas'));b.warp(1);SFX.whoosh();cap('🚀 LAUNCHING INTO INDEX.GAMES',1800);setTimeout(done,2000);return}
 const cv=F.querySelector('canvas'),ren=new THREE.WebGLRenderer({canvas:cv,antialias:!window.idxLow,powerPreference:'high-performance'}),AR=window.idxAutoRes?idxAutoRes(ren):()=>{};ren.toneMapping=THREE.ACESFilmicToneMapping;
 const cam=new THREE.PerspectiveCamera(62,1,.05,3000);const rs=()=>{ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};rs();addEventListener('resize',rs);
 const C=new THREE.Color(A&&A.c||'#22e4ff'),M=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.5,metalness:.4},o||{})),sph=new THREE.SphereGeometry(1,24,16);
 const mk=(g,m,x,y,z,sx,sy,sz)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy??sx,sz??sx);return o};
 /* hangar */
 const H=new THREE.Scene();H.background=new THREE.Color('#05030c');H.fog=new THREE.Fog('#05030c',30,90);H.add(new THREE.HemisphereLight('#9fc8ff','#1a1030',1.15));
 const tc=document.createElement('canvas');tc.width=tc.height=256;const tx=tc.getContext('2d');tx.fillStyle='#1b1d27';tx.fillRect(0,0,256,256);tx.strokeStyle='#2c3040';tx.lineWidth=4;for(let i=0;i<=256;i+=64){tx.beginPath();tx.moveTo(i,0);tx.lineTo(i,256);tx.moveTo(0,i);tx.lineTo(256,i);tx.stroke()}tx.fillStyle='#ffe14d55';tx.fillRect(0,124,256,8);
 const ft=new THREE.CanvasTexture(tc);ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(10,16);ft.colorSpace=THREE.SRGBColorSpace;
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(50,90),new THREE.MeshStandardMaterial({map:ft,roughness:.6,metalness:.5}));fl.rotation.x=-Math.PI/2;fl.position.z=-15;H.add(fl);
 const wm=M('#2a2d3a',{side:THREE.DoubleSide});for(const s of[-1,1]){const w=new THREE.Mesh(new THREE.PlaneGeometry(90,18),wm);w.rotation.y=s*Math.PI/2;w.position.set(s*25,9,-15);H.add(w)}
 const ce=new THREE.Mesh(new THREE.PlaneGeometry(50,90),wm);ce.rotation.x=Math.PI/2;ce.position.set(0,18,-15);H.add(ce);const bw=new THREE.Mesh(new THREE.PlaneGeometry(50,18),wm);bw.position.set(0,9,30);bw.rotation.y=Math.PI;H.add(bw);
 for(let z=20;z>-55;z-=10){const l=new THREE.Mesh(new THREE.BoxGeometry(14,.2,.6),new THREE.MeshBasicMaterial({color:'#bff4ff'}));l.position.set(0,17.8,z);H.add(l);}for(const z of[8,-30]){const pl=new THREE.PointLight('#bff4ff',60,70,1.2);pl.position.set(0,15,z);H.add(pl)}
 for(let z=20;z>-55;z-=6)for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.BoxGeometry(.3,.3,2),new THREE.MeshBasicMaterial({color:s>0?'#ff3d9a':'#22e4ff'}));e.position.set(s*9,.06,z);H.add(e)}
 const doors=[];for(const s of[-1,1]){const d=new THREE.Mesh(new THREE.BoxGeometry(25,18,1),M('#3a3f52'));d.position.set(s*12.5,9,-60);H.add(d);for(let i=0;i<5;i++){const st=new THREE.Mesh(new THREE.BoxGeometry(1.5,18.2,1.1),M('#ffe14d',{emissive:'#6a5000'}));st.position.set(s*(i*5+2),9,-60);H.add(st);d.attach(st)}doors.push(d)}
 const sky=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([...Array(800)].flatMap(()=>[(Math.random()-.5)*200,Math.random()*60-10,-80-Math.random()*200]),3)),new THREE.PointsMaterial({color:'#fff',size:.6}));H.add(sky);
 /* the ship, in your color, with your name on it */
 const EQ=myEq(),SK=EQ.ship||'',TR=EQ.trail||'';
 const ctex=(f)=>{const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');f(x);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
 const skinMat=()=>{if(SK=='ship_gold')return M('#ffc21a',{metalness:1,roughness:.18,emissive:'#3a2600'});
  if(SK=='ship_galaxy'){const t=ctex(x=>{const g=x.createLinearGradient(0,0,512,256);g.addColorStop(0,'#0b0630');g.addColorStop(.5,'#5a2aa8');g.addColorStop(1,'#ff5ad0');x.fillStyle=g;x.fillRect(0,0,512,256);for(let i=0;i<260;i++){x.fillStyle=`rgba(255,255,255,${Math.random()})`;x.fillRect(Math.random()*512,Math.random()*256,Math.random()*2.5,Math.random()*2.5)}});return M('#ffffff',{map:t,metalness:.3,roughness:.35,emissive:'#ffffff',emissiveMap:t,emissiveIntensity:.35})}
  if(SK=='ship_lava'){const t=ctex(x=>{x.fillStyle='#1a0905';x.fillRect(0,0,512,256);x.strokeStyle='#ff6a00';x.lineWidth=5;x.shadowColor='#ffd23f';x.shadowBlur=14;for(let i=0;i<22;i++){x.beginPath();let a=Math.random()*512,b=Math.random()*256;x.moveTo(a,b);for(let k=0;k<6;k++){a+=(Math.random()-.5)*90;b+=(Math.random()-.5)*60;x.lineTo(a,b)}x.stroke()}});return M('#ffffff',{map:t,emissive:'#ffffff',emissiveMap:t,emissiveIntensity:1.2,metalness:.2,roughness:.8})}
  if(SK=='ship_gary')return M('#fbf8f0',{metalness:0,roughness:.75});return null};
 const ship=new THREE.Group();ship.position.set(0,2.2,0);H.add(ship);const hull=skinMat()||M(C,{metalness:.6,roughness:.3}),dark=M('#1a1a24'),glass=new THREE.MeshStandardMaterial({color:'#9fe8ff',transparent:true,opacity:.35,roughness:.05,metalness:.2});
 const body=mk(new THREE.CapsuleGeometry(1.6,6,8,24),hull,0,0,0,1);body.rotation.x=Math.PI/2;ship.add(body);
 const nose=mk(new THREE.ConeGeometry(1.6,3,24,1,true),SK=='ship_gary'?M('#ffb020',{metalness:0,roughness:.4}):hull,0,0,-5.3,1);
 if(SK=='ship_gary'){const cm=M('#e8202e',{metalness:0,roughness:.45});for(let i=0;i<4;i++)ship.add(mk(new THREE.SphereGeometry(1,16,12),cm,0,1.62+Math.sin(i/3*Math.PI)*.22,-.2+i*.6,.36));for(const sd of[-1,1])ship.add(mk(new THREE.SphereGeometry(1,12,10),new THREE.MeshBasicMaterial({color:'#111'}),sd*1.25,.5,-3.6,.22))}nose.rotation.x=-Math.PI/2;ship.add(nose);
 ship.add(mk(sph,glass,0,1.05,-2.4,1.2,.85,2));
 for(const s of[-1,1]){const w=mk(new THREE.BoxGeometry(5,.25,3),hull,s*3.6,-.3,1,1);w.rotation.z=s*-.08;ship.add(w);ship.add(mk(new THREE.BoxGeometry(.4,.4,2.6),dark,s*5.9,-.1,1.2,1));
  const en=mk(new THREE.CylinderGeometry(.7,.85,2.4,20),dark,s*1.4,-.2,3.8,1);en.rotation.x=Math.PI/2;ship.add(en)}
 const TC={trail_fire:'#ff7a1a',trail_rainbow:'#ff3d9a',trail_hearts:'#ff6fb0',trail_glitch:'#7dff6a'}[TR],glowM=new THREE.MeshBasicMaterial({color:TC||'#7fd8ff',transparent:true,opacity:.6});const flames=[-1,1].map(s=>{const f=mk(new THREE.ConeGeometry(.65,2.5,16,1,true),glowM,s*1.4,-.2,5.6,1);f.rotation.x=Math.PI/2;ship.add(f);return f});
 const nc=document.createElement('canvas');nc.width=512;nc.height=128;const nx=nc.getContext('2d');nx.font='900 70px Orbitron,system-ui';nx.textAlign='center';nx.fillStyle='#fff';nx.strokeStyle='#000';nx.lineWidth=8;const nm=((A&&A.e)||'')+' '+((A&&A.n)||'PILOT').toUpperCase();nx.strokeText(nm,256,92);nx.fillText(nm,256,92);
 for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.PlaneGeometry(3.6,.9),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(nc),transparent:true}));p.position.set(s*1.62,.2,.6);p.rotation.y=s*Math.PI/2;ship.add(p)}
 const ramp=mk(new THREE.BoxGeometry(1.8,.15,5),M('#555a6a'),3.4,-1.2,-2.6,1);ramp.rotation.x=0;ramp.rotation.z=0;ramp.rotation.order='YXZ';ramp.rotation.y=Math.PI/2;ramp.rotation.x=.42;ship.add(ramp);
 /* Gary on the nose with a tiny pilot helmet 🐔🪖 */
 /* the REAL Gary (same model as Gary Clicker), mini size 🐔 */
 const gg=new THREE.Group();gg.position.set(0,.55,-6);gg.rotation.y=Math.PI;gg.scale.setScalar(.32);ship.add(gg);
 const GW=new THREE.MeshStandardMaterial({color:'#fbf8f0',roughness:.75}),GR=new THREE.MeshStandardMaterial({color:'#e8202e',roughness:.45}),GB=new THREE.MeshStandardMaterial({color:'#ffb020',roughness:.4}),GL=new THREE.MeshStandardMaterial({color:'#ff9a10',roughness:.5}),GE=new THREE.MeshStandardMaterial({color:'#fff',roughness:.15}),GP=new THREE.MeshBasicMaterial({color:'#111'}),GS=new THREE.MeshBasicMaterial({color:'#fff'}),GC=new THREE.MeshBasicMaterial({color:'#ff8ab0',transparent:true,opacity:.6});
 const gb=new THREE.Group();gb.position.y=1.35;gg.add(gb);gb.add(mk(sph,GW,0,0,0,1,.92,1.15));gb.add(mk(sph,GW,0,-.25,.35,.82,.7,.8));
 for(let i=0;i<5;i++){const f=mk(sph,GW,(i-2)*.16,.45-Math.abs(i-2)*.05,-1.05,.16,.55,.1);f.rotation.x=-.6;f.rotation.z=(i-2)*.25;gb.add(f)}
 const gwings=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.92,.18,0);gb.add(p);const w=mk(sph,GW,s*.12,-.25,-.05,.22,.58,.78);w.rotation.z=s*.15;p.add(w);for(let k=0;k<3;k++)p.add(mk(sph,GW,s*.16,-.6-k*.06,-.35+k*.3,.12,.22,.18));return p});const gwing=gwings[1];
 const gh=new THREE.Group();gh.position.set(0,.95,.55);gb.add(gh);gh.add(mk(sph,GW,0,-.2,-.05,.48,.5,.48));gh.add(mk(sph,GW,0,.22,0,.55,.55,.55));
 for(let i=0;i<4;i++)gh.add(mk(sph,GR,0,.74+Math.sin(i/3*Math.PI)*.08,.22-i*.17,.13+(i==1||i==2?.03:0)));
 const gk1=mk(new THREE.ConeGeometry(.17,.42,10),GB,0,.18,.62,1);gk1.rotation.x=Math.PI/2;gh.add(gk1);const gk2=mk(new THREE.ConeGeometry(.12,.26,10),GB,0,.09,.62,1);gk2.rotation.x=Math.PI/2;gh.add(gk2);
 gh.add(mk(sph,GR,0,-.05,.5,.09,.18,.07));gh.add(mk(sph,GR,0,-.18,.48,.07,.1,.06));
 for(const s of[-1,1]){const e=mk(sph,GE,s*.3,.34,.38,.17,.19,.12);const pu=mk(sph,GP,0,0,.75,.55,.6,.4);e.add(pu);pu.add(mk(sph,GS,-.35,.35,.6,.3));gh.add(e);gh.add(mk(sph,GC,s*.38,.12,.36,.1,.07,.04))}
 for(const s of[-1,1]){const l=new THREE.Group();l.position.set(s*.38,-.8,.05);gb.add(l);const sh=mk(new THREE.CylinderGeometry(.07,.08,.62,8),GL,0,-.3,0,1);l.add(sh);for(const a of[-.5,0,.5]){const t=mk(new THREE.CylinderGeometry(.04,.05,.36,6),GL,Math.sin(a)*.14,-.62,Math.cos(a)*.14+.02,1);t.rotation.x=Math.PI/2;t.rotation.y=a;l.add(t)}}
 /* cockpit (seen from inside) */
 const ck=new THREE.Group();ck.visible=false;ship.add(ck);ck.add(mk(new THREE.BoxGeometry(2.6,.7,1),M('#14141c'),0,.15,-2.3,1));
 const btn=[];for(let i=0;i<14;i++){const b=mk(new THREE.BoxGeometry(.13,.05,.13),new THREE.MeshBasicMaterial({color:['#ff3d9a','#22e4ff','#ffe14d','#7dff6a'][i%4]}),-1+(i%7)*.33,.52,-2.05-(i>6?.25:0),1);ck.add(b);btn.push(b)}
 const scr=mk(new THREE.PlaneGeometry(.5,.26),new THREE.MeshBasicMaterial({color:'#0e3a5a'}),0,.75,-2.55,1);scr.rotation.x=-.5;ck.add(scr);
 for(const s of[-1,1]){const fr=mk(new THREE.BoxGeometry(.12,1.6,.12),M('#222'),s*1.2,1.2,-2.6,1);fr.rotation.z=s*.35;ck.add(fr)}
 const ckL=new THREE.PointLight('#22e4ff',2,4);ckL.position.set(0,1,-2);ck.add(ckL);
 /* space with the index.games planet */
 const SP=new THREE.Scene();SP.background=new THREE.Color('#02010a');SP.add(new THREE.AmbientLight('#6070ff',.4));const sun=new THREE.DirectionalLight('#fff',2.5);sun.position.set(-3,2,4);SP.add(sun);
 const N=1400,sp=new Float32Array(N*6);for(let i=0;i<N;i++){const x=(Math.random()-.5)*120,y=(Math.random()-.5)*120,z=-Math.random()*600;sp.set([x,y,z,x,y,z],i*6)}
 const scol=new Float32Array(N*6),tcol=new THREE.Color();for(let i=0;i<N;i++){if(TR=='trail_rainbow')tcol.setHSL(i/N,1,.6);else if(TR=='trail_fire')tcol.setHSL(.02+Math.random()*.1,1,.55);else if(TR=='trail_hearts')tcol.setHSL(.92+Math.random()*.05,1,.7);else if(TR=='trail_glitch')tcol.set(['#7dff6a','#ff3d9a','#22e4ff'][i%3]);else tcol.set('#cfe6ff');scol.set([tcol.r,tcol.g,tcol.b,tcol.r,tcol.g,tcol.b],i*6)}
 const streak=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(sp,3)).setAttribute('color',new THREE.BufferAttribute(scol,3)),new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.9}));SP.add(streak);
 const hearts=[];if(TR=='trail_hearts'){const hc=document.createElement('canvas');hc.width=hc.height=64;const hx=hc.getContext('2d');hx.font='52px serif';hx.textAlign='center';hx.textBaseline='middle';hx.fillText('💖',32,34);const hm=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(hc),transparent:true});for(let i=0;i<60;i++){const h=new THREE.Sprite(hm);h.position.set((Math.random()-.5)*40,(Math.random()-.5)*30,-Math.random()*300);h.scale.setScalar(1.5+Math.random()*2);SP.add(h);hearts.push(h)}}
 const pc=document.createElement('canvas');pc.width=512;pc.height=256;const px=pc.getContext('2d');const pg=px.createLinearGradient(0,0,0,256);['#3a1a8a','#9147ff','#ff3d9a','#ffb020','#22e4ff','#3a1a8a'].forEach((c,i)=>pg.addColorStop(i/5,c));px.fillStyle=pg;px.fillRect(0,0,512,256);
 for(let i=0;i<60;i++){px.fillStyle=`rgba(255,255,255,${Math.random()*.25})`;px.beginPath();px.ellipse(Math.random()*512,Math.random()*256,20+Math.random()*60,4+Math.random()*8,0,0,7);px.fill()}
 px.font='900 40px Orbitron,system-ui';px.fillStyle='#fff';px.textAlign='center';px.fillText('index.games',256,140);const ptx=new THREE.CanvasTexture(pc);ptx.colorSpace=THREE.SRGBColorSpace;
 const planet=new THREE.Mesh(new THREE.SphereGeometry(40,48,32),new THREE.MeshStandardMaterial({map:ptx,roughness:.8,emissive:'#3a1a6a',emissiveIntensity:.3}));planet.position.set(0,-6,-420);planet.rotation.y=-Math.PI/2;SP.add(planet);
 const atm=new THREE.Mesh(new THREE.SphereGeometry(43,48,32),new THREE.MeshBasicMaterial({color:'#22e4ff',transparent:true,opacity:.18,side:THREE.BackSide}));atm.position.copy(planet.position);SP.add(atm);
 const ring=new THREE.Mesh(new THREE.RingGeometry(55,78,96),new THREE.MeshBasicMaterial({color:'#ffe14d',transparent:true,opacity:.35,side:THREE.DoubleSide}));ring.position.copy(planet.position);ring.rotation.x=1.25;SP.add(ring);
 
 /* timeline */
 const T0=performance.now()-(full?0:4300),cd=F.querySelector('.cd');let last=0,scene=H,rum=null,shown={};
 const once=(k,f)=>{if(!shown[k]){shown[k]=1;f()}};const e=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2,cl=x=>Math.max(0,Math.min(1,x));
 if(full)cap('🛸 HANGAR 7 — YOUR SHIP IS READY',2600);
 function loop(now){if(F._d)return;requestAnimationFrame(loop);AR(now);const t=(now-T0)/1000;let shake=0;
  gwing.rotation.z=Math.sin(now/120)*.6;btn.forEach((b,i)=>b.visible=Math.sin(now/200+i*1.7)>-.3);
  if(t<4){// walk up to the ship and up the ramp (first person, head bob)
   const k=e(cl(t/2.6)),k2=e(cl((t-2.6)/1.3));const bob=Math.sin(t*9)*.06*(1-k2*.5);
   cam.position.set(11-k*5-k2*3.2,1.7+bob+k2*1.4,13-k*15.4-k2*.3);cam.lookAt(1.5-k2*1.5,2.2+k2*.4,-2.6-k2*.4);cam.fov=62;
   if(t>3.6)F.querySelector('.fl').style.opacity=String((t-3.6)/.4*.9)}
  else if(t<9.4){once('in',()=>{F.querySelector('.fl').style.opacity='0';ck.visible=true;gg.rotation.y=0;if(!full)cap('🚀 LAUNCH SEQUENCE',1800)});
   const lt=t-4;cam.position.set(ship.position.x,ship.position.y+1.15,ship.position.z-1.2);cam.lookAt(ship.position.x,ship.position.y+.9,ship.position.z-12);
   if(lt>.6&&lt<3.9){const n=3-Math.floor((lt-.6)/1.1);once('c'+n,()=>{cd.textContent=n;SFX.beep(false);cd.animate([{transform:'translate(-50%,-50%) scale(1.6)',opacity:0},{transform:'translate(-50%,-50%) scale(1)',opacity:1}],{duration:260})});shake=(4-n)*.02}
   if(lt>=3.9){once('go',()=>{cd.textContent='GO!';SFX.beep(true);rum=SFX.rumble(2.6);setTimeout(()=>cd.textContent='',600)});const k=lt-3.9;ship.position.z=-k*k*9;ship.position.y=2.2+k*.5;shake=.06;cam.fov=62+cl(k/1.5)*30}
   doors.forEach((d,i)=>{d.position.x=(i?1:-1)*(12.5+e(cl((lt-1.2)/2.5))*24)});flames.forEach(f=>{f.scale.set(1,1+(lt>3?Math.min(3,(lt-3)*2):0)+Math.random()*.3,1)});glowM.color.set(lt>3.9?'#ffffff':TR=='trail_rainbow'?new THREE.Color().setHSL((now/900)%1,1,.6):TR=='trail_glitch'?(Math.random()<.5?'#7dff6a':'#ff3d9a'):(TC||'#7fd8ff'));
   if(ship.position.z<-55)once('warp',()=>{scene=SP;F.querySelector('.fl').animate([{opacity:1},{opacity:0}],{duration:500});SFX.whoosh();cap('✨ WARP SPEED ✨',1800)})}
  else{once('warp',()=>{scene=SP;SFX.whoosh()});}
  if(scene===SP){cd.textContent='';const w=Math.max(0,t-7.2);ck.visible=false;cam.fov=Math.max(60,92-w*6);cam.position.set(0,.6,4);cam.lookAt(0,-.6,-60);
   const spd=w<2.4?3+w*5:Math.max(.4,15-(w-2.4)*9),p=streak.geometry.attributes.position.array,len=Math.min(30,spd*2.2);for(let i=0;i<N;i++){let z=p[i*6+2]+spd;if(z>10)z-=600;p[i*6+2]=z;p[i*6+5]=z-len}streak.geometry.attributes.position.needsUpdate=true;streak.material.opacity=Math.min(.9,.3+spd/10);hearts.forEach(h=>{h.position.z+=spd*.8;if(h.position.z>5)h.position.z-=300});if(TR=='trail_glitch')streak.position.x=Math.random()<.08?(Math.random()-.5)*3:0;
   planet.position.z=-420+cl((w-1.2)/3.4)**1.3*330;atm.position.copy(planet.position);ring.position.copy(planet.position);planet.rotation.y+=.002;shake=spd>8?.03:0;
   if(w>2.4)once('arr',()=>cap('🌍 WELCOME TO INDEX.GAMES',2200));if(w>5)once('end',()=>{SFX.coin();done()})}
  cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake;cam.updateProjectionMatrix();ren.render(scene,cam)}
 requestAnimationFrame(loop)}

/* ---------- 🚪 shut down & move (one-time code) ---------- */
const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode=()=>{const r=new Uint8Array(20);crypto.getRandomValues(r);return[...r].map(x=>ABC[x%32]).join('')};
const showCode=c=>'MOVE-'+c.match(/.{4}/g).join('-');
const normCode=v=>{let c=String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.startsWith('MOVE')&&c.length==24)c=c.slice(4);return c};
const rid=n=>{const r=new Uint8Array(n);crypto.getRandomValues(r);return[...r].map(x=>'abcdefghijklmnopqrstuvwxyz0123456789'[x%36]).join('')};
const B=v=>({booleanValue:!!v});
const anonCommit=async writes=>{const r=await fetch(FS+':commit?key='+KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({writes})});if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error((j.error&&j.error.message)||('HTTP '+r.status))}};
function modal(html){addCss();const m=document.createElement('div');m.id='amv';m.innerHTML='<div class="box">'+html+'</div>';document.body.append(m);return m}
async function shutdownUI(){
 const pid=L.g('ra_pid'),me=A?A.n:(L.g('ra_cnick')||L.g('ra_gname')||'Player');
 const m=modal(`<h3>🚪 Shut down & move</h3><p>This <b>closes this player FOREVER</b> and packs <b>everything</b> (⚡ index-points, names, Gary clicks, high scores, 3D Land ban, settings) into a move box.</p>
 <p>You get <b>ONE code, shown ONE time</b>. Use it on another device or account to get everything back. <b>Lose the code = lose it all.</b> Nobody can bring it back, not even the admin.</p>
 <label>Type <b>SHUT DOWN</b> to confirm</label><input id="amvc" autocomplete="off"><div class="er"></div><div class="row"><button class="no">Cancel</button><button class="yes" disabled>🚪 Shut down</button></div>`);
 const inp=m.querySelector('#amvc'),yes=m.querySelector('.yes'),er=m.querySelector('.er');inp.oninput=()=>yes.disabled=inp.value.trim().toUpperCase()!='SHUT DOWN';m.querySelector('.no').onclick=()=>m.remove();setTimeout(()=>inp.focus(),50);
 yes.onclick=async()=>{yes.disabled=true;yes.textContent='⏳ Packing…';er.textContent='';
  try{if(A)await push(true);const code=newCode(),ls=JSON.stringify(snap());let pd=null;if(pid)try{pd=await fsGet('players/'+pid)}catch(e){}
   if(pd&&pd.x)throw new Error('This player was already shut down');
   const f=pd?pid:'',n=String((pd&&pd.n)||me||'Player').slice(0,16)||'Player';
   const W=[{update:{name:DOCP+'moves/'+code,fields:{f:S(f),n:S(n),p:I(pd?pd.p||0:0),ph:B(pd&&pd.ph),sk:I(pd?pd.sk||0:0),ls:S(ls),t:I(Date.now()),u:B(false)}},currentDocument:{exists:false}}];
   if(pd)W.push({update:{name:DOCP+'players/'+pid,fields:{p:I(0),x:S(code)}},updateMask:{fieldPaths:['p','x']},currentDocument:{exists:true}});
   if(A){const t=await tok();await commit(W,t);try{await commit([{update:{name:DOCP+'accounts/'+A.uid,fields:{ls:S('{}'),x:S('moved'),t:I(Date.now())}},updateMask:{fieldPaths:['ls','x','t']}}],t);await post(AUTH+'delete?key='+KEY,{idToken:t})}catch(e){}}
   else await anonCommit(W);
   wipe();A=null;saveA();L.d('ra_accsync');L.d('ra_guest');SFX.coin();
   m.querySelector('.box').innerHTML=`<h3>📝 YOUR MOVE CODE</h3><p>Write this down <b>right now</b>. It will <b>never</b> be shown again.</p><div class="code"></div><div class="row"><button class="cp">📋 Copy</button></div><label class="ck"><input type="checkbox"> I wrote it down somewhere safe</label><div class="row"><button class="yes" disabled>Done</button></div>`;
   m.querySelector('.code').textContent=showCode(code);m.querySelector('.cp').onclick=e=>{navigator.clipboard&&navigator.clipboard.writeText(showCode(code));e.target.textContent='✅ Copied'};
   const ck=m.querySelector('.ck input'),dn=m.querySelector('.yes');ck.onchange=()=>dn.disabled=!ck.checked;dn.onclick=()=>{try{sessionStorage.removeItem('ra_intro')}catch(e){}location.reload()}}
  catch(e){er.textContent='😵 '+(e.message||e)+' (nothing was changed)';SFX.err();yes.disabled=false;yes.textContent='🚪 Shut down'}}}
async function redeemUI(){
 const m=modal(`<h3>📥 Use a move code</h3><p>Type the code you got when you shut down a player.</p><input id="amvi" placeholder="MOVE-XXXX-XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false"><div class="er"></div><div class="pv"></div><div class="row"><button class="no">Cancel</button><button class="yes">🔎 Check code</button></div>`);
 const inp=m.querySelector('#amvi'),yes=m.querySelector('.yes'),er=m.querySelector('.er'),pv=m.querySelector('.pv');m.querySelector('.no').onclick=()=>m.remove();setTimeout(()=>inp.focus(),50);let box=null,code='';
 yes.onclick=async()=>{er.textContent='';
  if(!box){if(/^\s*gary\s*$/i.test(inp.value)){er.textContent='🐔 That\'s not a code, that\'s my NAME. bawk.';SFX.beep();return}code=normCode(inp.value);if(!/^[A-Z2-9]{20}$/.test(code)){er.textContent='❌ That doesn\'t look like a move code';SFX.err();return}
   yes.disabled=true;try{box=await fsGet('moves/'+code)}catch(e){box=null}yes.disabled=false;
   if(!box){er.textContent='❌ Code not found, or it was already used';SFX.err();return}
   let o={};try{o=JSON.parse(box.ls||'{}')}catch(e){}const hs=Object.keys(o).filter(k=>/best|hi|score/i.test(k)).length,gc=!!o.ra_gid,ban=!!o.ra_landid;
   pv.innerHTML=`<div class="mvc"><b></b><span>⚡ ${box.p||0} index-points${box.sk?' · 🎟️ '+box.sk+' skip':''}${box.ph?' · 📸 photo pass':''}</span><span>${['🏆 '+hs+' high score'+(hs==1?'':'s'),gc&&'🐔 Gary clicks',ban&&'🏡 3D Land profile'].filter(Boolean).join(' · ')}</span></div>`+(A||Object.keys(snap()).length>2?`<p class="warn">⚠️ This <b>replaces</b> what's on ${A?'your account <b>'+A.n+'</b>':'this device'} right now.</p>`:'');
   pv.querySelector('b').textContent='👤 '+box.n;inp.disabled=true;yes.textContent='✅ Move it here!';SFX.beep();return}
  yes.disabled=true;yes.textContent='⏳ Moving…';
  try{const np=rid(20);await anonCommit([{update:{name:DOCP+'players/'+np,fields:{n:S(box.n||'Player'),p:I(box.p||0),ph:B(box.ph),sk:I(box.sk||0),lc:I(0),lg:S(''),mv:S(code)}},currentDocument:{exists:false}},
    {update:{name:DOCP+'moves/'+code,fields:{u:S(np),ls:S('')}},updateMask:{fieldPaths:['u','ls']},currentDocument:{exists:true}}]);
   let o={};try{o=JSON.parse(box.ls||'{}')}catch(e){}o.ra_pid=np;applySnap(o);if(A)await push(true);L.s('ra_guest','1');SFX.ok();
   m.querySelector('.box').innerHTML='<div class="bx">📦✨</div><h3>🎉 MOVED!</h3><p>Welcome back, <b></b>! Everything is here now. The code is burned 🔥 and can never be used again.</p><div class="row"><button class="yes">▶ Let\'s go</button></div>';m.querySelector('b').textContent=box.n;
   m.querySelector('.yes').onclick=()=>{try{sessionStorage.setItem('ra_intro','1')}catch(e){}location.reload()}}
  catch(e){er.textContent=/PERMISSION|403/.test(e.message)?'❌ That code was just used, or it doesn\'t match':'😵 '+e.message;SFX.err();yes.disabled=false;yes.textContent='✅ Move it here!'}}}

/* ---------- 🛍️ GARY'S SHOP ---------- */
const SHOP=[
 {id:'ship_gold',c:'ship',n:'Gold Ship',p:5,d:'Solid gold hull. Very shiny. Very rich.'},
 {id:'ship_galaxy',c:'ship',n:'Galaxy Ship',p:8,d:'A whole galaxy painted on your ship.'},
 {id:'ship_lava',c:'ship',n:'Lava Ship',p:8,d:'Glowing hot lava cracks. Do not touch.'},
 {id:'ship_gary',c:'ship',n:'Gary Ship',p:12,d:'Your ship IS Gary. Comb on top, beak in front. 🐔'},
 {id:'trail_hearts',c:'trail',n:'Heart Trail',p:3,d:'Fly through hearts at warp speed.'},
 {id:'trail_fire',c:'trail',n:'Fire Trail',p:4,d:'Orange warp streaks and fire engines.'},
 {id:'trail_rainbow',c:'trail',n:'Rainbow Trail',p:4,d:'Every color at once.'},
 {id:'trail_glitch',c:'trail',n:'Glitch Trail',p:6,d:'Warp speed b̷r̴o̵k̶e̷ reality.'},
 {id:'name_gold',c:'name',n:'Gold Name',p:3,d:'Your name in shining gold.'},
 {id:'name_rainbow',c:'name',n:'Rainbow Name',p:6,d:'Your name cycles through the rainbow.'},
 {id:'name_glitch',c:'name',n:'Glitch Name',p:6,d:'Your name glitches out. Hackerman.'},
 {id:'badge_fire',c:'badge',n:'🔥 Fire Badge',p:2,e:'🔥',d:'A badge next to your name.'},
 {id:'badge_gary',c:'badge',n:'🐔 Gary Badge',p:3,e:'🐔',d:'Show the world you love Gary.'},
 {id:'badge_gem',c:'badge',n:'💎 Gem Badge',p:5,e:'💎',d:'Rare and sparkly.'},
 {id:'badge_crown',c:'badge',n:'👑 Crown Badge',p:8,e:'👑',d:'The royal badge.'},
 {id:'badge_boss',c:'badge',n:'🤖 BOSS Badge',p:0,x:1,e:'🤖',d:'You survived THE BOSS live event. Can not be bought.'},
 {id:'hat_party',c:'hat',n:'Party Hat',p:2,e:'🥳',d:'Gary wears it in Gary Clicker. Party time!'},
 {id:'hat_cowboy',c:'hat',n:'Cowboy Hat',p:4,e:'🤠',d:'Yeehaw, Gary. Shows on the leaderboard too.'},
 {id:'hat_crown',c:'hat',n:'Gary Crown',p:8,e:'👑',d:'King Gary. A real gold crown with gems.'},
 {id:'hat_halo',c:'hat',n:'Halo',p:10,e:'😇',d:'A glowing, spinning halo. Gary is an angel.'},
 {id:'fit_hoodie',c:'fit',n:'Hoodie',p:3,e:'🧥',d:'Comfy hoodie with a hood. Everyone in 3D Land sees it.'},
 {id:'fit_tophat',c:'fit',n:'Top Hat',p:4,e:'🎩',d:'Very fancy. Very tall.'},
 {id:'fit_cape',c:'fit',n:'Cape',p:5,e:'🦸',d:'A hero cape that flaps when you run.'},
 {id:'fit_aura',c:'fit',n:'Aura',p:10,e:'✨',d:'A glowing aura around you. Main character energy.'}];
const CATS=[['ship','🚀 Ships'],['trail','✨ Trails'],['name','💬 Names'],['badge','🏷️ Badges'],['hat','🐔 Gary hats'],['fit','🧍 Outfits']];
const BADGE=Object.fromEntries(SHOP.filter(i=>i.c=='badge').map(i=>[i.id,i.e]));
const IEMO=Object.fromEntries(SHOP.filter(i=>i.e).map(i=>[i.id,i.e]));
const myEq=()=>{try{return JSON.parse(L.g('ra_eq')||'{}')||{}}catch(e){return{}}};
// paint a name with its badge + color effect (used by chat, champions, the chip)
function paintName(el,name,lk){el.textContent='';lk=lk||{};const b=BADGE[lk.badge];if(b){const i=document.createElement('span');i.className='nbdg';i.textContent=b+' ';el.append(i)}
 const n=document.createElement('span');n.textContent=name;if(lk.name)n.className='nm-'+String(lk.name).slice(5);n.dataset.t=name;el.append(n);return el}
const LK=new Map();function looksOf(n){if(!n)return Promise.resolve(null);if(!LK.has(n))LK.set(n,fsGet('looks/'+n).catch(()=>null));return LK.get(n)}
async function syncLooks(eq){if(!A)return;try{const t=await tok(),pid=L.g('ra_pid');if(!pid)return;if(!eq){const pd=await fsGet('players/'+pid);eq=pd&&pd.eq||{}}
 const cur=await fsGet('looks/'+A.n).catch(()=>null)||{};const same=JSON.stringify(Object.entries(cur).sort())==JSON.stringify(Object.entries(eq).sort());if(same&&A.lp==pid)return;
 await commit([{update:{name:DOCP+'accounts/'+A.uid,fields:{pid:S(pid)}},updateMask:{fieldPaths:['pid']}},{update:{name:DOCP+'looks/'+A.n,fields:MAP(eq).mapValue.fields}}],t);A.lp=pid;saveA();LK.set(A.n,Promise.resolve(eq))}catch(e){console.warn('looks',e)}}
const NCSS=`.nm-gold{background:linear-gradient(180deg,#fff6a8,#ffd23f 45%,#c98a00 55%,#ffe680);-webkit-background-clip:text;background-clip:text;color:transparent!important;filter:drop-shadow(0 0 4px #ffcc3388)}
.nm-rainbow{background:linear-gradient(90deg,#ff3d5a,#ffb020,#ffe14d,#7dff6a,#22e4ff,#9d6bff,#ff3d9a,#ff3d5a);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent!important;animation:nmr 2s linear infinite}@keyframes nmr{to{background-position:200% 0}}
.nm-glitch{position:relative;color:#7dff6a!important;text-shadow:2px 0 #ff3d9a,-2px 0 #22e4ff;animation:nmg 1.6s steps(1) infinite}@keyframes nmg{0%,100%{text-shadow:2px 0 #ff3d9a,-2px 0 #22e4ff}20%{text-shadow:-3px 1px #ff3d9a,3px -1px #22e4ff;transform:translateX(1px)}22%{transform:none}60%{text-shadow:1px -1px #ff3d9a,-1px 1px #22e4ff}62%{transform:skewX(-8deg)}64%{transform:none}}
.nbdg{font-style:normal}`;
(()=>{const st=document.createElement('style');st.textContent=NCSS;(document.head||document.documentElement).append(st)})();
function shipSVG(id,c){const g={ship_gold:'url(#sg)',ship_galaxy:'url(#sx)',ship_lava:'url(#sl)',ship_gary:'#fbf8f0'}[id]||c||'#22e4ff';
 return `<svg viewBox="0 0 120 60"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset=".5" stop-color="#ffc21a"/><stop offset="1" stop-color="#8a5a00"/></linearGradient>
 <radialGradient id="sx" cx=".4" cy=".4"><stop offset="0" stop-color="#ff7ad9"/><stop offset=".5" stop-color="#5a2aa8"/><stop offset="1" stop-color="#0b0630"/></radialGradient><linearGradient id="sl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a0d05"/><stop offset=".45" stop-color="#ff5a00"/><stop offset=".55" stop-color="#ffd23f"/><stop offset="1" stop-color="#2a0d05"/></linearGradient></defs>
 <path d="M10 38 L28 30 L28 46Z" fill="#555"/><path d="M22 30 Q60 14 104 36 Q60 52 22 44Z" fill="${g}" stroke="#0006" stroke-width="1.5"/><ellipse cx="72" cy="31" rx="13" ry="6" fill="#9fe8ff" opacity=".8"/>
 ${id=='ship_galaxy'?'<circle cx="40" cy="36" r="1.2" fill="#fff"/><circle cx="55" cy="40" r=".8" fill="#fff"/><circle cx="86" cy="38" r="1" fill="#fff"/><circle cx="48" cy="31" r=".7" fill="#fff"/>':''}
 ${id=='ship_gary'?'<circle cx="58" cy="21" r="4" fill="#e8202e"/><circle cx="64" cy="19" r="4.5" fill="#e8202e"/><circle cx="70" cy="21" r="4" fill="#e8202e"/><path d="M102 33 L114 36 L102 39Z" fill="#ffb020"/><circle cx="92" cy="33" r="2.4" fill="#111"/>':''}
 <path d="M8 36 L22 34 L22 42 L8 40Z" fill="#7fd8ff" opacity=".8"/></svg>`}
const TRAILBG={trail_rainbow:'linear-gradient(90deg,#ff3d5a,#ffb020,#ffe14d,#7dff6a,#22e4ff,#9d6bff)',trail_fire:'linear-gradient(90deg,#ff2a00,#ff8a00,#ffe14d)',trail_hearts:'linear-gradient(90deg,#ff3d9a,#ff8ab0,#ffd0e0)',trail_glitch:'repeating-linear-gradient(90deg,#7dff6a 0 8px,#ff3d9a 8px 14px,#22e4ff 14px 20px)'};
async function shopUI(){addCss();if(document.getElementById('gshop'))return;const pid=L.g('ra_pid');
 const S0=document.createElement('div');S0.id='gshop';S0.innerHTML=`<div class="sbox"><div class="shd"><span class="keeper" title="Gary, shopkeeper">🐔</span><div><h3>GARY'S SHOP</h3><small>Everything is yours forever. Others see your look!</small></div><b class="bal">⚡ …</b><button class="x" aria-label="Close">✕</button></div>
 <div class="you"><span>You:</span> <b class="yn"></b><span class="tag">👀 trying on</span></div><div class="tabs"></div><div class="grid"></div><p class="smsg"></p></div>`;document.body.append(S0);
 const close=()=>S0.remove();S0.querySelector('.x').onclick=close;S0.addEventListener('pointerdown',e=>{if(e.target==S0)close()});
 let me={p:0,own:{},eq:{}},cat='ship',tryOn=null;const msg=t=>S0.querySelector('.smsg').textContent=t;
 const nm=A?A.n:(L.g('ra_cnick')||'Player');
 const draw=()=>{S0.querySelector('.bal').textContent='⚡ '+me.p;const look=Object.assign({},me.eq,tryOn||{});paintName(S0.querySelector('.yn'),nm,look);S0.querySelector('.tag').hidden=!tryOn;
  S0.querySelector('.tabs').replaceChildren(...CATS.map(([k,t])=>{const b=document.createElement('button');b.textContent=t;b.className=k==cat?'on':'';b.onclick=()=>{cat=k;tryOn=null;draw()};return b}));
  S0.querySelector('.grid').replaceChildren(...SHOP.filter(i=>i.c==cat&&(!i.x||me.own[i.id])).map(i=>{const d=document.createElement('div');d.className='it'+(i.soon?' soon':'');const own=me.own[i.id],on=me.eq[i.c]==i.id;
   const pv=i.c=='ship'?shipSVG(i.id,A&&A.c):i.c=='trail'?`<div class="tr" style="background:${TRAILBG[i.id]}"></div>${i.id=='trail_hearts'?'<span class="hz">💗 💖 💗</span>':''}`:i.c=='name'?`<b class="nm-${i.id.slice(5)}" style="font-size:22px">${nm.replace(/[<>&]/g,'')}</b>`:i.c=='badge'?`<span style="font-size:42px">${i.e}</span>`:i.c=='hat'?`<span class="hp"><span style="font-size:40px">🐔</span><span class="hh">${i.e}</span></span>`:`<span class="hp"><span style="font-size:40px">🧍</span><span class="hh f">${i.e}</span></span>`;
   d.innerHTML=`<div class="pv">${pv}</div><b class="in"></b><small></small><button class="b"></button>`;d.querySelector('.in').textContent=i.n;d.querySelector('small').textContent=i.soon?'Coming in the next part of the MEGA UPDATE 👀':i.d;
   const bt=d.querySelector('button');if(i.soon){bt.textContent='Soon™';bt.disabled=true}else if(on){bt.textContent='✅ Wearing · take off';bt.className='b on'}else if(own){bt.textContent='👕 Wear';bt.className='b own'}else{bt.textContent=i.p+' ⚡';bt.disabled=me.p<i.p&&!0;if(me.p<i.p)bt.title='Not enough ⚡ yet'}
   if(!i.soon)d.querySelector('.pv').onclick=()=>{tryOn=tryOn&&tryOn[i.c]==i.id?null:{[i.c]:i.id};draw()};
   bt.onclick=async()=>{if(own){await equip(i.c,on?'':i.id);return}if(bt.dataset.sure!='1'){bt.dataset.sure='1';bt.textContent='Buy for '+i.p+' ⚡?';SFX.beep();setTimeout(()=>{if(bt.isConnected&&bt.dataset.sure=='1'){bt.dataset.sure='';bt.textContent=i.p+' ⚡'}},3000);return}await buy(i)};return d}))};
 const load=async()=>{if(!pid){msg('⚡ Play a game first so you get a player!');return}try{const d=await fsGet('players/'+pid);if(d){me={p:d.p||0,own:d.own||{},eq:d.eq||{}};L.s('ra_eq',JSON.stringify(me.eq))}}catch(e){msg('😵 Shop is offline ('+e.message+'). Your Wi-Fi may block it.')}draw()};
 const pCommit=async(fields,mask)=>{const w=[{update:{name:DOCP+'players/'+pid,fields},updateMask:{fieldPaths:mask},currentDocument:{exists:true}}];await anonCommit(w)};
 async function buy(i){msg('⏳ Buying…');try{const d=await fsGet('players/'+pid);me={p:d.p||0,own:d.own||{},eq:d.eq||{}};if(me.p<i.p)throw new Error('Not enough ⚡');const own=Object.assign({},me.own,{[i.id]:true});
  await pCommit({p:I(me.p-i.p),own:MAP(own),by:S(i.id)},['p','own','by']);me.p-=i.p;me.own=own;SFX.coin();msg('🎉 You got '+i.n+'! Tap 👕 Wear to put it on.');dispatchEvent(new CustomEvent('idx-pts',{detail:me.p}));draw();cash(S0)}
  catch(e){SFX.err();msg('😵 '+(/PERMISSION/.test(e.message)?'The shop said no (not enough ⚡ or already owned)':e.message));load()}}
 async function equip(c,id){msg('⏳ …');try{const eq=Object.assign({},me.eq);if(id)eq[c]=id;else delete eq[c];await pCommit({eq:MAP(eq)},['eq']);me.eq=eq;tryOn=null;L.s('ra_eq',JSON.stringify(eq));SFX.ok();msg(id?'👕 Looking good!':'Took it off.');draw();chipRefresh();syncLooks(eq)}catch(e){SFX.err();msg('😵 '+e.message)}}
 // 🤫
 let typed='';const kk=e=>{if(!S0.isConnected)return removeEventListener('keydown',kk);typed=(typed+e.key).slice(-4).toLowerCase();if(typed=='bawk'){S0.classList.toggle('dance');SFX.ok();msg(S0.classList.contains('dance')?'🐔🕺 THE GARY SHUFFLE 🕺🐔':'')}};addEventListener('keydown',kk);
 S0.querySelector('.keeper').onclick=()=>{const k=S0.querySelector('.keeper');k.animate([{transform:'rotate(0)'},{transform:'rotate(-20deg) scale(1.2)'},{transform:'rotate(15deg)'},{transform:'none'}],{duration:500});SFX.beep();msg(['🐔 Welcome to my shop!','🐔 No refunds. Bawk.','🐔 The Gary Ship is my favorite. Obviously.','🐔 I accept ⚡ only. No worms.'][Math.random()*4|0])};
 draw();load()}
function cash(S0){for(let i=0;i<14;i++){const c=document.createElement('i');c.className='coin';c.textContent='⚡';c.style.left=(10+Math.random()*80)+'%';c.style.animationDelay=(Math.random()*.4)+'s';S0.append(c);setTimeout(()=>c.remove(),1800)}}
function chipRefresh(){const c=document.getElementById('achip');if(c&&A){const n=c.querySelector('.n');n&&paintName(n,A.n,myEq())}}

/* ---------- 👥 FRIENDS + 🟢 online alerts ---------- */
const RDB='https://index-game-50d9c-default-rtdb.firebaseio.com';
async function rj(path,method,body){const t=await tok();const r=await fetch(RDB+(path||'/')+'.json?auth='+t,{method:method||'GET',body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw new Error(r.status==401?'Not allowed':'HTTP '+r.status);return r.json()}
const PAGEG=['land','bean','gary','watch'];
const gameNow=()=>{const f=(location.pathname.split('/').pop()||'').replace('.html','');if(PAGEG.includes(f))return f;try{if(window.parent!==window&&parent.location.hash.slice(1)&&PAGEG.includes(parent.location.hash.slice(1)))return parent.location.hash.slice(1)}catch(e){}
 if(document.body&&document.body.classList.contains('playing'))return(L.g('ra_last')||'hub').replace(/[^a-z0-9]/g,'').slice(0,12)||'hub';return'hub'};
const GNAME={hub:'the hub',land:'3D Land',bean:'Belevultion',gary:'Gary Clicker',watch:'Admin Watch',orb:'Orb Rush',blast:'Upgrade Blaster',noodle:'Noodle Dash',bricks:'Brick Buster',meteor:'Meteor Dodge',match:'Match',quiz:'Quiz',boom:'Boom-Range',pboard:'The Person Board',chat:'Chat',wish:'the Wishlist',bot:'Byte',code:'Code Lab'};
function joinGame(g){try{sessionStorage.setItem('idx_play',g||'hub')}catch(e){}if(window.parent!==window&&parent.__go){parent.__go(PAGEG.includes(g)?g:'index');return}location.href=PAGEG.includes(g)?g+'.html':'index.html?nointro&noauto'+(g&&g!='hub'?'&play='+g:'')}
const FR={list:{},on:{},req:{},last:0};
const isOn=o=>o&&typeof o.t=='number'&&Date.now()-o.t<95000;
async function verified(n,uid){try{const d=await fsGet('names/'+n);return d&&d.u==uid}catch(e){return false}}
// toasts that pop up in ANY game
function ftoast(html,btn,fn,ms){addCss();let W=document.getElementById('ftst');if(!W){W=document.createElement('div');W.id='ftst';document.body.append(W)}const d=document.createElement('div');d.className='ft';d.innerHTML=html;
 if(btn){const b=document.createElement('button');b.textContent=btn;b.onclick=()=>{d.remove();fn()};d.append(b)}const x=document.createElement('button');x.className='fx';x.textContent='✕';x.onclick=()=>d.remove();d.append(x);W.append(d);SFX.beep();setTimeout(()=>{d.classList.add('out');setTimeout(()=>d.remove(),400)},ms||8000)}
function sysNote(title,body,fn){try{if(document.hidden&&'Notification' in window&&Notification.permission=='granted'){const n=new Notification(title,{body,tag:'idx-'+title});n.onclick=()=>{focus();n.close();fn&&fn()}}}catch(e){}}
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function frBeat(){if(!A||document.hidden)return;try{await rj('/fr/on/'+A.uid,'PUT',Object.assign({g:RM.code&&RM.game||gameNow(),t:{'.sv':'timestamp'}},RM.code?{r:RM.code}:{}))}catch(e){}}
async function frPoll(first){if(!A||document.hidden)return;try{const [list,req]=await Promise.all([rj('/fr/list/'+A.uid),rj('/fr/req/'+A.uid)]);FR.list=list||{};FR.req=req||{};
 let prev={};try{prev=JSON.parse(sessionStorage.getItem('fr_on')||'{}')}catch(e){}
 await Promise.all(Object.keys(FR.list).map(async f=>{try{FR.on[f]=await rj('/fr/on/'+f)}catch(e){FR.on[f]=null}}));
 const now={};for(const f in FR.list){const o=FR.on[f];if(isOn(o)){now[f]=o.g;if(!(f in prev)&&!first){const n=FR.list[f].n,g=o.g;ftoast(`🟢 <b>${esc(n)}</b> is online, ${o.r?'in a 🔒 room in':'playing'} ${esc(GNAME[g]||g)}`,'▶ Join',()=>o.r?goRoom(g,o.r):joinGame(g));sysNote('🟢 '+n+' is online','Playing '+(GNAME[g]||g)+' on index.games',()=>joinGame(g))}}}
 sessionStorage.setItem('fr_on',JSON.stringify(now));
 let seen={};try{seen=JSON.parse(L.g('fr_seenreq')||'{}')}catch(e){}for(const f in FR.req){if(seen[f])continue;seen[f]=1;const n=FR.req[f].n;ftoast(`👋 <b>${esc(n)}</b> wants to be friends!`,'👥 Open',friendsUI,12000);sysNote('👋 Friend request',n+' wants to be your friend on index.games',friendsUI)}L.s('fr_seenreq',JSON.stringify(seen));
 const c=document.querySelector('#achip .fon');const k=Object.keys(now).length+Object.keys(FR.req).length;if(c){c.textContent=k||'';c.hidden=!k}}catch(e){}}
async function friendsUI(){if(!A){openSignIn();return}document.getElementById('amv')?.remove();
 const m=modal(`<h3>👥 Friends</h3><div class="fadd"><input id="fin" placeholder="Add a friend by username" autocomplete="off" spellcheck="false" maxlength="16"><button class="yes fgo">➕ Add</button></div><div class="er"></div>
 <div class="frq"></div><div class="fls"><p>Loading…</p></div><div class="row"><button class="no nt">🔔 Browser alerts</button><button class="no cl">Close</button></div>`);
 const er=m.querySelector('.er'),inp=m.querySelector('#fin');m.querySelector('.cl').onclick=()=>m.remove();
 const nt=m.querySelector('.nt');const ntS=()=>{const p=('Notification' in window)?Notification.permission:'denied';nt.textContent=p=='granted'?'🔔 Alerts on':p=='denied'?'🔕 Alerts blocked':'🔔 Turn on browser alerts';nt.disabled=p!='default'};ntS();nt.onclick=async()=>{try{await Notification.requestPermission()}catch(e){}ntS();if(Notification.permission=='granted')new Notification('🔔 index.games alerts on!',{body:'You\'ll hear when friends come online.'})};
 const draw=async()=>{await frPoll(true);if(!m.isConnected)return;const rq=m.querySelector('.frq');rq.innerHTML='';
  for(const f in FR.req){const n=FR.req[f].n,d=document.createElement('div');d.className='fi rq';d.innerHTML=`<span>👋 <b></b> wants to be friends</span><button class="yes">✅</button><button class="no">✕</button>`;d.querySelector('b').textContent=n;rq.append(d);
   d.querySelector('.yes').onclick=async()=>{er.textContent='';if(!await verified(n,f)){er.textContent='⚠️ That request has a fake name. Declined.';await rj('/fr/req/'+A.uid+'/'+f,'DELETE');return draw()}
    try{await rj('','PATCH',{['fr/list/'+A.uid+'/'+f]:{n},['fr/list/'+f+'/'+A.uid]:{n:A.n},['fr/req/'+A.uid+'/'+f]:null});SFX.coin();draw()}catch(e){er.textContent='😵 '+e.message}};
   d.querySelector('.no').onclick=async()=>{await rj('/fr/req/'+A.uid+'/'+f,'DELETE').catch(()=>{});draw()}}
  const ls=m.querySelector('.fls');const ids=Object.keys(FR.list).sort((a,b)=>(isOn(FR.on[b])-isOn(FR.on[a]))||FR.list[a].n.localeCompare(FR.list[b].n));
  ls.innerHTML=ids.length?'':'<p>No friends yet. Add someone by their username! 🤝</p>';
  for(const f of ids){const n=FR.list[f].n,o=FR.on[f],on=isOn(o),d=document.createElement('div');d.className='fi'+(on?' on':'');d.innerHTML=`<span class="dot"></span><span class="fn"><b></b><small></small></span>${on?'<button class="yes j">▶ Join</button>':''}<button class="no rm" title="Remove friend">✕</button>`;
   const b=d.querySelector('b');b.textContent=n;looksOf(n).then(lk=>lk&&paintName(b,n,lk));d.querySelector('small').textContent=on?(o.r?'🔒 in a room in ':'🟢 playing ')+(GNAME[o.g]||o.g):'⚫ offline';ls.append(d);
   if(on)d.querySelector('.j').onclick=()=>o.r?goRoom(o.g,o.r):joinGame(o.g);
   d.querySelector('.rm').onclick=async e=>{const bt=e.target;if(bt.dataset.s!='1'){bt.dataset.s='1';bt.textContent='Remove?';return}await rj('','PATCH',{['fr/list/'+A.uid+'/'+f]:null,['fr/list/'+f+'/'+A.uid]:null}).catch(()=>{});draw()}}};
 const add=async()=>{er.textContent='';const n=inp.value.trim().toLowerCase();if(!/^[a-z0-9_]{3,16}$/.test(n)){er.textContent='❌ Usernames are 3–16 letters, numbers or _';return}if(n==A.n){er.textContent='🤨 You can\'t friend yourself (nice try)';return}
  if(n=='gary'){er.textContent='🐔 Gary is already everyone\'s friend.';SFX.beep();return}
  let d=null;try{d=await fsGet('names/'+n)}catch(e){}if(!d||!d.u){er.textContent='🔎 No player called "'+n+'"';SFX.err();return}if(FR.list[d.u]){er.textContent='✅ You\'re already friends!';return}
  try{if(FR.req[d.u]){await rj('','PATCH',{['fr/list/'+A.uid+'/'+d.u]:{n},['fr/list/'+d.u+'/'+A.uid]:{n:A.n},['fr/req/'+A.uid+'/'+d.u]:null});er.textContent='🎉 You and '+n+' are friends now!'}
   else{await rj('/fr/req/'+d.u+'/'+A.uid,'PUT',{n:A.n,t:{'.sv':'timestamp'}});er.textContent='📨 Request sent to '+n+'! They have to accept.'}SFX.ok();inp.value='';draw()}catch(e){er.textContent='😵 '+e.message;SFX.err()}};
 m.querySelector('.fgo').onclick=add;inp.onkeydown=e=>{if(e.key=='Enter')add()};draw()}
function frStart(){if(!A||window.__frOn)return;window.__frOn=1;frBeat();setTimeout(()=>frPoll(true),1500);setInterval(frBeat,30000);setInterval(()=>frPoll(false),20000);
 let lastG=gameNow();setInterval(()=>{const g=gameNow();if(g!=lastG){lastG=g;frBeat()}},4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){frBeat();frPoll(false)}})}

/* ---------- 🔒 PRIVATE ROOMS ---------- */
const ROOMRX=/^[A-Z]{4}-[0-9]{2}$/,SV={'.sv':'timestamp'};
const RM={code:null,game:null,meta:null,p:{},k:{},slot:null,subs:new Set(),off:0};
async function rget(path){const r=await fetch(RDB+path+'.json');if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}
const rnow=()=>Date.now()+RM.off;
function roomFromUrl(){let c=null;try{c=new URLSearchParams(location.search).get('room')}catch(e){}try{const x=sessionStorage.getItem('idx_room');if(x){sessionStorage.removeItem('idx_room');c=c||x}}catch(e){}c=c&&c.toUpperCase();return c&&ROOMRX.test(c)?c:null}
function newRoomCode(){const L4='ABCDEFGHJKLMNPQRSTUVWXYZ',r=new Uint8Array(6);crypto.getRandomValues(r);return[...r.slice(0,4)].map(x=>L4[x%24]).join('')+'-'+String(r[4]%10)+String(r[5]%10)}
function goRoom(game,code){if(code)try{sessionStorage.setItem('idx_room',code)}catch(e){}try{sessionStorage.setItem('idx_play',game)}catch(e){}
 if(window.parent!==window&&parent.__go){parent.__go(PAGEG.includes(game)?game:'index');return}
 location.href=(PAGEG.includes(game)?game+'.html?':'index.html?nointro&noauto&play='+game+'&')+(code?'room='+code:'')}
const activeP=()=>Object.entries(RM.p||{}).filter(([u,v])=>v&&typeof v.t=='number'&&rnow()-v.t<120000);
async function roomJoin(code,game){const meta=await rget('/rooms/'+code+'/meta');if(!meta)throw new Error('No room with code '+code+' 🔎');
 if(meta.g!==game)return{wrong:meta.g};if(await rget('/rooms/'+code+'/k/'+A.uid))throw new Error('👢 You were kicked from this room');
 const [sl,pp]=await Promise.all([rget('/rooms/'+code+'/s'),rget('/rooms/'+code+'/p')]);const S0=sl||{},P0=pp||{};
 let mine=Object.keys(S0).find(i=>S0[i]==A.uid);const free=i=>!S0[i]||S0[i]==A.uid||!P0[S0[i]]||Date.now()-(P0[S0[i]].t||0)>150000;
 const order=mine!=null?[mine]:[...Array(meta.max).keys()].map(String).filter(free);
 for(const i of order){try{const up={['rooms/'+code+'/s/'+i]:A.uid,['rooms/'+code+'/p/'+A.uid]:{n:A.n,s:i,t:SV}};if(mine==null&&P0[A.uid]&&P0[A.uid].s!==i)up['rooms/'+code+'/s/'+P0[A.uid].s]=null;await rj('','PATCH',up);return{slot:i,meta}}catch(e){}}
 throw new Error('😬 This room is full ('+meta.max+'/'+meta.max+')')}
async function roomPoll(){if(!RM.code)return;try{const [meta,p,k]=await Promise.all(['meta','p','k'].map(x=>rget('/rooms/'+RM.code+'/'+x)));
 RM.meta=meta;RM.p=p||{};RM.k=k||{};
 if(RM.k[A.uid]){kickedOut();return}
 if(!RM.p[A.uid]){try{const j=await roomJoin(RM.code,RM.game);RM.slot=j.slot}catch(e){roomEnd('😵 Lost your spot in the room: '+e.message);return}}
 // host left? the first player in line takes over 👑
 const act=activeP().sort((a,b)=>+a[1].s - +b[1].s);if(meta&&!act.find(([u])=>u==meta.h)&&act[0]&&act[0][0]==A.uid){try{await rj('/rooms/'+RM.code+'/meta','PUT',{h:A.uid,g:meta.g,max:meta.max,t:SV,n:A.n});ftoast('👑 The host left, so <b>you</b> are the host now!')}catch(e){}}
 RM.subs.forEach(f=>{try{f()}catch(e){}});rbarDraw()}catch(e){}}
async function roomBeat(){if(!RM.code)return;try{const t0=Date.now(),st=await rj('/rooms/'+RM.code+'/p/'+A.uid+'/t','PUT',SV);if(typeof st=='number')RM.off=st-(t0+Date.now())/2;if(RM.meta&&RM.meta.h==A.uid)await rj('/rooms/'+RM.code+'/meta/t','PUT',SV)}catch(e){}}
function kickedOut(){const c=RM.code;roomEnd();const m=modal('<h3>👢 Kicked!</h3><p>The host removed you from room <b></b>. You can\'t come back to that room.</p><div class="row"><button class="yes">OK</button></div>');m.querySelector('b').textContent=c;m.querySelector('.yes').onclick=()=>goRoom(RM.game,null)}
function roomEnd(msg){RM.code=null;document.getElementById('rbar')?.remove();if(msg)ftoast(msg)}
async function roomLeave(){const c=RM.code;if(!c)return;try{await rj('','PATCH',{['rooms/'+c+'/s/'+RM.slot]:null,['rooms/'+c+'/p/'+A.uid]:null})}catch(e){}roomEnd();goRoom(RM.game,null)}
async function roomKick(uid){const c=RM.code,v=RM.p[uid];if(!c||!v)return;const up={['rooms/'+c+'/k/'+uid]:true,['rooms/'+c+'/p/'+uid]:null,['rooms/'+c+'/s/'+v.s]:null,['rooms/'+c+'/d/land/live/p/'+uid]:null};
 try{await rj('','PATCH',up);SFX.ok();ftoast('👢 Kicked '+esc(v.n));roomPoll()}catch(e){ftoast('😵 Kick failed: '+esc(e.message))}}
async function roomMax(n){try{await rj('/rooms/'+RM.code+'/meta','PUT',{h:A.uid,g:RM.meta.g,max:n,t:SV,n:A.n});roomPoll()}catch(e){ftoast('😵 '+esc(e.message))}}
function rbarDraw(){if(!RM.code)return;addCss();let B=document.getElementById('rbar');const open=B&&B.classList.contains('open');if(!B){B=document.createElement('div');B.id='rbar';document.body.append(B)}
 const act=activeP().sort((a,b)=>+a[1].s - +b[1].s),me=A.uid,host=RM.meta&&RM.meta.h,max=RM.meta?RM.meta.max:'?';
 B.innerHTML=`<div class="rt"><b>🔒 ROOM <span class="rc"></span></b><span>👥 ${act.length}/${max}</span><button class="cp" title="Copy code">📋</button><button class="pl">Players ▾</button><button class="lv">🚪 Leave</button></div><div class="rl"></div>`;
 B.querySelector('.rc').textContent=RM.code;if(open)B.classList.add('open');
 B.querySelector('.cp').onclick=e=>{navigator.clipboard&&navigator.clipboard.writeText(RM.code);e.target.textContent='✅'};B.querySelector('.pl').onclick=()=>B.classList.toggle('open');B.querySelector('.lv').onclick=roomLeave;
 B.querySelector('.rt b').onclick=()=>{RM.lc=(RM.lc||0)+1;if(RM.lc%5==0){B.animate([{transform:'translateX(-50%) rotate(0)'},{transform:'translateX(-50%) rotate(360deg)'}],{duration:900,easing:'ease-in-out'});ftoast('🐔 Gary has inspected this room. Verdict: bawk-tastic ✨')}};
 const L2=B.querySelector('.rl');for(const [u,v] of act){const d=document.createElement('div');d.className='rp';d.innerHTML=`<span></span>${host==me&&u!=me?'<button class="kk">👢 Kick</button>':''}`;d.querySelector('span').textContent=(u==host?'👑 ':'')+v.n+(u==me?' (you)':'');if(host==me&&u!=me){const kb=d.querySelector('.kk');if(RM.ks==u&&Date.now()-RM.kt<4000)kb.textContent='Sure? 👢';kb.onclick=()=>{if(RM.ks==u&&Date.now()-RM.kt<4000){RM.ks=null;roomKick(u)}else{RM.ks=u;RM.kt=Date.now();kb.textContent='Sure? 👢'}}}L2.append(d)}
 if(host==me){const d=document.createElement('div');d.className='rp mx';d.innerHTML='<span>Max players</span><select></select>';const sel=d.querySelector('select');for(let i=2;i<=12;i++){const o=document.createElement('option');o.value=o.textContent=i;if(i==max)o.selected=true;sel.append(o)}sel.onchange=()=>roomMax(+sel.value);L2.append(d)}}
// called by a game when it starts: are we in a room? → join it
async function roomEnter(game){const code=roomFromUrl();if(!code)return null;RM.game=game;
 if(!A){ftoast('🔒 Private rooms need an account. Sign in on the hub first!');return null}
 try{const j=await roomJoin(code,game);if(j.wrong){ftoast('🔒 Room '+code+' is for '+esc(GNAME[j.wrong]||j.wrong)+'. Taking you there…');setTimeout(()=>goRoom(j.wrong,code),1200);return null}
  RM.code=code;RM.slot=j.slot;RM.meta=j.meta;try{const u=new URL(location.href);if(u.protocol.startsWith('http')&&u.searchParams.get('room')!==code){u.searchParams.set('room',code);history.replaceState(null,'',u.href)}}catch(e){}
  await roomBeat();await roomPoll();setInterval(roomPoll,3500);setInterval(roomBeat,25000);addEventListener('pagehide',()=>{});frBeat();
  return{code,uid:A.uid,base:'rooms/'+code+'/d/'+game,tok:()=>tok(),isHost:()=>RM.meta&&RM.meta.h==A.uid,players:()=>Object.fromEntries(activeP()),on:f=>RM.subs.add(f),now:rnow}}
 catch(e){ftoast('🔒 '+esc(e.message));return null}}
// lobby: create / join with code / join a friend's room
function roomsUI(game){if(!A){const m=modal('<h3>🔒 Private rooms</h3><p>Rooms need a (free) account, so the host can kick people for real.</p><div class="row"><button class="no">Close</button><button class="yes">🧑‍🚀 Sign in</button></div>');m.querySelector('.no').onclick=()=>m.remove();m.querySelector('.yes').onclick=()=>{m.remove();if(document.getElementById('ulb'))openSignIn();else location.href='index.html'};return}
 const m=modal(`<h3>🔒 Private room · ${esc(GNAME[game]||game)}</h3><p>Only people with the code (or your friends) can join.</p>
 <label>Make a room</label><div class="fadd"><select class="mx"></select><button class="yes mk">✨ Create room</button></div>
 <label>Join with a code</label><div class="fadd"><input class="ci" placeholder="GARY-42" maxlength="7" autocomplete="off" spellcheck="false"><button class="yes jn">▶ Join</button></div>
 <div class="er"></div><div class="fls frr"></div><div class="row"><button class="no">Close</button></div>`);
 const sel=m.querySelector('.mx');for(let i=2;i<=12;i++){const o=document.createElement('option');o.value=i;o.textContent='👥 max '+i;if(i==6)o.selected=true;sel.append(o)}
 const er=m.querySelector('.er');m.querySelector('.no').onclick=()=>m.remove();
 m.querySelector('.mk').onclick=async e=>{e.target.disabled=true;er.textContent='⏳ Making your room…';for(let t=0;t<4;t++){const code=newRoomCode();try{await rj('/rooms/'+code,'PUT',{meta:{h:A.uid,g:game,max:+sel.value,t:SV,n:A.n},s:{'0':A.uid},p:{[A.uid]:{n:A.n,s:'0',t:SV}}});SFX.coin();goRoom(game,code);return}catch(x){}}er.textContent='😵 Could not make a room. Your Wi-Fi may block online play.';e.target.disabled=false};
 const ci=m.querySelector('.ci');ci.oninput=()=>{let v=ci.value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(v.length>4)v=v.slice(0,4)+'-'+v.slice(4,6);ci.value=v};
 const jn=async()=>{const c=ci.value.trim().toUpperCase();if(!ROOMRX.test(c)){er.textContent='❌ Codes look like GARY-42';return}if(c=='GARY-00'){er.textContent='🐔 That\'s Gary\'s private room. Members only. (Gary is the only member.)';SFX.beep();return}er.textContent='⏳';try{const mt=await rget('/rooms/'+c+'/meta');if(!mt){er.textContent='🔎 No room with that code';return}goRoom(mt.g,c)}catch(x){er.textContent='😵 '+x.message}};
 m.querySelector('.jn').onclick=jn;ci.onkeydown=e=>{if(e.key=='Enter')jn()};
 (async()=>{await frPoll(true);const L2=m.querySelector('.frr');const rs=Object.keys(FR.list).filter(f=>isOn(FR.on[f])&&FR.on[f].r);if(!rs.length)return;L2.innerHTML='<label>Friends in rooms</label>';
  for(const f of rs){const o=FR.on[f],d=document.createElement('div');d.className='fi on';d.innerHTML='<span class="dot"></span><span class="fn"><b></b><small></small></span><button class="yes">▶ Join</button>';d.querySelector('b').textContent=FR.list[f].n;d.querySelector('small').textContent='🔒 room in '+(GNAME[o.g]||o.g);d.querySelector('button').onclick=()=>goRoom(o.g,o.r);L2.append(d)}})()}

/* ---------- 🎬 watch cutscenes again ---------- */
function replayUI(){const ev=window.EV10K,ok10=ev&&(ev.happened||L.g('ra_adm'));
 const m=modal(`<h3>🎬 Watch a cutscene again</h3><div class="rp"><button data-c="l">🚀<b>Launch into index.games</b><span>The spaceship ride from sign-in</span></button><button data-c="g" ${ok10?'':'disabled'}>🐔<b>Gary 10K</b><span>${ok10?'The big 10,000-click party':'🔒 Unlocks when Gary hits 10,000 clicks'}</span></button></div><div class="row"><button class="no">Close</button></div>`);
 m.querySelector('.no').onclick=()=>m.remove();
 m.querySelector('[data-c=l]').onclick=()=>{m.remove();SFX.whoosh();launch(true,null)};
 m.querySelector('[data-c=g]').onclick=()=>{m.remove();ev.play({preview:1})}}

/* ---------- 👤 account chip ---------- */
function chip(){if(document.getElementById('achip'))return;addCss();const c=document.createElement('button');c.id='achip';
 if(A){c.innerHTML='<span class="a"></span><span class="n"></span>';c.querySelector('.a').textContent=A.e||'🧑‍🚀';c.querySelector('.a').style.cssText=`color:${A.c||'#22e4ff'};background:${A.c||'#22e4ff'}33;border:2px solid ${A.c||'#22e4ff'}`;paintName(c.querySelector('.n'),A.n,myEq());const fb=document.createElement('span');fb.className='fon';fb.hidden=true;c.append(fb)}
 else c.innerHTML='<span class="a" style="color:#9fb3ff;background:#ffffff14">👻</span><span>Sign in</span>';
 c.onclick=()=>{if(!A){openSignIn();return}let m=document.getElementById('amenu');if(m){m.remove();return}m=document.createElement('div');m.id='amenu';
  m.innerHTML='<div class="s">Signed in as <b></b></div><div class="s pts">⚡ …</div><button data-a="s">🔄 Sync now</button><button data-a="fr">👥 Friends</button><button data-a="shop">🛍️ Gary&#39;s Shop</button><button data-a="c">🎬 Watch cutscenes again</button><button data-a="r">📥 Use a move code</button><button data-a="m">🚪 Shut down &amp; move</button><button data-a="o">👋 Log out</button>';m.querySelector('b').textContent=A.n;document.body.append(m);
  const pid=L.g('ra_pid');if(pid)fsGet('players/'+pid).then(d=>{m.querySelector('.pts').textContent='⚡ '+(d&&d.p||0)+' index-points'}).catch(()=>{});else m.querySelector('.pts').textContent='⚡ 0 index-points';
  m.onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.a=='s'){b.textContent='⏳ Syncing…';await push(true);b.textContent='✅ Synced!'}if(b.dataset.a=='fr'){m.remove();friendsUI()}if(b.dataset.a=='shop'){m.remove();shopUI()}if(b.dataset.a=='c'){m.remove();replayUI()}if(b.dataset.a=='m'){m.remove();shutdownUI()}if(b.dataset.a=='r'){m.remove();redeemUI()}if(b.dataset.a=='o'&&confirm('Log out? This device goes back to a fresh guest. Your stuff stays safe in your account.'))logout()}};
 document.body.append(c)}
document.addEventListener('pointerdown',e=>{const m=document.getElementById('amenu');if(m&&!e.target.closest('#amenu,#achip'))m.remove()});

/* ---------- start ---------- */
window.idxRooms={enter:roomEnter,lobby:roomsUI,code:()=>RM.code};
window.indexAccount={get:()=>A&&{n:A.n,e:A.e,c:A.c},open:openSignIn,logout,sync:()=>push(true),shutdown:shutdownUI,replay:replayUI,shop:shopUI,rooms:roomsUI,friends:friendsUI,eq:myEq,emo:IEMO,paintName,looksOf,token:()=>tok(),redeem:redeemUI,_launch:launch};
function boot(){if(!document.getElementById('ulb'))return;chip();if(A){setTimeout(()=>syncLooks(),3000);pullIfNewer().then(ch=>{if(ch){try{sessionStorage.setItem('ra_intro','1')}catch(e){}location.reload()}else push()});return}
 if(L.g('ra_guest')=='1'||/noauto|nointro/.test(location.search))return;
 const I=document.getElementById('intro');if(I&&!I.hidden){addEventListener('idx-intro-done',()=>setTimeout(openSignIn,200),{once:true})}else setTimeout(openSignIn,400)}
if(document.readyState=='loading')addEventListener('DOMContentLoaded',()=>setTimeout(boot,50));else setTimeout(boot,50);
setTimeout(()=>{try{frStart()}catch(e){}},2500);
})();
