#!/usr/bin/env python3
"""Build index-games.html: the whole site (hub, games, 3D engine, scripts) in ONE file.
Works when double-clicked on a Chromebook/PC (no starter needed)."""
import json, os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd=lambda f:open(os.path.join(R,f),encoding='utf-8').read()
inline='<script>window.__THREE_BLOB=parent.__THREE_BLOB;window.__SINGLE=1</script>'+''.join('<script>'+rd(f).replace('</script','<\\/script')+'</script>' for f in ['event10k.js','health.js','account.js'])
TAG='<script src="event10k.js"></script><script src="health.js"></script><script src="account.js"></script>'
pages={}
for k in ['index','land','bean','gary','watch','boss','ches']:
    s=rd(k+'.html'); assert TAG in s, k
    s=s.replace(TAG,inline,1)
    for g in ['land','bean','gary','watch','boss','ches']: s=s.replace(f"location.href='{g}.html'",f"parent.__go('{g}')")
    s=s.replace('href="index.html"','href="javascript:parent.__go(\'index\')"').replace('href="./"','href="javascript:parent.__go(\'index\')"')
    if k=='ches':
        for v in ['three.min.js','OrbitControls.js','Reflector.js']: s=s.replace(f'<script src="vendor/ches/{v}"></script>','<script>'+rd('vendor/ches/'+v).replace('</script','<\\/script')+'</script>',1)
    pages[k]=s
J=lambda o:json.dumps(o,ensure_ascii=False).replace('</','<\\/')
out=f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>index.games</title>
<style>html,body{{margin:0;height:100%;background:#05010f;overflow:hidden}}iframe{{border:0;width:100%;height:100%;display:block}}</style></head><body>
<iframe id="f" allow="autoplay; fullscreen; camera; microphone; display-capture; clipboard-write" allowfullscreen></iframe>
<script>/* index.games offline pack: everything in one file. Built automatically from the GitHub repo. */
const PAGES={J(pages)};
window.__THREE_BLOB=URL.createObjectURL(new Blob([{J(rd('vendor/three.min.js'))}],{{type:'text/javascript'}}));
const F=document.getElementById('f');
window.__go=k=>{{if(!PAGES[k])k='index';if((location.hash.slice(1)||'index')!==k)history.pushState(null,'',k=='index'?location.pathname:'#'+k);F.srcdoc=PAGES[k];F.focus()}};
addEventListener('popstate',()=>{{const k=location.hash.slice(1)||'index';F.srcdoc=PAGES[k]||PAGES.index}});
F.srcdoc=PAGES[location.hash.slice(1)]||PAGES.index;F.focus();
</script></body></html>'''
open(os.path.join(R,'index-games.html'),'w',encoding='utf-8').write(out)
print('built index-games.html', len(out)//1024, 'KB')
