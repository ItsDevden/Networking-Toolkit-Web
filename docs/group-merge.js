'use strict';
/* Three-way merge of independent project edits. Does not silently overwrite
   concurrent changes to the same scalar field. Shared by browser and tests. */
(function(root){
 const same=(a,b)=>{if(a===b)return true;if(a===null||b===null||typeof a!==typeof b||typeof a!=='object')return false;if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>same(x,b[i]));const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&ak.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))};
 const clone=x=>x===undefined?undefined:structuredClone(x);
 // Safely interleave two independent single-span edits to the same HTML page.
 // This is not a CRDT: complex concurrent formatting or overlapping edits remain conflicts.
 function mergeNoteHtml(base,ours,theirs){
  if(typeof base!=='string'||typeof ours!=='string'||typeof theirs!=='string')return null;
  const edit=(next)=>{let a=0;while(a<base.length&&a<next.length&&base[a]===next[a])a++;
   let b=base.length,n=next.length;while(b>a&&n>a&&base[b-1]===next[n-1]){b--;n--}
   return {start:a,end:b,replacement:next.slice(a,n)};};
  const a=edit(ours),b=edit(theirs);
  if(a.start===b.start&&a.end===b.end&&a.replacement===b.replacement)return ours;
  if(a.start===b.start&&a.end===a.start&&b.end===b.start){
   // Deterministic ordering after revision CAS: remote insertion first, then local.
   return base.slice(0,a.start)+b.replacement+a.replacement+base.slice(a.end);
  }
  const first=a.start<b.start?a:b,second=first===a?b:a;
  if(first.end>second.start)return null;
  return base.slice(0,first.start)+first.replacement+base.slice(first.end,second.start)+second.replacement+base.slice(second.end);
 }
 function reconcile(base,ours,theirs,path='',conflicts=[]){
  if(same(ours,theirs))return clone(ours);
  if(same(ours,base))return clone(theirs);
  if(same(theirs,base))return clone(ours);
  if(/^\/topology\/(counter|zoneCounter|noteCounter)$/.test(path)&&typeof ours==='number'&&typeof theirs==='number')return Math.max(ours,theirs);
  // Merge independent checklist checkbox toggles by membership, rather than whole array.
  if(/^\/state\/checklistDevices\/[^/]+\/checked$/.test(path)&&[base,ours,theirs].every(a=>Array.isArray(a)&&a.every(x=>typeof x==='string'))){const all=new Set([...base,...ours,...theirs]);return [...all].filter(x=>{const b=base.includes(x),o=ours.includes(x),t=theirs.includes(x);return o===b?t:t===b?o:o})}
  // Position-only collisions are intentionally cooperative. The server's
  // atomic move RPC serializes completed drags; its committed x/y wins.
  // Other fields keep ordinary three-way conflict protection.
  if(/^\/topology\/(devices|zones|notes)\/[^/]+\/(x|y)$/.test(path))return clone(theirs);
  if(path.endsWith('/html')){const joined=mergeNoteHtml(base,ours,theirs);if(joined!==null)return joined;}
  const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  if(plain(ours)&&plain(theirs)&&plain(base)){
   const result={};
   for(const key of new Set([...Object.keys(base),...Object.keys(ours),...Object.keys(theirs)])){
    const value=reconcile(base[key],ours[key],theirs[key],path+'/'+key,conflicts);
    if(value!==undefined)result[key]=value;
   }
   return result;
  }
  if(path.startsWith('/state/sketches/')&&base===undefined&&Array.isArray(ours)&&Array.isArray(theirs))base=[];
  const indexed=a=>Array.isArray(a)&&a.every(x=>plain(x)&&typeof x.id==='string');
  if(base===undefined&&indexed(ours)&&indexed(theirs))base=[];
  if(indexed(base)&&indexed(ours)&&indexed(theirs)){
   const b=new Map(base.map(x=>[x.id,x])),o=new Map(ours.map(x=>[x.id,x])),t=new Map(theirs.map(x=>[x.id,x]));
   const common=base.map(x=>x.id).filter(id=>o.has(id)&&t.has(id));const commonSet=new Set(common),order=a=>a.map(x=>x.id).filter(id=>commonSet.has(id));const oo=order(ours),tt=order(theirs),oc=!same(oo,common),tc=!same(tt,common);if(oc&&tc&&!same(oo,tt))conflicts.push(path+'/order');const primary=oc&&!tc?ours:theirs,secondary=primary===ours?theirs:ours;const ids=[...new Set([...primary.map(x=>x.id),...secondary.map(x=>x.id)])];
   return ids.map(id=>reconcile(b.get(id),o.get(id),t.get(id),path+'/'+id,conflicts)).filter(x=>x!==undefined);
  }
  // An edit to the exact same field is not safely mergeable.
  conflicts.push(path||'/');return clone(theirs);
 }
 root.DevDenMerge={reconcile,same,mergeNoteHtml};
})(typeof window==='undefined'?globalThis:window);
