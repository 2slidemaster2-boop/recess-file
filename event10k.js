/* 🎬 GARY 10K EVENT — pauses every index.games page and plays a cutscene when Gary hits 10,000 clicks.
   Loaded as a classic <script> in <head> of every page, BEFORE the page's own scripts. */
/* 📦 where the 3D engine can load from: this site first, then backup servers */
window.THREE_SRC=[...(window.__THREE_BLOB?[window.__THREE_BLOB]:[]),new URL('vendor/three.min.js',document.baseURI||location.href).href,'https://cdn.jsdelivr.net/gh/2slidemaster2-boop/recess-file@main/vendor/three.min.js','https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'];
/* status box while the 3D engine loads, so a stuck download is visible */
window.__3d={step:'starting',ok:false,crash:null};
const _3box=m=>{let b=document.getElementById('ld3');if(!m){if(b)b.remove();return}if(!b){b=document.createElement('div');b.id='ld3';b.style.cssText='position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147482500;background:#16101fee;color:#fff;font:700 14px/1.4 system-ui;padding:10px 16px;border-radius:12px;border:2px solid #22e4ff;max-width:92vw;text-align:center';(document.body||document.documentElement).append(b)}b.textContent=m};
const _imp=(u,ms)=>Promise.race([import(u),new Promise((_,r)=>setTimeout(()=>r(new Error('timed out after '+ms/1000+'s')),ms))]);
window.loadThree=async()=>{let err;const L=window.THREE_SRC;for(let i=0;i<L.length;i++){const u=L[i],host=new URL(u).host;window.__3d.step='engine from '+host;const sl=setTimeout(()=>_3box('⏳ Loading 3D engine from server '+(i+1)+'/'+L.length+' ('+host+')…'),2500);
  try{const m=await _imp(u,i==0?15000:20000);clearTimeout(sl);_3box('');if(i)console.info('3D engine loaded from backup:',u);window.__3d.step='engine loaded';return m}catch(e){clearTimeout(sl);err=e;console.warn('3D engine server',i+1,'failed:',e&&e.message)}}
 _3box('');window.__3d.step='engine blocked';const b=document.createElement('div');b.textContent='😵 The 3D engine is blocked on this network (all 3 servers). Try mobile data or another Wi-Fi.';b.style.cssText='position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483001;background:#c0182a;color:#fff;font:800 15px system-ui;padding:12px 18px;border-radius:12px;max-width:92vw;text-align:center';(document.body||document.documentElement).append(b);throw err};
/* any crash in a 3D page gets shown instead of silently dead buttons */
if(/land|bean|gary/.test(location.pathname)){const show=m=>{if(window.__3d.ok||document.getElementById('crash3'))return;window.__3d.crash=m;const d=document.createElement('div');d.id='crash3';d.style.cssText='position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483001;background:#c0182a;color:#fff;font:700 14px/1.4 system-ui;padding:12px 16px;border-radius:12px;max-width:92vw;text-align:center';d.textContent='😵 The game crashed while starting: '+String(m).slice(0,140)+' — screenshot this and send it to Isaiah 📸';(document.body||document.documentElement).append(d)};
 addEventListener('error',e=>show(e.message||'script error'));addEventListener('unhandledrejection',e=>show(e.reason&&e.reason.message||e.reason));
 addEventListener('load',()=>setTimeout(()=>{if(!window.__3d.ok&&!window.__3d.crash&&!/blocked/.test(window.__3d.step))show('still stuck at step "'+window.__3d.step+'" after 45s')},45000))}
