/* DevDen Toolkit 5.2.2: local, transactional workspace storage. No network dependency. */
'use strict';
(()=>{
 const DB='devden-toolkit-local-v1', STORE='records', META='@legacy-import-v1';
 const cache=new Map(), committed=new Map(), pending=new Map();
 let db=null, running=false, scheduled=false, failure=null, initialized=false, idle=[];
 const managed=k=>/^devden[-.]/i.test(k);
 const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('IndexedDB request failed'))});
 const done=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=t.onerror=()=>reject(t.error||Error('IndexedDB transaction aborted'))});
 function transaction(mode){if(mode==='readwrite'){try{return db.transaction(STORE,mode,{durability:'strict'})}catch{}}return db.transaction(STORE,mode)}
 function status(){return failure?'error':!initialized||running||scheduled||pending.size?'pending':'saved'}
 function notify(){const s=status();window.dispatchEvent(new CustomEvent('devden-storage-status',{detail:{status:s,error:failure?.message||''}}));const banner=document.getElementById('devden-storage-alert');if(s==='error'){
   const n=banner||document.createElement('div');n.id='devden-storage-alert';n.setAttribute('role','alert');Object.assign(n.style,{position:'fixed',bottom:'12px',right:'12px',zIndex:'99999',maxWidth:'460px',padding:'12px',background:'#842d32',color:'#fff',borderRadius:'6px'});n.textContent='Local save failed. Keep this tab open and export a project backup. '+failure.message+' ';const b=document.createElement('button');b.textContent='Retry save';b.onclick=()=>{if(!initialized){location.reload();return}failure=null;schedule()};n.append(b);if(typeof window.DevDenDownloadRecovery==='function'){const backup=document.createElement('button');backup.textContent='Download project backup';backup.onclick=()=>window.DevDenDownloadRecovery();n.append(backup)}if(!banner)document.body.append(n);
 }else banner?.remove();if(s!=='pending'){const waiters=idle;idle=[];for(const w of waiters)s==='saved'?w.resolve():w.reject(failure)}}
 function schedule(){if(!initialized||running||scheduled||failure||!pending.size){notify();return}scheduled=true;queueMicrotask(flush);notify()}
 async function flush(){scheduled=false;if(running||failure||!pending.size){notify();return}running=true;const batch=new Map(pending);pending.clear();notify();try{
   const tx=transaction('readwrite'),completion=done(tx),store=tx.objectStore(STORE);completion.catch(()=>{});
   // Compare within the write transaction, so stale tabs cannot overwrite another tab's project.
   let conflict=null;for(const [key,value] of batch){const r=store.get(key);r.onsuccess=()=>{const actual=r.result?.value??null,expected=committed.get(key)??null;if(actual!==expected){conflict=Error('Another Toolkit tab changed this data. Export your backup before reloading.');tx.abort();return}if(value===null)store.delete(key);else store.put({key,value})};}
   try{await completion}catch(e){throw conflict||e}for(const [key,value] of batch){if(value===null)committed.delete(key);else committed.set(key,value)}
 }catch(e){for(const [k,v] of batch)if(!pending.has(k))pending.set(k,v);failure=e instanceof Error?e:Error(String(e));}finally{running=false;if(pending.size&&!failure)schedule();else notify()}}
 function set(key,value){key=String(key);if(!initialized)throw Error('Local database is not ready');if((cache.get(key)??null)===value)return;if(value===null)cache.delete(key);else cache.set(key,value);pending.set(key,value);schedule()}
 function legacyEntries(){const result=new Map();let storage;try{storage=window.localStorage;for(let i=0;i<storage.length;i++){const key=storage.key(i);if(managed(key)){const value=storage.getItem(key);if(value!==null)result.set(key,value)}}}catch(e){if(location.protocol!=='file:')throw e}return result}
 async function open(){
   db=await new Promise((resolve,reject)=>{if(!window.indexedDB){reject(Error('IndexedDB is unavailable in this browser'));return}const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'key'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('Unable to open local database'));r.onblocked=()=>reject(Error('Close other Toolkit tabs and reload to open storage'))});
   db.onversionchange=()=>{db.close();failure=Error('Local database changed in another tab. Export a backup and reload.');notify()};
   // Import legacy values in a single transaction. Do not remove the originals, even after verification.
   const tx=transaction('readwrite'),completion=done(tx),store=tx.objectStore(STORE);completion.catch(()=>{});let imported=new Map();
   const existing=await req(store.getAll());const known=new Map(existing.map(r=>[r.key,r.value]));
   if(!known.has(META)){for(const [key,value] of legacyEntries())if(!known.has(key)){store.put({key,value});known.set(key,value);imported.set(key,value)}store.put({key:META,value:'1'})}
   const embedded=window.DEVDEN_EMBEDDED_CONFIG,ns=window.DEVDEN_STORAGE_NAMESPACE;
   if(embedded&&ns){const seedKey='@offline-seeded:'+ns;if(!known.has(seedKey)){for(const [key,value] of [['devden-toolkit-v2',embedded.state],['devden-topology-v1',embedded.topology],['devden-templates-v1',embedded.templates||[]]]){const full=key+'-'+ns;if(value!==undefined&&!known.has(full)){const raw=JSON.stringify(value);store.put({key:full,value:raw});imported.set(full,raw)}}store.put({key:seedKey,value:'1'})}}
   await completion;
   const read=transaction('readonly'),readDone=done(read);const records=await req(read.objectStore(STORE).getAll());await readDone;
   const verified=new Map(records.map(r=>[r.key,r.value]));for(const [key,value] of imported)if(verified.get(key)!==value)throw Error('Legacy migration verification failed. Original browser data was not changed.');
   for(const [key,value] of verified)if(!key.startsWith('@')){cache.set(key,value);committed.set(key,value)}initialized=true;
   if(!ns&&navigator.storage?.persisted&&navigator.storage?.persist)navigator.storage.persisted().then(p=>p||navigator.storage.persist()).catch(()=>{});
   return true;
 }
 const api={getItem:key=>{key=String(key);return managed(key)?cache.get(key)??null:localStorage.getItem(key)},setItem:(key,value)=>{key=String(key);if(managed(key))set(key,String(value));else localStorage.setItem(key,value)},removeItem:key=>{key=String(key);if(managed(key))set(key,null);else localStorage.removeItem(key)},status,whenIdle:()=>status()==='saved'?Promise.resolve():status()==='error'?Promise.reject(failure):new Promise((resolve,reject)=>idle.push({resolve,reject})),retry:()=>{if(!initialized)return;failure=null;schedule()},ready:null};
 window.DevDenStorage=api;api.ready=open().then(result=>{notify();return result},error=>{failure=error instanceof Error?error:Error(String(error));notify();throw error});api.ready.catch(()=>{});
 window.addEventListener('beforeunload',e=>{if(status()!=='saved'){e.preventDefault();e.returnValue=''}});
 // The app calls this after its own beforeunload handler has committed the Notes editor.
 api.guardUnload=e=>{if(status()!=='saved'){e.preventDefault();e.returnValue=''}};
 window.DevDenBoot=async scripts=>{try{await api.ready;for(const item of scripts){await new Promise((resolve,reject)=>{const s=document.createElement('script');if(typeof item==='string'){s.src=item;s.onload=resolve;s.onerror=()=>reject(Error('Could not load '+item));document.body.append(s)}else{s.textContent=item.code;document.body.append(s);resolve()}})}window.dispatchEvent(new Event('devden-boot-ready'));window.DevDenBootComplete=true; }catch(e){const n=document.getElementById('content')||document.body;n.textContent='Toolkit could not open local storage. No original data was removed. '+e.message+' ';const b=document.createElement('button');b.textContent='Retry / reload';b.onclick=()=>location.reload();n.append(b)}};
})();
