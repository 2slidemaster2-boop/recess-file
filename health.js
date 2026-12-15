/* 🩺 index.games health check + 🔄 auto-update. Loaded on every page. */
(function(){
'use strict';
if(window.claude&&claude.use)return; // the claude.ai mirror has its own rules
const DB='https://index-game-50d9c-default-rtdb.firebaseio.com',FSU='https://firestore.googleapis.com/v1/projects/index-game-50d9c/databases/(default)/documents',KEY='AIzaSyB1_akTmDfQE5pxazuamTBdXQvuNdvJvbE';
const page=(location.pathname.split('/').pop()||'index.html').replace('.html','')||'index';
// what each page needs
const NEED={index:['js','store','fs'],land:['js','gl','three','db','store'],bean:['js','gl','three','store'],gary:['js','gl','three','db','store'],watch:['js','db','rtc','store']}[page]||['js'];
const T=(ms,p)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r('timeout'),ms))]);
const ping=async(u,head)=>{try{const r=await T(15000,fetch(u,{cache:'no-store',method:head?'HEAD':'GET'}));return r.status<500}catch(e){return false}};
const CHECK={
 js:{n:'Modern JavaScript',fix:'Your browser is too old. Update your phone, or use Chrome.',t:()=>{try{new Function('class A{static{}};let b=null;b??=1;return b?.x');return typeof Promise=='function'&&'noModule' in document.createElement('script')}catch(e){return false}}},
 gl:{n:'3D graphics (WebGL)',fix:'Turn on hardware acceleration in browser settings, or try another browser.',t:()=>{try{const c=document.createElement('canvas');return!!(c.getContext('webgl2')||c.getContext('webgl'))}catch(e){return false}}},
 three:{n:'3D engine file',fix:'Blocked on all 3 servers (this site + 2 backups). Try mobile data or another Wi-Fi.',t:async()=>{for(const u of window.THREE_SRC||[new URL('vendor/three.min.js',location.href).href])if(await ping(u,1))return true;return false}},
 db:{n:'Live database (firebaseio.com)',fix:'This Wi-Fi blocks the live server. Try mobile data or another network.',t:()=>ping(DB+'/watch/live.json')},
 fs:{n:'Save server (googleapis.com)',fix:'Leaderboards and saves are blocked on this Wi-Fi. Try mobile data.',t:()=>ping(FSU+'/plays/x?key='+KEY)},
 rtc:{n:'Live video (WebRTC)',fix:'Your browser cannot play live video. Update it or use Chrome/Safari.',t:()=>typeof RTCPeerConnection=='function'},
 store:{n:'Saving (localStorage)',fix:'Private/incognito mode or blocked cookies. Use a normal tab.',t:()=>{try{localStorage.setItem('_hc','1');localStorage.removeItem('_hc');return true}catch(e){return false}}}};
const css='#hc{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147482000;width:min(440px,94vw);background:#16101fee;color:#fff;border:2px solid #ffb020;border-radius:16px;padding:12px 14px;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 10px 40px #000a}#hc h4{margin:0 0 6px;font:900 16px system-ui;color:#ffb020}#hc li{margin:6px 0}#hc ul{margin:0;padding-left:18px}#hc small{display:block;opacity:.75;font-weight:500}#hc button{margin-top:8px;background:#ffb020;color:#000;border:0;border-radius:10px;padding:7px 14px;font:800 14px system-ui;cursor:pointer}#hc button+button{background:#fff2;color:#fff;margin-left:6px}'+
 '#hup{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147482001;background:linear-gradient(90deg,#9147ff,#22a6ff);color:#fff;font:800 15px system-ui;padding:10px 14px;border-radius:14px;box-shadow:0 8px 30px #0008;display:flex;gap:10px;align-items:center;max-width:94vw}#hup button{border:0;border-radius:9px;padding:6px 12px;font:800 13px system-ui;cursor:pointer;background:#fff;color:#5a1fd0}#hup button.l{background:#fff3;color:#fff}';
let styled=false;const style=()=>{if(styled)return;styled=true;const s=document.createElement('style');s.textContent=css;document.head.append(s)};
async function run(show){const bad=[];for(const k of NEED){let ok;try{ok=await CHECK[k].t()}catch(e){ok=false}if(!ok)bad.push(CHECK[k])}
 const old=document.getElementById('hc');if(old)old.remove();
 if(!bad.length){if(show)alertOk();return bad}
 if(!show&&sessionStorage.getItem('hc_x')==page)return bad;
 style();const d=document.createElement('div');d.id='hc';d.innerHTML='<h4>🧩 This page is missing something</h4><ul></ul><button class="r">🔁 Check again</button><button class="x">Close</button>';
 const ul=d.querySelector('ul');bad.forEach(b=>{const li=document.createElement('li');li.textContent='❌ '+b.n;const sm=document.createElement('small');sm.textContent='👉 '+b.fix;li.append(sm);ul.append(li)});
 d.querySelector('.r').onclick=()=>{d.remove();run(true)};d.querySelector('.x').onclick=()=>{d.remove();try{sessionStorage.setItem('hc_x',page)}catch(e){}};
 document.body.append(d);return bad}
function alertOk(){style();const d=document.createElement('div');d.id='hc';d.style.borderColor='#5dff8a';d.innerHTML='<h4 style="color:#5dff8a">✅ Everything this page needs works!</h4>';document.body.append(d);setTimeout(()=>d.remove(),2500)}
window.indexHealth=()=>run(true);
addEventListener('load',()=>setTimeout(()=>run(false),2500));

/* 🔄 auto-update: GitHub Pages sends Last-Modified; if the live page is newer than the one we are running, update */
const here=Date.parse(document.lastModified)||Date.now();let shown=false;
const busy=()=>!!document.getElementById('ev10k')||(page=='index'&&document.documentElement.classList.contains('playing'))||(page=='index'&&document.body&&document.body.classList.contains('playing'))||page=='land'||page=='bean'||page=='watch'||(page=='gary'&&document.hasFocus()&&Date.now()-lastAct<20000);
let lastAct=0;['pointerdown','keydown'].forEach(e=>addEventListener(e,()=>lastAct=Date.now(),true));
async function upd(){if(shown||document.hidden||!/^https?:/.test(location.protocol))return;try{const r=await fetch(location.href.split('#')[0],{method:'HEAD',cache:'no-store'});const lm=Date.parse(r.headers.get('last-modified')||'');if(!lm||lm<=here+3000)return;shown=true;banner()}catch(e){}}
function banner(){style();const d=document.createElement('div');d.id='hup';let n=8;const auto=!busy();d.innerHTML='<span>🆕 index.games just got updated!</span><button>Update now</button>'+(auto?'<button class="l">Later</button>':'');document.body.append(d);
 const go=()=>location.reload();d.querySelector('button').onclick=go;
 if(auto){const sp=d.querySelector('span'),l=d.querySelector('.l');let tm=setInterval(()=>{n--;sp.textContent='🆕 New update! Refreshing in '+n+'s…';if(n<=0){clearInterval(tm);if(busy()){sp.textContent='🆕 index.games just got updated!';l.remove()}else go()}},1000);l.onclick=()=>{clearInterval(tm);d.remove()}}}
setTimeout(upd,4000);setInterval(upd,60000);addEventListener('visibilitychange',()=>{if(!document.hidden)upd()});
})();
