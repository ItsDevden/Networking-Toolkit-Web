from pathlib import Path
import hashlib,re,json
root=Path(__file__).resolve().parents[1]
docs=root/'docs'; html=(docs/'index.html').read_text()
assets=sorted(set(re.findall(r'"([^"\s]+\?v=[a-f0-9]+)"',html)))
assets=['./index.html']+['./'+a for a in assets]
version=hashlib.sha256(html.encode()).hexdigest()[:16]
sw=f'''/* DevDen offline application shell. */
const CACHE='devden-shell-{version}', ASSETS={json.dumps(assets)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{{for(const key of await caches.keys())if(key.startsWith('devden-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()}})()));
self.addEventListener('fetch',e=>{{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin)return;
 const base=new URL('./',self.location.href);if(r.mode==='navigate'&&(u.pathname===base.pathname||u.pathname===new URL('./index.html',base).pathname)){{e.respondWith((async()=>{{try{{return await fetch(r)}}catch{{return await (await caches.open(CACHE)).match(new URL('./index.html',base))||Response.error()}}}})());return}}
 if(ASSETS.some(a=>new URL(a,base).href===u.href))e.respondWith((async()=>{{const cache=await caches.open(CACHE);return await cache.match(r)||fetch(r)}})());
}});
'''
for dest in (docs,root/'Source'):(dest/'sw.js').write_text(sw)