(function(){
'use strict';
const DB='https://index-game-50d9c-default-rtdb.firebaseio.com',FSU='https://firestore.googleapis.com/v1/projects/index-game-50d9c/databases/(default)/documents',KEY='AIzaSyB1_akTmDfQE5pxazuamTBdXQvuNdvJvbE',GOAL=10000,START=20000,WINDOW=7*864e5;
const ls={g(k){try{return localStorage.getItem(k)}catch(e){return null}},s(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const isArt=!!(window.claude&&claude.use);

/* ---------- 🐢 Chromebook mode: smaller render + no shadows on weak devices, and drop resolution if frames get slow ---------- */
window.idxLow=/CrOS/.test(navigator.userAgent)||(navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||8)<=4;
window.idxAutoRes=function(ren){let max=Math.min(window.idxLow?1:1.5,devicePixelRatio||1),pr=max,last=0,sum=0,n=0;ren.setPixelRatio(pr);
 return now=>{if(last){sum+=Math.min(200,now-last);n++}last=now;if(n>=24){const a=sum/n;sum=n=0;if(a>24&&pr>.5){pr=Math.max(.5,pr-.2);ren.setPixelRatio(pr)}else if(a<15&&pr<max){pr=Math.min(max,pr+.1);ren.setPixelRatio(pr)}}}};
/* ---------- ⏸ global pause: freeze requestAnimationFrame + performance.now for the page's games ---------- */
const oR=window.requestAnimationFrame.bind(window),oN=performance.now.bind(performance);
let P=false,off=0,pAt=0,Q=[],nid=1;const live=new Map();
performance.now=()=>(P?pAt:oN())-off;
window.requestAnimationFrame=cb=>{const id=nid++;live.set(id,cb);oR(ts=>{if(!live.has(id))return;if(P){Q.push(id);return}live.delete(id);cb(ts-off)});return id};
window.cancelAnimationFrame=id=>{live.delete(id)};
let muted=[];
function pause(){if(P)return;P=true;pAt=oN();try{document.exitPointerLock&&document.exitPointerLock()}catch(e){}muted=[...document.querySelectorAll('video,audio')].filter(m=>!m.muted);muted.forEach(m=>m.muted=true)}
function resume(){if(!P)return;off+=oN()-pAt;P=false;const q=Q;Q=[];for(const id of q)oR(ts=>{const cb=live.get(id);if(cb){live.delete(id);cb(ts-off)}});muted.forEach(m=>m.muted=false);muted=[]}
// swallow keys while the movie plays (Enter/Esc are ours)
let playing=false,onKey=null;
for(const ev of ['keydown','keyup','keypress'])window.addEventListener(ev,e=>{if(!playing)return;e.stopImmediatePropagation();if(ev=='keydown'&&onKey)onKey(e);if(e.key==' '||e.key.startsWith('Arrow'))e.preventDefault()},true);

/* ---------- 🧓 old-browser warning: if a game's script can't even be read, say so instead of dead buttons ---------- */
addEventListener('error',e=>{if(!/SyntaxError|Unexpected|import/i.test(e.message||'')||document.getElementById('oldbw'))return;const d=document.createElement('div');d.id='oldbw';d.textContent='😵 Your browser is too old for this game. Update your phone/browser (or try Chrome) and it should work!';d.style.cssText='position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483001;background:#c0182a;color:#fff;font:800 15px system-ui;padding:12px 18px;border-radius:12px;max-width:92vw;text-align:center';(document.body||document.documentElement).append(d)});
/* ---------- 📣 the trigger ---------- */
async function getJ(u){const r=await fetch(u);if(!r.ok)throw r.status;return r.json()}
async function counts(){const c=await getJ(DB+'/gary/c.json')||{};let b=0;try{const r=await fetch(FSU+'/gary/bombs?key='+KEY);if(r.ok){const f=(await r.json()).fields||{};b=+(f.s&&f.s.integerValue||0)}}catch(e){}
 let s=0;const rows=[];for(const k in c){const v=c[k];if(v&&typeof v.c=='number'){s+=v.c;rows.push({k,n:String(v.n||'?').slice(0,16),c:v.c})}}rows.sort((a,b)=>b.c-a.c);return{total:s+b,rows}}
/* every 10,000 clicks is a new event: event/g10k = {t, m} where m = the milestone (10000, 20000, ...) */
const seenM=()=>{const v=ls.g('ev10k_seen');return v=='1'?GOAL:(+v||0)};let MS=GOAL;
const EV={happened:seenM()>0,
 // start the next milestone if the count has passed it (any page can do this; the rules allow only +10,000 each time)
 async fire0(total){try{const cur=await getJ(DB+'/event/g10k.json');const have=cur&&cur.t?(cur.m||GOAL):0;if(total==null)total=(await counts()).total;const nx=have?have+GOAL:START;if(total<nx)return;await fetch(DB+'/event/g10k.json',{method:'PUT',body:JSON.stringify({t:{'.sv':'timestamp'},m:nx})})}catch(e){}},
 async fire(){await EV.fire0();check()},
 play:(o)=>play(o||{})};
window.EV10K=EV;
let busy=false,nChk=0;
async function check(){if(busy||playing||isArt||window.__BOSSPAGE)return;busy=true;try{let e=await getJ(DB+'/event/g10k.json');const have=e&&e.t?(e.m||GOAL):0;
 // look at the click count every 4th check (once a minute) to see if the next milestone was passed
 if(nChk++%4==0){const d0=await counts();if(d0.total>=(have?have+GOAL:START)){await EV.fire0(d0.total);e=await getJ(DB+'/event/g10k.json')}}
 if(!e||!e.t){busy=false;return}const m=e.m||GOAL;EV.happened=true;
 if(seenM()>=m||Date.now()-e.t>WINDOW){busy=false;return}
 const d=await counts();if(d.total>=m){MS=m;await play({rows:d.rows,m})}}catch(e){}busy=false}
let pollT=0;function stopPoll(){clearInterval(pollT);pollT=0}
const q=new URLSearchParams(location.search);
if(q.get('cutscene')=='gary')addEventListener('load',()=>setTimeout(()=>play({preview:1}),600));
else if(!isArt){addEventListener('load',()=>setTimeout(check,1500));pollT=setInterval(()=>{if(!document.hidden)check()},15000)}

/* ---------- 🔴 THE BOSS: when Isaiah goes LIVE, every page jumps to the hub, and the hub shows only the LIVE game ---------- */
(()=>{if(isArt||window.__BOSSPAGE)return;const LIVE=['lobby','grab','fight'];let shown=null,cntT=0;
 const goBoss=()=>{if(window.__SINGLE)parent.__go('boss');else location.href='boss.html'};
 const hub=()=>!!window.__HUB;
 function overlay(s){if(shown)return;const d=document.createElement('div');d.id='bossLive';d.innerHTML=`<style>#bossLive{position:fixed;inset:0;z-index:2147482000;background:radial-gradient(ellipse at 50% 30%,#3a0614,#05010f 70%);color:#fff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px}
 #bossLive .lv{background:#e8202e;padding:6px 14px;border-radius:10px;font-weight:900;letter-spacing:2px;animation:blp 1s infinite}@keyframes blp{50%{opacity:.5}}
 #bossLive h1{font-size:clamp(40px,9vw,96px);margin:14px 0 4px;letter-spacing:4px;text-shadow:0 0 30px #ff2d55}#bossLive p{opacity:.85;max-width:520px;line-height:1.4}
 #bossLive .gc{margin-top:18px;width:min(340px,86vw);border-radius:20px;border:3px solid #ff2d55;background:#160a24;padding:18px;cursor:pointer;box-shadow:0 0 40px #ff2d5566;transition:transform .15s}#bossLive .gc:hover{transform:scale(1.04)}
 #bossLive .gc b{display:block;font-size:64px}#bossLive .gc span{display:block;font-size:22px;font-weight:900;margin-top:6px}#bossLive .gc i{display:block;font-style:normal;opacity:.75;margin-top:4px}
 #bossLive button{margin-top:12px;font:900 20px system-ui;border:0;border-radius:14px;padding:12px 26px;background:#ff2d55;color:#fff;cursor:pointer;box-shadow:0 5px 0 #a01838}</style>
 <div class="lv">🔴 LIVE NOW</div><h1>THE BOSS</h1><p>Isaiah started a live event. Every game is closed until it's over. There's only one game now…</p>
 <div class="gc" id="blgc"><b>🐔🤖</b><span>🔴 LIVE</span><i id="blct">players are joining…</i><button>▶ JOIN</button></div>`;
  (document.body||document.documentElement).append(d);d.querySelector('#blgc').onclick=goBoss;shown=d;cnt();cntT=setInterval(cnt,5000)}
 async function cnt(){try{const r=await fetch(DB+'/boss/p.json?shallow=true');const j=await r.json()||{};const n=Object.keys(j).length;const e=document.getElementById('blct');if(e)e.textContent=n?n+' player'+(n==1?' is':'s are')+' already inside':'be the first one in!'}catch(e){}}
 async function bcheck(){try{const r=await fetch(DB+'/boss/s/ph.json');if(!r.ok)return;const ph=await r.json();
  if(LIVE.includes(ph)){if(hub())overlay();else if(!sessionStorage.getItem('boss_pulled')||Date.now()-sessionStorage.getItem('boss_pulled')>4000){sessionStorage.setItem('boss_pulled',Date.now());if(window.__SINGLE)parent.__go('index');else location.href='index.html'}}
  else if(shown){shown.remove();shown=null;clearInterval(cntT)}}catch(e){}}
 addEventListener('load',()=>setTimeout(bcheck,600));setInterval(()=>{if(!document.hidden)bcheck()},8000)})();

/* ---------- 🎬 the cutscene ---------- */
const CSS=`#ev10k{position:fixed;inset:0;z-index:2147483000;font-family:system-ui,'Segoe UI',sans-serif;color:#fff;user-select:none;-webkit-user-select:none;overflow:hidden}
#ev10k canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .4s}
#ev10k .bar{position:absolute;left:0;right:0;height:11vh;background:#000;z-index:5;transition:transform .8s cubic-bezier(.2,.8,.2,1)}#ev10k .bt{top:0;transform:translateY(-100%)}#ev10k .bb{bottom:0;transform:translateY(100%)}#ev10k.bars .bar{transform:none}
#ev10k .blk{position:absolute;inset:0;background:#000;opacity:0;z-index:3;pointer-events:none}
#ev10k .stamp{position:absolute;left:50%;top:50%;z-index:6;font:900 clamp(26px,6vw,64px) system-ui;color:#ff3d5a;border:6px solid #ff3d5a;border-radius:14px;padding:6px 22px;background:#0009;transform:translate(-50%,-50%) rotate(-8deg) scale(3);opacity:0;white-space:nowrap;text-shadow:0 0 20px #ff3d5a}
#ev10k .cap{position:absolute;left:5vw;bottom:calc(11vh + 18px);z-index:6;font:900 italic clamp(20px,4vw,40px) system-ui;letter-spacing:.12em;text-shadow:0 3px 0 #000,0 0 24px #9147ff;opacity:0;transition:opacity .5s,transform .5s;transform:translateX(-30px)}#ev10k .cap.on{opacity:1;transform:none}
#ev10k .skip{position:absolute;right:18px;top:calc(11vh + 14px);z-index:9;background:#fff2;border:2px solid #fff6;color:#fff;font:800 15px system-ui;padding:8px 16px;border-radius:99px;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .4s}#ev10k .skip.on{opacity:1;pointer-events:auto}
#ev10k .cnt{position:absolute;left:50%;top:15vh;transform:translateX(-50%);z-index:6;font:900 clamp(40px,10vw,110px) system-ui;color:#ffe14d;text-shadow:0 6px 0 #a0520a,0 0 40px #ff9f1a;opacity:0;transition:opacity .4s;font-variant-numeric:tabular-nums}
#ev10k .flash{position:absolute;inset:0;background:#fff;opacity:0;z-index:7;pointer-events:none}
#ev10k .shine{position:absolute;z-index:8;width:70px;height:70px;margin:-35px 0 0 -35px;pointer-events:none}
#ev10k .bub{position:absolute;z-index:8;max-width:min(420px,80vw);background:#fff;color:#111;border:4px solid #111;border-radius:26px;padding:16px 20px 14px;font:800 clamp(16px,2.6vw,22px)/1.35 system-ui;box-shadow:0 8px 0 #0006;transform:translate(0,-100%);opacity:0;transition:opacity .25s}
#ev10k .bub:after{content:'';position:absolute;left:26px;bottom:-26px;border:14px solid transparent;border-top:18px solid #111}#ev10k .bub:before{content:'';position:absolute;left:30px;bottom:-15px;z-index:1;border:10px solid transparent;border-top:13px solid #fff}
#ev10k .bub small{display:block;margin-top:8px;font:700 12px system-ui;color:#888;text-align:right}
#ev10k .watch{position:absolute;inset:11vh 0;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .4s;z-index:2}
#ev10k .wbox{width:min(900px,92vw);height:min(440px,62vh);display:flex;background:#18181b;border-radius:14px;overflow:hidden;box-shadow:0 0 60px #9147ff88;position:relative}
#ev10k .wpl{flex:1;position:relative;background:radial-gradient(#3a1a6a,#0e0e10);display:flex;align-items:center;justify-content:center;font:900 clamp(28px,5vw,54px) system-ui;text-align:center}
#ev10k .wpl i{position:absolute;left:12px;top:12px;background:#e91916;font:900 13px system-ui;padding:4px 8px;border-radius:6px;font-style:normal}
#ev10k .wch{width:min(300px,42%);background:#0e0e10;padding:8px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;font:600 14px system-ui;gap:4px}#ev10k .wch b{font-weight:800}
#ev10k .hyp{position:absolute;left:12px;bottom:12px;width:58%;height:26px;background:#0008;border-radius:99px;overflow:hidden;font:900 13px/26px system-ui;text-align:center}#ev10k .hyp u{position:absolute;inset:0;width:0;background:linear-gradient(90deg,#ff3d9a,#ffb020,#ffe14d);text-decoration:none}#ev10k .hyp span{position:relative}
#ev10k .train{position:absolute;top:30%;left:-200px;font-size:70px;white-space:nowrap}
#ev10k .title{position:absolute;inset:11vh 0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:opacity .8s;text-align:center;background:radial-gradient(#2a1050cc,#000e)}
#ev10k .title h1{margin:0;font:900 clamp(34px,8vw,90px) system-ui;color:#ffe14d;text-shadow:0 6px 0 #a0520a,0 0 50px #ff9f1a}#ev10k .title h2{margin:6px 0 18px;font:900 italic clamp(16px,3.4vw,32px) system-ui;letter-spacing:.15em}
#ev10k .cred{height:min(34vh,250px);overflow:hidden;width:min(420px,86vw);-webkit-mask:linear-gradient(transparent,#000 20%,#000 80%,transparent);mask:linear-gradient(transparent,#000 20%,#000 80%,transparent)}
#ev10k .roll>div{display:flex;justify-content:space-between;padding:5px 10px;font:700 18px system-ui}#ev10k .roll .me{color:#ffe14d;text-shadow:0 0 12px #ff9f1a}#ev10k .cred h3{text-align:center;margin:8px 0;font:900 14px system-ui;letter-spacing:.3em;color:#bbb}
@media (max-width:640px){#ev10k .wch{font-size:11px}#ev10k .cnt{top:13vh}}`;

const rnd=(a,b)=>a+Math.random()*(b-a),ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const SHINE='<svg viewBox="-50 -50 100 100" width="70" height="70"><path d="M0-48C4-8 8-4 48 0 8 4 4 8 0 48-4 8-8 4-48 0-8-4-4-8 0-48Z" fill="#fff"/><path d="M0-30C2-5 5-2 30 0 5 2 2 5 0 30-2 5-5 2-30 0-5-2-2-5 0-30Z" fill="#fff8b0"/></svg>';

async function play(o){
 if(playing)return;playing=true;if(o.m)MS=o.m;if(!o.preview){ls.s('ev10k_seen',String(o.m||GOAL));EV.happened=true}
 pause();
 let THREE;try{THREE=await window.loadThree()}catch(e){THREE=null}
 const st=document.createElement('style');st.textContent=CSS;document.documentElement.append(st);
 const R=document.createElement('div');R.id='ev10k';R.innerHTML='<canvas></canvas><div class="blk"></div><div class="watch"></div><div class="bar bt"></div><div class="bar bb"></div><div class="stamp">⏸ ALL GAMES PAUSED</div><div class="cap"></div><div class="cnt">9,998</div><div class="flash"></div><div class="title"></div><button class="skip">Skip ⏭</button>';
 document.documentElement.append(R);const $=s=>R.querySelector(s);
 const body=document.body,oldF=body.style.filter,oldT=body.style.transform;
 // fake data for preview / if the database is unreachable
 let rows=o.rows;if(!rows){try{rows=(await counts()).rows}catch(e){rows=[]}}if(!rows.length)rows=[{k:'-',n:'Gary Fan #1',c:4200},{k:'-',n:'ClickMaster',c:2600},{k:'-',n:'BeanLord',c:1700},{k:'-',n:'Isaiah',c:1500}];
 const top=rows[0],myId=ls.g('ra_gid');
 let ren=null,ba=null,done=false,t0=oN(),dlgOn=false,dlgT=0;const anims=[];
 const after=(ms,f)=>anims.push(setTimeout(()=>{if(!done)f()},ms));
 function finish(){if(done)return;done=true;anims.forEach(clearTimeout);onKey=null;R.style.transition='opacity .6s';R.style.opacity='0';if(ba)ba.cancel();body.style.filter=oldF;body.style.transform=oldT;
  setTimeout(()=>{R.remove();st.remove();try{ren&&ren.dispose()}catch(e){}playing=false;resume();hatToast()},650)}
 function hatToast(){const t=document.createElement('div');t.textContent=(MS>GOAL?'🎉 GARY HIT '+MS.toLocaleString('en-US')+'!':'🎩 Gary unlocked his TOP HAT!')+' Thanks for '+MS.toLocaleString('en-US')+' clicks!';t.style.cssText='position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483000;background:#111d;color:#ffe14d;font:800 16px system-ui;padding:12px 20px;border-radius:14px;border:2px solid #ffe14d;box-shadow:0 0 30px #ff9f1a88;max-width:90vw;text-align:center';document.documentElement.append(t);setTimeout(()=>t.remove(),6000)}
 $('.skip').onclick=finish;
 after(5000,()=>$('.skip').classList.add('on'));
 const cap=(txt,ms)=>{const c=$('.cap');c.textContent=txt;c.classList.add('on');after(ms,()=>c.classList.remove('on'))};
 const dip=f=>{const b=$('.blk');b.animate([{opacity:0},{opacity:1},{opacity:1},{opacity:0}],{duration:700,fill:'none'});after(330,f)};

 /* --- shot 0: THE FREEZE (DOM, on top of the real page) --- */
 ba=body.animate([{filter:'none'},{filter:'grayscale(1) contrast(1.2) hue-rotate(90deg)',transform:'translate(8px,-4px)'},{filter:'grayscale(1)',transform:'translate(-6px,3px)'},{filter:'grayscale(1) brightness(.7)',transform:'none'}],{duration:900,fill:'forwards'});
 after(500,()=>{$('.stamp').animate([{opacity:0,transform:'translate(-50%,-50%) rotate(-8deg) scale(3)'},{opacity:1,transform:'translate(-50%,-50%) rotate(-8deg) scale(.95)',offset:.7},{opacity:1,transform:'translate(-50%,-50%) rotate(-8deg) scale(1)'}],{duration:380,fill:'forwards',easing:'ease-in'});R.animate([{transform:'translate(0,0)'},{transform:'translate(9px,-7px)'},{transform:'translate(-7px,5px)'},{transform:'none'}],{duration:260,delay:270})});
 after(1100,()=>R.classList.add('bars'));
 if(!THREE){ // no 3D: tiny fallback
  after(2600,()=>{$('.stamp').style.display='none';title()});onKey=e=>{if(e.key=='Escape'&&oN()-t0>5000)finish()};return}

 /* --- 3D setup --- */
 const cv=$('canvas');ren=new THREE.WebGLRenderer({canvas:cv,antialias:!window.idxLow,powerPreference:'high-performance'});const AR=idxAutoRes(ren);ren.toneMapping=THREE.ACESFilmicToneMapping;ren.shadowMap.enabled=!window.idxLow;
 const cam=new THREE.PerspectiveCamera(50,1,.1,400);
 const size=()=>{ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.fov=innerWidth<innerHeight?70:50;cam.updateProjectionMatrix()};size();addEventListener('resize',size);
 const sph=new THREE.SphereGeometry(1,24,16),S=c=>new THREE.MeshStandardMaterial({color:c,roughness:.6});
 const mk=(g,m,x,y,z,sx,sy,sz)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy??sx,sz??sx);o.castShadow=true;return o};
 const sky=(a,b,c)=>new THREE.Mesh(new THREE.SphereGeometry(300,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{a:{value:new THREE.Color(a)},b:{value:new THREE.Color(b)},c:{value:new THREE.Color(c)}},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 a,b,c;varying vec3 p;void main(){float h=normalize(p).y;gl_FragColor=vec4(h>0.?mix(b,a,clamp(h*2.,0.,1.)):mix(b,c,clamp(-h*3.,0.,1.)),1.);}'}));
 const starField=(n,r)=>new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([...Array(n)].flatMap(()=>{const v=new THREE.Vector3(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize().multiplyScalar(r*rnd(.8,1));return[v.x,v.y,v.z]}),3)),new THREE.PointsMaterial({color:'#fff',size:1.2,sizeAttenuation:true}));
 const shots={};

 // 🌌 space
 {const s=new THREE.Scene();s.add(starField(1500,200));s.add(new THREE.AmbientLight('#6070ff',.5));const sun=new THREE.DirectionalLight('#fff',3);sun.position.set(5,3,4);s.add(sun);
  const pl=[['#ff3d9a',6,-14,0,-30,true],['#22e4ff',3.5,8,3,-20,false],['#ffe14d',9,30,-6,-60,true],['#7dff6a',2,-4,-4,-8,false]].map(([c,r,x,y,z,ring])=>{const g=new THREE.Group();g.position.set(x,y,z);const m=new THREE.Mesh(new THREE.SphereGeometry(r,40,24),new THREE.MeshStandardMaterial({color:c,roughness:.8,emissive:c,emissiveIntensity:.08}));g.add(m);if(ring){const rg=new THREE.Mesh(new THREE.RingGeometry(r*1.4,r*2,64),new THREE.MeshStandardMaterial({color:'#fff',transparent:true,opacity:.45,side:THREE.DoubleSide}));rg.rotation.x=1.2;g.add(rg)}s.add(g);return g});
  const shoot=new THREE.Mesh(new THREE.CylinderGeometry(.02,.25,9,8),new THREE.MeshBasicMaterial({color:'#fff8d0',transparent:true,opacity:.9}));shoot.rotation.z=Math.PI/2.6;s.add(shoot);
  shots.space={s,u(t){pl.forEach((g,i)=>g.rotation.y=t*.2*(i+1));const k=cl(t/3.2);cam.position.set(-6+k*12,1+k*1.5,12);cam.lookAt(k*6-3,0,-20);const sk=cl((t-1)/1.2);shoot.position.set(-30+sk*60,14-sk*12,-40);shoot.visible=sk>0&&sk<1}}}

 // 🏡 3D Land street at sunset, everyone frozen looking up
 function person(shirt,pants,skin,hair,pointUp){const p=new THREE.Group(),cap=(r,l)=>new THREE.CapsuleGeometry(r,l,6,12);
  const mS=S(skin),mP=S(pants),mT=S(shirt),mH=S(hair),mSh=S('#222');
  for(const s of[-1,1]){const lg=new THREE.Mesh(cap(.12,.6),mP);lg.position.set(s*.14,.5,0);lg.castShadow=true;p.add(lg);p.add(mk(sph,mSh,s*.14,.1,.07,.12,.08,.2))}
  const tor=new THREE.Mesh(cap(.25,.45),mT);tor.position.y=1.18;tor.scale.set(1,1,.7);tor.castShadow=true;p.add(tor);
  p.add(mk(sph,mS,0,1.58,0,.09,.1,.09));
  const hd=new THREE.Group();hd.position.y=1.78;hd.rotation.x=-.55;p.add(hd); // looking up 👀
  hd.add(mk(sph,mS,0,0,0,.2,.23,.21));hd.add(mk(sph,mH,0,.07,-.03,.215,.19,.215));
  for(const s of[-1,1]){hd.add(mk(sph,S('#fff'),s*.075,.02,.18,.045,.05,.03));hd.add(mk(sph,S('#111'),s*.075,.03,.205,.022));hd.add(mk(sph,mS,s*.205,0,0,.04,.06,.04))}
  hd.add(mk(sph,S('#b0574a'),0,-.11,.19,.05,.03,.02));
  for(const s of[-1,1]){const a=new THREE.Group();a.position.set(s*.32,1.42,0);p.add(a);const arm=new THREE.Mesh(cap(.075,.45),mT);arm.position.y=-.3;arm.castShadow=true;a.add(arm);a.add(mk(sph,mS,0,-.6,0,.08));a.rotation.z=s*.12;if(pointUp&&s>0){a.rotation.z=2.7;a.rotation.x=-.4}}
  return p}
 {const s=new THREE.Scene();s.add(sky('#2a1a5a','#ff7a5a','#ffcf8a'));s.fog=new THREE.Fog('#ff9a7a',30,90);s.add(new THREE.HemisphereLight('#ffd8c0','#40305a',1.1));const sun=new THREE.DirectionalLight('#ffb070',2.4);sun.position.set(-20,12,-30);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,far:120});s.add(sun);
  const gr=new THREE.Mesh(new THREE.PlaneGeometry(200,200),S('#5fae4a'));gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;s.add(gr);
  const rd=new THREE.Mesh(new THREE.PlaneGeometry(7,200),S('#444'));rd.rotation.x=-Math.PI/2;rd.position.y=.02;rd.receiveShadow=true;s.add(rd);
  for(let z=-90;z<90;z+=6){const l=new THREE.Mesh(new THREE.PlaneGeometry(.25,2.5),S('#ffe9a0'));l.rotation.x=-Math.PI/2;l.position.set(0,.03,z);s.add(l)}
  const cols=['#ffd1dc','#bde0fe','#fff1a8','#c8f7c5','#e0c3fc','#ffc8a2'];
  for(let i=0;i<12;i++){const side=i%2?1:-1,z=-50+Math.floor(i/2)*14,h=new THREE.Group();h.position.set(side*11,0,z);h.rotation.y=side>0?-Math.PI/2:Math.PI/2;
   const w=new THREE.Mesh(new THREE.BoxGeometry(7,4.5,6),S(cols[i%6]));w.position.y=2.25;w.castShadow=w.receiveShadow=true;h.add(w);
   const rf=new THREE.Mesh(new THREE.ConeGeometry(5.4,2.8,4),S(['#c0392b','#6d4c41','#2e86c1'][i%3]));rf.position.y=5.9;rf.rotation.y=Math.PI/4;rf.scale.z=.85;rf.castShadow=true;h.add(rf);
   const dr=new THREE.Mesh(new THREE.BoxGeometry(1.2,2.2,.1),S('#7a4a2a'));dr.position.set(0,1.1,3.02);h.add(dr);h.add(mk(sph,S('#ffd23f'),.4,1.1,3.1,.07));
   for(const x of[-2.2,2.2]){const wi=new THREE.Mesh(new THREE.BoxGeometry(1.2,1.1,.1),new THREE.MeshStandardMaterial({color:'#fff4c0',emissive:'#ffb040',emissiveIntensity:.8}));wi.position.set(x,2.6,3.02);h.add(wi)}
   const ch=new THREE.Mesh(new THREE.BoxGeometry(.7,1.6,.7),S('#8d5a3b'));ch.position.set(1.8,6.3,-1);h.add(ch);s.add(h)}
  const ppl=[];const sk=['#f1c27d','#8d5524','#e0ac69','#ffdbac','#c68642'],hr=['#2b1a0e','#000','#e3b04b','#7a2e0e','#444'];
  for(let i=0;i<9;i++){const p=person(['#e74c3c','#3498db','#9b59b6','#2ecc71','#f39c12','#1abc9c'][i%6],['#2c3e50','#34495e','#5d4037'][i%3],sk[i%5],hr[(i+2)%5],i%3==0);p.position.set((i%2?1:-1)*rnd(2.2,6),0,-30+i*6+rnd(-1,1));p.rotation.y=rnd(-.6,.6)+(i%2?-.4:.4);s.add(p);ppl.push(p)}
  shots.land={s,u(t){const k=ease(cl(t/4));cam.position.set(Math.sin(k*1.2)*2,2.2+k*.6,20-k*22);cam.lookAt(0,4+k*2,-30);ppl.forEach((p,i)=>{p.rotation.z=Math.sin(t*1.3+i)*.02;p.position.y=Math.abs(Math.sin(t*1.5+i))*.02})}}}

 // 🫘 bean arena: beans + dino all stop and look up
 {const s=new THREE.Scene();s.add(sky('#0e1b4a','#4a7ad8','#9fd0ff'));s.add(new THREE.HemisphereLight('#eaf4ff','#2a4020',1.2));const sun=new THREE.DirectionalLight('#fff',2.2);sun.position.set(10,20,8);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,far:80});s.add(sun);
  const ar=new THREE.Mesh(new THREE.CylinderGeometry(22,22,.6,64),S('#7cc576'));ar.position.y=-.3;ar.receiveShadow=true;s.add(ar);
  const wall=new THREE.Mesh(new THREE.TorusGeometry(22,.5,10,80),S('#8a6a4a'));wall.rotation.x=Math.PI/2;s.add(wall);
  for(let i=0;i<26;i++){const f=mk(sph,new THREE.MeshStandardMaterial({color:'#ff5a5a',emissive:'#a01010',emissiveIntensity:.4}),rnd(-16,16),.25,rnd(-16,16),.25);s.add(f)}
  const beans=[];const bc=['#ffcf6a','#9bf6ff','#ffadad','#caffbf','#bdb2ff','#ffd6a5'];
  for(let i=0;i<16;i++){const b=new THREE.Group();const a=rnd(0,6.28),r=rnd(3,15);b.position.set(Math.cos(a)*r,0,Math.sin(a)*r);b.rotation.y=rnd(0,6.28);
   const bd=new THREE.Mesh(new THREE.CapsuleGeometry(.45,.55,6,14),S(bc[i%6]));bd.position.y=.75;bd.castShadow=true;b.add(bd);
   const fc=new THREE.Group();fc.position.y=1.05;fc.rotation.x=-.5;b.add(fc);for(const sd of[-1,1]){fc.add(mk(sph,S('#fff'),sd*.15,.05,.38,.12,.13,.08));fc.add(mk(sph,S('#111'),sd*.15,.08,.45,.06))}
   s.add(b);beans.push(b)}
  const dino=new THREE.Group();dino.position.set(4,0,2);dino.rotation.y=-.8;const dg=S('#3fa34d'),dl=S('#c8f0a0');
  dino.add(mk(sph,dg,0,1.6,0,.9,.8,1.3));dino.add(mk(sph,dl,0,1.4,.5,.6,.55,.8));
  const nk=mk(sph,dg,0,2.4,.9,.38,.6,.38);nk.rotation.x=.4;dino.add(nk);const dh=new THREE.Group();dh.position.set(0,3,1.2);dh.rotation.x=-.6;dino.add(dh);dh.add(mk(sph,dg,0,0,.2,.45,.4,.65));dh.add(mk(sph,dg,0,-.18,.45,.35,.15,.45));
  for(const sd of[-1,1]){dh.add(mk(sph,S('#fff'),sd*.25,.15,.45,.1));dh.add(mk(sph,S('#111'),sd*.28,.17,.52,.05));const lg=mk(sph,dg,sd*.5,.6,0,.28,.65,.3);dino.add(lg);dino.add(mk(sph,dg,sd*.5,.05,.2,.22,.1,.35));dino.add(mk(sph,dg,sd*.45,1.9,1.2,.09,.25,.09))}
  for(let i=0;i<5;i++){const tl=mk(sph,dg,0,1.5-i*.1,-1.2-i*.45,.5-i*.08,.45-i*.07,.55);dino.add(tl)}
  for(let i=0;i<5;i++)dino.add(mk(new THREE.ConeGeometry(.15,.35,5),S('#2d7a38'),0,2.45-i*.12+(i<2?.1:0),.2-i*.5,1));
  const qc=document.createElement('canvas');qc.width=qc.height=128;const qx=qc.getContext('2d');qx.font='900 110px system-ui';qx.textAlign='center';qx.fillStyle='#ffe14d';qx.strokeStyle='#000';qx.lineWidth=8;qx.strokeText('?',64,104);qx.fillText('?',64,104);
  const qm=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(qc)}));qm.position.set(0,4.4,1.2);qm.scale.setScalar(1.2);dino.add(qm);s.add(dino);
  shots.bean={s,u(t){const a=-.6+t*.32;cam.position.set(Math.cos(a)*20,9-t*.6,Math.sin(a)*20);cam.lookAt(0,1,0);beans.forEach((b,i)=>{b.children[0].scale.y=1+Math.sin(t*4+i)*.04});qm.position.y=4.4+Math.sin(t*3)*.15;qm.material.rotation=Math.sin(t*2)*.2;dino.children[2].rotation.x=.4+Math.sin(t*2)*.03}}}

 // 🐔 Gary on his pedestal (same build as gary.html)
 const garyG=new THREE.Group(),GM={w:S('#fbf8f0'),cr:S('#e8202e'),bk:S('#ffb020'),lg:S('#ff9a10'),ey:new THREE.MeshStandardMaterial({color:'#fff',roughness:.15}),pu:new THREE.MeshBasicMaterial({color:'#111'}),sh:new THREE.MeshBasicMaterial({color:'#fff'}),ck:new THREE.MeshBasicMaterial({color:'#ff8ab0',transparent:true,opacity:.6}),gold:new THREE.MeshStandardMaterial({color:'#ffd23f',metalness:.9,roughness:.2,emissive:'#6a4a00'})};
 const G={};{garyG.position.y=.5;const body=new THREE.Group();body.position.y=1.35;garyG.add(body);G.body=body;body.add(mk(sph,GM.w,0,0,0,1,.92,1.15));body.add(mk(sph,GM.w,0,-.25,.35,.82,.7,.8));
  for(let i=0;i<5;i++){const f=mk(sph,GM.w,(i-2)*.16,.45-Math.abs(i-2)*.05,-1.05,.16,.55,.1);f.rotation.x=-.6;f.rotation.z=(i-2)*.25;body.add(f)}
  G.wings=[];for(const s of[-1,1]){const p=new THREE.Group();p.position.set(s*.92,.18,0);body.add(p);const w=mk(sph,GM.w,s*.12,-.25,-.05,.22,.58,.78);w.rotation.z=s*.15;p.add(w);for(let k=0;k<3;k++)p.add(mk(sph,GM.w,s*.16,-.6-k*.06,-.35+k*.3,.12,.22,.18));G.wings.push(p)}
  const head=new THREE.Group();head.position.set(0,.95,.55);body.add(head);G.head=head;head.add(mk(sph,GM.w,0,-.2,-.05,.48,.5,.48));head.add(mk(sph,GM.w,0,.22,0,.55,.55,.55));
  for(let i=0;i<4;i++)head.add(mk(sph,GM.cr,0,.74+Math.sin(i/3*Math.PI)*.08,.22-i*.17,.13+(i==1||i==2?.03:0)));
  const bk=new THREE.Mesh(new THREE.ConeGeometry(.17,.42,10),GM.bk);bk.rotation.x=Math.PI/2;bk.position.set(0,.18,.62);head.add(bk);
  const bl=new THREE.Group();bl.position.set(0,.09,.5);head.add(bl);const b2=new THREE.Mesh(new THREE.ConeGeometry(.12,.26,10),GM.bk);b2.rotation.x=Math.PI/2;b2.position.z=.12;bl.add(b2);G.beakL=bl;
  head.add(mk(sph,GM.cr,0,-.05,.5,.09,.18,.07));head.add(mk(sph,GM.cr,0,-.18,.48,.07,.1,.06));
  G.eyes=[];for(const s of[-1,1]){const e=mk(sph,GM.ey,s*.3,.34,.38,.17,.19,.12);const pu=mk(sph,GM.pu,0,0,.75,.55,.6,.4);e.add(pu);pu.add(mk(sph,GM.sh,-.35,.35,.6,.3));head.add(e);G.eyes.push(e);head.add(mk(sph,GM.ck,s*.38,.12,.36,.1,.07,.04))}
  G.legs=[];for(const s of[-1,1]){const l=new THREE.Group();l.position.set(s*.38,-.8,.05);body.add(l);const shn=new THREE.Mesh(new THREE.CylinderGeometry(.07,.08,.62,8),GM.lg);shn.position.y=-.3;l.add(shn);for(const a of[-.5,0,.5]){const tt=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,.36,6),GM.lg);tt.rotation.x=Math.PI/2;tt.rotation.y=a;tt.position.set(Math.sin(a)*.14,-.62,Math.cos(a)*.14+.02);l.add(tt)}G.legs.push(l)}
  // 🎩 the top hat (drops in shot 6)
  const hat=new THREE.Group(),hb=S('#151515'),hr=S('#c0182a');hat.add(mk(new THREE.CylinderGeometry(.62,.62,.06,32),hb,0,0,0,1));hat.add(mk(new THREE.CylinderGeometry(.38,.4,.75,32),hb,0,.4,0,1));hat.add(mk(new THREE.CylinderGeometry(.41,.41,.14,32),hr,0,.12,0,1));hat.rotation.x=-.15;hat.rotation.z=.12;head.add(hat);G.hat=hat;hat.position.set(0,9,0);hat.visible=false}
 const gMeshes=[];garyG.traverse(m=>{if(m.isMesh&&m.material!==GM.ey&&m.material!==GM.pu&&m.material!==GM.sh&&m.material!==GM.ck&&m.material.color&&!(G.hat.children.includes(m)))gMeshes.push(m)});
 let fw=null,egg=null;
 {const s=new THREE.Scene();s.add(sky('#0a0420','#3a1260','#ff7a4a'));s.add(starField(700,180));s.add(new THREE.HemisphereLight('#ffe8ff','#3a1a50',.9));const key=new THREE.DirectionalLight('#fff2dc',2.4);key.position.set(4,8,6);key.castShadow=true;Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5});s.add(key);
  const rim=new THREE.DirectionalLight('#22e4ff',1.4);rim.position.set(-5,4,-5);s.add(rim);const pink=new THREE.PointLight('#ff3d9a',8,14);pink.position.set(-3,2,3);s.add(pink);
  const ped=new THREE.Group();s.add(ped);const m1=new THREE.MeshStandardMaterial({color:'#2d1460',roughness:.4,metalness:.3}),m2=new THREE.MeshStandardMaterial({color:'#ffe14d',emissive:'#ff9f1a',emissiveIntensity:.8});
  const a=new THREE.Mesh(new THREE.CylinderGeometry(1.9,2.1,.5,48),m1);a.position.y=.25;a.receiveShadow=true;ped.add(a);const r=new THREE.Mesh(new THREE.TorusGeometry(1.95,.06,8,64),m2);r.rotation.x=Math.PI/2;r.position.y=.5;ped.add(r);
  const fl=new THREE.Mesh(new THREE.CircleGeometry(60,48),S('#1a0b3a'));fl.rotation.x=-Math.PI/2;fl.position.y=-.01;fl.receiveShadow=true;s.add(fl);ped.add(garyG);
  // 🎆 fireworks that spell 10,000
  const tc=document.createElement('canvas');tc.width=300;tc.height=80;const tx=tc.getContext('2d');tx.font='900 74px system-ui';tx.textAlign='center';tx.fillText(MS.toLocaleString('en-US'),150,68);const px=tx.getImageData(0,0,300,80).data,tg=[];
  for(let y=0;y<80;y+=3)for(let x=0;x<300;x+=3)if(px[(y*300+x)*4+3]>128)tg.push((x-150)/16,8.6-y/16,-14);
  const n=tg.length/3,pos=new Float32Array(n*3),col=new Float32Array(n*3),pal=['#ff3d9a','#ffe14d','#22e4ff','#7dff6a','#ffffff','#ff9f1a'].map(c=>new THREE.Color(c));
  for(let i=0;i<n;i++){const c=pal[i%6];col.set([c.r,c.g,c.b],i*3)}
  const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.BufferAttribute(pos,3));fg.setAttribute('color',new THREE.BufferAttribute(col,3));
  fw=new THREE.Points(fg,new THREE.PointsMaterial({size:.32,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));fw.visible=false;fw.userData={tg,orig:[...Array(n)].map((_,i)=>[i%3?-9:9,1,-14]),dl:[...Array(n)].map(()=>rnd(0,.35))};s.add(fw);
  shots.gary={s,pink}}
 const gHead=new THREE.Vector3(),scr=v=>{const p=v.clone().project(cam);return[(p.x+1)/2*innerWidth,(1-p.y)/2*innerHeight]};
 const shine=(x,y,d=0)=>{const e=document.createElement('div');e.className='shine';e.innerHTML=SHINE;e.style.left=x+'px';e.style.top=y+'px';R.append(e);e.animate([{transform:'scale(0) rotate(0)',opacity:1},{transform:'scale(1.2) rotate(90deg)',opacity:1,offset:.5},{transform:'scale(0) rotate(180deg)',opacity:0}],{duration:700,delay:d,fill:'both'}).finished.then(()=>e.remove())};

 /* --- the timeline --- */
 let cur=null,ts=0,gStart=0,shake=0,goldK=0,hatT=-1,fwT=-1,talk=0;
 const go=(name,fn)=>dip(()=>{cur=name;ts=oN();cv.style.opacity=name?1:0;if(fn)fn()});
 after(2600,()=>go('space',()=>{$('.stamp').style.display='none';cap('SOMEWHERE IN INDEX.GAMES…',2900)}));
 after(5800,()=>go('land',()=>cap('3D LAND',3400)));
 after(9800,()=>go('bean',()=>cap('THE BEAN ARENA',3400)));
 after(13800,()=>go(null,watchShot));
 after(17300,()=>{$('.watch').style.opacity=0;go('gary',()=>{gStart=oN();cap('GARY CLICKER',2600);const c=$('.cnt');c.style.opacity=1;c.textContent='9,998'})});
 after(19900,()=>{$('.cnt').textContent='9,999';$('.cnt').animate([{transform:'translateX(-50%) scale(1.25)'},{transform:'translateX(-50%) scale(1)'}],220)});
 after(21500,()=>{const c=$('.cnt');c.textContent=MS.toLocaleString('en-US');c.animate([{transform:'translateX(-50%) scale(1.6)'},{transform:'translateX(-50%) scale(1)'}],400);
  $('.flash').animate([{opacity:.95},{opacity:0}],{duration:700});shake=1;G.head.getWorldPosition(gHead);gHead.y+=.25;const[x,y]=scr(gHead);shine(x-30,y,100);shine(x+30,y,250)});
 after(23000,()=>{$('.cnt').style.opacity=0;goldK=.001;cap('THE GOLDEN ERA',2600)});
 after(24300,()=>{hatT=0;G.hat.visible=true});
 after(25600,()=>{fwT=0;fw.visible=true});
 after(28200,dialogue);
 function watchShot(){cv.style.opacity=0;const w=$('.watch');w.innerHTML='<div class="wbox"><div class="wpl"><i>🔴 LIVE</i><div>🐔 9,999…<br><small style="font-size:.4em">something is happening</small></div><div class="hyp"><u></u><span>🚂 HYPE TRAIN LV1</span></div></div><div class="wch"></div></div>';w.style.opacity=1;cap('ADMIN WATCH',3000);
  const ch=w.querySelector('.wch'),names=['bean_boi','xXgamerXx','Gary_Fan','clickgod','orbrusher','dino_mom','noodle99','pixelpal','meteorman','ISAIAH_FAN'],msgs=["IT'S HAPPENING 🔥🔥🔥",MS/1000+"K!!!!","GARY GARY GARY 🐔","LETS GOOOO","🔥🔥🔥🔥","CLICK CLICK CLICK","W GARY","HE'S GLOWING 😱","no way 😭","🚂🚂🚂"],nc=['#ff6b6b','#ffd93d','#6bcbff','#b388ff','#7dff6a'];
  let i=0;const tk=()=>{if(done||i>40)return;const d=document.createElement('div');d.innerHTML='<b></b>: <span></span>';d.firstChild.textContent=names[i*7%10];d.firstChild.style.color=nc[i%5];d.lastChild.textContent=msgs[i*3%10];ch.append(d);if(ch.children.length>22)ch.firstChild.remove();i++;setTimeout(tk,Math.max(40,140-i*4))};tk();
  const hu=w.querySelector('.hyp u'),hs=w.querySelector('.hyp span');let lv=1;const hy=()=>{if(done||lv>5)return;hu.style.transition='width .55s';hu.style.width=(lv*20)+'%';hs.textContent=lv<5?'🚂 HYPE TRAIN LV'+lv:'👑 LV5 LEGENDARY 👑';lv++;setTimeout(hy,560)};hy();
  const tr=document.createElement('div');tr.className='train';tr.textContent='🚂🚃🚃🚃🎉';w.querySelector('.wbox').append(tr);tr.animate([{left:'-320px'},{left:'110%'}],{duration:2600,delay:700,fill:'both'})}

 /* --- 💬 Gary's speech bubble --- */
 const bub=document.createElement('div');bub.className='bub';R.append(bub);
 const LINES=['BAWK! …ahem. Citizens of index.games! 🐔',"You clicked me "+MS.toLocaleString("en-US")+" times. "+(["TEN","TWENTY","THIRTY","FORTY","FIFTY","SIXTY","SEVENTY","EIGHTY","NINETY"][MS/1e4-1]||"SO MANY")+" THOUSAND. You absolute legends.",`Special thanks to ${top.n}, who clicked me ${top.c.toLocaleString('en-US')} times. Your finger must be SO tired 🫡`,'I shall wear this hat forever. Now get back to your games! 🎩'];
 let li=-1,typed=0,full='',autoT=0,eggs=0;
 function dialogue(){dlgOn=true;$('.cap').classList.remove('on');next()}
 function next(){li++;if(li>=LINES.length){bub.style.opacity=0;dlgOn=false;talk=0;title();return}full=LINES[li];typed=0;bub.style.opacity=1;clearTimeout(autoT)}
 function adv(){if(!dlgOn)return;if(typed<full.length){typed=full.length;return}next()}
 R.addEventListener('pointerdown',e=>{if(e.target.closest('.skip'))return;const gc=new THREE.Vector3(0,2.2,0);const[gx,gy]=scr(gc);if(dlgOn&&cur=='gary'&&Math.hypot(e.clientX-gx,e.clientY-gy)<Math.min(innerWidth,innerHeight)*.16){if(++eggs==3)layEgg();return}adv()});
 function layEgg(){egg=mk(sph,GM.gold,0,1.2,-.3,.28,.36,.28);garyG.add(egg);egg.userData.v=-2;LINES.splice(li+1,0,"…you didn't see that. 🥚✨");next();G.head.getWorldPosition(gHead);const[x,y]=scr(gHead);shine(x,y+60)}
 onKey=e=>{if(e.key=='Enter'||e.key==' ')adv();if(e.key=='Escape'&&oN()-t0>5000)finish()};

 /* --- 🏆 title card + credits --- */
 function title(){const T=$('.title');T.innerHTML='<h1>'+MS.toLocaleString('en-US')+' CLICKS</h1><h2>'+(MS>GOAL?'THE GARY ERA CONTINUES':'THE GARY ERA BEGINS')+'</h2><div class="cred"><div class="roll"></div></div>';T.style.opacity=1;cv.style.opacity=.35;
  const roll=T.querySelector('.roll');roll.innerHTML='<h3>TOP CLICKERS</h3>';rows.slice(0,10).forEach((r,i)=>{const d=document.createElement('div');const a=document.createElement('span'),b=document.createElement('b');a.textContent=(i==0?'👑 ':'#'+(i+1)+' ')+r.n+(r.k==myId?' ⭐':'');b.textContent=r.c.toLocaleString('en-US');if(r.k==myId)d.className='me';d.append(a,b);roll.append(d)});
  roll.insertAdjacentHTML('beforeend','<h3>STARRING</h3><div><span>Gary</span><b>🐔</b></div><h3>AND</h3><div><span>EVERYONE WHO CLICKED</span><b>💛</b></div>');
  const hgt=roll.scrollHeight;roll.animate([{transform:'translateY(min(34vh,250px))'},{transform:`translateY(${-hgt}px)`}],{duration:9000,fill:'forwards'});
  after(9400,finish)}

 /* --- render loop (uses the REAL rAF, the page's is frozen) --- */
 let last=oN();
 function loop(now){if(done)return;oR(loop);AR(now);const dt=Math.min(.05,(now-last)/1000);last=now;const t=(now-ts)/1000,T=(now-t0)/1000;
  const sh=shots[cur];if(!sh)return;
  if(cur=='gary'){const g=(now-gStart)/1000;
   // crane up, then one push-in on 10,000, then settle in front for the speech
   const k=ease(cl(g/4)),pin=ease(cl((g-4.2)/1.2));let cx=Math.sin(.5-k*.5)*9,cy=.6+k*2.6,cz=Math.cos(.5-k*.5)*9-pin*2.5,ly=1.6+k*.8;
   if(dlgOn||g>11){const d=ease(cl((g-10.9)/1));cx*=1-d;cz=cz*(1-d)+6.2*d;cy=cy*(1-d)+3*d;ly=2.6}
   shake*=Math.pow(.02,dt);cam.position.set(cx+rnd(-1,1)*shake*.25,cy+rnd(-1,1)*shake*.25,cz);cam.lookAt(0,ly,0);
   garyG.rotation.y=dlgOn||g>11?garyG.rotation.y*.9:Math.sin(g*.8)*.5;
   G.body.position.y=1.35+Math.sin(g*2.4)*.05+(shake>.3?Math.abs(Math.sin(g*20))*.3:0);G.head.rotation.x=Math.sin(g*1.7)*.08;
   const fl=shake>.2||goldK>0&&goldK<1?Math.abs(Math.sin(g*18))*.8:Math.sin(g*2)*.05;G.wings[0].rotation.z=-.1-Math.max(0,fl);G.wings[1].rotation.z=.1+Math.max(0,fl);
   G.eyes.forEach(e=>e.scale.y=(g%3.4)<.1?.02:.19);
   if(goldK>0&&goldK<1){goldK=Math.min(1,goldK+dt*1.2);if(goldK>.5)gMeshes.forEach(m=>m.material=GM.gold)}
   if(hatT>=0){hatT+=dt;const y=hatT<.6?9*(1-hatT/.6)**2+.8:.8+Math.abs(Math.sin((hatT-.6)*9))*.25*Math.max(0,1-(hatT-.6)*2.5);G.hat.position.set(0,y,0);if(hatT>.6&&hatT-dt<=.6){shake=.5;G.hat.getWorldPosition(gHead);const[x,y2]=scr(gHead);shine(x+25,y2-10)}}
   if(fwT>=0){fwT+=dt;const p=fw.geometry.attributes.position.array,u=fw.userData;for(let i=0;i<p.length/3;i++){const q=ease(cl((fwT-u.dl[i])/1.1)),o=u.orig[i];p[i*3]=o[0]+(u.tg[i*3]-o[0])*q+Math.sin(fwT*3+i)*.03;p[i*3+1]=o[1]+(u.tg[i*3+1]-o[1])*q-Math.max(0,fwT-4.5)**2*1.5;p[i*3+2]=u.tg[i*3+2]}fw.geometry.attributes.position.needsUpdate=true;fw.material.opacity=Math.max(0,.7+Math.sin(fwT*8)*.3-Math.max(0,fwT-4.5)*.5)}
   if(egg){egg.userData.v-=9.8*dt;egg.position.y=Math.max(-.6,egg.position.y+egg.userData.v*dt)}
   sh.pink.intensity=8+Math.abs(Math.sin(g*4))*(goldK>0?14:3);
   // speech bubble: typewriter + beak flaps + readable auto-advance (138 wpm)
   if(dlgOn){if(typed<full.length){typed=Math.min(full.length,typed+dt*38);talk=1;clearTimeout(autoT);if(typed>=full.length){const w=full.split(/\s+/).length;autoT=setTimeout(()=>{if(dlgOn&&!done)next()},Math.max(2500,w*435+1500))}}else talk=0;
    G.beakL.rotation.x=talk?Math.abs(Math.sin(g*16))*.5:0;bub.textContent=full.slice(0,Math.floor(typed));const sm=document.createElement('small');sm.textContent=typed<full.length?'':'Enter / tap ▶';bub.append(sm);
    G.head.getWorldPosition(gHead);gHead.y+=.2;const[x,y]=scr(gHead);bub.style.left=Math.max(8,Math.min(innerWidth-bub.offsetWidth-8,x+70))+'px';bub.style.top=Math.max(innerHeight*.11+bub.offsetHeight+10,y-30)+'px'}}
  else sh.u(t);
  ren.render(sh.s,cam)}
 oR(loop);
}
})();
