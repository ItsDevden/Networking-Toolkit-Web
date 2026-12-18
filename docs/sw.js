/* DevDen offline application shell. */
const CACHE='devden-shell-0842f1d1b02b4346', ASSETS=["./index.html", "./admin.js?v=c0e4a92323d2", "./app.js?v=01fe9cdc4f07", "./group-config.js?v=5dbe3a5074b4", "./group-merge.js?v=6982d38018a1", "./group.js?v=8f7d7d5aba44", "./logo.png?v=d3216b2ccce2", "./notes.css?v=03eb996d3db9", "./notes.js?v=493ca6ec588b", "./offline-source.js?v=ab0b2422298c", "./storage.js?v=b81d077b71d8", "./style.css?v=e9cec8580b17"];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('devden-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin)return;
 const base=new URL('./',self.location.href);if(r.mode==='navigate'&&(u.pathname===base.pathname||u.pathname===new URL('./index.html',base).pathname)){e.respondWith((async()=>{try{return await fetch(r)}catch{return await (await caches.open(CACHE)).match(new URL('./index.html',base))||Response.error()}})());return}
 if(ASSETS.some(a=>new URL(a,base).href===u.href))e.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(r)||fetch(r)})());
});
