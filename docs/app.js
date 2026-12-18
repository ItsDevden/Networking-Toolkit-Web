'use strict';
const toolkitStore=window.DevDenStorage||window.localStorage;
const $=id=>document.getElementById(id), el=(tag,attrs={},text='')=>{const e=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));e.textContent=text;return e};
const sections=[['WORKSPACE',[['Get Started','wizard'],['Projects','workspace']]],['NETWORK PLANNING',[['Topology','topology'],['IP-Plan','chart'],['VLSM Planner','vlsm'],['VLAN Planner','vlan']]],['DOCUMENTATION',[['Notes','notes'],['Export','export']]],['IMPLEMENTATION',[['Design Review','audit'],['Verification','verify'],['Access Matrix','matrix'],['Configuration Builder','config']]],['REFERENCE',[['Subnetting','ipv4'],['OSI Model','osi'],['Prefix Guide','prefixguide']]],['PREFERENCES',[['Settings','settings']]]];
const nav=$('navigation'),content=$('content');let active='ipv4',selectedGroup=0;
const defaults={userMatrix:{users:[],groups:[],resources:[],grants:[]},sketches:{},flsm:1,v6flsm:4,ipRows:[Array(8).fill('')],flsmInventory:[],vlsmInventory:[],columnWidths:{},vlsm:[],vlsmPlans:[],cli:'Basic setup',osiLayer:7,osiStep:0,osiDirection:'send',osiScenario:'web',checklistDevices:[],checklistSelected:null,ipv4:0,ipv6:Array(8).fill('0000'),fields:{},notes:{version:1,pages:[],selected:null}};
function loadState(){try{const saved=JSON.parse(toolkitStore.getItem(toolkitStorageKey('devden-toolkit-v2'))||'null');if(!saved||typeof saved!=='object')return structuredClone(defaults);const out={...structuredClone(defaults),...saved};if(!Array.isArray(out.ipRows)||!Array.isArray(out.vlsm)||!Array.isArray(out.ipv6)||out.ipv6.length!==8||!out.fields||typeof out.fields!=='object')return structuredClone(defaults);if(!Array.isArray(out.flsmInventory))out.flsmInventory=out.ipRows.filter(r=>Array.isArray(r)&&r.some(v=>String(v??'').trim()));if(!Array.isArray(out.vlsmInventory))out.vlsmInventory=[];if(!out.columnWidths||typeof out.columnWidths!=='object')out.columnWidths={};for(const key of ['flsmInventory','vlsmInventory'])out[key]=out[key].filter(r=>Array.isArray(r)&&r.length===8).slice(0,10000).map(r=>r.map(v=>String(v??'')));out.ipRows=out.ipRows.filter(r=>Array.isArray(r)&&r.length===8).slice(0,10000).map(r=>r.map(v=>String(v??'')));out.vlsm=out.vlsm.filter(r=>Array.isArray(r)&&r.length===3).slice(0,4096).map(r=>r.map(v=>String(v??'')));out.ipv4=Number.isInteger(out.ipv4)&&out.ipv4>=0&&out.ipv4<=65535?out.ipv4:0;out.ipv6=out.ipv6.map(v=>/^[a-fA-F0-9]{4}$/.test(v)?v:'0000');return out}catch{return window.DEVDEN_EMBEDDED_CONFIG?.state?{...structuredClone(defaults),...structuredClone(window.DEVDEN_EMBEDDED_CONFIG.state)}:structuredClone(defaults)}}
let state=loadState(),history=[JSON.stringify(state)],historyIndex=0,restoring=false;
function storageWarning(key,error){let notice=document.getElementById('storage-warning');if(!notice){notice=el('div',{id:'storage-warning',role:'alert'});Object.assign(notice.style,{position:'fixed',bottom:'12px',right:'12px',zIndex:'99999',background:'#842d32',color:'#fff',padding:'12px',maxWidth:'420px',borderRadius:'6px'});document.body.append(notice)}notice.textContent='Saving failed ('+key+'). Keep this tab open and export a project backup. '+error.message;}
function checkpoint(){if(restoring)return;const snapshot=JSON.stringify(state);const key=toolkitStorageKey('devden-toolkit-v2');try{if(snapshot===history[historyIndex]&&toolkitStore.getItem(key)===snapshot)return;toolkitStore.setItem(key,snapshot)}catch(e){storageWarning('workspace',e);return false}if(snapshot!==history[historyIndex]){history=history.slice(0,historyIndex+1);history.push(snapshot);while(history.length>100||history.length>2&&history.reduce((n,x)=>n+x.length,0)>24_000_000)history.shift();historyIndex=history.length-1;}window.dispatchEvent(new Event('devden-state-updated'));return true;}
function travelHistory(direction){if(window.DevDenCollab?.isGroupActive?.())return;const next=historyIndex+direction;if(next<0||next>=history.length)return;historyIndex=next;restoring=true;state=JSON.parse(history[next]);unifiedSyncTopology();topoSave();navigate(active);restoring=false;try{toolkitStore.setItem(toolkitStorageKey('devden-toolkit-v2'),history[next])}catch{}}
document.addEventListener('keydown',e=>{if(active==='topology')return;if(!(e.ctrlKey||e.metaKey)||e.altKey)return;const target=e.target;if(target.closest('input,textarea,[contenteditable="true"]'))return;const key=e.key.toLowerCase();if(key==='z'){e.preventDefault();travelHistory(e.shiftKey?1:-1)}else if(key==='y'){e.preventDefault();travelHistory(1)}});
document.addEventListener('change',e=>{if(active==='cli'||!content.contains(e.target))return;const inp=e.target;if(!inp.id||!['INPUT','SELECT'].includes(inp.tagName)||!['parent','target','count','prefix','group','decimal','hex','binary'].includes(inp.id))return;if(active==='vlsm'&&inp.id==='parent')return;if(inp.id==='decimal'||inp.id==='hex'||inp.id==='binary'||(active==='ipv6'&&inp.id==='group'))return;state.fields[active+':'+inp.id]=inp.value;checkpoint()});
function navigate(k){if(active==='export'&&typeof ux53BeforeLeave==='function'&&!ux53BeforeLeave())return;if(active==='config'&&typeof cli51BeforeLeave==='function'&&!cli51BeforeLeave())return;if(active==='chart'&&lanInline&&!lanFinishInline(true))return;if(window.DevDenSketch)window.DevDenSketch.leave();if(active==='notes'&&k!=='notes')notesLeavePage();content.classList.remove('notes-content');document.body.classList.remove('topo-fullscreen','chart-fullscreen');active=k;[...nav.querySelectorAll('button')].forEach(b=>b.classList.toggle('active',b.dataset.key===({'ipv6':'ipv4','flsm':'vlsm','v6flsm':'vlsm','checklist':'config'}[k]||k)));({workspace:renderWorkspace,audit:renderAudit,config:renderConfig,wizard:renderWizard,verify:renderVerification,settings:renderSettings,export:renderUnifiedExport,ipv4:renderIpv4,ipv6:renderIpv6,vlsm:renderVlsm,vlan:renderVlan52,flsm:renderFlsm,v6flsm:renderV6Flsm,commands:renderCommands,reference:renderReference,troubleshooting:renderTroubleshooting,cli:renderCli,checklist:renderChecklist,chart:renderNetworkChart,matrix:renderUserMatrix,topology:renderTopology,osi:renderOSI,prefixguide:renderPrefixGuide,notes:()=>renderNotes()}[k])();polishWorkspace();if(['vlsm','flsm','v6flsm'].includes(k))plannerTabs51();if(k==='checklist')configTabs51('checklist');if(typeof unifiedCleanControls==='function')unifiedCleanControls();window.DevDenSketch?.render();rememberToolkitView(k);}
for(const [group,items] of sections){const section=el('section',{class:'nav-section','data-nav-group':group});section.append(el('div',{class:'nav-title'},group));nav.append(section);for(const [name,k] of items){const b=el('button',{'data-key':k},'');b.title=name;b.setAttribute('aria-label',name);const icon=el('i',{class:'nav-icon','aria-hidden':'true'});icon.innerHTML=navIcon(k);b.append(icon,el('span',{},name));b.onclick=()=>navigate(k);section.append(b)}}$('logo').onclick=()=>$('sidebar').classList.toggle('collapsed');
const title=(t,sub='')=>{
 content.innerHTML='';
 const heading=el('div',{class:'tool-title-row'});
 heading.append(el('h1',{},t));
 if(['ipv4','ipv6','flsm','v6flsm'].includes(active)){
  const modes=el('div',{class:'tool-mode-switch','role':'group','aria-label':'IP version'});
  const flsm=['flsm','v6flsm'].includes(active);
  for(const [name,key] of [['IPv4',flsm?'flsm':'ipv4'],['IPv6',flsm?'v6flsm':'ipv6']]){
   const b=el('button',{'type':'button','class':active===key?'selected':'','aria-pressed':String(active===key)},name);
   b.onclick=()=>navigate(key);modes.append(b);
  }
  heading.append(modes);
 }
 content.append(heading);
 document.body.dataset.tool=active;
};
const field=(label,id,value='',type='text')=>`<label>${label} <input id="${id}" type="${type}" value="${esc(state.fields[active+':'+id]??value)}"></label>`;
const btn=(text,id)=>`<button id="${id}">${text}</button>`;
function resetScope(kind){
 const names={flsm:'FLSM calculator',vlsm:'VLSM table',flsmInventory:'FLSM IP Plan',vlsmInventory:'VLSM IP Plan',ipv4:'IPv4 Subnetting',ipv6:'IPv6 Subnetting',v6flsm:'IPv6 FLSM'};
 return patchConfirm('Reset '+names[kind]+'?', 'This clears its saved values and column widths. LAN documentation is not affected.',()=>resetScopeConfirmed(kind));
}
function resetScopeConfirmed(kind){
 if(kind==='flsm'){state.flsm=defaults.flsm;delete state.columnWidths['flsm-results'];}
 else if(kind==='vlsm'){state.vlsm=[];delete state.columnWidths['vlsm-results'];}
 else if(kind==='flsmInventory'||kind==='vlsmInventory'){state[kind]=[];delete state.columnWidths[kind.replace('Inventory','')+'-inventory'];}
 else if(kind==='ipv4'){state.ipv4=defaults.ipv4;}
 else if(kind==='ipv6'){state.ipv6=[...defaults.ipv6];selectedGroup=0;}
 else if(kind==='v6flsm'){state.v6flsm=defaults.v6flsm;}
 const fieldKey=kind.endsWith('Inventory')?null:kind;
 if(fieldKey)for(const key of Object.keys(state.fields))if(key.startsWith(fieldKey+':'))delete state.fields[key];
 checkpoint();navigate(active);
}
function wireReset(kind,id='reset'){const button=$(id);if(button)button.onclick=()=>resetScope(kind)}

const headers=(columns)=>`<div class="table-wrap"><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody id="results"></tbody></table></div>`;
const status=()=>'<div id="status" class="status"></div>';
function setStatus(s,err=false){$('status').textContent=s;$('status').classList.toggle('error',err);if(['flsm','v6flsm'].includes(active))updateAllocation()}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderRows(rows){$('results').innerHTML=rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}
function getRows(){return [...$('results').querySelectorAll('tr')].map(tr=>[...tr.children].map(td=>td.textContent))}
function copyTable(){const lines=[...content.querySelectorAll('table tr')].map(tr=>[...tr.children].map(c=>c.innerText).join('\t')).join('\n');copyValue(lines,$('copy'))}
function fallbackCopy(s){const ta=el('textarea');ta.value=s;document.body.append(ta);ta.select();document.execCommand('copy');ta.remove()}
function download(name,body,mime='text/plain'){const a=el('a');a.href=URL.createObjectURL(new Blob([body],{type:mime}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function csv(rows){return rows.map(r=>r.map(c=>'"'+String(c).replaceAll('"','""')+'"').join(',')).join('\r\n')}
function exportCSV(filename){const rows=[...content.querySelectorAll('table tr')].map(tr=>[...tr.children].map(c=>c.innerText));download(filename,'\ufeff'+csv(rows),'text/csv')}
function xmlSafe(v){return String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))}
function zipArchive(entries){const encoder=new TextEncoder(),chunks=[],directory=[];let offset=0;const u16=n=>[n&255,(n>>>8)&255],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];let crcTable=Array.from({length:256},(_,i)=>{let n=i;for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});for(const [name,body] of entries){const nb=encoder.encode(name),data=encoder.encode(body);let crc=0xffffffff;for(const b of data)crc=crcTable[(crc^b)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;const local=new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0),...nb]);chunks.push(local,data);directory.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset),...nb]));offset+=local.length+data.length}const directorySize=directory.reduce((a,b)=>a+b.length,0),end=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(entries.length),...u16(entries.length),...u32(directorySize),...u32(offset),...u16(0)]);return new Blob([...chunks,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
function exportStyledExcel(filename,sections){
 const letters=n=>{let result='';for(n++;n;n=Math.floor((n-1)/26))result=String.fromCharCode(65+(n-1)%26)+result;return result};
 const colors={head:'FF243142',odd:'FF304155',even:'FF202C3C',section:'FF243142',edge:'FF101820'};
 const styleXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="11"/><name val="Aptos"/><color rgb="FF000000"/></font><font><sz val="11"/><name val="Aptos"/><color rgb="FFE1E8F1"/></font><font><b/><sz val="11"/><name val="Aptos"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="13"/><name val="Aptos"/><color rgb="FFFFFFFF"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="${colors.head}"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="${colors.odd}"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="${colors.even}"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="${colors.edge}"/></left><right style="thin"><color rgb="${colors.edge}"/></right><top style="thin"><color rgb="${colors.edge}"/></top><bottom style="thin"><color rgb="${colors.edge}"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" indent="1"/></xf><xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" indent="1"/></xf><xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" indent="1"/></xf><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" indent="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 const entries=[['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Network Plan" sheetId="1" r:id="rId1"/></sheets></workbook>'],['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],['xl/styles.xml',styleXml]];
 let pos=1,maxcols=1;const rows=[],widths=[];
 const merges=[];
 const add=(cells,kind,stripe=0,width=0)=>{const number=pos++;if(kind==='gap'){rows.push(`<row r="${number}" ht="17" customHeight="1"/>`);return}const style=kind==='section'?4:kind==='header'?1:stripe%2?3:2;const height=kind==='section'?27:kind==='header'?28:25;const count=kind==='section'?2:Math.max(width,cells.length);const xml=Array.from({length:count},(_,i)=>{const value=kind==='section'&&i===1?'':String(cells[i]??'');const at=`${letters(i)}${number}`;return value?`<c r="${at}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlSafe(value)}</t></is></c>`:`<c r="${at}" s="${style}"/>`}).join('');if(kind==='section')merges.push(`A${number}:B${number}`);rows.push(`<row r="${number}" ht="${height}" customHeight="1">${xml}</row>`)};
 sections.forEach((section,i)=>{const rowsData=section.rows||[],head=rowsData[0]||[];if(i)add([], 'gap');maxcols=Math.max(maxcols,head.length);add([section.name],'section');add(head,'header',0,head.length);const entries=rowsData.slice(1).filter(row=>row.some(value=>String(value??'').trim()));const size=entries.length;for(let j=0;j<size;j++)add(entries[j]||[],'data',j,head.length);const sectionWidths=section.widths||[];head.forEach((header,k)=>{const desired=Math.round((Number(sectionWidths[k])||Math.max(125,String(header).length*11+30))/7);widths[k]=Math.max(widths[k]||0,Math.min(65,Math.max(15,desired)))})});
 const cols=Array.from({length:maxcols},(_,i)=>`<col min="${i+1}" max="${i+1}" width="${widths[i]||19}" customWidth="1"/>`).join('');const xml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${letters(maxcols-1)}${pos-1}"/><sheetViews><sheetView workbookViewId="0" showGridLines="1"/></sheetViews><sheetFormatPr defaultRowHeight="22"/><cols>${cols}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(ref=>`<mergeCell ref="${ref}"/>`).join('')}</mergeCells><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;entries.push(['xl/worksheets/sheet1.xml',xml]);download(filename,zipArchive(entries),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}
function exportExcel(filename){const table=content.querySelector('table');const rows=[...table.rows].map(tr=>[...tr.cells].map(c=>c.textContent.trim()));exportStyledExcel(filename.replace(/\.xls$/i,'.xlsx'),[{name:'Calculated Subnets',rows:rows,widths:[]}])}
function wireExports(label){$('copy').onclick=copyTable;if($('csv'))$('csv').onclick=()=>exportCSV(label+'.csv');if($('excel'))$('excel').onclick=()=>exportExcel(label+'.xlsx')}
function calculateVlsmData(value,rows){
   value=value.trim();const parts=value.split('/');if(parts.length>2)throw Error('Invalid starting IP/CIDR');const ip=parseIPv4(parts[0]);let start=ip,limit=2**32;
   if(parts.length===2){const parent=ipv4cidr(value);start=parent.net;limit=start+parent.size}
   let next=start,allocated=0,gaps=0;const results=new Map();const requests=[];
   for(let i=0;i<rows.length;i++){const r=rows[i],h=r.hosts.trim(),override=r.prefix.trim().replace(/^\//,'');if(!h&&!override)continue;
     if(h&&!/^[0-9]+$/.test(h))throw Error(`Row ${i+1}: Hosts Needed must be a positive whole number.`);const hosts=h?Number(h):0;if(hosts>4294967294||(h&&hosts<1))throw Error(`Row ${i+1}: Invalid host count.`);
     let prefix=30,size=4;if(override){if(!/^\d+$/.test(override)||+override>32)throw Error(`Row ${i+1}: manual prefix must be /0 to /32.`);prefix=+override;size=2**(32-prefix);if(hosts>(prefix>=31?size:size-2))throw Error(`Row ${i+1}: /${prefix} cannot hold ${hosts} hosts.`)}else{while(size<hosts+2&&prefix>0){size*=2;prefix--}}
     requests.push({i,prefix,size});
   }
   requests.sort((a,b)=>b.size-a.size);for(const r of requests){const aligned=Math.ceil(next/r.size)*r.size;if(aligned+r.size>limit)throw Error('Requests do not fit the starting network. Use a larger CIDR or reduce the hosts.');gaps+=aligned-next;next=aligned+r.size;allocated+=r.size;const network=aligned,broadcast=next-1,p=r.prefix,[first,last,hosts]=usable(network,p,r.size);results.set(r.i,{network:ip4(network),prefix:'/'+p,mask:ip4(p===0?0:(0xffffffff<<(32-p))>>>0),first,last,broadcast:p>=31?'—':ip4(broadcast),usable:hosts})}
 return {results,requests,allocated,gaps};
}
function parseIPv4(ip){const xs=ip.trim().split('.');if(xs.length!==4||xs.some(x=>!/^(0|[1-9]\d{0,2})$/.test(x)||+x>255))throw Error('Invalid IPv4 address');return xs.reduce((v,x)=>((v<<8)>>>0)+Number(x),0)>>>0}
function ip4(n){return [24,16,8,0].map(s=>(n>>>s)&255).join('.')}
function ipv4cidr(x){const a=x.trim().split('/');if(a.length!==2||!/^\d{1,2}$/.test(a[1])||+a[1]>32)throw Error('Enter a valid IPv4 CIDR, e.g. 10.0.0.0/24');const p=+a[1],ip=parseIPv4(a[0]),mask=p===0?0:(0xffffffff<<(32-p))>>>0;return {ip,p,mask,net:(ip&mask)>>>0,size:2**(32-p)}}
function usable(net,p,size){return p===32?[ip4(net),ip4(net),1]:p===31?[ip4(net),ip4(net+1),2]:[ip4(net+1),ip4(net+size-2),Math.max(0,size-2)]}
function netRow(i,net,p){const size=2**(32-p),[first,last,hosts]=usable(net,p,size);return[i,ip4(net),'/'+p,ip4(p===0?0:(0xffffffff<<(32-p))>>>0),first,last,ip4((net+size-1)>>>0),hosts]}
function renderFlsm(){title('FLSM PLANNER','Divide a parent IPv4 network into equal-sized subnets. Select the results table, then Enter / Backspace to change the count.');content.insertAdjacentHTML('beforeend',`<div class="toolbar">${field('Parent IPv4 / CIDR:','parent','10.0.0.0/24')}${field('Subnets needed:','count',state.flsm,'number')}${btn('Calculate','calc')}${btn('Reset','reset')}${btn('Copy table','copy')}${btn('Export CSV','csv')}${btn('Export Excel','excel')}</div>${headers(['#','Network ID','CIDR','Subnet mask','First usable','Last usable','Broadcast','Usable hosts'])}${status()}`);$('count').min=1;$('count').max=4096;function calc(){try{const c=ipv4cidr($('parent').value),n=Number($('count').value);if(!Number.isInteger(n)||n<1||n>4096)throw Error('Enter a whole subnet count from 1 to 4096');const extra=Math.ceil(Math.log2(n)),p=c.p+extra;if(p>32)throw Error('Not enough addresses for that many subnets');const size=2**(32-p);renderRows(Array.from({length:n},(_,i)=>netRow(i+1,c.net+i*size,p)));state.flsm=n;checkpoint();setStatus(`Parent: ${ip4(c.net)}/${c.p}  |  Each subnet: /${p}, ${usable(0,p,size)[2]} usable hosts  |  ${n} shown, ${2**extra} possible equal subnets (${2**extra-n} unused).`)}catch(e){renderRows([]);setStatus(e.message,true)}}$('calc').onclick=calc;$('count').onchange=calc;$('parent').onchange=calc;$('results').tabIndex=0;$('results').title='Click a result, then press Enter to add or Backspace to remove a subnet';$('results').onclick=()=>{$('results').focus()};$('results').onkeydown=e=>{if(e.key!=='Enter'&&e.key!=='Backspace')return;if(e.target.closest('input,textarea,[contenteditable=true]'))return;e.preventDefault();e.stopPropagation();const current=Number($('count').value)||1;$('count').value=Math.max(1,Math.min(4096,current+(e.key==='Enter'?1:-1)));calc()};wireExports('IPv4-FLSM');wireReset('flsm');calc();enableColumnResize('flsm-results',content.querySelector('#results').closest('table'))}
function expand6(address){let str=address.toLowerCase().split('%')[0];if(str.includes('.')){const i=str.lastIndexOf(':');if(i<0)throw Error('Invalid IPv6 address');const v=parseIPv4(str.slice(i+1));str=str.slice(0,i+1)+(v>>>16).toString(16)+':'+(v&65535).toString(16);}if(!/^[a-f0-9:]+$/.test(str)||str.includes(':::'))throw Error('Invalid IPv6 address');const parts=str.split('::');if(parts.length>2)throw Error('Invalid IPv6 address');const left=parts[0]?parts[0].split(':'):[],right=parts.length===2&&parts[1]?parts[1].split(':'):[];if([...left,...right].some(p=>p.length>4||!p||!/^[a-f0-9]+$/.test(p)))throw Error('Invalid IPv6 block');const missing=8-left.length-right.length;if(parts.length===1?missing!==0:missing<1)throw Error('Invalid IPv6 address');return [...left,...Array(missing).fill('0'),...right].map(x=>x.padStart(4,'0'))}
function parse6(s){return BigInt('0x'+expand6(s).join(''))}
function format6(v){const parts=v.toString(16).padStart(32,'0').match(/.{4}/g).map(p=>parseInt(p,16).toString(16));let bestStart=-1,bestLen=0;for(let i=0;i<8;){if(parts[i]!=='0'){i++;continue}let j=i;while(j<8&&parts[j]==='0')j++;if(j-i>bestLen&&j-i>=2){bestStart=i;bestLen=j-i}i=j}if(bestStart<0)return parts.join(':');const l=parts.slice(0,bestStart).join(':'),r=parts.slice(bestStart+bestLen).join(':');return l+'::'+r}
function cidr6(text){const a=text.trim().split('/');if(a.length!==2||!/^(\d{1,3})$/.test(a[1])||+a[1]>128)throw Error('Enter valid IPv6 CIDR e.g. 2001:db8:1234::/48');return{ip:parse6(a[0]),p:+a[1]}}
function renderV6Flsm(){title('FLSM PLANNER','Divide an IPv6 prefix into equal-sized subnetworks.');content.insertAdjacentHTML('beforeend',`<div class="toolbar">${field('IPv6 network / CIDR:','parent','2001:db8:1234::/48')}${field('Target prefix /','target',64,'number')}${field('Show:','count',state.v6flsm,'number')}${btn('Calculate','calc')}${btn('Reset','reset')}${btn('Copy table','copy')}${btn('Export Excel','excel')}</div>${headers(['#','Network ID','Prefix','Addresses per subnet'])}${status()}`);$('count').min=1;$('count').max=4096;$('target').min=0;$('target').max=128;function calc(){try{const c=cidr6($('parent').value),p=+$('target').value,n=Number($('count').value);if(!Number.isInteger(n)||n<1||n>4096)throw Error('Enter a whole subnet count from 1 to 4096');if(!Number.isInteger(p)||$('target').value.trim()===''||p<c.p||p>128)throw Error('Target prefix must be between parent prefix and /128');const avail=1n<<BigInt(p-c.p);if(BigInt(n)>avail)throw Error('Only '+avail+' subnets fit inside that parent');const base=(c.ip>>BigInt(128-c.p))<<BigInt(128-c.p),step=1n<<BigInt(128-p);renderRows(Array.from({length:n},(_,i)=>[i+1,format6(base+BigInt(i)*step),'/'+p,(1n<<BigInt(128-p)).toLocaleString('en-US')]));state.v6flsm=n;checkpoint();setStatus(`Parent /${c.p}  |  Target /${p}  |  ${n} shown  |  ${avail.toLocaleString()} possible subnets  |  Network bits: ${p}, interface bits: ${128-p}`)}catch(e){renderRows([]);setStatus(e.message,true)}}$('calc').onclick=calc;['parent','target','count'].forEach(id=>$(id).onchange=calc);$('results').tabIndex=0;const adjust=e=>{if(e.key!=='Enter'&&e.key!=='Backspace')return;if(e.target.matches('input,textarea,[contenteditable=true]'))return;e.preventDefault();$('count').value=Math.max(1,Math.min(4096,(+$('count').value||1)+(e.key==='Enter'?1:-1)));calc()};$('results').onkeydown=adjust;$('results').title='Click the table, then Enter adds or Backspace removes one subnet';$('results').onclick=()=>{$('results').focus()};wireExports('IPv6-FLSM');wireReset('v6flsm');calc()}
let vlsmActivePlan='base';
function vlsmExtraPlans(){return Array.isArray(state.vlsmPlans)?state.vlsmPlans.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&typeof p.parent==='string'&&Array.isArray(p.rows)):[]}
function vlsmPlanList(){return [{id:'base',name:state.fields['vlsm:baseName']||'Network 1',parent:state.fields['vlsm:parent']??'192.168.10.0/24',rows:state.vlsm},...vlsmExtraPlans()]}
function vlsmCurrentPlan(){return vlsmPlanList().find(p=>p.id===vlsmActivePlan)||vlsmPlanList()[0]}
function vlsmSet(plan,prop,value){if(plan.id==='base'){if(prop==='rows')state.vlsm=value;else state.fields[prop==='name'?'vlsm:baseName':'vlsm:parent']=value}else{const saved=state.vlsmPlans.find(p=>p.id===plan.id);if(!saved)return;saved[prop]=value}}
function vlsmPlanTabs(plan,flush){const bar=el('div',{class:'vlsm-plan-bar',id:'vlsm-plan-bar'}),tabs=el('div',{class:'tool-mode-switch vlsm-plan-tabs',role:'tablist','aria-label':'VLSM networks'});for(const p of vlsmPlanList()){const b=el('button',{type:'button',role:'tab','aria-selected':String(p.id===plan.id),class:p.id===plan.id?'selected':'',title:p.parent},p.name);b.onclick=()=>{flush();vlsmActivePlan=p.id;navigate('vlsm')};tabs.append(b)}bar.append(tabs);const add=el('button',{type:'button',id:'vlsm-plan-add',title:'Add an independent VLSM network'},'+ Network');add.onclick=()=>{flush();const name=prompt('Network name','Network '+(vlsmPlanList().length+1));if(!name?.trim())return;if(!Array.isArray(state.vlsmPlans))state.vlsmPlans=[];const id='vlsm-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));state.vlsmPlans.push({id,name:name.trim(),parent:'192.168.10.0/24',rows:[]});checkpoint();vlsmActivePlan=id;navigate('vlsm')};const rename=el('button',{type:'button',id:'vlsm-plan-rename'},'Rename');rename.onclick=()=>{flush();const name=prompt('Network name',plan.name);if(!name?.trim())return;vlsmSet(plan,'name',name.trim());checkpoint();navigate('vlsm')};bar.append(add,rename);if(plan.id!=='base'){const remove=el('button',{type:'button',id:'vlsm-plan-delete'},'Delete');remove.onclick=()=>{flush();patchConfirm('Delete '+plan.name+'?', 'Only this network and its calculation are removed.',()=>{state.vlsmPlans=state.vlsmPlans.filter(p=>p.id!==plan.id);delete state.columnWidths['vlsm-results-'+plan.id];checkpoint();vlsmActivePlan='base';navigate('vlsm')})};bar.append(remove)}content.querySelector('.tool-title-row').after(bar)}
function renderVlsm(){
 const plan=vlsmCurrentPlan();vlsmActivePlan=plan.id;const widthKey=plan.id==='base'?'vlsm-results':'vlsm-results-'+plan.id;
 title('VLSM PLANNER','Independent starting networks and allocation tables. Enter a subnet name and host count, or override its prefix.');
 content.insertAdjacentHTML('beforeend',`<div class="toolbar"><label>Starting IP / CIDR: <input id="parent" value="${esc(plan.parent)}"></label>${btn('Reset VLSM','reset')}${btn('Copy table','copy')}${btn('Export CSV','csv')}${btn('Export Excel','excel')}</div><div class="table-wrap"><table id="vlsm-grid"><thead><tr>${['Subnet','Hosts Needed','Network ID','Prefix','Subnet mask','First usable','Last usable','Broadcast','Usable hosts'].map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody id="vlsm-body"></tbody></table></div>${status()}`);
 const tbody=$('vlsm-body');let rows=plan.rows.map(r=>({name:String(r[0]||''),hosts:String(r[1]||''),prefix:String(r[2]||'')}));if(!rows.length)rows=[];
 function blank(r){return !r.name.trim()&&!r.hosts.trim()&&!r.prefix.trim()}
 let anchor=null,selected=null,editing=null,drag=false;
 const columns=['name','hosts',null,'prefix',null,null,null,null,null];
 function bounds(){if(!anchor||!selected)return null;return [Math.min(anchor[0],selected[0]),Math.max(anchor[0],selected[0]),Math.min(anchor[1],selected[1]),Math.max(anchor[1],selected[1])]}
 function paintSelection(){tbody.querySelectorAll('.grid-selected,.grid-range').forEach(c=>c.classList.remove('grid-selected','grid-range'));const b=bounds();if(!b)return;for(let r=b[0];r<=b[1];r++)for(let c=b[2];c<=b[3];c++)tbody.rows[r]?.cells[c]?.classList.add('grid-range');tbody.rows[selected[0]]?.cells[selected[1]]?.classList.add('grid-selected')}
 function focusAt(r,c,extend=false){r=Math.max(0,Math.min(r,tbody.rows.length-1));c=Math.max(0,Math.min(c,8));if(!extend||!anchor)anchor=[r,c];selected=[r,c];const cell=tbody.rows[r]?.cells[c];cell?.focus();paintSelection();return cell}
 function render(fr=null,fc=null){const visible=[...rows,{name:'',hosts:'',prefix:''}];tbody.innerHTML=visible.map((r,i)=>`<tr data-row="${i}"><td class="vlsm-edit" data-col="name" tabindex="0">${esc(r.name)}</td><td class="vlsm-edit" data-col="hosts" tabindex="0">${esc(r.hosts)}</td><td data-out="network" tabindex="0"></td><td class="vlsm-edit ${r.prefix?'manual-prefix':''}" data-col="prefix" tabindex="0">${esc(r.prefix)}</td><td data-out="mask" tabindex="0"></td><td data-out="first" tabindex="0"></td><td data-out="last" tabindex="0"></td><td data-out="broadcast" tabindex="0"></td><td data-out="usable" tabindex="0"></td></tr>`).join('');calculate();if(fr!==null)focusAt(fr,typeof fc==='number'?fc:Math.max(0,columns.indexOf(fc)));else if(selected)paintSelection()}
 function save(r,c,value){if(!columns[c]||r>=4096)return;while(rows.length<=r)rows.push({name:'',hosts:'',prefix:''});rows[r][columns[c]]=String(value).trim();while(rows.length&&blank(rows[rows.length-1]))rows.pop();vlsmSet(plan,'rows',rows.map(x=>[x.name,x.hosts,x.prefix]));checkpoint()}
 function finishEditing(commit=true,next=null){if(!editing)return;const {r,c,inp,before}=editing;editing=null;if(commit)save(r,c,inp.value);render(next?next[0]:r,next?next[1]:c)}
 function edit(cell,initial=null){if(editing||!cell?.classList.contains('vlsm-edit'))return;const r=+cell.parentElement.dataset.row,c=cell.cellIndex,before=c===3&&!rows[r]?.prefix?'':cell.textContent,inp=document.createElement('input');inp.className='vlsm-cell-input';inp.value=initial===null?before:initial;cell.textContent='';cell.append(inp);editing={r,c,inp,before};inp.focus();if(initial===null)inp.setSelectionRange(inp.value.length,inp.value.length);inp.addEventListener('blur',()=>{if(editing?.inp===inp)finishEditing(true)});inp.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finishEditing(false);return}let target=null;if(e.key==='Enter')target=[r+(e.shiftKey?-1:1),c];else if(e.key==='Tab'){let opts=[0,1,3],index=opts.indexOf(c)+(e.shiftKey?-1:1),nr=r;if(index<0){nr--;index=2}else if(index>2){nr++;index=0}target=[nr,opts[index]]}else if(initial!==null&&e.key.startsWith('Arrow'))target=[r+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0),c+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)];if(target){e.preventDefault();e.stopPropagation();finishEditing(true,target)}})}
 function rangeText(){const b=bounds();if(!b)return '';const out=[];for(let r=b[0];r<=b[1];r++){const arr=[];for(let c=b[2];c<=b[3];c++)arr.push(tbody.rows[r]?.cells[c]?.textContent||'');out.push(arr.join('\t'))}return out.join('\n')}
 function clearRange(){const b=bounds();if(!b)return;for(let r=b[0];r<=b[1];r++)for(let c=b[2];c<=b[3];c++)if(columns[c]){while(rows.length<=r)rows.push({name:'',hosts:'',prefix:''});rows[r][columns[c]]=''}while(rows.length&&blank(rows[rows.length-1]))rows.pop();vlsmSet(plan,'rows',rows.map(x=>[x.name,x.hosts,x.prefix]));checkpoint();render(b[0],b[2])}
 function pasteText(raw){if(!selected)return;const [r,c]=selected,matrix=raw.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(line=>line.split('\t'));if(r+matrix.length>4096)return;for(let y=0;y<matrix.length;y++)for(let x=0;x<matrix[y].length&&c+x<9;x++)if(columns[c+x]){while(rows.length<=r+y)rows.push({name:'',hosts:'',prefix:''});rows[r+y][columns[c+x]]=matrix[y][x].trim()}while(rows.length&&blank(rows[rows.length-1]))rows.pop();vlsmSet(plan,'rows',rows.map(x=>[x.name,x.hosts,x.prefix]));checkpoint();render(r,c)}
 tbody.addEventListener('pointerdown',e=>{const cell=e.target.closest('td');if(!cell||e.target.tagName==='INPUT')return;const r=+cell.parentElement.dataset.row,c=cell.cellIndex;if(editing){e.preventDefault();finishEditing(true,[r,c]);return}drag=true;focusAt(r,c,e.shiftKey)});
 tbody.addEventListener('pointerover',e=>{if(!drag||!selected)return;const cell=e.target.closest('td');if(cell)focusAt(+cell.parentElement.dataset.row,cell.cellIndex,true)});
 tbody.addEventListener('pointerup',()=>{drag=false});
 tbody.addEventListener('click',e=>{const cell=e.target.closest('td');if(cell&&!editing&&document.activeElement!==cell)focusAt(+cell.parentElement.dataset.row,cell.cellIndex,e.shiftKey)});
 tbody.addEventListener('dblclick',e=>{const cell=e.target.closest('.vlsm-edit');if(cell)edit(cell)});
 tbody.addEventListener('copy',e=>{if(!selected||editing)return;e.preventDefault();e.clipboardData.setData('text/plain',rangeText())});
 tbody.addEventListener('cut',e=>{if(!selected||editing)return;e.preventDefault();e.clipboardData.setData('text/plain',rangeText());clearRange()});
 tbody.addEventListener('paste',e=>{if(!selected||editing)return;e.preventDefault();pasteText(e.clipboardData.getData('text/plain'))});
 tbody.addEventListener('keydown',e=>{if(editing)return;const cell=e.target.closest('td');if(!cell)return;const r=+cell.parentElement.dataset.row,c=cell.cellIndex,editable=!!columns[c];if((e.ctrlKey||e.metaKey)&&!e.altKey){if(['c','v','x','z','y'].includes(e.key.toLowerCase()))return}if(e.key==='F2'){e.preventDefault();edit(cell);return}if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();clearRange();return}if(e.key==='Enter'){e.preventDefault();focusAt(r+(e.shiftKey?-1:1),c);return}if(e.key==='Tab'){e.preventDefault();const opts=[0,1,3];let i=opts.indexOf(c)+(e.shiftKey?-1:1),nr=r;if(i<0){nr--;i=2}else if(i>=opts.length){nr++;i=0}focusAt(nr,opts[i]);return}if(e.key.startsWith('Arrow')){e.preventDefault();focusAt(r+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0),c+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0),e.shiftKey);return}if(editable&&e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();edit(cell,e.key)}});

 function calculate(){const statusEl=$('status');try{
   const {results,requests,allocated,gaps}=calculateVlsmData($('parent').value,rows);
   [...tbody.rows].forEach((tr,i)=>{const data=results.get(i)||{};tr.querySelectorAll('[data-out]').forEach(c=>c.textContent=data[c.dataset.out]??'');const pc=tr.querySelector('[data-col="prefix"]');if(!rows[i]?.prefix)pc.textContent=data.prefix||''});statusEl.textContent=requests.length?`${requests.length} subnets calculated. ${allocated.toLocaleString()} addresses allocated. ${gaps.toLocaleString()} skipped for alignment. Yellow prefixes are manual overrides.`:'Enter Hosts Needed or a manual Prefix. Press Enter or an arrow to finish editing.';statusEl.classList.remove('error');updateAllocation();
 }catch(e){tbody.querySelectorAll('[data-out]').forEach(c=>c.textContent='');statusEl.textContent=e.message;statusEl.classList.add('error');updateAllocation()}}
 $('parent').oninput=()=>{vlsmSet(plan,'parent',$('parent').value);checkpoint();calculate()};$('reset').onclick=()=>patchConfirm('Reset '+plan.name+'?', 'Only this VLSM network is reset.',()=>{vlsmSet(plan,'rows',[]);vlsmSet(plan,'parent','192.168.10.0/24');delete state.columnWidths[widthKey];checkpoint();navigate('vlsm')});wireExports('VLSM');render();enableColumnResize(widthKey,$('vlsm-grid'));vlsmPlanTabs(plan,()=>finishEditing(true));
}
const inventoryLabels=['Device','Interface / Port','IP Address','Prefix / Mask','VLAN','Default Gateway','Role','Notes'];
function inventoryMarkup(kind){return `<section class="attached-inventory" data-inventory="${kind}"><div class="inventory-toolbar"><h2>IP Plan</h2>${btn('Reset IP Plan','reset-inventory-'+kind)}${btn('Export CSV','export-'+kind)}<input type="search" id="filter-${kind}" placeholder="Find device, IP, VLAN…"></div><div class="table-wrap inventory-scroll"><table id="inventory-${kind}"><thead><tr>${inventoryLabels.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody></tbody></table></div><p id="inventory-status-${kind}" class="tip"></p></section>`}
function ensureInventory(kind){const key=kind+'Inventory';if(!Array.isArray(state[key]))state[key]=[];return state[key]}
function enableColumnResize(name,table){if(!table)return;const heads=[...table.tHead?.rows[0]?.cells||[]];const sizes=state.columnWidths?.[name]||[];table.style.tableLayout='fixed';table.style.width='100%';table.style.minWidth='max-content';const colgroup=document.createElement('colgroup');heads.forEach((th,i)=>{const col=document.createElement('col');const width=Math.max(75,Math.min(600,Number(sizes[i])||Math.max(110,Math.ceil(th.textContent.length*9+38))));col.style.width=sizes.length?width+'px':(100/heads.length)+'%';colgroup.append(col);th.style.position='relative';const grip=document.createElement('span');grip.className='column-resize-grip';grip.title='Drag to resize';th.append(grip);grip.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();const start=e.clientX,initial=col.getBoundingClientRect().width;grip.setPointerCapture(e.pointerId);const move=ev=>{col.style.width=Math.max(75,Math.min(600,initial+ev.clientX-start))+'px'};const finish=()=>{grip.removeEventListener('pointermove',move);grip.removeEventListener('pointerup',finish);grip.removeEventListener('pointercancel',finish);if(!state.columnWidths)state.columnWidths={};state.columnWidths[name]=[...colgroup.children].map(c=>Math.round(c.getBoundingClientRect().width));checkpoint()};grip.addEventListener('pointermove',move);grip.addEventListener('pointerup',finish);grip.addEventListener('pointercancel',finish)})});table.insertBefore(colgroup,table.firstChild)}
function copyCombinedRows(kind){const primary=kind==='flsm'?content.querySelector('#results')?.closest('table'):document.getElementById('vlsm-grid');const secondary=document.getElementById('inventory-'+kind);const extract=table=>[...table.rows].map(tr=>[...tr.cells].map(c=>c.textContent.trim()));const first=extract(primary),second=extract(secondary);return {first,second}}
function wireCombinedExports(name,kind){const buttons={copy:$('copy'),csv:$('csv'),excel:$('excel')};buttons.copy.onclick=()=>{const {first,second}=copyCombinedRows(kind);copyValue(first.map(r=>r.join('\t')).join('\n')+'\n\nIP Plan\n'+second.map(r=>r.join('\t')).join('\n'),buttons.copy)};buttons.csv.onclick=()=>{const {first,second}=copyCombinedRows(kind);const width=Math.max(first[0].length,second[0].length);const pad=r=>[...r,...Array(Math.max(0,width-r.length)).fill('')];download(name+'.csv','\ufeff'+csv([pad(['CALCULATED SUBNETS']),...first.map(pad),Array(width).fill(''),pad(['IP Plan']),...second.map(pad)]),'text/csv')};buttons.excel.onclick=()=>{const {first}=copyCombinedRows(kind);const second=[inventoryLabels,...ensureInventory(kind)];const primary=kind==='flsm'?'flsm-results':'vlsm-results',w1=state.columnWidths?.[primary]||[],w2=state.columnWidths?.[kind+'-inventory']||[];exportStyledExcel(name+'.xlsx',[{name:name.toUpperCase()+'  /  CALCULATED SUBNETS',rows:first,widths:w1},{name:'IP LIST',rows:second,widths:w2}])}}

function setupInventory(kind){const table=$('inventory-'+kind),tbody=table.tBodies[0],key=kind+'Inventory',filter=$('filter-'+kind),status=$('inventory-status-'+kind),maxrows=10000;let anchor=null,selected=null,editing=null,drag=false;
const data=()=>ensureInventory(kind);
function normalize(){state[key]=data().filter(r=>r.some(v=>String(v??'').trim())).slice(0,maxrows)}
function bounds(){if(!anchor||!selected)return null;return [Math.min(anchor[0],selected[0]),Math.max(anchor[0],selected[0]),Math.min(anchor[1],selected[1]),Math.max(anchor[1],selected[1])]}
function paintSelection(){tbody.querySelectorAll('.grid-selected,.grid-range').forEach(x=>x.classList.remove('grid-selected','grid-range'));const b=bounds();if(!b)return;for(let r=b[0];r<=b[1];r++)for(let c=b[2];c<=b[3];c++)tbody.querySelector(`td[data-r="${r}"][data-c="${c}"]`)?.classList.add('grid-range');tbody.querySelector(`td[data-r="${selected[0]}"][data-c="${selected[1]}"]`)?.classList.add('grid-selected')}
function focusAt(r,c,extend=false){const listed=[...tbody.rows].map(row=>+row.dataset.row);r=Math.max(0,Math.min(r,data().length));if(!listed.includes(r))r=listed[0]??0;c=Math.max(0,Math.min(c,7));if(!extend||!anchor)anchor=[r,c];selected=[r,c];const cell=tbody.querySelector(`td[data-r="${r}"][data-c="${c}"]`);cell?.focus();paintSelection();return cell}
function render(restore=null){const q=filter.value.trim().toLowerCase(),rows=data(),visible=rows.map((r,i)=>({r,i})).filter(({r})=>!q||r.some(x=>String(x).toLowerCase().includes(q)));visible.push({r:Array(8).fill(''),i:rows.length});tbody.innerHTML=visible.map(({r,i})=>`<tr data-row="${i}">${r.map((v,c)=>`<td tabindex="0" data-r="${i}" data-c="${c}">${esc(v)}</td>`).join('')}</tr>`).join('');status.textContent=q?`${visible.length-1} of ${rows.length} interfaces matched`:'';status.hidden=!q;if(restore)focusAt(restore[0],restore[1]);else if(selected)paintSelection();updateInventorySummary(kind)}
function save(r,c,value){while(data().length<=r){if(data().length>=maxrows)return;data().push(Array(8).fill(''))}data()[r][c]=String(value).replace(/\r?\n/g,' ').trim();normalize();checkpoint()}
function finishEditing(commit=true,next=null){if(!editing)return;const {r,c,inp}=editing;editing=null;if(commit)save(r,c,inp.value);render(next||[r,c])}
function start(cell,initial=null){if(editing||!cell)return;const r=+cell.dataset.r,c=+cell.dataset.c,before=cell.textContent,inp=document.createElement('input');inp.className='cell-inline-input';inp.value=initial===null?before:initial;cell.textContent='';cell.append(inp);editing={r,c,inp,before};inp.focus();if(initial===null)inp.setSelectionRange(inp.value.length,inp.value.length);inp.addEventListener('blur',()=>{if(editing?.inp===inp)finishEditing(true)});inp.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finishEditing(false);return}let next=null;if(e.key==='Enter')next=[r+(e.shiftKey?-1:1),c];else if(e.key==='Tab')next=[r,c+(e.shiftKey?-1:1)];else if(initial!==null&&e.key.startsWith('Arrow'))next=[r+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0),c+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)];if(next){e.preventDefault();e.stopPropagation();finishEditing(true,next)}})}
function rangeText(){const b=bounds();if(!b)return '';const lines=[];for(let r=b[0];r<=b[1];r++){const vals=[];for(let c=b[2];c<=b[3];c++)vals.push(data()[r]?.[c]??'');lines.push(vals.join('\t'))}return lines.join('\n')}
function clearRange(){const b=bounds();if(!b)return;for(let r=b[0];r<=b[1];r++)for(let c=b[2];c<=b[3];c++)if(data()[r])data()[r][c]='';normalize();checkpoint();render([b[0],b[2]])}
function pasteText(raw){if(!selected)return;const [r,c]=selected,matrix=raw.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(line=>line.split('\t'));if(r+matrix.length>maxrows){status.textContent='Paste exceeds 10,000 rows';return}for(let y=0;y<matrix.length;y++){while(data().length<=r+y)data().push(Array(8).fill(''));for(let x=0;x<matrix[y].length&&c+x<8;x++)data()[r+y][c+x]=matrix[y][x].trim()}normalize();checkpoint();render([r,c])}
tbody.addEventListener('pointerdown',e=>{const cell=e.target.closest('td');if(!cell||e.target.tagName==='INPUT')return;const r=+cell.dataset.r,c=+cell.dataset.c;if(editing){e.preventDefault();finishEditing(true,[r,c]);return}drag=true;focusAt(r,c,e.shiftKey)});
tbody.addEventListener('pointerover',e=>{if(!drag||!selected)return;const cell=e.target.closest('td');if(cell)focusAt(+cell.dataset.r,+cell.dataset.c,true)});
tbody.addEventListener('pointerup',()=>{drag=false});
tbody.addEventListener('click',e=>{const cell=e.target.closest('td');if(cell&&!editing&&document.activeElement!==cell)focusAt(+cell.dataset.r,+cell.dataset.c,e.shiftKey)});
tbody.addEventListener('dblclick',e=>{const cell=e.target.closest('td');if(cell)start(cell)});
tbody.addEventListener('copy',e=>{if(!selected||editing)return;e.preventDefault();e.clipboardData.setData('text/plain',rangeText())});
tbody.addEventListener('cut',e=>{if(!selected||editing)return;e.preventDefault();e.clipboardData.setData('text/plain',rangeText());clearRange()});
tbody.addEventListener('paste',e=>{if(!selected||editing)return;e.preventDefault();pasteText(e.clipboardData.getData('text/plain'))});
tbody.addEventListener('keydown',e=>{if(editing)return;const cell=e.target.closest('td');if(!cell)return;const r=+cell.dataset.r,c=+cell.dataset.c;if((e.ctrlKey||e.metaKey)&&!e.altKey&&['c','v','x','z','y'].includes(e.key.toLowerCase()))return;if(e.key==='F2'){e.preventDefault();start(cell);return}if(e.key==='Enter'){e.preventDefault();focusAt(r+(e.shiftKey?-1:1),c);return}if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();clearRange();return}if(e.key==='Tab'||e.key.startsWith('Arrow')){e.preventDefault();const dr=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0,dc=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:e.key==='Tab'?(e.shiftKey?-1:1):0;focusAt(r+dr,c+dc,e.shiftKey&&e.key!=='Tab');return}if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();start(cell,e.key)}});
filter.addEventListener('input',()=>{anchor=null;selected=null;render()});wireReset(kind+'Inventory','reset-inventory-'+kind);$('export-'+kind).onclick=()=>download(kind.toUpperCase()+'-Inventory.csv','\ufeff'+csv([inventoryLabels,...data()]),'text/csv');render();enableColumnResize(kind+'-inventory',table)}
const gridStyle=document.createElement('style');gridStyle.textContent='.attached-inventory{margin-top:26px}.inventory-toolbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:12px 0}.inventory-toolbar h2{margin:0 12px 0 0}.inventory-toolbar input[type=search]{min-width:190px}.inventory-hint{opacity:.7;font-size:12px}.column-resize-grip{position:absolute;right:-4px;top:0;bottom:0;width:9px;cursor:col-resize;z-index:4}.column-resize-grip:hover{background:rgba(100,170,240,.45)}.attached-inventory td,.attached-inventory th{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.attached-inventory td:focus,.attached-inventory td.grid-selected{outline:2px solid #5a9df2;outline-offset:-2px}.attached-inventory td.grid-range,#vlsm-grid td.grid-range{background:rgba(80,145,245,.2)}#vlsm-grid td.grid-selected{outline:2px solid #5a9df2;outline-offset:-2px}.cell-inline-input{display:block;width:100%;height:100%;box-sizing:border-box;font:inherit;color:inherit;background:transparent;border:none;outline:none;padding:0}.attached-inventory td{height:38px;padding:9px 12px;box-sizing:border-box}.attached-inventory th{height:43px;padding:10px 12px;box-sizing:border-box}.inventory-scroll{overflow-x:auto;overflow-y:hidden}';document.head.append(gridStyle);
function gridStep(i,key){
 const row=Math.floor(i/8),col=i%8;
 if(key==='ArrowLeft')return col>0?{index:i-1}:{index:i,edge:true,axis:'left'};
 if(key==='ArrowRight')return col<7?{index:i+1}:{index:i,edge:true,axis:'right'};
 if(key==='ArrowUp')return row>0?{index:i-8}:{index:i,edge:true,axis:'up'};
 if(key==='ArrowDown')return row<1?{index:i+8}:{index:i,edge:true,axis:'down'};
 return null;
}
function renderIpv4(){
 title('SUBNETTING','Explore 16 bits • decimal, hexadecimal, binary and clickable bits. Arrow keys move through the grid; Enter or Space toggles a bit.');
 content.insertAdjacentHTML('beforeend',`<div class="toolbar">${field('Decimal:','decimal',0,'number')}${field('Hex:','hex','0000')}${field('Binary:','binary','0000000000000000')}</div><div class="card"><h2>BINARY WORKBENCH</h2><div id="bits" class="bits"></div></div><div id="status" class="status"></div>`);
 let value=state.ipv4;
 function focus(i){$('bits').querySelector(`[data-bit="${15-i}"]`)?.focus()}
 function paint(focusIndex=null){
  $('bits').innerHTML=Array.from({length:16},(_,i)=>{const power=15-i,on=!!(value&(1<<power));return `<div class="bit ${on?'on':''}" data-bit="${power}" tabindex="0" role="button" aria-label="Bit ${power}, value ${2**power}, ${on?'on':'off'}"><strong>${2**power}</strong><small>${on?1:0}</small></div>`}).join('');
  update67Reaction(value);$('decimal').value=value;$('hex').value=value.toString(16).toUpperCase().padStart(4,'0');$('binary').value=value.toString(2).padStart(16,'0');
  setStatus(`Decimal ${value}  |  Hex 0x${$('hex').value}  |  Binary ${$('binary').value}`);
  if(focusIndex!==null)focus(focusIndex);
 }
 const resetBtn=el('button',{id:'reset'},'Reset');content.querySelector('.toolbar').append(resetBtn);wireReset('ipv4');
 $('bits').onclick=e=>{const b=e.target.closest('[data-bit]');if(!b)return;const i=15-Number(b.dataset.bit);value^=1<<Number(b.dataset.bit);state.ipv4=value;checkpoint();paint(i)};
 $('bits').onkeydown=e=>{
  const b=e.target.closest('[data-bit]');if(!b)return;
  const i=15-Number(b.dataset.bit);
  if(e.key==='Enter'||e.key===' '){e.preventDefault();value^=1<<Number(b.dataset.bit);state.ipv4=value;checkpoint();paint(i);return}
  const step=gridStep(i,e.key);if(!step)return;e.preventDefault();if(!step.edge)focus(step.index);
 };
 for(const [id,radix] of [['decimal',10],['hex',16],['binary',2]]){
  $(id).onchange=()=>{const raw=$(id).value.trim();if(!raw||!new RegExp(radix===2?'^[01]+$':radix===16?'^[a-fA-F0-9]+$':'^\\d+$').test(raw)){setStatus('Invalid value',true);return}const n=parseInt(raw,radix);if(n>65535){setStatus('Maximum is 65535 (16 bits)',true);return}value=n;state.ipv4=value;checkpoint();paint()};
 }
 paint();
}
function renderIpv6(){
 title('SUBNETTING','Explore all 128 bits. Arrow keys move up/down/left/right inside each bit grid; Enter or Space toggles a bit.');
 content.insertAdjacentHTML('beforeend',`<div class="toolbar">${field('PREFIX','prefix',64,'number')}${field('EDIT BLOCK','group',1,'number')}${btn('◀','prev')}${btn('▶','next')}</div><div id="blocks" class="ipv6-blocks"></div><div class="card"><h2>BLOCK WORKBENCH</h2><p id="editorTitle" class="muted"></p><div class="bits" id="bits"></div></div>${status()}`);
 $('prefix').min=0;$('prefix').max=128;$('group').min=1;$('group').max=8;
 let parts=[...state.ipv6];
 const blockInput=i=>$('blocks').querySelector(`[data-index="${i}"]`);
 const bitCell=i=>$('bits').querySelector(`[data-bit="${15-i}"]`);
 function paint(focusKind=null,focusIndex=null){
  const p=Math.max(0,Math.min(128,+$('prefix').value||0));
  $('blocks').innerHTML=parts.map((v,i)=>`<label class="${i===selectedGroup?'selected':''}" data-group="${i}">BLOCK ${i+1} · BITS ${i*16+1}–${(i+1)*16}<input data-index="${i}" value="${v}" maxlength="4" aria-label="IPv6 block ${i+1}"></label>`).join('');
  $('group').value=selectedGroup+1;
  const v=parseInt(parts[selectedGroup],16);
  $('editorTitle').textContent=`Editing block ${selectedGroup+1} of 8: ${parts[selectedGroup].toUpperCase()}`;
  $('bits').innerHTML=Array.from({length:16},(_,i)=>`<div class="bit ${v&(1<<(15-i))?'on':''}" data-bit="${15-i}" tabindex="0" role="button" aria-label="Bit ${15-i}, ${v&(1<<(15-i))?'on':'off'}">${2**(15-i)}<small>${v&(1<<(15-i))?1:0} ${selectedGroup*16+i<p?'NET':'HOST'}</small></div>`).join('');
  const ip=parts.map(s=>BigInt('0x'+s)).reduce((a,b)=>(a<<16n)|b,0n),net=p===0?0n:(ip>>BigInt(128-p))<<BigInt(128-p);
  setStatus(`Compressed: ${format6(ip)}  |  Expanded: ${parts.join(':')}\nNetwork: ${format6(net)}/${p}  |  Network bits: ${p}  |  Interface bits: ${128-p}`);
  updateIPv6Visual(parts,p,net);
  if(focusKind==='block')blockInput(focusIndex??selectedGroup)?.focus();
  if(focusKind==='bit')bitCell(focusIndex)?.focus();
 }
 $('blocks').onclick=e=>{const label=e.target.closest('[data-group]');if(!label||e.target.tagName==='INPUT')return;selectedGroup=+label.dataset.group;paint('block',selectedGroup)};
 $('blocks').onfocusin=e=>{const inp=e.target.closest('[data-index]');if(!inp)return;const next=+inp.dataset.index;if(next!==selectedGroup){selectedGroup=next;paint('block',next)}};
 $('blocks').onchange=e=>{const inp=e.target.closest('[data-index]');if(!inp)return;if(!/^[a-fA-F0-9]{1,4}$/.test(inp.value)){setStatus('Enter 1 to 4 hexadecimal digits',true);return}const index=+inp.dataset.index;parts[index]=inp.value.padStart(4,'0').toLowerCase();state.ipv6=[...parts];checkpoint();selectedGroup=index;paint('block',index)};
 $('blocks').onkeydown=e=>{
  const inp=e.target.closest('[data-index]');if(!inp)return;
  const index=+inp.dataset.index;
  const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4};
  if(!(e.key in offsets))return;
  e.preventDefault();const next=Math.max(0,Math.min(7,index+offsets[e.key]));
  selectedGroup=next;paint('block',next);
 };
 $('bits').onclick=e=>{const b=e.target.closest('[data-bit]');if(!b)return;const i=15-Number(b.dataset.bit);parts[selectedGroup]=(parseInt(parts[selectedGroup],16)^(1<<Number(b.dataset.bit))).toString(16).padStart(4,'0');state.ipv6=[...parts];checkpoint();paint('bit',i)};
 $('bits').onkeydown=e=>{
  const b=e.target.closest('[data-bit]');if(!b)return;
  const i=15-Number(b.dataset.bit);
  if(e.key==='Enter'||e.key===' '){e.preventDefault();parts[selectedGroup]=(parseInt(parts[selectedGroup],16)^(1<<Number(b.dataset.bit))).toString(16).padStart(4,'0');state.ipv6=[...parts];checkpoint();paint('bit',i);return}
  const step=gridStep(i,e.key);if(!step)return;e.preventDefault();
  if(!step.edge){bitCell(step.index)?.focus();return}
  const delta=step.axis==='left'?-1:step.axis==='right'?1:step.axis==='up'?-4:4;
  const target=selectedGroup+delta;
  if(target<0||target>7)return;
  selectedGroup=target;
  const nextIndex=step.axis==='left'?i+7:step.axis==='right'?i-7:step.axis==='up'?i+8:i-8;
  paint('bit',nextIndex);
 };
 const resetBtn=el('button',{id:'reset'},'Reset');content.querySelector('.toolbar').append(resetBtn);wireReset('ipv6');$('prefix').onchange=()=>paint();
 $('group').onchange=()=>{selectedGroup=Math.max(0,Math.min(7,+$('group').value-1));paint('block',selectedGroup)};
 $('prev').onclick=()=>{selectedGroup=(selectedGroup+7)%8;paint('block',selectedGroup)};
 $('next').onclick=()=>{selectedGroup=(selectedGroup+1)%8;paint('block',selectedGroup)};
 paint();
}
const refs={commands:[['show ip interface brief','Interface addresses and up/down status'],['show running-config','Inspect current configuration'],['show ip route','Routing table and default route'],['show ip nat translations','Active NAT translations'],['show access-lists','ACL entries and hit counters'],['show vlan brief','VLAN membership (switch)'],['show interfaces trunk','Trunk status and allowed VLANs'],['show cdp neighbors detail','Discover directly connected Cisco devices'],['show ip dhcp binding','DHCP addresses leased'],['show version','IOS version, uptime and platform'],['copy running-config startup-config','Save running configuration'],['ping 8.8.8.8','Test Layer 3 reachability'],['traceroute 8.8.8.8','Trace the path towards a host'],['terminal length 0','Disable paginated show output']],reference:[['Private IPv4','10.0.0.0/8  |  172.16.0.0/12  |  192.168.0.0/16'],['Loopback','127.0.0.0/8 (IPv4)  |  ::1 (IPv6)'],['Link-local','169.254.0.0/16 (IPv4)  |  fe80::/10 (IPv6)'],['IPv6 ULA','fc00::/7 (commonly fd00::/8 locally assigned)'],['IPv6 global unicast','2000::/3'],['Default routes','0.0.0.0/0  |  ::/0'],['/24','256 addresses; 254 usable conventionally'],['/30','4 addresses; 2 usable conventionally'],['/31','Point-to-point links may use both addresses (RFC 3021)'],['/32','Single IPv4 host route'],['DHCP','UDP ports 67 (server), 68 (client)'],['DNS','UDP/TCP port 53'],['SSH','TCP port 22'],['HTTP / HTTPS','TCP ports 80 / 443']],troubleshooting:[['01  Physical','Check cables, link LEDs, interface shutdown state and speed/duplex'],['02  Local config','Check IP, prefix, mask, gateway and DNS addresses'],['03  Loopback','Ping 127.0.0.1; if this fails, inspect the local TCP/IP stack'],['04  Gateway','Ping the default gateway to verify LAN reachability'],['05  Routing','Check show ip route and the next hop in both directions'],['06  Internet by IP','Ping 8.8.8.8. If it works but names fail, investigate DNS'],['07  DNS','Use nslookup or Resolve-DnsName; verify DNS server and forwarders'],['08  NAT','Check inside/outside interfaces, ACL matches and NAT translations'],['09  DHCP','Verify pool, excluded addresses, gateway and helper addresses'],['10  ACL / firewall','Inspect inbound/outbound ACLs, host firewall and rule order'],['11  Tracing','Use tracert / traceroute to locate the failing hop'],['12  Confirm','Retest from client and save the working configuration']]};
const commandCategories={'show ip interface brief':'Interfaces','show running-config':'Basics','show ip route':'Routing','show ip nat translations':'NAT','show access-lists':'Security','show vlan brief':'Switching','show interfaces trunk':'Switching','show cdp neighbors detail':'Discovery','show ip dhcp binding':'DHCP','show version':'Basics','copy running-config startup-config':'Basics','ping 8.8.8.8':'Troubleshooting','traceroute 8.8.8.8':'Troubleshooting','terminal length 0':'Basics'};
const commandExamples={'show ip interface brief':'R1# show ip interface brief\nInterface              IP-Address      OK? Method Status                Protocol\nGigabitEthernet0/0     10.0.0.1        YES manual up                    up','show running-config':'R1# show running-config\nBuilding configuration...\nhostname R1\ninterface GigabitEthernet0/0\n ip address 10.0.0.1 255.255.255.0','show ip route':'R1# show ip route\nC 10.0.0.0/24 is directly connected, GigabitEthernet0/0\nS* 0.0.0.0/0 [1/0] via 10.0.0.254','show ip nat translations':'R1# show ip nat translations\nPro  Inside global       Inside local        Outside local       Outside global','show access-lists':'R1# show access-lists\nStandard IP access list 1\n 10 permit 10.0.0.0, wildcard bits 0.0.0.255','show vlan brief':'S1# show vlan brief\nVLAN Name                             Status    Ports\n1    default                          active    Fa0/1','show interfaces trunk':'S1# show interfaces trunk\nPort        Mode         Encapsulation  Status        Native vlan','show cdp neighbors detail':'R1# show cdp neighbors detail\nDevice ID: S1\nIP address: 10.0.0.2','show ip dhcp binding':'R1# show ip dhcp binding\nIP address       Client-ID/Hardware address        Lease expiration','show version':'R1# show version\nCisco IOS Software ...','copy running-config startup-config':'R1# copy running-config startup-config\nDestination filename [startup-config]?\nBuilding configuration...\n[OK]','ping 8.8.8.8':'R1# ping 8.8.8.8\n!!!!!\nSuccess rate is 100 percent (5/5)','traceroute 8.8.8.8':'R1# traceroute 8.8.8.8\nTracing the route to 8.8.8.8','terminal length 0':'R1# terminal length 0'};
function copyValue(v,button=null){const done=()=>{if(!button)return;const old=button.textContent;button.textContent='Copied!';setTimeout(()=>{if(button.isConnected&&button.textContent==='Copied!')button.textContent=old},1100)};if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(v).then(done).catch(()=>{fallbackCopy(v);done()});else{fallbackCopy(v);done()}}
function showRef(k,name){title(name,'Searchable, expandable offline reference.');const cats=[...new Set(refs.commands.map(x=>commandCategories[x[0]]||'Basics'))].sort();content.insertAdjacentHTML('beforeend',`<div class="toolbar"><input id="search" class="reference-search" placeholder="Search topics or descriptions…">${k==='commands'?`<select id="category"><option>All categories</option>${cats.map(c=>`<option>${esc(c)}</option>`).join('')}</select>`:''}</div><div id="entries"></div>`);let expanded=null;function update(){const q=$('search').value.toLowerCase(),category=$('category')?.value;$('entries').innerHTML=refs[k].filter(([a,b])=>(a+' '+b+' '+(commandCategories[a]||'Basics')).toLowerCase().includes(q)&&(k!=='commands'||category==='All categories'||(commandCategories[a]||'Basics')===category)).map(([a,b])=>`<div class="reference-item expandable"><div class="reference-header"><button class="reference-expand" data-expand="${esc(a)}">${expanded===a?'▾':'▸'} &nbsp;${esc(a)}${k==='commands'?` <small> · ${esc(b)}</small>`:''}</button><button data-copy="${esc(a)}">Copy</button></div>${expanded===a?`<div class="reference-detail"><pre>${esc(k==='commands'?(commandExamples[a]||a):b)}</pre>${k==='commands'?`<button data-copy-example="${esc(a)}">Copy CLI</button>`:''}</div>`:''}</div>`).join('')||'<p>No matches.</p>';$('entries').querySelectorAll('[data-expand]').forEach(b=>b.onclick=()=>{expanded=expanded===b.dataset.expand?null:b.dataset.expand;update()});$('entries').querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{const key=b.dataset.copy;copyValue(k==='commands'?key:refs[k].find(x=>x[0]===key)?.[1]||'',b)});$('entries').querySelectorAll('[data-copy-example]').forEach(b=>b.onclick=()=>copyValue(commandExamples[b.dataset.copyExample]||b.dataset.copyExample,b))}$('search').oninput=update;if($('category'))$('category').onchange=update;update()}
const renderCommands=()=>showRef('commands','CISCO COMMAND LIBRARY'),renderReference=()=>showRef('reference','NETWORK REFERENCE'),renderTroubleshooting=()=>showRef('troubleshooting','NETWORK TROUBLESHOOTING');
const taskNames=['Basic setup','Interface IP','Management SVI','Static route','Default route','Create VLAN','Access VLAN port','SSH access','DHCP pool','NAT overload','Standard ACL','Extended ACL','Show commands'];
function renderCli(){title('ROUTER / SWITCH CLI','Offline Cisco IOS command generator  |  Preview only, nothing is sent to a device.');
 const categories={Router:['Basic setup'],Switch:['Basic setup','Management SVI'],Interfaces:['Interface IP'],Routing:['Static route','Default route'],VLANs:['Create VLAN','Access VLAN port'],SSH:['SSH access'],DHCP:['DHCP pool'],NAT:['NAT overload'],ACL:['Standard ACL','Extended ACL'],Show:['Show commands']};
 content.insertAdjacentHTML('beforeend',`<div class="cli-layout"><div class="cli-left"><h2>CLI CATEGORIES</h2><div id="cli-categories"></div><div class="cli-settings"><h2 id="cli-settings-title">SETTINGS</h2><div id="params"></div></div></div><div class="cli-right"><div class="toolbar">${btn('Copy commands','copycli')}${btn('Export .txt','savecli')}</div><h2>Generated IOS commands</h2><textarea id="preview" class="text-preview" spellcheck="false" readonly></textarea><p class="tip">Task-specific snippets only. Review addresses and interfaces before applying.</p></div></div><select id="task" hidden><option>${esc(state.cli)}</option></select>`);
 let openCategory='Router';const matchingCategory=Object.entries(categories).find(([_,tasks])=>tasks.includes(state.cli));if(matchingCategory)openCategory=matchingCategory[0];
 function drawCategories(){ $('cli-categories').innerHTML=Object.entries(categories).map(([name,tasks])=>`<div class="cli-category"><button class="cli-category-head" data-cat="${esc(name)}">${openCategory===name?'▾':'▸'} &nbsp; ${esc(name)}</button>${openCategory===name?`<div class="cli-category-items">${tasks.map(task=>`<button class="${state.cli===task?'selected':''}" data-cli-task="${esc(task)}">${esc(task)}</button>`).join('')}</div>`:''}</div>`).join('');$('cli-categories').querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{openCategory=openCategory===b.dataset.cat?'':b.dataset.cat;drawCategories()});$('cli-categories').querySelectorAll('[data-cli-task]').forEach(b=>b.onclick=()=>{state.cli=b.dataset.cliTask;$('task').innerHTML=`<option>${esc(state.cli)}</option>`;drawCategories();changeTask()})}
 drawCategories();
 const configs={hostname:['Hostname','R1'],domain:['Domain name','lab.local'],interface:['Interface','GigabitEthernet0/0'],ip:['IPv4 address','192.168.1.1'],mask:['Subnet mask','255.255.255.0'],gateway:['Next hop / gateway','192.168.1.254'],destination:['Destination network','10.10.0.0'],destmask:['Destination mask','255.255.0.0'],vlan:['VLAN ID','10'],vlanname:['VLAN name','USERS'],username:['Username','admin'],password:['Password','ChangeMe123!'],pool:['DHCP pool name','LAN'],network:['Network ID','192.168.1.0'],dns:['DNS server','8.8.8.8'],inside:['Inside interface','GigabitEthernet0/1'],outside:['Outside interface','GigabitEthernet0/0'],acl:['ACL number','1'],wildcard:['Wildcard mask','0.0.0.255'],source:['Source network','192.168.1.0'],protocol:['Protocol','tcp'],port:['Destination port','80']};const needs={'Basic setup':['hostname','domain'],'Interface IP':['interface','ip','mask'],'Management SVI':['vlan','ip','mask','gateway'],'Static route':['destination','destmask','gateway'],'Default route':['gateway'],'Create VLAN':['vlan','vlanname'],'Access VLAN port':['interface','vlan'],'SSH access':['hostname','domain','username','password'],'DHCP pool':['pool','network','mask','gateway','dns'],'NAT overload':['inside','outside','source','wildcard','acl'],'Standard ACL':['acl','source','wildcard'],'Extended ACL':['acl','protocol','source','wildcard','port'],'Show commands':[]};const vals=Object.fromEntries(Object.entries(configs).map(([k,v])=>[k,v[1]]));function update(){const v=k=>vals[k].trim(),t=$('task').value;let lines=[];switch(t){case'Basic setup':lines=['hostname '+v('hostname'),'no ip domain-lookup','ip domain-name '+v('domain'),'service password-encryption'];break;case'Interface IP':lines=['interface '+v('interface'),'ip address '+v('ip')+' '+v('mask'),'no shutdown','exit'];break;case'Management SVI':lines=['interface vlan '+v('vlan'),'ip address '+v('ip')+' '+v('mask'),'no shutdown','exit','ip default-gateway '+v('gateway')];break;case'Static route':lines=['ip route '+v('destination')+' '+v('destmask')+' '+v('gateway')];break;case'Default route':lines=['ip route 0.0.0.0 0.0.0.0 '+v('gateway')];break;case'Create VLAN':lines=['vlan '+v('vlan'),'name '+v('vlanname'),'exit'];break;case'Access VLAN port':lines=['interface '+v('interface'),'switchport mode access','switchport access vlan '+v('vlan'),'no shutdown','exit'];break;case'SSH access':lines=['hostname '+v('hostname'),'ip domain-name '+v('domain'),'username '+v('username')+' privilege 15 secret '+v('password'),'crypto key generate rsa modulus 2048','ip ssh version 2','line vty 0 4','login local','transport input ssh','exit'];break;case'DHCP pool':lines=['ip dhcp excluded-address '+v('gateway'),'ip dhcp pool '+v('pool'),'network '+v('network')+' '+v('mask'),'default-router '+v('gateway'),'dns-server '+v('dns'),'exit'];break;case'NAT overload':lines=['access-list '+v('acl')+' permit '+v('source')+' '+v('wildcard'),'interface '+v('inside'),'ip nat inside','exit','interface '+v('outside'),'ip nat outside','exit','ip nat inside source list '+v('acl')+' interface '+v('outside')+' overload'];break;case'Standard ACL':lines=['access-list '+v('acl')+' permit '+v('source')+' '+v('wildcard')];break;case'Extended ACL':lines=['ip access-list extended '+v('acl'),'permit '+v('protocol')+' '+v('source')+' '+v('wildcard')+' any eq '+v('port'),'exit'];break;case'Show commands':lines=refs.commands.map(x=>x[0])} $('preview').value=lines.join('\n')+'\n'}function changeTask(){state.cli=$('task').value;$('cli-settings-title').textContent=state.cli.toUpperCase()+'  •  SETTINGS';$('params').innerHTML=(needs[state.cli]||[]).map(k=>`<div class="card"><label>${esc(configs[k][0])}<input style="width:100%;margin-top:8px" data-param="${k}" value="${esc(vals[k])}"></label></div>`).join('');$('params').querySelectorAll('[data-param]').forEach(inp=>inp.oninput=()=>{vals[inp.dataset.param]=inp.value;update()});update()}$('task').onchange=changeTask;$('copycli').onclick=()=>copyValue($('preview').value,$('copycli'));$('savecli').onclick=()=>download('Cisco-'+state.cli.replaceAll(' ','-')+'.txt',$('preview').value);changeTask()}

const checklistGuides={
 Router:[
 {id:'basic',name:'01  Basic Setup',note:'Prepare the device, name it and configure console behavior.',code:`! BASIC SETUP — Router (from Router> prompt)
! 1. Enter privileged and global configuration modes.
enable
configure terminal
!
! 2. Give the router an IOS-compatible hostname (no spaces).
hostname R1
!
! 3. Disable accidental DNS lookups for mistyped commands.
no ip domain-lookup
!
! 4. Set an appropriate warning banner. ^ is the delimiter.
banner motd ^Authorized access only. All activity may be monitored.^ 
!
! 5. Improve console usability.
line console 0
 logging synchronous
 exec-timeout 10 0
 exit
!
! 6. Confirm identity. Don't save until final validation.
end
show running-config | include hostname|banner|domain-lookup
! OPTIONAL: terminal length 0 (current session only)`},
 {id:'access',name:'02  Security & SSH',note:'One complete management-access workflow: users, enable secret, SSH, console and VTY.',code:`! SECURITY AND SSH — do this before exposing management access.
enable
configure terminal
!
! 1. Set a strong enable secret and a named local administrator.
! Replace placeholders with unique secrets; do not keep samples.
enable secret <STRONG_ENABLE_SECRET>
username admin privilege 15 secret <STRONG_ADMIN_SECRET>
!
! 2. Set a domain name. Hostname was set in Basic Setup.
ip domain-name lab.local
!
! 3. SSH requires RSA keys and a supported IOS crypto image.
crypto key generate rsa modulus 2048
ip ssh version 2
ip ssh time-out 60
ip ssh authentication-retries 3
!
! 4. Require local authentication on console and VTY.
line console 0
 login local
 exec-timeout 10 0
 logging synchronous
 exit
line vty 0 4
 login local
 transport input ssh
 exec-timeout 10 0
 exit
! If this platform also has VTY 5–15, configure them likewise:
! line vty 5 15
!  login local
!  transport input ssh
!  exec-timeout 10 0
!  exit
!
! 5. Optional: allow only a trusted management subnet.
! ip access-list standard MGMT-SOURCES
!  permit <MANAGEMENT_NETWORK> <WILDCARD_MASK>
!  deny any log
!  exit
! line vty 0 4
!  access-class MGMT-SOURCES in
!  exit
!
! 6. Verification. Keep a working session during changes.
end
show ip ssh
show ssh
show running-config | section line vty
show running-config | include username|enable secret|ip domain-name
! From a separate client: ssh -l admin <ROUTER_IP>`},
 {id:'interfaces',name:'03  Interfaces & IPv4',note:'Assign LAN/WAN addresses, descriptions, interface state and optional subinterfaces.',code:`! ROUTER INTERFACE CONFIGURATION
! Physical interface names depend on the device: G0/0, G0/0/0, F0/0, etc.
enable
configure terminal
!
! 1. LAN side
interface GigabitEthernet0/0
 description LAN - users
 ip address 192.168.10.1 255.255.255.0
 no shutdown
 exit
!
! 2. WAN / transit side (edit to your actual routed link)
interface GigabitEthernet0/1
 description WAN - ISP or upstream
 ip address 10.0.0.2 255.255.255.252
 no shutdown
 exit
!
! 3. OPTIONAL: router-on-a-stick instead of a plain LAN IP.
! A parent interface with subinterfaces should NOT also have a normal L3 address.
! interface GigabitEthernet0/0
!  no ip address
!  no shutdown
!  exit
! interface GigabitEthernet0/0.10
!  encapsulation dot1Q 10
!  description VLAN10 - users
!  ip address 192.168.10.1 255.255.255.0
!  exit
! interface GigabitEthernet0/0.20
!  encapsulation dot1Q 20
!  description VLAN20 - guests
!  ip address 192.168.20.1 255.255.255.0
!  exit
!
end
show ip interface brief
show interfaces description
show ip interface GigabitEthernet0/0
! Verify that interfaces show up/up before moving on.`},
 {id:'routing',name:'04  Static & Default Routing',note:'Configure the required next hops and verify both forward and return paths.',code:`! ROUTING — replace example destinations and next hops.
! Do not add routes for directly connected networks.
enable
configure terminal
!
! 1. Default IPv4 route to upstream/ISP.
ip route 0.0.0.0 0.0.0.0 10.0.0.1
!
! 2. OPTIONAL: route a remote private subnet via a reachable neighbor.
! ip route 172.16.20.0 255.255.255.0 10.0.0.1
!
! 3. OPTIONAL: backup floating default route (higher administrative distance).
! ip route 0.0.0.0 0.0.0.0 10.0.0.5 200
!
end
show ip route
show ip route static
ping 10.0.0.1
traceroute 8.8.8.8
! Confirm return routes exist on the other router and ACLs permit traffic.
! IMPORTANT: ip default-gateway is for an L2 switch, not an IP-routing router.`},
 {id:'dhcp',name:'05  DHCP Server & Relay',note:'Router DHCP pools, exclusions, DNS, lease and forwarding to external DHCP.',code:`! DHCP — choose LOCAL SERVER or RELAY for each subnet, not both.
enable
configure terminal
!
! OPTION A — Router is DHCP server for the LAN.
service dhcp
ip dhcp excluded-address 192.168.10.1 192.168.10.20
ip dhcp pool USERS
 network 192.168.10.0 255.255.255.0
 default-router 192.168.10.1
 dns-server 192.168.10.10 1.1.1.1
 domain-name lab.local
 lease 7
 exit
!
! OPTION B — DHCP server lives elsewhere (omit local pool above).
! Apply helper on the interface receiving DHCP broadcasts.
! interface GigabitEthernet0/0
!  ip helper-address 172.16.10.10
!  exit
!
end
show ip dhcp pool
show ip dhcp binding
show ip dhcp conflict
show running-config | section ip dhcp
! Check clients receive IP, prefix/mask, default gateway and DNS.`},
 {id:'acl',name:'06  ACLs & Traffic Rules',note:'Build standard or extended ACLs, apply in the intended direction, inspect hits.',code:`! ACLs — examples are alternatives, not a ready-made security policy.
! A missing permit becomes an implicit deny. Plan your rule order first.
enable
configure terminal
!
! OPTION A — Standard ACL: allow known source subnet.
! ip access-list standard LAN-SOURCES
!  remark Allowed client subnet
!  permit 192.168.10.0 0.0.0.255
!  deny any log
!  exit
!
! OPTION B — Extended ACL: protect a destination/port with precise matching.
ip access-list extended LAN-POLICY
 remark Allow LAN DNS queries to internal DNS
 permit udp 192.168.10.0 0.0.0.255 host 192.168.10.10 eq 53
 permit tcp 192.168.10.0 0.0.0.255 host 192.168.10.10 eq 53
 remark Allow other IPv4 traffic (replace with actual policy)
 permit ip 192.168.10.0 0.0.0.255 any
 deny ip any any log
 exit
!
! 3. Attach to the correct interface and direction.
interface GigabitEthernet0/0
 ip access-group LAN-POLICY in
 exit
!
end
show access-lists
show ip interface GigabitEthernet0/0
! CAUTION: test SSH reachability before applying management ACLs remotely.
! Use 'no ip access-group LAN-POLICY in' to remove this attachment.`},
 {id:'nat',name:'07  NAT & PAT',note:'NAT overload, inside/outside roles, translations and optional port forwarding.',code:`! NAT/PAT — required only when this router translates addresses.
! The outside interface must have upstream reachability.
enable
configure terminal
!
! 1. Identify inside and outside interfaces.
interface GigabitEthernet0/0
 ip nat inside
 exit
interface GigabitEthernet0/1
 ip nat outside
 exit
!
! 2. Match the private source networks that need translation.
ip access-list standard NAT-SOURCES
 permit 192.168.10.0 0.0.0.255
 exit
!
! 3. Overload many inside addresses on the outside interface address.
ip nat inside source list NAT-SOURCES interface GigabitEthernet0/1 overload
!
! 4. OPTIONAL: static TCP forward to an internal web server.
! ip nat inside source static tcp 192.168.10.10 443 interface GigabitEthernet0/1 443
!
end
show ip nat statistics
show ip nat translations
show ip interface brief
! Generate real traffic from a LAN host before expecting translations.
! NAT alone does not provide a default route; configure that in Routing.`},
 {id:'ospf',name:'08  OSPF Dynamic Routing',note:'Single-area OSPF, passive LANs, router ID, neighbor and route verification.',code:`! OSPFv2 — use only if the network runs a dynamic routing protocol.
! Example: transit 10.0.0.0/30, LAN 192.168.10.0/24.
enable
configure terminal
router ospf 1
 router-id 1.1.1.1
 passive-interface default
 no passive-interface GigabitEthernet0/1
 network 10.0.0.0 0.0.0.3 area 0
 network 192.168.10.0 0.0.0.255 area 0
 exit
!
! OPTIONAL: advertise default route if one exists in this router's RIB.
! router ospf 1
!  default-information originate
!  exit
!
end
show ip ospf neighbor
show ip ospf interface brief
show ip protocols
show ip route ospf
! Each neighbor needs matching area, subnet, hello/dead timers and MTU.
! Router ID changes may require clearing the process (disruptive).`},
 {id:'ipv6',name:'09  IPv6 & SLAAC',note:'Dual-stack interfaces, IPv6 routing, default route and address discovery.',code:`! IPv6 — optional, but complete when the lab uses IPv6.
! 2001:db8::/32 is DOCUMENTATION ONLY, not public production space.
enable
configure terminal
ipv6 unicast-routing
!
interface GigabitEthernet0/0
 ipv6 address 2001:DB8:ACAD:10::1/64
 ipv6 enable
 no shutdown
 exit
interface GigabitEthernet0/1
 ipv6 address 2001:DB8:ACAD:20::2/64
 ipv6 enable
 no shutdown
 exit
!
! Stateless autoconfiguration is advertised with IPv6 Router Advertisements.
! Client-side SLAAC requires an enabled /64 LAN and permitted ICMPv6.
!
! OPTIONAL IPv6 default route via a known upstream next hop.
! ipv6 route ::/0 2001:DB8:ACAD:20::1
!
! OPTIONAL DHCPv6 other-info mode (only if DHCPv6 service exists):
! interface GigabitEthernet0/0
!  ipv6 nd other-config-flag
!  exit
!
end
show ipv6 interface brief
show ipv6 route
show ipv6 neighbors
ping ipv6 2001:DB8:ACAD:20::1`},
 {id:'services',name:'10  Time, Logs & Discovery',note:'NTP, syslog, DNS lookup and CDP/LLDP operational settings.',code:`! NETWORK SERVICES — select those provided in your network.
enable
configure terminal
!
! 1. Set an appropriate timezone (example: Denmark, winter time UTC+1).
clock timezone CET 1
! OPTIONAL DST rules must match the jurisdiction and IOS syntax.
!
! 2. Synchronize time with an authorized NTP server.
ntp server 192.168.10.10 prefer
!
! 3. Send operational logs to the syslog collector.
service timestamps log datetime msec localtime show-timezone
logging host 192.168.10.10
logging trap informational
!
! 4. DNS resolution is optional and was disabled for typos in Basic Setup.
! ip name-server 192.168.10.10
! ip domain-lookup
!
! 5. Neighbor discovery; avoid exposing topology on untrusted ports.
cdp run
! lldp run
!
end
show clock detail
show ntp associations
show logging
show cdp neighbors detail
! SNMP is deliberately NOT enabled with a default/community credential.
! If required, configure authenticated SNMPv3 per your monitoring platform.`},
 {id:'verify',name:'11  Verify, Save & Backup',note:'Final checks, configuration persistence and safe backup/recovery.',code:`! FINAL CHECK — run in privileged EXEC mode (Router#).
enable
show version
show ip interface brief
show interfaces description
show ip route
show ip protocols
show running-config
show ip ssh
show access-lists
show logging
!
! Verify with real endpoint tests:
! ping <LOCAL_GATEWAY>
! ping <REMOTE_SUBNET_HOST>
! traceroute <REMOTE_SUBNET_HOST>
! From a client: verify DHCP, DNS, SSH and permitted traffic.
!
! Save only after checks pass.
copy running-config startup-config
! Confirm Destination filename [startup-config]? by pressing Enter.
show startup-config
!
! OPTIONAL: save a backup to a server you control.
! copy running-config scp:
! Supply the remote host, username and filename when prompted.
! Avoid insecure TFTP outside isolated labs.
!
! OPTIONAL rollback instructions (use deliberately):
! configure replace nvram:startup-config force
! This may cut off your remote session. Back up and verify first.`}
 ],
 Switch:[
 {id:'basic',name:'01  Basic Setup',note:'Switch identity, terminal preparation, banner and safe initial checks.',code:`! BASIC SWITCH SETUP — from Switch> prompt.
enable
configure terminal
hostname SW1
no ip domain-lookup
banner motd ^Authorized access only. All activity may be monitored.^ 
line console 0
 logging synchronous
 exec-timeout 10 0
 exit
end
show version
show running-config | include hostname|domain-lookup
show interfaces status
! Port names and feature support vary between Catalyst/IOS variants.`},
 {id:'access',name:'02  Security & SSH',note:'Single place for enable secret, local users, RSA, SSH and management login.',code:`! SWITCH MANAGEMENT ACCESS — configure while console-connected.
enable
configure terminal
enable secret <STRONG_ENABLE_SECRET>
username admin privilege 15 secret <STRONG_ADMIN_SECRET>
ip domain-name lab.local
crypto key generate rsa modulus 2048
ip ssh version 2
ip ssh time-out 60
ip ssh authentication-retries 3
!
line console 0
 login local
 exec-timeout 10 0
 logging synchronous
 exit
line vty 0 4
 login local
 transport input ssh
 exec-timeout 10 0
 exit
! If VTY 5–15 exist, secure those too:
! line vty 5 15
!  login local
!  transport input ssh
!  exit
end
show ip ssh
show running-config | section line vty
! Test SSH only after Management IP is configured.`},
 {id:'management',name:'03  Management IP & Gateway',note:'SVI, management VLAN, L2 default gateway and management reachability.',code:`! LAYER 2 SWITCH MANAGEMENT — use an existing management VLAN.
enable
configure terminal
vlan 99
 name MANAGEMENT
 exit
interface Vlan99
 description Switch management
 ip address 192.168.99.2 255.255.255.0
 no shutdown
 exit
!
! For a LAYER-2 switch only, with ip routing disabled:
ip default-gateway 192.168.99.1
!
! Ensure VLAN 99 has an active connected port/trunk, or SVI may be down.
! Assign access/trunk membership in the VLAN & Trunks category.
end
show ip interface brief
show vlan brief
ping 192.168.99.1
! On a multilayer switch with 'ip routing', use 'ip route 0.0.0.0 ...' instead.`},
 {id:'vlans',name:'04  VLANs, Access & Trunks',note:'VLAN database, access endpoints, voice VLAN, 802.1Q trunks and native VLAN.',code:`! VLAN AND PORT DEPLOYMENT — interface names are examples.
enable
configure terminal
!
! 1. Create user, voice and native VLANs.
vlan 10
 name USERS
 exit
vlan 20
 name VOICE
 exit
vlan 999
 name NATIVE_UNUSED
 exit
!
! 2. Assign a client-facing ACCESS port.
interface GigabitEthernet0/1
 description User workstation
 switchport mode access
 switchport access vlan 10
 spanning-tree portfast
 no shutdown
 exit
!
! 3. OPTIONAL phone + PC port (if IP phones are deployed).
! interface GigabitEthernet0/2
!  switchport mode access
!  switchport access vlan 10
!  switchport voice vlan 20
!  spanning-tree portfast
!  no shutdown
!  exit
!
! 4. Uplink as trunk: agree allowed/native VLANs with neighbor.
interface GigabitEthernet0/24
 description Uplink to distribution
 switchport mode trunk
 switchport trunk native vlan 999
 switchport trunk allowed vlan 10,20,99,999
 no shutdown
 exit
! Some older platforms also require 'switchport trunk encapsulation dot1q'.
end
show vlan brief
show interfaces trunk
show interfaces switchport
! Verify both ends have matching trunk/native/allowed settings.`},
 {id:'stp',name:'05  STP & Loop Protection',note:'Rapid-PVST, edge protection and root placement (no accidental loops).',code:`! SPANNING TREE — configure deliberately on every relevant switch.
enable
configure terminal
!
! 1. Rapid PVST is common on IOS Catalyst. Verify platform support.
spanning-tree mode rapid-pvst
!
! 2. Edge ports should use PortFast; global BPDU Guard protects them.
spanning-tree portfast default
spanning-tree portfast bpduguard default
!
! 3. OPTIONAL: choose the intended root on the distribution switch only.
! spanning-tree vlan 10,20,99 root primary
! On the backup distribution switch:
! spanning-tree vlan 10,20,99 root secondary
!
! 4. OPTIONAL: disable unused access ports (review port range!).
! interface range GigabitEthernet0/10 - 23
!  description UNUSED - disabled
!  shutdown
!  exit
end
show spanning-tree summary
show spanning-tree vlan 10
show spanning-tree inconsistentports
! Do not enable edge/PortFast on links between switches.`},
 {id:'portsec',name:'06  Access Port Security',note:'MAC learning limits, sticky addresses and violation handling.',code:`! PORT SECURITY — ordinary access ports only; do not apply blindly to trunks.
enable
configure terminal
interface GigabitEthernet0/1
 switchport mode access
 switchport port-security
 switchport port-security maximum 2
 switchport port-security mac-address sticky
 switchport port-security violation restrict
 exit
end
show port-security
show port-security interface GigabitEthernet0/1
show port-security address
! 'restrict' logs/drops extra MACs; 'shutdown' err-disables the port.
! IP phones/virtualization may require a higher legitimate MAC limit.`},
 {id:'dhcpguard',name:'07  DHCP Snooping & ARP',note:'Block rogue DHCP servers, trust uplinks, and optionally use DAI.',code:`! L2 DHCP PROTECTION — only where supported and appropriate.
enable
configure terminal
ip dhcp snooping
ip dhcp snooping vlan 10,20
!
! Trust ONLY legitimate uplinks toward your DHCP server.
interface GigabitEthernet0/24
 ip dhcp snooping trust
 exit
!
! OPTIONAL: limit client DHCP packets on ordinary access ports.
! interface GigabitEthernet0/1
!  ip dhcp snooping limit rate 15
!  exit
!
! OPTIONAL: DAI uses DHCP snooping bindings for inspection.
! Static hosts may require ARP ACLs before enabling DAI.
! ip arp inspection vlan 10,20
! interface GigabitEthernet0/24
!  ip arp inspection trust
!  exit
end
show ip dhcp snooping
show ip dhcp snooping binding
show ip arp inspection vlan 10
! DHCP server configuration itself belongs on the router/server, not this L2 switch.`},
 {id:'etherchannel',name:'08  EtherChannel / LACP',note:'Bundle matching uplink ports using LACP; verify channel and trunk consistency.',code:`! LACP — only use when both endpoints intentionally share a port-channel.
! Member ports must have matching speed, duplex, VLAN and trunk settings.
enable
configure terminal
interface range GigabitEthernet0/23 - 24
 description LACP uplink members
 switchport mode trunk
 switchport trunk allowed vlan 10,20,99,999
 channel-group 1 mode active
 no shutdown
 exit
interface Port-channel1
 description Bundled uplink
 switchport mode trunk
 switchport trunk allowed vlan 10,20,99,999
 exit
end
show etherchannel summary
show interfaces port-channel 1
show interfaces trunk
! Verify neighbor uses a compatible LACP bundle; don't combine unrelated links.`},
 {id:'l3',name:'09  L3 Switching & Inter-VLAN',note:'Optional routed SVIs for a multilayer switch; routes, not L2 default gateway.',code:`! MULTILAYER SWITCH ONLY — skip if the switch is L2-only.
! Verify it supports 'ip routing' and has the right license/features.
enable
configure terminal
ip routing
!
interface Vlan10
 description Gateway - users
 ip address 192.168.10.1 255.255.255.0
 no shutdown
 exit
interface Vlan20
 description Gateway - voice
 ip address 192.168.20.1 255.255.255.0
 no shutdown
 exit
!
! Configure the VLAN membership/uplinks in VLANs & Trunks.
! A true routed uplink may use 'no switchport' (platform-dependent).
ip route 0.0.0.0 0.0.0.0 192.168.99.1
end
show ip route
show ip interface brief
ping 192.168.99.1
! Do NOT use 'ip default-gateway' with routing enabled.
! DHCP relay (if needed) belongs on each client-facing SVI:
! interface Vlan10
!  ip helper-address <DHCP_SERVER_IP>
!  exit`},
 {id:'acl',name:'10  VLAN ACL / Traffic Policy',note:'Optional inter-VLAN ACLs on multilayer switches, including interface binding.',code:`! L3 SWITCH FILTERING — requires routed SVIs and ACL support.
! Decide the traffic policy before applying it.
enable
configure terminal
ip access-list extended USER-TO-SERVERS
 remark Allow user subnet to internal DNS
 permit udp 192.168.10.0 0.0.0.255 host 192.168.99.10 eq 53
 permit tcp 192.168.10.0 0.0.0.255 host 192.168.99.10 eq 53
 remark Other traffic per site policy
 permit ip 192.168.10.0 0.0.0.255 any
 deny ip any any log
 exit
interface Vlan10
 ip access-group USER-TO-SERVERS in
 exit
end
show access-lists
show ip interface Vlan10
! Applying ACLs can block connectivity or management. Test with console access.
! Plain L2 switches generally cannot apply routed SVI ACLs.`},
 {id:'services',name:'11  Time, Logs & Discovery',note:'Switch clock, NTP, syslog and neighbor visibility.',code:`! NETWORK SERVICES — point at authorized infrastructure.
enable
configure terminal
clock timezone CET 1
ntp server 192.168.99.10 prefer
service timestamps log datetime msec localtime show-timezone
logging host 192.168.99.10
logging trap informational
cdp run
! lldp run
end
show clock detail
show ntp associations
show logging
show cdp neighbors detail
! Do not enable insecure SNMPv1/v2c with guessable community strings.
! If required, use authenticated SNMPv3 as supported by your platform.`},
 {id:'verify',name:'12  Verify, Save & Backup',note:'Port/VLAN/STP/SSH validation, startup configuration and backups.',code:`! FINAL SWITCH VERIFICATION — privileged EXEC mode.
enable
show version
show interfaces status
show interfaces description
show vlan brief
show interfaces trunk
show spanning-tree summary
show etherchannel summary
show ip interface brief
show ip ssh
show running-config
show logging
!
! Verify from a client: VLAN assignment, DHCP, DNS, SSH to switch,
! and connectivity through the correct trunk/uplink.
!
copy running-config startup-config
show startup-config
!
! OPTIONAL secure backup:
! copy running-config scp:
! Verify destination and credentials before transferring.
! Have console access before making changes that may lose management.`}
 ]
};
function checklistCommands(guide){
 return String(guide?.code||'').split(/\r?\n/).map(x=>x.trim()).filter(x=>x && !x.startsWith('!'));
}
function checklistHostname(device){
 const text=String(device?.name||'').trim().replace(/[^a-zA-Z0-9_-]/g,'');
 return text && /^[a-zA-Z]/.test(text)?text.slice(0,40):(device?.kind==='Switch'?'S1':'R1');
}
function checklistTerminal(device,guide){
 if(!device||!guide)return '';
 const commands=checklistCommands(guide);
 let host=checklistHostname(device),level='user',submode='',indent='';
 const prompt=()=>host+(level==='user'?'>':level==='exec'?'#':level==='config'?'(config)#':'(config-'+submode+')#');
 const lines=[];
 for(const command of commands){
  lines.push(prompt()+command);
  if(command==='enable' && level==='user'){level='exec';continue}
  if(command==='disable' && level==='exec'){level='user';continue}
  if(command==='configure terminal' || command==='conf t'){level='config';submode='';continue}
  if(command==='end' && (level==='config'||level==='sub')){level='exec';submode='';continue}
  if(command==='exit'){
   if(level==='sub'){level='config';submode=''}
   else if(level==='config')level='exec';
   else if(level==='exec')level='user';
   continue;
  }
  if(level==='config' && /^hostname\s+\S+/i.test(command)){host=command.split(/\s+/)[1];continue}
  if(level==='config'){
   if(/^interface(?:\s|$)/i.test(command)){level='sub';submode='if'}
   else if(/^line\s/i.test(command)){level='sub';submode='line'}
   else if(/^router\s/i.test(command)){level='sub';submode='router'}
   else if(/^ip\s+dhcp\s+pool\s/i.test(command)){level='sub';submode='dhcp-config'}
   else if(/^ip\s+access-list\s/i.test(command)){level='sub';submode='ext-nacl'}
   else if(/^ipv6\s+access-list\s/i.test(command)){level='sub';submode='ipv6-acl'}
   else if(/^vlan\s+\d/i.test(command)){level='sub';submode='vlan'}
  }
  if(command==='copy running-config startup-config'){
   lines.push('Destination filename [startup-config]?');
   lines.push('Building configuration...');
   lines.push('[OK]');
  }
 }
 lines.push(prompt());
 return lines.join('\n');
}
const checklistCss=`
.checklist-top{display:flex;gap:10px;align-items:end;flex-wrap:wrap;margin:18px 0 12px}
.checklist-top label{display:grid;gap:5px;color:#bfcde0;font-size:12px;font-weight:650}
.checklist-top select,.checklist-top input{min-width:160px;background:#172537;color:#e5edf7;border:1px solid #425571;border-radius:8px;padding:11px}
.checklist-top button,.checklist-actions button,.checklist-output button{border-radius:8px;padding:10px 14px;cursor:pointer}
.checklist-device-list{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0 16px}
.checklist-device{position:relative;min-width:145px;min-height:80px;text-align:left;background:#19293a;border:1px solid #40536c;border-radius:12px;padding:12px 14px;cursor:pointer;color:#e4eafa}
.checklist-device strong,.checklist-device small{display:block}.checklist-device small{margin-top:9px;color:#9faec2}
.checklist-device.chosen{border:2px solid #6ea8fb;background:#203650}
.checklist-device.finished{background:#163b33;border-color:#299e75}.checklist-device.finished small{color:#81e1af}
.checklist-actions{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin:0 0 16px}
.checklist-actions .checklist-complete{background:#226b55;color:white;border:1px solid #369a79}
.checklist-actions .checklist-reopen{background:#414d61;color:white;border:1px solid #718096}
.checklist-grid{display:grid;grid-template-columns:minmax(265px,0.85fr) minmax(350px,1.35fr);gap:18px;align-items:stretch}
.checklist-panel{background:#172332;border:1px solid #34465b;border-radius:13px;padding:14px;min-width:0}
.checklist-panel h2{margin:0 0 9px}.checklist-subtle{color:#a6b9cf;font-size:13px;line-height:1.55}
.checklist-rows{display:grid;gap:7px;margin-top:15px}
.checklist-entry{display:flex;align-items:stretch;gap:7px}
.checklist-select{display:flex;align-items:center;text-align:left;flex:1;min-width:0;background:#243449;color:#e5edf7;border:1px solid #40546d;border-radius:9px;padding:11px;cursor:pointer;font-size:14px}
.checklist-select.chosen{border-color:#6ca8e4;background:#28476b}
.checklist-check{display:flex;align-items:center;justify-content:center;min-width:42px;padding:0 9px;background:#243449;border:1px solid #40546d;border-radius:9px;cursor:pointer}
.checklist-check input{width:19px;height:19px;accent-color:#42a885;cursor:pointer}
.checklist-output{display:flex;flex-direction:column;min-height:0}
.checklist-output-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:9px}
.checklist-output-tools{display:flex;gap:8px;flex-wrap:wrap}
.checklist-code{display:block;box-sizing:border-box;width:100%;flex:1 1 auto;height:clamp(560px,75vh,1100px);min-height:560px;overflow:auto;margin-top:12px;padding:16px;background:#090f17;color:#d9e5f4;border:1px solid #45617c;border-radius:8px;line-height:1.6;font:13px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace;white-space:pre;tab-size:2;user-select:text}
.checklist-empty{background:#192b3d;border:1px dashed #4d627a;border-radius:10px;padding:26px;color:#b5c4d6}
.checklist-top label{color:#c8c2d0}
.checklist-top select,.checklist-top input{background:#2b2c35;color:#e9e5ef;border:1px solid #625a6c;border-radius:8px}
.checklist-top button,.checklist-actions button,.checklist-output button{background:#35333e;color:#e8e4ed;border:1px solid #615a6a;border-radius:8px;transition:background .14s,border-color .14s}
.checklist-top button:hover,.checklist-actions button:hover,.checklist-output button:hover{background:#423d4b;border-color:#8a7b98}
#checklist-add{background:#484050;border-color:#877693;color:#f1ebf5;font-weight:600}
#checklist-add:hover{background:#574a60;border-color:#a494b0}
.checklist-device{background:#303039;border-color:#56515e;color:#eeeaf1}
.checklist-device.chosen{background:#403b48!important;border:1px solid #8c7a99;color:#f5f0f7}
.checklist-device small{color:#b6abbf}
.checklist-device.finished{background:#303e38;border-color:#749b83!important}
.checklist-device.finished small{color:#a9cbb1}
.checklist-panel{background:#2b2c35!important;border-color:#534d5d!important}
.checklist-subtle{color:#b7adbf}
.checklist-select{background:#34313c!important;border:1px solid #5d5567;color:#e8e3ed}
.checklist-select.chosen{background:#47404f!important;border-color:#9d8aab}
.checklist-check{background:#34313c;border:1px solid #5d5567;border-radius:8px}
.checklist-check input{width:18px;height:18px;accent-color:#a88db7;cursor:pointer}
.checklist-check:has(input:checked){background:#453b4a;border-color:#9b82aa}
.checklist-check:focus-within{outline:2px solid #a88db7;outline-offset:2px}
.checklist-code{background:#23252c!important;border-color:#554e61;color:#e3e1e8}
.checklist-empty{background:#323039;border-color:#655a6c;color:#bfb4c7}
.checklist-actions .checklist-complete{background:#40584c;border-color:#739d83;color:#edf5ef}
.checklist-actions .checklist-reopen{background:#45404e;border-color:#82738f;color:#f1ebf5}

@media(max-width:920px){.checklist-grid{grid-template-columns:1fr}.checklist-code{height:500px;min-height:500px}}
`;
const checklistCompact=document.createElement('style');checklistCompact.textContent=`
body:has(#checklist-cli) main{padding-top:10px}
body:has(#checklist-cli) main h1{margin-bottom:5px}
body:has(#checklist-cli) .subtitle{margin-bottom:8px}
.checklist-top{margin-top:3px!important;margin-bottom:6px!important}
.checklist-device-list{margin-bottom:7px!important}
.checklist-actions{margin-bottom:8px!important}
.checklist-grid{gap:10px}
.checklist-panel{padding:10px}
.checklist-rows{gap:4px;margin-top:7px}
.checklist-select{padding:7px 9px;font-size:12px}
.checklist-code{height:calc(100vh - 265px);min-height:300px;max-height:calc(100vh - 265px);margin-top:7px}
@media(min-width:921px){.checklist-grid{align-items:start}.checklist-panel{max-height:calc(100vh - 235px);overflow:auto}.checklist-output{overflow:hidden}.checklist-code{height:calc(100vh - 300px);max-height:calc(100vh - 300px)}}
`;document.head.append(checklistCompact);
const checklistStyle=document.createElement('style');checklistStyle.textContent=checklistCss;document.head.append(checklistStyle);
let checklistViewDevice=null;
const checklistViewCategories=new Map();
function renderChecklist(){
 title('CONFIGURATION BUILDER');
 if(!Array.isArray(state.checklistDevices))state.checklistDevices=[];
 let devices=state.checklistDevices;
 let selected=devices.find(d=>d.id===checklistViewDevice)||devices[0]||null;
 checklistViewDevice=selected?.id||null;
 let categoryId=checklistViewCategories.get(checklistViewDevice)||'basic';
 content.insertAdjacentHTML('beforeend',`<div class="checklist-top"><label>ADD DEVICE<select id="checklist-kind"><option>Router</option><option>Switch</option></select></label><button id="checklist-add">+ Add device</button><button id="checklist-reset-all" type="button">Reset all devices</button></div><div id="checklist-device-list" class="checklist-device-list"></div><div id="checklist-device-actions" class="checklist-actions"></div><div class="checklist-grid"><section class="checklist-panel"><h2 id="checklist-heading" hidden>Configuration categories</h2><div id="checklist-progress" class="checklist-subtle"></div><div id="checklist-categories" class="checklist-rows"></div></section><section class="checklist-panel checklist-output"><div class="checklist-output-head"><h2 id="checklist-output-title">IOS CLI</h2><div class="checklist-output-tools"><button id="checklist-copy">Copy CLI</button><button id="checklist-export">Export .txt</button></div></div><pre id="checklist-cli" class="checklist-code" tabindex="0" aria-label="Cisco IOS terminal transcript"></pre></section></div>`);
 const current=()=>devices.find(d=>d.id===checklistViewDevice)||null;
 const guide=()=>{const d=current();return d?(checklistGuides[d.kind].find(g=>g.id===categoryId)||checklistGuides[d.kind][0]):null};
 function redraw(){
  const d=current();
  $('checklist-device-list').innerHTML=devices.length?devices.map(x=>`<button class="checklist-device ${x.id===d?.id?'chosen':''} ${x.done?'finished':''}" data-device="${esc(x.id)}"><strong>${x.kind==='Router'?'◉':'▦'} ${esc(x.name)}</strong><small>${x.done?'✓ Device completed':'○ In progress'}</small></button>`).join(''):'<div class="checklist-empty">No devices yet.</div>';
  $('checklist-device-list').querySelectorAll('[data-device]').forEach(b=>b.onclick=()=>{checklistViewDevice=b.dataset.device;const x=current();categoryId=checklistViewCategories.get(x.id)||'basic';redraw()});
  $('checklist-device-actions').innerHTML=d?`<button id="checklist-mark" class="${d.done?'checklist-reopen':'checklist-complete'}">${d.done?'↺ Reopen Device':'✓ Mark Device as Complete'}</button><button id="checklist-rename">Rename</button><button id="checklist-reset">Reset checklist</button><button id="checklist-delete">Remove device</button>`:'';
  if(d){
    $('checklist-mark').onclick=()=>{d.done=!d.done;checkpoint();redraw()};
    $('checklist-rename').onclick=()=>{const name=prompt('Device name',d.name);if(name===null)return;const value=name.trim().slice(0,65);if(!value)return;d.name=value;checkpoint();redraw()};
    $('checklist-reset').onclick=()=>{if(!confirm('Reset '+d.name+' checklist? This clears checked categories and reopens the device, but keeps the device.'))return;d.checked=[];d.done=false;checkpoint();redraw()};
    $('checklist-delete').onclick=()=>{if(!confirm('Remove '+d.name+' and its checklist progress?'))return;devices=devices.filter(x=>x.id!==d.id);state.checklistDevices=devices;checklistViewDevice=devices[0]?.id||null;categoryId='basic';checkpoint();redraw()};
  }
  $('checklist-heading').textContent=d?`${d.name} · Checklist`:'Configuration categories';
  const categories=d?checklistGuides[d.kind]:[];
  const done=d?categories.filter(g=>d.checked?.includes(g.id)).length:0;
  $('checklist-progress').textContent=d?`${done} of ${categories.length} categories checked · Device status: ${d.done?'Completed':'In progress'}`:'';
  $('checklist-categories').innerHTML=categories.map(g=>`<div class="checklist-entry"><button class="checklist-select ${categoryId===g.id?'chosen':''}" data-category="${g.id}">${esc(g.name)}</button><label class="checklist-check" title="Mark this category done"><input type="checkbox" data-checked="${g.id}" ${d.checked?.includes(g.id)?'checked':''} aria-label="Mark ${esc(g.name)} completed"></label></div>`).join('');
  $('checklist-categories').querySelectorAll('[data-category]').forEach(b=>b.onclick=()=>{categoryId=b.dataset.category;checklistViewCategories.set(d.id,categoryId);updateOutput();$('checklist-categories').querySelectorAll('[data-category]').forEach(x=>x.classList.toggle('chosen',x===b))});
  $('checklist-categories').querySelectorAll('[data-checked]').forEach(b=>b.onchange=()=>{d.checked=Array.isArray(d.checked)?d.checked:[];d.checked=b.checked?[...new Set([...d.checked,b.dataset.checked])]:d.checked.filter(x=>x!==b.dataset.checked);checkpoint();$('checklist-progress').textContent=`${categories.filter(g=>d.checked.includes(g.id)).length} of ${categories.length} categories checked · Device status: ${d.done?'Completed':'In progress'}`});
  updateOutput();
 }
 function updateOutput(){const d=current(),g=guide();$('checklist-output-title').textContent=g?`${d.name} · ${g.name.replace(/^\d+\s+/,'')}`:'IOS CLI';$('checklist-cli').textContent=g?checklistTerminal(d,g):'';$('checklist-cli').scrollTop=0;$('checklist-copy').disabled=!g;$('checklist-export').disabled=!g}
 $('checklist-reset-all').onclick=()=>{if(!devices.length)return;if(!confirm('Delete ALL checklist devices and their progress? This cannot be undone after you leave the page.'))return;devices=[];state.checklistDevices=[];checklistViewDevice=null;categoryId='basic';checkpoint();redraw()};
 $('checklist-add').onclick=()=>{const kind=$('checklist-kind').value,num=devices.filter(d=>d.kind===kind).length+1,name=`${kind} ${num}`;const id='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);devices.push({id,kind,name,done:false,checked:[]});state.checklistDevices=devices;checklistViewDevice=id;categoryId='basic';checkpoint();redraw()};
 $('checklist-copy').onclick=()=>copyValue(checklistCommands(guide()).join('\n'),$('checklist-copy'));
 $('checklist-export').onclick=()=>{const d=current(),g=guide();if(!d||!g)return;download((d.name+'-'+g.id).replace(/[^a-z0-9-]/gi,'_')+'.txt',checklistCommands(g).join('\n'))};
 if(selected&&!checklistViewDevice)checklistViewDevice=selected.id;
 redraw();
}


const osiLayers=[
 {number:7,name:'Application',pdu:'Data',key:'Network services for applications',address:'Application-level names and resources',examples:['HTTP / HTTPS','DNS','DHCP','SMTP'],explain:'The services that applications use to communicate over a network. A web browser requesting a page and a DNS client resolving a name are examples.',diagnose:'Website fails by name but works by IP',check:'Test DNS resolution, the requested URL, and application service availability.',color:'#866ab8'},
 {number:6,name:'Presentation',pdu:'Data',key:'How the data is represented',address:'No OSI-layer address',examples:['Encoding','Compression','Data format','Encryption representation'],explain:'Makes the data understandable to the receiving application: representation, formatting, encoding, and (in the OSI model) encryption or compression.',diagnose:'One endpoint cannot interpret received data',check:'Compare data format, character encoding, and cryptographic compatibility.',color:'#a476b7'},
 {number:5,name:'Session',pdu:'Data',key:'Keeping a conversation organized',address:'Session context',examples:['Session establishment','Session maintenance','Session termination'],explain:'Organizes communication sessions, including establishing, maintaining, and closing an exchange. Real TCP/IP implementations do not map every OSI session function to a separate protocol.',diagnose:'A connection repeatedly loses its application session',check:'Inspect session lifetimes, authentication state, and application logs.',color:'#7293c6'},
 {number:4,name:'Transport',pdu:'TCP segment / UDP datagram',key:'The right process on the right host',address:'TCP/UDP port numbers',examples:['TCP','UDP','Port 443','Port 53'],explain:'Provides end-to-end process communication. TCP manages reliable ordered byte streams; UDP offers lightweight datagrams. Ports identify the destination service.',diagnose:'Ping works but the expected TCP service does not',check:'Check listening ports, TCP/UDP choice, host firewalls, and transport reachability.',color:'#4eaa93'},
 {number:3,name:'Network',pdu:'Packet',key:'Across networks to the destination',address:'Source / destination IP',examples:['IPv4','IPv6','Routers','ICMP'],explain:'Uses logical addressing and routing between networks. A router chooses a next hop and forwards an IP packet.',diagnose:'Same-subnet traffic works but remote networks do not',check:'Check IP address, prefix, default gateway, and routing tables.',color:'#d1a65a'},
 {number:2,name:'Data Link',pdu:'Frame',key:'Delivery across one local link',address:'Source / destination MAC',examples:['Ethernet','Switches','VLANs','MAC table'],explain:'Packages packets into frames for a local link. Ethernet switches forward frames using MAC addresses; the Layer 2 header can change at each routed hop.',diagnose:'Wrong VLAN or no MAC learning on a switch port',check:'Check switchport mode, VLAN membership, trunking, ARP/ND, and the MAC table.',color:'#ce8567'},
 {number:1,name:'Physical',pdu:'Bits',key:'Signals over the medium',address:'No MAC/IP address here',examples:['Copper','Fiber','Radio','Link LEDs'],explain:'Moves raw bits as signals through copper, fiber, or wireless media. Without a working physical link, nothing higher up can communicate.',diagnose:'Link down or no link light',check:'Check cable/transceiver, port shutdown state, link LEDs, and speed/duplex.',color:'#c96678'}
];
const osiStages=[
 {label:'Application → data',pdu:'Data',parts:[['DATA','data']],desc:'An application creates information to send. Upper OSI layers prepare it for the network.'},
 {label:'Transport → segment',pdu:'TCP Segment',parts:[['TCP header','tcp'],['DATA','data']],desc:'Transport adds information such as source and destination ports. This example uses TCP; with UDP, it would be a datagram.'},
 {label:'Network → packet',pdu:'IP Packet',parts:[['IP header','ip'],['TCP header','tcp'],['DATA','data']],desc:'The packet gets source and destination IP addresses so routers can deliver it between networks.'},
 {label:'Data Link → frame',pdu:'Ethernet Frame',parts:[['Ethernet header','eth'],['IP header','ip'],['TCP header','tcp'],['DATA','data'],['FCS','fcs']],desc:'The Ethernet frame adds local-link MAC addressing and an FCS trailer. The frame is rebuilt for each routed Ethernet hop.'},
 {label:'Physical → bits',pdu:'Bits',parts:[['10110100 01101001 11001010 00110101','bits']],desc:'The complete frame is transmitted as signals. On reception, the receiver processes it back up the stack.'}
];
const osiScenarios={
 web:{title:'PC → Switch → Router → Web Server',steps:[
  ['PC · Application','The browser requests a web page. DNS resolution may happen first.'],
  ['PC · Transport','TCP uses source and destination ports; HTTPS commonly uses destination port 443.'],
  ['PC · Network','The source PC builds an IP packet addressed to the server. The destination is outside the local subnet.'],
  ['PC · Data Link','The PC uses its default gateway’s MAC as the frame destination (after ARP or Neighbor Discovery).'],
  ['Switch · Layer 2','The switch forwards the Ethernet frame using its MAC address table. It normally does not change the packet’s IP destination.'],
  ['Router · Layer 3','The router removes the incoming link framing, examines the destination IP, decrements the hop limit/TTL, and sends a new frame to the next hop.'],
  ['Server · Receive','The server processes the incoming frame, IP packet, transport data, and application request. The response follows a return path.']
 ]},
 lan:{title:'PC → Switch → PC (same VLAN)',steps:[
  ['Sender · Application','A local application creates data for another host in the same IP subnet.'],
  ['Sender · Network','The destination IP is on-link; no router or default gateway is needed for this packet.'],
  ['Sender · Data Link','ARP (IPv4) or Neighbor Discovery (IPv6) resolves the peer’s local-link address as needed.'],
  ['Switch · Layer 2','The switch learns source MAC addresses and forwards the frame to the destination port.'],
  ['Receiver · Decapsulation','The receiving host checks the frame, then delivers the IP payload up to the correct transport/application process.']
 ]}
};
const osiCss=`
.osi-actions{display:flex;gap:9px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 14px}
.osi-intro{color:#b3c5d9;line-height:1.55;max-width:850px}
.osi-grid{display:grid;grid-template-columns:minmax(270px,.88fr) minmax(320px,1.12fr);gap:14px}
.osi-card{background:#222e3e;border:1px solid #485b72;border-radius:11px;padding:17px;min-width:0;margin-bottom:14px}
.osi-card h2{margin:0 0 13px;font-size:16px}
.osi-stack{display:grid;gap:6px}.osi-layer{display:flex;align-items:center;gap:10px;width:100%;background:#1a2838;border:1px solid #45556b;text-align:left;padding:10px;border-radius:7px;min-height:58px}
.osi-layer.active{background:#2a4056;outline:2px solid #7cb3e8;outline-offset:-2px}.osi-n{display:grid;place-items:center;flex:none;width:35px;height:35px;border-radius:5px;color:#fff;font-size:17px;font-weight:750}
.osi-layer strong,.osi-layer small{display:block}.osi-layer small{margin-top:4px;color:#b4c5d8;font-size:11px}.osi-grow{flex:1}.osi-pdu{color:#c3d1e1;font-size:11px;text-align:right;max-width:115px}
.osi-layer-title{display:flex;align-items:center;gap:11px;margin-bottom:14px}.osi-layer-title h2{margin:0}.osi-description{font-size:14px;line-height:1.65;color:#e4eaf3}
.osi-kv{display:grid;grid-template-columns:minmax(105px,.3fr) 1fr;border-top:1px solid #415066;padding:10px 0;gap:12px}.osi-kv span:first-child{color:#9eb3ca}.osi-examples{display:flex;gap:7px;flex-wrap:wrap}.osi-chip{background:#304358;border:1px solid #4c647e;border-radius:20px;padding:5px 10px;font-size:12px}
.osi-section-desc{color:#acc0d6;line-height:1.55;margin:0 0 14px}.osi-step-title{font-size:13px;color:#c9d8e9;margin:12px 0 9px}.osi-packet{display:flex;gap:3px;overflow-x:auto;align-items:stretch;padding:12px;background:#111d2b;border-radius:8px;min-height:88px}
.osi-packet-part{display:grid;place-items:center;text-align:center;padding:13px 10px;min-width:78px;flex:1;color:#fff;border-radius:3px;font:600 11px Consolas,monospace;white-space:nowrap}.osi-packet-part.data{flex:2}.osi-packet-part.bits{min-width:360px;font-size:13px}
.osi-controls{display:flex;align-items:center;justify-content:space-between;gap:9px;margin-top:13px;flex-wrap:wrap}.osi-controls button:disabled{opacity:.4;cursor:default}.osi-step-note{min-height:55px;line-height:1.55;color:#cbd9e9}
.osi-models{display:grid;grid-template-columns:1fr 1fr;gap:12px}.osi-model-stack{display:grid;gap:4px}.osi-model-cell{padding:11px 9px;border:1px solid #526176;border-radius:5px;font-size:12px;background:#253549;text-align:center}.osi-model-cell strong{display:block;margin-bottom:4px}.osi-model-cell small{color:#c0d1e0}
.osi-scenario-select{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}.osi-scenario-select select{max-width:100%;flex:1}.osi-scenario-steps{display:grid;gap:8px}.osi-scenario-step{display:flex;align-items:start;gap:12px;background:#1b2a3a;border:1px solid #3a4e65;border-radius:7px;padding:10px 12px}.osi-scenario-step b{display:grid;place-items:center;background:#365e83;border-radius:50%;width:27px;height:27px;flex:none}.osi-scenario-step strong{display:block;margin-bottom:5px}.osi-scenario-step p{margin:0;color:#bdcbda;line-height:1.5}
.osi-warning{font-size:12px;color:#a8bdd1;line-height:1.5}.osi-card .osi-tagline{font-size:12px;color:#b6c6d8;margin:0 0 8px}
@media(max-width:900px){.osi-grid{grid-template-columns:1fr}}@media(max-width:540px){.osi-models{grid-template-columns:1fr 1fr}.osi-pdu{display:none}.osi-card{padding:11px}}
`;
const osiStyle=document.createElement('style');osiStyle.textContent=osiCss;document.head.append(osiStyle);
function renderOSI(){
 title('OSI MODEL','Understand the layers, follow encapsulation, and trace a packet through a real network. No quizzes, no distractions.');
 const getLayer=()=>osiLayers.find(x=>x.number===state.osiLayer)||osiLayers[0];
 const stage=Math.max(0,Math.min(4,Number(state.osiStep)||0));state.osiStep=stage;
 content.insertAdjacentHTML('beforeend',`<div class="osi-actions"><span class="osi-intro">Select a layer to understand its job and what to troubleshoot. Then follow data down the stack and back up at the receiver.</span><button id="osi-reset" type="button">Reset OSI</button></div><div class="osi-grid"><section class="osi-card"><h2>7 layers · click to explore</h2><div class="osi-stack" id="osi-stack"></div></section><section class="osi-card" id="osi-detail" aria-live="polite"></section></div><section class="osi-card"><h2>Encapsulation &amp; Decapsulation</h2><p class="osi-section-desc">Follow one TCP-based Ethernet example. Every step adds or removes information as data moves through the stack.</p><div class="osi-controls" style="margin-top:0"><div class="tool-mode-switch" role="group" aria-label="Direction"><button id="osi-send">Sender · down</button><button id="osi-receive">Receiver · up</button></div><span id="osi-progress" class="osi-warning"></span></div><div class="osi-step-title" id="osi-stage-title"></div><div class="osi-packet" id="osi-packet"></div><p class="osi-step-note" id="osi-stage-note"></p><div class="osi-controls"><button id="osi-back">← Previous</button><button id="osi-next">Next step →</button></div></section><div class="osi-grid"><section class="osi-card"><h2>OSI vs TCP/IP</h2><p class="osi-section-desc">Same communication, different ways of grouping functions. TCP/IP is the practical internet protocol suite.</p><div class="osi-models"><div class="osi-model-stack"><div class="osi-model-cell"><strong>OSI 7</strong>Application</div><div class="osi-model-cell"><strong>OSI 6</strong>Presentation</div><div class="osi-model-cell"><strong>OSI 5</strong>Session</div><div class="osi-model-cell"><strong>OSI 4</strong>Transport</div><div class="osi-model-cell"><strong>OSI 3</strong>Network</div><div class="osi-model-cell"><strong>OSI 2</strong>Data Link</div><div class="osi-model-cell"><strong>OSI 1</strong>Physical</div></div><div class="osi-model-stack"><div class="osi-model-cell" style="grid-row:span 3;display:grid;align-content:center"><strong>TCP/IP Application</strong><small>HTTP · DNS · application data formats</small></div><div class="osi-model-cell"><strong>Transport</strong><small>TCP · UDP</small></div><div class="osi-model-cell"><strong>Internet</strong><small>IP · ICMP</small></div><div class="osi-model-cell" style="grid-row:span 2;display:grid;align-content:center"><strong>Network Access</strong><small>Ethernet · physical media</small></div></div></div><p class="osi-warning">The four-layer TCP/IP model is shown. Other teaching materials sometimes separate Link and Physical into five layers.</p></section><section class="osi-card"><h2>Follow a real packet</h2><p class="osi-section-desc">See which addresses and headers matter as data crosses the network.</p><div class="osi-scenario-select"><label for="osi-scenario">Scenario</label><select id="osi-scenario"><option value="web">PC → Switch → Router → Web Server</option><option value="lan">PC → Switch → PC (same VLAN)</option></select></div><div class="osi-scenario-steps" id="osi-scenario-steps"></div></section></div><section class="osi-card"><h2>Troubleshooting by OSI layer</h2><p class="osi-section-desc">Use the same layer selection above to see typical failures and first checks. Layer 1 → Layer 7 is a useful diagnostic order, not a rule that every problem has only one layer.</p><div class="osi-grid" style="margin:0"><div class="osi-kv"><span>Example symptom</span><strong id="osi-trouble-symptom"></strong></div><div class="osi-kv"><span>Where to look</span><strong id="osi-trouble-check"></strong></div></div></section>`);
 const renderLayer=()=>{
  $('osi-stack').innerHTML=osiLayers.map(l=>`<button class="osi-layer ${state.osiLayer===l.number?'active':''}" data-layer="${l.number}" aria-pressed="${state.osiLayer===l.number}"><span class="osi-n" style="background:${l.color}">${l.number}</span><span class="osi-grow"><strong>${l.name}</strong><small>${l.key}</small></span><span class="osi-pdu">${l.pdu}</span></button>`).join('');
  const l=getLayer();$('osi-detail').innerHTML=`<div class="osi-layer-title"><span class="osi-n" style="background:${l.color}">${l.number}</span><h2>${l.name}</h2></div><p class="osi-tagline">${l.key}</p><p class="osi-description">${l.explain}</p><div class="osi-kv"><span>PDU</span><strong>${l.pdu}</strong></div><div class="osi-kv"><span>Address / identifier</span><strong>${l.address}</strong></div><div class="osi-kv"><span>Recognize it by</span><div class="osi-examples">${l.examples.map(x=>`<span class="osi-chip">${x}</span>`).join('')}</div></div><div class="osi-kv"><span>Think of it as</span><strong>${l.key}</strong></div>`;
  $('osi-trouble-symptom').textContent=l.diagnose;$('osi-trouble-check').textContent=l.check;
  $('osi-stack').querySelectorAll('button').forEach(b=>b.onclick=()=>{state.osiLayer=Number(b.dataset.layer);checkpoint();renderLayer()});
 };
 const renderStage=()=>{const receiving=state.osiDirection==='receive';const index=receiving?4-state.osiStep:state.osiStep;const info=osiStages[index];$('osi-stage-title').textContent=info.label;$('osi-progress').textContent=`Step ${state.osiStep+1} / 5 · ${receiving?'Receiver':'Sender'}`;$('osi-packet').innerHTML=info.parts.map(([label,type])=>`<span class="osi-packet-part ${type}" style="background:${({data:'#517d9e',tcp:'#319474',ip:'#be914a',eth:'#a9678d',fcs:'#83597a',bits:'#355e86'})[type]}">${label}</span>`).join('');$('osi-stage-note').textContent=receiving?[
 'The receiving interface interprets the signals as bits and reconstructs a link-layer frame.',
 'The receiver validates the frame, removes the Ethernet header and FCS, and passes the IP packet upward.',
 'IP checks the destination address and hands the transport payload to the right next protocol.',
 'TCP uses port numbers and transport state to deliver application data to the correct process.',
 'The receiving application processes the data.'
 ][state.osiStep]:info.desc;
  $('osi-back').disabled=state.osiStep===0;$('osi-next').disabled=state.osiStep===4;$('osi-send').classList.toggle('selected',!receiving);$('osi-receive').classList.toggle('selected',receiving);
 };
 const renderScenario=()=>{const key=state.osiScenario in osiScenarios?state.osiScenario:'web';$('osi-scenario').value=key;$('osi-scenario-steps').innerHTML=osiScenarios[key].steps.map(([heading,description],i)=>`<div class="osi-scenario-step"><b>${i+1}</b><div><strong>${heading}</strong><p>${description}</p></div></div>`).join('')};
 $('osi-send').onclick=()=>{state.osiDirection='send';state.osiStep=0;checkpoint();renderStage()};$('osi-receive').onclick=()=>{state.osiDirection='receive';state.osiStep=0;checkpoint();renderStage()};$('osi-back').onclick=()=>{state.osiStep=Math.max(0,state.osiStep-1);checkpoint();renderStage()};$('osi-next').onclick=()=>{state.osiStep=Math.min(4,state.osiStep+1);checkpoint();renderStage()};$('osi-scenario').onchange=()=>{state.osiScenario=$('osi-scenario').value;checkpoint();renderScenario()};
 $('osi-reset').onclick=()=>{if(!confirm('Reset OSI view to its defaults?'))return;state.osiLayer=7;state.osiStep=0;state.osiDirection='send';state.osiScenario='web';checkpoint();renderLayer();renderStage();renderScenario()};
 renderLayer();renderStage();renderScenario();
}


document.addEventListener('keydown',event=>{
 const target=event.target;
 if(!(target instanceof HTMLElement)||!content.contains(target))return;
 if(event.altKey||event.ctrlKey||event.metaKey)return;
 const tag=target.tagName;
 if(tag==='INPUT' && target.type==='checkbox' && event.key==='Enter'){
  event.preventDefault();target.click();return;
 }
 if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||target.isContentEditable)return;
 const key=event.key;
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key))return;
 let container=null,selector=null;
 if(target.matches('#checklist-categories .checklist-select')){
  container=$('checklist-categories');selector='.checklist-select';
 }else if(target.matches('#checklist-device-list .checklist-device')){
  container=$('checklist-device-list');selector='.checklist-device';
 }else if(target.matches('#osi-stack .osi-layer')){
  container=$('osi-stack');selector='.osi-layer';
 }else return;
 const nodes=[...container.querySelectorAll(selector)];
 const index=nodes.indexOf(target);
 if(index<0||!nodes.length)return;
 event.preventDefault();
 const delta=key==='ArrowUp'||key==='ArrowLeft'?-1:1;
 const next=nodes[Math.max(0,Math.min(nodes.length-1,index+delta))];
 if(next!==target){
  next.click();
  const refreshed=[...container.querySelectorAll(selector)];
  (refreshed[nodes.indexOf(next)]||next).focus();
 }
});

const TOPO_KEY='devden-topology-v1';
const TOPO_BASIC_TYPES=['Router','Switch','ISP','Server','PC','Laptop','Mobile Phone','Node'];
const TOPO_ADVANCED_TYPES=['Firewall','Wireless Access Point','Modem','Hub','Printer','NAS','IP Camera','IP Phone','IoT Device','Patch Panel'];
const TOPO_TYPES=[...TOPO_BASIC_TYPES,...TOPO_ADVANCED_TYPES];
const TOPO_PALETTE=['#62bda8','#dfae68','#b799dc','#d7889d','#8ca6de','#c3bd70','#68a9e5'];
const TOPO_ICONS={Router:'router',Switch:'switch',ISP:'cloud',Server:'server',PC:'pc',Laptop:'laptop','Mobile Phone':'phone',Node:'circle',Firewall:'shield','Wireless Access Point':'wifi',Modem:'modem',Hub:'hub',Printer:'printer',NAS:'nas','IP Camera':'camera','IP Phone':'ipphone','IoT Device':'iot','Patch Panel':'patch'};
const TOPO_SVG_SHAPES={
 Router:'<rect x="3" y="8" width="26" height="14" rx="5"/><path d="M9 13h14M9 17h14M8 5l4-3m12 3-4-3"/><circle cx="9" cy="17" r="1"/>',
 Switch:'<rect x="2" y="8" width="28" height="16" rx="3"/><path d="M6 13h4m3 0h4m3 0h4M6 19h4m3 0h4m3 0h4"/>',
 ISP:'<path d="M8 24a7 7 0 0 1-1-14 10 10 0 0 1 19 2 6 6 0 0 1-2 12Z"/>',
 Server:'<rect x="6" y="3" width="20" height="26" rx="2"/><path d="M6 12h20M6 21h20"/><circle cx="11" cy="8" r="1"/><circle cx="11" cy="17" r="1"/><circle cx="11" cy="25" r="1"/>',
 PC:'<rect x="3" y="3" width="26" height="19" rx="2"/><path d="M16 22v6M9 28h14"/>',
 'Mobile Phone':'<rect x="10" y="2" width="12" height="28" rx="3"/><path d="M14 26h4"/>',
 Laptop:'<rect x="5" y="3" width="22" height="20" rx="2"/><path d="M2 27h28l-3-4H5Z"/>',
 Node:'<circle cx="16" cy="16" r="6" fill="currentColor" stroke="none"/>',
 Firewall:'<path d="M16 2 28 7v8c0 8-5 12-12 15C9 27 4 23 4 15V7Z"/><path d="M9 12h14M9 18h14M13 7v5m6 6v6"/>',
 'Wireless Access Point':'<rect x="7" y="20" width="18" height="8" rx="2"/><circle cx="16" cy="24" r="1"/><path d="M11 16a7 7 0 0 1 10 0M7 12a13 13 0 0 1 18 0M16 19v1"/>',
 Modem:'<rect x="3" y="12" width="26" height="15" rx="3"/><path d="M7 18h18M8 23h2m4 0h2M22 12V5m-3 4 3-4 3 4"/>',
 Hub:'<rect x="4" y="12" width="24" height="15" rx="3"/><path d="M8 18h3m3 0h3m3 0h3M10 12V6h12v6"/>',
 Printer:'<rect x="7" y="2" width="18" height="10"/><rect x="4" y="12" width="24" height="13" rx="2"/><path d="M9 21h14v9H9zM23 17h1"/>',
 NAS:'<rect x="5" y="3" width="22" height="26" rx="3"/><path d="M8 15h16M8 23h16"/><circle cx="11" cy="9" r="1"/><circle cx="11" cy="19" r="1"/><circle cx="11" cy="26" r="1"/>',
 'IP Camera':'<rect x="3" y="9" width="19" height="13" rx="3"/><circle cx="13" cy="15" r="4"/><path d="m22 12 7-4v15l-7-4M14 22v6m-6 0h12"/>',
 'IP Phone':'<rect x="6" y="4" width="20" height="24" rx="3"/><path d="M10 9h12v7H10zM10 21h2m4 0h2m4 0h1M10 25h2m4 0h2"/>',
 'IoT Device':'<rect x="9" y="9" width="14" height="14" rx="2"/><path d="M13 13h6v6h-6zM12 3v6m8-6v6M12 23v6m8-6v6M3 12h6m-6 8h6m14-8h6m-6 8h6"/>',
 'Patch Panel':'<rect x="2" y="9" width="28" height="14" rx="2"/><path d="M5 14h3v5H5zM11 14h3v5h-3zM17 14h3v5h-3zM23 14h3v5h-3z"/>'
};
function topoIcon(type){return `<svg class="topo-hardware" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TOPO_SVG_SHAPES[type]||TOPO_SVG_SHAPES.PC}</svg>`}

function topoDefault(){return {devices:[],links:[],zones:[],notes:[],view:'physical',cable:'normal',counter:0,zoneCounter:0,noteCounter:0,paletteVersion:2};}
function topoLoad(){try{const s=JSON.parse(toolkitStore.getItem(toolkitStorageKey(TOPO_KEY)));if(!s||!Array.isArray(s.devices)||!Array.isArray(s.links)||!Array.isArray(s.zones))return topoDefault();const t={...topoDefault(),...s};t.notes=Array.isArray(t.notes)?t.notes:[];for(const d of t.devices){const old=d.positions?.physical||d.positions?.logical;d.x=Number.isFinite(d.x)?d.x:(old?.x??140);d.y=Number.isFinite(d.y)?d.y:(old?.y??140);delete d.positions;d.locked=!!d.locked;}for(const l of t.links){if(typeof l.physical==='string')l.physical={a:'',middle:l.physical,b:''};if(typeof l.logical==='string')l.logical={a:'',middle:l.logical,b:''};l.physical ||= {a:'',middle:'',b:''};l.logical ||= {a:'',middle:'',b:''};l.locked=!!l.locked;}for(const [index,z] of t.zones.entries()){z.locked=!!z.locked;if(s.paletteVersion!==2&&TOPO_PALETTE.includes(z.color)){const ordinal=Number(String(z.id).replace(/^z/,''));z.color=TOPO_PALETTE[(Number.isFinite(ordinal)&&ordinal>0?ordinal-1:index)%TOPO_PALETTE.length]}}t.paletteVersion=2;t.notes=t.notes.flatMap(note=>{if(note.type!=='chartMirror'||!Array.isArray(note.sourceIds)||note.sourceIds.length<2)return[note];const width=Math.max(172,Math.round((note.w||480)/note.sourceIds.length));return note.sourceIds.map((id,index)=>({...note,id:index?'n'+(++t.noteCounter):note.id,sourceIds:[id],x:(note.x||0)+index*(width+14),w:width}))});return t}catch{return window.DEVDEN_EMBEDDED_CONFIG?.topology?{...topoDefault(),...structuredClone(window.DEVDEN_EMBEDDED_CONFIG.topology)}:topoDefault()}}
let topo=topoLoad(),topoSelected=null,topoSelection=[],topoConnecting=null,topoDrag=null,topoSkipClick=false,topoTool='select',topoZoom=1,topoUndo=[],topoRedo=[],topoHistoryPending=null,topoNudgeUntil=0,topoGuideTimer=null;
function topoHistorySnapshot(){
 const c=state.networkChart||{};
 return {topology:structuredClone(topo),checklist:structuredClone(state.checklistDevices||[]),shared:{
  planDevice:(c.devices||[]).map(d=>({id:d.id,name:d.name,type:d.type,topoId:d.topoId,autoTopologyHidden:d.autoTopologyHidden})),
  planEntry:(c.entries||[]).map(e=>({id:e.id,ip:e.ip,port:e.port,prefix:e.prefix,gateway:e.gateway})),
  planSubnet:(c.subnets||[]).map(s=>({id:s.id,name:s.name,cidr:s.cidr,color:s.color}))
 },dropRecords:{
  planDevice:(c.devices||[]).filter(d=>d.autoAssignedFromTopology).map(d=>structuredClone(d)),
  planEntry:(c.entries||[]).filter(e=>e.autoAssignedFromTopology).map(e=>structuredClone(e))
 }};

}
const topoHistoryEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function topoHistoryChanges(before,after){
 const changes=[];
 const deep=(kind,id,a,b,path=[])=>{
  if(topoHistoryEqual(a,b))return;
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
   for(const key of new Set([...Object.keys(a),...Object.keys(b)]))deep(kind,id,a[key],b[key],[...path,key]);
  }else changes.push({kind,id,path,before:structuredClone(a),after:structuredClone(b)});
 };
 for(const kind of ['device','zone','note','link','checklist']){
  const source=kind==='checklist'?before.checklist:before.topology[kind==='device'?'devices':kind==='zone'?'zones':kind==='note'?'notes':'links'];
  const target=kind==='checklist'?after.checklist:after.topology[kind==='device'?'devices':kind==='zone'?'zones':kind==='note'?'notes':'links'];
  const a=new Map(source.map(x=>[x.id,x])),b=new Map(target.map(x=>[x.id,x]));
  for(const id of new Set([...a.keys(),...b.keys()])){
   if(!a.has(id)||!b.has(id))changes.push({kind,id,path:null,before:a.has(id)?structuredClone(a.get(id)):undefined,after:b.has(id)?structuredClone(b.get(id)):undefined});
   else deep(kind,id,a.get(id),b.get(id));
  }
 }
 for(const kind of ['planDevice','planEntry','planSubnet']){
  const a=before.shared?.[kind]||[],b=after.shared?.[kind]||[];
  for(const old of a){const next=b.find(x=>x.id===old.id);if(next)deep(kind,old.id,old,next)}
 }
 // Only lifecycle changes of explicitly auto-assigned records belong to drag history.
 // Unrelated edits and legacy/imported assignments are never deleted by a geometry undo.
 for(const kind of ['planDevice','planEntry']){
  const a=new Map((before.dropRecords?.[kind]||[]).map(x=>[x.id,x]));
  const b=new Map((after.dropRecords?.[kind]||[]).map(x=>[x.id,x]));
  for(const id of new Set([...a.keys(),...b.keys()]))if(a.has(id)!==b.has(id))changes.push({kind,id,path:null,before:structuredClone(a.get(id)),after:structuredClone(b.get(id))});
 }
 return changes;
}
function topoHistoryList(kind){return kind==='checklist'?(state.checklistDevices||=[]):kind==='planDevice'?chartData().devices:kind==='planEntry'?chartData().entries:kind==='planSubnet'?chartData().subnets:topoList(kind)}
function topoHistoryAt(object,path){return path.reduce((current,key)=>current?.[key],object)}
function topoHistoryApply(changes,reverse){
 let applied=0,skipped=0;
 const priority=change=>{
  const value=reverse?change.before:change.after;
  if(change.path!==null)return 0;
  if(value!==undefined)return change.kind==='planDevice'?1:change.kind==='planEntry'?2:0;
  return change.kind==='planEntry'?3:change.kind==='planDevice'?4:5;
 };
 const ordered=[...changes].sort((a,b)=>priority(a)-priority(b));
 for(const change of ordered){
  const {kind,id,path}=change,list=topoHistoryList(change.kind);
  const index=list.findIndex(x=>x.id===id),item=index<0?undefined:list[index],expected=reverse?change.after:change.before,value=reverse?change.before:change.after;
  if(window.DevDenCollab&&kind!=='checklist'&&item){
   const ref=kind==='planDevice'?{kind:'device',id:item.topoId}:kind==='planEntry'?{kind:'device',id:chartData().devices.find(d=>d.id===item.device)?.topoId}:kind==='planSubnet'?{kind:'zone',id:topo.zones.find(z=>z.lanId===id)?.id}:{kind,id};
   if(ref.id&&!window.DevDenCollab.canEditRef(ref)){skipped++;continue}
  }
  if(path===null){
   if(!topoHistoryEqual(item,expected)){skipped++;continue}
   if(value===undefined){
    const c=chartData(),configs=Array.isArray(state.configLibrary)?state.configLibrary:[];
    if(kind==='planEntry'&&(c.entries.some(e=>e.id!==id&&e.connectedTo===id)||configs.some(r=>(r.ports||[]).some(p=>p.entryId===id)))){skipped++;continue}
    if(kind==='planDevice'&&(c.entries.some(e=>e.device===id)||configs.some(r=>r.deviceId===id)||(state.checklistDevices||[]).some(r=>r.deviceId===id||r.sourceDeviceId===id))){skipped++;continue}
    if(kind==='device'&&c.devices.some(d=>d.topoId===id&&d.autoAssignedFromTopology&&c.entries.some(e=>e.device===d.id))){skipped++;continue}
    if(kind==='device'&&topo.links.some(l=>(l.a===id||l.b===id)&&!changes.some(c=>c.kind==='link'&&c.id===l.id&&c.path===null&&(reverse?c.before:c.after)===undefined))){skipped++;continue}
    if(index>=0){if(kind==='device'||kind==='zone')unifiedHideTopology([{kind,id}]);list.splice(index,1);}
   }else{
    const c=chartData();
    if(kind==='planDevice'&&(!topo.devices.some(n=>n.id===value.topoId)||c.devices.some(d=>d.id!==id&&d.topoId===value.topoId))){skipped++;continue}
    if(kind==='planEntry'&&(!c.devices.some(d=>d.id===value.device)||!c.subnets.some(s=>s.id===value.subnet)||c.entries.some(e=>e.id!==id&&e.device===value.device&&e.subnet===value.subnet))){skipped++;continue}
    if(index>=0)list[index]=structuredClone(value);else list.push(structuredClone(value));
   }
  }else{
   if(!item||!topoHistoryEqual(topoHistoryAt(item,path),expected)){skipped++;continue}
   const parent=topoHistoryAt(item,path.slice(0,-1)),key=path.at(-1);
   if(!parent||typeof parent!=='object'){skipped++;continue}
   if(value===undefined)delete parent[key];else parent[key]=structuredClone(value);
  }
  applied++;
 }
 return {applied,skipped};
}
function topoSave(){
 const editing=Boolean(document.activeElement?.matches('#topo-board input:not([readonly]),#topo-board textarea:not([readonly])'));
 if(topoHistoryPending&&!editing){
  const changes=topoHistoryChanges(topoHistoryPending,topoHistorySnapshot());topoHistoryPending=null;
  if(changes.length){topoUndo.push(changes);if(topoUndo.length>70)topoUndo.shift();topoRedo=[]}
 }
 try{toolkitStore.setItem(toolkitStorageKey(TOPO_KEY),JSON.stringify(topo));window.dispatchEvent(new Event('devden-state-updated'))}catch(e){storageWarning('topology',e)}
 topoUpdateSaveStatus();topoUpdateHistoryButtons();
}
function topoCheckpoint(){if(!topoHistoryPending)topoHistoryPending=topoHistorySnapshot()}
function topoTravelHistory(reverse){
 if(topoHistoryPending){topoSave();if(topoHistoryPending)return}
 const from=reverse?topoUndo:topoRedo,to=reverse?topoRedo:topoUndo;
 if(!from.length)return;
 const changes=from.pop(),before=topoHistorySnapshot(),result=topoHistoryApply(changes,reverse);
 if(result.applied){
  unifiedSyncVisibility(before.topology);
  unifiedSyncTopology();
  const after=topoHistorySnapshot();to.push(topoHistoryChanges(reverse?after:before,reverse?before:after));
  topoSelection=topoSelection.filter(ref=>Boolean(topoItem(ref)));topoSelected=topoSelection.at(-1)||null;
  try{toolkitStore.setItem(toolkitStorageKey('devden-toolkit-v2'),JSON.stringify(state))}catch{}
  topoSave();topoRefresh();
 }
 if(result.skipped){const msg=`${result.skipped} change(s) skipped: another member changed or locked the item.`;const status=$('topo-search-feedback');if(status)status.textContent=msg;else console.info(msg)}
 topoUpdateHistoryButtons();
}
function topoUndoLast(){topoTravelHistory(true)}
function topoRedoLast(){topoTravelHistory(false)}
function topoUpdateHistoryButtons(){const undo=$('topo-undo'),redo=$('topo-redo');if(undo)undo.disabled=!topoUndo.length;if(redo)redo.disabled=!topoRedo.length}
function topoPosition(d){return {x:d.x??140,y:d.y??140}}
function topoSafe(s){return esc(String(s??''))}
function topoList(kind){return kind==='device'?topo.devices:kind==='zone'?topo.zones:kind==='link'?topo.links:topo.notes}
function topoItem(sel){return sel?topoList(sel.kind).find(x=>x.id===sel.id):null}
function topoGetSelected(){return topoItem(topoSelected)}
function topoContains(kind,id){return topoSelection.some(x=>x.kind===kind&&x.id===id)}
function topoSelect(kind,id,append=false){const ref={kind,id};if(append){const exists=topoContains(kind,id);topoSelection=exists?topoSelection.filter(x=>x.kind!==kind||x.id!==id):[...topoSelection,ref];topoSelected=topoSelection.at(-1)||null}else{topoSelection=[ref];topoSelected=ref}topoPaintSelection();window.dispatchEvent(new Event('devden-topo-selection'))}
function topoClear(){topoSelection=[];topoSelected=null;topoPaintSelection();window.dispatchEvent(new Event('devden-topo-selection'))}
function topoPaintSelection(){const board=$('topo-board');if(!board)return;board.querySelectorAll('[data-device],[data-zone],[data-note],[data-link]').forEach(e=>{let kind=e.dataset.device?'device':e.dataset.zone?'zone':e.dataset.note?'note':'link',id=e.dataset.device||e.dataset.zone||e.dataset.note||e.dataset.link;e.classList.toggle('selected',topoContains(kind,id));if(kind==='link'&&e.classList.contains('topo-link-wrap')){const input=e.querySelector('input');if(input)input.placeholder=''}});topoUpdateStatus();topoGuides();window.DevDenCollab?.paint?.()}
function topoAdd(type,position=null){topoCheckpoint();const n=++topo.counter,number=topo.devices.filter(d=>d.type===type).length+1,x=position?Math.round(position.x):130+((n-1)%5)*150,y=position?Math.round(position.y):115+Math.floor(((n-1)%20)/5)*120;const prefixes={ISP:'ISP',Router:'R',Switch:'SW',Server:'SRV',PC:'PC',Laptop:'LAP','Mobile Phone':'MOB',Node:'NODE',Firewall:'FW','Wireless Access Point':'AP',Modem:'MDM',Hub:'HUB',Printer:'PRN',NAS:'NAS','IP Camera':'CAM','IP Phone':'PHONE','IoT Device':'IOT','Patch Panel':'PP'};const d={id:'d'+crypto.randomUUID(),type,name:prefixes[type]+number,ip:'',ports:'',x,y,locked:false};topo.devices.push(d);if(position&&lanAttachDroppedDevice(d,lanDropZone(d)))chartSave();topoSelection=[{kind:'device',id:d.id}];topoSelected=topoSelection[0];topoSave();topoRefresh()}
function topoAddZone(){lanTopologyPicker()}
function topoAddZoneLegacy(){topoCheckpoint();const n=++topo.zoneCounter,used=new Set(topo.zones.map(z=>/^LAN\s+(\d+)$/i.exec(z.name||'')).filter(Boolean).map(m=>+m[1]));let number=1;while(used.has(number))number++;topo.zones.push({id:'z'+crypto.randomUUID(),name:'LAN '+number,network:'',color:TOPO_PALETTE[(number-1)%TOPO_PALETTE.length],x:55+(n%3)*35,y:70+(n%3)*32,w:300,h:220,locked:false});topoSelection=[{kind:'zone',id:topo.zones.at(-1).id}];topoSelected=topoSelection[0];topoSave();renderTopology()}
function topoAddNote(){topoCheckpoint();const n=++topo.noteCounter;const note={id:'n'+crypto.randomUUID(),x:230+(n%5)*30,y:220+(n%5)*25,w:108,h:32,physical:'',logical:'',scope:'both',locked:false};topo.notes.push(note);topoSelection=[{kind:'note',id:note.id}];topoSelected=topoSelection[0];topoSave();topoRefresh()}
function topoDelete(){if(window.DevDenCollab&&topoSelection.some(x=>!window.DevDenCollab.canEditRef(x))){window.DevDenCollab.warn();return}const remove=topoSelection.filter(x=>!topoItem(x)?.locked);if(!remove.length)return;desktopTrashTopology(remove);topoCheckpoint();unifiedHideTopology(remove);const ids=new Set(remove.filter(x=>x.kind==='device').map(x=>x.id));for(const kind of ['device','zone','note','link']){const excluded=new Set(remove.filter(x=>x.kind===kind).map(x=>x.id));if(kind==='link')topo.links=topo.links.filter(x=>!excluded.has(x.id)&&!ids.has(x.a)&&!ids.has(x.b));else if(kind==='device')topo.devices=topo.devices.filter(x=>!excluded.has(x.id));else if(kind==='zone')topo.zones=topo.zones.filter(x=>!excluded.has(x.id));else topo.notes=topo.notes.filter(x=>!excluded.has(x.id))}topoClear();topoConnecting=null;checkpoint();topoSave();topoRefresh()}
function topoToggleLock(){if(!topoSelection.length)return;topoCheckpoint();const unlocked=topoSelection.some(s=>!topoItem(s)?.locked);topoSelection.forEach(s=>{const x=topoItem(s);if(x)x.locked=unlocked});topoSave();topoRefresh()}
function topoZoneText(z){
 if(z.labels){
  const primary=z.labels[topo.view]||{},secondary=z.labels[topo.view==='physical'?'logical':'physical']||{};
  for(const key of ['name','network']){
   const a=primary[key],b=secondary[key],base=z[key]||'';
   z[key]=a&&a!==base?a:b&&b!==base?b:(a||b||base);
  }
  delete z.labels;
 }
 return z;
}
function topoGrowTextBox(input,note){
 if(!note||note.type==='sticky'||note.type==='chartMirror')return;
 const box=input.closest('.topo-note');if(!box)return;
 const lines=String(input.value||'').split('\n');
 const style=getComputedStyle(input);
 const measure=document.createElement('canvas').getContext('2d');
 measure.font=style.font||'11px Consolas,monospace';
 const maxLine=Math.max(0,...lines.map(line=>measure.measureText(line||' ').width));
 const wantedWidth=Math.max(52,Math.min(700,Math.ceil(maxLine)+24));
 const wantedHeight=Math.max(28,lines.length*17+12);
 const width=Math.max(note.w||52,wantedWidth);
 const height=Math.max(note.h||28,wantedHeight);
 if(width!==note.w||height!==note.h){note.w=width;note.h=height;box.style.width=width+'px';box.style.height=height+'px';}
}
function topoEditOnDouble(input,save,locked=false,commitOnly=false){
 input.readOnly=true;input.tabIndex=-1;input.classList.add('topo-readonly');let original=input.value,editing=false,requestId=0;
 const ref=()=>{const parent=input.closest('[data-device],[data-zone],[data-note],[data-link]');if(!parent)return null;return {kind:parent.dataset.device?'device':parent.dataset.zone?'zone':parent.dataset.note?'note':'link',id:parent.dataset.device||parent.dataset.zone||parent.dataset.note||parent.dataset.link}};
 input.addEventListener('dblclick',async e=>{
  e.preventDefault();e.stopPropagation();if(locked||topoTool!=='select'||editing)return;
  const target=ref();const ticket=++requestId;
  if(target&&window.DevDenCollab){
   if(!await window.DevDenCollab.acquire(target)){window.DevDenCollab.warn();return}
   if(ticket!==requestId||!input.isConnected){void window.DevDenCollab.finishEdit(target);return}
  }
  original=input.value;topoCheckpoint();editing=true;
  input.readOnly=false;input.tabIndex=0;input.classList.remove('topo-readonly');input.focus();if(input.closest('.topo-note')){const end=input.value.length;input.setSelectionRange(end,end)}else input.select();
 });
 input.addEventListener('input',()=>{if(editing&&!commitOnly)save(input.value)});
 input.addEventListener('blur',()=>{
  ++requestId;const wasEditing=editing;editing=false;
  if(wasEditing&&commitOnly&&input.value!==original){
   try{const v=save(input.value);if(typeof v==='string')input.value=v}
   catch(err){input.value=original;const feedback=$('topo-search-feedback');if(feedback)feedback.textContent=err.message;alert(err.message)}
  }
  input.readOnly=true;input.tabIndex=-1;input.classList.add('topo-readonly');
  if(wasEditing){topoSave();if(window.DevDenCollab)void window.DevDenCollab.finishEdit(ref())}
  if(wasEditing&&topoTool==='select')topoClear();
 });
 input.addEventListener('keydown',e=>{if(input.readOnly)return;e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(commitOnly)input.value=original;input.blur()}else if(e.key==='Enter'&&!e.shiftKey&&input.tagName!=='TEXTAREA'){e.preventDefault();input.blur()}else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();input.blur()}});
}

function topoWireLabelPositions(x1,y1,x2,y2,sizeA={w:106,h:76},sizeB={w:106,h:76},orthogonal=false){
 const edge=(x,y,tx,ty,size)=>{
  const dx=tx-x,dy=ty-y;
  if(size.w===0&&size.h===0)return {x,y,transform:'translate(-50%,-50%)'};
  const halfW=Math.max(1,size.w/2),halfH=Math.max(1,size.h/2);
  const t=Math.min(Math.abs(dx)>0.001?halfW/Math.abs(dx):Infinity,
                   Math.abs(dy)>0.001?halfH/Math.abs(dy):Infinity);
  const px=x+dx*(Number.isFinite(t)?t:0),py=y+dy*(Number.isFinite(t)?t:0);
  if(Math.abs(Math.abs(px-x)-halfW)<0.01)
   return dx>=0?{x:px+2,y:py,transform:'translate(0,-50%)'}
               :{x:px-2,y:py,transform:'translate(-100%,-50%)'};
  return dy>=0?{x:px,y:py+2,transform:'translate(-50%,0)'}
              :{x:px,y:py-2,transform:'translate(-50%,-100%)'};
 };
 return {
  a:edge(x1,y1,x2,orthogonal&&x1!==x2?y1:y2,sizeA),
  middle:{x:(x1+x2)/2,y:(y1+y2)/2,transform:'translate(-50%,-50%)'},
  b:edge(x2,y2,x1,orthogonal&&x1!==x2?y2:y1,sizeB)
 };
}
function topoRenderedDeviceSize(device){
 const node=document.querySelector(`#topo-board [data-device="${CSS.escape(device.id)}"]`);
 return device.type==='Node'?{w:0,h:0}:node?{w:node.offsetWidth,h:node.offsetHeight}:{w:106,h:76};
}
function topoWireLabelWidth(slot,value=''){
 const text=String(value||'');
 const min=slot==='middle'?54:46;
 const max=slot==='middle'?360:240;
 return Math.max(min,Math.min(max,text.length*7+18));
}
function topoWireLabelPosition(x1,y1,x2,y2,slot,value=''){
 return topoWireLabelPositions(x1,y1,x2,y2)[slot];
}
function topoLines(){
 const svg=$('topo-links'),labels=$('topo-labels');if(!svg||!labels)return;
 svg.innerHTML='';labels.innerHTML='';
 for(const l of topo.links){
  const a=topo.devices.find(d=>d.id===l.a),b=topo.devices.find(d=>d.id===l.b);if(!a||!b)continue;
  const {x:x1,y:y1}=topoPosition(a),{x:x2,y:y2}=topoPosition(b);
  const color=l.type==='crossover'?'#e2a46c':l.type==='wireless'?'#b89ada':'#91a6b8';
  const line=document.createElementNS('http://www.w3.org/2000/svg','path');
  for(const [k,v] of Object.entries({d:desktopCablePath(x1,y1,x2,y2,l),fill:'none',stroke:color,'stroke-width':2.1,'stroke-linecap':'round'}))line.setAttribute(k,v);
  if(l.type==='wireless')line.setAttribute('stroke-dasharray','7 6');svg.append(line);
  const hit=document.createElementNS('http://www.w3.org/2000/svg','path');
  for(const [k,v] of Object.entries({d:desktopCablePath(x1,y1,x2,y2,l),fill:'none',stroke:'transparent','stroke-width':13}))hit.setAttribute(k,v);
  hit.dataset.link=l.id;hit.classList.add('topo-wire-hit');hit.style.pointerEvents='stroke';svg.append(hit);
  const mode=l[topo.view]||(l[topo.view]={a:'',middle:'',b:''});
  const refs={};const positions=()=>topoWireLabelPositions(x1,y1,x2,y2,topoRenderedDeviceSize(a),topoRenderedDeviceSize(b),!!l.orthogonal);
  const relocate=()=>{const all=positions();for(const slot of ['a','middle','b']){
   const wrap=refs[slot],pos=all[slot];if(wrap&&pos){wrap.style.left=pos.x+'px';wrap.style.top=pos.y+'px';wrap.style.transform=pos.transform||'translate(-50%,-50%)';}
  }};
  for(const slot of ['a','middle','b']){
   const wrap=document.createElement('div');wrap.className='topo-link-wrap'+(topoContains('link',l.id)?' selected':'');
   wrap.dataset.link=l.id;wrap.dataset.slot=slot;wrap.tabIndex=0;
   wrap.title='Click to select; double-click to edit';
   const input=document.createElement('input');input.className='topo-wire-input';
   input.placeholder='+';
   input.value=mode[slot]||'';input.style.width=topoWireLabelWidth(slot,input.value)+'px';
   topoEditOnDouble(input,v=>{mode[slot]=v;input.style.width=topoWireLabelWidth(slot,v)+'px';topoSave()},l.locked);
   wrap.append(input);labels.append(wrap);refs[slot]=wrap;
  }
  relocate();
 }
}
function topoDrawNodes(){const board=$('topo-board');if(!board)return;board.querySelectorAll('.topo-node,.topo-zone,.topo-note').forEach(e=>e.remove());for(const z of topo.zones){const e=document.createElement('div');e.className='topo-zone'+(topoContains('zone',z.id)?' selected':'')+(z.locked?' locked':'');e.dataset.zone=z.id;e.tabIndex=0;Object.assign(e.style,{left:z.x+'px',top:z.y+'px',width:z.w+'px',height:z.h+'px'});e.style.setProperty('--zone-color',z.color);e.innerHTML=`<div class="topo-zone-handle" title="Drag LAN border · select to configure network"></div><input class="topo-zone-name" value="${topoSafe(topoZoneText(z).name)}" aria-label="LAN name"/><input class="topo-zone-network" value="${topoSafe(topoZoneText(z).network)}" placeholder="Network ID /prefix" aria-label="Network ID and prefix"/><div class="topo-zone-resize" title="Resize LAN zone"></div>`;topoEditOnDouble(e.querySelector('.topo-zone-name'),v=>lanUpdateZone(z,'name',v),z.locked,true);topoEditOnDouble(e.querySelector('.topo-zone-network'),v=>lanUpdateZone(z,'cidr',v),z.locked,true);board.append(e)}for(const d of topo.devices){const e=document.createElement('div');e.className='topo-node'+(topoContains('device',d.id)?' selected':'')+(topoConnecting===d.id?' connecting':'')+(d.locked?' locked':'');e.dataset.device=d.id;e.tabIndex=0;e.style.left=d.x+'px';e.style.top=d.y+'px';if(d.type==='Node'){e.classList.add('topo-route-node');e.setAttribute('aria-label','Wire routing node');e.title='Wire routing node';e.innerHTML='<span class="topo-route-dot"></span>';board.append(e);continue;}e.innerHTML=`<span class="topo-device-icon">${topoIcon(d.type)}</span><input class="topo-node-name" aria-label="${d.type} name" value="${topoSafe(d.name)}"/><input class="topo-node-extra" aria-label="${topo.view==='physical'?'Ports':'IP address'}" placeholder="${topo.view==='physical'?'':'IP /prefix'}" value="${topoSafe(topo.view==='physical'?d.ports:d.ip)}"/>`;topoEditOnDouble(e.querySelector('.topo-node-name'),v=>lanSyncTopoDevice(d,'name',v),d.locked,true);topoEditOnDouble(e.querySelector('.topo-node-extra'),v=>lanSyncTopoDevice(d,topo.view==='physical'?'ports':'ip',v),d.locked||lanTopoMultiple(d.id),true);if(lanTopoMultiple(d.id))e.querySelector('.topo-node-extra').title='Multiple interfaces; select the device and use IP Plan to edit each interface';board.append(e)}for(const n of topo.notes){if(n.scope!=='both'&&n.scope!==topo.view)continue;if(n.type==='chartMirror'){board.append(topoMirrorNode(n));continue}if(n.type==='sticky')continue;const e=document.createElement('div');e.className='topo-note'+(topoContains('note',n.id)?' selected':'')+(n.locked?' locked':'');e.dataset.note=n.id;e.style.left=n.x+'px';e.style.top=n.y+'px';e.style.width=(n.w||140)+'px';e.style.height=(n.h||82)+'px';e.tabIndex=0;e.innerHTML=`<textarea rows="3" aria-label="Optional topology text" placeholder="Double-click to add note"></textarea><div class="topo-zone-resize topo-text-resize" title="Resize text box"></div>`;const input=e.querySelector('textarea');input.value=n[topo.view]||'';topoEditOnDouble(input,v=>{n[topo.view]=v;topoGrowTextBox(input,n);topoSave()},n.locked);board.append(e);topoGrowTextBox(input,n)}}
function topoRefresh(){const focusBoard=$('topo-board')?.contains(document.activeElement);topoDrawNodes();unifiedPaintTopology();smartPaintGroups();topoLines();topoPaintSelection();topoExpandBoard();topoGuides();window.DevDenSketch?.render?.();if(focusBoard)$('topo-board').focus({preventScroll:true})}
function topoSyncFullscreenButton(){const button=$('topo-fullscreen');if(!button)return;const expanded=document.body.classList.contains('topo-fullscreen');button.textContent='⛶';button.title=expanded?'Exit fullscreen · Esc':'Expand workspace';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(expanded))}
function topoUpdateStatus(){const s=$('topo-status');if(s)s.textContent=`${topo.devices.filter(d=>d.type!=='Node').length} devices · ${topo.devices.filter(d=>d.type==='Node').length} nodes · ${topo.links.length} links · ${topo.zones.length} LANs · ${topoSelection.length} selected${topoConnecting?' · Choose next endpoint':''}${topoTool==='place'?' · Click canvas to place · Esc to finish':''}`;const lk=$('topo-lock');if(lk){lk.disabled=!topoSelection.length;const states=topoSelection.map(s=>topoItem(s)?.locked).filter(v=>typeof v==='boolean');const allLocked=states.length&&states.every(Boolean);const allUnlocked=states.length&&states.every(v=>!v);const mixed=states.length&&!allLocked&&!allUnlocked;lk.dataset.state=mixed?'mixed':allLocked?'locked':'unlocked';lk.textContent=mixed?'🔐':allLocked?'🔒':'🔓';lk.title=allLocked?'Unlock selected objects':mixed?'Lock selected objects':'Lock selected objects';lk.setAttribute('aria-label',`${mixed?'Mixed':'Selected'} lock state · ${lk.title}`)}const del=$('topo-delete');if(del)del.disabled=!topoSelection.some(s=>!topoItem(s)?.locked);const dup=$('topo-duplicate-lan');if(dup){const hasLAN=topoSelection.some(s=>s.kind==='zone');dup.disabled=!hasLAN;dup.title=hasLAN?'Duplicate selected LAN':'Select a LAN to duplicate';}
 const openPlan=$('topo-open-ip-plan');if(openPlan){const ref=topoSelection.length===1&&topoSelection[0];openPlan.disabled=!ref||!(ref.kind==='zone'||ref.kind==='device'&&topoItem(ref)?.type!=='Node')}
 const editGroup=document.querySelector('.topo-toolbar-group[data-section="edit"]');if(editGroup)editGroup.classList.toggle('topo-context-selected',topoSelection.length>0);
 const dupGroup=document.querySelector('.topo-toolbar-group[data-section="insert"]');if(dupGroup)dupGroup.classList.toggle('topo-context-lan',topoSelection.some(s=>s.kind==='zone'));for(const name of ['select','wire'])$('topo-mode-'+name)?.classList.toggle('active',topoTool===name);const wireButton=$('topo-mode-wire');if(wireButton){wireButton.textContent=topoTool==='wire'?'✓ Done wiring':'⌁ Wire';wireButton.setAttribute('aria-pressed',String(topoTool==='wire'));wireButton.title=topoTool==='wire'?'Wiring active · Click to finish or press Esc':'Start wiring · C'}$('topo-viewport')?.classList.toggle('topo-placing-active',topoTool==='place');$('topo-viewport')?.classList.toggle('topo-wiring-active',topoTool==='wire');const cableSelect=$('topo-cable-select');if(cableSelect){cableSelect.value=topo.cable||'normal';cableSelect.disabled=topoTool!=='wire'}}
function topoSetTool(mode){if(mode==='wire'&&topoTool!=='wire')topo.cable='normal';topoTool=mode;topoConnecting=null;topoUpdateStatus()}
function topoCancel(){if(topoTool==='wire'){topoSetTool('select');topoRefresh();return}if(document.activeElement?.matches('#topo-board input:not([readonly]),#topo-board textarea:not([readonly])')){document.activeElement.blur();return}if(topoConnecting){topoConnecting=null;topoRefresh();return}if(topoTool!=='select'){topoSetTool('select');return}topoClear()}
const remoteMotionSeq=new Map();
window.addEventListener('devden-remote-movement',event=>{
 if(active!=='topology'||!window.DevDenCollab?.isGroupActive())return;
 const data=event.detail;
 if(!data||typeof data.origin!=='string'||typeof data.session!=='string'||!Number.isInteger(data.seq)||!Array.isArray(data.positions))return;
 const source=data.origin+':'+data.session;
 if(data.seq<=(remoteMotionSeq.get(source)||0))return;
 remoteMotionSeq.set(source,data.seq);
 if(remoteMotionSeq.size>60)remoteMotionSeq.clear();
 const board=$('topo-board');if(!board)return;
 let changed=false;const originals=[];
 for(const p of data.positions.slice(0,80)){
  if(!p||!['device','zone','note'].includes(p.kind)||typeof p.id!=='string'||
    !Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>100000||Math.abs(p.y)>100000)continue;
  const item=topoItem({kind:p.kind,id:p.id});if(!item)continue;
  originals.push({item,x:item.x,y:item.y});item.x=p.x;item.y=p.y;changed=true;
  const element=[...board.querySelectorAll('[data-'+p.kind+']')].find(e=>e.dataset[p.kind]===p.id);
  if(element){element.style.left=p.x+'px';element.style.top=p.y+'px'}
 }
 if(changed)topoLines();
 for(const previous of originals){previous.item.x=previous.x;previous.item.y=previous.y}
});
let topoPointerController=null;
function renderTopology(){if(unifiedSyncTopology()){checkpoint();topoSave()}topoPointerController?.abort();topoPointerController=new AbortController();topoTool='select';topoConnecting=null;title('');content.querySelector('.tool-title-row')?.remove();content.insertAdjacentHTML('beforeend',`<div class="topo-toolbar"><div class="topo-device-tools"><span class="topo-tool-label">ADD</span>${TOPO_TYPES.map(t=>`<button data-add-type="${t}" title="Add ${t}"><span class="topo-tool-icon">${topoIcon(t)}</span>${t}</button>`).join('')}<button id="topo-add-zone">▧ LAN / Subnet</button><button id="topo-add-note">+ Text</button></div><div class="topo-tool-row"><div class="tool-mode-switch"><button id="topo-physical" class="${topo.view==='physical'?'selected':''}">Physical</button><button id="topo-logical" class="${topo.view==='logical'?'selected':''}">Logical</button></div><button id="topo-mode-select">↖ Select</button><button id="topo-mode-wire">⌁ Wire</button><select id="topo-cable-select" class="topo-cable-select" aria-label="Cable type" title="Cable type · Normal by default"><option value="normal">━ Normal</option><option value="crossover">━ Crossover</option><option value="wireless">┄ Wireless</option></select><button id="topo-lock" title="Lock selected objects" aria-label="Selected lock state">🔓</button><button id="topo-delete">Delete</button><button id="topo-undo">↶ Undo</button><button id="topo-redo" title="Redo · Ctrl+Y">↷ Redo</button><button id="topo-unlock-all">Unlock all</button><button id="topo-fit" title="Fit topology to screen · Ctrl+0">⊞ Fit</button><button id="topo-fullscreen">⛶ Fullscreen</button><button id="topo-export">Physical PNG</button><button id="topo-export-logical">Logical PNG</button><button id="topo-reset">Reset</button></div></div><div class="topo-viewport" id="topo-viewport"><div id="topo-board" class="topo-board"><svg id="topo-links" class="topo-links" width="1400" height="850" viewBox="0 0 1400 850"></svg><div id="topo-labels" class="topo-labels"></div></div></div><div class="topo-bottom"><span id="topo-status" aria-live="polite"></span><span id="topo-save-indicator" class="topo-save-indicator" aria-live="polite">Saved locally</span><span id="topo-search-feedback" class="topo-search-feedback" aria-live="polite"></span><span>Normal <i class="topo-legend normal"></i> Crossover <i class="topo-legend crossover"></i> Wireless <i class="topo-legend wireless"></i></span></div>`);
topoCompactToolbar();content.querySelectorAll('[data-add-type]').forEach(b=>b.onclick=()=>topoAdd(b.dataset.addType));$('topo-add-zone').onclick=topoAddZone;$('topo-add-note').onclick=topoAddNote;for(const view of ['physical','logical'])$('topo-'+view).onclick=()=>{
 if(topo.view===view)return;
 const viewport=$('topo-viewport');const left=viewport?.scrollLeft??0,top=viewport?.scrollTop??0;
 const focused=document.activeElement;
 if(focused?.matches?.('#topo-board input:not([readonly]),#topo-board textarea:not([readonly])'))focused.blur();
 topo.view=view;topoConnecting=null;
 for(const mode of ['physical','logical']){
  const button=$('topo-'+mode);button?.classList.toggle('selected',mode===view);
  button?.setAttribute('aria-pressed',String(mode===view));
 }
 topoSave();topoRefresh();
 if(viewport){viewport.scrollLeft=left;viewport.scrollTop=top;}
};$('topo-mode-select').onclick=()=>topoSetTool('select');$('topo-mode-wire').onclick=()=>{topoSetTool(topoTool==='wire'?'select':'wire');topoRefresh()};$('topo-cable-select').onchange=e=>{topo.cable=e.target.value;topoUpdateStatus()};$('topo-lock').onclick=topoToggleLock;$('topo-delete').onclick=topoDelete;$('topo-undo').onclick=topoUndoLast;$('topo-redo').onclick=topoRedoLast;$('topo-fit').onclick=topoFitToScreen;$('topo-export').onclick=()=>topoExportPNG('physical');$('topo-export-logical').onclick=()=>topoExportPNG('logical');$('topo-unlock-all').onclick=()=>{topoCheckpoint();for(const kind of ['device','zone','note','link'])for(const item of topoList(kind))item.locked=false;topoSave();topoRefresh()};$('topo-fullscreen').onclick=()=>{const on=document.body.classList.toggle('topo-fullscreen');topoSyncFullscreenButton()};$('topo-reset').onclick=()=>{if(confirm('Reset the entire topology? All devices, links, LANs and notes will be deleted.')){topoCheckpoint();unifiedHideTopology([...topo.devices.map(d=>({kind:'device',id:d.id})),...topo.zones.map(z=>({kind:'zone',id:z.id}))]);checkpoint();topo=topoDefault();topoClear();topoConnecting=null;topoSave();renderTopology()}};const board=$('topo-board');board.tabIndex=0;board.style.zoom=topoZoom;topoBindViewport();topoBindSearch();topoUpdateSaveStatus();topoUpdateHistoryButtons();topoSyncFullscreenButton();
function getTarget(e){
 const direct=e.target.closest?.('.topo-node,.topo-note');
 if(direct?.dataset.device)return {kind:'device',id:direct.dataset.device};
 if(direct?.dataset.note)return {kind:'note',id:direct.dataset.note};
 const directLink=e.target.closest?.('.topo-link-wrap');
 if(directLink)return {kind:'link',id:directLink.dataset.link};
 const tolerance=e.pointerType==='touch'?5:e.pointerType==='pen'?3:0;
 let nearest=null,best=Infinity;
 for(const el of board.querySelectorAll('.topo-node,.topo-note')){
  const r=el.getBoundingClientRect();
  const dx=Math.max(r.left-e.clientX,0,e.clientX-r.right),dy=Math.max(r.top-e.clientY,0,e.clientY-r.bottom);
  const dist=Math.hypot(dx,dy);
  if(dist<=tolerance&&dist<best){nearest=el;best=dist}
 }
 if(nearest)return nearest.dataset.device?{kind:'device',id:nearest.dataset.device}:{kind:'note',id:nearest.dataset.note};
 const link=e.target.closest?.('[data-link]');
 if(link)return {kind:'link',id:link.dataset.link};
 const zone=e.target.closest?.('.topo-zone');
 return zone&&e.target.closest?.('.topo-zone-handle,.topo-zone-resize,.topo-zone-name,.topo-zone-network')
  ?{kind:'zone',id:zone.dataset.zone}:null;
}
function coords(e){const r=board.getBoundingClientRect();return{x:(e.clientX-r.left)/topoZoom,y:(e.clientY-r.top)/topoZoom}}
board.addEventListener('dragstart',e=>e.preventDefault());
 board.addEventListener('selectstart',e=>{if(topoDrag)e.preventDefault()});
 board.addEventListener('click',e=>{if(e.target.closest('input:not([readonly]),textarea:not([readonly]),[contenteditable=true]'))return;if(topoSkipClick){topoSkipClick=false;return}const t=getTarget(e);if(topoTool==='wire'){if(t?.kind!=='device')return;if(!topoConnecting){topoConnecting=t.id;topoSelection=[t];topoSelected=t;topoRefresh();return}if(t.id===topoConnecting){topoConnecting=null;topoRefresh();return}topoCheckpoint();topo.links.push({id:'l'+crypto.randomUUID(),a:topoConnecting,b:t.id,type:topo.cable,orthogonal:!!toolkitPrefs().orthogonalCables,physical:{a:'',middle:'',b:''},logical:{a:'',middle:'',b:''},locked:false});lanOnTopologyConnection(topoConnecting,t.id);topoConnecting=null;topoSave();topoRefresh();return}if(t)topoSelect(t.kind,t.id,e.ctrlKey||e.metaKey);else topoClear()});
board.addEventListener('pointerdown',e=>{if(topoPinchActive||topoTouchPointers.size>1)return;topoSkipClick=false;if(e.button!==0||topoTool!=='select')return;if(e.target.closest('input,textarea,[contenteditable="true"]'))return;let t=getTarget(e);const pos=coords(e);if(t&&t.kind!=='link'){const item=topoItem(t);if(!item||item.locked)return;if(window.DevDenCollab&&!window.DevDenCollab.canEditRef(t)&&!!e.target.closest('.topo-zone-resize,.topo-mirror-resize')){topoSelect(t.kind,t.id,false);topoSkipClick=true;return}const resize=!!e.target.closest('.topo-zone-resize,.topo-mirror-resize');if(t.kind==='zone'&&!e.target.closest('.topo-zone-handle,.topo-zone-resize')&&e.pointerType==='mouse')return;if(e.ctrlKey||e.metaKey){topoSelect(t.kind,t.id,true);topoSkipClick=true;return}if(!topoContains(t.kind,t.id)){topoSelection=[t];topoSelected=t;topoPaintSelection()}window.dispatchEvent(new Event('devden-topo-selection'));const moving=topoSelection.filter(s=>!topoItem(s)?.locked&&s.kind!=='link').map(s=>({item:topoItem(s),kind:s.kind,x:topoItem(s).x,y:topoItem(s).y}));e.preventDefault();e.stopPropagation();topoDrag={type:'move',pointerId:e.pointerId,start:pos,moving,resize,item,original:{w:item.w,h:item.h},moved:false,checkpoint:false,pending:!!window.DevDenCollab&&resize,approved:!window.DevDenCollab||!resize,sharedMotion:!resize&&!!window.DevDenLiveMovement?.connected(),lastMotionAt:0,lockRefs:[...moving.map(m=>({kind:m.kind,id:m.item.id})),t]};
 const drag=topoDrag;
 if(window.DevDenCollab&&resize){
  void window.DevDenCollab.acquireMany(drag.lockRefs).then(ok=>{
   if(topoDrag!==drag){if(ok)void window.DevDenCollab.finishEdits(drag.lockRefs);return}
   if(!ok){topoDrag=null;topoSkipClick=true;try{board.releasePointerCapture(e.pointerId)}catch{};return}
   drag.pending=false;drag.approved=true;
  });
 }
 try{board.setPointerCapture(e.pointerId)}catch{}window.dispatchEvent(new Event('devden-topo-selection'));}else if(!t){
 e.preventDefault();e.stopPropagation();
 const append=e.shiftKey||e.ctrlKey||e.metaKey;
 if(!append)topoClear();
 const base=append?[...topoSelection]:[];
 const rect=document.createElement('div');rect.className='topo-marquee';board.append(rect);
 topoDrag={type:'marquee',pointerId:e.pointerId,start:pos,rect,base,moved:false};
 try{board.setPointerCapture(e.pointerId)}catch{}
 return;
 }else return;});
const topoHandlePointerMove=e=>{if(topoPinchActive||!topoDrag||topoDrag.pointerId!==e.pointerId)return;e.preventDefault();const d=topoDrag;if(d.type==='move'&&(!d.approved||d.pending))return;const cur=coords(e),rawDx=cur.x-d.start.x,rawDy=cur.y-d.start.y;let dx=rawDx,dy=rawDy;if(e.shiftKey&&d.type==='move'&&!d.resize){if(Math.abs(dx)>=Math.abs(dy))dy=0;else dx=0;}if(Math.abs(dx)+Math.abs(dy)<3&&!d.moved)return;d.moved=true;if(!board.hasPointerCapture(e.pointerId))try{board.setPointerCapture(e.pointerId)}catch{};if(d.type==='marquee'){
 const left=Math.min(d.start.x,cur.x),top=Math.min(d.start.y,cur.y),right=Math.max(d.start.x,cur.x),bottom=Math.max(d.start.y,cur.y);
 Object.assign(d.rect.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
 const hits=[];
 for(const kind of ['device','note','zone'])for(const item of topoList(kind)){
  if(kind==='note'&&item.scope!=='both'&&item.scope!==topo.view)continue;
  const b=topoItemBounds({kind,id:item.id});
  const overlap=kind==='zone'?(b.left>=left&&b.right<=right&&b.top>=top&&b.bottom<=bottom):(b.right>=left&&b.left<=right&&b.bottom>=top&&b.top<=bottom);
  if(overlap)hits.push({kind,id:item.id});
 }
 topoSelection=[...d.base,...hits.filter(h=>!d.base.some(b=>b.kind===h.kind&&b.id===h.id))];
 topoSelected=topoSelection.at(-1)||null;topoPaintSelection();return;
 }
 if(d.type==='move'){if(!d.checkpoint){topoCheckpoint();d.checkpoint=true}if(d.resize){const minW=d.item.type==='chartMirror'?125:d.item.type==='sticky'?110:d.moving.some(m=>m.kind==='note')?52:100;const minH=d.item.type==='chartMirror'?75:d.item.type==='sticky'?75:d.moving.some(m=>m.kind==='note')?28:70;if(d.item.type==='chartMirror'){const layout=topoMirrorLayout(d.item),ratio=(layout.width+12)/(layout.height+12);const targetW=Math.max(minW,minH*ratio,d.original.w+(Math.abs(dx)>=Math.abs(dy*ratio)?dx:dy*ratio));d.item.w=targetW;d.item.h=targetW/ratio;}else{d.item.w=Math.max(minW,d.original.w+dx);d.item.h=Math.max(minH,d.original.h+dy)}}else for(const m of d.moving){m.item.x=m.x+dx;m.item.y=m.y+dy}if(!d.resize){if(toolkitPrefs().snapGrid){const first=d.moving[0];if(first){const sx=e.shiftKey&&dx===0?0:Math.round(first.item.x/20)*20-first.item.x,sy=e.shiftKey&&dy===0?0:Math.round(first.item.y/20)*20-first.item.y;for(const m of d.moving){m.item.x+=sx;m.item.y+=sy}}}else topoSnapAlignment(d,!!e.shiftKey,dx,dy);}for(const m of d.moving){const element=board.querySelector(`[data-${m.kind}="${m.item.id}"]`);if(element){element.style.left=m.item.x+'px';element.style.top=m.item.y+'px'}}if(d.resize){const element=board.querySelector(`[data-${d.item.type==='chartMirror'?'note':'zone'}="${d.item.id}"]`);if(element){element.style.width=d.item.w+'px';element.style.height=d.item.h+'px';if(d.item.type==='chartMirror'){const layout=topoMirrorLayout(d.item);const content=element.querySelector('.topo-mirror-content');if(content)content.style.transform='scale('+Math.max(.05,Math.min((d.item.w-12)/layout.width,(d.item.h-12)/layout.height))+')'}}}topoLines();topoGuides();if(!d.resize)lanPaintDropTargets(d.moving);if(d.sharedMotion&&Date.now()-d.lastMotionAt>=55){d.lastMotionAt=Date.now();window.DevDenLiveMovement?.send(d.moving.map(m=>({kind:m.kind,id:m.item.id,x:m.item.x,y:m.item.y})))}}};
window.addEventListener('pointermove',topoHandlePointerMove,{capture:true,passive:false,signal:topoPointerController.signal});
const release=e=>{if(!topoDrag||topoDrag.pointerId!==e.pointerId)return;const d=topoDrag,moved=d.moved,wasMove=d.type==='move';
 if(d.type==='marquee'){
  d.rect.remove();topoDrag=null;topoSkipClick=true;
  if(!moved){topoSelection=d.base;topoSelected=topoSelection.at(-1)||null;}
  topoPaintSelection();window.dispatchEvent(new Event('devden-topo-selection'));return;
 }
 topoDrag=null;if(wasMove||moved)topoSkipClick=true;if(moved){if(wasMove&&!d.resize&&e.type==='pointerup')lanCommitTopologyDrops(d.moving);if(d.resize&&topo.zones.includes(d.item)&&(d.item.w!==d.original.w||d.item.h!==d.original.h))d.item.manualSize=true;topoNudgeUntil=Date.now()+800;clearTimeout(topoGuideTimer);topoGuideTimer=setTimeout(()=>{topoNudgeUntil=0;topoGuides()},810);topoSave();topoRefresh();if(d.sharedMotion){const positions=d.moving.map(m=>({kind:m.kind,id:m.item.id,x:m.item.x,y:m.item.y}));window.DevDenLiveMovement?.send(positions,true);void window.DevDenLiveMovement?.persist(positions)}}if(wasMove&&d.approved&&!d.sharedMotion&&window.DevDenCollab)void window.DevDenCollab.finishEdits(d.lockRefs);};window.addEventListener('pointerup',release,{capture:true,signal:topoPointerController.signal});window.addEventListener('pointercancel',release,{capture:true,signal:topoPointerController.signal});
board.addEventListener('keydown',e=>{if(e.target.matches('input:not([readonly]),textarea:not([readonly]),select'))return;if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();topoDelete();return}if(e.key==='Enter'&&e.target.closest('.topo-node:not(.topo-route-node)')){e.preventDefault();e.target.querySelector('.topo-node-name')?.dispatchEvent(new MouseEvent('dblclick'));return}});topoRefresh()}
document.addEventListener('keydown',e=>{if(active!=='topology')return;if(e.target.closest('input:not([readonly]),textarea:not([readonly]),select')){if(e.key==='Escape'){e.target.blur();e.preventDefault()}return}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(topoNudge(e))return;}if(e.key==='Escape'){e.preventDefault();if(content.querySelector('.topo-menu[open]')){content.querySelectorAll('.topo-menu[open]').forEach(d=>d.open=false)}else if(document.body.classList.contains('topo-fullscreen')){document.body.classList.remove('topo-fullscreen');topoSyncFullscreenButton()}else topoCancel()}else if((e.key==='Delete'||e.key==='Backspace')&&!e.target.closest('#topo-board')){e.preventDefault();topoDelete()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)topoRedoLast();else topoUndoLast()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();topoRedoLast()}else if((e.ctrlKey||e.metaKey)&&e.key==='0'){e.preventDefault();topoFitToScreen()}else if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key.toLowerCase()==='v'){topoSetTool('select')}else if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key.toLowerCase()==='c'){topoSetTool('wire')}});
function topoExportPNG(view=topo.view,returnCanvas=false){const canvas=document.createElement('canvas');const bounds=topoBounds();const resolution=returnCanvas?Math.min(3,Math.sqrt(16000000/((bounds.right-bounds.left)*(bounds.bottom-bounds.top)))):1;canvas.width=Math.ceil((bounds.right-bounds.left)*resolution);canvas.height=Math.ceil((bounds.bottom-bounds.top)*resolution);const c=canvas.getContext('2d');c.scale(resolution,resolution);c.translate(-bounds.left,-bounds.top);c.fillStyle='#142130';c.fillRect(bounds.left,bounds.top,canvas.width,canvas.height);for(let x=Math.floor(bounds.left/25)*25;x<bounds.right;x+=25)for(let y=Math.floor(bounds.top/25)*25;y<bounds.bottom;y+=25){c.fillStyle='#30445c';c.fillRect(x,y,1,1)}for(const z of topo.zones){c.fillStyle=z.color+'24';c.strokeStyle=z.color;c.lineWidth=2;c.setLineDash([6,5]);c.fillRect(z.x,z.y,z.w,z.h);c.strokeRect(z.x,z.y,z.w,z.h);c.setLineDash([]);c.font='bold 16px Segoe UI, Arial, sans-serif';c.textAlign='center';c.fillStyle=z.color;c.fillText(topoZoneText(z).name,z.x+z.w/2,z.y+25);c.font='13px Consolas, monospace';c.textAlign='right';c.fillText(topoZoneText(z).network,z.x+z.w-14,z.y+z.h-14)}
for(const l of topo.links){const a=topo.devices.find(d=>d.id===l.a),b=topo.devices.find(d=>d.id===l.b);if(!a||!b)continue;const x1=a.x,y1=a.y,x2=b.x,y2=b.y;c.strokeStyle=l.type==='crossover'?'#e2a46c':l.type==='wireless'?'#b89ada':'#91a6b8';c.lineWidth=3;c.setLineDash(l.type==='wireless'?[8,7]:[]);c.beginPath();c.moveTo(x1,y1);if(l.orthogonal){const mid=(x1+x2)/2;c.lineTo(mid,y1);c.lineTo(mid,y2)}c.lineTo(x2,y2);c.stroke();c.setLineDash([]);for(const slot of ['a','middle','b']){const text=l[view]?.[slot];if(!text)continue;const spot=topoWireLabelPositions(x1,y1,x2,y2,a.type==='Node'?{w:0,h:0}:{w:120,h:84},b.type==='Node'?{w:0,h:0}:{w:120,h:84},!!l.orthogonal)[slot];c.font='12px Consolas, monospace';const w=c.measureText(text).width+16,h=26;let left=spot.x-w/2,top=spot.y-h/2;if(slot!=='middle'){if(spot.transform==='translate(0,-50%)')left=spot.x;else if(spot.transform==='translate(-100%,-50%)')left=spot.x-w;else if(spot.transform==='translate(-50%,0)')top=spot.y;else if(spot.transform==='translate(-50%,-100%)')top=spot.y-h;}c.fillStyle='#172638';c.fillRect(left,top,w,h);c.fillStyle='#e1eefb';c.textAlign='center';c.fillText(text,left+w/2,top+18)}}
for(const d of topo.devices){if(d.type==='Node'){c.beginPath();c.arc(d.x,d.y,5,0,Math.PI*2);c.fillStyle='#cad6e6';c.fill();continue;}c.fillStyle='#25384b';c.strokeStyle='#8595a5';c.lineWidth=2;c.beginPath();c.roundRect(d.x-60,d.y-42,120,84,9);c.fill();c.stroke();c.textAlign='center';c.fillStyle='#d4dae1';c.font='bold 15px Segoe UI, Arial, sans-serif';c.fillText(d.type,d.x,d.y-15);c.fillStyle='#fff';c.fillText(d.name,d.x,d.y+8);c.fillStyle='#b8c8d8';c.font='12px Consolas, monospace';c.fillText(view==='physical'?d.ports:d.ip,d.x,d.y+29)}for(const n of topo.notes){if(n.scope!=='both'&&n.scope!==view)continue;if(n.type==='chartMirror'){topoDrawMirrorPNG(c,n);continue}if(n.type==='sticky')continue;c.font='14px Segoe UI, Arial, sans-serif';c.fillStyle='#e5f0fa';c.textAlign='left';for(const [i,line] of String(n[view]||'').split('\n').entries())c.fillText(line,n.x,n.y+i*18)}if(returnCanvas)return canvas;const a=document.createElement('a');a.download='DevDen-Topology-'+view+'.png';a.href=canvas.toDataURL('image/png');document.body.append(a);a.click();a.remove()}


function setupDevDenSketch(){
 const control=$('devden-pencil'),main=$('main'),undoButton=$('devden-sketch-undo'),redoButton=$('devden-sketch-redo');
 if(!control||!main)return;
 const tray=document.createElement('div');tray.id='devden-sketch-tools';tray.hidden=true;tray.innerHTML='<div class="devden-sketch-row devden-sketch-actions"><strong>Draw</strong><button type="button" id="devden-sketch-clear">Clear</button><button type="button" id="devden-sketch-close">Done</button></div><div class="devden-sketch-row devden-sketch-modes" role="group" aria-label="Drawing mode"><button type="button" id="devden-sketch-freehand" aria-pressed="true">✎ Freehand</button><button type="button" id="devden-sketch-line" aria-pressed="false">╱ Straight line</button></div><div class="devden-sketch-row devden-sketch-palette" id="devden-sketch-colors" aria-label="Pen color"></div><label class="devden-sketch-row devden-pen-size" title="Pen thickness"><span>Size</span><input id="devden-pen-size" type="range" min="1" max="8" step="0.5" value="2.5" aria-label="Pen thickness"><output id="devden-pen-size-value">2.5</output><span aria-hidden="true">px</span></label>';
 document.body.append(tray);
 const positionTray=()=>{
  const sidebar=document.getElementById('sidebar');
  const bounds=sidebar?.getBoundingClientRect();
  const trigger=control.getBoundingClientRect();
  if(!bounds)return;
  const left=Math.max(8,Math.min(bounds.right+8,window.innerWidth-318));
  const available=Math.max(1,Math.min(310,window.innerWidth-left-8));
  tray.style.setProperty('--devden-sketch-panel-width',available+'px');
  tray.style.width=available+'px';
  tray.style.maxWidth=available+'px';
  tray.classList.toggle('devden-sketch-narrow',available<250);
  tray.style.left=left+'px';
  const desired=trigger.bottom+5;
  tray.style.top=Math.max(4,Math.min(desired,window.innerHeight-tray.offsetHeight-6))+'px';
 };
 window.addEventListener('resize',()=>{if(!tray.hidden)positionTray()});document.getElementById('logo')?.addEventListener('click',()=>requestAnimationFrame(()=>setTimeout(positionTray,220)));if(typeof ResizeObserver!=='undefined'){new ResizeObserver(()=>{if(!tray.hidden)positionTray()}).observe(document.getElementById('sidebar'));}
 const surface=document.createElementNS('http://www.w3.org/2000/svg','svg');
 surface.id='devden-sketch-layer';surface.setAttribute('preserveAspectRatio','none');main.append(surface);
 let enabled=false,stroke=null,pointer=null,penColor=toolkitStore.getItem('devden-pen-color')||'#ffffff';let sketchMode=toolkitStore.getItem('devden-sketch-mode')==='line'?'line':'freehand';const modeButtons={freehand:tray.querySelector('#devden-sketch-freehand'),line:tray.querySelector('#devden-sketch-line')};const updateSketchMode=()=>{for(const [mode,button] of Object.entries(modeButtons)){button.classList.toggle('active',mode===sketchMode);button.setAttribute('aria-pressed',String(mode===sketchMode))}};for(const [mode,button] of Object.entries(modeButtons))button.onclick=()=>{if(pointer!==null)stop();sketchMode=mode;toolkitStore.setItem('devden-sketch-mode',mode);updateSketchMode()};updateSketchMode();
 const storedWidth=Number(toolkitStore.getItem('devden-pen-width'));let penWidth=Number.isFinite(storedWidth)&&storedWidth>=1&&storedWidth<=8?storedWidth:2.5;
 const penSize=tray.querySelector('#devden-pen-size'),penSizeValue=tray.querySelector('#devden-pen-size-value');
 penSize.value=String(penWidth);penSizeValue.textContent=String(penWidth);
 penSize.addEventListener('input',()=>{penWidth=Number(penSize.value);penSizeValue.textContent=String(penWidth);toolkitStore.setItem('devden-pen-width',String(penWidth))});const colors=['#ffffff','#ef6464','#f5b84b','#64c88a','#60a5fa','#b28ae8'];const colorBox=tray.querySelector('#devden-sketch-colors');colors.forEach(color=>{const b=document.createElement('button');b.type='button';b.className='devden-color-swatch';b.style.background=color;b.title=color;b.setAttribute('aria-label','Select '+color);b.onclick=()=>{penColor=color;toolkitStore.setItem('devden-pen-color',color);colorBox.querySelectorAll('button').forEach(x=>x.classList.toggle('selected',x===b))};colorBox.append(b)});colorBox.querySelectorAll('button').forEach(b=>b.classList.toggle('selected',b.style.background===penColor));
 const page=()=>active;
 const sketchUndo=new Map(),sketchRedo=new Map();
 const stack=(map,key=page())=>{if(!map.has(key))map.set(key,[]);return map.get(key)};
 const updateSketchButtons=()=>{if(undoButton)undoButton.disabled=!stack(sketchUndo).length;if(redoButton)redoButton.disabled=!stack(sketchRedo).length};
 const rememberSketch=action=>{const previous=stack(sketchUndo);previous.push(action);if(previous.length>100)previous.shift();stack(sketchRedo).length=0;updateSketchButtons()};
 const sketchHistory=(redo=false)=>{
  if(pointer!==null)stop();
  const from=stack(redo?sketchRedo:sketchUndo),to=stack(redo?sketchUndo:sketchRedo);
  if(!from.length)return false;
  const action=from.pop();state.sketches||={};const items=state.sketches[page()]||(state.sketches[page()]=[]);
  if(action.type==='stroke'){
   const index=items.findIndex(item=>item?.id===action.stroke.id);
   if(redo&&index===-1)items.push(structuredClone(action.stroke));
   if(!redo&&index>=0)items.splice(index,1);
  }else if(action.type==='clear'){
   if(redo){const ids=new Set(action.strokes.map(item=>item.id));state.sketches[page()]=items.filter(item=>!ids.has(item?.id));}
   else{const ids=new Set(items.map(item=>item?.id));state.sketches[page()]=[...action.strokes.filter(item=>!ids.has(item?.id)).map(item=>structuredClone(item)),...items];}
  }
  to.push(action);updateSketchButtons();checkpoint();render();return true;
 };
 if(undoButton)undoButton.onclick=()=>sketchHistory(false);
 if(redoButton)redoButton.onclick=()=>sketchHistory(true);
 updateSketchButtons();

 const mainSize=()=>({width:Math.max(1,main.clientWidth),height:Math.max(1,main.clientHeight)});
 const boardGeometry=()=>{
  const board=$('topo-board');
  if(active!=='topology'||!board)return null;
  const r=board.getBoundingClientRect(),m=main.getBoundingClientRect();
  return {left:r.left-m.left,top:r.top-m.top,sx:r.width/Math.max(1,board.offsetWidth),sy:r.height/Math.max(1,board.offsetHeight)};
 };
 const point=e=>{
  const r=main.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  const g=boardGeometry();
  return g?[Math.round((x-g.left)/g.sx*10)/10,Math.round((y-g.top)/g.sy*10)/10]:[Math.round((x+main.scrollLeft)*10)/10,Math.round((y+main.scrollTop)*10)/10];
 };
 let renderQueued=false;
 const render=()=>{
  renderQueued=false;
  const {width,height}=mainSize(),g=boardGeometry();
  surface.setAttribute('viewBox',`0 0 ${width} ${height}`);
  surface.replaceChildren();
  const board=active==='topology'?$('topo-board'):null;
  let ink=board?.querySelector('#devden-topo-ink');
  if(board&&!ink){
   ink=document.createElementNS('http://www.w3.org/2000/svg','svg');
   ink.id='devden-topo-ink';ink.setAttribute('preserveAspectRatio','none');
   board.insertBefore(ink,board.firstChild);
  }
  if(ink){ink.setAttribute('viewBox',`0 0 ${board.offsetWidth} ${board.offsetHeight}`);ink.replaceChildren()}
  for(const path of state.sketches?.[page()]||[]){
   const points=Array.isArray(path)?path:path?.points;
   if(!Array.isArray(points)||!points.length)continue;
   const space=path?.space||'legacy';
   const sticky=space==='topology'&&!!ink;
   const transformed=sticky?points:points.map(pt=>{
    if(space==='topology')return g?[g.left+pt[0]*g.sx,g.top+pt[1]*g.sy]:null;
    if(space==='workspace')return [pt[0]-main.scrollLeft,pt[1]-main.scrollTop];
    return [pt[0]*width/1000,pt[1]*height/1000];
   });
   if(transformed.some(pt=>!pt))continue;
   const poly=document.createElementNS('http://www.w3.org/2000/svg','polyline');
   poly.setAttribute('points',transformed.map(pt=>pt.join(',')).join(' '));
   poly.setAttribute('fill','none');poly.setAttribute('stroke',Array.isArray(path)?'#e3a3df':path.color||'#e3a3df');
   poly.setAttribute('stroke-width',String(Array.isArray(path)?3.5:(Number.isFinite(Number(path.width))&&Number(path.width)>=1&&Number(path.width)<=20?Number(path.width):3.5)));poly.setAttribute('stroke-linecap','round');poly.setAttribute('stroke-linejoin','round');
   poly.setAttribute('vector-effect','non-scaling-stroke');(sticky?ink:surface).append(poly);
  }
 };
 const queueRender=()=>{if(!renderQueued){renderQueued=true;requestAnimationFrame(render)}};
 main.addEventListener('scroll',queueRender,true);
 main.addEventListener('wheel',queueRender,true);
 main.addEventListener('pointermove',e=>{if(e.buttons===4)queueRender()},true);
 window.addEventListener('resize',queueRender);
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(queueRender).observe(main);
 const stop=()=>{if(stroke){if(stroke.length===1)stroke.push([stroke[0][0]+.01,stroke[0][1]+.01]);const saved=(state.sketches?.[page()]||[]).find(item=>item?.points===stroke);if(saved)rememberSketch({type:'stroke',stroke:structuredClone(saved)});checkpoint();stroke=null}pointer=null};
 const setEnabled=value=>{enabled=!!value;tray.hidden=!enabled;if(enabled)positionTray();surface.classList.toggle('enabled',enabled);control.classList.toggle('selected',enabled);control.setAttribute('aria-pressed',String(enabled));if(!enabled)stop();render()};
 control.onclick=()=>setEnabled(!enabled);
 tray.querySelector('#devden-sketch-close').onclick=()=>setEnabled(false);
 const clearSketch=()=>{if(pointer!==null)stop();state.sketches||={};if(!(state.sketches[page()]||[]).length)return;rememberSketch({type:'clear',strokes:structuredClone(state.sketches[page()])});state.sketches[page()]=[];checkpoint();render()};
 tray.querySelector('#devden-sketch-clear').onclick=clearSketch;
 document.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.altKey||e.target.closest('input,textarea,[contenteditable="true"]'))return;
  const key=e.key.toLowerCase();const redo=key==='y'||(key==='z'&&e.shiftKey);
  if(key!=='z'&&key!=='y')return;
  if(!enabled)return;
  e.preventDefault();e.stopImmediatePropagation();sketchHistory(redo);
 },true);
 document.addEventListener('keydown',e=>{if(enabled&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();setEnabled(false)}},true);
 document.addEventListener('keydown',e=>{if(!enabled||e.key!=='Delete'||e.ctrlKey||e.altKey||e.metaKey)return;if(e.target.closest('input:not([readonly]),textarea:not([readonly]),[contenteditable="true"]'))return;e.preventDefault();e.stopImmediatePropagation();clearSketch()},true);
 let pendingTrackpad=null;
 const beginStroke=(e,startPoint=point(e))=>{state.sketches||={};state.sketches[page()]||=[];stroke=[startPoint];state.sketches[page()].push({id:crypto.randomUUID(),points:stroke,color:penColor,width:penWidth,space:active==='topology'?'topology':'workspace'});pointer=e.pointerId;render()};
 surface.addEventListener('contextmenu',e=>{if(enabled)e.preventDefault()});
 surface.addEventListener('pointerdown',e=>{
  if(!enabled||pointer!==null||pendingTrackpad)return;
  if(e.pointerType==='mouse'&&e.button!==0&&e.button!==2)return;
  if(e.pointerType==='pen'&&e.button!==0&&e.button!==2)return;
  if(e.pointerType==='touch'&&e.button!==0)return;
  e.preventDefault();
  try{surface.setPointerCapture(e.pointerId)}catch{}
  if(e.pointerType==='mouse'&&e.button===0){pendingTrackpad={id:e.pointerId,x:e.clientX,y:e.clientY,start:point(e)};return}
  beginStroke(e);
 });
 surface.addEventListener('pointermove',e=>{
  if(pendingTrackpad?.id===e.pointerId){
   if(Math.hypot(e.clientX-pendingTrackpad.x,e.clientY-pendingTrackpad.y)<4)return;
   const start=pendingTrackpad.start;pendingTrackpad=null;beginStroke(e,start);
  }
  if(pointer!==e.pointerId||!stroke)return;
  e.preventDefault();const p=point(e),last=stroke.at(-1);
  if(sketchMode==='line'){if(stroke.length===1)stroke.push(p);else stroke[1]=p;render()}else if(Math.hypot(p[0]-last[0],p[1]-last[1])>=1){stroke.push(p);render()}
 });
 surface.addEventListener('pointerup',e=>{if(pendingTrackpad?.id===e.pointerId){pendingTrackpad=null;setEnabled(false);return}if(pointer===e.pointerId)stop()});
 surface.addEventListener('pointercancel',e=>{if(pendingTrackpad?.id===e.pointerId)pendingTrackpad=null;if(pointer===e.pointerId)stop()});
 window.addEventListener('devden-state-updated',()=>{updateSketchButtons();if(pointer===null)render()});
 window.DevDenSketch={leave:()=>setEnabled(false),render,drawing:()=>pointer!==null,active:()=>enabled,clear:clearSketch};
 render();
}
setupDevDenSketch();

let lanSelected=null,lanScope=null,lanSshOpen=false,lanInline=null;
const LAN_HEADERS=['Device','IP Address','Prefix','Gateway','Type','Notes'];
function lanColor(s,i=0){return /^#[0-9a-f]{6}$/i.test(s?.color||'')?s.color:TOPO_PALETTE[(Math.max(1,s?.slot||i+1)-1)%TOPO_PALETTE.length]}
function lanSlot(s){const n=Number(s?.slot);return Number.isInteger(n)&&n>0&&n<=10000?n:0}
function lanInferType(name,role){const n=(name+' '+role).toLowerCase();if(/(?:^|[-_ ])r\d*(?:$|[-_ ])|router|gateway/.test(n))return 'Router';if(/(?:^|[-_ ])(?:s|sw)\d+(?:$|[-_ ])|switch/.test(n))return 'Switch';if(/srv|server|proxmox|hypervisor|domain controller|^dc\d/.test(n))return 'Server';if(/laptop/.test(n))return 'Laptop';if(/firewall/.test(n))return 'Firewall';return 'PC'}
function lanRegistry(){const d=chartData();return d.subnets;}
function lanNextSlot(){const used=new Set(lanRegistry().map(lanSlot));let n=1;while(used.has(n))n++;return n}
function lanCreate(slot=lanNextSlot(),name='',cidr=''){const s={id:chartId(),slot,name:name||'LAN '+slot,cidr,color:TOPO_PALETTE[(slot-1)%TOPO_PALETTE.length],gateway:'',notes:'',sshEntries:[]};lanRegistry().push(s);return s}
function lanChoices(){const list=lanRegistry(),max=Math.max(2,...list.map(lanSlot));return [...Array(Math.max(3,max+1))].map((_,i)=>({slot:i+1,s:list.find(x=>lanSlot(x)===i+1)})).map(x=>({...x,name:x.s?.name||'LAN '+x.slot,color:lanColor(x.s,x.slot-1)}))}
function lanNormalizePrefix(p){p=String(p||'').trim();if(!p)return '';if(p.includes('.')){try{const bits=parseIPv4(p).toString(2).padStart(32,'0');if(/^1*0*$/.test(bits))return '/'+bits.replace(/0/g,'').length}catch{}return p}return /^\d+$/.test(p)?'/'+p:p}
function lanPrefix(e,s){return lanNormalizePrefix(e.prefix||((e.ip||'').includes('/')?e.ip.split('/')[1]:s.cidr?.split('/')[1]||''))}
function lanGateway(e,s){return e.gateway===undefined||e.gateway===null?(s.gateway||'').split(/[,;\s]+/)[0]||'':e.gateway}
function lanFindSubnet(ip,list=lanRegistry()){if(!ip||/^dhcp$/i.test(ip))return null;const addr=ip.split('/')[0];try{const v6=addr.includes(':'),n=v6?parse6(addr):parseIPv4(addr);return list.filter(s=>{try{if(v6){const c=cidr6(s.cidr),shift=BigInt(128-c.p);return (n>>shift)===(c.ip>>shift)}const c=ipv4cidr(s.cidr);return n>=c.net&&n<c.net+c.size}catch{return false}}).sort((a,b)=>+b.cidr.split('/')[1]-+a.cidr.split('/')[1])[0]||null}catch{return null}}
function lanMigration(target=state,topology=topo){const data=target.networkChart||(target.networkChart={subnets:[],devices:[],entries:[],counter:0});if(!Array.isArray(data.subnets))data.subnets=[];if(!Array.isArray(data.devices))data.devices=[];if(!Array.isArray(data.entries))data.entries=[];
 const list=data.subnets,slots=new Set();for(const [i,s] of list.entries()){const z=(topology.zones||[]).find(z=>z.lanId===s.id||z.name===s.name||(s.cidr&&z.network===s.cidr));const preferred=TOPO_PALETTE.indexOf(z?.color)+1;let n=lanSlot(s)||preferred||i+1;while(slots.has(n))n++;slots.add(n);s.slot=n;s.color=/^#[0-9a-f]{6}$/i.test(s.color||'')?s.color:lanColor({color:z?.color,slot:n},i);s.name||='LAN '+n;s.cidr||='';}
 const make=(name,cidr='',color='',id='')=>{let s=list.find(x=>x.name===name&&(!cidr||!x.cidr||x.cidr===cidr));if(!s&&cidr){const matches=list.filter(x=>x.cidr===cidr);if(matches.length===1)s=matches[0]}if(s){if(!s.cidr&&cidr)s.cidr=cidr;return s;}let n=Number(/^LAN\s+(\d+)$/i.exec(name||'')?.[1])||TOPO_PALETTE.indexOf(color)+1||1;if(slots.has(n)){n=1;while(slots.has(n))n++;}slots.add(n);s={id:id||'migrated-lan-'+n,slot:n,name:name||'LAN '+n,cidr,color:color||lanColor(null,n-1),gateway:'',notes:'',sshEntries:[]};list.push(s);return s};
 for(const z of topology.zones||[]){let s=list.find(x=>x.id===z.lanId);if(!s){s=make(z.name,z.network,z.color,'zone-lan-'+z.id);z.lanId=s.id}z.name=s.name;z.network=s.cidr;z.color=s.color;}
 if(!target.lanMigrationV1){for(const kind of ['vlsmInventory','flsmInventory','ipRows']){let current=null;for(const [i,r] of (Array.isArray(target[kind])?target[kind]:[]).entries()){if(!Array.isArray(r)||!r.some(x=>String(x||'').trim()))continue;const [raw,port,ip,mask,vlan,gateway,role,notes]=Array.from({length:8},(_,j)=>String(r[j]||'').trim());const name=raw.replace(/^_+|_+$/g,'').trim();if(!name)continue;const prefix=lanNormalizePrefix(mask);let network='';try{if(ip&&prefix.startsWith('/'))network=chartSubnetInfo(ip.split('/')[0]+prefix).cidr}catch{}if(/^_/.test(raw)&&network){current=make(name,network);continue}const s=current||lanFindSubnet(ip,list)||make(vlan?'VLAN '+vlan:network||'Unassigned',network);if(vlan&&!s.vlan)s.vlan=vlan;const existing=data.devices.find(x=>x.name===name);const d=existing||{id:'migrated-device-'+kind+'-'+i,name,type:lanInferType(name,role)};if(!existing)data.devices.push(d);let migrated=data.entries.find(e=>e.device===d.id&&e.subnet===s.id&&e.ip===ip&&String(e.port||'')===port);if(!migrated){migrated={id:'migrated-entry-'+kind+'-'+i,device:d.id,subnet:s.id,ip,port,prefix,gateway,role,notes,vlan};data.entries.push(migrated)}else for(const [k,v] of Object.entries({prefix,gateway,role,notes,vlan}))if(!migrated[k]&&v)migrated[k]=v;if(/^ja$|^yes$/i.test(gateway)){s.gateway=ip;const row=data.entries.find(e=>e.device===d.id&&e.subnet===s.id&&e.ip===ip);if(row)row.gateway=''}else if(gateway&&!s.gateway)s.gateway=gateway;}}
 for(const d of data.devices){if(d.topoId)continue;const matches=(topology.devices||[]).filter(td=>td.name===d.name&&td.type!=='Node');if(matches.length===1&&!data.devices.some(x=>x.topoId===matches[0].id))d.topoId=matches[0].id;}target.lanMigrationV1=true;}
 const pages=target.notes?.pages;if(Array.isArray(pages)){for(const p of pages){p.stickies=[];const box=document.createElement('div');box.innerHTML=p.html||'';box.querySelectorAll('.notes-sticky,.notes-anchor,.notes-drawing-box,[data-shape=box]').forEach(n=>n.remove());p.html=box.innerHTML;}}
 topology.notes=(topology.notes||[]).filter(n=>n.type!=='sticky');
 return data;
}
function lanSyncZones(){for(const z of topo.zones){const s=lanRegistry().find(x=>x.id===z.lanId);if(s){z.name=s.name;z.network=s.cidr;z.color=s.color}}}
function lanPersist(){lanSyncZones();unifiedSyncTopology();chartSave();topoSave()}
function lanSummary(s){const vlan=s.vlan?[['VLAN',s.vlan]]:[];try{const c=chartSubnetInfo(s.cidr);if(c.ipv6)return [['Network',c.cidr],['Prefix','/'+c.prefix],['Addresses',c.size.toString()],['Gateway',s.gateway||'—'],...vlan];const [a,b,n]=usable(c.net,c.p,c.size);return [['Network',c.cidr],['Subnet mask',ip4(c.mask)],['Usable range',a+' – '+b],['Usable hosts',String(n)],['Broadcast',c.p>=31?'—':ip4(c.net+c.size-1)],['Gateway',s.gateway||'—'],...vlan]}catch{return [['Network',s.cidr||'Unconfigured'],['Gateway',s.gateway||'—'],...vlan]}}
function lanRows(s){return chartData().entries.filter(e=>e.subnet===s.id)}
function lanRowValues(e,s){const d=chartDevice(e);return [d.name,e.ip||'',lanPrefix(e,s),lanGateway(e,s),d.type,e.notes||'']}
function lanRenderList(){const list=$('lan-list');if(!list)return;list.innerHTML=lanChoices().filter(x=>x.s).map(({slot,s,name,color})=>`<button class="lan-choice ${s?.id===lanSelected?'chosen':''}" style="--lan-color:${color}" data-slot="${slot}" ${s?`data-lan="${esc(s.id)}"`:''}><span class="lan-swatch"></span><span><b>${esc(name)}</b><small>${esc(s?.cidr||'Unconfigured')}</small></span><small>${s?lanRows(s).length:''}</small></button>`).join('');list.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(lanInline&&!lanFinishInline(true))return;let s=lanRegistry().find(x=>x.id===b.dataset.lan);if(!s)return;lanSelected=s.id;lanSshOpen=false;renderNetworkChart()})}
function lanSignature(st,id){const c=st?.networkChart;return JSON.stringify([c?.subnets?.find(s=>s.id===id),c?.entries?.filter(e=>e.subnet===id),c?.devices?.filter(d=>c.entries?.some(e=>e.subnet===id&&e.device===d.id))])}
function lanRemoteRefresh(old,next){if(!$('lan-list'))return;if(JSON.stringify(old.networkChart)!==JSON.stringify(next.networkChart))lanRenderList();if(lanSignature(old,lanSelected)!==lanSignature(next,lanSelected)){if(lanInline)return;const detail=$('lan-detail');if(detail){const scroll=detail.scrollTop,search=$('lan-search')?.value||'',focus=document.activeElement?.id==='lan-search';lanRenderDetail();detail.scrollTop=scroll;if($('lan-search')){$('lan-search').value=search;$('lan-search').dispatchEvent(new Event('input'));if(focus)$('lan-search').focus({preventScroll:true})}}}}
function renderNetworkChart(){if(lanInline&&!lanFinishInline(true,false))return;lanMigration();const scope=window.DevDenCollab?.sshStorageKey?.()||toolkitStorageKey('solo');if(scope!==lanScope){lanScope=scope;lanSelected=null;lanSshOpen=false}if(!lanRegistry().some(s=>s.id===lanSelected))lanSelected=lanRegistry()[0]?.id||null;title('LAN (IP PLAN)');content.insertAdjacentHTML('beforeend',`<div class="lan-toolbar"><span>Networks, IP assignments and documentation</span><button id="lan-add" class="primary">+ Add LAN</button><button id="lan-validate">Validate</button><button id="lan-export" hidden>Export Excel</button></div><div class="lan-workspace"><aside class="lan-list-panel"><h3>Networks</h3><div id="lan-list"></div></aside><section id="lan-detail"></section></div>`);$('lan-add').onclick=()=>{if(!lanInline||lanFinishInline(true))lanEdit(null)};$('lan-validate').onclick=()=>navigate('audit');$('lan-export').onclick=()=>{const sections=lanRegistry().map(s=>({name:s.name+' · '+s.cidr,rows:[LAN_HEADERS,...lanRows(s).map(e=>lanRowValues(e,s))]}));if(sections.length)exportStyledExcel('LAN-documentation.xlsx',sections)};lanRenderList();lanRenderDetail()}
function lanRenderDetail(){const detail=$('lan-detail');if(!detail)return;const s=lanRegistry().find(x=>x.id===lanSelected);if(!s){detail.innerHTML='<div class="lan-empty">Select a LAN or create a network to begin.</div>';return}const priorSearch=$('lan-search')?.value||'';const rows=lanRows(s);detail.innerHTML=`<div class="lan-document" style="--lan-color:${lanColor(s)}"><header class="lan-document-head"><div class="lan-heading"><span class="lan-swatch"></span><h2>${esc(s.name)}</h2><button id="lan-edit">Edit</button><button id="lan-duplicate">Duplicate</button><button id="lan-remove">Delete</button></div><div class="lan-metrics">${lanSummary(s).map(([k,v])=>`<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>${s.notes?`<p>${esc(s.notes)}</p>`:''}</header><div class="lan-document-body"><div class="lan-device-toolbar"><b>Devices (${rows.length})</b><span id="lan-inline-status" role="status" class="lan-inline-status">Double-click a cell to edit</span><button id="lan-add-device" class="primary">+ Add device</button><input id="lan-search" type="search" placeholder="Find device / IP"></div><div class="table-wrap lan-table"><table><thead><tr>${LAN_HEADERS.map(h=>'<th>'+h+'</th>').join('')}<th></th></tr></thead><tbody>${rows.map((e,i)=>{const d=chartDevice(e),v=lanRowValues(e,s);return `<tr data-entry="${esc(e.id)}"><td data-lan-field="name" tabindex="0"><span class="lan-device-icon">${topoIcon(d.type)}</span>${esc(v[0])}</td>${v.slice(1).map((x,i)=>'<td data-lan-field="'+['ip','prefix','gateway','type','notes'][i]+'" tabindex="0">'+esc(x)+'</td>').join('')}<td class="lan-row-actions"><span class="lan-order-buttons"><button type="button" data-lan-move="-1" aria-label="Move ${esc(d.name)} up" title="Move up" ${i===0?'disabled':''}>↑</button><button type="button" data-lan-move="1" aria-label="Move ${esc(d.name)} down" title="Move down" ${i===rows.length-1?'disabled':''}>↓</button></span><button type="button" class="lan-row-topology" title="Show in topology" aria-label="Show ${esc(d.name)} in topology">↗</button><button class="lan-row-edit" title="Edit device">Edit</button></td></tr>`}).join('')}</tbody></table></div><details id="lan-ssh" ${lanSshOpen?'open':''}><summary>SSH <small>${(s.sshEntries||[]).length} entries</small></summary><div class="chart-ssh-entries"></div><button class="chart-add-ssh">+ Add SSH login</button><small>SSH credentials are local to this browser; never sent to collaborators.</small></details></div></div>`;$('lan-edit').onclick=()=>{if(!lanInline||lanFinishInline(true))lanEdit(s.id)};$('lan-duplicate').onclick=()=>{if(lanInline&&!lanFinishInline(true))return;const source=lanRegistry().find(x=>x.id===s.id);if(!source)return;const fresh=lanCreate();fresh.notes=source.notes||'';lanSelected=fresh.id;lanPersist();lanEdit(fresh.id);};$('lan-remove').onclick=()=>{if(lanInline&&!lanFinishInline(true))return;lanDelete50(s.id)};$('lan-add-device').onclick=()=>{if(!lanInline||lanFinishInline(true))lanEntryEdit(null,s.id)};detail.querySelectorAll('[data-lan-move]').forEach(b=>b.onclick=()=>lanMoveEntry(b.closest('tr').dataset.entry,Number(b.dataset.lanMove)));detail.querySelectorAll('.lan-row-topology').forEach(b=>b.onclick=()=>lanShowTopology(b.closest('tr').dataset.entry));detail.querySelectorAll('.lan-row-edit').forEach(b=>b.onclick=()=>{if(!lanInline||lanFinishInline(true))lanEntryEdit(b.closest('tr').dataset.entry,s.id)});detail.querySelectorAll('[data-lan-field]').forEach(cell=>{cell.ondblclick=()=>lanStartInline(cell);cell.onkeydown=e=>{if(e.key==='F2'||e.key==='Enter'){e.preventDefault();lanStartInline(cell)}}});$('lan-search').oninput=e=>{const q=e.target.value.toLowerCase();detail.querySelectorAll('tbody tr').forEach(tr=>tr.hidden=!tr.textContent.toLowerCase().includes(q))};if(priorSearch){$('lan-search').value=priorSearch;$('lan-search').dispatchEvent(new Event('input'))}$('lan-ssh').ontoggle=()=>{lanSshOpen=$('lan-ssh')?.open||false};lanRenderSSH(s);if(typeof smartEnhanceLAN==='function')smartEnhanceLAN()}
function lanPatch(current,base,patch){const eq=(a,b,k)=>a===b||(a&&b&&typeof a==='object'&&typeof b==='object'&&JSON.stringify(a)===JSON.stringify(b))||(k!=='gateway'&&((a==null&&b==='')||(b==null&&a==='')));for(const k of Object.keys(patch)){if(eq(patch[k],base[k],k))continue;if(!eq(current[k],base[k],k)&&!eq(current[k],patch[k],k))throw Error('A collaborator changed '+k+'. Reopen the editor to review their change.')}for(const k of Object.keys(patch))if(!eq(patch[k],base[k],k)){if(patch[k]===undefined)delete current[k];else current[k]=patch[k]}}
function lanEdit(id){const base=structuredClone(lanRegistry().find(s=>s.id===id)||{});const slot=base.slot||lanNextSlot();const dlg=chartDialog(id?'Edit LAN':'Add LAN',`<div class="chart-form-grid">${chartField('Name','name',base.name||'LAN '+slot)}<label>Network / CIDR<input name="cidr" value="${esc(base.cidr||'')}" placeholder="192.168.10.0/24"></label>${chartField('Gateway(s), comma separated','gateway',base.gateway||'')}${chartField('VLAN (optional)','vlan',base.vlan||'')}${chartField('LAN color','color',lanColor(base,slot-1),'color')}</div><label>Notes<textarea name="notes">${esc(base.notes||'')}</textarea></label>`,f=>{const raw=String(f.get('cidr')).trim();const patch={name:String(f.get('name')).trim(),cidr:raw?chartSubnetInfo(raw).cidr:'',gateway:String(f.get('gateway')).trim(),vlan:String(f.get('vlan')).trim(),color:String(f.get('color')),notes:String(f.get('notes')).trim()};if(!patch.name)throw Error('Enter a LAN name');if(patch.gateway!==base.gateway)lanCheckGateway(patch.gateway);let s=lanRegistry().find(x=>x.id===id);if(id&&!s)throw Error('LAN removed by collaborator');if(!s){s=lanCreate(lanRegistry().some(x=>x.slot===slot)?lanNextSlot():slot);Object.assign(s,patch)}else {if(patch.cidr!==base.cidr&&!desktopConfirmSubnet(s,patch.cidr))throw Error('Network change not applied. Review the impact or cancel.');lanPatch(s,base,patch)}lanSelected=s.id;lanPersist()});if(id)desktopSubnetPreview(dlg,id,base.cidr)}
function lanEntryEdit(id,subnetId){
 const data=chartData(),base=structuredClone(data.entries.find(e=>e.id===id)||{}),dev=structuredClone(data.devices.find(d=>d.id===base.device)||{}),s=lanRegistry().find(x=>x.id===subnetId);if(!s)return;
 const customText=(base.fields||[]).map(f=>(f.name||'')+'='+String(f.value||'')).join('\n');
 const dlg=chartDialog(id?'Edit device':'Add device',`<div class="chart-form-grid">${!id?`<label>Existing device (optional)<select name="existing"><option value="">+ New device</option>${data.devices.map(d=>`<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}</select></label>`:''}${chartField('Device name','name',dev.name||'')}${chartField('IP address or DHCP','ip',base.ip||'')}<label>Type<select name="type">${[...new Set([...(dev.type?[dev.type]:[]),...TOPO_TYPES])].map(t=>`<option ${t===(dev.type||'PC')?'selected':''}>${esc(t)}</option>`).join('')}</select></label></div><details class="chart-extra-options"><summary>Advanced · interfaces, address overrides and links</summary><div class="chart-form-grid">${chartField('Interface / port','port',base.port||'')}${chartField('Port description','description',base.description||'')}${chartField('Prefix (blank = LAN)','prefix',base.prefix||'')}${chartField('Gateway (blank = LAN, - = none)','gateway',base.gateway===undefined?'':base.gateway||'-')}<label>Network<select name="subnet">${lanRegistry().map(x=>`<option value="${esc(x.id)}" ${x.id===subnetId?'selected':''}>${esc(x.name)} · ${esc(x.cidr)}</option>`).join('')}</select></label><label>Link topology device<select name="topoId"><option value="">Automatic topology</option>${topo.devices.filter(d=>d.type!=='Node').map(d=>`<option value="${esc(d.id)}" ${d.id===dev.topoId?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label></div></details><label>Notes<textarea name="notes" rows="2">${esc(base.notes||'')}</textarea></label><details class="chart-extra-options"><summary>More device / interface details</summary><div class="chart-form-grid">${chartField('DNS','dns',base.dns||'')}${chartField('Role','role',base.role||'')}${chartField('VLAN','vlan',base.vlan||'')}${chartField('IPv6 / other IP','otherIp',base.otherIp||'')}<label>Connected to<select name="connectedTo"><option value="">Not specified</option>${data.entries.filter(e=>e.id!==id).map(e=>`<option value="${esc(e.id)}" ${base.connectedTo===e.id?'selected':''}>${esc(chartLabel(e))}</option>`).join('')}</select></label>${chartField('Peer port','peerPort',base.peerPort||'')}</div><label>Custom fields (name=value, one per line)<textarea name="customFields">${esc(customText)}</textarea></label></details>`,f=>{
  const live=chartData(),targetId=String(f.get('subnet'));if(!lanRegistry().some(x=>x.id===targetId))throw Error('LAN removed by collaborator');
  const ip=String(f.get('ip')).trim();lanCheckIP(ip);const rawPrefix=String(f.get('prefix')).trim();lanCheckPrefix(rawPrefix,ip);const gateway=String(f.get('gateway')).trim();if(gateway&&gateway!=='-'&&gateway!==base.gateway)lanCheckGateway(gateway);
  const patch={subnet:targetId,ip,prefix:lanNormalizePrefix(rawPrefix),gateway:gateway==='-'?'':gateway||undefined,port:String(f.get('port')).trim(),description:String(f.get('description')||'').trim(),notes:String(f.get('notes')).trim()};
  for(const key of ['dns','role','vlan','otherIp','connectedTo','peerPort'])patch[key]=String(f.get(key)||'').trim();
  if(patch.connectedTo&&!live.entries.some(e=>e.id===patch.connectedTo))throw Error('Connected interface was removed');
  const custom=String(f.get('customFields')||'');if(custom!==customText)patch.fields=custom.split('\n').filter(Boolean).map(line=>{const sep=line.indexOf('=');return {name:sep<0?line:line.slice(0,sep),value:sep<0?'':line.slice(sep+1)}});
  const devicePatch={name:String(f.get('name')).trim(),type:String(f.get('type')),topoId:String(f.get('topoId'))};if(!devicePatch.name)throw Error('Enter device name');
  if(devicePatch.topoId&&!topo.devices.some(x=>x.id===devicePatch.topoId&&x.type!=='Node'))throw Error('Topology device was removed');let e=live.entries.find(x=>x.id===id),d=live.devices.find(x=>x.id===base.device);if(id&&(!e||!d))throw Error('Device removed by collaborator');
  if(!e){const selected=String(f.get('existing')||'');d=selected?live.devices.find(x=>x.id===selected):live.devices.find(x=>devicePatch.topoId&&x.topoId===devicePatch.topoId);if(selected&&!d)throw Error('Selected device removed by collaborator');if(d){if(selected&&d.name!==devicePatch.name)throw Error('Use Edit on an existing row to rename the device');if(devicePatch.topoId&&d.topoId!==devicePatch.topoId)throw Error('Use Edit on an existing row to change the topology link');}else{d={id:chartId(),...devicePatch};live.devices.push(d)}e={id:chartId(),device:d.id,...patch};live.entries.push(e)}else{
   if(devicePatch.topoId&&live.devices.some(x=>x.id!==d.id&&x.topoId===devicePatch.topoId))throw Error('Topology device is already linked to a different documented device');
   if(devicePatch.topoId&&!topo.devices.some(x=>x.id===devicePatch.topoId))throw Error('Topology device was removed');const dc={...d},ec={...e};lanPatch(dc,dev,devicePatch);lanPatch(ec,base,patch);Object.assign(d,dc);for(const k of Object.keys(e))if(!Object.hasOwn(ec,k))delete e[k];Object.assign(e,ec);
  }
  delete d.autoTopologyHidden;if(base.port&&!patch.port){const node=topo.devices.find(n=>n.id===d.topoId);if(node)node.planPorts=true}lanSyncDeviceToTopo(d);lanSelected=targetId;lanPersist();
 });
 const nameInput=dlg.querySelector('[name=name]'),typeInput=dlg.querySelector('[name=type]');if(!id){let manualType=false;typeInput.addEventListener('change',()=>manualType=true);nameInput.addEventListener('input',()=>{if(!manualType)typeInput.value=lanInferType(nameInput.value,'')});}const pick=dlg.querySelector('[name=topoId]'),existing=dlg.querySelector('[name=existing]');pick.onchange=()=>{const d=topo.devices.find(x=>x.id===pick.value);if(!d)return;const form=pick.form;form.elements.name.value=d.name;form.elements.type.value=d.type;if(!lanLinkedDevice(d.id)||!lanDeviceRows(lanLinkedDevice(d.id).id).length){if(!form.elements.ip.value&&!String(d.ip||'').includes(','))form.elements.ip.value=d.ip||'';if(!form.elements.port.value&&!String(d.ports||'').includes(','))form.elements.port.value=d.ports||''}};if(existing)existing.onchange=()=>{const d=chartData().devices.find(x=>x.id===existing.value);if(!d)return;const form=existing.form;form.elements.name.value=d.name;form.elements.type.value=d.type;form.elements.topoId.value=d.topoId||''};
 if(!id)smartIPAssist(dlg,s);if(id){const b=dlg.querySelector('#chart-dialog-delete');b.hidden=false;b.onclick=()=>{if(!confirm('Remove this IP assignment? '+desktopAssignmentImpact(id)))return;const live=chartData();const e=live.entries.find(e=>e.id===id);if(e)desktopTrash('assignment',{entry:structuredClone(e),device:structuredClone(live.devices.find(d=>d.id===e.device))});live.entries=live.entries.filter(e=>e.id!==id);for(const other of live.entries)if(other.connectedTo===id)other.connectedTo='';if(e){const d=live.devices.find(d=>d.id===e.device);if(d)lanSyncDeviceToTopo(d)}lanPersist();dlg.close();renderNetworkChart()}}
}
function lanCheckIP(ip){if(!ip||/^dhcp$/i.test(ip))return;const addr=ip.split('/')[0];if(addr.includes(':'))parse6(addr);else parseIPv4(addr);if(ip.includes('/'))chartSubnetInfo(ip)}
function lanCheckPrefix(raw,ip=''){if(!raw)return;const p=lanNormalizePrefix(raw);if(!/^\/\d+$/.test(p)||+p.slice(1)>(ip.includes(':')?128:32))throw Error('Enter a valid prefix or subnet mask')}
function lanLinkedDevice(nodeId){return chartData().devices.find(d=>d.topoId===nodeId)||null}
function lanDeviceRows(deviceId){return chartData().entries.filter(e=>e.device===deviceId)}
function lanProjectionRows(deviceId){return lanDeviceRows(deviceId).slice().sort((a,b)=>String(a.port||'').localeCompare(String(b.port||''),undefined,{numeric:true})||String(a.subnet).localeCompare(String(b.subnet))||String(a.id).localeCompare(String(b.id)))}
function lanProjectDevice(d,td,rows=lanProjectionRows(d.id),set=(o,k,v)=>{o[k]=v}){
 if(!d||!td||!rows.length)return;
 set(td,'name',d.name);set(td,'type',d.type||'PC');
 set(td,'ip',rows.map(e=>e.ip).filter(Boolean).join(', '));
 const ports=[...new Set(rows.map(e=>e.port).filter(Boolean))].join(', ');
 if(ports||td.planPorts){if(!td.planPorts&&td.ports&&td.ports!==ports&&!td.legacyPorts)set(td,'legacyPorts',td.ports);set(td,'ports',ports);set(td,'planPorts',true)}
}
function lanDropZone(node){
 const c=chartData(),inside=topo.zones.filter(z=>c.subnets.some(s=>s.id===z.lanId)&&node.x>z.x&&node.x<z.x+z.w&&node.y>z.y&&node.y<z.y+z.h);
 if(!inside.length)return null;
 inside.sort((a,b)=>a.w*a.h-b.w*b.h||String(a.id).localeCompare(String(b.id)));
 const smallest=inside[0];
 // Prefer the innermost nested zone. Do not guess between partly overlapping LANs.
 if(inside.some(z=>z.lanId!==smallest.lanId&&!(smallest.x>=z.x&&smallest.y>=z.y&&smallest.x+smallest.w<=z.x+z.w&&smallest.y+smallest.h<=z.y+z.h&&smallest.w*smallest.h<z.w*z.h)))return null;
 return smallest;
}
function lanDropAllowed(node,zone=null){
 return !!node&&node.type!=='Node'&&!node.locked&&window.DevDenCollab?.canEditRef?.({kind:'device',id:node.id})!==false&&(!zone||window.DevDenCollab?.canEditRef?.({kind:'zone',id:zone.id})!==false);
}
function lanConnectionPort(value){
 const v=String(value||'').trim();
 return /^(?:(?:gigabitethernet|fastethernet|tengigabitethernet|ethernet|gi|fa|te|eth|serial|se|vlan|loopback|lo|port-channel|po)\s*\d+(?:\/\d+)*(?:\.\d+)?|(?:port|eth)\s*\d+)$/i.test(v)?v:'';
}
function lanPortKey(value){return String(value||'').toLowerCase().replace(/\s/g,'').replace(/^tengigabitethernet/,'te').replace(/^gigabitethernet/,'gi').replace(/^fastethernet/,'fa').replace(/^ethernet/,'eth').replace(/^serial/,'se').replace(/^loopback/,'lo').replace(/^port-channel/,'po')}
function lanConnectionHint(node){
 const c=chartData(),nodes=new Map(topo.devices.map(n=>[n.id,n])),found=[],visited=new Set([node.id]),queue=[{id:node.id,port:''}];
 for(let i=0;i<queue.length;i++){
  const cur=queue[i];
  for(const link of topo.links){
   if(link.a!==cur.id&&link.b!==cur.id)continue;
   const side=link.a===cur.id?'a':'b',other=side==='a'?'b':'a',peer=nodes.get(link[other]);
   if(!peer||peer.id===node.id)continue;
   const local=cur.id===node.id?lanConnectionPort(link.physical?.[side]):cur.port;
   if(peer.type==='Node'){if(!visited.has(peer.id)){visited.add(peer.id);queue.push({id:peer.id,port:local})}continue}
   const d=c.devices.find(x=>x.topoId===peer.id)||c.devices.find(x=>x.id===peer.autoDeviceId);
   if(!d)continue;
   const rows=c.entries.filter(e=>e.device===d.id&&c.subnets.some(s=>s.id===e.subnet));
   const remote=lanConnectionPort(link.physical?.[other]),matching=remote?rows.filter(e=>lanPortKey(e.port)===lanPortKey(remote)):[];
   for(const e of matching.length?matching:rows)found.push({entry:e,local,remote});
  }
 }
 const lands=[...new Set(found.map(x=>x.entry.subnet))];
 if(lands.length>1)return {ambiguous:true};
 if(!lands.length)return null;
 const matches=[...new Map(found.map(x=>[x.entry.id,x])).values()],ports=[...new Set(found.map(x=>x.local).filter(Boolean))];
 return {subnet:lands[0],entry:matches.length===1?matches[0].entry:null,port:ports.length===1?ports[0]:'',peerPort:matches.length===1?(matches[0].remote||matches[0].entry.port||''):''};
}
function lanAutoTarget(node,fallbackZone=null){
 if(!lanDropAllowed(node))return null;
 const c=chartData(),d=c.devices.find(x=>x.topoId===node.id)||c.devices.find(x=>x.id===node.autoDeviceId&&(!x.topoId||x.topoId===node.id||!topo.devices.some(n=>n.id===x.topoId)));
 // Explicit IP-plan assignments always take priority over drawing position or wiring guesses.
 if(d&&c.entries.some(e=>e.device===d.id))return null;
 const hint=lanConnectionHint(node);if(hint?.ambiguous)return null;
 const subnet=c.subnets.find(s=>s.id===(hint?.subnet||fallbackZone?.lanId));
 if(!subnet)return null;
 const zone=topo.zones.find(z=>z.lanId===subnet.id)||null;
 if(!lanDropAllowed(node,zone)||String(node.ip||'').includes(','))return null;
 return {subnet,zone,hint,d};
}
function lanAttachDroppedDevice(node,fallbackZone=null,manualDrop=true){
 const target=lanAutoTarget(node,fallbackZone);
 if(!target)return false;
 const c=chartData(),{subnet,hint}=target;let d=target.d;
 const deviceId=d?.id||'drop-device-'+encodeURIComponent(node.id),entryId='drop-entry-'+encodeURIComponent(JSON.stringify([deviceId,subnet.id]));
 if(c.entries.some(e=>e.id===entryId)||(!d&&c.devices.some(x=>x.id===deviceId)))return false;
 if(!d){d={id:deviceId,name:node.name,type:node.type||'PC',topoId:node.id,autoAssignedFromTopology:true};c.devices.push(d)}
 d.topoId=node.id;delete d.autoTopologyHidden;
 const ip=String(node.ip||''),port=!String(node.ports||'').includes(',')?String(node.ports||''):'';
 const entry={id:entryId,device:d.id,subnet:subnet.id,ip,port:port||hint?.port||'',notes:'',autoAssignedFromTopology:true};
 if(hint?.entry){entry.connectedTo=hint.entry.id;entry.peerPort=hint.peerPort}
 c.entries.push(entry);node.autoLanId=subnet.id;
 if(manualDrop&&node.autoDeviceId)node.manualPosition=true;
 lanProjectDevice(d,node);
 return true;
}
function lanDropTargets(moving){
 if(!Array.isArray(moving)||!moving.length||moving.some(m=>m.kind!=='device'))return [];
 return moving.flatMap(m=>{const node=topo.devices.find(n=>n.id===m.item.id);if(!node||node.x===m.x&&node.y===m.y)return [];const zone=lanDropZone(node);return zone&&lanDropAllowed(node)?[{node,zone}]:[]});
}
function lanPaintDropTargets(moving){
 const board=$('topo-board');if(!board)return;
 const ids=new Set(lanDropTargets(moving).map(t=>lanAutoTarget(t.node,t.zone)?.zone?.id).filter(Boolean));
 for(const el of board.querySelectorAll('[data-zone]'))el.classList.toggle('lan-drop-target',ids.has(el.dataset.zone));
}
function lanCommitTopologyDrops(moving){
 let changed=false;
 // A connected blank device can inherit a known LAN from a different selected
 // device that was assigned in this same drop, regardless of iteration order.
 const targets=lanDropTargets(moving);
 // Defer unassigned peers while a directly connected selected peer still has a known LAN.
 for(const {node,zone} of targets)if(lanConnectionHint(node)?.subnet&&lanAttachDroppedDevice(node,zone))changed=true;
 for(const {node,zone} of targets)if(lanAttachDroppedDevice(node,zone))changed=true;
 for(const {node} of targets)if(node.autoDeviceId&&!node.manualPosition){node.manualPosition=true;changed=true}
 if(changed)chartSave();
 return changed;
}
function lanOnTopologyConnection(a,b){
 const connected=new Set([a,b]),queue=[a,b];let changed=false;
 for(let i=0;i<queue.length;i++){const node=topo.devices.find(x=>x.id===queue[i]);if(node?.type!=='Node')continue;for(const l of topo.links){const next=l.a===node.id?l.b:l.b===node.id?l.a:null;if(next&&!connected.has(next)){connected.add(next);queue.push(next)}}}
 for(const id of connected){const n=topo.devices.find(x=>x.id===id);if(n&&lanAttachDroppedDevice(n,null,false))changed=true}
 if(changed)chartSave();return changed;
}
function lanSyncDeviceToTopo(d){const td=topo.devices.find(x=>x.id===d.topoId);if(td)lanProjectDevice(d,td)}
function lanCheckGateway(value){for(const g of String(value||'').split(/[,;\s]+/).filter(Boolean)){if(g.includes('/'))throw Error('Gateway must be an IP address without a prefix');if(g.includes(':'))parse6(g);else parseIPv4(g)}}
function lanMoveEntry(id,delta){
 if(lanInline&&!lanFinishInline(true,false))return false;
 const entries=chartData().entries,entry=entries.find(e=>e.id===id);if(!entry||![-1,1].includes(delta))return false;
 const rows=entries.filter(e=>e.subnet===entry.subnet),i=rows.indexOf(entry),other=rows[i+delta];if(!other)return false;
 const a=entries.indexOf(entry),b=entries.indexOf(other);[entries[a],entries[b]]=[entries[b],entries[a]];
 chartSave();lanRenderDetail();const row=$('lan-detail')?.querySelector('[data-entry="'+CSS.escape(id)+'"]');const button=row?.querySelector('[data-lan-move="'+delta+'"]:not(:disabled)')||row?.querySelector('[data-lan-move]:not(:disabled)');button?.focus({preventScroll:true});return true;
}
function lanShowTopology(id){
 if(lanInline&&!lanFinishInline(true))return;
 const entry=chartData().entries.find(e=>e.id===id),d=entry&&chartDevice(entry);
 if(!d?.id)return;
 const subnet=lanRegistry().find(s=>s.id===entry.subnet);if(d.autoTopologyHidden||subnet?.autoTopologyHidden){delete d.autoTopologyHidden;if(subnet)delete subnet.autoTopologyHidden;lanPersist()}
 navigate('topology');if(active!=='topology')return;
 const n=topo.devices.find(n=>n.id===d.topoId);if(n){topoSelect('device',n.id);topoCenterOn(n.x,n.y)}
}
function lanOpenTopologyIPPlan(){
 const ref=topoSelection.length===1&&topoSelection[0];if(!ref)return;
 const linked=ref.kind==='device'&&lanLinkedDevice(ref.id);
 if(linked){const rows=lanDeviceRows(linked.id);if(!rows.length){lanAssignTopology();return}
  const jump=id=>{const e=chartData().entries.find(e=>e.id===id);if(!e)return;lanSelected=e.subnet;navigate('chart');if(active!=='chart')return;lanSelected=e.subnet;lanRenderList();lanRenderDetail();const tr=$('lan-detail')?.querySelector('[data-entry="'+CSS.escape(id)+'"]');tr?.scrollIntoView({block:'nearest'});tr?.querySelector('[data-lan-field="name"]')?.focus({preventScroll:true})};
  if(rows.length===1){jump(rows[0].id);return}
  chartDialog('Open IP Plan', '<label>Interface<select name="entry">'+rows.map(e=>'<option value="'+esc(e.id)+'">'+esc(chartLabel(e)+(e.ip?' · '+e.ip:''))+'</option>').join('')+'</select></label>',f=>{const id=String(f.get('entry'));queueMicrotask(()=>jump(id))});return;
 }
 if(ref.kind==='device'){const node=topo.devices.find(n=>n.id===ref.id);if(node)smartLinkNode(node);return}
 if(ref.kind==='zone'){const z=topo.zones.find(z=>z.id===ref.id);if(!z?.lanId)return;lanSelected=z.lanId;navigate('chart');if(active==='chart'){lanSelected=z.lanId;lanRenderList();lanRenderDetail()}}
}
function lanStartInline(cell){if(lanInline){if(lanInline.cell===cell)return;if(!lanFinishInline(true,false))return;}const id=cell.closest('tr')?.dataset.entry,e=chartData().entries.find(e=>e.id===id);if(!e)return;const d=chartDevice(e),field=cell.dataset.lanField,deviceField=['name','type'].includes(field),record=deviceField?d:e,base=record[field];const input=document.createElement(field==='type'?'select':'input');input.className='lan-inline-input';if(field==='type'){for(const t of new Set([d.type,...TOPO_TYPES]))if(t)input.add(new Option(t,t));input.value=d.type}else{input.value=field==='gateway'?(base===undefined?'':base||'-'):base||'';input.placeholder=field==='gateway'?'Inherit; - = none':field==='prefix'?'Inherit LAN prefix':'';}
 cell.replaceChildren(input);lanInline={cell,input,id,field,base,deviceField};input.focus();if(input.select)input.select();input.onkeydown=ev=>{ev.stopPropagation();if(ev.key==='Enter'){ev.preventDefault();lanFinishInline(true)}else if(ev.key==='Escape'){ev.preventDefault();lanFinishInline(false)}};input.onblur=()=>{if(lanInline?.input===input&&lanFinishInline(true,false))setTimeout(()=>{if(active==='chart'&&!lanInline&&!document.querySelector('dialog[open]'))lanRenderDetail()},0)};}
function lanFinishInline(commit,redraw=true){const draft=lanInline;if(!draft)return true;const {id,field,base,input,deviceField}=draft;if(commit){try{const e=chartData().entries.find(e=>e.id===id);if(!e)throw Error('This assignment was removed by a collaborator');const d=chartDevice(e),record=deviceField?d:e;let value=input.value.trim();if(field==='name'&&!value)throw Error('Enter device name');if(field==='ip')lanCheckIP(value);if(field==='prefix'){lanCheckPrefix(value,e.ip);value=lanNormalizePrefix(value)}if(field==='gateway'){if(value&&value!=='-'&&value!==base)lanCheckGateway(value);value=value==='-'?'':value||undefined;}lanPatch(record,{[field]:base},{[field]:value});lanSyncDeviceToTopo(d);lanPersist();}catch(err){const status=$('lan-inline-status');if(status)status.textContent=err.message+' · Press Escape to cancel or copy your draft.';input.title=err.message;input.classList.add('invalid');return false}}
 lanInline=null;input.onblur=null;if(redraw)lanRenderDetail();else if(draft.cell.isConnected){const e=chartData().entries.find(e=>e.id===id),s=e&&lanRegistry().find(x=>x.id===e.subnet);const i=['name','ip','prefix','gateway','type','notes'].indexOf(field);draft.cell.textContent=e&&s?lanRowValues(e,s)[i]||'':'';if(field==='name'&&e){const icon=document.createElement('span');icon.className='lan-device-icon';icon.innerHTML=topoIcon(chartDevice(e).type);draft.cell.prepend(icon)}}return true;}
function lanValidate(){const issues=[],ranges=[];for(const s of lanRegistry()){if(!s.cidr)continue;let c;try{c=chartSubnetInfo(s.cidr)}catch{issues.push(s.name+': invalid network '+s.cidr);continue}const start=BigInt(c.net),end=start+BigInt(c.size)-1n;for(const r of ranges)if(r.ipv6===c.ipv6&&start<=r.end&&end>=r.start)issues.push(s.name+' overlaps '+r.name);ranges.push({name:s.name,start,end,ipv6:c.ipv6});const seen=new Set(),parse=raw=>c.ipv6?parse6(raw):BigInt(parseIPv4(raw));const checkAddress=(raw,kind)=>{try{const n=parse(raw);if(n<start||n>end||(!c.ipv6&&c.prefix<31&&(n===start||n===end)))issues.push(s.name+': '+kind+' '+raw+' outside usable range');return n.toString()}catch{issues.push(s.name+': invalid '+kind+' '+raw);return null}};for(const g of (s.gateway||'').split(/[,;\s]+/).filter(Boolean))checkAddress(g,'gateway');for(const e of lanRows(s)){const raw=(e.ip||'').split('/')[0],prefix=lanPrefix(e,s),gw=lanGateway(e,s);if(prefix&&prefix!=='/'+c.prefix)issues.push(s.name+': '+chartDevice(e).name+' prefix '+prefix+' differs from /'+c.prefix);for(const g of String(gw||'').split(/[,;\s]+/).filter(Boolean))checkAddress(g,'device gateway');if(!raw||/^dhcp$/i.test(raw))continue;const key=checkAddress(raw,'IP');if(key!==null){if(seen.has(key))issues.push(s.name+': duplicate '+raw);seen.add(key)}}}alert(issues.length?issues.join('\n'):'No overlapping networks, duplicate IPs or invalid configured addresses detected.')}
function lanResolveChoice(value){const key=String(value||'');if(key.startsWith('slot:')){const n=+key.slice(5);if(!Number.isInteger(n)||n<1)throw Error('Choose a LAN');return lanRegistry().find(s=>s.slot===n)||lanCreate(n)}const s=lanRegistry().find(s=>s.id===key);if(!s)throw Error('Selected LAN was removed');return s}
function lanTopologyPicker(){lanMigration();const choices=lanChoices();const dlg=chartDialog('Select LAN',`<div class="lan-picker">${choices.map(({slot,s,name,color})=>`<label><input type="radio" name="slot" value="${esc(s?.id||'slot:'+slot)}" ${slot===choices[0].slot?'checked':''}><i style="background:${color}"></i>${esc(name)}</label>`).join('')}</div>`,f=>{const s=lanResolveChoice(f.get('slot'));topoCheckpoint();delete s.autoTopologyHidden;lanPersist();const z=topo.zones.find(z=>z.lanId===s.id);if(z){topoSelection=[{kind:'zone',id:z.id}];topoSelected=topoSelection[0];}});dlg.addEventListener('close',()=>{if(active==='topology')renderTopology()})}
function lanUpdateZone(z,k,v){const s=lanRegistry().find(x=>x.id===z.lanId);v=String(v).trim();if(k==='name'&&!v)throw Error('Enter a LAN name');if(k==='cidr'&&v){v=chartSubnetInfo(v).cidr;if(s&&v!==s.cidr&&!desktopConfirmSubnet(s,v))throw Error('Network change not applied')}if(s)s[k]=v;z[k==='cidr'?'network':k]=v;lanSyncZones();checkpoint();topoSave();if(typeof unifiedPaintTopology==='function')unifiedPaintTopology();return v}
function lanTopoMultiple(id){const d=lanLinkedDevice(id);return !!d&&lanDeviceRows(d.id).length>1}
function lanSyncTopoDevice(node,field,value=node[field]){
 const d=lanLinkedDevice(node.id),rows=d?lanDeviceRows(d.id):[];value=String(value??'').trim();
 if(field==='name'&&!value)throw Error('Enter a device name');
 if(field==='ip'&&d&&rows.length)lanCheckIP(value);
 if((field==='ip'||field==='ports')&&rows.length>1)throw Error('Edit individual interfaces in IP Plan');
 node[field]=value;
 if(d){
  if(field==='name')d.name=value;
  if(field==='ip'&&rows.length===1)rows[0].ip=value;
  if(field==='ports'&&rows.length===1){rows[0].port=value;node.planPorts=true}
  checkpoint();
 }
 return value;
}


function lanRenderSSH(s){const root=$('lan-ssh'),list=root.querySelector('.chart-ssh-entries');s.sshEntries ||= [];if(s.ssh){s.sshEntries.push({id:chartId(),...s.ssh});delete s.ssh}list.innerHTML=s.sshEntries.map(x=>`<div class="lan-ssh-row"><span>${esc(x.name||x.host||'SSH')}</span><code>${esc((x.username?x.username+'@':'')+(x.ip||x.host||'')+((x.port&&x.port!=='22')?':'+x.port:''))}</code><button data-ssh-copy="${esc(x.id)}">Copy command</button><button data-ssh-edit="${esc(x.id)}">Edit</button></div>`).join('');root.querySelector('.chart-add-ssh').onclick=()=>lanSshEdit(s.id,null);list.querySelectorAll('[data-ssh-edit]').forEach(b=>b.onclick=()=>lanSshEdit(s.id,b.dataset.sshEdit));list.querySelectorAll('[data-ssh-copy]').forEach(b=>b.onclick=()=>{const live=lanRegistry().find(x=>x.id===s.id)?.sshEntries?.find(x=>x.id===b.dataset.sshCopy);if(live)copyValue('ssh '+(live.port&&live.port!=='22'?'-p '+live.port+' ':'')+(live.username?live.username+'@':'')+(live.ip||live.host||''),b)})}
function lanSshEdit(id,loginId){const base=structuredClone(lanRegistry().find(x=>x.id===id)?.sshEntries?.find(x=>x.id===loginId)||{});chartDialog(loginId?'Edit SSH login':'Add SSH login',`<div class="chart-form-grid">${chartField('Device name','name',base.name||'')}${chartField('IP / hostname','ip',base.ip||base.host||'')}${chartField('Username','username',base.username||'')}${chartField('Port','port',base.port||'22','number')}${chartField('Password (local only)','password',base.password||'','password')}</div><small>Credentials are stored locally in this browser.</small>`,f=>{const s=lanRegistry().find(x=>x.id===id);if(!s)throw Error('LAN removed');const port=String(f.get('port')||'22');if(!/^\d+$/.test(port)||+port<1||+port>65535)throw Error('Invalid port');const patch={name:String(f.get('name')).trim(),ip:String(f.get('ip')).trim(),username:String(f.get('username')).trim(),port,password:String(f.get('password'))};if(!patch.name||!patch.ip)throw Error('Enter name and host');s.sshEntries ||= [];const live=s.sshEntries.find(x=>x.id===loginId);if(loginId&&!live)throw Error('Login removed');if(live)lanPatch(live,base,patch);else s.sshEntries.push({id:chartId(),...patch});chartSave()});if(loginId){const b=$('chart-dialog-delete');b.hidden=false;b.onclick=()=>{if(!confirm('Remove SSH login?'))return;const s=lanRegistry().find(x=>x.id===id);if(s)s.sshEntries=s.sshEntries.filter(x=>x.id!==loginId);chartSave();$('chart-dialog').close();renderNetworkChart()}}}
function lanAssignTopology(){const selected=topoSelection.filter(x=>x.kind==='device').map(x=>topo.devices.find(d=>d.id===x.id)).filter(d=>d&&d.type!=='Node');if(!selected.length){alert('Select one or more topology devices first.');return}const choices=lanChoices();const dlg=chartDialog('Assign device to LAN',`<p>${esc(selected.map(d=>d.name).join(', '))}</p><div class="lan-picker">${choices.map(({slot,s,name,color})=>`<label><input type="radio" name="slot" value="${esc(s?.id||'slot:'+slot)}" ${slot===choices[0].slot?'checked':''}><i style="background:${color}"></i>${esc(name)}</label>`).join('')}</div>${chartField('Interface (optional)','port','')}`,f=>{const s=lanResolveChoice(f.get('slot')),data=chartData(),port=String(f.get('port')||'');for(const ref of selected){const td=topo.devices.find(x=>x.id===ref.id);if(!td)continue;let d=data.devices.find(x=>x.topoId===td.id);if(!d){d={id:chartId(),name:td.name,type:td.type,topoId:td.id};data.devices.push(d)}else d.topoId=td.id;delete d.autoTopologyHidden;if(!data.entries.some(e=>e.device===d.id&&e.subnet===s.id&&(!port||e.port===port))){const first=!data.entries.some(e=>e.device===d.id),ip=first&&!String(td.ip||'').includes(',')?td.ip||'':'',initialPort=port|| (first&&!String(td.ports||'').includes(',')?td.ports||'':'');data.entries.push({id:chartId(),device:d.id,subnet:s.id,port:initialPort,ip,notes:''})}}lanPersist()});dlg.addEventListener('close',()=>{if(active==='topology')topoRefresh()})}
// Quick Edit operates on the same records as IP Plan. Prepare every patch before
// mutating anything; an invalid or conflicting interface must not half-save a router.
function lanQuickSnapshot(node){
 const c=chartData(),d=lanLinkedDevice(node.id)||c.devices.find(x=>x.id===node.autoDeviceId&&!x.topoId);
 return {node:structuredClone(node),device:d?structuredClone(d):null,rows:d?structuredClone(lanDeviceRows(d.id)):[]};
}
function lanQuickPrepare(base,form){
 const c=chartData(),node=topo.devices.find(n=>n.id===base.node.id);
 if(!lanDropAllowed(node))throw Error('Device is removed or locked.');
 const d=lanLinkedDevice(node.id)||c.devices.find(x=>x.id===node.autoDeviceId&&!x.topoId);
 if((d?.id||'')!==(base.device?.id||''))throw Error('Device link changed. Reopen Quick Edit.');
 const rows=d?lanDeviceRows(d.id):[];
 if(rows.length!==base.rows.length||base.rows.some(r=>!rows.some(x=>x.id===r.id&&x.subnet===r.subnet)))throw Error('Interfaces changed. Reopen Quick Edit.');
 const val=k=>String(form.get(k)??'').trim();
 const name=val('name'),type=val('type');
 if(!name)throw Error('Enter device name.');
 if((!TOPO_TYPES.includes(type)&&type!==(base.device||base.node).type)||type==='Node')throw Error('Choose a device type.');
 const nodePatch={name,type},nodeCopy={...node},deviceCopy=d?{...d}:null;
 if(d)lanPatch(deviceCopy,base.device,{name,type});
 lanPatch(nodeCopy,base.node,nodePatch);
 const patches=[];
 let target=null,entry=null;
 if(rows.length){
  for(const old of base.rows){
   const live=rows.find(x=>x.id===old.id);
   if(!c.subnets.some(s=>s.id===live.subnet))throw Error('LAN removed. Reopen Quick Edit.');
   const k=old.id,ip=val('ip:'+k),port=val('port:'+k),rawPrefix=val('prefix:'+k),rawGateway=val('gateway:'+k);
   const patch={};
   if(ip!==(old.ip||'')){lanCheckIP(ip);patch.ip=ip}
   if(port!==(old.port||''))patch.port=port;
   if(rawPrefix!==(old.prefix||'')||Object.hasOwn(patch,'ip')&&rawPrefix){lanCheckPrefix(rawPrefix,ip);patch.prefix=lanNormalizePrefix(rawPrefix)}
   const originalGateway=old.gateway==null?'':old.gateway||'-';
   if(rawGateway!==originalGateway){if(rawGateway&&rawGateway!=='-')lanCheckGateway(rawGateway);patch.gateway=rawGateway==='-'?'':rawGateway||undefined}
   const copy={...live};lanPatch(copy,old,patch);patches.push([live,copy]);
  }
 }else{
  const ip=val('ip'),ports=val('ports'),id=val('lan');
  const manualPatch={};
  if(ip!==(base.node.ip||''))manualPatch.ip=ip;
  if(ports!==(base.node.ports||''))manualPatch.ports=ports;
  lanPatch(nodeCopy,base.node,manualPatch);
  if(id){
   target=c.subnets.find(s=>s.id===id);
   if(!target||!lanDropAllowed(node,topo.zones.find(z=>z.lanId===id)))throw Error('Selected LAN is unavailable or locked.');
   if(ports.includes(','))throw Error('Enter one interface for a new IP Plan assignment.');
   if(ip||Object.hasOwn(manualPatch,'ip'))lanCheckIP(ip);
   const rawPrefix=val('prefix'),g=val('gateway');lanCheckPrefix(rawPrefix,ip);if(g&&g!=='-')lanCheckGateway(g);
   entry={ip,port:ports,subnet:target.id,notes:'',autoAssignedFromTopology:true};
   if(rawPrefix)entry.prefix=lanNormalizePrefix(rawPrefix);
   if(g)entry.gateway=g==='-'?'':g;
  }
 }
 return {node,nodeCopy,d,deviceCopy,patches,target,entry};
}
function lanQuickCommit(base,form){
 const prep=lanQuickPrepare(base,form),{node,nodeCopy,d,deviceCopy,patches,target,entry}=prep,c=chartData();
 topoCheckpoint();
 Object.assign(node,nodeCopy);
 let device=d;
 if(device){Object.assign(device,deviceCopy);delete device.autoTopologyHidden}
 if(entry){
  if(!device){device={id:chartId(),name:node.name,type:node.type,topoId:node.id,autoAssignedFromTopology:true};c.devices.push(device)}
  device.topoId=node.id;delete device.autoTopologyHidden;
  c.entries.push({id:chartId(),device:device.id,...entry});node.autoLanId=target.id;node.manualPosition=true;node.planPorts=true;
 }
 for(const [live,copy] of patches){for(const k of Object.keys(live))if(!Object.hasOwn(copy,k))delete live[k];Object.assign(live,copy)}
 if(device&&lanDeviceRows(device.id).length){node.planPorts=true;lanProjectDevice(device,node)}
 lanPersist();return true;
}
async function lanQuickEdit(id){
 const ref={kind:'device',id},node=topo.devices.find(n=>n.id===id);
 if(!lanDropAllowed(node))return alert('Device is locked or unavailable.');
 const collab=window.DevDenCollab,originalState=state,originalTopo=topo;
 if(collab?.acquire&&!await collab.acquire(ref)){collab.warn?.();return}
 if(active!=='topology'||state!==originalState||topo!==originalTopo||!lanDropAllowed(topo.devices.find(n=>n.id===id))){void collab?.finishEdit?.(ref);return}
 const base=lanQuickSnapshot(topo.devices.find(n=>n.id===id)),d=base.device||base.node;
 const field=(label,key,value,placeholder='')=>`<label>${label}<input name="${esc(key)}" value="${esc(value||'')}" placeholder="${esc(placeholder)}" spellcheck="false"></label>`;
 const type=`<label>Type<select name="type">${[...new Set([d.type,...TOPO_TYPES])].filter(t=>t&&t!=='Node').map(t=>`<option value="${esc(t)}" ${t===d.type?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
 const rows=base.rows.map(r=>{const s=lanRegistry().find(x=>x.id===r.subnet);return `<fieldset class="quick-edit-interface"><legend>${esc(s?.name||'LAN')} ${esc(s?.cidr||'')}${r.port?' · '+esc(r.port):''}</legend><div class="chart-form-grid">${field('IP address or DHCP','ip:'+r.id,r.ip)}${field('Interface / port','port:'+r.id,r.port)}${field('Prefix / mask','prefix:'+r.id,r.prefix,s?.cidr?.split('/')[1]?'Inherit /'+s.cidr.split('/')[1]:'Inherit LAN')}${field('Gateway','gateway:'+r.id,r.gateway==null?'':r.gateway||'-',s?.gateway?'Inherit '+s.gateway:'Inherit LAN; - = none')}</div></fieldset>`}).join('');
 const unassigned=`<fieldset class="quick-edit-interface"><legend>Network assignment</legend><div class="chart-form-grid">${field('IP address or DHCP','ip',base.node.ip)}${field('Interface / port','ports',base.node.ports)}<label>LAN<select name="lan"><option value="">Topology only · not assigned</option>${lanRegistry().map(s=>`<option value="${esc(s.id)}">${esc(s.name)} · ${esc(s.cidr||'No network set')}</option>`).join('')}</select></label></div><div class="chart-form-grid" id="quick-edit-inherit" hidden>${field('Prefix / mask','prefix','','Inherit LAN')}${field('Gateway','gateway','','Inherit LAN; - = none')}</div></fieldset>`;
 let saved=false;
 const dlg=chartDialog('Quick Edit',`<div class="chart-form-grid">${chartField('Device name','name',d.name)}${type}</div>${rows||unassigned}`,f=>{if(state!==originalState||topo!==originalTopo)throw Error('Workspace changed. Reopen Quick Edit.');lanQuickCommit(base,f);saved=true});
 dlg.classList.add('quick-edit-dialog');
 const select=dlg.querySelector('[name=lan]');if(select)select.onchange=()=>{dlg.querySelector('#quick-edit-inherit').hidden=!select.value};
 dlg.addEventListener('close',()=>{void collab?.finishEdit?.(ref);if(saved&&active==='topology')topoRefresh()},{once:true});
}

function plannerVlsmRows(plans){
 const rows=[];
 for(const p of plans){
  const inputs=p.rows.map(r=>({name:String(r[0]||''),hosts:String(r[1]||''),prefix:String(r[2]||'')}));
  if(!inputs.some(r=>r.hosts.trim()||r.prefix.trim()))continue;
  let calc;try{calc=calculateVlsmData(p.parent,inputs)}catch(err){throw Error(p.name+': '+err.message)}
  for(let i=0;i<inputs.length;i++){const result=calc.results.get(i);if(result)rows.push({plan:p.name,name:inputs[i].name.trim()||p.name+' · Subnet '+(i+1),cidr:result.network+result.prefix})}
 }
 return rows;
}
function plannerCidrKey(cidr){try{return chartSubnetInfo(cidr).cidr}catch{return String(cidr||'')}}
function plannerTransferDefaults(rows,existing){
 const used=new Set(),newNetworks=new Set();
 return rows.map(r=>{
  const exact=existing.filter(s=>plannerCidrKey(s.cidr)===r.cidr);
  if(exact.length===1&&!used.has(exact[0].id)){used.add(exact[0].id);return exact[0].id}
  if(exact.length||newNetworks.has(r.cidr)||existing.some(s=>s.name.trim().toLowerCase()===r.name.toLowerCase()))return 'skip';
  newNetworks.add(r.cidr);return 'new';
 });
}
function plannerVlsmTransfer(rows,choices,existing,base){
 const pending=[],used=new Set(),networks=new Set();
 for(const [i,r] of rows.entries()){
  const id=choices[i];if(!id||id==='skip')continue;
  const cidr=chartSubnetInfo(r.cidr).cidr;
  if(networks.has(cidr))throw Error('The same network is selected twice: '+cidr);
  networks.add(cidr);
  if(id==='new'){if(existing.some(s=>plannerCidrKey(s.cidr)===cidr))throw Error(cidr+' already exists. Reuse its LAN instead.');pending.push({r,id,cidr});continue}
  if(used.has(id))throw Error('Select each target LAN only once.');used.add(id);
  const target=existing.find(s=>s.id===id),old=base.find(s=>s.id===id);
  if(!target||!old||target.cidr!==old.cidr||target.name!==old.name)throw Error('A target LAN changed. Reopen transfer.');
  if(plannerCidrKey(target.cidr)!==cidr&&existing.some(s=>s.id!==id&&plannerCidrKey(s.cidr)===cidr))throw Error(cidr+' is already assigned to another LAN.');
  const zone=topo.zones.find(z=>z.lanId===id);if(zone&&window.DevDenCollab?.canEditRef?.({kind:'zone',id:zone.id})===false)throw Error(target.name+' is locked.');
  pending.push({r,id,cidr,target});
 }
 return pending;
}
function plannerVlsmDialog(){
 const plans=vlsmPlanList(),current=vlsmCurrentPlan(),base=structuredClone(lanRegistry());
 let rows=[];
 const scope=plans.length>1?`<label>Networks<select name="scope"><option value="current">${esc(current.name)} (current)</option><option value="all">All VLSM networks</option></select></label>`:'';
 const dialog=chartDialog('Send VLSM to IP Plan',scope+'<p class="smart-muted">Existing LANs and devices are kept. Matching networks are reused; changing a LAN requires your approval.</p><div class="lan-apply-list" id="vlsm-transfer-rows"></div><p id="vlsm-transfer-count" role="status" class="smart-muted"></p>',f=>{
  const selected=rows.map((r,i)=>String(f.get('row'+i)||'skip'));
  const pending=plannerVlsmTransfer(rows,selected,lanRegistry(),base);
  if(!pending.length)throw Error('Select at least one valid subnet.');
  const changed=pending.filter(x=>x.target&&plannerCidrKey(x.target.cidr)!==x.cidr);
  // All confirmations precede every mutation. Cancel leaves the whole project intact.
  for(const x of changed)if(!confirm('Change '+x.target.name+' from '+(x.target.cidr||'(unset)')+' to '+x.cidr+'?\n'+desktopSubnetImpact(x.target,x.cidr)))throw Error('Transfer cancelled. No LANs changed.');
  const overlap=(a,b)=>{try{const x=ipv4cidr(a),y=ipv4cidr(b);return x.net<y.net+y.size&&y.net<x.net+x.size}catch{return false}};
  const final=lanRegistry().map(s=>({id:s.id,cidr:pending.find(x=>x.id===s.id)?.cidr||s.cidr,name:s.name,changed:changed.some(x=>x.id===s.id)})).concat(pending.filter(x=>x.id==='new').map(x=>({cidr:x.cidr,name:x.r.name,changed:true})));
  const warnings=[];for(let i=0;i<final.length;i++)for(let j=i+1;j<final.length;j++)if((final[i].changed||final[j].changed)&&final[i].cidr!==final[j].cidr&&overlap(final[i].cidr,final[j].cidr))warnings.push(final[i].name+' ('+final[i].cidr+') / '+final[j].name+' ('+final[j].cidr+')');
  if(warnings.length&&!confirm('Overlapping networks detected:\n'+warnings.slice(0,8).join('\n')+(warnings.length>8?'\n…and '+(warnings.length-8)+' more':'')+'\nContinue?'))throw Error('Transfer cancelled. No LANs changed.');
  let first=null;for(const x of pending){const s=x.target||lanCreate(lanNextSlot(),x.r.name,x.cidr);if(!x.target||changed.includes(x))s.cidr=x.cidr;first||=s}
  lanSelected=first.id;lanPersist();
  dialog.addEventListener('close',()=>{navigate('chart');if(active==='chart'){lanSelected=first.id;lanRenderList();lanRenderDetail()}},{once:true});
 });
 const root=dialog.querySelector('#vlsm-transfer-rows'),count=dialog.querySelector('#vlsm-transfer-count'),submit=dialog.querySelector('[type=submit]');
 submit.textContent='Send to IP Plan';
 function draw(){
  root.replaceChildren();rows=[];submit.disabled=true;
  try{rows=plannerVlsmRows(dialog.querySelector('[name=scope]')?.value==='all'?plans:[current]);if(!rows.length)throw Error('Calculate at least one valid subnet first.');
   const defaults=plannerTransferDefaults(rows,base);
   for(const [i,r] of rows.entries()){
    const label=el('label'),text=el('span',{},r.plan+' · '+r.name+' · '+r.cidr),select=el('select',{name:'row'+i});
    select.append(el('option',{value:'skip'},'Skip'),el('option',{value:'new'},'+ New LAN'));
    for(const s of base)select.append(el('option',{value:s.id},s.name+' · '+(s.cidr||'Unset network')));
    select.value=defaults[i];label.append(text,select);root.append(label);select.onchange=update;
   }
   function update(){const all=[...root.querySelectorAll('select')];const n=all.filter(s=>s.value==='new').length,reuse=all.filter(s=>!['new','skip'].includes(s.value)).length;count.textContent=n+' new LAN(s) · '+reuse+' existing · '+(rows.length-n-reuse)+' skipped';submit.disabled=!(n+reuse)}
   update();
  }catch(err){count.textContent=err.message}
 }
 dialog.querySelector('[name=scope]')?.addEventListener('change',draw);draw();
}

function plannerApplyLAN(){if(active==='vlsm'){document.activeElement?.blur?.();return plannerVlsmDialog()}const table=active==='vlsm'?$('vlsm-grid'):$('results')?.closest('table');if(!table)return;const v=active==='vlsm';const rows=[...table.tBodies[0].rows].map(tr=>({name:v?tr.cells[0].textContent.trim():'',cidr:(v?tr.cells[2]:tr.cells[1]).textContent.trim()+(v?tr.cells[3]:tr.cells[2]).textContent.trim()})).filter(x=>{try{chartSubnetInfo(x.cidr);return true}catch{return false}});if(!rows.length){alert('Calculate valid subnets first.');return}const choices=lanChoices();const dlg=chartDialog('Apply calculated subnets to LAN',`<div class="lan-apply-list">${rows.map((r,i)=>`<label><span>${esc(r.name||r.cidr)} · ${esc(r.cidr)}</span><select name="row${i}"><option value="skip">Skip</option><option value="new" ${!choices.some(x=>x.s&&(x.name===r.name||x.s.cidr===r.cidr))?'selected':''}>+ New LAN</option>${choices.filter(x=>x.s).map(x=>`<option value="${esc(x.s.id)}" ${x.name===r.name||x.s.cidr===r.cidr?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`).join('')}</div>`,f=>{const pending=rows.map((r,i)=>({r,id:String(f.get('row'+i))})).filter(x=>x.id!=='skip');const used=pending.filter(x=>x.id!=='new').map(x=>x.id);if(new Set(used).size!==used.length)throw Error('Select each target LAN only once');for(const x of pending)if(x.id!=='new'&&!lanRegistry().some(s=>s.id===x.id))throw Error('Target LAN removed by collaborator');for(const {r,id} of pending){const s=id==='new'?lanCreate(lanNextSlot(),r.name,r.cidr):lanRegistry().find(x=>x.id===id);if(s.cidr&&s.cidr!==r.cidr&&lanRows(s).length&&!desktopConfirmSubnet(s,r.cidr))continue;s.cidr=r.cidr;if(r.name)s.name=r.name;}lanPersist();updateAllocation()});}

lanMigration();checkpoint();topoSave();
navigate('ipv4');

let topoClipboard=null,topoPasteCount=0;
function topoBounds(){let left=0,top=0,right=1400,bottom=850;for(const kind of ['device','zone','note'])for(const x of topoList(kind)){left=Math.min(left,x.x-160);top=Math.min(top,x.y-100);right=Math.max(right,x.x+(x.w||270)+100);bottom=Math.max(bottom,x.y+(x.h||120)+100)}return{left,top,right,bottom}}
function topoExpandBoard(){const b=$('topo-board');if(!b)return;const r=topoBounds();const previousX=parseFloat(b.style.marginLeft)||0,previousY=parseFloat(b.style.marginTop)||0;const mx=-r.left,my=-r.top;b.style.marginLeft=mx+'px';b.style.marginTop=my+'px';const viewport=$('topo-viewport');viewport.scrollLeft+=(mx-previousX)*topoZoom;viewport.scrollTop+=(my-previousY)*topoZoom;const w=Math.max(4000,r.right),h=Math.max(2600,r.bottom);b.style.width=w+'px';b.style.height=h+'px';const svg=$('topo-links');svg.setAttribute('width',w);svg.setAttribute('height',h);svg.setAttribute('viewBox',`0 0 ${w} ${h}`);topoGrid();window.DevDenSketch?.render?.()}
function topoItemBounds(ref){const item=topoItem(ref);const element=$('topo-board')?.querySelector(`[data-${ref.kind}="${ref.id}"]`);const w=item.w||(element?.offsetWidth||94),h=item.h||(element?.offsetHeight||65);const left=ref.kind==='device'?item.x-w/2:item.x,top=ref.kind==='device'?item.y-h/2:item.y;return{left,top,right:left+w,bottom:top+h,x:[left+w/2,left,left+w],y:[top+h/2,top,top+h]}}
function topoGuides(){const board=$('topo-board');if(!board)return;board.querySelectorAll('.topo-guide').forEach(e=>e.remove());const selected=topoSelection.filter(s=>s.kind!=='link'&&topoItem(s));if(!(topoDrag?.type==='move'&&topoDrag.moved)&&Date.now()>topoNudgeUntil)return;const tolerance=.000001;for(const axis of ['x','y']){let best=null;for(const ref of selected){const a=topoItemBounds(ref);for(const kind of ['device','zone','note'])for(const item of topoList(kind)){if(topoContains(kind,item.id)||kind==='note'&&item.scope!=='both'&&item.scope!==topo.view)continue;const b=topoItemBounds({kind,id:item.id});for(let i=0;i<3;i++){const distance=Math.abs(a[axis][i]-b[axis][i]);if(distance<=tolerance&&(!best||distance<best.distance))best={a,b,position:b[axis][i],distance}}}}if(best){const line=document.createElement('div');line.className='topo-guide '+axis;const pad=8/topoZoom;if(axis==='x')Object.assign(line.style,{left:best.position+'px',top:Math.min(best.a.top,best.b.top)-pad+'px',height:Math.max(best.a.bottom,best.b.bottom)-Math.min(best.a.top,best.b.top)+pad*2+'px',width:1/topoZoom+'px'});else Object.assign(line.style,{top:best.position+'px',left:Math.min(best.a.left,best.b.left)-pad+'px',width:Math.max(best.a.right,best.b.right)-Math.min(best.a.left,best.b.left)+pad*2+'px',height:1/topoZoom+'px'});board.append(line)}}}
function topoNudge(e){const moving=topoSelection.filter(s=>s.kind!=='link'&&topoItem(s)&&!topoItem(s).locked);if(!moving.length)return false;e.preventDefault();topoNudgeUntil=Date.now()+450;clearTimeout(topoGuideTimer);topoGuideTimer=setTimeout(()=>{topoNudgeUntil=0;topoGuides()},460);if(!e.repeat)topoCheckpoint();const step=e.shiftKey?10:1;for(const ref of moving){const item=topoItem(ref);item.x+=(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0);item.y+=(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0)}topoSave();topoRefresh();return true}
function topoSceneBounds(){
 const refs=[...topo.devices.map(x=>({kind:'device',id:x.id})),...topo.zones.map(x=>({kind:'zone',id:x.id})),...topo.notes.filter(x=>x.scope==='both'||x.scope===topo.view).map(x=>({kind:'note',id:x.id}))];
 if(!refs.length)return {left:0,top:0,right:1200,bottom:720};
 const bounds=refs.map(topoItemBounds);
 return {left:Math.min(...bounds.map(b=>b.left)),top:Math.min(...bounds.map(b=>b.top)),right:Math.max(...bounds.map(b=>b.right)),bottom:Math.max(...bounds.map(b=>b.bottom))};
}
function topoCenterOn(x,y){
 const v=$('topo-viewport'),b=$('topo-board');if(!v||!b)return;
 const marginLeft=parseFloat(b.style.marginLeft)||0,marginTop=parseFloat(b.style.marginTop)||0;
 v.scrollLeft=(x+marginLeft)*topoZoom-v.clientWidth/2;
 v.scrollTop=(y+marginTop)*topoZoom-v.clientHeight/2;
 topoGrid();
}
function topoFitToScreen(){
 const v=$('topo-viewport'),b=$('topo-board');if(!v||!b)return;
 const scene=topoSceneBounds(),w=Math.max(1,scene.right-scene.left),h=Math.max(1,scene.bottom-scene.top);
 topoZoom=Math.max(.15,Math.min(2.5,Math.min((v.clientWidth-100)/w,(v.clientHeight-100)/h)));
 b.style.zoom=topoZoom;topoExpandBoard();topoCenterOn((scene.left+scene.right)/2,(scene.top+scene.bottom)/2);
}
function topoSearchCandidates(){
 return [...topo.devices.map(item=>({kind:'device',item,search:[item.name,item.type,item.ip,item.ports].join(' ')})),
 ...topo.zones.map(item=>({kind:'zone',item,search:[item.name,item.network,item.labels?.physical?.name,item.labels?.logical?.name,item.labels?.physical?.network,item.labels?.logical?.network].join(' ')})),
 ...topo.notes.filter(item=>item.type!=='chartMirror').map(item=>({kind:'note',item,search:[item.physical,item.logical].join(' ')}))];
}
function topoSearchGo(){
 const input=$('topo-search'),feedback=$('topo-search-feedback');if(!input)return;
 const term=input.value.trim().toLowerCase();if(!term){if(feedback)feedback.textContent='';return}
 const matches=topoSearchCandidates().filter(x=>x.search.toLowerCase().includes(term));
 if(!matches.length){if(feedback)feedback.textContent='No matching device or IP';return}
 const current=topoSelection[0],index=matches.findIndex(x=>x.kind===current?.kind&&x.item.id===current?.id),match=matches[(index+1)%matches.length];
 topoSelect(match.kind,match.item.id);const bounds=topoItemBounds({kind:match.kind,id:match.item.id});
 topoCenterOn((bounds.left+bounds.right)/2,(bounds.top+bounds.bottom)/2);
 if(feedback)feedback.textContent=matches.length>1?`${index<0?1:(index+1)%matches.length+1} of ${matches.length} matches`:match.item.name||'Found';
}
function topoBindSearch(){const input=$('topo-search'),go=$('topo-search-go');if(!input||!go)return;go.onclick=topoSearchGo;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();topoSearchGo()}else if(e.key==='Escape'){e.stopPropagation();input.blur()}}}
function topoUpdateSaveStatus(){const element=$('topo-save-indicator');if(!element)return;const local=window.DevDenStorage?.status();const status=local==='error'?'Local save failed':local==='pending'?'Saving locally…':window.DevDenGroupStatus?.current?.()||'Saved locally';element.textContent=status;element.title=status}
window.addEventListener('devden-group-status',topoUpdateSaveStatus);window.addEventListener('devden-storage-status',topoUpdateSaveStatus);
function topoGrid(){const v=$('topo-viewport'),b=$('topo-board');if(!v||!b)return;const x=(parseFloat(b.style.marginLeft)||0)*topoZoom-v.scrollLeft,y=(parseFloat(b.style.marginTop)||0)*topoZoom-v.scrollTop;v.style.backgroundSize=`${25*topoZoom}px ${25*topoZoom}px`;v.style.backgroundPosition=`${x}px ${y}px`}
function topoCompactToolbar(){
 const toolbar=content.querySelector('.topo-toolbar');const oldTools=content.querySelector('.topo-device-tools'),oldRow=content.querySelector('.topo-tool-row');
 const menu=(label,cls)=>{const d=document.createElement('details');d.className='topo-menu '+cls;const summary=document.createElement('summary');summary.textContent=label;d.append(summary);const panel=document.createElement('div');panel.className='topo-menu-panel';d.append(panel);return{d,panel}};
 const deviceGroup=document.createElement('div');deviceGroup.className='topo-device-picker';
 const categoryTabs=document.createElement('div');categoryTabs.className='topo-device-tabs';categoryTabs.setAttribute('role','group');categoryTabs.setAttribute('aria-label','Device category');
 const devicesMenu=menu('Devices ▾','topo-devices-menu');devicesMenu.d.setAttribute('aria-label','Insert device');
 const showCategory=(category)=>{const types=category==='advanced'?TOPO_ADVANCED_TYPES:TOPO_BASIC_TYPES;
  devicesMenu.panel.replaceChildren(categoryTabs,...types.map(name=>{const button=document.createElement('button');button.type='button';button.textContent=name;button.title='Add '+name;button.onclick=()=>{topoSetTool('select');topoAdd(name);devicesMenu.d.open=true};return button}));
  categoryTabs.querySelectorAll('button').forEach(button=>{const selected=button.dataset.category===category;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected))});
 };
 for(const [category,label] of [['basic','Basic'],['advanced','Advanced']]){const button=document.createElement('button');button.type='button';button.dataset.category=category;button.textContent=label;button.onclick=()=>showCategory(category);categoryTabs.append(button)}
 showCategory('basic');deviceGroup.append(devicesMenu.d);
 const deviceMenuSignal=topoPointerController.signal;
 document.addEventListener('pointerdown',event=>{
  if(devicesMenu.d.open&&!devicesMenu.d.contains(event.target))devicesMenu.d.open=false;
 },{capture:true,signal:deviceMenuSignal});
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&devicesMenu.d.open){
   devicesMenu.d.open=false;
   event.preventDefault();event.stopImmediatePropagation();
   devicesMenu.d.querySelector('summary')?.focus({preventScroll:true});
  }
 },{capture:true,signal:deviceMenuSignal});
 const addNote=$('topo-add-note');addNote.textContent='+ Text';addNote.title='Insert text label';
 const chartInsert=document.createElement('button');chartInsert.id='topo-insert-chart';chartInsert.textContent='▥ LAN table';chartInsert.title='Insert LAN documentation';chartInsert.onclick=topoInsertChartMirror;
 const duplicateLAN=document.createElement('button');duplicateLAN.id='topo-duplicate-lan';duplicateLAN.textContent='▧ Duplicate LAN';duplicateLAN.title='Duplicate a LAN with selected contents';duplicateLAN.onclick=topoDuplicateLAN;
 const edit=menu('Edit ▾','topo-edit-menu');for(const id of ['topo-unlock-all','topo-reset'])edit.panel.append($(id));
 const duplicate=document.createElement('button');duplicate.textContent='Duplicate';duplicate.title='Ctrl+D';duplicate.onclick=()=>{topoCopy();topoPaste()};edit.panel.prepend(duplicate);
 const exp=menu('Export ▾','topo-export-menu');exp.panel.append($('topo-export'),$('topo-export-logical'));
 const help=menu('?','topo-help-menu');help.d.querySelector('summary').setAttribute('aria-label','Keyboard and mouse shortcuts');help.panel.innerHTML='<strong>Shortcuts</strong><dl><dt>Move selected</dt><dd>Arrows · Shift = 10 px</dd><dt>Move canvas</dt><dd>Hold middle mouse and drag / two fingers</dd><dt>Zoom / scroll</dt><dd>Ctrl+wheel or pinch / scrollbars</dd><dt>Fit drawing</dt><dd>Ctrl+0 / Fit</dd><dt>Undo / Redo</dt><dd>Ctrl+Z / Ctrl+Y</dd><dt>Find device</dt><dd>Search box + Enter</dd><dt>Edit text</dt><dd>Double-click · autosaves · Enter / Esc finish</dd><dt>Copy / paste / duplicate</dt><dd>Ctrl+C / Ctrl+V / Ctrl+D</dd><dt>Select / wire / exit</dt><dd>V / C / Esc</dd><dt>Add device</dt><dd>Devices menu → select a device to add it</dd><dt>Constrain movement</dt><dd>Shift+drag</dd></dl>';
 const modes=document.createElement('div');modes.className='topo-primary-modes';modes.append($('topo-mode-select'),$('topo-mode-wire'));
 const view=oldRow.querySelector('.tool-mode-switch');view.classList.add('topo-view-switch');view.setAttribute('role','group');view.setAttribute('aria-label','Topology view');$('topo-physical').innerHTML='<span aria-hidden="true">▣</span> Physical';$('topo-logical').innerHTML='<span aria-hidden="true">⌘</span> Logical';$('topo-physical').title='Physical view · Device ports and cable connections';$('topo-logical').title='Logical view · IP addresses and subnets';for(const mode of ['physical','logical'])$('topo-'+mode).setAttribute('aria-pressed',String(topo.view===mode));const undo=$('topo-undo'),redo=$('topo-redo'),fit=$('topo-fit'),full=$('topo-fullscreen'),cables=$('topo-cable-select');full.title='Expand workspace · Esc to exit';undo.title='Undo · Ctrl+Z';redo.title='Redo · Ctrl+Y / Ctrl+Shift+Z';
 const search=document.createElement('div');search.className='topo-search-box';search.innerHTML='<button type="button" id="topo-search-toggle" class="topo-icon-action" title="Search devices and IPs" aria-label="Open search" aria-expanded="false" aria-controls="topo-search">⌕</button><input id="topo-search" type="search" aria-label="Search devices and IPs" placeholder="Device / IP" autocomplete="off" spellcheck="false"><button type="button" id="topo-search-go" title="Find and center matching object">Find</button>';
 const searchToggle=search.querySelector('#topo-search-toggle');const searchInput=search.querySelector('#topo-search');
 searchToggle.onclick=()=>{const open=search.classList.toggle('topo-search-open');searchToggle.setAttribute('aria-expanded',String(open));searchToggle.setAttribute('aria-label',open?'Close search':'Open search');if(open)searchInput.focus();else{searchInput.value='';const feedback=$('topo-search-feedback');if(feedback)feedback.textContent=''}};
 searchInput.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();search.classList.remove('topo-search-open');searchToggle.setAttribute('aria-expanded','false');searchToggle.focus()}});
 const group=(name,label,...items)=>{const box=document.createElement('section');box.className='topo-toolbar-group topo-toolbar-'+name;box.dataset.section=name;const head=document.createElement('span');head.className='topo-toolbar-section-label';head.textContent=label;box.append(head,...items);return box};
 const lan=$('topo-add-zone');lan.textContent='▧ + LAN';lan.classList.add('topo-add-lan-primary');lan.title='Insert LAN / subnet area';
 const workspace=group('workspace','Workspace',modes,cables);
 const devices=group('devices','Devices',deviceGroup);
 const assign=document.createElement('button');assign.id='topo-assign-lan';assign.textContent='Assign LAN';assign.title='Assign selected device to a LAN';assign.onclick=lanAssignTopology;const openPlan=el('button',{id:'topo-open-ip-plan',type:'button',title:'Open the selected device or LAN in IP Plan'},'IP Plan ↗');openPlan.onclick=lanOpenTopologyIPPlan;const insert=group('insert','Insert',lan,assign,openPlan,addNote,chartInsert);
 const actions=group('edit','Edit',undo,redo,$('topo-delete'),duplicateLAN,$('topo-lock'),edit.d);
 const navigation=group('view','View',search,fit,full);
 const output=group('export','Export',exp.d);
 help.d.classList.add('topo-help-standalone');
 toolbar.classList.add('topo-concept-c');
 toolbar.replaceChildren(workspace,devices,insert,actions,navigation,output);
 const viewport=$('topo-viewport');
 if(viewport){
  const shell=document.createElement('div');
  shell.className='topo-canvas-shell';
  viewport.before(shell);
  view.classList.add('topo-canvas-view-switch');
  shell.append(view,viewport);
 }

 for(const [id,label,tip] of [
  ['topo-delete','Delete','Delete selected objects'],
  ['topo-lock','Lock','Lock selected objects'],
  ['topo-duplicate-lan','Duplicate LAN','Duplicate selected LAN and its contents'],
  ['topo-fullscreen','Full','Toggle fullscreen canvas']
 ]){const button=$(id);if(button){button.textContent=label;button.title=tip;button.setAttribute('aria-label',tip)}}
 const compactActions={
  'topo-undo':['↶','Undo · Ctrl+Z'],
  'topo-redo':['↷','Redo · Ctrl+Y'],
  'topo-delete':['trash','Delete selected objects · Delete'],
  'topo-duplicate-lan':['▣','Duplicate selected LAN'],
  'topo-lock':['🔒','Lock selected objects'],
  'topo-fit':['⊞','Fit topology to view'],
  'topo-fullscreen':['⛶','Toggle fullscreen canvas']
 };
 for(const [id,[symbol,description]] of Object.entries(compactActions)){
  const button=$(id);if(!button)continue;
  if(id==='topo-delete'){
   button.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v7m4-7v7"/></svg>';
  }else button.textContent=symbol;
  button.title=description;button.setAttribute('aria-label',description);
  button.classList.add('topo-icon-action');
 }
 edit.d.querySelector('summary').setAttribute('title','More editing actions');
 help.d.querySelector('summary').setAttribute('title','Keyboard and mouse shortcuts');
 toolbar.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const open=toolbar.querySelectorAll('details[open]');if(!open.length)return;open.forEach(d=>d.open=false);e.stopPropagation()});
 content.querySelector('.topo-hint')?.remove();content.querySelector('.subtitle')?.remove();
 toolbar.querySelectorAll('details').forEach(d=>{d.addEventListener('toggle',()=>{if(d.open)toolbar.querySelectorAll('details').forEach(other=>{if(other!==d)other.open=false})});if(d===devicesMenu.d)return;d.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{if(!b.closest('.topo-device-tabs'))d.open=false}))});
 for(const [id,text] of Object.entries({'topo-unlock-all':'Unlock all','topo-reset':'Reset diagram','topo-export':'Physical view · PNG','topo-export-logical':'Logical view · PNG'}))$(id).textContent=text;
}
document.addEventListener('pointerdown',e=>{
 if(active!=='topology')return;
 const editing=document.activeElement;
 if(!editing?.matches?.('#topo-board .topo-note :is(input,textarea):not([readonly])'))return;
 if(e.target===editing)return;
 editing.blur();
 if(!e.target.closest?.('#topo-board .topo-node,#topo-board .topo-note,#topo-board .topo-link-wrap,#topo-board .topo-zone-handle'))topoClear();
},true);
document.addEventListener('pointerdown',e=>{if(active==='topology'&&!e.target.closest('.topo-menu'))content.querySelectorAll('.topo-menu[open]').forEach(d=>d.open=false)});
let topoPinchActive=false;
const topoTouchPointers=new Map();
function topoBindViewport(){const v=$('topo-viewport'),b=$('topo-board');
 topoTouchPointers.clear();topoPinchActive=false;
 const signal=topoPointerController.signal;
 const zoomAt=(next,cx,cy)=>{
  const old=topoZoom,zoom=Math.max(.15,Math.min(2.5,next));
  if(Math.abs(zoom-old)<.00001)return;
  const rect=v.getBoundingClientRect(),x=cx-rect.left,y=cy-rect.top;
  const worldX=(v.scrollLeft+x)/old,worldY=(v.scrollTop+y)/old;
  topoZoom=zoom;b.style.zoom=zoom;
  v.scrollLeft=worldX*zoom-x;v.scrollTop=worldY*zoom-y;
  topoGrid();topoGuides();
 };
 let middlePan=null;
 v.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button!==1)return;
  e.preventDefault();e.stopPropagation();
  middlePan={id:e.pointerId,x:e.clientX,y:e.clientY};
  v.classList.add('topo-middle-panning');
  try{v.setPointerCapture(e.pointerId)}catch{}
 },{capture:true,passive:false,signal});
 window.addEventListener('pointermove',e=>{
  if(!middlePan||e.pointerId!==middlePan.id)return;
  e.preventDefault();e.stopPropagation();
  v.scrollLeft-=e.clientX-middlePan.x;v.scrollTop-=e.clientY-middlePan.y;
  middlePan.x=e.clientX;middlePan.y=e.clientY;
 },{capture:true,passive:false,signal});
 const endMiddle=e=>{
  if(!middlePan||e.pointerId!==middlePan.id)return;
  middlePan=null;v.classList.remove('topo-middle-panning');
  try{if(v.hasPointerCapture(e.pointerId))v.releasePointerCapture(e.pointerId)}catch{}
  e.preventDefault();e.stopPropagation();
 };
 window.addEventListener('pointerup',endMiddle,{capture:true,signal});
 window.addEventListener('pointercancel',endMiddle,{capture:true,signal});
 v.addEventListener('lostpointercapture',e=>{if(middlePan?.id===e.pointerId){middlePan=null;v.classList.remove('topo-middle-panning')}},{signal});
 v.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoomAt(topoZoom*Math.exp(-e.deltaY*.002),e.clientX,e.clientY)},{passive:false,signal});
 let pinch=null;
 const getGesture=()=>{const pts=[...topoTouchPointers.values()];if(pts.length<2)return null;const [a,c]=pts;return {distance:Math.max(1,Math.hypot(a.x-c.x,a.y-c.y)),x:(a.x+c.x)/2,y:(a.y+c.y)/2}};
 v.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return;
  topoTouchPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(topoTouchPointers.size>=2){
   const g=getGesture();if(!g)return;
   topoPinchActive=true;
   if(topoDrag){
    const d=topoDrag;
    if(d.type==='marquee')d.rect.remove();
    else if(d.type==='move'){
     for(const m of d.moving){m.item.x=m.x;m.item.y=m.y;}
     if(d.resize){d.item.w=d.original.w;d.item.h=d.original.h;}
     topoRefresh();
    }
   }
   topoDrag=null;topoSkipClick=true;
   pinch={distance:g.distance,zoom:topoZoom,x:g.x,y:g.y};
   e.preventDefault();e.stopPropagation();
  }
 },{capture:true,passive:false,signal});
 window.addEventListener('pointermove',e=>{
  if(!topoTouchPointers.has(e.pointerId))return;
  topoTouchPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(!topoPinchActive||!pinch)return;
  const g=getGesture();if(!g)return;
  e.preventDefault();e.stopPropagation();
  v.scrollLeft-=g.x-pinch.x;v.scrollTop-=g.y-pinch.y;
  pinch.x=g.x;pinch.y=g.y;
  zoomAt(pinch.zoom*g.distance/pinch.distance,g.x,g.y);
  topoGrid();
 },{capture:true,passive:false,signal});
 const finish=e=>{
  if(!topoTouchPointers.has(e.pointerId))return;
  topoTouchPointers.delete(e.pointerId);
  if(topoPinchActive){
   topoDrag=null;topoSkipClick=true;
   if(topoTouchPointers.size<2){pinch=null;topoPinchActive=false;}
  }
 };
 window.addEventListener('pointerup',finish,{capture:true,signal});
 window.addEventListener('pointercancel',finish,{capture:true,signal});
 v.addEventListener('pointerdown',e=>{if(e.target===v&&(e.button===1||e.pointerType==='touch'||e.pointerType==='pen'))e.preventDefault()},{signal});
 v.addEventListener('scroll',topoGrid,{passive:true,signal});
 v.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()},{signal});
}
function topoClipboardFromRefs(refs,{includeChecklist=true}={}){
 const known=new Set(refs.map(r=>r.kind+':'+r.id));
 const zones=refs.filter(r=>r.kind==='zone').map(r=>topoItem(r)).filter(Boolean);
 const inside=(zone,item)=>item.x>=zone.x&&item.x<=zone.x+zone.w&&item.y>=zone.y&&item.y<=zone.y+zone.h;
 for(const z of zones){
  for(const kind of ['device','note'])for(const item of topoList(kind))if(inside(z,item)&&!known.has(kind+':'+item.id)){
   refs.push({kind,id:item.id});known.add(kind+':'+item.id);
  }
 }
 const ids=new Set(refs.filter(s=>s.kind==='device').map(s=>s.id));
 const selected=refs.map(ref=>({kind:ref.kind,item:structuredClone(topoItem(ref))})).filter(x=>x.item);
 const checks=[];
 if(includeChecklist)for(const device of selected.filter(x=>x.kind==='device').map(x=>x.item)){
  const possible=(state.checklistDevices||[]).filter(c=>c.topologyDeviceId===device.id||(!c.topologyDeviceId&&c.name?.trim().toLowerCase()===device.name?.trim().toLowerCase()));
  for(const c of possible)if(!checks.some(x=>x.id===c.id))checks.push(structuredClone(c));
 }
 return {items:selected,links:topo.links.filter(l=>ids.has(l.a)&&ids.has(l.b)).map(l=>structuredClone(l)),checklists:checks};
}
function topoCopy(){topoClipboard=topoClipboardFromRefs(topoSelection.filter(s=>s.kind!=='link').map(x=>({...x})));topoPasteCount=0}
function topoDuplicateLAN(){
 const selected=topoSelection.find(x=>x.kind==='zone');const source=selected?topoItem(selected):topo.zones.at(-1);
 if(!source){alert('Create or select a LAN first.');return}
 const dialog=document.createElement('dialog');dialog.className='topo-duplicate-dialog';
 dialog.innerHTML='<form method="dialog"><h3>Duplicate LAN</h3><label><input type="checkbox" name="size" checked> LAN dimensions</label><label><input type="checkbox" name="devices" checked> Devices inside LAN</label><label><input type="checkbox" name="wires" checked> Internal connections</label><label><input type="checkbox" name="notes" checked> Text labels inside LAN</label><label><input type="checkbox" name="checklists" checked> Related checklists</label><label><input type="checkbox" name="network"> Network ID / prefix</label><footer><button value="cancel">Cancel</button><button value="duplicate">Duplicate LAN</button></footer></form>';
 document.body.append(dialog);dialog.addEventListener('close',()=>{
  if(dialog.returnValue==='duplicate'){
   const opted=Object.fromEntries(['size','devices','wires','notes','checklists','network'].map(k=>[k,dialog.querySelector('[name="'+k+'"]')?.checked]));
   const items=[{kind:'zone',item:structuredClone(source)}],inside=item=>item.x>=source.x&&item.x<=source.x+source.w&&item.y>=source.y&&item.y<=source.y+source.h;
   if(opted.devices)items.push(...topo.devices.filter(inside).map(item=>({kind:'device',item:structuredClone(item)})));
   if(opted.notes)items.push(...topo.notes.filter(inside).map(item=>({kind:'note',item:structuredClone(item)})));
   const ids=new Set(items.filter(x=>x.kind==='device').map(x=>x.item.id));
   const links=opted.wires?topo.links.filter(l=>ids.has(l.a)&&ids.has(l.b)).map(l=>structuredClone(l)):[];
   const copy=topoClipboardFromRefs([{kind:'zone',id:source.id}],{includeChecklist:opted.checklists});
   topoClipboard={items,links,checklists:opted.checklists?copy.checklists:[]};topoPasteCount=0;topoPaste({preserveNetwork:opted.network,zoneSize:opted.size});
  }
  dialog.remove();
 });dialog.showModal();
}
function topoPaste(options={}){
 if(!topoClipboard?.items.length)return;
 topoCheckpoint();const offset=30*++topoPasteCount,map=new Map();topoSelection=[];
 for(const entry of topoClipboard.items){
  const item=structuredClone(entry.item),kind=entry.kind;for(const k of ['autoDeviceId','autoLanId','autoPosition','autoLan','autoSize','autoOrigin'])delete item[k];
  const id=(kind==='device'?'d':kind==='zone'?'z':'n')+crypto.randomUUID();
  if(kind==='device')topo.counter++;else if(kind==='zone')topo.zoneCounter++;else topo.noteCounter++;
  map.set(item.id,id);item.id=id;item.x+=offset;item.y+=offset;item.locked=false;
  if(kind==='zone'){
   topoZoneText(item);
   const used=new Set(topo.zones.map(z=>/^LAN\s+(\d+)$/i.exec(z.name||'')).filter(Boolean).map(m=>+m[1]));let number=1;while(used.has(number))number++;
   const fresh=lanCreate();item.lanId=fresh.id;item.name=fresh.name;item.color=fresh.color;if(!options.preserveNetwork)item.network='';fresh.cidr=item.network||'';checkpoint();
   if(options.zoneSize===false){item.w=300;item.h=220}
  }
  topoList(kind).push(item);topoSelection.push({kind,id});
 }
 for(const link of topoClipboard.links){
  if(!map.has(link.a)||!map.has(link.b))continue;
  const item=structuredClone(link);item.id='l'+crypto.randomUUID();item.a=map.get(link.a);item.b=map.get(link.b);item.locked=false;topo.links.push(item);
 }
 for(const checklist of topoClipboard.checklists||[]){
  let source=checklist.topologyDeviceId;
  if(!source){const match=topoClipboard.items.find(x=>x.kind==='device'&&x.item.name?.trim().toLowerCase()===checklist.name?.trim().toLowerCase());source=match?.item.id}
  if(!map.has(source))continue;
  const copied=structuredClone(checklist);copied.id='d'+crypto.randomUUID();copied.topologyDeviceId=map.get(source);
  copied.name=topo.devices.find(d=>d.id===copied.topologyDeviceId)?.name||copied.name;
  copied.done=false;copied.checked=[];(state.checklistDevices||=[]).push(copied);
 }
 topoSelected=topoSelection.at(-1)||null;topoSave();checkpoint();topoRefresh();$('topo-board').focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{if(active!=='topology'||e.target.closest('input:not([readonly]),textarea:not([readonly]),select'))return;if(e.ctrlKey||e.metaKey){const k=e.key.toLowerCase();if(k==='c'){e.preventDefault();topoCopy()}if(k==='v'){e.preventDefault();topoPaste()}if(k==='d'){e.preventDefault();topoCopy();topoPaste()}}});

function plannerColors(i){return TOPO_PALETTE[i%TOPO_PALETTE.length]}
function polishWorkspace(){
 const planning=['flsm','vlsm','v6flsm'].includes(active),subnet=['ipv4','ipv6'].includes(active);
 content.querySelectorAll('.inventory-hint').forEach(e=>e.remove());
 if(active==='ipv4')mountIPv4Calculator();
 if(active==='ipv6'){const hero=document.createElement('section');hero.id='ipv6-overview';hero.className='address-hero';content.querySelector('.tool-title-row').after(hero);const parts=[...state.ipv6],p=Math.max(0,Math.min(128,+$('prefix').value||0)),ip=parse6(parts.join(':')),net=(ip>>BigInt(128-p))<<BigInt(128-p);updateIPv6Visual(parts,p,net)}
 if(subnet){if($('reset'))content.querySelector('.tool-title-row').append($('reset'));const toolbar=content.querySelector('.toolbar');toolbar?.classList.add('workbench-controls');content.querySelectorAll('.card').forEach(c=>c.classList.add('workbench'));if(active==='ipv6')$('prefix').setAttribute('aria-label','IPv6 network prefix');}
 if(planning){const table=active==='vlsm'?$('vlsm-grid'):$('results')?.closest('table');if(table){const wrap=table.closest('.table-wrap');wrap?.classList.add('planner-sheet');const overview=document.createElement('section');overview.id='allocation-overview';overview.className='allocation-overview';(wrap||table).before(overview)}
 const bar=content.querySelector('.toolbar');if(bar){bar.classList.add('planner-controls');const actions=document.createElement('details');actions.className='workspace-menu';actions.innerHTML='<summary>Export ▾</summary><div></div>';for(const id of ['copy','csv','excel'])if($(id))actions.lastElementChild.append($(id));actions.lastElementChild.addEventListener('click',()=>actions.open=false);bar.append(actions);if($('calc'))$('calc').classList.add('primary');if($('reset'))$('reset').classList.add('quiet');if(['flsm','vlsm'].includes(active)){const apply=el('button',{id:'planner-apply-lan'},active==='vlsm'?'Send to IP Plan':'Apply to LAN');apply.onclick=plannerApplyLAN;bar.append(apply);}}
 for(const kind of ['flsm','vlsm'])if($('inventory-'+kind)){const toolbar=content.querySelector(`[data-inventory="${kind}"] .inventory-toolbar`);const summary=document.createElement('span');summary.className='inventory-metrics';summary.id='inventory-metrics-'+kind;toolbar.querySelector('h2').after(summary);updateInventorySummary(kind)}
 updateAllocation();}
}
function metric(label,value,cls=''){return `<div class="metric ${cls}"><span>${label}</span><strong>${esc(value)}</strong></div>`}
function mountIPv4Calculator(){
 const section=document.createElement('section');section.className='subnet-calculator';section.innerHTML=`<div class="address-controls"><label>IPv4 address / prefix<input id="subnet-address" spellcheck="false" aria-label="IPv4 address and prefix" value="${esc(state.fields['ipv4:cidr']||'192.168.10.10/24')}"></label><div class="prefix-control"><label for="subnet-prefix">Prefix <strong id="subnet-prefix-value">/24</strong></label><input id="subnet-prefix" type="range" min="0" max="32" value="24"></div></div><div id="subnet-detail"></div>`;
 content.querySelector('.tool-title-row').after(section);
 const update=()=>{const box=$('subnet-detail');try{const c=ipv4cidr($('subnet-address').value),[first,last,hosts]=usable(c.net,c.p,c.size);state.fields['ipv4:cidr']=$('subnet-address').value;checkpoint();$('subnet-prefix').value=c.p;$('subnet-prefix-value').textContent='/'+c.p;
 const bits=c.ip.toString(2).padStart(32,'0');box.innerHTML=`<div class="address-hero"><span class="eyebrow">NETWORK</span><div class="network-address">${ip4(c.net)}<span>/${c.p}</span></div><div class="address-badges"><span>${hosts.toLocaleString('en-US')} usable ${hosts===1?'address':'addresses'}</span><span>${c.p} network / ${32-c.p} host bits</span></div></div><div class="address-bitstrip" aria-label="Address bits: ${c.p} network bits and ${32-c.p} host bits">${[...bits].map((v,i)=>`<button type="button" data-prefix-bit="${i+1}" class="${i<c.p?'network-bit':'host-bit'} ${i%8===0?'octet-start':''}" title="Set prefix /${i+1}" aria-label="Set prefix /${i+1}">${v}</button>`).join('')}</div><div class="bit-legend"><span>Network</span><span>Host</span></div><div class="subnet-metrics">${metric('Subnet mask',ip4(c.mask))}${metric('Wildcard',ip4((~c.mask)>>>0))}${metric('First usable',first)}${metric('Last usable',last)}${metric('Broadcast',c.p>=31?'Not used':ip4(c.net+c.size-1))}${metric('Total addresses',c.size.toLocaleString('en-US'))}</div>`;
 }catch(e){box.innerHTML=`<div class="inline-error" role="alert">${esc(e.message)}</div>`}};
 $('subnet-detail').onclick=e=>{const bit=e.target.closest('[data-prefix-bit]');if(!bit)return;$('subnet-address').value=$('subnet-address').value.split('/')[0]+'/'+bit.dataset.prefixBit;update();$('subnet-detail').querySelector('[data-prefix-bit="'+bit.dataset.prefixBit+'"]')?.focus()};
 $('subnet-address').oninput=update;$('subnet-address').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();update()}};$('subnet-prefix').oninput=()=>{const address=$('subnet-address').value.split('/')[0];$('subnet-address').value=address+'/'+$('subnet-prefix').value;update()};update();
}
function updateIPv6Visual(parts,p,net){const box=$('ipv6-overview');if(!box)return;const ip=parse6(parts.join(':'));box.innerHTML=`<span class="eyebrow">IPv6 ADDRESS</span><div class="network-address ipv6-address">${format6(ip)}<span>/${p}</span></div><div class="address-badges"><span>${p} network bits</span><span>${128-p} interface bits</span><span>Block ${selectedGroup+1} / 8</span></div><div class="ipv6-network"><span>Network</span><strong>${format6(net)}/${p}</strong></div>`}
function updateInventorySummary(kind){const badge=$('inventory-metrics-'+kind);if(!badge)return;const rows=ensureInventory(kind);const devices=new Set(rows.map(r=>r[0].trim()).filter(Boolean));badge.textContent=`${devices.size} ${devices.size===1?'device':'devices'} · ${rows.length} ${rows.length===1?'interface':'interfaces'}`;const table=$('inventory-'+kind);table?.querySelectorAll('tbody tr').forEach((tr,i)=>{const vlan=rows[+tr.dataset.row]?.[4]?.trim();const hash=vlan?[...vlan].reduce((n,c)=>n*31+c.charCodeAt(0),0)>>>0:null;tr.style.setProperty('--row-color',hash===null?'#60798e':plannerColors(hash));tr.classList.toggle('empty-entry',!rows[+tr.dataset.row])})}
function updateAllocation(){const overview=$('allocation-overview');if(!overview)return;const table=active==='vlsm'?$('vlsm-grid'):$('results')?.closest('table');if(!table)return;if($('status')?.classList.contains('error')){overview.innerHTML='';return}const rows=[...table.tBodies[0].rows].filter(tr=>active!=='vlsm'||tr.cells[2].textContent.trim());const count=rows.length;
 try{let total,used,segments=[],parentLabel=$('parent').value;if(active==='v6flsm'){const parent=cidr6(parentLabel),target=+$('target').value;total=1n<<BigInt(target-parent.p);used=BigInt(count);segments=rows.map((tr,i)=>{tr.style.setProperty('--row-color',plannerColors(i));return{label:tr.cells[1].textContent,color:plannerColors(i),weight:1}});}
 else{const text=parentLabel.includes('/')?parentLabel:parentLabel+'/0';const parent=ipv4cidr(text);total=parentLabel.includes('/')?parent.size:2**32-parseIPv4(parentLabel);used=0;segments=rows.map((tr,i)=>{const prefix=+(tr.cells[3]?.textContent||'').replace('/',''),p=active==='flsm'?+(tr.cells[2].textContent.replace('/','')):prefix;const weight=2**(32-p);used+=weight;tr.style.setProperty('--row-color',plannerColors(i));const label=active==='flsm'?tr.cells[1].textContent:(tr.cells[0].textContent||'LAN '+(i+1));const network=active==='flsm'?tr.cells[1].textContent:tr.cells[2].textContent;const match=chartData().subnets.find(s=>s.name===label||s.cidr===network+'/'+p);const color=match?lanColor(match):plannerColors(i);tr.style.setProperty('--row-color',color);return{label,weight,color,start:parseIPv4(network)}})}
 if(active!=='v6flsm')segments.sort((a,b)=>a.start-b.start);const ratio=typeof total==='bigint'?Number(used*10000n/total)/100:Number(used)/Number(total)*100;const remainder=typeof total==='bigint'?total-used:total-used;const unit=active==='v6flsm'?'subnets':'addresses';overview.innerHTML=`<div class="allocation-top"><div><span class="eyebrow">ADDRESS ALLOCATION</span><strong>${esc(parentLabel)}</strong></div><div class="allocation-numbers"><span><b>${count}</b> planned</span><span><b>${used.toLocaleString('en-US')}</b> ${unit} used</span><span><b>${remainder.toLocaleString('en-US')}</b> unallocated</span></div></div><div class="allocation-track" aria-label="${ratio.toFixed(1)} percent allocated"><div class="allocation-used" style="width:${Math.min(100,ratio)}%">${segments.slice(0,200).map(x=>`<span style="flex:${x.weight};background:${x.color}" title="${esc(x.label)}"></span>`).join('')}</div></div><div class="allocation-legend">${segments.slice(0,8).map(x=>`<span><i style="background:${x.color}"></i>${esc(x.label)}</span>`).join('')}${segments.length>8?`<span>+${segments.length-8} more</span>`:''}<span class="allocation-free">${ratio.toFixed(1)}% allocated</span></div>`;
 }catch{overview.innerHTML=''}
}

function chartData(){if(!state.networkChart||!Array.isArray(state.networkChart.subnets)||!Array.isArray(state.networkChart.devices)||!Array.isArray(state.networkChart.entries))state.networkChart={subnets:[],devices:[],entries:[],counter:0};return state.networkChart}
function chartId(){return 'nc'+crypto.randomUUID()}
function chartSubnetInfo(cidr){if(cidr.includes(':')){const c=cidr6(cidr),net=(c.ip>>BigInt(128-c.p))<<BigInt(128-c.p);return{prefix:c.p,cidr:format6(net)+'/'+c.p,small:c.p>=126,ipv6:true,net,size:1n<<BigInt(128-c.p)}}const c=ipv4cidr(cidr);return{...c,prefix:c.p,cidr:ip4(c.net)+'/'+c.p,small:c.p>=30,ipv6:false}}
function chartDevice(entry){return chartData().devices.find(d=>d.id===entry.device)||{name:'Unknown device',type:'PC'}}
function chartLabel(entry){const subnet=chartData().subnets.find(s=>s.id===entry.subnet);return chartDevice(entry).name+(entry.port?' · '+entry.port:'')+' — '+(subnet?.name||'Subnet')}
function chartSave(){const groupKey=window.DevDenCollab?.sshStorageKey?.(),key=groupKey||toolkitStorageKey('devden-local-ssh-solo-v1');try{const stored=JSON.parse(toolkitStore.getItem(key)||'{}');for(const s of chartData().subnets){if(Array.isArray(s.sshEntries)){const id=groupKey?s.id:JSON.stringify([s.id,s.cidr||'',s.name||'']);stored[id]=structuredClone(s.sshEntries)}}toolkitStore.setItem(key,JSON.stringify(stored))}catch(e){storageWarning('local SSH logins',e)}checkpoint()}
function restoreLocalChartSSH(target){const groupKey=window.DevDenCollab?.sshStorageKey?.(),key=groupKey||toolkitStorageKey('devden-local-ssh-solo-v1');try{const stored=JSON.parse(toolkitStore.getItem(key)||'{}');for(const subnet of target.networkChart?.subnets||[]){const id=groupKey?subnet.id:JSON.stringify([subnet.id,subnet.cidr||'',subnet.name||'']);if(Array.isArray(stored[id])&&(groupKey||!subnet.sshEntries?.length))subnet.sshEntries=structuredClone(stored[id])}}catch(e){console.warn('Unable to restore local SSH entries',e)}}
function chartMove(id,delta){const list=chartData().subnets,i=list.findIndex(s=>s.id===id),to=i+delta;if(i<0||to<0||to>=list.length)return;list.splice(to,0,list.splice(i,1)[0]);chartSave();renderNetworkChart();document.querySelector(`[data-chart-subnet="${id}"] .chart-move-handle`)?.focus()}
function renderLegacyNetworkChart(){title('NETWORK CHART');const data=chartData();content.insertAdjacentHTML('beforeend',`<div class="chart-toolbar"><button id="chart-add-subnet" class="primary">+ Subnet</button><button id="chart-expand">⛶ Fullscreen</button><button id="chart-reset" class="quiet">Reset</button></div><div id="chart-board" class="chart-board" style="--chart-count:${Math.max(1,Math.min(5,data.subnets.length))}"></div>`);const board=$('chart-board');board.addEventListener('keydown',e=>{if(!e.target.matches('.chart-select'))return;const keys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];if(!keys.includes(e.key))return;const column=e.target.closest('.chart-subnet'),cols=[...board.querySelectorAll('.chart-subnet')],buttons=[...column.querySelectorAll('.chart-select')],index=buttons.indexOf(e.target);let next;if(e.key==='ArrowUp'||e.key==='ArrowDown')next=buttons[Math.max(0,Math.min(buttons.length-1,index+(e.key==='ArrowDown'?1:-1)))];else{const other=cols[cols.indexOf(column)+(e.key==='ArrowRight'?1:-1)];const peers=[...other?.querySelectorAll('.chart-select')||[]];next=peers[Math.min(index,peers.length-1)]}if(next){e.preventDefault();next.focus();next.click()}});
 if(!data.subnets.length){board.innerHTML='<div class="chart-empty"><h2>No subnets yet</h2><button id="chart-example">Load example</button></div>';$('chart-example').onclick=()=>{chartLoadExample();chartSave();renderNetworkChart()}}
 for(const [index,subnet] of data.subnets.entries()){let info;try{info=chartSubnetInfo(subnet.cidr)}catch{info={small:false}}const column=document.createElement('section');column.className='chart-subnet'+(info.small?' chart-small':'');column.dataset.chartSubnet=subnet.id;column.style.setProperty('--chart-color',TOPO_PALETTE[index%TOPO_PALETTE.length]);if(subnet.width)column.style.flexBasis=subnet.width+'px';const rows=data.entries.filter(e=>e.subnet===subnet.id);column.innerHTML=`<header class="chart-subnet-header"><div class="chart-column-actions"><button class="chart-move-handle" draggable="true" aria-label="Move ${esc(subnet.name)}" title="Drag to reorder · Left/Right keys">⠿</button><button data-col-move="-1" aria-label="Move ${esc(subnet.name)} left" ${index===0?'disabled':''}>‹</button><button data-col-move="1" aria-label="Move ${esc(subnet.name)} right" ${index===data.subnets.length-1?'disabled':''}>›</button><button class="chart-edit-subnet" aria-label="Edit ${esc(subnet.name)}" title="Edit subnet">⋯</button></div><h2>${esc(subnet.name)}</h2><div class="chart-cidr">${esc(subnet.cidr)}</div><details class="chart-subnet-info"><summary>Subnet details</summary><div>${subnet.gateway?`<label>Gateway <span>${esc(subnet.gateway)}</span></label>`:''}${!info.ipv6&&info.size?`<label>Usable <span>${usable(info.net,info.p,info.size).slice(0,2).join(' – ')}</span></label>`:''}${subnet.notes?`<p>${esc(subnet.notes)}</p>`:''}<button class="chart-edit-subnet">Edit subnet</button></div></details></header><div class="chart-devices-panel"><div class="chart-entry-list"></div><button class="chart-add-here">+ Device</button></div><div class="chart-ssh-entries"></div><button class="chart-add-ssh">+ SSH</button><button class="chart-resize-handle" aria-label="Resize ${esc(subnet.name)}" title="Drag to resize · Arrow keys adjust · Double-click resets">↔</button>`;
 chartRenderSSH(column,subnet);
 const resize=column.querySelector('.chart-resize-handle');resize.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();const start=e.clientX,width=column.getBoundingClientRect().width;resize.setPointerCapture(e.pointerId);const move=ev=>{subnet.width=Math.round(Math.max(145,Math.min(board.clientWidth||1600,width+ev.clientX-start)));column.style.flexBasis=subnet.width+'px'};const finish=()=>{resize.removeEventListener('pointermove',move);resize.removeEventListener('pointerup',finish);resize.removeEventListener('pointercancel',finish);chartSave()};resize.addEventListener('pointermove',move);resize.addEventListener('pointerup',finish);resize.addEventListener('pointercancel',finish)};resize.ondblclick=()=>{delete subnet.width;column.style.flexBasis='';chartSave()};resize.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();subnet.width=Math.max(145,Math.min(board.clientWidth||1600,(subnet.width||column.getBoundingClientRect().width)+(e.key==='ArrowRight'?10:-10)));column.style.flexBasis=subnet.width+'px';chartSave()}};
 const list=column.querySelector('.chart-entry-list'),visited=new Set();const draw=(entry,container,depth)=>{if(visited.has(entry.id))return;visited.add(entry.id);const group=document.createElement('div');group.className='chart-entry-group';const device=chartDevice(entry),peer=data.entries.find(e=>e.id===entry.connectedTo);let issue='';try{if(entry.ip){const c=chartSubnetInfo(subnet.cidr);if(c.ipv6){const ip=parse6(entry.ip.split('/')[0]);if(ip<c.net||ip>=c.net+c.size)issue='Outside subnet'}else{const ip=parseIPv4(entry.ip.split('/')[0]);if(ip<c.net||ip>=c.net+c.size)issue='Outside subnet';else if(c.p<31&&(ip===c.net||ip===c.net+c.size-1))issue='Network / broadcast address'}if(data.entries.some(e=>e.id!==entry.id&&e.subnet===entry.subnet&&e.ip?.split('/')[0]===entry.ip.split('/')[0]))issue='Duplicate address'}}catch{issue='Check IP address'}
 const row=document.createElement('article');row.className='chart-entry'+(issue?' chart-entry-warning':'');row.dataset.chartEntry=entry.id;row.innerHTML=`<button class="chart-select" aria-pressed="false"><span class="chart-device-icon">${topoIcon(device.type)}</span><span class="chart-device-text"><strong>${esc(device.name)}</strong><span class="chart-entry-ip">${esc(entry.ip||'—')}</span>${entry.port?`<span class="chart-entry-port">${esc(entry.port)}</span>`:''}</span></button>${peer?`<button class="chart-peer" data-chart-peer="${esc(peer.id)}" title="${esc(chartLabel(peer))}">↳ ${esc(chartDevice(peer).name)}${peer.subnet!==entry.subnet?' · '+esc(data.subnets.find(s=>s.id===peer.subnet)?.name||'Subnet')+' ↗':entry.peerPort?' · '+esc(entry.peerPort):''}</button>`:''}${issue?`<span class="chart-issue">${issue}</span>`:''}<details class="chart-entry-details"><summary>Details</summary><dl>${[['Type',device.type],['Interface',entry.port],['Peer',peer?chartLabel(peer):''],['Peer port',entry.peerPort],['DNS',entry.dns],['Role',entry.role],['IPv6 / other IP',entry.otherIp],['Notes',entry.notes],...(entry.fields||[]).map(f=>[f.name,f.value])].filter(x=>x[1]).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><button class="chart-edit-entry">Edit</button></details>`;
 row.querySelector('.chart-select').onclick=()=>chartHighlight(entry.id);row.querySelector('.chart-peer')?.addEventListener('click',()=>chartHighlight(peer.id,true));row.querySelector('.chart-edit-entry').onclick=()=>chartEntryEditor(entry.id);group.append(row);container.append(group);if(depth<25){const children=rows.filter(e=>e.connectedTo===entry.id&&!visited.has(e.id));if(children.length){const branch=document.createElement('div');branch.className='chart-branches';group.append(branch);children.forEach(e=>draw(e,branch,depth+1))}}};
 const sorted=[...rows].sort((a,b)=>{try{return parseIPv4(a.ip?.split('/')[0]||'0.0.0.0')-parseIPv4(b.ip?.split('/')[0]||'0.0.0.0')}catch{return 0}});sorted.filter(e=>!rows.some(r=>r.id===e.connectedTo)).forEach(e=>draw(e,list,0));sorted.forEach(e=>draw(e,list,0));
 if(!rows.length)list.innerHTML='<div class="chart-no-devices">No devices</div>';column.querySelectorAll('.chart-edit-subnet').forEach(b=>b.onclick=()=>chartSubnetEditor(subnet.id));column.querySelector('.chart-add-here').onclick=()=>chartEntryEditor(null,subnet.id);column.querySelectorAll('[data-col-move]').forEach(b=>b.onclick=()=>chartMove(subnet.id,+b.dataset.colMove));const handle=column.querySelector('.chart-move-handle');handle.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();chartMove(subnet.id,e.key==='ArrowLeft'?-1:1)}};handle.ondragstart=e=>{e.dataTransfer.setData('text/x-chart-subnet',subnet.id);e.dataTransfer.effectAllowed='move'};column.ondragover=e=>{if([...e.dataTransfer.types].includes('text/x-chart-subnet')){e.preventDefault();e.dataTransfer.dropEffect='move';column.classList.add('chart-drop-target')}};column.ondragleave=()=>column.classList.remove('chart-drop-target');column.ondrop=e=>{e.preventDefault();const id=e.dataTransfer.getData('text/x-chart-subnet'),from=data.subnets.findIndex(s=>s.id===id),to=data.subnets.findIndex(s=>s.id===subnet.id);if(from>=0&&to>=0&&from!==to){data.subnets.splice(to,0,data.subnets.splice(from,1)[0]);chartSave();renderNetworkChart()}column.classList.remove('chart-drop-target')};board.append(column)}
 $('chart-add-subnet').onclick=()=>chartSubnetEditor();$('chart-reset').onclick=()=>{if(!confirm('Clear all LAN subnets, devices and interfaces?'))return;state.networkChart={subnets:[],devices:[],entries:[],counter:0};chartSave();renderNetworkChart()};$('chart-expand').textContent=document.body.classList.contains('chart-fullscreen')?'⛶ Exit fullscreen':'⛶ Fullscreen';$('chart-expand').onclick=()=>{document.body.classList.toggle('chart-fullscreen');$('chart-expand').textContent=document.body.classList.contains('chart-fullscreen')?'⛶ Exit fullscreen':'⛶ Fullscreen'};
}
function chartHighlight(id,scroll=false){const data=chartData(),selected=data.entries.find(e=>e.id===id);if(!selected)return;const same=new Set(data.entries.filter(e=>e.device===selected.device).map(e=>e.id)),related=new Set();for(const entry of data.entries){if(same.has(entry.id)&&entry.connectedTo)related.add(entry.connectedTo);if(same.has(entry.connectedTo))related.add(entry.id)}content.querySelectorAll('[data-chart-entry]').forEach(row=>{const isSame=same.has(row.dataset.chartEntry),isRelated=related.has(row.dataset.chartEntry);row.classList.toggle('chart-highlight',isSame);row.classList.toggle('chart-related',!isSame&&isRelated);row.querySelector('.chart-select').setAttribute('aria-pressed',String(isSame))});if(scroll)content.querySelector(`[data-chart-entry="${id}"]`)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'})}
function chartDialog(label,markup,onSave){$('chart-dialog')?.remove();const dialog=document.createElement('dialog');dialog.id='chart-dialog';dialog.dataset.mergeSafe='true';dialog.setAttribute('aria-label',label);dialog.innerHTML=`<form><header><h2>${esc(label)}</h2><button type="button" id="chart-dialog-close" aria-label="Close">×</button></header>${markup}<p class="chart-form-error" role="alert" hidden></p><footer><button type="button" id="chart-dialog-delete" hidden>Delete</button><button type="button" id="chart-dialog-cancel">Cancel</button><button type="submit" class="primary">Save</button></footer></form>`;document.body.append(dialog);dialog.querySelector('#chart-dialog-close').onclick=()=>dialog.close();dialog.querySelector('#chart-dialog-cancel').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.querySelector('form').onsubmit=e=>{e.preventDefault();try{onSave(new FormData(e.target));chartSave();dialog.close();if(active==='chart')renderNetworkChart()}catch(err){const box=dialog.querySelector('.chart-form-error');box.hidden=false;box.textContent=err.message}};dialog.showModal();return dialog}
function chartField(label,name,value='',type='text'){return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${['name','cidr'].includes(name)?'required':''}></label>`}
function chartSubnetEditor(id){const data=chartData(),subnet=data.subnets.find(s=>s.id===id);const dialog=chartDialog(subnet?'Edit subnet':'Add subnet',`<div class="chart-form-grid">${chartField('Name','name',subnet?.name||'LAN '+(data.subnets.length+1))}${chartField('Network / prefix','cidr',subnet?.cidr||'192.168.'+(data.subnets.length+1)+'.0/24')}${chartField('Column width (px, blank = automatic)','width',subnet?.width||'','number')}${chartField('Gateway (optional)','gateway',subnet?.gateway||'')}</div><label>Notes<textarea name="notes" rows="2">${esc(subnet?.notes||'')}</textarea></label>`,form=>{const name=String(form.get('name')).trim();if(!name)throw Error('Enter a subnet name');const info=chartSubnetInfo(String(form.get('cidr')).trim()),record={id:subnet?.id||chartId(),name,cidr:info.cidr,width:form.get('width')?Math.max(145,Math.min(2000,Number(form.get('width'))||145)):null,gateway:String(form.get('gateway')).trim(),notes:String(form.get('notes')).trim()};if(subnet)Object.assign(subnet,record);else data.subnets.push(record)});const advanced=document.createElement('details');advanced.className='chart-extra-options';advanced.innerHTML='<summary>More details</summary><div class="chart-form-grid"></div>';for(const name of ['width','gateway'])advanced.lastElementChild.append(dialog.querySelector(`[name="${name}"]`).closest('label'));advanced.append(dialog.querySelector('[name="notes"]').closest('label'));dialog.querySelector('form>footer').before(advanced);if(!subnet)dialog.querySelector('[type="submit"]').textContent='Add';if(subnet){const b=dialog.querySelector('#chart-dialog-delete');b.hidden=false;b.onclick=()=>{if(!confirm('Delete '+subnet.name+' and its interface entries?'))return;const ids=new Set(data.entries.filter(e=>e.subnet===id).map(e=>e.id));data.entries=data.entries.filter(e=>!ids.has(e.id));for(const e of data.entries)if(ids.has(e.connectedTo))e.connectedTo='';data.subnets=data.subnets.filter(s=>s.id!==id);chartSave();dialog.close();renderNetworkChart()}}}
function chartEntryEditor(id,subnetId){const data=chartData(),entry=data.entries.find(e=>e.id===id),device=entry?chartDevice(entry):null;if(!data.subnets.length)return;const selectedSubnet=entry?.subnet||subnetId||data.subnets[0].id;const dialog=chartDialog(entry?'Edit device':'Add device',`<div class="chart-form-grid"><label>Subnet<select name="subnet">${data.subnets.map(s=>`<option value="${s.id}" ${s.id===selectedSubnet?'selected':''}>${esc(s.name)} · ${esc(s.cidr)}</option>`).join('')}</select></label><label>Device<select name="device" id="chart-device-choice"><option value="new">+ New device</option>${data.devices.map(d=>`<option value="${d.id}" ${d.id===entry?.device?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label>${chartField('Device name','name',device?.name||'')}<label>Device type<select name="type">${TOPO_TYPES.map(t=>`<option ${t===(device?.type||'PC')?'selected':''}>${t}</option>`).join('')}</select></label>${chartField('IP address (optional)','ip',entry?.ip||'')}${chartField('Interface / port','port',entry?.port||'')}<label>Connected to<select name="connectedTo"><option value="">Not specified</option>${data.entries.filter(e=>e.id!==id).map(e=>`<option value="${e.id}" ${entry?.connectedTo===e.id?'selected':''}>${esc(chartLabel(e))}</option>`).join('')}</select></label>${chartField('Peer port (optional)','peerPort',entry?.peerPort||'')}${chartField('DNS','dns',entry?.dns||'')}${chartField('Role','role',entry?.role||'')}${chartField('IPv6 / other IP','otherIp',entry?.otherIp||'')}</div><label>Notes<textarea name="notes" rows="2">${esc(entry?.notes||'')}</textarea></label><div id="chart-custom-fields"></div><button type="button" id="chart-add-field">+ Custom field</button>`,form=>{const deviceId=String(form.get('device')),name=String(form.get('name')).trim(),type=String(form.get('type'));if(!name)throw Error('Enter a device name');const subnet=String(form.get('subnet'));if(!data.subnets.some(s=>s.id===subnet))throw Error('Choose a subnet');const connectedTo=String(form.get('connectedTo'));if(connectedTo===id)throw Error('An interface cannot connect to itself');const record={id:entry?.id||chartId(),device:deviceId==='new'?chartId():deviceId,subnet,connectedTo};for(const key of ['ip','port','peerPort','dns','role','otherIp','notes'])record[key]=String(form.get(key)||'').trim();if(record.ip){const ip=record.ip.split('/')[0];if(ip.includes(':'))parse6(ip);else parseIPv4(ip)}record.fields=[...dialog.querySelectorAll('.chart-custom-field')].map(row=>({name:row.querySelector('[data-field-name]').value.trim(),value:row.querySelector('[data-field-value]').value.trim()})).filter(f=>f.name||f.value);const old=data.devices.find(d=>d.id===record.device);if(old)Object.assign(old,{name,type});else data.devices.push({id:record.device,name,type});if(entry)Object.assign(entry,record);else data.entries.push(record)});
 const extras=document.createElement('details');extras.className='chart-extra-options';extras.innerHTML='<summary>More details</summary><div class="chart-form-grid"></div>';for(const name of ['subnet','device','port','peerPort','dns','role','otherIp']){const input=dialog.querySelector(`[name="${name}"]`);if(input)extras.lastElementChild.append(input.closest('label'))}extras.append(dialog.querySelector('[name="notes"]').closest('label'),dialog.querySelector('#chart-custom-fields'),dialog.querySelector('#chart-add-field'));dialog.querySelector('form>footer').before(extras);if(!entry)dialog.querySelector('[type="submit"]').textContent='Add';
 const addField=(field={name:'',value:''})=>{const row=document.createElement('div');row.className='chart-custom-field';row.innerHTML=`<input aria-label="Custom field name" placeholder="Field name" data-field-name value="${esc(field.name)}"><input aria-label="Custom field value" placeholder="Value" data-field-value value="${esc(field.value)}"><button type="button" aria-label="Remove field">×</button>`;row.querySelector('button').onclick=()=>row.remove();dialog.querySelector('#chart-custom-fields').append(row)};(entry?.fields||[]).forEach(addField);dialog.querySelector('#chart-add-field').onclick=()=>addField();dialog.querySelector('#chart-device-choice').onchange=e=>{const found=data.devices.find(d=>d.id===e.target.value);dialog.querySelector('[name="name"]').value=found?.name||'';dialog.querySelector('[name="type"]').value=found?.type||'PC'};if(entry){const b=dialog.querySelector('#chart-dialog-delete');b.hidden=false;b.onclick=()=>{if(!confirm('Remove this interface from the chart?'))return;data.entries=data.entries.filter(e=>e.id!==id);for(const e of data.entries)if(e.connectedTo===id)e.connectedTo='';chartSave();dialog.close();renderNetworkChart()}}}
function chartLoadExample(){const data={subnets:[],devices:[],entries:[],counter:100};state.networkChart=data;for(let i=0;i<5;i++)data.subnets.push({id:'s'+i,name:['HQ','Servers','Guests','R1 ↔ R2','R2 loopback'][i],cidr:['192.168.1.0/26','192.168.2.0/28','192.168.5.0/27','10.0.0.0/30','10.255.0.2/32'][i],vlan:['1','2','5','',''][i],gateway:['192.168.1.1','192.168.2.1','192.168.5.1','',''][i],notes:''});data.devices=[{id:'r1',name:'R1',type:'Router'},{id:'r2',name:'R2',type:'Router'},{id:'sw1',name:'SW1',type:'Switch'},{id:'sw2',name:'SW2',type:'Switch'},{id:'pc1',name:'PC-01',type:'PC'},{id:'dc1',name:'DC1',type:'Server'},{id:'lap1',name:'LAP-01',type:'Laptop'}];const entry=(id,device,subnet,ip,port,connectedTo='',peerPort='')=>data.entries.push({id,device,subnet,ip,port,connectedTo,peerPort,fields:[]});entry('r1lan','r1','s0','192.168.1.1','Gi0/0');entry('sw1lan','sw1','s0','192.168.1.2','VLAN 1','r1lan','Gi0/0');entry('pc1lan','pc1','s0','192.168.1.10','Ethernet0','sw1lan','Fa0/3');entry('r2srv','r2','s1','192.168.2.1','Gi0/1.2','r2wan','Gi0/0');entry('sw2srv','sw2','s1','','VLAN 2','r2srv','Gi0/1.2');entry('dc1srv','dc1','s1','192.168.2.2','Ethernet0','sw2srv','Fa0/2');entry('r2guest','r2','s2','192.168.5.1','Gi0/1.5','r2wan','Gi0/0');entry('lap1guest','lap1','s2','192.168.5.10','Wi-Fi','r2guest');entry('r1wan','r1','s3','10.0.0.1','Gi0/2');entry('r2wan','r2','s3','10.0.0.2','Gi0/0','r1wan','Gi0/2');entry('r2loop','r2','s4','10.255.0.2','Loopback0');data.entries.find(e=>e.id==='dc1srv').fields=[{name:'Services',value:'AD DS · DNS'},{name:'Domain',value:'greyzone.local'}]}
document.addEventListener('keydown',e=>{if(active!=='chart'||$('chart-dialog'))return;if(e.key==='Escape'){document.body.classList.remove('chart-fullscreen');$('chart-expand').textContent='⛶ Fullscreen';content.querySelectorAll('.chart-highlight,.chart-related').forEach(row=>{row.classList.remove('chart-highlight','chart-related');row.querySelector('.chart-select')?.setAttribute('aria-pressed','false')})}});

function chartEyeIcon(revealed=false){return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>${revealed?'<path d="M3 3l18 18"/>':''}</svg>`}
function chartBindEye(button,input){const mask=()=>{input.type='password';button.innerHTML=chartEyeIcon();button.setAttribute('aria-label','Show password');button.setAttribute('aria-pressed','false')};mask();button.onclick=()=>{const show=input.type==='password';input.type=show?'text':'password';button.innerHTML=chartEyeIcon(show);button.setAttribute('aria-label',show?'Hide password':'Show password');button.setAttribute('aria-pressed',String(show))};return mask}
function chartRenderSSH(column,subnet){if(!Array.isArray(subnet.sshEntries)){subnet.sshEntries=[];if(subnet.ssh&&(subnet.ssh.username||subnet.ssh.password))subnet.sshEntries.push({id:chartId(),...subnet.ssh});delete subnet.ssh}const list=column.querySelector('.chart-ssh-entries');const draw=()=>{list.innerHTML='';for(const login of subnet.sshEntries){const details=document.createElement('details');details.className='chart-ssh-login';details.dataset.sshId=login.id;details.innerHTML=`<summary><span>SSH</span><strong>${esc(login.name||login.host||'Login')}</strong></summary><div class="chart-ssh-panel"><label>IP<input data-ssh="ip" readonly value="${esc(login.ip||login.host||'')}" autocomplete="off" spellcheck="false"></label><label>Username<input data-ssh="username" readonly value="${esc(login.username||'')}" autocomplete="off"></label><label>Password<div class="chart-password-wrap"><input data-ssh="password" type="password" readonly value="${esc(login.password||'')}" autocomplete="off" aria-label="SSH password"><button type="button" class="chart-show-password"></button></div></label><div class="chart-ssh-actions"><button type="button" class="chart-edit-ssh">Edit</button><button type="button" class="chart-remove-ssh">Remove</button></div></div>`;const mask=chartBindEye(details.querySelector('.chart-show-password'),details.querySelector('[data-ssh="password"]'));details.querySelector('summary').onclick=()=>{if(details.open)mask()};details.addEventListener('toggle',()=>{if(!details.open)mask()});details.querySelector('.chart-edit-ssh').onclick=()=>form(login,details);details.querySelector('.chart-remove-ssh').onclick=()=>{if(!confirm('Remove this SSH login?'))return;subnet.sshEntries=subnet.sshEntries.filter(x=>x.id!==login.id);chartSave();draw()};list.append(details)}};
 const form=(login=null,details=null)=>{list.querySelector('.chart-ssh-draft')?.remove();list.querySelectorAll('.chart-ssh-login').forEach(d=>d.hidden=false);if(details)details.hidden=true;const draft=document.createElement('form');draft.className='chart-ssh-draft chart-ssh-panel';draft.innerHTML=`<label>Device name<input data-ssh="name" placeholder="Device name" value="${esc(login?.name||login?.host||'')}" required autocomplete="off"></label><label>IP<input data-ssh="ip" value="${esc(login?.ip||login?.host||'')}" autocomplete="off" spellcheck="false"></label><label>Username<input data-ssh="username" value="${esc(login?.username||'')}" autocomplete="off" spellcheck="false"></label><label>Password<div class="chart-password-wrap"><input data-ssh="password" type="password" value="${esc(login?.password||'')}" autocomplete="off" aria-label="SSH password"><button type="button" class="chart-show-password"></button></div></label><div class="chart-ssh-actions"><button type="button" class="chart-cancel-ssh">Cancel</button><button type="submit" class="chart-save-ssh">${login?'Save':'Add'}</button></div>`;chartBindEye(draft.querySelector('.chart-show-password'),draft.querySelector('[data-ssh="password"]'));draft.querySelector('.chart-cancel-ssh').onclick=()=>{draft.remove();if(details)details.hidden=false};draft.onsubmit=e=>{e.preventDefault();const name=draft.querySelector('[data-ssh="name"]').value.trim();if(!name){draft.querySelector('[data-ssh="name"]').focus();return}const values={name,ip:draft.querySelector('[data-ssh="ip"]').value.trim(),username:draft.querySelector('[data-ssh="username"]').value,password:draft.querySelector('[data-ssh="password"]').value};if(login)Object.assign(login,values);else subnet.sshEntries.push({id:chartId(),...values});chartSave();draw()};list.append(draft);draft.querySelector('input').focus()};draw();column.querySelector('.chart-add-ssh').onclick=()=>form();}

function topoMirrorColumns(mirror){const data=chartData(),ids=Array.isArray(mirror.sourceIds)?mirror.sourceIds:[];const ordered=[...data.subnets.filter(s=>ids.includes(s.id)),...ids.filter(id=>!data.subnets.some(s=>s.id===id)).map(id=>({id,name:'Source removed',cidr:'',missing:true}))];return ordered.map(subnet=>{const index=data.subnets.findIndex(s=>s.id===subnet.id),entries=data.entries.filter(e=>e.subnet===subnet.id),seen=new Set(),rows=[];const visit=(entry,depth,parentIndex=-1)=>{if(seen.has(entry.id))return;seen.add(entry.id);const device=chartDevice(entry),peer=data.entries.find(e=>e.id===entry.connectedTo);const ownIndex=rows.length;rows.push({parentIndex,name:String(device.name||''),type:TOPO_TYPES.includes(device.type)?device.type:'PC',ip:String(entry.ip||''),port:String(entry.port||''),peer:peer?String(chartDevice(peer).name)+(entry.peerPort?' · '+String(entry.peerPort):''):'',depth:Math.min(depth,3)});entries.filter(e=>e.connectedTo===entry.id).forEach(e=>visit(e,depth+1,ownIndex))};const sorted=[...entries].sort((a,b)=>{try{return parseIPv4(a.ip?.split('/')[0]||'0.0.0.0')-parseIPv4(b.ip?.split('/')[0]||'0.0.0.0')}catch{return 0}});sorted.filter(e=>!entries.some(p=>p.id===e.connectedTo)).forEach(e=>visit(e,0));sorted.forEach(e=>visit(e,0));return{name:String(subnet.name||''),cidr:String(subnet.cidr||''),gateway:String(subnet.gateway||''),color:index<0?'#87929b':lanColor(subnet,index),missing:!!subnet.missing,rows}})}
function topoMirrorLayout(mirror){const columns=topoMirrorColumns(mirror);return{columns,width:Math.max(220,columns.length*220+(columns.length-1)*10),height:Math.max(170,...columns.map(col=>111+Math.max(1,col.rows.length)*76))}}
function topoMirrorNode(mirror){const layout=topoMirrorLayout(mirror),node=document.createElement('div');
 if(Number.isFinite(mirror.w)&&Number.isFinite(mirror.h)&&mirror.w>12&&mirror.h>12){
  const scale=Math.min((mirror.w-12)/layout.width,(mirror.h-12)/layout.height);
  const fitW=Math.round(layout.width*scale+12),fitH=Math.round(layout.height*scale+12);
  if(Math.abs(mirror.w-fitW)>3||Math.abs(mirror.h-fitH)>3){mirror.w=fitW;mirror.h=fitH;}
 }node.className='topo-note topo-chart-mirror'+(topoContains('note',mirror.id)?' selected':'')+(mirror.locked?' locked':'');node.dataset.note=mirror.id;node.tabIndex=0;node.setAttribute('aria-label','LAN table mirror, read-only');Object.assign(node.style,{left:mirror.x+'px',top:mirror.y+'px',width:mirror.w+'px',height:mirror.h+'px'});const scale=Math.min((mirror.w-12)/layout.width,(mirror.h-12)/layout.height);node.innerHTML=`<div class="topo-mirror-content" style="width:${layout.width}px;height:${layout.height}px;transform:scale(${Math.max(.05,scale)})"><div class="topo-mirror-columns">${layout.columns.map(col=>`<section class="topo-mirror-column" style="--mirror-color:${col.color}"><header><strong>${esc(col.name)}</strong><span>${esc(col.cidr||'No source available')}</span>${col.gateway?`<small>Gateway · ${esc(col.gateway)}</small>`:''}</header><div class="topo-mirror-entries">${topoMirrorConnectorSVG(col.rows)}${col.rows.length?col.rows.map(row=>`<div class="topo-mirror-entry" style="margin-left:${row.depth*18}px"><span class="topo-mirror-icon">${topoIcon(row.type)}</span><div><strong>${esc(row.name)}</strong><span>${esc(row.ip||'—')}</span>${row.port?`<small>${esc(row.port)}</small>`:''}${row.peer?`<small>via ${esc(row.peer)}</small>`:''}</div></div>`).join(''):`<div class="topo-mirror-empty">${col.missing?'Source removed':'No devices'}</div>`}</div></section>`).join('')}</div></div><div class="topo-zone-resize topo-mirror-resize" title="Resize mirror"></div>`;return node}
function topoInsertChartMirror(){const data=chartData();$('topo-mirror-picker')?.remove();const dialog=document.createElement('dialog');dialog.id='topo-mirror-picker';dialog.setAttribute('aria-label','Insert LAN table');dialog.innerHTML=`<form><header><h2>Insert LAN table</h2></header>${data.subnets.length?`<div class="topo-mirror-choices">${data.subnets.map((subnet,index)=>`<label style="--choice-color:${lanColor(subnet,index)}"><input type="checkbox" name="source" value="${esc(subnet.id)}"><span><strong>${esc(subnet.name)}</strong><small>${esc(subnet.cidr)}</small></span></label>`).join('')}</div>`:'<p>Add a LAN first.</p>'}<p id="topo-mirror-error" role="alert" hidden>Choose at least one column.</p><footer><button type="button" id="topo-mirror-cancel">Cancel</button><button type="submit" ${data.subnets.length?'':'disabled'}>Insert</button></footer></form>`;document.body.append(dialog);dialog.querySelector('#topo-mirror-cancel').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.querySelector('form').onsubmit=e=>{e.preventDefault();const ids=[...dialog.querySelectorAll('input:checked')].map(input=>input.value);if(!ids.length){dialog.querySelector('#topo-mirror-error').hidden=false;return}topoCheckpoint();const inserted=[];for(const [index,sourceId] of ids.entries()){const mirror={id:'n'+crypto.randomUUID(),type:'chartMirror',sourceIds:[sourceId],x:100+($('topo-viewport').scrollLeft/topoZoom),y:90+($('topo-viewport').scrollTop/topoZoom),scope:'both',locked:false};const natural=topoMirrorLayout(mirror),scale=Math.min(1,950/natural.width);mirror.w=Math.ceil(natural.width*scale+12);mirror.h=Math.ceil(natural.height*scale+12);mirror.x+=index*260;topo.notes.push(mirror);inserted.push({kind:'note',id:mirror.id})}topoSelection=inserted;topoSelected=inserted[0];topoSave();dialog.close();topoRefresh();$('topo-board').focus({preventScroll:true})};dialog.showModal()}
function topoDrawMirrorPNG(context,mirror,layoutOverride=null){const layout=layoutOverride||topoMirrorLayout(mirror),scale=Math.max(.05,Math.min((mirror.w-12)/layout.width,(mirror.h-12)/layout.height));context.save();context.translate(mirror.x+6,mirror.y+6);context.scale(scale,scale);context.textAlign='left';context.textBaseline='alphabetic';const text=(value,x,y,width,font,color)=>{context.font=font;context.fillStyle=color;let result=String(value);while(result.length&&context.measureText(result).width>width)result=result.slice(0,-1);if(result!==String(value))result=result.slice(0,-1)+'…';context.fillText(result,x,y)};layout.columns.forEach((col,index)=>{const x=index*230;context.fillStyle='#2c3036';context.fillRect(x,0,220,layout.height);context.fillStyle=col.color+'12';context.fillRect(x,0,220,layout.height);context.fillStyle=col.color;context.fillRect(x,0,220,3);text(col.name,x+12,26,196,'600 15px Segoe UI, Arial, sans-serif','#edf2f7');text(col.cidr||'No source available',x+12,48,196,'12px Consolas, monospace','#d2dce6');if(col.gateway)text('Gateway · '+col.gateway,x+12,68,196,'11px Segoe UI, Arial, sans-serif','#aabac9');context.strokeStyle='#56616d';context.lineWidth=1;context.beginPath();context.moveTo(x,83);context.lineTo(x+220,83);context.stroke();if(!col.rows.length)text(col.missing?'Source removed':'No devices',x+12,112,196,'12px Segoe UI, Arial, sans-serif','#aabac9');context.strokeStyle=col.color;context.lineWidth=1;for(const segment of topoMirrorConnectors(col.rows)){context.beginPath();context.moveTo(x+segment.x,83+segment.y1);context.lineTo(x+segment.x,83+segment.y2);context.lineTo(x+segment.endX,83+segment.y2);context.stroke()}for(const [rowIndex,row]of col.rows.entries()){const indent=row.depth*18,y=94+rowIndex*76,left=x+12+indent;context.strokeStyle=col.color;context.lineWidth=1.2;context.strokeRect(left+2,y+2,12,12);const textLeft=left+24;text(row.name,textLeft,y+12,172-indent,'600 13px Segoe UI, Arial, sans-serif','#edf2f7');text(row.ip||'—',textLeft,y+30,172-indent,'12px Consolas, monospace','#c6d6e4');if(row.port)text(row.port,textLeft,y+46,172-indent,'11px Consolas, monospace','#aabac9');if(row.peer)text('via '+row.peer,textLeft,y+61,172-indent,'11px Segoe UI, Arial, sans-serif','#aabac9')}});context.restore()}
window.addEventListener('storage',event=>{if(window.DevDenCollab?.isGroupActive?.()||event.key!==toolkitStorageKey('devden-toolkit-v2')||active!=='topology')return;try{const saved=event.newValue?JSON.parse(event.newValue):null;const chart=saved?.networkChart;state.networkChart=chart&&Array.isArray(chart.subnets)&&Array.isArray(chart.devices)&&Array.isArray(chart.entries)?chart:{subnets:[],devices:[],entries:[],counter:0};topoRefresh()}catch{}});

function navIcon(key){const shapes={vlan:'<rect x="3" y="4" width="18" height="6" rx="1"/><rect x="3" y="14" width="18" height="6" rx="1"/><path d="M7 7h2m4 0h4M7 17h2m4 0h4M12 10v4"/>',export:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M14 2v6h6M10 15h12m-4-4 4 4-4 4"/>',wizard:'<path d="M3 19 14 8m-3-3 2-2 2 2-2 2-2-2zm7 7 2-2 2 2-2 2-2-2zM3 11l2-2 2 2-2 2-2-2z"/>',verify:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="m8 12 3 3 5-6"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/><circle cx="12" cy="12" r="7"/>',workspace:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M10 9v12"/>',audit:'<path d="M12 3 3 7v5c0 5 4 8 9 10 5-2 9-5 9-10V7z"/><path d="m8 12 3 3 5-6"/>',config:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',matrix:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',ipv4:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',vlsm:'<path d="M5 3v18M5 7h13M5 17h13"/><rect x="16" y="4" width="5" height="6" rx="1"/><rect x="16" y="14" width="5" height="6" rx="1"/>',flsm:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M10 3v18"/>',notes:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h7M9 12h7M9 16h5"/>',checklist:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m7 8 1 1 2-2m-3 7 1 1 2-2M13 8h4m-4 6h4"/>',chart:'<rect x="2" y="4" width="6" height="16" rx="1"/><rect x="10" y="4" width="5" height="12" rx="1"/><rect x="17" y="4" width="5" height="9" rx="1"/>',topology:'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="m11 8-4 8m6-8 4 8M8 19h8"/>',osi:'<path d="m3 7 9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4"/>'};return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[key]||shapes.ipv4}</svg>`}

function topoMirrorConnectors(rows){return rows.flatMap((row,index)=>row.parentIndex>=0?[{x:12+row.depth*18-10,y1:33+row.parentIndex*76,y2:22+index*76,endX:12+row.depth*18-3}]:[])}
function topoMirrorConnectorSVG(rows){return `<svg class="topo-mirror-connectors" width="220" height="${Math.max(1,rows.length)*76+16}" aria-hidden="true">${topoMirrorConnectors(rows).map(line=>`<path d="M${line.x} ${line.y1}V${line.y2}H${line.endX}"/>`).join('')}</svg>`}

function cleanToolkitState(value,includeSSH=false){const copy=structuredClone(value);if(!includeSSH&&copy.networkChart){for(const subnet of copy.networkChart.subnets||[]){delete subnet.ssh;subnet.sshEntries=[]}}return copy}
function templateLibrary(){try{const list=JSON.parse(toolkitStore.getItem(toolkitStorageKey('devden-templates-v1'))||'[]');return Array.isArray(list)?list:[]}catch{return []}}
function saveTemplateLibrary(list){toolkitStore.setItem(toolkitStorageKey('devden-templates-v1'),JSON.stringify(list))}
function toolkitDialog(name,html,onSubmit){$('toolkit-dialog')?.remove();const dialog=document.createElement('dialog');dialog.id='toolkit-dialog';dialog.setAttribute('aria-label',name);dialog.innerHTML=`<form><header><h2>${esc(name)}</h2><button type="button" class="toolkit-close" aria-label="Close">×</button></header>${html}<p class="toolkit-error" role="alert" hidden></p><footer><button type="button" class="toolkit-cancel">Cancel</button><button class="primary" type="submit">${name.startsWith('Download')?'Download':name.startsWith('Export')?'Export':'Save template'}</button></footer></form>`;document.body.append(dialog);const close=()=>dialog.close();dialog.querySelector('.toolkit-close').onclick=close;dialog.querySelector('.toolkit-cancel').onclick=close;dialog.onclose=()=>dialog.remove();dialog.querySelector('form').onsubmit=async event=>{event.preventDefault();try{await onSubmit(dialog);dialog.close()}catch(error){const msg=dialog.querySelector('.toolkit-error');msg.hidden=false;msg.textContent=error.message}};dialog.showModal();return dialog}
function inlineScript(value){return String(value).replace(/<\/script/gi,'<\\/script')}
function offlineHTML(includeSSH=false){if(active==='notes')notesCommit();if(active==='export'&&typeof ux53BeforeLeave==='function')ux53BeforeLeave();const source=window.DEVDEN_OFFLINE_SOURCE;if(!source?.script||!source.style||!source.logo||!source.storageScript)throw Error('The offline source bundle is missing. Keep offline-source.js beside index.html.');const cleanState=cleanToolkitState(state,includeSSH),templates=templateLibrary().map(t=>t.state?({...t,state:cleanToolkitState(t.state,false)}):structuredClone(t)),id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);const embedded={state:cleanState,topology:structuredClone(topo),templates};const start=`window.DEVDEN_STORAGE_NAMESPACE=${JSON.stringify(id)};window.DEVDEN_OFFLINE_SOURCE=${JSON.stringify(source)};window.DEVDEN_EMBEDDED_CONFIG=${JSON.stringify(embedded)};`;return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Networking Toolkit | DevDen</title><link rel="icon" href="'+source.logo+'"><style>'+(source.style+'\n'+(source.notesStyle||'')).replace(/<\/style/gi,'<\\/style')+'</style></head><body>'+toolkitShell(source.logo)+'<script>'+inlineScript(start)+'</script><script>'+inlineScript(source.storageScript||'')+'</script><script>'+inlineScript('window.DevDenBoot([{code:window.DEVDEN_OFFLINE_SOURCE.script},{code:window.DEVDEN_OFFLINE_SOURCE.notesScript}]);')+'</script></body></html>'}
function toolkitShell(logo='logo.png'){return `<div class="shell"><aside id="sidebar"><header><button id="devden-pencil" type="button" title="Draw on page" aria-label="Draw on page">✎</button><button id="devden-sketch-undo" type="button" title="Undo drawing" aria-label="Undo drawing" disabled>↶</button><button id="devden-sketch-redo" type="button" title="Redo drawing" aria-label="Redo drawing" disabled>↷</button><b class="brand-name">DevDen<small>NETWORKING TOOLKIT</small></b><img src="${logo}" alt="DevDen logo" id="logo" title="Collapse sidebar"></header><nav id="navigation"></nav><footer class="app-footer"><div class="footer-tools"><button id="toolkit-offline" title="Download offline copy with current setup" aria-label="Download offline copy">↓ <span>Offline copy</span></button><button id="toolkit-pdf" title="Export documentation" aria-label="Export documentation">▤ <span>Export</span></button></div><button id="toolkit-templates" title="Saved projects and templates" aria-label="Templates">▧ <span>Templates</span></button></footer></aside><main id="main"><div id="content"></div></main></div>`}
function showOfflineDownload(){toolkitDialog('Download offline copy',`<label class="toolkit-check"><input id="offline-include-ssh" type="checkbox">Include saved SSH logins</label>`,dialog=>{download('DevDen-Toolkit-offline-'+new Date().toISOString().slice(0,10)+'.html',offlineHTML(dialog.querySelector('#offline-include-ssh').checked),'text/html;charset=utf-8')})}
function projectSnapshot(){if(active==='notes')notesCommit();if(active==='export'&&typeof ux53BeforeLeave==='function')ux53BeforeLeave();return {version:2,state:cleanToolkitState(state,false),topology:structuredClone(topo)}}
window.DevDenDownloadRecovery=()=>download('DevDen-Recovery-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({format:'devden-project',project:{name:'Recovered workspace',...projectSnapshot()}},null,2),'application/json');
function applyGroupRemoteProject(item, previous){
 if(!item||item.version!==2||!item.state||!item.topology)return;
 const topologyChanged=JSON.stringify(previous?.topology)!==JSON.stringify(item.topology);
 const oldLanState=state;
 const chartChanged=JSON.stringify(previous?.state?.networkChart)!==JSON.stringify(item.state.networkChart);
 const keysByTool={
  vlan:['fields'],export:['networkChart','notes','userMatrix','configLibrary','verification','projectGuide','exportPlan','vlsm','vlsmPlans','fields'],workspace:['networkChart','notes'],audit:['networkChart'],config:['networkChart','configLibrary'],wizard:['networkChart','configLibrary','projectGuide','notes','userMatrix'],verify:['networkChart','verification'],ipv4:['ipv4','fields'],ipv6:['ipv6','fields'],vlsm:['vlsm','vlsmPlans','vlsmInventory','columnWidths','fields'],
  flsm:['flsm','flsmInventory','columnWidths','fields'],v6flsm:['v6flsm','fields'],
  chart:['networkChart'],matrix:['userMatrix'],checklist:['checklistDevices'],
  notes:['notes'],osi:['osiLayer','osiStep','osiDirection','osiScenario'],
  cli:['cli'],commands:[],reference:[],troubleshooting:[],prefixguide:[]
 };
 const visibleKeys=keysByTool[active]||[];
 const viewChanged=visibleKeys.some(key=>{
  if(key==='fields'){
   const prefix=active+':';
   if(active==='export')return JSON.stringify(previous?.state?.fields)!==JSON.stringify(item.state.fields);
   const pick=value=>Object.fromEntries(Object.entries(value||{}).filter(([k])=>k.startsWith(prefix)));
   return JSON.stringify(pick(previous?.state?.fields))!==JSON.stringify(pick(item.state.fields));
  }
  if(key==='columnWidths'){
   const prefix=active+'-';
   const pick=value=>Object.fromEntries(Object.entries(value||{}).filter(([k])=>k.startsWith(prefix)));
   return JSON.stringify(pick(previous?.state?.columnWidths))!==JSON.stringify(pick(item.state.columnWidths));
  }
  return JSON.stringify(previous?.state?.[key])!==JSON.stringify(item.state[key]);
 });
 const nextState={...structuredClone(defaults),...structuredClone(item.state)};restoreLocalChartSSH(nextState);
 let keepNotesEditor=false;
 if(state.notes&&nextState.notes){
  const old=state.notes, incoming=nextState.notes, selected=old.selected;
  incoming.selected=incoming.pages?.some(p=>p.id===selected)?selected:incoming.pages?.[0]?.id||null;
  const oldPage=old.pages?.find(p=>p.id===selected),newPage=incoming.pages?.find(p=>p.id===selected);
  keepNotesEditor=!!oldPage&&!!newPage&&JSON.stringify(oldPage)===JSON.stringify(newPage)&&!!$('notes-editor');
  if(keepNotesEditor){incoming.pages=incoming.pages.map(p=>p.id===selected?oldPage:p);Object.assign(old,incoming);nextState.notes=old;}
 }

 for(const key of Object.keys(nextState))if(JSON.stringify(state[key])===JSON.stringify(nextState[key]))nextState[key]=state[key];
 state=nextState;history=[JSON.stringify(state)];historyIndex=0;
 topo={...topoDefault(),...structuredClone(item.topology),view:topo.view,cable:topo.cable};
 topo.notes ||= [];lanMigration(state,topo);unifiedSyncTopology();
 topoSelection=topoSelection.filter(ref=>Boolean(topoItem(ref)));
 if(topoSelected&&!topoItem(topoSelected))topoSelected=null;
 try{toolkitStore.setItem(toolkitStorageKey('devden-toolkit-v2'),JSON.stringify(state))}catch(e){console.warn('Group state persistence',e)}
 topoSave();
 if(['workspace','audit','export'].includes(active)&&(viewChanged||topologyChanged)){navigate(active);
 }else if(active==='topology'){
  if(topologyChanged||chartChanged)topoRefresh();
  window.DevDenSketch?.render?.();
 }else if(active==='chart'){
  lanRemoteRefresh(oldLanState,state);
 }else if(active==='matrix'){if(viewChanged||chartChanged||topologyChanged)renderUserMatrix();
 }else if(active==='notes'&&keepNotesEditor){
  notesRefreshPageList();if(chartChanged&&typeof notesRefreshLANReferences==='function')notesRefreshLANReferences($('notes-editor'));if(typeof notesRefreshToolkitReferences==='function')notesRefreshToolkitReferences($('notes-editor'));window.DevDenCollab?.paint?.();
 }else if(!viewChanged&&chartChanged&&['vlsm','flsm'].includes(active)){updateAllocation();
 }else if(viewChanged){
  const oldEditor=$('notes-editor'),samePage=active==='notes'&&oldEditor?.dataset.pageId===state.notes?.selected;const positions=samePage?['#notes-paper-wrap','.notes-side-panel','#main'].map(sel=>[sel,document.querySelector(sel)?.scrollTop||0]):[];
  navigate(active);for(const [sel,top] of positions){const el=document.querySelector(sel);if(el)el.scrollTop=top;}
 }
}
function validateProject(item){const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);const records=(x,label)=>{if(!Array.isArray(x)||x.some(v=>!obj(v)))throw Error('Invalid '+label)};if(!obj(item)||item.version!==2||!obj(item.state)||!obj(item.topology))throw Error('Invalid project structure');const s=item.state,t=item.topology;for(const k of ['devices','links','zones'])records(t[k],'topology '+k);if(t.notes!==undefined)records(t.notes,'topology notes');for(const [k,n] of [['vlsm',3],['ipRows',8],['flsmInventory',8],['vlsmInventory',8]])if(s[k]!==undefined&&(!Array.isArray(s[k])||s[k].some(r=>!Array.isArray(r)||r.length!==n||r.some(v=>typeof v!=='string'))))throw Error('Invalid '+k);if(s.vlsmPlans!==undefined&&(!Array.isArray(s.vlsmPlans)||s.vlsmPlans.some(p=>!obj(p)||typeof p.id!=='string'||p.id==='base'||typeof p.name!=='string'||typeof p.parent!=='string'||!Array.isArray(p.rows)||p.rows.some(r=>!Array.isArray(r)||r.length!==3||r.some(v=>typeof v!=='string')))||new Set(s.vlsmPlans.map(p=>p.id)).size!==s.vlsmPlans.length))throw Error('Invalid VLSM networks');if(s.ipv6!==undefined&&(!Array.isArray(s.ipv6)||s.ipv6.length!==8||s.ipv6.some(v=>typeof v!=='string'||! /^[0-9a-f]{4}$/i.test(v))))throw Error('Invalid IPv6 blocks');if(s.fields!==undefined&&!obj(s.fields))throw Error('Invalid fields');for(const [key,arrays] of [['networkChart',['subnets','devices','entries']],['userMatrix',['users','groups','resources','grants']],['notes',['pages']]])if(s[key]!==undefined){if(!obj(s[key]))throw Error('Invalid '+key);for(const k of arrays)records(s[key][k],key+' '+k)}if(s.notes?.pages.some(p=>typeof p.html!=='string'||typeof p.name!=='string'||typeof p.id!=='string'))throw Error('Invalid note page');return item;}
function restoreProject(item){
 if(typeof cli51BeforeLeave!=='undefined')cli51BeforeLeave=null;
 if(item.version===2)validateProject(item);
 if(lanInline){lanInline.input.onblur=null;lanInline=null;}
 if(item.version===2&&item.state&&item.topology){
  state={...structuredClone(defaults),...structuredClone(item.state)};restoreLocalChartSSH(state);
  topo={...topoDefault(),...structuredClone(item.topology)};
 }else{
  const legacy=cleanToolkitState(item.state||{},false);
  state.networkChart=legacy.networkChart||{subnets:[],devices:[],entries:[],counter:0};
  state.checklistDevices=structuredClone(legacy.checklistDevices||[]).map(d=>({...d,done:false,checked:[]}));
  state.checklistSelected=legacy.checklistSelected||null;
  topo={...topoDefault(),...structuredClone(item.topology||topoDefault())};
 }
 topo.notes ||= [];lanMigration(state,topo);unifiedSyncTopology();lanSelected=null;topoSelection=[];topoSelected=null;topoConnecting=null;topoUndo=[];topoRedo=[];topoHistoryPending=null;
 history=[JSON.stringify(state)];historyIndex=0;checkpoint();
 try{toolkitStore.setItem(toolkitStorageKey('devden-toolkit-v2'),JSON.stringify(state))}catch(e){alert('Unable to save restored project: '+e.message)}
 topoSave();
}
function templateExportBackup(kind,id=''){
 if(!confirm('Export a project backup? It may contain private data or credentials in notes and configurations. Keep it private.'))return false;
 const mime='application/json',date=new Date().toISOString().slice(0,10),filename=name=>('DevDen-'+String(name||'Project').replace(/[<>:"/\\|?*\x00-\x1f]+/g,'-').trim().replace(/[. ]+$/,'').slice(0,100)+'.json');
 let data,name;
 if(kind==='current'){
  if(active==='chart'&&lanInline&&!lanFinishInline(true))throw Error('Finish or cancel the IP Plan edit before exporting.');
  if(active==='config'&&typeof cli51BeforeLeave==='function'&&!cli51BeforeLeave())throw Error('Save or cancel the CLI draft before exporting.');
  const projectName=String(state.projectGuide?.name||'Current workspace').trim()||'Current workspace';
  data={format:'devden-project',project:{name:projectName,...projectSnapshot()}};
  name=filename(projectName+'-'+date);
 }else if(kind==='library'){
  const projects=templateLibrary();if(!projects.length)throw Error('No saved projects to export.');
  data={format:'devden-template-library',version:1,projects};name=filename('Saved-projects-'+date);
 }else if(kind==='project'){
  const project=templateLibrary().find(t=>t.id===id);if(!project)throw Error('Saved project no longer exists.');
  data={format:'devden-project',project};name=filename(project.name);
 }else throw Error('Unknown backup type');
 download(name,JSON.stringify(data,null,2),mime);return true;
}
function showTemplates(){const dialog=toolkitDialog('Saved projects & templates',`<label class="toolkit-field">Project name<input id="template-name" placeholder="e.g. Two-router lab" maxlength="80"></label><div class="toolkit-export-choices"><button type="button" id="template-new" class="primary">+ New Template</button><button type="button" id="project-import">Import project backup</button><button type="button" id="project-export">Export current backup</button><input id="project-import-file" type="file" accept="application/json,.json" hidden></div><div class="template-library-head"><strong>Saved projects</strong><div class="template-library-actions"><button type="button" id="template-list-import">⬆ Import file</button><button type="button" id="template-list-export">⬇ Export library</button></div></div><div id="template-list"></div>`,d=>{const name=d.querySelector('#template-name').value.trim();if(!name)throw Error('Enter a project name');const list=templateLibrary();if(!window.DevDenCollab?.isGroupActive?.())chartSave();list.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),name,...projectSnapshot()});saveTemplateLibrary(list)});
 dialog.classList.add('toolkit-templates-dialog');
 const backup=(kind,id)=>{try{templateExportBackup(kind,id)}catch(e){const note=dialog.querySelector('.toolkit-error');note.hidden=false;note.textContent='Export failed: '+e.message}};
 dialog.querySelector('#template-new').onclick=()=>newTemplatePrompt(dialog);
 const transfer=window.DevDenGroupTransfers;
 if(transfer?.connected()){
  const options=dialog.querySelector('.toolkit-export-choices');
  const tools=document.createElement('div');tools.className='template-group-transfer';
  tools.innerHTML='<button type="button" id="template-upload-group">Upload to group</button><button type="button" id="template-download-group">Save from group</button>';
  options.after(tools);
  tools.querySelector('#template-download-group').onclick=()=>{try{transfer.saveFromGroup();redraw()}catch(e){alert(e.message)}};
  tools.querySelector('#template-upload-group').onclick=async()=>{
   const projects=templateLibrary().filter(t=>t.version===2&&t.state&&t.topology);
   if(!projects.length){alert('Save a Solo project in Templates first.');return}
   const chooser=document.createElement('select');chooser.className='template-group-select';
   projects.forEach(t=>{const opt=document.createElement('option');opt.value=t.id;opt.textContent=t.name;chooser.append(opt)});
   const wrap=document.createElement('div');wrap.className='template-group-chooser';
   const label=document.createElement('label');label.textContent='Solo project';label.append(chooser);wrap.append(label);
   const send=document.createElement('button');send.type='button';send.textContent='Upload selected';wrap.append(send);
   tools.querySelector('.template-group-chooser')?.remove();tools.append(wrap);
   send.onclick=async()=>{if(!confirm('Replace the current Group configuration with this Solo project?'))return;send.disabled=true;try{await transfer.uploadToGroup(chooser.value);wrap.remove();dialog.close()}catch(e){alert(e.message);send.disabled=false}};
  };
 }
 const redraw=()=>{const list=templateLibrary(),target=dialog.querySelector('#template-list');target.innerHTML=list.length?list.map(t=>`<div class="template-item"><span>${esc(t.name)}${t.version===2?' · Project':' · Legacy template'}</span><div class="template-item-actions"><button type="button" data-load-template="${esc(t.id)}">Open</button><button type="button" data-update-template="${esc(t.id)}" title="Overwrite this saved project with the current workspace">Update</button><button type="button" data-copy-template="${esc(t.id)}">Duplicate</button><button type="button" data-export-template="${esc(t.id)}">Export</button><button type="button" data-delete-template="${esc(t.id)}" aria-label="Delete ${esc(t.name)}">×</button></div></div>`).join(''):'<p class="toolkit-empty">No saved projects yet.</p>';
  target.querySelectorAll('[data-load-template]').forEach(button=>button.onclick=async()=>{const item=list.find(t=>t.id===button.dataset.loadTemplate);if(!item)return;const group=window.DevDenGroupTransfers;if(group?.connected()){
   if(item.version!==2||!item.state||!item.topology){alert('Legacy templates cannot be uploaded to a group. Open them in Solo first.');return}
   if(!confirm('Replace the entire shared Group workspace with '+item.name+'? Every connected member will receive the changes.'))return;
   button.disabled=true;try{await group.uploadToGroup(item.id);dialog.close()}catch(e){alert(e.message);button.disabled=false}return
  }if(!confirm('Open '+item.name+'? This will replace your current Solo workspace. Save it first if you want to keep it.'))return;const target=active;restoreProject(item);dialog.close();if(target==='notes')active='ipv4';navigate(target)});
  target.querySelectorAll('[data-update-template]').forEach(button=>button.onclick=()=>{
   const current=templateLibrary();
   const item=current.find(t=>t.id===button.dataset.updateTemplate);
   if(!item)return;
   const fromGroup=Boolean(window.DevDenGroupTransfers?.connected());
   const location=fromGroup?'current Group workspace':'current Solo workspace';
   if(!confirm('Update saved project "'+item.name+'" with the '+location+'? This overwrites its previous saved contents.'))return;
   try{
    if(!window.DevDenCollab?.isGroupActive?.())chartSave();const snapshot=projectSnapshot();
    saveTemplateLibrary(current.map(t=>t.id===item.id?{...t,...snapshot}:t));
    redraw();
   }catch(e){alert('Could not update saved project: '+e.message)}
  });
  target.querySelectorAll('[data-copy-template]').forEach(button=>button.onclick=()=>{const item=list.find(t=>t.id===button.dataset.copyTemplate);if(!item)return;const clone=structuredClone(item);clone.id=Date.now().toString(36)+Math.random().toString(36).slice(2,5);clone.name=(clone.name+' (copy)').slice(0,80);try{saveTemplateLibrary([...list,clone]);redraw()}catch(e){alert('Could not duplicate project: '+e.message)}});
  target.querySelectorAll('[data-export-template]').forEach(button=>button.onclick=()=>backup('project',button.dataset.exportTemplate));
  target.querySelectorAll('[data-delete-template]').forEach(button=>button.onclick=()=>{const item=list.find(t=>t.id===button.dataset.deleteTemplate);if(item&&confirm('Delete saved project '+item.name+'?')){saveTemplateLibrary(list.filter(t=>t.id!==item.id));redraw()}});
 };redraw();
 dialog.querySelector('#template-list-import').onclick=()=>dialog.querySelector('#project-import-file').click();
 dialog.querySelector('#template-list-export').onclick=()=>backup('library');
 dialog.querySelector('#project-export').onclick=()=>backup('current');
 dialog.querySelector('#project-import').onclick=()=>dialog.querySelector('#project-import-file').click();
 dialog.querySelector('#project-import-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>128*1024*1024&&!confirm('This backup is larger than 128 MiB. Importing it may use substantial memory. Continue?')){e.target.value='';return;}const parsed=JSON.parse(await file.text());const imports=parsed.format==='devden-template-library'&&Array.isArray(parsed.projects)?parsed.projects:parsed.format==='devden-project'&&parsed.project?[parsed.project]:[];if(!imports.length)throw Error('Not a DevDen project or template-library backup');if(imports.length>250)throw Error('Too many projects in backup');const validated=imports.map((entry,i)=>{if(!entry||typeof entry!=='object'||!entry.state||!entry.topology||!Array.isArray(entry.topology.devices)||!Array.isArray(entry.topology.links)||!Array.isArray(entry.topology.zones))throw Error('Invalid project in backup at position '+(i+1));validateProject(entry);return {...structuredClone(entry),id:'import-'+crypto.randomUUID(),name:String(entry.name||file.name).slice(0,80),version:2}});saveTemplateLibrary([...templateLibrary(),...validated]);if(window.DevDenStorage)await window.DevDenStorage.whenIdle();redraw();
  const group=window.DevDenGroupTransfers;
  if(group?.connected()){
   const chosen=validated.length===1?validated[0]:null;
   if(chosen&&confirm('Imported "'+chosen.name+'" to Templates. Upload it to '+group.name()+' now? This replaces the entire group workspace.')){
    await group.uploadToGroup(chosen.id);dialog.close();return;
   }
   if(!chosen)alert('Imported '+validated.length+' projects locally. Choose one under Upload to group.');
  }else{
   const note=dialog.querySelector('.toolkit-error');note.hidden=false;note.textContent='Imported to local Templates. Connect to a group to upload it.';
  }}catch(error){alert('Import or group upload failed: '+error.message)}e.target.value=''};
}
function showPDFExport(){
 const dialog=toolkitDialog('Export documentation',`<label class="toolkit-field">Document title<input id="pdf-title" value="Netværksdokumentation" maxlength="100"></label><label class="toolkit-field">Subtitle<input id="report-subtitle" value="Infrastruktur og systemadministration"></label><label class="toolkit-field">Authors / group<input id="report-authors"></label><label class="toolkit-field">School / organisation<input id="report-school"></label><label class="toolkit-field">Format<select id="export-format"><option value="pdf">PDF (browser print)</option><option value="word">Word (.docx)</option><option value="onenote">OneNote (editable clipboard)</option><option value="html">Editable HTML</option></select></label><div class="toolkit-export-choices">${[['physical','Physical topology'],['logical','Logical topology'],['chart','LAN / IP Plan'],['notes','Notes'],['matrix','User Matrix']].map(([id,label])=>`<label class="toolkit-check"><input type="checkbox" id="pdf-${id}" checked>${label}</label>`).join('')}</div><button type="button" id="report-preview">Preview</button>`,async d=>{const {pages,title,format}=buildReport(d);if(format==='pdf')printEditablePages(pages,title);else if(format==='word')await exportWord(pages,title);else if(format==='onenote')await copyEditableOneNote(pages,title);else download(exportFilename(title)+'.html',notesExportHTML(pages,title),'text/html;charset=utf-8')});
 dialog.querySelector('#report-preview').onclick=()=>{try{const {pages,title}=buildReport(dialog,'html');const w=window.open('','_blank');if(!w)throw Error('Allow popups to preview');w.document.open();w.document.write(notesExportHTML(pages,title));w.document.close()}catch(e){const msg=dialog.querySelector('.toolkit-error');msg.hidden=false;msg.textContent=e.message}};
}
function buildReport(dialog,override){const selected=id=>dialog.querySelector('#pdf-'+id).checked;const value=id=>dialog.querySelector('#'+id).value.trim();const title=value('pdf-title')||'Netværksdokumentation',format=override||value('export-format');const pages=document.createElement('div');pages.id='notes-print-pages';const notes=selected('notes')?[...notesExportMarkup().children]:[];const insertedCover=notes.find(n=>n.classList.contains('report-cover'));const intro=notes.filter(n=>/^(indledning|introduction)$/i.test(n.querySelector('h1')?.textContent.trim()));pages.append(...intro);for(const view of ['physical','logical'])if(selected(view)&&(topo.devices.length||topo.zones.length||topo.notes.some(n=>n.scope==='both'||n.scope===view)))pages.append(exportTopologySection(view,format));if(selected('chart'))pages.append(exportChartSection());if(selected('matrix'))pages.append(matrixExportSection());pages.append(...notes.filter(n=>!intro.includes(n)&&!n.classList.contains('report-cover')));if(!pages.children.length&&!insertedCover)throw Error('Choose at least one section');const cover=document.createElement('section');cover.className='report-cover';const h=document.createElement('h1');h.textContent=title;cover.append(h);for(const t of [value('report-subtitle'),value('report-school'),value('report-authors'),new Date().toLocaleDateString('da-DK')])if(t){const p=document.createElement('p');p.textContent=t;cover.append(p)}const toc=document.createElement('section');toc.className='report-toc';const th=document.createElement('h1');th.textContent='Indholdsfortegnelse';toc.append(th);const list=document.createElement('ol');[...pages.children].forEach((section,i)=>{const heading=section.querySelector('h1');if(!heading)return;section.id='report-section-'+(i+1);const li=document.createElement('li'),link=document.createElement('a');link.href='#'+section.id;link.textContent=heading.textContent;li.append(link);list.append(li)});toc.append(list);pages.prepend(insertedCover||cover,toc);return {pages,title,format};}

function pdfHeader(canvas,title,section,page){const c=canvas.getContext('2d');c.fillStyle='#f7f8fa';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#23303b';c.font='600 30px Segoe UI, Arial, sans-serif';c.textAlign='left';c.fillText(title,40,50,canvas.width-80);c.font='20px Segoe UI, Arial, sans-serif';c.fillStyle='#596a79';c.fillText(section,40,84,canvas.width-80);c.font='16px Segoe UI, Arial, sans-serif';c.fillText('DevDen Networking Toolkit',40,canvas.height-24);c.textAlign='right';c.fillText(String(page),canvas.width-40,canvas.height-24);c.textAlign='left';return c}
function pdfTopologyPage(view,title,page){const source=topoExportPNG(view,true),canvas=document.createElement('canvas'),base=topoBounds(),items=[...topo.devices.map(d=>({x:d.x-80,y:d.y-60,w:160,h:120})),...topo.zones.map(z=>({x:z.x,y:z.y,w:z.w,h:z.h})),...topo.notes.filter(n=>n.scope==='both'||n.scope===view).map(n=>({x:n.x,y:n.y,w:n.w||270,h:n.h||120}))];const left=items.length?Math.max(base.left,Math.min(...items.map(i=>i.x))-35):base.left,top=items.length?Math.max(base.top,Math.min(...items.map(i=>i.y))-35):base.top,right=items.length?Math.min(base.right,Math.max(...items.map(i=>i.x+i.w))+35):base.right,bottom=items.length?Math.min(base.bottom,Math.max(...items.map(i=>i.y+i.h))+35):base.bottom,w=right-left,h=bottom-top;canvas.width=w>=h?1754:1240;canvas.height=w>=h?1240:1754;const c=pdfHeader(canvas,title,view==='physical'?'Physical topology':'Logical topology',page),scale=Math.min((canvas.width-80)/w,(canvas.height-150)/h);const sx=source.width/(base.right-base.left),sy=source.height/(base.bottom-base.top);c.drawImage(source,(left-base.left)*sx,(top-base.top)*sy,w*sx,h*sy,40+(canvas.width-80-w*scale)/2,112,w*scale,h*scale);return canvas}
function pdfChartPages(title,previousPages=0){const columns=topoMirrorColumns({sourceIds:chartData().subnets.map(s=>s.id)}),pages=[];if(!columns.length){const canvas=document.createElement('canvas');canvas.width=1240;canvas.height=1754;const c=pdfHeader(canvas,title,'Network Chart',previousPages+1);c.font='24px Segoe UI, Arial, sans-serif';c.fillText('No chart entries.',40,145);return[canvas]}for(let start=0;start<columns.length;start+=2){const batch=columns.slice(start,start+2),chunks=Math.max(1,...batch.map(col=>Math.ceil(col.rows.length/6)));for(let chunk=0;chunk<chunks;chunk++){const offset=chunk*6,cols=batch.map(col=>({...col,name:col.name+(chunk?' (continued)':''),rows:col.rows.slice(offset,offset+6).map(row=>({...row,parentIndex:row.parentIndex>=offset?row.parentIndex-offset:-1}))}));const layout={columns:cols,width:cols.length*220+(cols.length-1)*10,height:Math.max(170,...cols.map(col=>111+Math.max(1,col.rows.length)*76))};const canvas=document.createElement('canvas');canvas.width=1240;canvas.height=1754;const c=pdfHeader(canvas,title,'Network Chart',previousPages+pages.length+1);topoDrawMirrorPNG(c,{x:34,y:106,w:1172,h:1572},layout);pages.push(canvas)}}return pages}
function makeDocumentationPDF(canvases){if(!canvases.length)throw Error('No pages to export');const encode=text=>new TextEncoder().encode(text),parts=[],offsets=[0];let length=0;const append=value=>{const bytes=typeof value==='string'?encode(value):value;parts.push(bytes);length+=bytes.length};const object=(id,body)=>{offsets[id]=length;append(id+' 0 obj\n');if(Array.isArray(body))body.forEach(append);else append(body);append('\nendobj\n')};append('%PDF-1.4\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');object(2,'<< /Type /Pages /Count '+canvases.length+' /Kids ['+canvases.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');canvases.forEach((canvas,index)=>{const id=3+index*3,landscape=canvas.width>=canvas.height,w=landscape?842:595,h=landscape?595:842;const raw=atob(canvas.toDataURL('image/jpeg',.95).split(',')[1]),jpeg=Uint8Array.from(raw,c=>c.charCodeAt(0));const stream=`q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;object(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${id+2} 0 R >> >> /Contents ${id+1} 0 R >>`);object(id+1,`<< /Length ${encode(stream).length} >>\nstream\n${stream}\nendstream`);object(id+2,[`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,jpeg,'\nendstream'])});const xref=length,count=3+canvases.length*3;append('xref\n0 '+count+'\n0000000000 65535 f \n');for(let i=1;i<count;i++)append(String(offsets[i]).padStart(10,'0')+' 00000 n \n');append('trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');return new Blob(parts,{type:'application/pdf'})}
function initPortableTools(){if(!$('toolkit-offline')){const footer=$('sidebar').querySelector('footer');footer.className='app-footer';footer.innerHTML='<div class="footer-tools"><button id="toolkit-offline" title="Download offline copy with current setup" aria-label="Download offline copy">↓ <span>Offline copy</span></button><button id="toolkit-pdf" title="Export documentation" aria-label="Export documentation">▤ <span>Export</span></button></div><button id="toolkit-templates" title="Saved projects and templates" aria-label="Templates">▧ <span>Templates</span></button>'}const brand=$('sidebar').querySelector('header b');brand.classList.add('brand-name');brand.innerHTML='<button type="button" class="brand-wordmark" id="admin-login-trigger" title="Admin Login" aria-label="Open Admin Login">DevDen</button><small>NETWORKING TOOLKIT</small>';$('toolkit-offline').onclick=showOfflineDownload;$('toolkit-templates').onclick=showTemplates;$('toolkit-pdf').onclick=showPDFExport}
initPortableTools();

function initGroupDock(){
 const toggle=$('group-toggle'),overlay=$('group-overlay'),close=$('group-close');
 if(!toggle||!overlay||!close)return;
 const setOpen=open=>{overlay.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.classList.toggle('opened',open)};
 toggle.addEventListener('click',()=>setOpen(overlay.hidden));
 close.addEventListener('click',()=>setOpen(false));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden){e.preventDefault();setOpen(false);toggle.focus()}});
 document.addEventListener('pointerdown',e=>{if(!overlay.hidden&&!overlay.contains(e.target)&&!toggle.contains(e.target))setOpen(false)});
}


function toolkitStorageKey(key){return key+(window.DEVDEN_STORAGE_NAMESPACE?'-'+window.DEVDEN_STORAGE_NAMESPACE:'')}

document.addEventListener('mousedown',e=>{if(e.shiftKey&&!e.target.closest('input,textarea,[contenteditable="true"]')&&e.target.closest('button,nav,summary,#topo-board,.chart-move-handle,.column-resize-grip'))e.preventDefault()});
function renderPrefixGuide(){
 title('PREFIX GUIDE');
 content.insertAdjacentHTML('beforeend',`<div class="prefix-controls"><label>IPv4 prefix <select id="guide-prefix">${Array.from({length:33},(_,p)=>`<option value="${p}" ${p===26?'selected':''}>/${p}</option>`).join('')}</select></label><button id="guide-hide" aria-pressed="false">Hide answers</button></div><section id="prefix-detail" class="prefix-detail"></section><div class="prefix-ladder" id="prefix-ladder"></div>`);
 let hidden=false;
 const info=p=>{const total=2**(32-p),mask=ip4(p===0?0:(0xffffffff<<(32-p))>>>0);return {total,mask,hosts:p===32?1:p===31?2:total-2}};
 function paint(){const p=+$('guide-prefix').value,d=info(p),answer=v=>hidden?'•••':v.toLocaleString('en-US');
 $('prefix-detail').innerHTML=`<div class="prefix-hero">/${p}<span>${p} network bits · ${32-p} host bits</span></div><div class="prefix-stats"><div>Subnet mask<strong>${hidden?'•••':d.mask}</strong></div><div>Total addresses<strong>${answer(d.total)}</strong></div><div>Usable hosts<strong>${answer(d.hosts)}</strong></div></div><div class="prefix-bits" aria-label="${p} network bits and ${32-p} host bits">${Array.from({length:32},(_,i)=>`<span class="${i<p?'network':'host'} ${i%8===0?'octet':''}">${i<p?'1':'0'}</span>`).join('')}</div><p class="prefix-note">Green = network · amber = host. One more prefix bit halves the address count.${p===31?' /31 uses both addresses on point-to-point links.':p===32?' /32 identifies one host.':' Usable hosts = total − network − broadcast.'}</p>`;
 $('prefix-ladder').innerHTML=`<div class="prefix-row prefix-head"><span>Prefix</span><span>Subnet mask</span><span>Addresses</span><span>Usable</span><span>Share of /24</span></div>`+Array.from({length:9},(_,i)=>{const n=24+i,v=info(n);return `<button class="prefix-row ${p===n?'active':''}" data-prefix="${n}" aria-pressed="${p===n}"><strong>/${n}</strong><span>${hidden?'•••':v.mask}</span><span>${answer(v.total)}</span><span>${answer(v.hosts)}</span><span class="prefix-bar"><i style="width:${100/2**i}%"></i></span></button>`}).join('');
 $('prefix-ladder').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('guide-prefix').value=b.dataset.prefix;paint()});
 }
 $('guide-prefix').onchange=paint;$('guide-hide').onclick=()=>{hidden=!hidden;$('guide-hide').textContent=hidden?'Reveal answers':'Hide answers';$('guide-hide').setAttribute('aria-pressed',hidden);paint()};paint();
}
document.addEventListener('contextmenu',e=>{if(active==='topology'&&topoTool==='wire'&&e.target.closest('#topo-board')){e.preventDefault();topoConnecting=null;topoSetTool('select')}});
document.addEventListener('pointerdown',e=>{
 if(active!=='topology')return;
 const focused=document.activeElement;
 if(!focused?.matches?.('#topo-board input:not([readonly]),#topo-board textarea:not([readonly])'))return;
 if(focused===e.target||focused.contains(e.target))return;
 focused.blur();
},true);
document.addEventListener('pointerdown',e=>{if(active!=='topology'||!e.target.closest('#topo-board')||e.target.closest('input:not([readonly]),textarea:not([readonly]),[contenteditable="true"]'))return;window.getSelection()?.removeAllRanges();if(e.target.matches('input[readonly],textarea[readonly]')){e.preventDefault();try{e.target.setSelectionRange(0,0)}catch{}}},true);
document.addEventListener('keydown',e=>{if(active==='topology'&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'&&!e.target.closest('input:not([readonly]),textarea:not([readonly]),[contenteditable="true"]')){e.preventDefault();topoSelection=['device','zone','note'].flatMap(kind=>topoList(kind).map(item=>({kind,id:item.id})));topoSelected=topoSelection[0]||null;topoPaintSelection();topoUpdateStatus()}});

function topoSnapAlignment(d,constrained,dx,dy){
 for(const axis of ['x','y']){if(constrained&&((axis==='x'&&dx===0)||(axis==='y'&&dy===0)))continue;let correction=null;for(const m of d.moving){const a=topoItemBounds({kind:m.kind,id:m.item.id});for(const kind of ['device','zone','note'])for(const item of topoList(kind)){if(topoContains(kind,item.id)||kind==='note'&&item.scope!=='both'&&item.scope!==topo.view)continue;const b=topoItemBounds({kind,id:item.id});for(let i=0;i<3;i++){const delta=b[axis][i]-a[axis][i];if(Math.abs(delta)<=6/topoZoom&&(correction===null||Math.abs(delta)<Math.abs(correction)))correction=delta}}}if(correction!==null)for(const m of d.moving)m.item[axis]+=correction;
 }
}

function update67Reaction(value){let reaction=$('ipv4-67-reaction');if(!reaction){if(value!==67)return;reaction=document.createElement('span');reaction.id='ipv4-67-reaction';reaction.setAttribute('role','status');reaction.innerHTML='<span>😂😂💀</span><img alt="Bosnov 67 reaction GIF" src="'+(window.DEVDEN_OFFLINE_SOURCE?.reaction67||'')+'">';content.querySelector('.toolbar,.workbench-controls')?.append(reaction)}reaction.hidden=value!==67}

function patchConfirm(titleText, message, action){
 const d=document.createElement('dialog');d.className='group-dialog patch-confirm';d.innerHTML=`<form method="dialog"><header><strong>${esc(titleText)}</strong></header><p>${esc(message)}</p><footer><button value="cancel">Cancel</button><button value="confirm" class="primary">Confirm</button></footer></form>`;document.body.append(d);d.addEventListener('close',()=>{const ok=d.returnValue==='confirm';d.remove();if(ok)action()},{once:true});d.showModal();return d;
}
function newTemplatePrompt(parent=null,destination='ipv4'){
 if(window.DevDenCollab?.isGroupActive?.()){alert('Switch to Solo before creating a new project. Your shared group will not be reset.');return}
 const d=document.createElement('dialog');d.className='group-dialog';d.innerHTML=`<form method="dialog"><header><strong>${destination==='wizard'?'New guided project':'New project'}</strong></header><p>Save the current workspace before starting a blank one?</p><label>Name of current project (backup)<input name="name" maxlength="80" value="${esc(parent?.querySelector('#template-name')?.value||state.projectGuide?.name||'Current project')}"></label><p class="group-error"></p><footer><button value="cancel">Cancel</button><button type="button" data-action="discard">Create without saving</button><button type="button" class="primary" data-action="save">Save &amp; Create New</button></footer></form>`;document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();for(const b of d.querySelectorAll('[data-action]'))b.onclick=()=>{try{if(window.DevDenCollab?.isGroupActive?.())throw Error('Switch to Solo first');if(b.dataset.action==='save'){const name=d.querySelector('[name=name]').value.trim();if(!name)throw Error('Enter a project name');const list=templateLibrary();list.push({id:chartId(),name,...projectSnapshot()});saveTemplateLibrary(list)}if(active==='notes')notesLeavePage();restoreProject({version:2,state:structuredClone(defaults),topology:topoDefault()});d.close();parent?.close();active='ipv4';navigate(destination)}catch(e){d.querySelector('.group-error').textContent=e.message}};
}
const MATRIX_USER_FIELDS=[['name','Name'],['username','Username'],['domain','Domain'],['ou','OU'],['groups','Groups'],['type','Account type'],['auth','Authentication'],['notes','Notes']];
let matrixMode='users';
function matrixData(){const m=state.userMatrix||(state.userMatrix={});for(const k of ['users','groups','resources','grants'])if(!Array.isArray(m[k]))m[k]=[];return m}
function matrixGroupNames(u,m=matrixData()){return (u.groups||[]).map(id=>m.groups.find(g=>g.id===id)?.name||'[Removed group]').join(', ')}
function matrixResourceName(r){return (r.deviceId&&chartData().devices.find(d=>d.id===r.deviceId)?.name)||r.name||'Unnamed resource'}
function matrixHeaders(){return [...MATRIX_USER_FIELDS.map(x=>x[1]),'Password']}
function matrixUserValues(u){return [...MATRIX_USER_FIELDS.map(([k])=>k==='groups'?matrixGroupNames(u):k==='type'&&u.type==='Administrator'?'Admin':u[k]||''),u.password||'']}
function matrixSubjectName(g){return (g.kind==='user'?matrixData().users:matrixData().groups).find(x=>x.id===g.subject)?.name||'[Removed]'}
function matrixExportSection(){const m=matrixData(),section=el('section',{class:'notes-print-page'});section.append(el('h1',{},'User Matrix'),el('h2',{},'Users'),exportTable(matrixHeaders(),m.users.map(matrixUserValues)),el('h2',{},'Groups'),exportTable(['Name','Description'],m.groups.map(g=>[g.name,g.notes||''])),el('h2',{},'Access rights'),exportTable(['Resource','Subject','Type','Permission','Notes'],m.grants.map(g=>[matrixResourceName(m.resources.find(r=>r.id===g.resource)||{}),matrixSubjectName(g),g.kind,g.permission,g.notes||''])));return section}
function matrixExport(){const m=matrixData();exportStyledExcel('User-Matrix.xlsx',[{name:'Users',rows:[matrixHeaders(),...m.users.map(matrixUserValues)]},{name:'Groups',rows:[['Name','Notes'],...m.groups.map(g=>[g.name,g.notes||''])]},{name:'Resources',rows:[['Name','Type','Notes'],...m.resources.map(r=>[matrixResourceName(r),r.type||'',r.notes||''])]},{name:'Access rights',rows:[['Resource','Subject','Type','Permission','Notes'],...m.grants.map(g=>[matrixResourceName(m.resources.find(r=>r.id===g.resource)||{}),matrixSubjectName(g),g.kind,g.permission,g.notes||''])]}])}
function renderUserMatrix(){if(matrixMode==='resources')matrixMode='grants';const m=matrixData();title('USER MATRIX');content.insertAdjacentHTML('beforeend',`<div class="lan-toolbar"><span>Accounts, groups, resources and documented access rights</span><button id="matrix-export" hidden>Export Excel</button></div><div class="matrix-tabs">${[['users','Users'],['groups','Groups'],['grants','Access Matrix']].map(([k,v])=>`<button data-matrix-tab="${k}" class="${matrixMode===k?'primary':''}">${v}</button>`).join('')}</div><div class="matrix-body"></div>`);$('matrix-export').onclick=matrixExport;content.querySelectorAll('[data-matrix-tab]').forEach(b=>b.onclick=()=>{matrixMode=b.dataset.matrixTab;renderUserMatrix()});const root=content.querySelector('.matrix-body');const mode=matrixMode;const data=m[mode];const label={users:'user',groups:'group',resources:'resource',grants:'permission'}[mode];let headers,rows;
 if(mode==='users'){headers=[...matrixHeaders().slice(0,-1),'Actions','Password'];rows=data.map(u=>[...matrixUserValues(u).slice(0,-1),null,null])}
 else if(mode==='groups'){headers=['Group','Notes','Members','Actions'];rows=data.map(g=>[g.name,g.notes||'',m.users.filter(u=>(u.groups||[]).includes(g.id)).length,null])}
 else if(mode==='resources'){headers=['Resource','Type','Notes','Actions'];rows=data.map(r=>[matrixResourceName(r),r.type||'',r.notes||'',null])}
 else {headers=['Resource','Subject','Type','Permission','Notes','Actions'];rows=data.map(g=>[matrixResourceName(m.resources.find(r=>r.id===g.resource)||{}),matrixSubjectName(g),g.kind,g.permission,g.notes||'',null])}
 root.innerHTML=`<div class="lan-device-toolbar"><button id="matrix-add" class="primary">+ Add ${label}</button><input id="matrix-search" type="search" placeholder="Search ${mode}"></div><div class="table-wrap lan-table matrix-table"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((row,i)=>`<tr data-record="${esc(data[i].id)}">${row.map((v,j)=>v!==null?`<td>${esc(v)}</td>`:mode==='users'&&j===row.length-1?`<td class="matrix-secret"><span>••••••••</span><button class="matrix-eye" type="button" aria-label="Show password" title="Show password">${matrixEye()}</button><button class="matrix-set-secret" title="Set shared lab password">Set</button></td>`:'<td><button class="matrix-edit">Edit</button> <button class="matrix-delete">Delete</button></td>').join('')}</tr>`).join('')}</tbody></table></div>${!data.length?'<p class="tip">No records yet.</p>':''}${mode==='users'?'<p class="tip">Lab passwords are shared with project members and included in exports and templates. Do not use production credentials.</p>':''}`;
 $('matrix-add').onclick=()=>matrixEdit(mode);$('matrix-search').oninput=e=>{const q=e.target.value.toLowerCase();root.querySelectorAll('tbody tr').forEach(tr=>tr.hidden=!tr.textContent.toLowerCase().includes(q))};root.querySelectorAll('tbody tr').forEach(tr=>{const id=tr.dataset.record;tr.querySelector('.matrix-edit').onclick=()=>matrixEdit(mode,id);tr.querySelector('.matrix-delete').onclick=()=>matrixDelete(mode,id);if(mode==='users'){tr.querySelector('.matrix-eye').onclick=()=>matrixReveal(id,tr);tr.querySelector('.matrix-set-secret').onclick=()=>matrixSetSecret(id)}});
 if(mode==='grants'){const tools=el('details',{class:'matrix-resource-tools'});tools.append(el('summary',{},'Manage resources ('+m.resources.length+')'));const add=el('button',{type:'button',id:'matrix-add-resource'},'+ Add resource');add.onclick=()=>matrixEdit('resources');tools.append(add);for(const r of m.resources){const line=el('div',{class:'lan-device-toolbar'});line.append(el('span',{},matrixResourceName(r)+(r.type?' · '+r.type:'')+(r.notes?' · '+r.notes:'')));const edit=el('button',{type:'button',class:'matrix-resource-edit'},'Edit'),del=el('button',{type:'button',class:'matrix-resource-delete'},'Delete');edit.onclick=()=>matrixEdit('resources',r.id);del.onclick=()=>matrixDelete('resources',r.id);line.append(edit,del);tools.append(line)}root.prepend(tools);if(!m.resources.length)tools.open=true;const grid=el('div',{class:'table-wrap lan-table matrix-table'}),subjects=[...m.groups.map(g=>({...g,kind:'group'})),...m.users.map(u=>({...u,kind:'user'}))];grid.append(exportTable(['Resource',...subjects.map(x=>x.name+' ('+x.kind+')')],m.resources.map(r=>[matrixResourceName(r),...subjects.map(x=>m.grants.filter(g=>g.resource===r.id&&g.subject===x.id&&g.kind===x.kind).map(g=>g.permission).join(', ')||'—')])));root.append(el('h2',{},'Access overview (explicit rights)'),grid)}
}
function matrixEye(){return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>'}
function matrixEdit(mode,id){const m=matrixData(),base=structuredClone(m[mode].find(x=>x.id===id)||{});const field=(k,l,type='text')=>chartField(l,k,base[k]||'',type);const select=(k,l,opts,def='')=>`<label>${l}<select name="${k}">${opts.map(([v,n])=>`<option value="${esc(v)}" ${(base[k]??def)===v?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;let markup='';
 if(mode==='users'){markup=field('name','Name')+field('username','Username')+field('domain','Domain')+field('ou','OU')+`<label>Groups<select name="groups" multiple size="4">${m.groups.map(g=>`<option value="${esc(g.id)}" ${(base.groups||[]).includes(g.id)?'selected':''}>${esc(g.name)}</option>`).join('')}</select></label>`+`<label>Account type<select name="type">${['Admin','User','Other'].map(v=>`<option value="${v}" ${v===(base.type==='Administrator'?'Admin':!base.type?'User':['Admin','User'].includes(base.type)?base.type:'Other')?'selected':''}>${v}</option>`).join('')}</select></label><label data-custom-type>Other account type<input name="customType" value="${esc(base.type&&!['Admin','Administrator','User'].includes(base.type)?base.type:'')}"></label>`+field('auth','Authentication (password / MFA / SSH key)')+field('notes','Notes')+field('password','Password','password')}
 if(mode==='groups')markup=field('name','Group name')+field('notes','Notes');
 if(mode==='resources')markup=field('name','Resource name')+select('deviceId','Linked LAN device (optional)',[['','None'],...chartData().devices.map(d=>[d.id,d.name])])+field('type','Resource type')+field('notes','Notes');
 if(mode==='grants'){if(!m.resources.length||!(m.users.length+m.groups.length)){alert('Add a resource using Manage resources in Access Matrix, and a user or group first.');return}const subjects=[...m.groups.map(g=>['group:'+g.id,g.name+' (Group)']),...m.users.map(u=>['user:'+u.id,u.name+' (User)'])];markup=select('resource','Resource',m.resources.map(r=>[r.id,matrixResourceName(r)]))+`<label>Subject<select name="subject">${subjects.map(([v,n])=>`<option value="${esc(v)}" ${v===base.kind+':'+base.subject?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`+`<label>Permission<input name="permission" required list="matrix-permissions" value="${esc(base.permission||'')}"><datalist id="matrix-permissions">${['Full Control','Modify','Read / Write','Read Only','Execute','Login','No Access'].map(x=>`<option value="${x}">`).join('')}</datalist></label>`+field('notes','Notes')}
 const d=chartDialog((id?'Edit ':'Add ')+({users:'user',groups:'group',resources:'resource',grants:'permission'}[mode]),`<div class="chart-form-grid">${markup}</div>`,f=>{const live=matrixData();const patch=Object.fromEntries([...f].map(([k,v])=>[k,String(v).trim()]));if(mode==='users'){if(patch.type==='Other'){patch.type=patch.customType;if(!patch.type)throw Error('Enter an account type')}delete patch.customType;patch.password=String(f.get('password')??'');patch.groups=f.getAll('groups');if(patch.groups.some(g=>!live.groups.some(x=>x.id===g)))throw Error('A selected group was removed');if(!patch.username)throw Error('Enter a username')}
 if(mode==='grants'){[patch.kind,patch.subject]=patch.subject.split(':');if(!live.resources.some(r=>r.id===patch.resource)||!(patch.kind==='user'?live.users:live.groups).some(x=>x.id===patch.subject))throw Error('Resource or subject removed');if(live.grants.some(g=>g.id!==id&&g.resource===patch.resource&&g.subject===patch.subject&&g.kind===patch.kind))throw Error('This subject already has a permission for this resource. Edit it instead.')}else if(!patch.name)throw Error('Enter a name');if(mode==='resources'&&patch.deviceId&&!chartData().devices.some(x=>x.id===patch.deviceId))throw Error('Linked device removed');const current=live[mode].find(x=>x.id===id);if(id&&!current)throw Error('Record removed by collaborator');if(current)lanPatch(current,base,patch);else live[mode].push({id:chartId(),...patch});checkpoint();if(active==='matrix')renderUserMatrix()});if(mode==='users'){const type=d.querySelector('[name=type]'),custom=d.querySelector('[data-custom-type]'),input=custom.querySelector('input');const toggle=()=>{custom.style.display=type.value==='Other'?'':'none';input.disabled=type.value!=='Other';input.required=type.value==='Other'};type.addEventListener('change',toggle);toggle()}return d;
}
function matrixDelete(mode,id){patchConfirm('Delete record?','Related documented permissions will also be removed.',()=>{const m=matrixData();m[mode]=m[mode].filter(x=>x.id!==id);if(mode==='groups'){for(const u of m.users)u.groups=(u.groups||[]).filter(g=>g!==id);m.grants=m.grants.filter(g=>g.kind!=='group'||g.subject!==id)}if(mode==='users'){m.grants=m.grants.filter(g=>g.kind!=='user'||g.subject!==id)}if(mode==='resources')m.grants=m.grants.filter(g=>g.resource!==id);checkpoint();renderUserMatrix()})}
function matrixSetSecret(id){const base=structuredClone(matrixData().users.find(x=>x.id===id));if(!base)return;chartDialog('Set shared lab password',chartField('Password','password',base.password||'','password'),f=>{const current=matrixData().users.find(x=>x.id===id);if(!current)throw Error('Account removed');lanPatch(current,base,{password:String(f.get('password')??'')});checkpoint();if(active==='matrix')renderUserMatrix()})}
function matrixReveal(id,tr){const span=tr.querySelector('.matrix-secret span'),eye=tr.querySelector('.matrix-eye');if(tr.dataset.revealed){span.textContent='••••••••';delete tr.dataset.revealed;eye.setAttribute('aria-label','Show password');tr.querySelector('.matrix-copy')?.remove();return}const u=matrixData().users.find(x=>x.id===id);if(!u)return;span.textContent=u.password||'';tr.dataset.revealed='1';eye.setAttribute('aria-label','Hide password');const b=el('button',{class:'matrix-copy',type:'button'},'Copy');b.onclick=()=>copyValue(span.textContent,b);span.after(b)}
function workspaceAudit(model=state, diagram=topo){
 const chart=model.networkChart||{}, lans=chart.subnets||[], devices=chart.devices||[], entries=chart.entries||[], findings=[], ranges=[], metrics=[];
 const add=(level,area,detail,lanId='',tool='chart')=>findings.push({level,area,detail,lanId,tool});
 const dev=id=>devices.find(d=>d.id===id);
 for(const s of lans){
  const name=s.name||'Unnamed LAN', rows=entries.filter(e=>e.subnet===s.id), assigned=new Set();let c;
  if(!s.cidr)add('warning',name,'No network CIDR documented',s.id);
  else try{c=chartSubnetInfo(s.cidr)}catch{add('error',name,'Invalid network CIDR: '+s.cidr,s.id)}
  if(c){
   const start=BigInt(c.net),end=start+BigInt(c.size)-1n;
   if(s.cidr.trim()!==c.cidr){try{const input=c.ipv6?cidr6(s.cidr).ip:BigInt(ipv4cidr(s.cidr).ip);if(input!==start)add('warning',name,'Use the canonical network address '+c.cidr,s.id)}catch{}}
   for(const r of ranges)if(r.v6===c.ipv6&&start<=r.end&&end>=r.start)add('error',name,'Network overlaps '+r.name+' ('+r.cidr+')',s.id);
   ranges.push({start,end,v6:c.ipv6,name,cidr:c.cidr});
   const check=(raw,label)=>{try{const n=c.ipv6?parse6(raw):BigInt(parseIPv4(raw));if(n<start||n>end||(!c.ipv6&&c.prefix<31&&(n===start||n===end))){add('error',name,label+' '+raw+' is outside the usable range',s.id);return null}return n.toString()}catch{add('error',name,'Invalid '+label+' '+raw,s.id);return null}};
   const gateways=String(s.gateway||'').split(/[,;\s]+/).filter(Boolean);for(const g of gateways)check(g,'gateway');
   for(const e of rows){const label=dev(e.device)?.name||'Unknown device',raw=String(e.ip||'').split('/')[0].trim(),p=lanPrefix(e,s),gw=lanGateway(e,s);
    if(p&&p!=='/'+c.prefix)add('warning',name,label+' prefix '+p+' differs from /'+c.prefix,s.id);
    for(const g of String(gw||'').split(/[,;\s]+/).filter(g=>g&&g!=='-'))check(g,label+' gateway');
    if(!raw){add('warning',name,label+' has no IP assignment',s.id);continue}if(/^dhcp$/i.test(raw))continue;
    const key=check(raw,label+' IP');if(key!==null){if(assigned.has(key))add('error',name,'Duplicate static IP '+raw,s.id);assigned.add(key)}
   }
   const capacity=BigInt(c.size)-(!c.ipv6&&c.prefix<31?2n:0n),used=BigInt(assigned.size);
   metrics.push({id:s.id,name,cidr:c.cidr,rows:rows.length,used:assigned.size,capacity:capacity.toString(),percent:Number(used*10000n/capacity)/100,color:lanColor(s)});
  }else metrics.push({id:s.id,name,cidr:s.cidr||'Not configured',rows:rows.length,used:0,capacity:null,percent:0,color:lanColor(s)});
  if(s.vlan!==undefined&&s.vlan!==''&&s.vlan!==null&&(!/^\d+$/.test(String(s.vlan))||+s.vlan<1||+s.vlan>4094))add('error',name,'Invalid VLAN ID: '+s.vlan,s.id);
 }
 for(const e of entries){if(!dev(e.device))add('error','IP plan','Assignment refers to a missing device',e.subnet);if(!lans.some(s=>s.id===e.subnet))add('error','IP plan','Assignment refers to a missing LAN');}
 const td=diagram.devices||[],links=diagram.links||[];
 for(const d of devices)if(d.topoId&&!td.some(t=>t.id===d.topoId))add('warning','Topology',d.name+' refers to a missing topology device','','topology');
 for(const l of links)if(!td.some(d=>d.id===l.a)||!td.some(d=>d.id===l.b))add('error','Topology','A cable has a missing endpoint','','topology');
 for(const d of td.filter(d=>d.type!=='Node'))if(!links.some(l=>l.a===d.id||l.b===d.id))add('info','Topology',(d.name||'Device')+' has no cable documented','','topology');
 return {findings,metrics,lans:lans.length,devices:devices.length,entries:entries.length,topology:td.length,links:links.length,pages:(model.notes?.pages||[]).length};
}
function workspaceGo(tool,id){navigate(tool);if(active==='chart'&&id&&lanRegistry().some(s=>s.id===id)){lanSelected=id;lanRenderList();lanRenderDetail()}}
function workspaceReport(a){return ['# Network design review','Generated '+new Date().toISOString(),'','Static documentation review only. No live connectivity tests.','','## Networks',...a.metrics.map(m=>'- '+m.name+' | '+m.cidr+' | '+m.used+' documented static IPs / '+(m.capacity??'unknown')+' usable addresses'),'','## Findings',...(a.findings.length?a.findings.map(f=>'- ['+f.level.toUpperCase()+'] '+f.area+': '+f.detail):['No issues detected by the implemented checks.']),''].join('\n')}
function workspaceMetrics(a){return [['LANs',a.lans,'chart'],['IP assignments',a.entries,'chart'],['Topology devices',a.topology,'topology'],['Cables',a.links,'topology'],['Notes pages',a.pages,'notes'],['Findings',a.findings.filter(f=>f.level!=='info').length,'audit']].map(([label,n,tool])=>`<button class="ws-stat" data-ws-go="${tool}"><span>${label}</span><strong>${n}</strong></button>`).join('')}
function workspaceNetworkCards(a){return a.metrics.map(m=>`<button class="ws-network" data-ws-lan="${esc(m.id)}"><div class="ws-network-head"><i style="background:${m.color}"></i><strong>${esc(m.name)}</strong><span>${esc(m.cidr)}</span></div><div class="ws-meter"><i style="width:${Math.min(100,m.percent)}%;background:${m.color}"></i></div><small>${m.used} static IPs · ${m.rows} assignments · ${m.capacity===null?'capacity unknown':m.capacity+' usable addresses'}</small></button>`).join('')||'<p class="ws-empty">No LANs yet. Start an IP plan or apply your subnet calculations to LAN.</p>'}
function workspaceBind(){content.querySelectorAll('[data-ws-go]').forEach(b=>b.onclick=()=>navigate(b.dataset.wsGo));content.querySelectorAll('[data-ws-lan]').forEach(b=>b.onclick=()=>workspaceGo('chart',b.dataset.wsLan))}
function renderWorkspace(){
 title('PROJECT OVERVIEW');const a=workspaceAudit(),errors=a.findings.filter(f=>f.level==='error').length,warnings=a.findings.filter(f=>f.level==='warning').length;
 content.insertAdjacentHTML('beforeend',`<div class="ws-layout"><section class="ws-hero"><div><span class="ws-kicker">DEVDEN / NETWORKING TOOLKIT 5.3.4</span><h2>Infrastructure workspace</h2></div><button id="ws-palette" class="ws-search">Search tools <kbd>Ctrl K</kbd></button></section><div class="ws-stats">${workspaceMetrics(a)}</div><div class="ws-columns"><section class="ws-panel"><div class="ws-heading"><div><span class="ws-kicker">ADDRESS PLANNING</span><h2>Network inventory</h2></div><button data-ws-go="chart">Open IP plan</button></div><input id="ws-network-search" placeholder="Filter by name or CIDR" aria-label="Filter networks"><div id="ws-networks" class="ws-networks">${workspaceNetworkCards(a)}</div></section><div class="ws-stack"><section class="ws-panel"><span class="ws-kicker">DESIGN REVIEW</span><h2>${!a.lans?'Start documenting':errors?'Review required':warnings?'Check warnings':'No detected errors'}</h2><p>${errors} errors · ${warnings} warnings · ${a.findings.filter(f=>f.level==='info').length} observations</p><p class="ws-muted">Checks documented values, not the live network.</p><button class="primary" data-ws-go="audit">Open design review</button></section><section class="ws-panel"><span class="ws-kicker">WORKFLOW</span><h2>From plan to configuration</h2><div class="ws-actions"><button data-ws-go="vlsm">01 <b>Plan subnets</b></button><button data-ws-go="topology">02 <b>Draw topology</b></button><button data-ws-go="config">03 <b>Draft IOS commands</b></button><button data-ws-go="notes">04 <b>Write documentation</b></button></div></section></div></div></div>`);
 workspaceBind();$('ws-palette').onclick=workspacePalette;$('ws-network-search').oninput=e=>{const q=e.target.value.toLowerCase();$('ws-networks').innerHTML=workspaceNetworkCards({...a,metrics:a.metrics.filter(m=>(m.name+' '+m.cidr).toLowerCase().includes(q))});$('ws-networks').querySelectorAll('[data-ws-lan]').forEach(b=>b.onclick=()=>workspaceGo('chart',b.dataset.wsLan))};
}
function renderAudit(){title('DESIGN REVIEW');const a=workspaceAudit();content.insertAdjacentHTML('beforeend',`<div class="ws-layout"><section class="ws-panel"><div class="ws-heading"><div><span class="ws-kicker">STATIC VALIDATION</span><h2>Network health check</h2></div><button id="ws-audit-export">Export report</button></div><div class="ws-filter"><label>Severity <select id="ws-severity"><option value="all">All findings</option><option value="error">Errors</option><option value="warning">Warnings</option><option value="info">Observations</option></select></label><input id="ws-audit-search" placeholder="Search findings" aria-label="Search findings"><button id="ws-audit-refresh">Refresh</button></div><p class="ws-muted">${a.lans} LANs checked. Separate VRFs are not modeled; overlapping ranges are flagged for review. DHCP leases, routes and live reachability are not tested.</p><div id="ws-findings"></div></section></div>`);
 const draw=()=>{const q=$('ws-audit-search').value.toLowerCase(),level=$('ws-severity').value;const filtered=a.findings.filter(f=>(level==='all'||level===f.level)&&(f.area+' '+f.detail).toLowerCase().includes(q));$('ws-findings').innerHTML=filtered.map(f=>`<div class="ws-finding"><span class="ws-severity ${f.level}">${f.level}</span><div><strong>${esc(f.area)}</strong><p>${esc(f.detail)}</p></div><button data-finding="${a.findings.indexOf(f)}">Open →</button></div>`).join('')||`<p class="ws-empty">${!a.lans&&!a.topology?'Nothing to validate yet.':a.findings.length?'No findings match this filter.':'No issues detected by these checks.'}</p>`;$('ws-findings').querySelectorAll('[data-finding]').forEach(b=>b.onclick=()=>{const f=a.findings[+b.dataset.finding];workspaceGo(f.tool,f.lanId)})};$('ws-severity').onchange=draw;$('ws-audit-search').oninput=draw;$('ws-audit-refresh').onclick=renderAudit;$('ws-audit-export').onclick=()=>download('network-design-review.md',workspaceReport(a),'text/markdown');if(lanLegacyCleanup50().length){const b=el('button',{id:'audit-cleanup50'},'Clean deleted LANs');b.onclick=lanCleanupReview50;$('ws-audit-refresh').after(b)}draw();}
function workspaceIOS(opts){
 const hostname=String(opts.hostname).trim(),port=String(opts.port).trim(),mode=opts.mode;
 if(!/^[A-Za-z][A-Za-z0-9-]{0,62}$/.test(hostname)||hostname.endsWith('-'))throw Error('Use a valid IOS hostname (letters, digits, hyphens).');
 if(!['routed','svi','access','trunk','routed6','svi6','subinterface'].includes(mode))throw Error('Select a supported configuration type.');
 const svi=['svi','svi6'].includes(mode),l2=['access','trunk'].includes(mode),ipv6=['routed6','svi6'].includes(mode),range=l2&&/^(?:GigabitEthernet|FastEthernet|TenGigabitEthernet|Ethernet|Gi|Fa|Te|Eth)\d+(?:\/\d+){0,3}\s*-\s*\d{1,3}$/i.test(port);
 if(!svi&&!range&&!/^(?:GigabitEthernet|FastEthernet|TenGigabitEthernet|Ethernet|Gi|Fa|Te|Eth)\d+(?:\/\d+){0,3}$/i.test(port))throw Error('Enter an Ethernet interface, e.g. GigabitEthernet0/1. Access/trunk also support ranges such as Gi0/1 - 4.');
 const vlan=String(opts.vlan||'').trim();if((svi||l2||mode==='subinterface')&&(!/^\d+$/.test(vlan)||+vlan<1||+vlan>4094))throw Error('VLAN must be 1–4094.');
 const lines=['configure terminal','hostname '+hostname];
 if(svi||l2)lines.push('vlan '+vlan,'exit');
 if(ipv6&&opts.enableIPv6)lines.push('ipv6 unicast-routing');
 lines.push((range?'interface range ':'interface ')+(svi?'Vlan'+vlan:mode==='subinterface'?port+'.'+vlan:port));
 const desc=String(opts.description||'').trim();if(/[\r\n\x00-\x1f]/.test(desc)||desc.length>240)throw Error('Interface description must be a single line, max 240 characters.');if(desc)lines.push(' description '+desc);
 if(mode==='subinterface')lines.push(' encapsulation dot1Q '+vlan);
 if(!l2){
  const raw=String(opts.ip||'').trim(),prefix=String(opts.prefix||'').trim().replace(/^\//,'');if(!raw||!/^\d{1,3}$/.test(prefix)||+prefix>(ipv6?128:32))throw Error('Enter an '+(ipv6?'IPv6':'IPv4')+' address and valid prefix.');
  if(ipv6){const c=cidr6(raw+'/'+prefix),net=(c.ip>>BigInt(128-c.p))<<BigInt(128-c.p);if(opts.network){const n=cidr6(opts.network);if(c.p!==n.p||net!==((n.ip>>BigInt(128-n.p))<<BigInt(128-n.p)))throw Error('Address and prefix must match the selected LAN.');}lines.push(' ipv6 address '+format6(c.ip)+'/'+c.p)}else{const c=ipv4cidr(raw+'/'+prefix);if(c.p<31&&(c.ip===c.net||c.ip===c.net+c.size-1))throw Error('The IP is a network or broadcast address.');if(opts.network){const n=ipv4cidr(opts.network);if(c.p!==n.p||c.net!==n.net)throw Error('Address and prefix must match the selected LAN.');}lines.push(' ip address '+ip4(c.ip)+' '+ip4(c.mask));}
 }else if(mode==='access')lines.push(' switchport mode access',' switchport access vlan '+vlan);else lines.push(' switchport mode trunk',' switchport trunk allowed vlan add '+vlan);
 lines.push(opts.shutdown?' shutdown':' no shutdown','exit','end');return lines.join('\n');
}
function renderInterfaceDraft(){title('CONFIGURATION BUILDER');const lans=state.networkChart?.subnets||[];content.insertAdjacentHTML('beforeend',`<div class="ws-layout ws-columns"><section class="ws-panel"><h2>Interface</h2><div class="ws-form"><label>LAN source<select id="ws-cfg-lan"><option value="">Manual input</option>${lans.filter(s=>s.cidr).map(s=>`<option value="${esc(s.id)}">${esc(s.name+' · '+s.cidr)}</option>`).join('')}</select></label><label>Configuration type<select id="ws-cfg-mode"><option value="routed">Router Ethernet interface</option><option value="svi">Switch virtual interface (SVI)</option><option value="access">Switch access port</option><option value="trunk">Switch trunk port</option><option value="subinterface">Router 802.1Q subinterface</option><option value="routed6">Router IPv6 interface</option><option value="svi6">Switch IPv6 SVI</option></select></label><label>Hostname<input id="ws-cfg-host" value="R1" spellcheck="false"></label><label id="ws-cfg-port-label">Interface<input id="ws-cfg-port" value="GigabitEthernet0/1" spellcheck="false"></label><label>Port description<input id="ws-cfg-description" placeholder="Uplink to SW1" maxlength="240"></label><label id="ws-cfg-ip-label">IP address<input id="ws-cfg-ip" placeholder="192.168.10.1" spellcheck="false"></label><label id="ws-cfg-prefix-label">Prefix<input id="ws-cfg-prefix" value="24" inputmode="numeric"></label><label id="ws-cfg-vlan-label">VLAN<input id="ws-cfg-vlan" value="10" inputmode="numeric"></label></div><label class="tk-check"><input id="ws-cfg-shutdown" type="checkbox"> Administratively shut down this interface</label><label class="tk-check" id="ws-cfg-ipv6-toggle"><input id="ws-cfg-enable6" type="checkbox"> Enable IPv6 unicast routing</label><p id="ws-cfg-hint" class="ws-muted"></p></section><section class="ws-panel"><div class="ws-heading"><div><h2>Generated CLI</h2></div><div class="ws-inline"><button id="ws-cfg-copy">Copy</button><button id="ws-cfg-save">Download</button></div></div><pre id="ws-cfg-output" class="ws-code" tabindex="0"></pre><p id="ws-cfg-status" role="status" class="ws-muted"></p><p class="ws-muted">Routed mode is for a router, not a Layer 2 switchport. SVI reachability requires an active VLAN. Trunk mode adds the selected VLAN to the existing allowed list; verify native VLAN and peer configuration separately. No credentials or save command are generated.</p></section></div>`);
 let result='';const update=()=>{const mode=$('ws-cfg-mode').value,ipMode=!['access','trunk'].includes(mode),s=lans.find(s=>s.id===$('ws-cfg-lan').value);$('ws-cfg-port-label').hidden=['svi','svi6'].includes(mode);$('ws-cfg-ip-label').hidden=!ipMode;$('ws-cfg-prefix-label').hidden=!ipMode;$('ws-cfg-vlan-label').hidden=['routed','routed6'].includes(mode);$('ws-cfg-ipv6-toggle').hidden=!['routed6','svi6'].includes(mode);try{result=workspaceIOS({shutdown:$('ws-cfg-shutdown').checked,enableIPv6:$('ws-cfg-enable6').checked,description:$('ws-cfg-description').value,hostname:$('ws-cfg-host').value,port:$('ws-cfg-port').value,mode,ip:$('ws-cfg-ip').value,prefix:$('ws-cfg-prefix').value,vlan:$('ws-cfg-vlan').value,network:s?.cidr});$('ws-cfg-output').textContent=result;$('ws-cfg-status').textContent='Draft ready for review.'}catch(e){result='';$('ws-cfg-output').textContent='// '+e.message;$('ws-cfg-status').textContent='Complete the required fields.'}$('ws-cfg-copy').disabled=$('ws-cfg-save').disabled=!result};
 $('ws-cfg-lan').onchange=()=>{const s=lans.find(s=>s.id===$('ws-cfg-lan').value);if(s){try{const ipv6=s.cidr.includes(':'),c=ipv6?cidr6(s.cidr):ipv4cidr(s.cidr);$('ws-cfg-prefix').value=c.p;const mode=$('ws-cfg-mode').value;if(ipv6&&['routed','svi'].includes(mode))$('ws-cfg-mode').value=mode+'6';else if(!ipv6&&['routed6','svi6'].includes(mode))$('ws-cfg-mode').value=mode.slice(0,-1);$('ws-cfg-ip').value=String(s.gateway||'').split(/[,;\s]+/)[0];$('ws-cfg-vlan').value=s.vlan||'';$('ws-cfg-hint').textContent='Loaded '+s.name+'. Confirm the intended device IP and interface.'}catch{}}else $('ws-cfg-hint').textContent='Manual configuration.';update()};content.querySelectorAll('.ws-form input,.ws-form select:not(#ws-cfg-lan),#ws-cfg-shutdown,#ws-cfg-enable6').forEach(e=>e.oninput=update);$('ws-cfg-copy').onclick=async()=>{try{await navigator.clipboard.writeText(result);$('ws-cfg-status').textContent='Copied.'}catch{$('ws-cfg-status').textContent='Clipboard unavailable. Select and copy the commands manually.'}};$('ws-cfg-save').onclick=()=>download('ios-interface-config.txt',result+'\n');update();
}
function workspacePalette(){
 if($('ws-command'))return;const d=el('dialog',{id:'ws-command','aria-label':'Search tools'});d.innerHTML='<div class="ws-command-head"><input id="ws-command-input" placeholder="Search tools…" aria-label="Search tools"><button id="ws-command-close" aria-label="Close">×</button></div><div id="ws-command-results"></div>';document.body.append(d);
 const commands=sections.flatMap(([g,items])=>items.map(([name,key])=>({name,key,g})));const draw=()=>{const q=$('ws-command-input').value.toLowerCase().trim();const list=commands.filter(c=>(c.name+' '+c.key+' '+c.g).toLowerCase().includes(q));$('ws-command-results').innerHTML=list.map(c=>`<button data-command="${c.key}"><span>${esc(c.name)}</span><small>${esc(c.g)}</small></button>`).join('')||'<p>No matching tools.</p>';$('ws-command-results').querySelectorAll('button').forEach(b=>b.onclick=()=>{d.close();navigate(b.dataset.command)})};d.addEventListener('close',()=>d.remove());$('ws-command-close').onclick=()=>d.close();$('ws-command-input').oninput=draw;$('ws-command-input').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('ws-command-results').querySelector('button')?.click()}};draw();d.showModal();$('ws-command-input').focus();
}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')&&active!=='notes'){e.preventDefault();workspacePalette()}});
function toolkitPrefs(){const base={welcome:true,resume:true,compact:false,font:'Verdana',size:11,spellcheck:true,spellcheckLanguage:'en',continuousNotes:true,saveCommand:'write memory',confirm:true};try{return {...base,...JSON.parse(toolkitStore.getItem(toolkitStorageKey('devden-preferences-v3'))||'{}'),saveCommand:'write memory'}}catch{return base}}
function setToolkitPrefs(patch){try{toolkitStore.setItem(toolkitStorageKey('devden-preferences-v3'),JSON.stringify({...toolkitPrefs(),...patch}));applyToolkitPrefs();return true}catch(e){storageWarning('preferences',e);return false}}
function applyToolkitPrefs(){document.body.classList.toggle('tk-compact',!!toolkitPrefs().compact)}
function rememberToolkitView(k){if(!window.tk3Initialized||!toolkitPrefs().resume)return;try{toolkitStore.setItem(toolkitStorageKey('devden-last-view-v3'),k)}catch{}}
function tkRead(key,fallback){try{return JSON.parse(toolkitStore.getItem(toolkitStorageKey(key))||'null')??fallback}catch{return fallback}}
function tkWrite(key,data){try{toolkitStore.setItem(toolkitStorageKey(key),JSON.stringify(data));return true}catch(e){storageWarning(key,e);return false}}
function tkSafeName(s){return String(s||'configuration').replace(/[^a-z0-9_-]+/gi,'-').slice(0,100)||'configuration'}
function tkModal(id,label,html){if($(id))return $(id);const d=el('dialog',{id,class:'tk-dialog','aria-label':label});d.innerHTML=html;document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});d.querySelector('[data-tk-close]')?.addEventListener('click',()=>d.close());d.showModal();return d}
function welcomeToolkit(){const d=tkModal('tk-welcome','Welcome to Networking Toolkit',`<header class="tk-modal-head"><img src="${esc($('logo')?.getAttribute('src')||'logo.png')}" alt=""><div><span class="ws-kicker">DEVDEN / 5.3.4</span><h2>Networking Toolkit</h2></div><button data-tk-close aria-label="Close welcome">×</button></header><div class="tk-welcome-actions">${[['continue','→','Continue','Resume workspace'],['guide','✦','Get Started','Guided project'],['new','+','New Project','Blank Solo workspace'],['projects','▤','Open Projects','Saved projects & backups'],['config','⌘','Configuration Builder','Router & switch CLI'],['settings','⚙','Settings','Workspace preferences']].map(([k,i,t,x])=>`<button data-welcome="${k}"><span class="tk-action-icon">${i}</span><span><strong>${t}</strong><small>${x}</small></span><span class="tk-action-arrow" aria-hidden="true">›</span></button>`).join('')}</div>${templateLibrary().length?`<section class="tk-recent"><span class="ws-kicker">RECENT SAVED PROJECTS</span>${templateLibrary().slice(-3).reverse().map(t=>`<button data-recent="${esc(t.id)}"><span>▤ ${esc(t.name)}</span><span>›</span></button>`).join('')}</section>`:''}<footer><label><input id="tk-hide-welcome" type="checkbox" ${toolkitPrefs().welcome?'':'checked'}> Don't show on startup</label><button data-tk-close-secondary>Close</button></footer>`);d.querySelector('#tk-hide-welcome').onchange=e=>setToolkitPrefs({welcome:!e.target.checked});d.querySelector('[data-tk-close-secondary]').onclick=()=>d.close();d.querySelectorAll('[data-recent]').forEach(b=>b.onclick=()=>{d.close();showTemplates();document.querySelectorAll('[data-load-template]').forEach(x=>{if(x.dataset.loadTemplate===b.dataset.recent)x.click()})});d.querySelectorAll('[data-welcome]').forEach(b=>b.onclick=()=>{const k=b.dataset.welcome;d.close();if(k==='continue')return;if(k==='projects')showTemplates();else if(k==='new'||k==='guide'){newTemplatePrompt(null,k==='guide'?'wizard':'ipv4')}else navigate(k)});return d}
function renderSettings(){title('SETTINGS');const p=toolkitPrefs();content.insertAdjacentHTML('beforeend',`<div class="ws-layout tk-settings"><section class="ws-panel"><span class="ws-kicker">PERSONAL · THIS BROWSER</span><h2>General</h2>${[['welcome','Show welcome popup on startup'],['resume','Remember last active tool'],['compact','Compact sidebar spacing'],['confirm','Confirm configuration deletion']].map(([k,t])=>`<label class="tk-check"><input type="checkbox" data-pref="${k}" ${p[k]?'checked':''}> ${t}</label>`).join('')}<button id="tk-show-welcome">Open welcome screen</button></section><section class="ws-panel"><h2>Notes & documents</h2><div class="ws-form"><label>Default font<input data-pref="font" list="tk-default-fonts" value="${esc(p.font)}" autocomplete="off"><datalist id="tk-default-fonts">${(typeof WORD_FONT_CATALOG!=='undefined'?WORD_FONT_CATALOG:['Verdana','Arial','Calibri','Georgia','Times New Roman','Consolas']).map(f=>`<option value="${esc(f)}"></option>`).join('')}</datalist></label><label>Default font size (pt)<input data-pref="size" type="number" min="1" max="1638" step="0.5" value="${Number(p.size)||11}"></label></div><div class="pref53-row"><div><strong>Spellcheck</strong><small>Uses your browser's installed dictionaries.</small></div><label class="pref53-toggle"><input type="checkbox" role="switch" aria-label="Spellcheck" data-pref="spellcheck" ${p.spellcheck?'checked':''}><span></span></label></div><div class="pref53-row"><label for="pref53-language">Default spellcheck language</label><select id="pref53-language" data-pref="spellcheckLanguage" ${p.spellcheck?'':'disabled'}>${[['en','English'],['da','Danish'],['en-GB','English (UK)'],['en-US','English (US)']].map(([v,n])=>`<option value="${v}" ${p.spellcheckLanguage===v?'selected':''}>${n}</option>`).join('')}</select></div></section><section class="ws-panel" id="pref53-feedback"><h2>Feedback</h2><p class="ws-muted">Report a bug, suggest a feature or send general feedback.</p><div class="ws-inline"><button type="button" id="feedback52-open">Send feedback</button><button type="button" id="pref53-news">What's new</button></div><p id="pref53-feedback-status" class="ws-muted" role="status"></p></section><section class="ws-panel"><h2>Backup & data</h2><div class="ws-inline"><button id="tk-settings-projects">Projects & backups</button><button id="tk-settings-offline">Offline copy</button><button id="tk-settings-lib">Export personal CLI library</button></div><p class="ws-muted">Personal: local browser · Project: shared snapshot</p></section><section class="ws-panel"><h2>About</h2><p>Networking Toolkit 5.3.4 · DenDev</p><p class="ws-muted">No network commands are executed by this site.</p><button id="tk-reset-prefs">Reset preferences</button><p id="tk-pref-status" role="status" class="ws-muted"></p></section></div>`);content.querySelectorAll('[data-pref]').forEach(x=>x.onchange=()=>{let v=x.type==='checkbox'?x.checked:x.type==='number'?Number(x.value):x.value;if(x.dataset.pref==='font'){v=typeof notesFontName==='function'?notesFontName(v):String(v).trim();if(!v){x.value=toolkitPrefs().font;return}}if(x.type==='number'&&(!Number.isFinite(v)||!Number.isInteger(v*2)||v<1||v>1638)){x.value=toolkitPrefs().size;return}if(setToolkitPrefs({[x.dataset.pref]:v})){$('tk-pref-status').textContent='Saved locally.';if(x.dataset.pref==='spellcheck')$('pref53-language').disabled=!v}});$('feedback52-open').onclick=()=>{if(window.DevDenFeedback?.open)window.DevDenFeedback.open();else $('pref53-feedback-status').textContent='Feedback requires the online Toolkit.'};$('pref53-news').onclick=()=>{if(window.DevDenFeedback?.news)window.DevDenFeedback.news();else $('pref53-feedback-status').textContent='5.3.4: editable exports, VLAN planning and workspace improvements.'};$('tk-show-welcome').onclick=welcomeToolkit;$('tk-settings-projects').onclick=showTemplates;$('tk-settings-offline').onclick=showOfflineDownload;$('tk-settings-lib').onclick=()=>download('CLI-library.json',JSON.stringify({format:'devden-cli-v1',records:tkConfigRecords('global')},null,2),'application/json');$('tk-reset-prefs').onclick=()=>{if(confirm('Reset personal preferences?')){toolkitStore.removeItem(toolkitStorageKey('devden-preferences-v3'));applyToolkitPrefs();renderSettings()}}}
const TK_STEPS=[['project','Project setup','Name and describe the workspace.','wizard'],['design','Network design','Create LANs and devices.','chart'],['ip','IP plan','Assign IPv4/IPv6 addresses, prefixes and gateways.','chart'],['topology','Topology','LANs and devices appear automatically from IP-Plan. Draw and label the real cables.','topology'],['access','Access matrix','Document accounts and access rights.','matrix'],['config','Configuration Builder','Build and review CLI using the IP-Plan. Export in the final step.','config'],['verify','Verification','Review design findings and record manual tests.','verify'],['notes','Documentation','Write and insert network references.','notes'],['export','Export','Preview, arrange and export the selected project sections.','export']];
function tkGuide(){if(!state.projectGuide||typeof state.projectGuide!=='object')state.projectGuide={name:'',description:'',domain:'',current:0,steps:{}};state.projectGuide.steps ||= {};return state.projectGuide}
function tkGuideHints(){const a=workspaceAudit(),g=tkGuide();return {project:g.name?'Project named':'Enter a project name',design:a.lans+' LANs / '+a.devices+' IP-plan devices',subnet:a.metrics.filter(m=>m.capacity!==null).length+' documented networks',ip:a.entries+' IP assignments',topology:a.topology+' devices / '+a.links+' cables',access:(state.userMatrix?.users||[]).length+' users',config:tkConfigRecords('project').length+' saved configurations',verify:a.findings.filter(f=>f.level==='error').length+' static audit errors',notes:a.pages+' documents',export:'Open the central Export workspace'} }
function renderWizard(){title('GET STARTED');const g=tkGuide(),i=Math.max(0,Math.min(TK_STEPS.length-1,Number(g.current)||0)),step=TK_STEPS[i],h=smartGuideStatus(),done=TK_STEPS.filter(s=>g.steps[s[0]]==='done').length,skipped=TK_STEPS.filter(s=>g.steps[s[0]]==='skip').length;content.insertAdjacentHTML('beforeend',`<div class="ws-layout"><section class="ws-hero"><div><span class="ws-kicker">OPTIONAL PROJECT GUIDE</span><h2>${esc(g.name||'Design to deployment')}</h2></div><button id="tk-guide-projects">Open projects</button></section><div class="ws-meter"><i style="width:${done/TK_STEPS.length*100}%;background:#76b9ff"></i></div><p class="ws-muted">${done}/${TK_STEPS.length} completed · ${skipped} skipped</p><div class="tk-guide-grid"><section class="ws-panel tk-step-list">${TK_STEPS.map(([k,t,d],n)=>`<button data-step="${n}" class="${n===i?'tk-selected':''}"><span>${g.steps[k]==='done'?'✓':g.steps[k]==='skip'?'–':String(n+1).padStart(2,'0')}</span><span><strong>${t}</strong><small>${esc(h[k])}</small></span></button>`).join('')}</section><section class="ws-panel"><span class="ws-kicker">STEP ${i+1} OF ${TK_STEPS.length}</span><h2>${step[1]}</h2><p>${step[2]}</p>${i===0?`<div class="ws-form"><label>Name<input id="tk-project-name" value="${esc(g.name||'')}"></label><label>Description<textarea id="tk-project-description">${esc(g.description||'')}</textarea></label><label>Domain<input id="tk-project-domain" value="${esc(g.domain||'')}" placeholder="lab.local"></label></div>`:`<p class="ws-muted">${esc(h[step[0]])}</p><button class="primary" id="tk-open-step">Open ${step[1]}</button>`}<div class="tk-wizard-actions"><button id="tk-step-back" ${i===0?'disabled':''}>Back</button><button id="tk-step-skip">Skip</button><button id="tk-step-clear">Mark incomplete</button><button class="primary" id="tk-step-next">Complete & Next</button></div></section></div></div>`);for(const [id,k] of [['tk-project-name','name'],['tk-project-description','description'],['tk-project-domain','domain']])if($(id))$(id).onchange=e=>{tkGuide()[k]=e.target.value.trim();checkpoint()};const go=(n,status)=>{const live=tkGuide();if(status)live.steps[step[0]]=status;live.current=Math.max(0,Math.min(TK_STEPS.length-1,n));checkpoint();renderWizard()};content.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>go(+b.dataset.step));$('tk-step-back').onclick=()=>go(i-1);$('tk-step-skip').onclick=()=>go(i+1,'skip');$('tk-step-clear').onclick=()=>go(i,'pending');$('tk-step-next').onclick=()=>go(i+1,'done');$('tk-open-step')&&($('tk-open-step').onclick=()=>navigate(step[3]));$('tk-guide-projects').onclick=showTemplates}
function tkConfigRecords(scope){if(scope==='global'){const r=tkRead('devden-cli-library-v3',[]);return Array.isArray(r)?r.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'):[]}if(!Array.isArray(state.configLibrary))state.configLibrary=[];return state.configLibrary.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string')}
function tkSaveConfigs(scope,records){if(scope==='global')return tkWrite('devden-cli-library-v3',records);state.configLibrary=records;return checkpoint()!==false}
function tkConfigFind(id){return tkConfigRecords('project').find(r=>r.id===id)}
function unifiedSuggestedPorts(d){const c=state.networkChart||{},out=[];for(const e of c.entries||[]){if(e.device!==d.id||!e.port||!e.ip||!e.subnet)continue;const s=(c.subnets||[]).find(x=>x.id===e.subnet);if(!s?.cidr)continue;const port=String(e.port).trim(),ip=String(e.ip).split('/')[0],ipv6=ip.includes(':'),svi=/^vlan(\d+)$/i.exec(port);let mode,vlan=e.vlan||s.vlan||'';if(d.type==='Router'&&!svi)mode=ipv6?'routed6':'routed';else if(d.type==='Switch'&&svi){if(vlan&&String(vlan)!==svi[1])continue;mode=ipv6?'svi6':'svi';vlan=svi[1]}else continue;const peer=(c.entries||[]).find(x=>x.id===e.connectedTo),pd=(c.devices||[]).find(x=>x.id===peer?.device),desc=pd?('To '+pd.name+(peer.port?' '+peer.port:'')):'';const p={id:chartId(),mode,port,ip,prefix:String(lanPrefix(e,s)),vlan:String(vlan),entryId:e.id,followPort:true,description:desc,followDescription:true,shutdown:false,enableIPv6:false};try{workspaceIOS({...tkResolvePort(p),hostname:d.name});if(!out.some(x=>x.port.toLowerCase()===port.toLowerCase()&&x.mode===mode))out.push(p)}catch{}}return out}
function tkResolvePort(p){const opts={...p};if(p.entryId){const e=(state.networkChart?.entries||[]).find(e=>e.id===p.entryId);if(!e)throw Error('Linked IP assignment was removed. Re-link this port.');const s=(state.networkChart?.subnets||[]).find(s=>s.id===e.subnet);if(!s)throw Error('Linked LAN was removed.');opts.ip=String(e.ip||'').split('/')[0];opts.prefix=lanPrefix(e,s);opts.network=s.cidr;opts.vlan=e.vlan||s.vlan||p.vlan;if(p.followPort&&e.port)opts.port=e.port;if(!p.description||p.followDescription)opts.description=smartPortDescription(p);}else if(p.lanId){const s=(state.networkChart?.subnets||[]).find(s=>s.id===p.lanId);if(!s)throw Error('Linked LAN was removed.');opts.network=s.cidr;opts.prefix=s.cidr?.split('/')[1];opts.vlan=s.vlan||p.vlan;}return opts}
function tkConfigOutput(r,mode='cli'){if(r.kind!=='structured')return tkExpandVariables(r.cli||'',{'project.domain':state.projectGuide?.domain||'',...(r.variables||{})});const device=r.deviceId?(state.networkChart?.devices||[]).find(d=>d.id===r.deviceId):null;if(r.deviceId&&!device)throw Error('Linked device was removed. Re-link configuration.');const host=device?.name||r.hostname||'R1';if(!/^[A-Za-z][A-Za-z0-9-]{0,62}$/.test(host)||host.endsWith('-'))throw Error('Invalid IOS hostname');const lines=['hostname '+host];if(r.base)lines.push('no ip domain-lookup','service password-encryption','line console 0',' logging synchronous','exit');const domain=r.followDomain?(state.projectGuide?.domain||''):r.domain;if(domain){if(!/^[a-z0-9][a-z0-9.-]*$/i.test(domain))throw Error('Invalid domain');lines.push('ip domain-name '+domain)}for(const port of smartEffectivePorts(r)){if(r.deviceId&&port.entryId&&!(state.networkChart?.entries||[]).some(e=>e.id===port.entryId&&e.device===r.deviceId))throw Error('An interface refers to an assignment from another or removed device. Edit the interface.');const cfg=workspaceIOS({...tkResolvePort(port),hostname:host});lines.push('!',...cfg.split('\n').slice(2,-1))}if(typeof r.extra==='string'&&r.extra.trim()){if(/^\s*(?:enable|configure terminal|end|write memory|copy running-config startup-config)\s*$/im.test(r.extra))throw Error('Additional commands must be configuration-mode fragments, without enable/configure terminal/end/save wrappers.');lines.push('!',...tkExpandVariables(r.extra.trim(),{'device.hostname':host,'project.domain':state.projectGuide?.domain||'',...(r.variables||{})}).split('\n'))}if(mode==='startup')return [...lines.map(l=>/^\s*exit\s*$/i.test(l)?'!':l),'end'].filter((l,i,a)=>l!=='!'||a[i-1]!=='!').join('\n');return ['enable','configure terminal',...lines,'end',...(r.save===false||!toolkitPrefs().saveCommand?[]:[toolkitPrefs().saveCommand])].join('\n')}
function tkConfigRedact(text){return String(text).split('\n').map(l=>/\b(secret|password|community|pre-shared-key|key-string|private-key|authentication-key|message-digest-key)\b/i.test(l)&&!/^\s*(?:no )?service password-encryption\s*$/i.test(l)?'! [credential-related line omitted]':l).join('\n')}
let tkCfgScope='project',tkCfgSelection=null;
function tkPortIdentity(p){if(['svi','svi6'].includes(p.mode))return 'vlan'+p.vlan+(p.mode==='svi6'?':ipv6':':ipv4');return String(p.port).toLowerCase()+(p.mode==='subinterface'?'.'+p.vlan:p.mode==='routed6'?':ipv6':'')}
function tkConfigDraftPort(){return {id:chartId(),shutdown:$('ws-cfg-shutdown').checked,enableIPv6:$('ws-cfg-enable6').checked,mode:$('ws-cfg-mode').value,port:$('ws-cfg-port').value,description:$('ws-cfg-description').value,ip:$('ws-cfg-ip').value,prefix:$('ws-cfg-prefix').value,vlan:$('ws-cfg-vlan').value,lanId:$('ws-cfg-lan').value,entryId:$('tk-cfg-entry')?.value||'',followPort:!!$('tk-cfg-follow-port')?.checked}}
function renderConfigLegacy50(){renderInterfaceDraft();const draft=content.querySelector('.ws-layout');draft.id="cfg50-interface";draft.insertAdjacentHTML('beforebegin',`<div class="ws-layout"><section class="ws-panel"><div class="ws-heading"><div><h2>Configurations</h2></div><div class="ws-inline"><button id="tk-cfg-new" class="primary">+ Manual</button><button id="tk-cfg-structured">+ Device</button><button id="tk-cfg-import">Import</button><button id="tk-cfg-presets">Presets</button><button id="tk-cfg-import-devices">Import from IP-Plan</button><input id="tk-cfg-file" type="file" accept=".json,.cfg,.txt,.conf" hidden></div></div><div class="tk-config-grid cfg50-grid"><div><label>Library<select id="tk-cfg-scope"><option value="project">Current project (shared)</option><option value="global">Personal library (local)</option></select></label><input id="tk-cfg-search" placeholder="Search name, description or folder" aria-label="Search configurations"><label class="tk-check"><input id="tk-cfg-favorite-only" type="checkbox"> Favorites only</label><div id="tk-cfg-list"></div><button id="tk-cfg-export-all">Export library JSON</button><button id="tk-cfg-zip">Download all CLI files</button></div><div id="tk-cfg-editor"></div></div></section></div>`);const library=draft.previousElementSibling;library.id='cfg50-library';const toolbar=el('div',{class:'cfg50-tabs',role:'group','aria-label':'Configuration workspace'});const libraryTab=el('button',{id:'cfg50-library-tab'},'Device configurations'),interfaceTab=el('button',{id:'cfg50-interface-tab'},'Interface builder');toolbar.append(libraryTab,interfaceTab);library.before(toolbar);function showConfig50(mode){const isPort=mode==='interface';library.hidden=isPort;draft.hidden=!isPort;libraryTab.setAttribute('aria-pressed',String(!isPort));interfaceTab.setAttribute('aria-pressed',String(isPort));if(isPort)cfg50SyncPort();}libraryTab.onclick=()=>showConfig50('library');interfaceTab.onclick=()=>showConfig50('interface');const select=$('tk-cfg-scope');select.value=tkCfgScope;select.onchange=()=>{tkCfgScope=select.value;tkCfgSelection=null;drawList();drawEditor()};const records=()=>tkConfigRecords(tkCfgScope);const selected=()=>records().find(r=>r.id===tkCfgSelection);const save=r=>{const list=records(),before=list.find(x=>x.id===r.id);if(before){const old={...before};delete old.history;const fresh={...r};delete fresh.history;if(JSON.stringify(old)!==JSON.stringify(fresh))r={...r,history:[{at:new Date().toISOString(),record:old},...(before.history||[])].slice(0,8)}}const next=list.some(x=>x.id===r.id)?list.map(x=>x.id===r.id?r:x):[...list,r];if(tkSaveConfigs(tkCfgScope,next)){tkCfgSelection=r.id;drawList();return true}return false};const drawList=()=>{const q=$('tk-cfg-search').value.toLowerCase();$('tk-cfg-list').innerHTML=records().filter(r=>(r.name+' '+(r.description||'')+' '+(r.folder||'')).toLowerCase().includes(q)&&(!$('tk-cfg-favorite-only').checked||r.favorite)).sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite)||a.name.localeCompare(b.name)).map(r=>`<button class="tk-config-item ${r.id===tkCfgSelection?'tk-selected':''}" data-config-id="${esc(r.id)}"><strong>${r.favorite?'★ ':''}${esc(r.name)}</strong><small>${r.folder?esc(r.folder)+' · ':''}${esc(r.description||r.kind||'Manual CLI')}</small></button>`).join('')||'<p class="ws-empty">No matching configurations.</p>';$('tk-cfg-list').querySelectorAll('button').forEach(b=>b.onclick=()=>{tkCfgSelection=b.dataset.configId;$('tk-port-edit-id').value='';$('tk-add-port').textContent='Add interface';drawList();drawEditor()})};
 const drawEditor=()=>{const r=selected(),target=$('tk-cfg-editor');if(!r){target.tkReadRecord=null;target.innerHTML='<p class="ws-empty">Select a configuration or add a device.</p>';return}const structured=r.kind==='structured';target.innerHTML=`<div class="ws-form"><label>Name<input id="tk-r-name" value="${esc(r.name)}"></label><label>Description<textarea id="tk-r-description" rows="2">${esc(r.description||'')}</textarea></label><label>Folder / category<input id="tk-r-folder" value="${esc(r.folder||'')}" placeholder="e.g. GF2 / Routers"></label><label class="tk-check"><input id="tk-r-favorite" type="checkbox" ${r.favorite?'checked':''}> Favorite</label>${structured?`<label>Linked device<select id="tk-r-device"><option value="">Manual hostname</option>${(state.networkChart?.devices||[]).map(d=>`<option value="${esc(d.id)}" ${r.deviceId===d.id?'selected':''}>${esc(d.name)}</option>`).join('')}${r.deviceId&&!(state.networkChart?.devices||[]).some(d=>d.id===r.deviceId)?`<option selected value="${esc(r.deviceId)}">Missing device</option>`:''}</select></label><label>Hostname<input id="tk-r-host" value="${esc(r.hostname||'R1')}"></label><label>Domain<input id="tk-r-domain" value="${esc(r.domain||'')}"></label><label class="tk-check"><input id="tk-r-base" type="checkbox" ${r.base?'checked':''}> Include basic setup</label><label class="tk-check"><input id="tk-r-save" type="checkbox" ${r.save!==false?'checked':''}> Append save command in CLI mode</label><div class="cfg50-port-head"><strong>Interfaces</strong><button id="cfg50-add-interface" type="button">+ Interface</button></div><div id="tk-port-list">${(r.ports||[]).map((p,i)=>`<div class="tk-port-row"><div><strong>${esc(['svi','svi6'].includes(p.mode)?'VLAN '+p.vlan:p.port+(p.mode==='subinterface'?'.'+p.vlan:''))}</strong><small>${esc(p.description||'')}${p.entryId?' · linked IP':p.lanId?' · linked LAN':''}</small></div><button data-port-edit="${i}">Edit</button><button data-port-delete="${i}" aria-label="Remove port">×</button></div>`).join('')||'<p class="ws-muted">No ports.</p>'}</div><div id="cfg50-derived"></div><label>Additional CLI<textarea id="tk-r-cli" rows="5" spellcheck="false">${esc(r.extra||'')}</textarea></label>`:`<label>CLI configuration<textarea id="tk-r-cli" rows="12" spellcheck="false">${esc(r.cli||'')}</textarea></label>`}<button id="tk-r-module">Append CLI module</button><div id="tk-r-vars"></div></div><div class="ws-inline"><button id="tk-r-save-record" class="primary">Save</button><button id="tk-r-duplicate">Duplicate</button><button id="tk-r-history" ${r.history?.length?'':'disabled'}>History / compare</button><button id="tk-r-transfer">Copy to ${tkCfgScope==='project'?'personal':'project'} library</button><button id="tk-r-delete">Delete</button></div><p id="tk-r-status" role="status" class="ws-muted"></p><label>Output format<select id="tk-r-format"><option value="cli">CLI paste</option>${structured?'<option value="startup">Startup config draft</option>':''}<option value="docs">Documentation (redacted)</option></select></label><pre id="tk-r-preview" class="ws-code" tabindex="0"></pre><div class="ws-inline"><button id="tk-r-copy">Copy CLI</button><button id="tk-r-download">Download .cfg</button></div><p class="ws-muted">Shared CLI: avoid real credentials. Verify commands before deployment.</p>`;let vars={...(r.variables||{})};const read=()=>({...r,variables:vars,folder:$('tk-r-folder').value.trim(),favorite:$('tk-r-favorite').checked,name:$('tk-r-name').value.trim(),description:$('tk-r-description').value,...(structured?{deviceId:$('tk-r-device').value,hostname:$('tk-r-host').value,domain:$('tk-r-domain').value,followDomain:$('smart-follow-domain')?.checked??!!r.followDomain,autoPorts:$('smart-follow-ports')?.checked??!!r.autoPorts,base:$('tk-r-base').checked,save:$('tk-r-save').checked,extra:$('tk-r-cli').value}:{cli:$('tk-r-cli').value})});target.tkReadRecord=read;let output='';const drawVars=()=>{const text=$('tk-r-cli').value,keys=tkVariables(text).filter(k=>!['device.hostname','project.domain'].includes(k));const panel=$('tk-r-vars');if(panel.dataset.keys===keys.join(','))return;panel.dataset.keys=keys.join(',');panel.innerHTML=keys.length?'<p class="ws-muted">Template variables · no sensitive values in shared projects</p>'+keys.map(k=>`<label>${esc(k)}<input data-var="${esc(k)}" value="${esc(vars[k]||'')}" placeholder="Required value" spellcheck="false"></label>`).join(''):'';panel.querySelectorAll('[data-var]').forEach(e=>e.oninput=()=>{vars={...vars,[e.dataset.var]:e.value};preview()})};let preview=()=>{try{drawVars();const mode=$('tk-r-format').value;const draftRecord=read();if(structured){const target=$('cfg50-derived'),derived=smartEffectivePorts(draftRecord).filter(p=>String(p.id).startsWith('derived-')),sig=JSON.stringify(derived.map(p=>[p.id,p.port,p.ip,p.prefix]));if(target&&target.dataset.sig!==sig){target.dataset.sig=sig;target.replaceChildren();for(const p of derived){const row=el('div',{class:'tk-port-row cfg50-auto-port'}),desc=el('div');desc.append(el('strong',{},p.port),el('small',{},'Auto · '+p.ip+'/'+String(p.prefix||'').replace(/^\//,'')));const edit=el('button',{type:'button'},'Customize');edit.onclick=()=>{if(!save(read()))return;showConfig50('interface');loadPort(p);$('tk-port-edit-id').value='';$('tk-add-port').textContent='Add interface'};row.append(desc,edit);target.append(row)}}}output=tkConfigOutput(draftRecord,mode);if(mode==='docs')output=tkConfigRedact(output);$('tk-r-preview').textContent=output||'Empty configuration';const unresolved=tkVariables(output);$('tk-r-copy').disabled=$('tk-r-download').disabled=!output||unresolved.length>0;if(unresolved.length)$('tk-r-preview').textContent=output+'\n\n! Fill variables: '+unresolved.join(', ')}catch(e){output='';$('tk-r-preview').textContent=e.message;$('tk-r-copy').disabled=$('tk-r-download').disabled=true}};target.querySelectorAll('input,textarea,select').forEach(e=>e.oninput=preview);$('tk-r-module').onclick=()=>tkPresetDialog(m=>{const t=$('tk-r-cli');t.value+=(t.value.trim()?'\n!\n':'')+m.body;preview()},true);$('tk-r-save-record').onclick=()=>{const v=read();if(tkCfgScope==='global'&&v.deviceId){$('tk-r-status').textContent='Personal templates cannot link to a project device.';return}if(!v.name){$('tk-r-status').textContent='Enter a name.';return}if(save(v)){$('tk-r-status').textContent='Saved.';drawEditor();$('tk-r-status').textContent='Saved.'}};$('tk-r-copy').onclick=()=>copyValue(output,$('tk-r-copy'));$('tk-r-download').onclick=()=>download(tkSafeName(read().name)+'.cfg',output+'\n');$('tk-r-history').onclick=()=>tkHistoryDialog(r,v=>{if(save(v))drawEditor()});$('tk-r-duplicate').onclick=()=>{const v={...structuredClone(read()),id:chartId(),name:read().name+' (copy)',history:[]};if(save(v))drawEditor()};$('tk-r-transfer').onclick=()=>{const to=tkCfgScope==='project'?'global':'project',v={...structuredClone(read()),id:chartId(),history:[]};if(v.kind==='structured'){try{v.cli=tkConfigOutput(v);v.kind='manual';delete v.ports;delete v.deviceId;delete v.extra}catch(e){$('tk-r-status').textContent=e.message;return}}if(tkSaveConfigs(to,[...tkConfigRecords(to),v]))$('tk-r-status').textContent='Copied as a portable configuration.'};$('tk-r-delete').onclick=()=>{if(toolkitPrefs().confirm&&!confirm('Delete '+r.name+'?'))return;if(tkCfgScope==='project')desktopTrash('configuration',{record:structuredClone(r)});if(tkSaveConfigs(tkCfgScope,records().filter(x=>x.id!==r.id))){tkCfgSelection=null;drawList();drawEditor()}};target.querySelectorAll('[data-port-delete]').forEach(b=>b.onclick=()=>{if(save({...read(),ports:r.ports.filter((_,i)=>i!==+b.dataset.portDelete)}))drawEditor()});target.querySelectorAll('[data-port-edit]').forEach(b=>b.onclick=()=>{const p=r.ports[+b.dataset.portEdit];if(!save(read()))return;loadPort(p);$('tk-port-edit-id').value=p.id;$('tk-add-port').textContent='Update selected port';showConfig50('interface');draft.scrollIntoView({block:'start'})});cfg50Arrange(target,structured);if(structured)$('cfg50-add-interface').onclick=()=>{$('tk-port-edit-id').value='';$('tk-add-port').textContent='Add interface';showConfig50('interface');cfg50ResetPort()};preview()};
 const create=kind=>{const r={id:chartId(),name:kind==='structured'?'New device':'New configuration',description:'',kind,cli:'',hostname:'R1',domain:state.projectGuide?.domain||'',base:true,ports:[],extra:'',followDomain:kind==='structured'&&tkCfgScope==='project',autoPorts:kind==='structured'&&tkCfgScope==='project'};if(save(r))drawEditor()};$('tk-cfg-import-devices').onclick=()=>{if(tkCfgScope!=='project')return alert('Switch to the project library first.');const devices=(state.networkChart?.devices||[]).filter(d=>['Router','Switch'].includes(d.type)&&!records().some(r=>r.deviceId===d.id));if(!devices.length)return alert('No unlinked router or switch devices in the IP plan.');if(!confirm('Create '+devices.length+' device configurations? Known routed/SVI interfaces will be linked; unspecified ports stay manual.'))return;const additions=devices.map(d=>({id:chartId(),name:d.name+' configuration',description:d.type+' · Linked to IP plan',kind:'structured',deviceId:d.id,hostname:d.name,domain:state.projectGuide?.domain||'',followDomain:true,autoPorts:true,base:true,ports:[],extra:''}));if(tkSaveConfigs('project',[...records(),...additions])){tkCfgSelection=additions[0].id;drawList();drawEditor()}};$('tk-cfg-new').onclick=()=>create('manual');$('tk-cfg-presets').onclick=()=>tkPresetDialog(m=>{const r={id:chartId(),name:m.name,description:m.description||'',kind:'manual',cli:m.body,variables:{}};if(save(r))drawEditor()});$('tk-cfg-structured').onclick=()=>create('structured');$('tk-cfg-search').oninput=drawList;$('tk-cfg-favorite-only').onchange=drawList;$('tk-cfg-export-all').onclick=()=>download('CLI-library.json',JSON.stringify({format:'devden-cli-v1',records:records()},null,2),'application/json');$('tk-cfg-zip').onclick=()=>{try{const files=records().map((r,i)=>[`${i+1}-${tkSafeName(r.name)}.cfg`,(()=>{const t=tkConfigOutput(r);if(tkVariables(t).length)throw Error('Unresolved variables in '+r.name);return t+'\n'})()]);if(files.length)download('CLI-configurations.zip',zipArchive(files),'application/zip')}catch(e){alert(e.message)}};$('tk-cfg-import').onclick=()=>$('tk-cfg-file').click();$('tk-cfg-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>2e6)throw Error('File exceeds 2 MB');const text=await f.text();let list;if(f.name.endsWith('.json')){const parsed=JSON.parse(text);if(parsed.format!=='devden-cli-v1'||!Array.isArray(parsed.records))throw Error('Invalid CLI library');list=parsed.records.map(r=>{if(!r||typeof r.name!=='string'||!['manual','structured'].includes(r.kind))throw Error('Invalid configuration');return tkNormalizeConfig(r)})}else list=[{id:chartId(),name:f.name.replace(/\.[^.]+$/,''),description:'Imported CLI',kind:'manual',cli:text}];if(tkSaveConfigs(tkCfgScope,[...records(),...list])){tkCfgSelection=list[0]?.id;drawList();drawEditor()}}catch(err){alert(err.message)}e.target.value=''};
 const source=$('ws-cfg-lan');source.closest('label').insertAdjacentHTML('afterend',`<label>Linked IP assignment<select id="tk-cfg-entry"><option value="">Manual address / LAN defaults</option>${(state.networkChart?.entries||[]).map(e=>{const d=(state.networkChart?.devices||[]).find(d=>d.id===e.device);return `<option value="${esc(e.id)}">${esc((d?.name||'Device')+' · '+(e.ip||'No IP'))}</option>`}).join('')}</select></label><label class="tk-check"><input id="tk-cfg-follow-port" type="checkbox"> Follow linked assignment interface name</label>`);const entry=$('tk-cfg-entry');entry.onchange=()=>{const e=(state.networkChart?.entries||[]).find(e=>e.id===entry.value);if(!e)return;source.value=e.subnet;source.dispatchEvent(new Event('change'));if(e.port){$('ws-cfg-port').value=e.port;$('tk-cfg-follow-port').checked=true}else $('tk-cfg-follow-port').checked=false;if(e.notes&&!$('ws-cfg-description').value)$('ws-cfg-description').value=String(e.notes).split(/\r?\n/)[0].slice(0,240);$('ws-cfg-ip').value=String(e.ip||'').split('/')[0];$('ws-cfg-prefix').value=lanPrefix(e,(state.networkChart?.subnets||[]).find(s=>s.id===e.subnet)||{});$('ws-cfg-ip').dispatchEvent(new Event('input'))};source.addEventListener('change',()=>{const e=(state.networkChart?.entries||[]).find(e=>e.id===entry.value);if(e&&e.subnet!==source.value)entry.value=''});$('ws-cfg-copy').parentElement.insertAdjacentHTML('beforeend','<button id="tk-add-port">Add interface</button><input id="tk-port-edit-id" type="hidden">');function loadPort(p){source.value=p.lanId||(state.networkChart?.entries||[]).find(e=>e.id===p.entryId)?.subnet||'';source.dispatchEvent(new Event('change'));entry.value=p.entryId||'';$('tk-cfg-follow-port').checked=!!p.followPort;$('ws-cfg-shutdown').checked=!!p.shutdown;$('ws-cfg-enable6').checked=!!p.enableIPv6;for(const [k,id] of [['mode','ws-cfg-mode'],['port','ws-cfg-port'],['description','ws-cfg-description'],['ip','ws-cfg-ip'],['prefix','ws-cfg-prefix'],['vlan','ws-cfg-vlan']])$(id).value=p[k]||'';$('ws-cfg-mode').dispatchEvent(new Event('input'))} $('tk-add-port').onclick=()=>{const r=$('tk-cfg-editor').tkReadRecord?.()||selected();if(!r||r.kind!=='structured'){alert('Select or create a device configuration first.');return}try{const p=tkConfigDraftPort();if(r.deviceId&&p.entryId&&!(state.networkChart?.entries||[]).some(e=>e.id===p.entryId&&e.device===r.deviceId))throw Error('Select an IP assignment belonging to this device.');const edit=$('tk-port-edit-id').value;if(edit)p.id=edit;if(tkCfgScope==='global'&&(p.lanId||p.entryId))throw Error('Use manual values for a personal template; project links belong to project configurations.');workspaceIOS({...tkResolvePort(p),hostname:r.hostname||'R1'});const old=r.ports||[];if(old.some(x=>x.id!==p.id&&tkPortIdentity(x)===tkPortIdentity(p)))throw Error('This port already exists. Edit it instead.');if(save({...r,ports:edit?old.map(x=>x.id===edit?p:x):[...old,p]})){drawEditor();$('tk-port-edit-id').value='';$('tk-add-port').textContent='Add interface';showConfig50('library')}}catch(e){alert(e.message)}};function cfg50ResetPort(){const r=$('tk-cfg-editor').tkReadRecord?.()||selected(),device=chartData().devices.find(d=>d.id===r?.deviceId);source.value='';entry.value='';$('tk-cfg-follow-port').checked=false;for(const [id,value] of [['ws-cfg-mode',device?.type==='Switch'?'access':'routed'],['ws-cfg-port','GigabitEthernet0/1'],['ws-cfg-description',''],['ws-cfg-ip',''],['ws-cfg-prefix','24'],['ws-cfg-vlan','10']])$(id).value=value;$('ws-cfg-shutdown').checked=false;$('ws-cfg-enable6').checked=false;source.dispatchEvent(new Event('change'));$('ws-cfg-mode').dispatchEvent(new Event('input'))}function cfg50SyncPort(){const r=$('tk-cfg-editor').tkReadRecord?.()||selected(),linked=r?.kind==='structured'&&r.deviceId,dev=linked&&(state.networkChart?.devices||[]).find(d=>d.id===linked),label=$('ws-cfg-host').closest('label');label.hidden=!!(r?.kind==='structured');if(r?.kind==='structured')$('ws-cfg-host').value=dev?.name||r.hostname||'R1';const rows=(state.networkChart?.entries||[]).filter(e=>!linked||e.device===linked),old=entry.value;entry.replaceChildren(el('option',{value:''},'Manual address / LAN defaults'),...rows.map(e=>el('option',{value:e.id},((state.networkChart?.devices||[]).find(d=>d.id===e.device)?.name||'Device')+' · '+(e.port||e.ip||'No IP'))));entry.value=rows.some(e=>e.id===old)?old:'';$('tk-add-port').hidden=r?.kind!=='structured';$('ws-cfg-host').dispatchEvent(new Event('input'))}if(!selected()&&records().length)tkCfgSelection=records()[0].id;drawList();drawEditor();showConfig50('library')}
function tkVerificationRows(){const c=state.networkChart||{},rows=[['interfaces','show ip interface brief','Check interface state and assigned addresses'],['routes','show ip route','Check expected connected and routed networks'],['vlan','show vlan brief','Check VLAN membership on switches'],['trunk','show interfaces trunk','Check trunks and allowed VLANs'],['ssh','show ip ssh','Check SSH service if configured']];for(const s of c.subnets||[]){const g=String(s.gateway||'').split(/[,;\s]+/)[0];if(g&&/^[0-9a-f:.]+$/i.test(g))rows.push(['gateway-'+s.id,'ping '+g,'Check gateway reachability for '+s.name])}return rows}
function renderVerification(){title('VERIFICATION');const a=workspaceAudit(),results=state.verification||{};content.insertAdjacentHTML('beforeend',`<div class="ws-layout"><section class="ws-hero"><div><h2>Test plan</h2><p>Manual test results</p></div><button id="tk-verify-audit">Design review (${a.findings.filter(f=>f.level==='error').length} errors)</button></section><section class="ws-panel"><div class="ws-inline"><button id="tk-verify-copy">Copy commands</button><button id="tk-verify-download">Export results</button></div><div class="tk-verification">${tkVerificationRows().map(([id,cmd,expect])=>`<div class="tk-test-row"><div><code>${esc(cmd)}</code><small>${esc(expect)}</small></div><select data-test="${esc(id)}" aria-label="Result for ${esc(cmd)}">${['Not tested','Pass','Fail','N/A'].map(v=>`<option ${results[id]?.status===v?'selected':''}>${v}</option>`).join('')}</select><textarea data-test-note="${esc(id)}" placeholder="Actual result / notes">${esc(results[id]?.notes||'')}</textarea></div>`).join('')}</div></section></div>`);content.querySelectorAll('[data-test],[data-test-note]').forEach(e=>e.onchange=()=>{state.verification ||= {};const id=e.dataset.test||e.dataset.testNote;state.verification[id]={...state.verification[id],[e.dataset.test?'status':'notes']:e.value};checkpoint()});$('tk-verify-audit').onclick=()=>navigate('audit');$('tk-verify-copy').onclick=()=>copyValue(tkVerificationRows().map(r=>r[1]).join('\n'),$('tk-verify-copy'));$('tk-verify-download').onclick=()=>download('verification.txt',tkVerificationText())}
function tkVerificationText(){return tkVerificationRows().map(([id,cmd,expect])=>`${cmd}\nExpected: ${expect}\nResult: ${state.verification?.[id]?.status||'Not tested'}\nNotes: ${state.verification?.[id]?.notes||''}`).join('\n\n')}
function tkNormalizeConfig(r){if(!r||typeof r.name!=='string'||!['manual','structured'].includes(r.kind))throw Error('Invalid configuration');const str=(v,max=100000)=>typeof v==='string'?v.slice(0,max):'';const ports=Array.isArray(r.ports)?r.ports.slice(0,256).map(p=>{if(!p||typeof p!=='object')throw Error('Invalid port');return {id:chartId(),mode:str(p.mode,32),port:str(p.port,128),description:str(p.description,240),ip:str(p.ip,128),prefix:str(p.prefix,10),vlan:str(p.vlan,10),lanId:str(p.lanId,200),entryId:str(p.entryId,200),followPort:!!p.followPort,followDescription:!!p.followDescription,shutdown:!!p.shutdown,enableIPv6:!!p.enableIPv6}}):[];const variables=Object.fromEntries(Object.entries(r.variables&&typeof r.variables==='object'?r.variables:{}).filter(([k,v])=>/^[a-zA-Z0-9_.-]+$/.test(k)&&typeof v==='string').slice(0,128).map(([k,v])=>[k,v.slice(0,1000)]));return {id:chartId(),name:str(r.name,100)||'Imported configuration',description:str(r.description,2000),folder:str(r.folder,100),favorite:!!r.favorite,kind:r.kind,cli:str(r.cli),extra:str(r.extra),hostname:str(r.hostname,63),domain:str(r.domain,253),deviceId:str(r.deviceId,200),followDomain:!!r.followDomain,autoPorts:!!r.autoPorts,base:!!r.base,save:r.save!==false,ports,variables}}
function tkHistoryDialog(r,restore){const history=r.history||[];if(!history.length)return;const d=tkModal('tk-history-dialog','Configuration history',`<header class="tk-modal-head"><div><h2>History / compare</h2><p>${esc(r.name)} · up to eight saved revisions</p></div><button data-tk-close aria-label="Close">×</button></header><label>Revision<select id="tk-history-select">${history.map((h,i)=>`<option value="${i}">${esc(new Date(h.at).toLocaleString())}</option>`).join('')}</select></label><p class="ws-muted">Credential masking is best-effort.</p><pre id="tk-history-diff" class="ws-code"></pre><footer><button id="tk-history-cancel">Close</button><button class="primary" id="tk-history-restore">Restore revision</button></footer>`);const chosen=()=>history[+d.querySelector('select').value];const draw=()=>{try{const old=tkConfigRedact(tkConfigOutput(chosen().record)).split('\n'),now=tkConfigRedact(tkConfigOutput(r)).split('\n'),removed=old.filter(x=>!now.includes(x)),added=now.filter(x=>!old.includes(x));d.querySelector('pre').textContent=[...removed.map(x=>'- '+x),...added.map(x=>'+ '+x)].join('\n')||'No differences in the generated lines.'}catch(e){d.querySelector('pre').textContent=e.message}};d.querySelector('select').onchange=draw;d.querySelector('#tk-history-cancel').onclick=()=>d.close();d.querySelector('#tk-history-restore').onclick=()=>{if(!confirm('Restore the selected saved revision?'))return;const value={...structuredClone(chosen().record),id:r.id,history:r.history};d.close();restore(value)};draw()}
const TK_CLI_PRESETS=[
 {name:'Clean router setup',description:'Basic IOS console and DNS lookup settings.',body:'hostname {{hostname}}\nno ip domain-lookup\nservice password-encryption\nline console 0\n logging synchronous\nexit'},
 {name:'SSH access',description:'Local authentication; enter the secret on the device or substitute it privately. RSA generation may prompt.',body:'ip domain-name {{domain}}\nusername {{username}} privilege 15 secret {{secret}}\ncrypto key generate rsa modulus 2048\nip ssh version 2\nline vty 0 4\n login local\n transport input ssh\nexit'},
 {name:'VLAN',description:'Create and name a VLAN.',body:'vlan {{vlan}}\n name {{vlan_name}}\nexit'},
 {name:'Static IPv4 route',description:'Add one static route via the next hop.',body:'ip route {{network}} {{mask}} {{next_hop}}'},
 {name:'DHCP pool',description:'Configure an IOS DHCP pool. Set exclusion ranges separately as needed.',body:'ip dhcp excluded-address {{gateway}}\nip dhcp pool {{pool_name}}\n network {{network}} {{mask}}\n default-router {{gateway}}\n dns-server {{dns_server}}\nexit'},
 {name:'Router-on-a-stick',description:'802.1Q subinterface. Parent interface must be enabled.',body:'interface {{interface}}.{{vlan}}\n description {{description}}\n encapsulation dot1Q {{vlan}}\n ip address {{ip}} {{mask}}\nexit'},
 {name:'IPv6 routed interface',description:'Enable IPv6 routing and address a routed interface.',body:'ipv6 unicast-routing\ninterface {{interface}}\n description {{description}}\n ipv6 address {{ipv6_prefix}}\n no shutdown\nexit'},
 {name:'OSPF area 0',description:'Advertise a network in OSPF area 0. Verify passive interfaces.',body:'router ospf {{process_id}}\n router-id {{router_id}}\n network {{network}} {{wildcard}} area 0\nexit'},
 {name:'NAT overload',description:'Basic PAT via an external interface. Add correct inside/outside interfaces and matching routing.',body:'access-list {{acl_number}} permit {{network}} {{wildcard}}\ninterface {{inside_interface}}\n ip nat inside\nexit\ninterface {{outside_interface}}\n ip nat outside\nexit\nip nat inside source list {{acl_number}} interface {{outside_interface}} overload'},
 {name:'Named standard ACL',description:'Create standard IPv4 ACL; apply only after reviewing implicit deny and access impact.',body:'ip access-list standard {{acl_name}}\n remark {{description}}\n permit {{network}} {{wildcard}}\nexit'}
];
function tkVariables(text){return [...new Set(String(text).match(/\{\{[a-zA-Z0-9_.-]+\}\}/g)||[])].map(v=>v.slice(2,-2))}
function tkExpandVariables(text,values={}){return String(text).replace(/\{\{([a-zA-Z0-9_.-]+)\}\}/g,(all,k)=>Object.hasOwn(values,k)&&String(values[k]).trim()?String(values[k]).replace(/[\r\n\x00-\x1f]/g,''):all)}
function tkPresetDialog(callback,includeCustom=false){const records=includeCustom?[...TK_CLI_PRESETS,...tkConfigRecords('global').filter(r=>r.kind==='manual').map(r=>({name:r.name,description:r.description,body:r.cli})),...tkConfigRecords('project').filter(r=>r.kind==='manual').map(r=>({name:r.name,description:r.description,body:r.cli}))]:TK_CLI_PRESETS;const d=tkModal('tk-module-dialog','Insert CLI module',`<header class="tk-modal-head"><div><h2>CLI modules</h2></div><button data-tk-close aria-label="Close">×</button></header><label>Module<select id="tk-module-select">${records.map((r,i)=>`<option value="${i}">${esc(r.name)}</option>`).join('')}</select></label><p id="tk-module-desc" class="ws-muted"></p><textarea id="tk-module-body" rows="9" spellcheck="false"></textarea><p class="ws-muted">Configuration fragments · verify before deployment.</p><footer><button data-tk-close-secondary>Cancel</button><button id="tk-module-use" class="primary">Use module</button></footer>`);const draw=()=>{const r=records[Number(d.querySelector('select').value)];d.querySelector('#tk-module-desc').textContent=r.description||'';d.querySelector('textarea').value=r.body||''};d.querySelector('select').onchange=draw;d.querySelector('[data-tk-close-secondary]').onclick=()=>d.close();d.querySelector('#tk-module-use').onclick=()=>{const r=records[Number(d.querySelector('select').value)],body=d.querySelector('textarea').value;d.close();callback({...r,body})};draw()}

function initToolkit3(){if(window.tk3Initialized)return;window.tk3Initialized=true;applyToolkitPrefs();const logo=$('logo');if(logo){logo.title='Open welcome screen';logo.onclick=welcomeToolkit;logo.tabIndex=0;logo.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();welcomeToolkit()}};const collapse=el('button',{id:'tk-sidebar-collapse',title:'Collapse / expand sidebar','aria-label':'Collapse / expand sidebar'},'«');logo.after(collapse);collapse.onclick=()=>$('sidebar').classList.toggle('collapsed')}let last;try{last=toolkitStore.getItem(toolkitStorageKey('devden-last-view-v3'))}catch{}if(toolkitPrefs().resume&&(sections.flatMap(x=>x[1]).some(x=>x[1]===last)||['flsm','v6flsm','ipv6','checklist'].includes(last))&&last!==active)navigate(last);const pos=tkRead('devden-view-position-v3',{});if(toolkitPrefs().resume&&pos.tool===active)requestAnimationFrame(()=>{if($('notes-paper-wrap'))$('notes-paper-wrap').scrollTop=pos.notes||0;if($('main'))$('main').scrollTop=pos.main||0});window.addEventListener('pagehide',()=>{if(active==='notes')notesCommit();tkWrite('devden-view-position-v3',{tool:active,notes:$('notes-paper-wrap')?.scrollTop||0,main:$('main')?.scrollTop||0})});if(toolkitPrefs().welcome&&!document.querySelector('dialog[open]'))welcomeToolkit()}
if(window.DevDenStorage)window.addEventListener('devden-boot-ready',initToolkit3,{once:true});else if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initToolkit3,{once:true});else setTimeout(initToolkit3,0);
function unifiedSyncTopology(){
 const c=state.networkChart;if(!c||!Array.isArray(c.subnets)||!Array.isArray(c.devices)||!Array.isArray(c.entries))return false;
 let changed=false;const set=(o,k,v)=>{if(JSON.stringify(o[k])!==JSON.stringify(v)){o[k]=v;changed=true}};
 const drop=(o,...keys)=>{for(const k of keys)if(Object.hasOwn(o,k)){delete o[k];changed=true}};
 const editable=(kind,o)=>!o.locked&&(!window.DevDenCollab?.isGroupActive?.()||window.DevDenCollab.canEditRef({kind,id:o.id}));
 const positioned=o=>!o.manualPosition&&!!o.autoPosition&&o.x===o.autoPosition.x&&o.y===o.autoPosition.y;
 const autoSized=z=>!!z.autoLan&&!z.manualSize&&z.autoSize?.w===z.w&&z.autoSize?.h===z.h;
 const managedZone=z=>autoSized(z)&&z.autoOrigin?.x===z.x&&z.autoOrigin?.y===z.y;
 const wires=n=>topo.links.some(l=>l.a===n.id||l.b===n.id);
 const detach=n=>{drop(n,'autoDeviceId','autoLanId','autoPosition');};
 const byLan=new Map(c.subnets.map(s=>[s.id,[]])),byDevice=new Map(c.devices.map(d=>[d.id,d])),rowsByDevice=new Map();
 for(const row of c.entries)if(byLan.has(row.subnet)&&byDevice.has(row.device)){if(!rowsByDevice.has(row.device))rowsByDevice.set(row.device,[]);rowsByDevice.get(row.device).push(row)}
 for(const n of [...topo.devices])if(n.autoDeviceId){const d=byDevice.get(n.autoDeviceId),rows=rowsByDevice.get(n.autoDeviceId)||[],replacement=d?.topoId&&d.topoId!==n.id&&topo.devices.some(x=>x.id===d.topoId);if((!rows.length||replacement)&&editable('device',n)){if(positioned(n)&&!wires(n)){topo.devices=topo.devices.filter(x=>x!==n);if(d?.topoId===n.id)set(d,'topoId','');changed=true}else detach(n)}}
 for(const z of [...topo.zones])if(z.autoLan&&!byLan.has(z.lanId)&&editable('zone',z)){topo.zones=topo.zones.filter(x=>x!==z);changed=true}
 for(const d of c.devices){const rows=rowsByDevice.get(d.id)||[];if(!rows.length||d.autoTopologyHidden)continue;const linked=topo.devices.find(n=>n.id===d.topoId)||topo.devices.find(n=>n.autoDeviceId===d.id);const home=linked?.autoLanId&&rows.some(r=>r.subnet===linked.autoLanId)?linked.autoLanId:rows[0].subnet;byLan.get(home).push({d,rows,linked})}
 const overlap=(a,b,gap=30)=>a.x<b.x+b.w+gap&&a.x+a.w+gap>b.x&&a.y<b.y+b.h+gap&&a.y+a.h+gap>b.y;
 const location=(w,h,obstacles)=>{let y=60;for(let i=0;i<10000;i++){for(const x of [60,660]){const r={x,y,w,h};if(!obstacles.some(o=>overlap(r,o)))return {x,y}}const hit=obstacles.filter(o=>o.y+o.h>=y&&o.y<=y+h+30);y=hit.length?Math.max(y+40,Math.min(...hit.map(o=>o.y+o.h+40))):y+h+40;}return {x:60,y};};
 const ordered=[...c.subnets].sort((a,b)=>(lanSlot(a)||99999)-(lanSlot(b)||99999)||String(a.id).localeCompare(String(b.id)));
 for(const s of ordered){if(s.autoTopologyHidden)continue;const members=byLan.get(s.id)||[];let z=topo.zones.find(z=>z.lanId===s.id);
  if(!z){const w=560,h=175;const {x,y}=location(w,h,[...topo.zones,...topo.devices.map(n=>({x:n.x-75,y:n.y-55,w:150,h:110})),...topo.notes.map(n=>({x:n.x,y:n.y,w:n.w||160,h:n.h||80}))]);z={id:'auto-lan-'+s.id,lanId:s.id,name:s.name,network:s.cidr||'',color:lanColor(s),x,y,w,h,autoLan:true,autoOrigin:{x,y},autoSize:{w,h},locked:false};topo.zones.push(z);changed=true}
  const canZone=editable('zone',z),autoSize=autoSized(z);
  set(z,'name',s.name);set(z,'network',s.cidr||'');set(z,'color',lanColor(s));
  const pending=[],fixed=[];let newPlacement=false;
  for(const {d,rows,linked} of members){let n=linked;if(n&&!editable('device',n)){set(d,'topoId',n.id);lanProjectDevice(d,n,lanProjectionRows(d.id),set);fixed.push(n);continue}
   if(!n){n={id:'auto-device-'+d.id,autoDeviceId:d.id,autoLanId:s.id,type:d.type||'PC',name:d.name,ip:'',ports:'',x:z.x+85,y:z.y+95,locked:false};topo.devices.push(n);changed=true;}
   set(d,'topoId',n.id);lanProjectDevice(d,n,lanProjectionRows(d.id),set);
   if(n.autoDeviceId&&!n.manualPosition&&(!n.autoPosition||n.autoLanId!==s.id||positioned(n))){if(!n.autoPosition||n.autoLanId!==s.id)newPlacement=true;pending.push(n)}else fixed.push(n);
  }
  const occupied=[...fixed,...topo.devices.filter(n=>!pending.includes(n)&&!fixed.includes(n)&&(!n.autoDeviceId||n.autoLanId===s.id))];
  const free=(x,y,n)=>!occupied.some(o=>o!==n&&Math.abs(o.x-x)<155&&Math.abs(o.y-y)<100);
  const cols=Math.max(1,Math.floor((Math.max(z.w,300)-28)/170));
  const reserve=n=>{occupied.push(n);set(n,'autoPosition',{x:n.x,y:n.y});set(n,'autoLanId',s.id)};
  const fresh=[];for(const n of pending.sort((a,b)=>a.id.localeCompare(b.id))){if(n.autoLanId===s.id&&positioned(n)&&n.x>=z.x+60&&n.y>=z.y+60&&free(n.x,n.y,n))reserve(n);else fresh.push(n)}
  for(const n of fresh){let k=0,x,y;do{x=z.x+85+(k%cols)*170;y=z.y+95+Math.floor(k/cols)*112;k++}while(!free(x,y,n));set(n,'x',x);set(n,'y',y);reserve(n)}
  if(canZone&&autoSize&&newPlacement){const inside=topo.devices.filter(n=>n.autoLanId===s.id&&n.x>=z.x&&n.y>=z.y&&(positioned(n)||n.x<=z.x+z.w&&n.y<=z.y+z.h));const needW=Math.max(300,...inside.map(n=>n.x-z.x+85)),needH=Math.max(175,...inside.map(n=>n.y-z.y+75));const w=Math.max(z.w,needW),h=Math.max(z.h,needH);if(w!==z.w||h!==z.h){set(z,'w',w);set(z,'h',h);set(z,'autoSize',{w,h})}}
 }
 const movable=z=>managedZone(z)&&editable('zone',z)&&!topo.devices.some(n=>n.autoLanId===z.lanId&&(!positioned(n)||!editable('device',n)))&&!topo.devices.some(n=>!n.autoDeviceId&&n.x>=z.x&&n.x<=z.x+z.w&&n.y>=z.y&&n.y<=z.y+z.h);
 const fixedZones=topo.zones.filter(z=>!movable(z));const settled=[...fixedZones,...topo.notes.map(n=>({x:n.x,y:n.y,w:n.w||160,h:n.h||80})),...topo.devices.filter(n=>!n.autoDeviceId||!positioned(n)).map(n=>({x:n.x-75,y:n.y-55,w:150,h:110}))];
 for(const z of [...topo.zones].filter(movable).sort((a,b)=>(lanSlot(c.subnets.find(s=>s.id===a.lanId))||99999)-(lanSlot(c.subnets.find(s=>s.id===b.lanId))||99999)||a.id.localeCompare(b.id))){if(settled.some(o=>overlap(z,o))){const {x,y}=location(z.w,z.h,settled),dx=x-z.x,dy=y-z.y;for(const n of topo.devices.filter(n=>n.autoLanId===z.lanId&&positioned(n)&&editable('device',n))){set(n,'x',n.x+dx);set(n,'y',n.y+dy);set(n,'autoPosition',{x:n.x,y:n.y})}set(z,'x',x);set(z,'y',y);set(z,'autoOrigin',{x,y})}settled.push(z)}
 return changed;
}
function unifiedHideTopology(refs){const c=state.networkChart;if(!c)return;for(const ref of refs){if(ref.kind==='zone'){const z=topo.zones.find(x=>x.id===ref.id),s=c.subnets.find(x=>x.id===z?.lanId);if(s)s.autoTopologyHidden=true;}if(ref.kind==='device'){const d=c.devices.find(x=>x.topoId===ref.id);if(d)d.autoTopologyHidden=true;}}}
function unifiedSyncVisibility(before){const c=state.networkChart;if(!c)return;for(const s of c.subnets){if(topo.zones.some(z=>z.lanId===s.id))delete s.autoTopologyHidden;else if(before?.zones.some(z=>z.lanId===s.id))s.autoTopologyHidden=true;}for(const d of c.devices){if(topo.devices.some(n=>n.id===d.topoId))delete d.autoTopologyHidden;else if(before?.devices.some(n=>n.id===d.topoId))d.autoTopologyHidden=true;}}
function unifiedRestoreTopology(){const c=chartData();for(const d of [...c.devices,...c.subnets])delete d.autoTopologyHidden;unifiedSyncTopology();checkpoint();topoSave();topoRefresh()}
function unifiedZoneSummary(s){let label='';try{const info=chartSubnetInfo(s.cidr);label=(BigInt(info.size)-(!info.ipv6&&info.prefix<31?2n:0n)).toLocaleString('en-US')+(info.ipv6?' addresses':' usable')}catch{}const count=new Set((state.networkChart?.entries||[]).filter(e=>e.subnet===s.id).map(e=>e.device)).size;return count?count+' device'+(count!==1?'s':'')+(label?' · '+label:''):''}
function unifiedPaintTopology(){const c=state.networkChart;if(!c)return;for(const z of topo.zones){const s=c.subnets.find(x=>x.id===z.lanId),node=$('topo-board')?.querySelector(`[data-zone="${CSS.escape(z.id)}"]`);if(!s||!node)continue;node.querySelector('.ux-zone-summary')?.remove();const summary=unifiedZoneSummary(s);if(summary)node.append(el('span',{class:'ux-zone-summary'},summary))}for(const d of c.devices){const node=$('topo-board')?.querySelector(`[data-device="${CSS.escape(d.topoId||'')}"]`);if(!node)continue;const memberships=[...new Set(c.entries.filter(e=>e.device===d.id).map(e=>e.subnet))].map(id=>c.subnets.find(s=>s.id===id)).filter(Boolean);if(!memberships.length)continue;const primary=memberships.find(s=>s.id===topo.devices.find(n=>n.id===d.topoId)?.autoLanId)||memberships[0];node.style.setProperty('--ux-device-color',lanColor(primary));node.classList.add('ux-linked-device');node.title=memberships.map(s=>s.name+' · '+s.cidr).join('\n')}}
function unifiedExportItems(){return [['cover','Cover page'],['toc','Table of contents'],['notes','Notes'],['subnets','Applied LANs'],['vlsm',vlsmExtraPlans().length?'VLSM · '+vlsmPlanList()[0].name:'VLSM calculations'],...vlsmExtraPlans().map(p=>['vlsm-plan:'+encodeURIComponent(p.id),'VLSM · '+p.name]),['flsm','IPv4 FLSM calculations'],['v6flsm','IPv6 FLSM calculations'],['chart','IP-Plan'],['physical','Physical topology (image)'],['logical','Logical topology (image)'],['topology-devices','Topology device list'],['topology-lans','Topology LAN list'],['topology-connections','Topology connections'],['matrix','Access Matrix'],['config','CLI configurations'],['verify','Verification'],['audit','Design review'],['vlan','VLAN table'],['vlan-ports','VLAN port assignments'],...lanRegistry().map(l=>['lan:'+encodeURIComponent(l.id),'LAN · '+l.name]),...chartData().devices.map(d=>['device:'+encodeURIComponent(d.id),'Device · '+d.name]),...tkConfigRecords('project').map(c=>['config:'+encodeURIComponent(c.id),'CLI · '+c.name])]}
function unifiedExportPlan(){const keys=unifiedExportItems().map(x=>x[0]),raw=state.exportPlan||{};return {order:[...new Set([...(Array.isArray(raw.order)?raw.order.filter(x=>keys.includes(x)):[]),...keys])],selected:Array.isArray(raw.selected)?raw.selected.filter(x=>keys.includes(x)):['notes','chart','physical','logical','matrix'],title:typeof raw.title==='string'?raw.title:'',noteId:typeof raw.noteId==='string'&&(state.notes?.pages||[]).some(p=>p.id===raw.noteId)?raw.noteId:'',format:['pdf','word','html','onenote','zip','xlsx','json','png-physical','png-logical','offline','library','project-library','saved-library','saved-project','csv','cli'].includes(raw.format)?raw.format:'pdf'}}
function unifiedMatrixSection(include){if(include)return matrixExportSection();const box=exportSection('Access Matrix');box.append(...notesToolkitContent('matrix','').childNodes);return box;}
function unifiedPlannerSection(key,plan=null){const box=exportSection({vlsm:plan||vlsmExtraPlans().length?'VLSM calculations · '+(plan||vlsmPlanList()[0]).name:'VLSM calculations',flsm:'IPv4 FLSM calculations',v6flsm:'IPv6 FLSM calculations'}[key]);const f=state.fields||{};try{let rows,headers;if(key==='vlsm'){const selectedPlan=plan||vlsmPlanList()[0],inputs=selectedPlan.rows.map(r=>({name:String(r[0]||''),hosts:String(r[1]||''),prefix:String(r[2]||'')})),parent=selectedPlan.parent,data=calculateVlsmData(parent,inputs);box.append(el('p',{},'Starting network: '+parent));headers=['Subnet','Hosts needed','Network','Prefix','Mask','First usable','Last usable','Broadcast','Usable hosts'];rows=inputs.flatMap((r,i)=>{const a=data.results.get(i);return a?[[r.name,r.hosts,a.network,a.prefix,a.mask,a.first,a.last,a.broadcast,a.usable]]:[]})}else if(key==='flsm'){const parent=f['flsm:parent']??'10.0.0.0/24',c=ipv4cidr(parent),n=Number(state.flsm),p=c.p+Math.ceil(Math.log2(n));if(!Number.isInteger(n)||n<1||n>4096||p>32)throw Error('Invalid subnet count');box.append(el('p',{},'Parent: '+parent));headers=['#','Network ID','CIDR','Subnet mask','First usable','Last usable','Broadcast','Usable hosts'];rows=Array.from({length:n},(_,i)=>netRow(i+1,c.net+i*2**(32-p),p))}else{const parent=f['v6flsm:parent']??'2001:db8:1234::/48',c=cidr6(parent),n=Number(state.v6flsm),p=Number(f['v6flsm:target']??64);if(!Number.isInteger(n)||n<1||n>4096||!Number.isInteger(p)||p<c.p||p>128||BigInt(n)>(1n<<BigInt(p-c.p)))throw Error('Invalid IPv6 allocation');box.append(el('p',{},'Parent: '+parent));const base=(c.ip>>BigInt(128-c.p))<<BigInt(128-c.p),step=1n<<BigInt(128-p);headers=['#','Network ID','Prefix','Addresses per subnet'];rows=Array.from({length:n},(_,i)=>[i+1,format6(base+BigInt(i)*step),'/'+p,step.toString()])}const table=exportTable(headers,rows);table.classList.add('ux-calculation-table');box.append(table);if(!rows.length)box.append(el('p',{},'No calculated subnets.'))}catch(e){box.append(el('p',{},'Review calculation: '+e.message))}return box}
function unifiedSection(key,include=false){const sep=key.indexOf(':');if(sep>0){const kind=key.slice(0,sep),id=decodeURIComponent(key.slice(sep+1));if(kind==='vlsm-plan'){const plan=vlsmExtraPlans().find(p=>p.id===id);return plan?unifiedPlannerSection('vlsm',plan):null}if(kind==='lan')return notesLANContent(id);if(kind==='device')return notesToolkitContent('device',id);if(kind==='config'){const r=tkConfigRecords('project').find(x=>x.id===id);if(!r)return null;const box=exportSection(r.name);if(r.description)box.append(el('p',{},r.description));try{const cli=tkConfigOutput(r);box.append(el('pre',{},include?cli:tkConfigRedact(cli)))}catch(e){box.append(el('p',{},'Needs review: '+e.message))}return box}}switch(key){case 'vlan':return vlan52Section('vlans');case 'vlan-ports':return vlan52Section('ports');case 'topology-devices':{const s=exportSection('Topology devices');s.append(exportTable(['Device','Type','Ports','IP address'],topo.devices.filter(d=>d.type!=='Node').map(d=>[d.name,d.type,d.ports,d.ip])));return s}case 'topology-lans':{const s=exportSection('Topology LANs');s.append(exportTable(['LAN','Subnet'],topo.zones.map(z=>{const t=topoZoneText(z);return [t.name,t.network]})));return s}case 'topology-connections':{const s=exportSection('Topology connections');s.append(exportTable(['From','To','Cable','Physical labels','Logical labels'],topo.links.map(l=>[topo.devices.find(d=>d.id===l.a)?.name||l.a,topo.devices.find(d=>d.id===l.b)?.name||l.b,l.type,[l.physical?.a,l.physical?.middle,l.physical?.b].filter(Boolean).join(' / '),[l.logical?.a,l.logical?.middle,l.logical?.b].filter(Boolean).join(' / ')])));return s}case 'vlsm':case 'flsm':case 'v6flsm':return unifiedPlannerSection(key);case 'subnets':{const s=exportSection('Subnet plan');s.append(exportTable(['LAN','Network','Prefix','Gateway','Capacity'],lanRegistry().map(l=>{let capacity='—',prefix='';try{const c=chartSubnetInfo(l.cidr);prefix='/'+c.prefix;capacity=(BigInt(c.size)-(!c.ipv6&&c.prefix<31?2n:0n)).toString()}catch{}return [l.name,l.cidr||'',prefix,l.gateway||'',capacity]})));return s;}case 'chart':return exportChartSection();case 'physical':case 'logical':{const s=exportSection(key==='physical'?'Physical topology':'Logical topology');s.append(el('img',{src:topoExportPNG(key,true).toDataURL('image/png'),alt:key+' topology',style:'max-width:100%;height:auto'}));return s;}case 'matrix':return unifiedMatrixSection(include);case 'config':{const s=exportSection('CLI configurations');for(const r of tkConfigRecords('project')){s.append(el('h2',{},r.name));if(r.description)s.append(el('p',{},r.description));try{const cli=tkConfigOutput(r);s.append(el('pre',{},include?cli:tkConfigRedact(cli)))}catch(e){s.append(el('p',{},'Needs review: '+e.message))}}return s;}case 'verify':{const s=exportSection('Verification');s.append(...notesToolkitContent('verify','').childNodes);return s;}case 'audit':{const s=exportSection('Design review');s.append(exportTable(['Severity','Area','Finding'],workspaceAudit().findings.map(f=>[f.level,f.area,f.detail])));return s;}default:return null}}
function unifiedReportBase(plan,include=false){const pages=el('div',{id:'notes-print-pages'}),title=plan.title||state.projectGuide?.name||'Network documentation',notes=plan.selected.some(x=>x==='notes'||x==='cover')?[...notesExportMarkup().children].filter(x=>!plan.noteId||x.dataset.noteId===plan.noteId):[],cover=notes.find(x=>x.classList.contains('report-cover')),toc=el('section',{class:'report-toc'});toc.append(el('h1',{},'Indholdsfortegnelse'));const list=el('ol');toc.append(list);for(const key of plan.order.filter(x=>plan.selected.includes(x))){if(key==='cover'){if(cover)pages.append(cover);else{const s=el('section',{class:'report-cover'});s.append(el('h1',{},title),el('p',{},state.projectGuide?.description||''),el('p',{},new Date().toLocaleDateString('da-DK')));pages.append(s)}}else if(key==='toc')pages.append(toc);else if(key==='notes')pages.append(...notes.filter(x=>x!==cover||!plan.selected.includes('cover')));else{const section=unifiedSection(key,include);if(section)pages.append(section)}}
 if(plan.noteId&&plan.selected.length===1&&plan.selected[0]==='notes'){pages.dataset.wordSingle=plan.noteId;for(const s of pages.children){if(s.classList.contains('notes-print-page'))s.querySelector(':scope > h1')?.remove()}}
 let n=0;for(const s of pages.children){if(s===toc||s.classList.contains('report-cover'))continue;const h=s.querySelector('h1,h2,h3');if(!h)continue;s.id='export-section-'+(++n);const li=el('li'),a=el('a',{href:'#'+s.id},h.textContent);li.append(a);list.append(li)}return {pages,title}}
function unifiedFileName(name){return String(name||'project').replace(/[^a-z0-9._-]+/gi,'-').replace(/^\.+/,'').slice(0,100)||'project'}
function unifiedZip(plan,include){const entries=[];const add=(name,value)=>entries.push([name,value]);const {pages,title}=unifiedReport(plan,include);add('documentation.html',notesExportHTML(pages,title));if(plan.selected.includes('config'))for(const [i,r] of tkConfigRecords('project').entries()){const cli=tkConfigOutput(r);if(tkVariables(cli).length)throw Error('Resolve variables in '+r.name+' before exporting CLI.');add('cli/'+(i+1)+'-'+unifiedFileName(r.name)+(include?'.cfg':'.redacted.cfg'),include?cli:tkConfigRedact(cli))}if(plan.selected.includes('chart'))add('IP-Plan.csv','\ufeff'+csv([['LAN',...LAN_HEADERS],...lanRegistry().flatMap(s=>lanRows(s).map(e=>[s.name,...lanRowValues(e,s)]))]));if(plan.selected.includes('physical'))add('physical.svg',new XMLSerializer().serializeToString(exportTopologySVG('physical')));if(plan.selected.includes('logical'))add('logical.svg',new XMLSerializer().serializeToString(exportTopologySVG('logical')));return zipArchive(entries)}
function unifiedTables(plan,include){const sections=[];for(const key of plan.order.filter(k=>plan.selected.includes(k))){const section=unifiedSection(key,include);if(!section)continue;for(const [i,t] of [...section.querySelectorAll('table')].entries()){sections.push({name:(unifiedExportItems().find(x=>x[0]===key)?.[1]||key)+(i?' '+(i+1):''),rows:[...t.rows].map(r=>[...r.cells].map(c=>c.textContent))})}}return sections}
function unifiedExcel(plan,include){const sections=unifiedTables(plan,include);if(!sections.length)throw Error('Select at least one table section for Excel.');exportStyledExcel(unifiedFileName(plan.title||state.projectGuide?.name)+'.xlsx',sections)}
function unifiedCSV(plan,include){const tables=unifiedTables(plan,include);if(!tables.length)throw Error('Select at least one table section for CSV.');return '\ufeff'+tables.map(t=>csv([[t.name],...t.rows])).join('\r\n\r\n')}
function unifiedCLIPick(){const choice=$('ux-file-choice')?.value||'',colon=choice.indexOf(':');return tkConfigRecords(choice.slice(0,colon)).find(r=>r.id===choice.slice(colon+1))}
function renderUnifiedExport(){ux53FreshPreview=!!ux53DraftRead()&&ux53PreferFreshOnce;ux53PreferFreshOnce=false;title('EXPORT');const plan=unifiedExportPlan(),labels=Object.fromEntries(unifiedExportItems());let include=false;
 content.insertAdjacentHTML('beforeend',`<div class="ws-layout ux-export"><section class="ws-panel ux-export-options"><h2>Export workspace</h2><label>Format<select id="ux-format">${[['pdf','PDF / Print'],['word','Word (.docx)'],['html','Editable HTML'],['onenote','OneNote clipboard'],['zip','Documentation + CLI / files (.zip)'],['xlsx','Tables (.xlsx)'],['csv','Tables (.csv)'],['cli','Single CLI configuration (.cfg)'],['json','Complete project backup (.json)'],['png-physical','Physical topology (.png)'],['png-logical','Logical topology (.png)'],['offline','Standalone offline HTML'],['library','Personal CLI library (.json)'],['project-library','Project CLI library (.json)'],['saved-library','Saved projects library (.json)'],['saved-project','Single saved project (.json)']].map(([v,n])=>`<option value="${v}" ${plan.format===v?'selected':''}>${n}</option>`).join('')}</select></label><label id="ux-file-wrap" hidden>Choose item<select id="ux-file-choice"></select></label><label id="ux-cli-mode-wrap" hidden>CLI format<select id="ux-cli-mode"><option value="cli">Paste into CLI</option><option value="startup">Startup configuration</option></select></label><div id="ux-section-options"><div class="ux-export-title"><b>Include & order</b><button id="ux-all">Select all</button><button type="button" id="ux-compose">Arrange inside Notes</button></div><div id="ux-sections"></div><label>Notes documents<select id="ux-note-choice"><option value="">All documents</option>${(state.notes?.pages||[]).map(p=>`<option value="${esc(p.id)}" ${plan.noteId===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label><details><summary>Advanced</summary><label>Document title<input id="ux-title" value="${esc(plan.title)}" placeholder="${esc(state.projectGuide?.name||'Network documentation')}"></label></details></div><label class="tk-check"><input id="ux-credentials" type="checkbox"> Include credentials / raw CLI</label><p class="ws-muted" id="ux-warning">Credential masking is best-effort. Review free text and custom commands before sharing.</p><button id="ux-export" class="primary">Export</button><p id="ux-export-status" role="status" class="ws-muted"></p></section><section class="ws-panel ux-preview-panel"><div class="ws-heading"><div><h2>Export document</h2><p class="ws-muted" id="ux-preview-status"></p></div><button id="ux-refresh">Refresh</button></div><label id="ux53-source-row" hidden>Export source<select id="ux53-source"><option value="draft">Saved edited draft</option><option value="current">Current project · keep draft</option></select></label><div id="ux53-tools" class="ux53-tools" hidden><button type="button" data-cmd="undo" title="Undo (Ctrl+Z)">↶</button><button type="button" data-cmd="redo" title="Redo (Ctrl+Y)">↷</button><button type="button" data-cmd="bold"><b>B</b></button><button type="button" data-cmd="italic"><i>I</i></button><button type="button" data-cmd="underline"><u>U</u></button><select id="ux53-format" aria-label="Paragraph style"><option value="p">Paragraph</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="pre">Code</option></select><button type="button" data-cmd="insertUnorderedList">List</button><button type="button" data-cmd="break">Page break</button><button type="button" data-cmd="image">Image size</button><button type="button" data-cmd="row-add">+ Row</button><button type="button" data-cmd="row-delete">− Row</button><button type="button" data-cmd="move-up" title="Move selected block up">↑ Block</button><button type="button" data-cmd="move-down" title="Move selected block down">↓ Block</button><button type="button" id="ux53-move" draggable="true" title="Select a document block, then drag this handle">Drag selected block</button><button type="button" id="ux53-reset">Reset draft</button><span id="ux53-status" class="ux53-status" role="status"></span></div><iframe id="ux-preview" sandbox="allow-same-origin" title="Editable export document"></iframe><pre id="ux-preview-text" class="ws-code" hidden></pre></section></div>`);
 const save=()=>{state.exportPlan=structuredClone(plan);checkpoint()};const editor53=ux53Editor(plan,()=>include,()=>drawPreview());const isDoc=()=>['pdf','word','html','onenote','zip','xlsx','csv'].includes(plan.format);
 const drawList=()=>{$('ux-sections').innerHTML=plan.order.map((key,i)=>`<div class="ux-export-row" draggable="true" data-export-section="${esc(key)}"><label><input type="checkbox" data-include="${esc(key)}" ${plan.selected.includes(key)?'checked':''}> ${esc(labels[key])}</label><button data-move="${i}" data-dir="-1" ${i===0?'disabled':''} aria-label="Move ${esc(labels[key])} up">↑</button><button data-move="${i}" data-dir="1" ${i===plan.order.length-1?'disabled':''} aria-label="Move ${esc(labels[key])} down">↓</button></div>`).join('');$('ux-sections').querySelectorAll('[data-include]').forEach(x=>x.onchange=()=>{plan.selected=x.checked?[...new Set([...plan.selected,x.dataset.include])]:plan.selected.filter(k=>k!==x.dataset.include);save();drawPreview()});$('ux-sections').querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{const i=+b.dataset.move,j=i+(+b.dataset.dir);[plan.order[i],plan.order[j]]=[plan.order[j],plan.order[i]];save();drawList();drawPreview()});let moving='';$('ux-sections').querySelectorAll('[draggable]').forEach(r=>{r.ondragstart=e=>{moving=r.dataset.exportSection;e.dataTransfer.setData('application/x-devden-export53',JSON.stringify({key:moving}));e.dataTransfer.setData('text/plain',moving);e.dataTransfer.effectAllowed='copyMove'};r.ondragover=e=>e.preventDefault();r.ondrop=e=>{e.preventDefault();const i=plan.order.indexOf(moving),j=plan.order.indexOf(r.dataset.exportSection);if(i<0||j<0||i===j)return;plan.order.splice(i,1);plan.order.splice(j,0,moving);save();drawList();drawPreview()}})};
 const drawPreview=()=>{try{const frame=$('ux-preview'),text=$('ux-preview-text'),label=$('ux-preview-status');if(!editor53.beforePreview())return;$('ux-section-options').hidden=!isDoc();$('ux-file-wrap').hidden=!['cli','saved-project'].includes(plan.format);$('ux-cli-mode-wrap').hidden=plan.format!=='cli';$('ux-export').disabled=false;frame.hidden=false;text.hidden=true;if(isDoc()){let {pages,title}=unifiedReport(plan,include);if(['xlsx','csv'].includes(plan.format)){pages=el('div');for(const t of unifiedTables(plan,include)){const s=exportSection(t.name),table=exportTable(t.rows[0]||[],t.rows.slice(1));if(t.rows[0]?.length>=8)table.classList.add('ux-calculation-table');s.append(table);pages.append(s)}}if(!pages.children.length&&!ux53IsDoc(plan.format)){frame.srcdoc='<p style="font:16px sans-serif;padding:30px">Select a section to preview.</p>';$('ux-export').disabled=true;}else{const html=notesExportHTML(pages,title),singleLayout=pages.dataset.wordSingle?(state.notes?.pages||[]).find(p=>p.id===pages.dataset.wordSingle)?.wordLayout:null,[pageWidth,pageHeight]=notesPageDimensions(singleLayout||{});frame.srcdoc=html.replace('</head>','<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'"><style>@media screen{html{background:#e5e8ed}body{box-sizing:border-box;width:'+pageWidth+'mm;min-width:'+pageWidth+'mm;margin:18px auto;padding:16mm 13mm;background:white;min-height:'+pageHeight+'mm;box-shadow:0 2px 8px #0002;zoom:min(1,calc((100vw - 20px)/'+pageWidth+'mm))}section.report-cover,section.report-toc{min-height:245mm;border-bottom:1px dashed #b6bec7;margin-bottom:12mm}hr.report-break{height:12mm;background:#e5e8ed}}</style></head>');}label.textContent=ux53IsDoc(plan.format)?(ux53FreshPreview?'Current project preview · your edited draft is kept separately':'Edit directly or drag blocks into the document · changes are saved in a separate draft'):['xlsx','csv'].includes(plan.format)?'Actual exported tables; spreadsheet styling may differ':'Actual content';}else if(plan.format.startsWith('png-')){const s=el('div');s.append(el('img',{src:topoExportPNG(plan.format.slice(4),true).toDataURL('image/png'),style:'max-width:100%;height:auto',alt:'Topology'}));frame.srcdoc=notesExportHTML(s,'Topology');label.textContent='Topology image content';}else{frame.hidden=true;text.hidden=false;label.textContent='File contents / summary';if(plan.format==='json'){const snap=projectSnapshot();text.textContent=JSON.stringify({name:state.projectGuide?.name||'Current workspace',networks:snap.state.networkChart?.subnets?.length||0,devices:snap.state.networkChart?.devices?.length||0,documents:snap.state.notes?.pages?.length||0,configurations:snap.state.configLibrary?.length||0,includes:'Full project model and topology; not a redacted document'},null,2)}else if(plan.format==='cli'){const r=unifiedCLIPick();if(!r)throw Error('Choose a configuration.');const cli=tkConfigOutput(r,$('ux-cli-mode').value);text.textContent=include?cli:tkConfigRedact(cli)}else if(plan.format==='saved-project'||plan.format==='saved-library'){const projects=templateLibrary().filter(p=>plan.format==='saved-library'||p.id===$('ux-file-choice').value);if(!projects.length)throw Error('No saved projects selected.');text.textContent=projects.map(p=>p.name).join('\n')}else if(['library','project-library'].includes(plan.format))text.textContent=tkConfigRecords(plan.format==='library'?'global':'project').map(r=>r.name+' · '+(r.description||'')).join('\n')||'Personal library is empty.';else text.textContent='Complete standalone Toolkit with the current project. Works without a server; group synchronization is unavailable offline.';}$('ux-export-status').textContent='';}catch(e){$('ux-export-status').textContent=e.message;$('ux-export').disabled=true}};
 $('ux-compose').onclick=()=>{if(plan.noteId&&(state.notes?.pages||[]).some(p=>p.id===plan.noteId))state.notes.selected=plan.noteId;navigate('notes');notes52ShowPalette()};$('ux-note-choice').onchange=e=>{plan.noteId=e.target.value;save();drawPreview()};
 const drawChoices=()=>{const choice=$('ux-file-choice'),old=choice.value;choice.replaceChildren();if(plan.format==='cli')for(const scope of ['project','global'])for(const r of tkConfigRecords(scope))choice.append(el('option',{value:scope+':'+r.id},r.name+' · '+(scope==='global'?'Personal':'Project')));else if(plan.format==='saved-project')for(const p of templateLibrary())choice.append(el('option',{value:p.id},p.name));if([...choice.options].some(o=>o.value===old))choice.value=old};$('ux-file-choice').onchange=drawPreview;$('ux-cli-mode').onchange=drawPreview;$('ux-format').onchange=e=>{plan.format=e.target.value;drawChoices();include=false;$('ux-credentials').checked=false;save();drawPreview()};$('ux-credentials').onchange=e=>{if(ux53DraftRead()){e.target.checked=include;alert('This draft contains a fixed copy of its content. Reset the draft to change credential inclusion, or edit the content directly.');return}include=e.target.checked;drawPreview()};$('ux-title').onchange=e=>{plan.title=e.target.value.trim();save();drawPreview()};$('ux-all').onclick=()=>{plan.selected=plan.selected.length===plan.order.length?[]:[...plan.order];save();drawList();drawPreview()};$('ux-refresh').onclick=drawPreview;$('ux53-source').onchange=()=>{const next=$('ux53-source').value;if(!editor53.flush()){ux53SourceControls(plan);return}ux53FreshPreview=next==='current'&&!!ux53DraftRead();if(!ux53FreshPreview&&ux53DraftRead()){include=false;$('ux-credentials').checked=false}drawPreview()};
 $('ux-export').onclick=async()=>{const status=$('ux-export-status');try{editor53.flush();const f=plan.format,draftSource=ux53ReportDraft(plan),name=unifiedFileName(draftSource?.title||plan.title||state.projectGuide?.name),mime='application/json';if(draftSource?.containsRaw&&!confirm('This draft was made with raw credentials enabled. Review before sharing. Continue?'))return;if(['json','offline','library','project-library','saved-library','saved-project'].includes(f)&&!confirm('This is a full backup, not a sanitized report. It may contain private data and credentials in free text or configurations. Continue?'))return;if(include&&!confirm('Include raw credentials in this export?'))return;if(f==='json'){const snapshot={version:2,state:cleanToolkitState(state,include),topology:structuredClone(topo)};const draft=ux53Active?.unsaved()||ux53DraftRead();if(draft)snapshot.state.exportDraft=structuredClone(draft);download(name+'.json',JSON.stringify({format:'devden-project',project:{name:state.projectGuide?.name||'Current workspace',...snapshot}},null,2),mime)}else if(f==='offline')download(name+'-offline.html',offlineHTML(include),'text/html');else if(f==='library'||f==='project-library')download(name+'-CLI-library.json',JSON.stringify({format:'devden-cli-v1',records:tkConfigRecords(f==='library'?'global':'project')},null,2),mime);else if(f==='saved-library')download(name+'-saved-projects.json',JSON.stringify({format:'devden-template-library',version:1,projects:templateLibrary()},null,2),mime);else if(f==='saved-project'){const p=templateLibrary().find(p=>p.id===$('ux-file-choice').value);if(!p)throw Error('Choose a saved project.');download(unifiedFileName(p.name)+'.json',JSON.stringify({format:'devden-project',project:p},null,2),mime)}else if(f==='cli'){const r=unifiedCLIPick();if(!r)throw Error('Choose a configuration.');const cli=tkConfigOutput(r,$('ux-cli-mode').value);if(tkVariables(cli).length)throw Error('Resolve variables before exporting CLI.');download(unifiedFileName(r.name)+(include?'.cfg':'.redacted.cfg'),(include?cli:tkConfigRedact(cli))+'\n','text/plain')}else if(f==='csv')download(name+'.csv',unifiedCSV(plan,include),'text/csv;charset=utf-8');else if(f.startsWith('png-')){const canvas=topoExportPNG(f.slice(4),true);canvas.toBlob(blob=>download(name+'-'+f.slice(4)+'.png',blob,'image/png'))}else if(f==='zip')download(name+'.zip',unifiedZip(plan,include),'application/zip');else if(f==='xlsx')unifiedExcel(plan,include);else{const {pages,title}=unifiedReport(plan,include);if(!pages.children.length)throw Error('Select at least one section.');if(f==='pdf')printEditablePages(pages,title);else if(f==='word'){ 
 for(const svg of pages.querySelectorAll('svg.export-topology')){const view=svg.dataset.view==='logical'?'logical':'physical';const img=el('img',{src:topoExportPNG(view,true).toDataURL('image/png'),alt:view+' topology'});svg.replaceWith(img)}await exportWord(pages,title,pages.dataset.wordSingle?{single:true,layout:(state.notes?.pages||[]).find(p=>p.id===pages.dataset.wordSingle)?.wordLayout}:undefined)}else if(f==='onenote')await copyEditableOneNote(pages,title);else download(name+'.html',notesExportHTML(pages,title),'text/html;charset=utf-8')}status.textContent='Export prepared.';}catch(e){status.textContent=e.message}};drawChoices();drawList();drawPreview();
}
function unifiedCleanControls(){const ids=['lan-export','matrix-export','ws-audit-export','tk-verify-download','ws-cfg-save','tk-cfg-export-all','tk-cfg-zip','tk-r-download','tk-r-export','csv','excel','export-flsm','export-vlsm','notes-pdf','notes-word','notes-html','notes-onenote','tk-settings-offline','tk-settings-lib'];for(const id of ids)if($(id))$(id).hidden=true;for(const e of content.querySelectorAll('.topo-export-menu,.word-panel[data-tab="Export"]'))e.hidden=true;if(active==='topology'&&!$('ux-sync-topology')){const b=el('button',{id:'ux-sync-topology',title:'Restore hidden IP-plan devices and LAN areas'},'Restore IP-Plan items');b.onclick=unifiedRestoreTopology;content.querySelector('.topo-edit-menu .topo-menu-panel')?.append(b)}if(active==='workspace'&&!$('ux-projects')){const b=el('button',{id:'ux-projects',class:'primary'},'Open / manage projects');b.onclick=showTemplates;content.querySelector('.ws-hero')?.append(b)}if(active==='config'&&$('tk-cfg-editor'))for(const b of $('tk-cfg-editor').querySelectorAll('button'))if(/^(download|export)\b/i.test(b.textContent.trim()))b.hidden=true;}
function unifiedInit(){if(unifiedSyncTopology()){checkpoint();topoSave();if(active==='topology')topoRefresh()}for(const section of nav.querySelectorAll('.nav-section')){const head=section.querySelector('.nav-title');if(!head)continue;head.tabIndex=0;head.setAttribute('role','button');const key='devden-nav-31-'+section.dataset.navGroup;let closed=false;try{closed=toolkitStore.getItem(toolkitStorageKey(key))==='closed'}catch{}const paint=()=>{section.classList.toggle('ux-nav-closed',closed);head.setAttribute('aria-expanded',String(!closed))};const toggle=()=>{closed=!closed;try{toolkitStore.setItem(toolkitStorageKey(key),closed?'closed':'open')}catch{}paint()};head.onclick=toggle;head.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle()}};paint();}const dock=document.querySelector('#sidebar .group-dock');nav.querySelector('[data-nav-group="WORKSPACE"]')?.append(dock);$('toolkit-pdf')?.closest('footer')?.classList.add('ux-hidden-footer');unifiedCleanControls();const observer=new MutationObserver(()=>{unifiedCleanControls()});observer.observe(content,{childList:true,subtree:true});}
if(window.DevDenStorage)window.addEventListener('devden-boot-ready',unifiedInit,{once:true});else if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',unifiedInit,{once:true});else setTimeout(unifiedInit,0);
function smartNextIP(subnet,extra=[]){try{const c=chartSubnetInfo(subnet.cidr),start=BigInt(c.net),last=start+BigInt(c.size)-1n,first=start+(c.prefix>=(c.ipv6?127:31)?0n:1n),end=last-(!c.ipv6&&c.prefix<31?1n:0n),used=new Set();for(const raw of [...(state.networkChart?.entries||[]).map(e=>e.ip),...lanRegistry().flatMap(s=>String(s.gateway||'').split(/[,;\s]+/)),...extra]){try{const a=String(raw).split('/')[0];if(a.includes(':')===!!c.ipv6)used.add(String(c.ipv6?parse6(a):BigInt(parseIPv4(a))))}catch{}}for(let n=first;n<=end;n++){if(!used.has(String(n)))return c.ipv6?format6(n):ip4(Number(n));}return ''}catch{return ''}}
function smartIPAssist(dlg,s){const ip=dlg.querySelector('[name=ip]'),subnet=dlg.querySelector('[name=subnet]');if(!ip||!subnet||dlg.querySelector('#smart-ip-suggest'))return;const b=el('button',{type:'button',id:'smart-ip-suggest'},'Use next free IP');const hint=el('small',{class:'smart-muted'});ip.after(b,hint);const refresh=()=>{const l=lanRegistry().find(x=>x.id===subnet.value),next=l&&smartNextIP(l);b.disabled=!next;hint.textContent=next?'Suggested: '+next+' · documented addresses only':'No usable address found';};b.onclick=()=>{const l=lanRegistry().find(x=>x.id===subnet.value),next=l&&smartNextIP(l);if(next)ip.value=next;refresh()};subnet.addEventListener('change',refresh);refresh()}
function smartBulk(sid){const s=lanRegistry().find(x=>x.id===sid);if(!s)return;chartDialog('Add devices in bulk',`<div class="chart-form-grid">${chartField('Name prefix','prefixName','PC')}<label>Count<input name="count" type="number" min="1" max="100" value="10" required></label><label>Type<select name="type">${TOPO_TYPES.filter(t=>t!=='Node').map(t=>`<option ${t==='PC'?'selected':''}>${esc(t)}</option>`).join('')}</select></label><label>Addressing<select name="addressing"><option value="blank">Leave unassigned</option><option value="dhcp">DHCP</option><option value="static">Next documented free addresses</option></select></label></div>`,f=>{const live=lanRegistry().find(x=>x.id===sid);if(!live)throw Error('LAN removed');const count=Number(f.get('count')),prefix=String(f.get('prefixName')).trim(),mode=f.get('addressing');if(!prefix||!Number.isInteger(count)||count<1||count>100)throw Error('Enter a prefix and count between 1 and 100.');const data=chartData(),names=new Set(data.devices.map(d=>d.name.toLowerCase())),ips=[],newDevices=[],newEntries=[];let n=1;for(let i=0;i<count;i++){while(names.has((prefix+n).toLowerCase()))n++;const name=prefix+n++;names.add(name.toLowerCase());const ip=mode==='dhcp'?'DHCP':mode==='static'?smartNextIP(live,ips):'';if(mode==='static'&&!ip)throw Error('Not enough documented free addresses. Nothing was added.');ips.push(ip);const id=chartId();newDevices.push({id,name,type:String(f.get('type'))});newEntries.push({id:chartId(),device:id,subnet:sid,ip,port:'',notes:''})}data.devices.push(...newDevices);data.entries.push(...newEntries);lanPersist()})}
function smartConfigFor(d){return tkConfigRecords('project').find(r=>r.deviceId===d.id)}
function smartCreateConfig(d){let r=smartConfigFor(d);if(r)return r;if(!['Router','Switch'].includes(d.type))return null;r={id:chartId(),kind:'manual',name:d.name+' configuration',description:'Initialized from IP-Plan',deviceId:d.id,cli:cli51Template(d.type,d),ports:[]};if(!tkSaveConfigs('project',[...tkConfigRecords('project'),r]))return null;return r}
function smartEffectivePorts(r){const manual=r.ports||[];if(!r.autoPorts||!r.deviceId)return manual;const d=chartData().devices.find(d=>d.id===r.deviceId);if(!d)return manual;return [...manual,...unifiedSuggestedPorts(d).filter(p=>!manual.some(m=>m.entryId===p.entryId||tkPortIdentity(m)===tkPortIdentity(p))).map(p=>({...p,id:'derived-'+p.entryId}))];}
function smartPortDescription(p){if(!p.entryId)return '';const c=chartData(),e=c.entries.find(x=>x.id===p.entryId);if(!e)return '';if(e.description)return e.description;const peer=c.entries.find(x=>x.id===e.connectedTo),d=c.devices.find(x=>x.id===peer?.device);if(d)return 'To '+d.name+(peer.port?' '+peer.port:'');const current=c.devices.find(x=>x.id===e.device);if(!current?.topoId||!e.port)return '';const normalize=x=>String(x||'').trim().toLowerCase().replace(/^gigabitethernet|^gig|^gi(?=\d)/,'gi').replace(/^fastethernet|^fa(?=\d)/,'fa').replace(/\s+/g,'');const candidates=[];for(const link of topo.links){const a=link.a===current.topoId,b=link.b===current.topoId;if(!a&&!b)continue;const local=link.physical?.[a?'a':'b'],remote=link.physical?.[a?'b':'a'];if(!local||normalize(local)!==normalize(e.port))continue;const target=topo.devices.find(n=>n.id===(a?link.b:link.a));if(target?.name)candidates.push('To '+target.name+(remote?' '+remote:''))}return candidates.length===1?candidates[0]:''}
function smartOpenDevice(id){const c=chartData(),d=c.devices.find(x=>x.id===id);if(!d)return;const rows=c.entries.filter(e=>e.device===id),r=smartConfigFor(d),node=topo.devices.find(n=>n.id===d.topoId);$('smart-inspector')?.remove();const dlg=tkModal('smart-inspector','Device inspector',`<header class="tk-modal-head"><div><span class="ws-kicker">DEVICE INSPECTOR</span><h2>${esc(d.name)}</h2><p>${esc(d.type)} · ${rows.length} assignment(s)</p></div><button data-tk-close aria-label="Close">×</button></header><div class="smart-device-rows">${rows.map(e=>{const s=c.subnets.find(x=>x.id===e.subnet);return `<div class="smart-device-row" style="--lan-color:${lanColor(s)}"><strong>${esc(e.port||'Unspecified interface')}</strong><code>${esc(e.ip||'Unassigned')} ${esc(lanPrefix(e,s||{}))}</code><small>${esc(s?.name||'Missing LAN')} · ${esc(e.description||smartPortDescription({entryId:e.id})||e.notes||'')}</small><button data-smart-entry="${esc(e.id)}">Edit assignment</button></div>`}).join('')}</div><div class="ws-inline"><button data-smart-action="chart">Open IP-Plan</button>${node?'<button data-smart-action="topology">Locate in topology</button>':''}${r||['Router','Switch'].includes(d.type)?`<button data-smart-action="config">${r?'Open':'Create linked'} configuration</button>`:''}${r?'<button data-smart-action="copy">Copy CLI</button>':''}<button data-smart-action="verify">Verification</button></div><p class="smart-muted" id="smart-inspector-status"></p>`);dlg.classList.add('smart-overlay');dlg.querySelectorAll('[data-smart-entry]').forEach(b=>b.onclick=()=>{const e=chartData().entries.find(x=>x.id===b.dataset.smartEntry);dlg.close();if(e){navigate('chart');lanSelected=e.subnet;lanRenderList();lanRenderDetail();lanEntryEdit(e.id,e.subnet)}});dlg.querySelectorAll('[data-smart-action]').forEach(b=>b.onclick=()=>{const action=b.dataset.smartAction;if(action==='copy'){try{const output=tkConfigOutput(smartConfigFor(d));if(tkVariables(output).length)throw Error('Resolve variables first');copyValue(output,b)}catch(e){$('smart-inspector-status').textContent=e.message}return}if(action==='config'){const config=smartCreateConfig(d);if(!config)return;dlg.close();tkCfgScope='project';tkCfgSelection=config.id;navigate('config');return}dlg.close();navigate(action);if(action==='chart'&&rows[0]){lanSelected=rows[0].subnet;lanRenderList();lanRenderDetail();chartHighlight(rows[0].id,true)}if(action==='topology'&&node){topoSelect('device',node.id);topoCenterOn(node.x,node.y)}})}
function smartSearch(){const d=tkModal('smart-search','Search project',`<header class="tk-modal-head"><input id="smart-query" type="search" placeholder="Search tools, devices, IPs, LANs, documents…" aria-label="Search project"><button data-tk-close aria-label="Close">×</button></header><div id="smart-results"></div>`);const results=()=>{const q=$('smart-query').value.toLowerCase().trim(),c=state.networkChart||{},items=[];for(const [group,tools] of sections)for(const [name,key] of tools)items.push({name,detail:group,run:()=>navigate(key)});for(const s of c.subnets||[])items.push({name:s.name,detail:s.cidr||'LAN',run:()=>{navigate('chart');lanSelected=s.id;lanRenderList();lanRenderDetail()}});for(const dev of c.devices||[]){const addresses=(c.entries||[]).filter(e=>e.device===dev.id).map(e=>[e.ip,e.port].join(' ')).join(' · ');items.push({name:dev.name,detail:dev.type+' · '+addresses,run:()=>smartOpenDevice(dev.id)})}for(const r of tkConfigRecords('project'))items.push({name:r.name,detail:'Configuration · '+(r.folder||''),search:r.description||'',run:()=>{tkCfgScope='project';tkCfgSelection=r.id;navigate('config')}});for(const p of state.notes?.pages||[])items.push({name:p.name,detail:'Notes',search:(()=>{const tmp=el('div');tmp.innerHTML=notesSanitize(p.html||'');return tmp.textContent||''})(),run:()=>{if(active==='notes')notesLeavePage();notesModel().selected=p.id;navigate('notes')}});const found=items.filter(x=>(x.name+' '+x.detail+' '+(x.search||'')).toLowerCase().includes(q)).slice(0,40),root=$('smart-results');root.replaceChildren();for(const i of found){const b=el('button',{class:'smart-search-result'});b.append(el('strong',{},i.name),el('small',{},i.detail));b.onclick=()=>{d.close();i.run()};root.append(b)}if(!found.length)root.append(el('p',{},'No matches.'))};$('smart-query').oninput=results;$('smart-query').onkeydown=e=>{if(e.key==='Enter')$('smart-results').querySelector('button')?.click()};results();$('smart-query').focus()}
function smartFocus(toggle){if(!['notes','topology'].includes(active))return;const prefs=toolkitPrefs(),map={...(prefs.focus||{})};map[active]=toggle===undefined?!map[active]:toggle;setToolkitPrefs({focus:map});smartLayout()}
function notesWord35PlaceZoom(){const z=$('smart-notes-zoom'),status=content.querySelector('.word35-status'),target=content.querySelector('.word35-status-zoom'),view=content.querySelector('.word-panel[data-tab=Layout] .word-controls[data-view-tools]');if(!z||!target||!status||!view)return;if(getComputedStyle(status).display==='none'){if(z.parentNode!==view)view.append(z)}else if(z.parentNode!==target)target.insertBefore(z,target.lastElementChild)}
function smartLayout(){const wide=['notes','topology'].includes(active),focus=wide&&!!toolkitPrefs().focus?.[active];document.body.classList.toggle('smart-wide',wide);document.body.classList.toggle('smart-focus',focus);if(active==='notes')notesWord35PlaceZoom();const b=$('smart-focus-button');if(b){b.hidden=!wide;b.textContent=focus?'Exit focus':'Focus';b.setAttribute('aria-pressed',String(focus))}}
function smartStatus(){smartLayout();const b=$('smart-save-status');if(b)b.textContent=$('storage-warning')?'Storage issue':window.DevDenCollab?.isGroupActive?.()?(window.DevDenGroupStatus?.current?.()||(window.DevDenCollab.connected()?'Group · online':'Group · offline')):'Local workspace'}
function smartGuideStatus(){const c=state.networkChart||{},g=tkGuide(),a=workspaceAudit(),rows=c.entries||[],lans=c.subnets||[],configs=tkConfigRecords('project'),relevant=(c.devices||[]).filter(d=>['Router','Switch'].includes(d.type)),tests=tkVerificationRows(),testStatus=tests.map(t=>state.verification?.[t[0]]?.status||'Not tested');return {project:g.name?'Named':'Not named',design:lans.length?`${lans.length} LANs · ${(c.devices||[]).length} devices`:'No networks yet',subnet:lans.length&&lans.every(s=>{try{return !!chartSubnetInfo(s.cidr)}catch{return false}})?'All LANs have valid CIDRs':'Missing / invalid CIDRs',ip:rows.length?`${rows.filter(e=>!e.ip).length} unassigned · ${a.findings.filter(f=>f.level==='error').length} design errors`:'No assignments',topology:`${topo.devices.length} nodes · ${topo.links.length} documented cables (not verified)`,access:`${state.userMatrix?.users?.length||0} users documented`,config:`${relevant.filter(d=>configs.some(r=>r.deviceId===d.id)).length}/${relevant.length} routers/switches linked · not deployed`,verify:`${testStatus.filter(s=>s==='Pass').length} passed · ${testStatus.filter(s=>s==='Fail').length} failed · ${testStatus.filter(s=>s==='Not tested').length} not tested`,notes:`${state.notes?.pages?.length||0} documents`,export:'Preview actual content before exporting'}}
function smartNotesOutline(){const editor=$('notes-editor');if(!editor)return;const headings=[...editor.querySelectorAll('h1,h2,h3,h4,h5,h6')];const d=tkModal('smart-outline','Document outline',`<header class="tk-modal-head"><h2>Document outline</h2><button data-tk-close>×</button></header><div id="smart-outline-list"></div>`);d.classList.add('smart-overlay');const list=$('smart-outline-list');for(const h of headings){const b=el('button',{class:'smart-search-result',style:'padding-left:'+((+h.tagName.slice(1)-1)*12+8)+'px'},h.textContent||'Untitled heading');b.onclick=()=>{d.close();h.scrollIntoView({block:'center',behavior:'smooth'})};list.append(b)}if(!headings.length)list.append(el('p',{},'Apply heading styles to build the outline.'))}
function smartFindNotes(replace=true){const editor=$('notes-editor');if(!editor)return;const d=tkModal('smart-find','Find and replace',`<header class="tk-modal-head"><h2>Find and replace</h2><button data-tk-close data-close aria-label="Close">×</button></header><label>Find<input id="smart-find-text" data-find></label><label>Replace with<input id="smart-replace-text" data-replace></label><div class="ws-inline"><button id="smart-find-next" data-next>Find next</button><button id="smart-replace-all" data-all>Replace all</button></div><p id="smart-find-status" role="status"></p>`);const field=d.querySelector('[data-find]'),replacement=d.querySelector('[data-replace]'),status=d.querySelector('#smart-find-status');let offset=0;function matches(){const q=field.value;if(!q)return [];const out=[],walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest('[contenteditable=false],.notes-page-number,[data-word-revision$="-del"],[data-word-revision="del"]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});let n;while(n=walker.nextNode()){let from=0,i;while((i=n.data.toLowerCase().indexOf(q.toLowerCase(),from))!==-1){out.push({n,i,len:q.length});from=i+q.length}}return out}field.oninput=()=>{offset=0;status.textContent=matches().length+' matches'};d.querySelector('[data-next]').onclick=()=>{const found=matches();if(!found.length){status.textContent='No matches';return}const index=offset++%found.length,m=found[index];const range=document.createRange();range.setStart(m.n,m.i);range.setEnd(m.n,m.i+m.len);notesRange=range.cloneRange();notesSelectionRoot=editor;getSelection().removeAllRanges();getSelection().addRange(range);m.n.parentElement.scrollIntoView({block:'center'});status.textContent=(index+1)+' / '+found.length};d.querySelector('[data-all]').onclick=()=>{if(!notesCanEdit(editor)){status.textContent='Document locked';return}const found=matches(),text=replacement.value;if(!found.length)return;if(!confirm('Replace '+found.length+' matches?'))return;for(const m of found.reverse()){if(!m.n.isConnected)continue;const revision=m.n.parentElement.closest('[data-word-revision]');if(!notesPage()?.wordLayout?.trackChanges||revision?.dataset.wordRevision==='ins'){m.n.replaceData(m.i,m.len,text);continue}const range=document.createRange();range.setStart(m.n,m.i);range.setEnd(m.n,m.i+m.len);const deleted=notesRevisionNode('del');deleted.append(range.extractContents());range.insertNode(deleted);if(text){const added=notesRevisionNode('ins');added.textContent=text;deleted.after(added)}}notesRange=null;notesDocumentRange=null;notesQueue();offset=0;status.textContent=found.length+' replaced'};d.addEventListener('close',()=>{if(editor.isConnected)notesFocus()},{once:true});field.focus()}
function smartSnapshots(){const key=smartSnapshotKey();const d=tkModal('smart-snapshots','Workspace snapshots',`<header class="tk-modal-head"><h2>Local workspace snapshots</h2><button data-tk-close>×</button></header><p>Snapshots are stored in this browser and may contain private configuration data. Export backups for durable storage. Group restore is disabled to avoid overwriting collaborators.</p><button id="smart-snapshot-save">Create snapshot</button><div id="smart-snapshot-list"></div>`);const draw=()=>{const list=$('smart-snapshot-list');list.replaceChildren();const records=tkRead(key,[]);for(const r of records){const row=el('div',{class:'smart-snapshot-row'});row.append(el('span',{},r.name+' · '+new Date(r.at).toLocaleString()));const restore=el('button',{},'Restore');restore.disabled=!!window.DevDenCollab?.isGroupActive?.();restore.onclick=()=>{if(window.DevDenCollab?.isGroupActive?.()||!confirm('Replace current Solo workspace with this snapshot? Save a backup first.'))return;d.close();restoreProject(r.snapshot);navigate(active)};const del=el('button',{},'Delete');del.onclick=()=>{if(confirm('Delete snapshot?')&&tkWrite(key,records.filter(x=>x.id!==r.id)))draw()};row.append(restore,del);list.append(row)}};$('smart-snapshot-save').onclick=()=>{const name=prompt('Snapshot name',state.projectGuide?.name||'Workspace');if(!name?.trim())return;const records=tkRead(key,[]);if(tkWrite(key,[{id:chartId(),name:name.trim(),at:Date.now(),snapshot:projectSnapshot()},...records].slice(0,5)))draw()};draw()}
function smartExportProfiles(){const root=$('ux-section-options');if(!root||$('smart-export-profiles'))return;const box=el('div',{id:'smart-export-profiles',class:'smart-export-profiles'});box.innerHTML='<label>Personal export profile<select id="smart-profile"><option value="">Choose profile</option></select></label><div class="ws-inline"><button id="smart-profile-save">Save profile</button><button id="smart-profile-delete">Delete profile</button></div><small id="smart-duplicate-warning" class="smart-muted"></small>';root.prepend(box);const key='devden-export-profiles-32',draw=()=>{$('smart-profile').replaceChildren(el('option',{value:''},'Choose profile'));for(const p of tkRead(key,[]))$('smart-profile').append(el('option',{value:p.id},p.name))};draw();$('smart-profile-save').onclick=()=>{const name=prompt('Profile name');if(!name?.trim())return;const list=tkRead(key,[]);if(tkWrite(key,[...list,{id:chartId(),name:name.trim(),plan:unifiedExportPlan()}]))draw()};$('smart-profile-delete').onclick=()=>{const id=$('smart-profile').value;if(id&&confirm('Delete export profile?')&&tkWrite(key,tkRead(key,[]).filter(p=>p.id!==id)))draw()};$('smart-profile').onchange=()=>{const p=tkRead(key,[]).find(p=>p.id===$('smart-profile').value);if(p&&ux53BeforeLeave()){state.exportPlan=structuredClone(p.plan);checkpoint();renderUnifiedExport()}};const warn=()=>{if(!root.isConnected||!$('smart-duplicate-warning'))return;const selected=unifiedExportPlan().selected,html=(state.notes?.pages||[]).map(p=>p.html||'').join(' '),dup=[];if(selected.includes('notes')){if(selected.includes('chart')&&/data-lan-ref|data-tk-ref="(?:chart|ipplan)"/.test(html))dup.push('IP-Plan');for(const k of ['physical','logical','matrix','config','verify'])if(selected.includes(k)&&html.includes('data-tk-ref="'+k+'"'))dup.push(k)}$('smart-duplicate-warning').textContent=dup.length?'Possible duplicate content: '+dup.join(', '):''};root.addEventListener('change',warn);warn()}
function smartButton(parent,id,text,run){if(!parent||$(id))return;const b=el('button',{id,type:'button',class:'smart-action'},text);b.onclick=run;parent.append(b);return b}
function smartEnhanceLAN(){if(!$('lan-detail'))return;const toolbar=content.querySelector('.lan-device-toolbar');smartButton(toolbar,'smart-bulk','+ Bulk',()=>smartBulk(lanSelected));for(const row of content.querySelectorAll('[data-entry]')){const cell=row.lastElementChild;if(cell&&!cell.querySelector('.smart-inspect')){const b=el('button',{type:'button',class:'smart-inspect',title:'Device inspector','aria-label':'Device inspector'},'⋯');b.onclick=()=>{const e=chartData().entries.find(x=>x.id===row.dataset.entry);if(e)smartOpenDevice(e.device)};cell.append(b)}}}
function smartEnhance(){smartLayout();desktopEnhance();if(active==='chart')smartEnhanceLAN();if(active==='topology'){const board=$('topo-board');if(board&&!board.smartBound){board.smartBound=true;board.addEventListener('dblclick',e=>{if(e.target.closest('input,textarea,[contenteditable=true]'))return;const n=e.target.closest('[data-device]');const d=chartData().devices.find(x=>x.topoId===n?.dataset.device);if(d){e.preventDefault();smartOpenDevice(d.id)}})}const toolbar=content.querySelector('.topo-edit-menu .topo-menu-panel');smartButton(toolbar,'smart-group-clients',toolkitPrefs().groupClients?'Expand all clients':'Group clients',smartGroupToggle);smartButton(toolbar,'smart-inspect-topo','Inspector',()=>{const d=chartData().devices.find(x=>x.topoId===topoSelected?.id);if(d)smartOpenDevice(d.id);else {const node=topoSelected?.kind==='device'&&topo.devices.find(n=>n.id===topoSelected.id);if(node)smartLinkNode(node);else alert('Select a device first.')}})}if(active==='notes'){const bar=content.querySelector('.word-panel[data-tab=Layout] .word-controls[data-view-tools]');const wrap=$('notes-paper-wrap');if(wrap&&!$('smart-notes-zoom')){const select=el('select',{id:'smart-notes-zoom',title:'Document zoom','aria-label':'Document zoom'});for(const v of [60,75,90,100,110,125,150])select.append(el('option',{value:String(v)},v+'%'));select.value=String(toolkitPrefs().notesZoom||100);const zoom=()=>{const paper=wrap.querySelector('.notes-paper')||$('notes-editor');if(paper)paper.style.zoom=Number(select.value)/100};select.onchange=()=>{setToolkitPrefs({notesZoom:Number(select.value)});zoom()};const statusZoom=content.querySelector('.word35-status-zoom');if(statusZoom)statusZoom.insertBefore(select,statusZoom.lastElementChild);else bar?.append(select);notesWord35PlaceZoom();zoom()}}if(active==='config'&&$('tk-cfg-editor')){const r=tkConfigRecords(tkCfgScope).find(x=>x.id===tkCfgSelection);if(r?.kind==='structured'&&r.deviceId&&tkCfgScope==='project'&&!$('smart-follow-options')){const box=el('div',{id:'smart-follow-options',class:'smart-follow-options'});box.innerHTML=`<label><input type="checkbox" id="smart-follow-domain" ${r.followDomain?'checked':''}> Use project domain</label><label><input type="checkbox" id="smart-follow-ports" ${r.autoPorts?'checked':''}> Auto-link documented interfaces</label>`;$('tk-r-device').closest('label').after(box);const update=()=>{const linked=$('tk-r-device').value,host=$('tk-r-host'),domain=$('tk-r-domain'),follow=$('smart-follow-domain').checked;host.closest('label').hidden=!!linked;domain.closest('label').hidden=follow;const d=chartData().devices.find(x=>x.id===linked),derived=smartEffectivePorts({...r,deviceId:linked,autoPorts:$('smart-follow-ports').checked}).filter(p=>!(r.ports||[]).includes(p));$('smart-linked-summary').textContent=(d?'Hostname: '+d.name+' · ':'')+(follow?'Project domain: '+(state.projectGuide?.domain||'not set'):'')+(derived.length?' · '+derived.length+' derived interface(s): '+derived.map(p=>p.port).join(', '):'');$('tk-r-device').dispatchEvent(new Event('input'))};box.append(el('small',{id:'smart-linked-summary',class:'smart-muted'}));box.querySelectorAll('input').forEach(x=>x.onchange=update);$('tk-r-device').addEventListener('change',update);update()}}if(active==='export')smartExportProfiles();if(active==='workspace')smartButton(content.querySelector('.ws-hero'),'smart-snapshot-button','Snapshots',smartSnapshots);if(active==='settings'){const root=content.querySelector('.tk-settings');if(root&&!$('smart-settings')){const s=el('section',{id:'smart-settings',class:'ws-panel'});s.innerHTML='<h2>Workspace layout</h2><label><input type="checkbox" id="smart-status-pref"> Show status line</label><label>Sidebar width <input id="smart-width-pref" type="range" min="180" max="340" step="10"></label><label><input type="checkbox" id="smart-auto-snapshot"> Automatic local Solo snapshots (up to 5)</label>';root.append(s);$('smart-auto-snapshot').checked=!!toolkitPrefs().autoSnapshots;$('smart-auto-snapshot').onchange=e=>{setToolkitPrefs({autoSnapshots:e.target.checked});smartAutoSnapshot()};$('smart-status-pref').checked=toolkitPrefs().showStatus!==false;$('smart-status-pref').onchange=e=>{setToolkitPrefs({showStatus:e.target.checked});smartApplyLayoutPrefs()};$('smart-width-pref').value=toolkitPrefs().sidebarWidth||220;$('smart-width-pref').oninput=e=>{setToolkitPrefs({sidebarWidth:Number(e.target.value)});smartApplyLayoutPrefs()}}}}
function smartApplyLayoutPrefs(){const p=toolkitPrefs();document.body.style.setProperty('--smart-sidebar-width',(Math.max(180,Math.min(340,Number(p.sidebarWidth)||220)))+'px');document.body.classList.toggle('smart-no-status',p.showStatus===false);if(active==='notes')notesWord35PlaceZoom()}
function smartInit(){const side=$('sidebar'),toggle=$('tk-sidebar-collapse');if(toggle){side.insertBefore(toggle,$('navigation'));const sync=()=>{const closed=side.classList.contains('collapsed');toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M'+(closed?'13 9l3 3-3 3':'16 9l-3 3 3 3')+'"/></svg><span>'+(closed?'Open menu':'Collapse menu')+'</span>';toggle.title=closed?'Open menu':'Collapse menu';toggle.setAttribute('aria-label',toggle.title);toggle.setAttribute('aria-expanded',String(!closed))};const pref=toolkitPrefs().sidebarCollapsed;if(typeof pref==='boolean')side.classList.toggle('collapsed',pref);else if(matchMedia('(max-width:720px)').matches)side.classList.add('collapsed');toggle.onclick=()=>{side.classList.toggle('collapsed');setToolkitPrefs({sidebarCollapsed:side.classList.contains('collapsed')});sync()};new MutationObserver(sync).observe(side,{attributes:true,attributeFilter:['class']});sync()}const draw=el('div',{id:'smart-draw-controls','aria-label':'Drawing controls'});for(const id of ['devden-pencil','devden-sketch-undo','devden-sketch-redo'])if($(id))draw.append($(id));side.append(draw);const status=el('div',{id:'smart-status-line'});status.innerHTML='<span id="smart-save-status"></span><button id="smart-focus-button" title="Ctrl+Shift+F">Focus</button><button id="smart-global-search" title="Search project">⌕</button>';$('sidebar').append(status);$('smart-focus-button').onclick=()=>smartFocus();$('smart-global-search').onclick=smartSearch;const exit=el('button',{id:'smart-focus-exit',title:'Exit focus (Ctrl+Shift+F)'},'Exit focus');exit.onclick=()=>smartFocus(false);document.body.append(exit);const full=el('button',{id:'smart-fullscreen',title:'Toggle browser fullscreen'},'⛶');full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}};status.append(full);document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||document.querySelector('dialog[open]'))return;if(e.key.toLowerCase()==='k'&&!e.shiftKey){e.preventDefault();smartSearch()}else if(e.key.toLowerCase()==='f'&&e.shiftKey&&['notes','topology'].includes(active)){e.preventDefault();smartFocus()}},true);window.addEventListener('devden-state-updated',smartStatus);window.addEventListener('devden-group-status',smartStatus);smartApplyLayoutPrefs();smartStatus();smartEnhance();let pending=false;new MutationObserver(()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;smartEnhance()})}}).observe(content,{childList:true,subtree:true});}
if(window.DevDenStorage)window.addEventListener('devden-boot-ready',smartInit,{once:true});else if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',smartInit,{once:true});else setTimeout(smartInit,0);

let smartGroupingOpen=new Set();
function smartPaintGroups(){const board=$('topo-board');if(!board)return;const enabled=!!toolkitPrefs().groupClients;board.querySelectorAll('.smart-grouped-client').forEach(n=>n.classList.remove('smart-grouped-client'));board.querySelectorAll('.smart-client-group').forEach(n=>n.remove());if(!enabled)return;const c=chartData(),wired=new Set(topo.links.flatMap(l=>[l.a,l.b])),groups=new Map();for(const d of c.devices){if(!['PC','Laptop','Mobile Phone'].includes(d.type)||wired.has(d.topoId))continue;const n=topo.devices.find(n=>n.id===d.topoId);if(!n||n.locked||!n.autoPosition||n.x!==n.autoPosition.x||n.y!==n.autoPosition.y||topoContains('device',n.id))continue;const rows=c.entries.filter(r=>r.device===d.id);if(new Set(rows.map(r=>r.subnet)).size!==1)continue;const sid=rows[0].subnet,key=sid+'|'+d.type;if(smartGroupingOpen.has(key))continue;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({n,d,sid})}for(const [key,rows] of groups){if(rows.length<4)continue;const first=rows[0],s=c.subnets.find(s=>s.id===first.sid),nodes=rows.map(({n})=>board.querySelector(`[data-device="${CSS.escape(n.id)}"]`)).filter(Boolean);if(nodes.length<4)continue;for(const node of nodes)node.classList.add('smart-grouped-client');const b=el('button',{type:'button',class:'smart-client-group',title:rows.map(r=>r.d.name).join(', ')});b.style.left=first.n.x+'px';b.style.top=first.n.y+'px';b.style.setProperty('--lan-color',lanColor(s));b.append(el('strong',{},`${nodes.length} ${first.d.type==='PC'?'PCs':first.d.type==='Laptop'?'laptops':'phones'}`),el('small',{},'Expand · no cables'));b.onpointerdown=e=>e.stopPropagation();b.onclick=e=>{e.stopPropagation();smartGroupingOpen.add(key);smartPaintGroups()};board.append(b)}}
function smartGroupToggle(){const enabled=!toolkitPrefs().groupClients;setToolkitPrefs({groupClients:enabled});smartGroupingOpen.clear();smartPaintGroups();const b=$('smart-group-clients');if(b){b.textContent=enabled?'Expand all clients':'Group clients';b.setAttribute('aria-pressed',String(enabled))}}
function smartLinkNode(node){const lans=lanRegistry();if(!lans.length){alert('Create a LAN in IP-Plan first. Your topology device will be kept.');navigate('chart');return}const zones=topo.zones.filter(z=>z.lanId&&node.x>=z.x&&node.x<=z.x+z.w&&node.y>=z.y&&node.y<=z.y+z.h),target=lans.find(s=>s.id===zones[0]?.lanId)||lans[0];navigate('chart');lanSelected=target.id;lanRenderList();lanRenderDetail();lanEntryEdit(null,target.id);const dlg=$('chart-dialog'),pick=dlg?.querySelector('[name=topoId]');if(!pick)return;pick.value=node.id;pick.dispatchEvent(new Event('change'));const ip=dlg.querySelector('[name=ip]');try{lanCheckIP(ip.value)}catch{ip.value=''};dlg.querySelector('[name=port]')?.setAttribute('placeholder','Optional interface');}
function smartSnapshotKey(){return 'devden-snapshots-32-'+(window.DevDenCollab?.sshStorageKey?.()||'solo')}
let smartSnapshotTimer=0,smartLastAuto=0;
function smartAutoSnapshot(){if(!toolkitPrefs().autoSnapshots||window.DevDenCollab?.isGroupActive?.())return;if(Date.now()-smartLastAuto<600000)return;clearTimeout(smartSnapshotTimer);smartSnapshotTimer=setTimeout(()=>{if(!toolkitPrefs().autoSnapshots||window.DevDenCollab?.isGroupActive?.())return;smartLastAuto=Date.now();const key=smartSnapshotKey(),records=tkRead(key,[]),snapshot=projectSnapshot();tkWrite(key,[{id:chartId(),name:'Automatic snapshot',at:Date.now(),snapshot},...records].slice(0,5))},1200)}
window.addEventListener('devden-state-updated',smartAutoSnapshot);
function desktopCablePath(x1,y1,x2,y2,l){const mid=(x1+x2)/2;return l.orthogonal?`M${x1} ${y1} H${mid} V${y2} H${x2}`:`M${x1} ${y1} L${x2} ${y2}`}
function desktopSelected(){return topoSelection.filter(r=>r.kind!=='link'&&topoItem(r)&&!topoItem(r).locked)}
async function desktopGeometry(mode){const refs=desktopSelected();if(refs.length<(mode.startsWith('distribute')?3:2))return alert('Select '+(mode.startsWith('distribute')?'at least three':'at least two')+' unlocked objects.');const collab=window.DevDenCollab,scope=topo;if(collab?.isGroupActive?.()&&!await collab.acquireMany(refs))return;if(scope!==topo||active!=='topology'){if(collab?.isGroupActive?.())void collab.finishEdits(refs);return}try{if(refs.some(ref=>!topoItem(ref)||topoItem(ref).locked))return;const data=refs.map(ref=>({ref,item:topoItem(ref),b:topoItemBounds(ref)}));topoCheckpoint();const axis=mode.endsWith('X')?'x':'y',edge=axis==='x'?'left':'top',end=axis==='x'?'right':'bottom';if(mode.startsWith('distribute')){data.sort((a,b)=>a.b[axis][0]-b.b[axis][0]);const a=data[0].b[axis][0],z=data.at(-1).b[axis][0];data.forEach((v,i)=>{v.item[axis]+=a+(z-a)*i/(data.length-1)-v.b[axis][0]})}else {const index=mode.startsWith('alignStart')?1:mode.startsWith('alignEnd')?2:0;const anchor=index===1?Math.min(...data.map(x=>x.b[edge])):index===2?Math.max(...data.map(x=>x.b[end])):data.reduce((sum,x)=>sum+x.b[axis][0],0)/data.length;for(const x of data)x.item[axis]+=anchor-x.b[axis][index]}topoSave();topoRefresh()}finally{if(collab?.isGroupActive?.())void collab.finishEdits(refs)}}
async function desktopRouteSelected(){const refs=topoSelection.filter(x=>x.kind==='link'&&!topoItem(x)?.locked);if(!refs.length)return alert('Select a cable first.');const scope=topo,c=window.DevDenCollab;if(c?.isGroupActive?.()&&!await c.acquireMany(refs))return;try{if(scope!==topo||active!=='topology')return;const links=refs.map(topoItem).filter(x=>x&&!x.locked);topoCheckpoint();const on=links.some(l=>!l.orthogonal);for(const l of links)l.orthogonal=on;topoSave();topoRefresh()}finally{if(c?.isGroupActive?.())void c.finishEdits(refs)}}
const desktopTrashKey='devden-recycle-bin-36';
function desktopTrashScope(){return window.DevDenCollab?.isGroupActive?.()?window.DevDenCollab.recycleScope?.()||null:null}
function desktopTrashRecords(){const scope=desktopTrashScope();return scope?(Array.isArray(state.recycleBin)?state.recycleBin.filter(r=>r.group===scope):[]):tkRead(desktopTrashKey,[])}
function desktopTrashWrite(records){const scope=desktopTrashScope();if(scope){state.recycleBin=records.filter(r=>r.group===scope);return true}return tkWrite(desktopTrashKey,records)}
function desktopTrash(kind,payload){const scope=desktopTrashScope();if(window.DevDenCollab?.isGroupActive?.()&&!scope)return false;const list=desktopTrashRecords();const record={id:chartId(),kind,at:Date.now(),project:state.projectGuide?.name||'Workspace',payload,...(scope?{group:scope}:{})};return desktopTrashWrite([record,...list].slice(0,scope?100:20))}
function desktopTrashLAN(id,extras={}){const c=chartData(),lan=c.subnets.find(s=>s.id===id);if(!lan)return false;const entries=c.entries.filter(e=>e.subnet===id),ids=new Set(entries.map(e=>e.device));const safe=structuredClone(lan);delete safe.ssh;safe.sshEntries=[];return desktopTrash('LAN',{lan:safe,entries:structuredClone(entries),devices:structuredClone(c.devices.filter(d=>ids.has(d.id))),zones:structuredClone(topo.zones.filter(z=>z.lanId===id)),...structuredClone(extras)})}
function desktopTrashTopology(refs){const ids=new Set(refs.filter(r=>r.kind==='device').map(r=>r.id));desktopTrash('topology',{objects:refs.filter(r=>r.kind!=='link').map(r=>({kind:r.kind,item:structuredClone(topoItem(r))})),links:structuredClone(topo.links.filter(l=>ids.has(l.a)||ids.has(l.b)||refs.some(r=>r.kind==='link'&&r.id===l.id)))})}
function desktopTrashRestore(r){if((r.group||null)!==desktopTrashScope())throw Error('This item belongs to a different workspace.');const p=r.payload,c=chartData();if(r.kind==='document'){if(notesModel().pages.some(x=>x.id===p.page.id))throw Error('Document already exists.');notesModel().pages.push(structuredClone(p.page))}else if(r.kind==='configuration'){const records=tkConfigRecords('project');if(records.some(x=>x.id===p.record.id))throw Error('Configuration already exists.');state.configLibrary=[...records,structuredClone(p.record)]}else if(r.kind==='assignment'||r.kind==='LAN'){const entries=r.kind==='LAN'?p.entries:[p.entry],devices=r.kind==='LAN'?p.devices:[p.device].filter(Boolean);if(r.kind==='LAN'&&(c.subnets.some(s=>s.id===p.lan.id||s.slot===p.lan.slot)))throw Error('A LAN with this ID or slot already exists.');if(r.kind==='assignment'&&!c.subnets.some(s=>s.id===p.entry.subnet))throw Error('Restore the original LAN first.');if(entries.some(e=>c.entries.some(x=>x.id===e.id||e.ip&&e.ip!=='DHCP'&&x.ip===e.ip)))throw Error('An assignment or IP address is already in use.');if(r.kind==='LAN')c.subnets.push(structuredClone(p.lan));for(const d of devices)if(!c.devices.some(x=>x.id===d.id))c.devices.push(structuredClone(d));for(const e of entries){const fresh=structuredClone(e);if(fresh.connectedTo&&!c.entries.some(x=>x.id===fresh.connectedTo)&&!entries.some(x=>x.id===fresh.connectedTo))fresh.connectedTo='';c.entries.push(fresh)}if(r.kind==='LAN'){for(const z of p.zones||[])if(!topo.zones.some(x=>x.id===z.id))topo.zones.push(structuredClone(z));for(const n of p.removedNodes||[])if(!topo.devices.some(x=>x.id===n.id))topo.devices.push(structuredClone(n));for(const l of p.removedLinks||[])if(!topo.links.some(x=>x.id===l.id)&&topo.devices.some(x=>x.id===l.a)&&topo.devices.some(x=>x.id===l.b))topo.links.push(structuredClone(l));for(const rec of p.removedConfigs||[])if(!tkConfigRecords('project').some(x=>x.id===rec.id))state.configLibrary.push(structuredClone(rec));for(const saved of p.removedPorts||[]){const rec=tkConfigRecords('project').find(x=>x.id===saved.id);if(rec)for(const port of saved.ports)if(!(rec.ports||[]).some(x=>x.id===port.id||tkPortIdentity(x)===tkPortIdentity(port)))(rec.ports||=[]).push(structuredClone(port))}}unifiedSyncTopology()}else if(r.kind==='topology'){if(p.objects.some(x=>topoList(x.kind).some(y=>y.id===x.item.id)))throw Error('One or more objects already exist.');topoCheckpoint();for(const {kind,item} of p.objects){const fresh=structuredClone(item);topoList(kind).push(fresh);if(kind==='device'){const d=c.devices.find(x=>x.id===fresh.autoDeviceId||x.topoId===fresh.id);if(d)delete d.autoTopologyHidden}if(kind==='zone'){const s=c.subnets.find(x=>x.id===fresh.lanId);if(s)delete s.autoTopologyHidden}}for(const l of p.links)if(!topo.links.some(x=>x.id===l.id)&&topo.devices.some(x=>x.id===l.a)&&topo.devices.some(x=>x.id===l.b))topo.links.push(structuredClone(l));unifiedSyncTopology()}else throw Error('Unsupported item');checkpoint();topoSave()}
function desktopRecycle(){const d=tkModal('desktop36-recycle','Recycle bin',`<header class="tk-modal-head"><h2>Recycle bin</h2><button data-tk-close aria-label="Close">×</button></header><p>${desktopTrashScope()?'Shared group recovery. All group editors can restore or permanently delete records. Changes synchronize through Groups.':'Local Solo recovery. Restore into the current workspace only.'} LAN SSH passwords are not retained. Recovery copies can contain project data and CLI secrets.</p><div id="desktop36-trash-list"></div>`);const draw=()=>{const list=d.querySelector('#desktop36-trash-list');list.replaceChildren();const records=desktopTrashRecords();if(!records.length)list.append(el('p',{},'No deleted items.'));for(const r of records){const p=r.payload,name=p.page?.name||p.lan?.name||p.record?.name||p.device?.name||(p.objects?.map(x=>x.item.name||x.kind).join(', '))||r.kind;const row=el('div',{class:'smart-snapshot-row'});row.append(el('span',{},`${name} · ${r.kind} · ${r.project} · ${new Date(r.at).toLocaleString()}`));const restore=el('button',{},'Restore');restore.onclick=()=>{if(!confirm('Restore this item into the current workspace?'))return;try{if(!desktopTrashRecords().some(x=>x.id===r.id))throw Error('This recovery item no longer exists. Reopen the recycle bin.');desktopTrashRestore(r);desktopTrashWrite(desktopTrashRecords().filter(x=>x.id!==r.id));checkpoint();topoSave();d.close();navigate(active)}catch(e){alert(e.message)}};const del=el('button',{},'Delete permanently');del.onclick=()=>{if(confirm('Permanently remove this recovery copy?')&&desktopTrashWrite(desktopTrashRecords().filter(x=>x.id!==r.id))){checkpoint();draw()}};row.append(restore,del);list.append(row)}};draw()}
function desktopEnhance(){if(active==='workspace')smartButton(content.querySelector('.ws-hero'),'desktop36-recycle-button','Recycle bin',desktopRecycle);if(active!=='topology')return;const panel=content.querySelector('.topo-edit-menu .topo-menu-panel'),board=$('topo-board');if(!panel||!board||$('desktop36-snap'))return;const toggle=(id,key,title)=>{const b=smartButton(panel,id,title,()=>{setToolkitPrefs({[key]:!toolkitPrefs()[key]});b.textContent=title+(toolkitPrefs()[key]?' · On':' · Off');b.setAttribute('aria-pressed',String(!!toolkitPrefs()[key]))});b.textContent=title+(toolkitPrefs()[key]?' · On':' · Off');b.setAttribute('aria-pressed',String(!!toolkitPrefs()[key]))};toggle('desktop36-snap','snapGrid','Snap to 20 px grid');toggle('desktop36-ortho','orthogonalCables','New cables: orthogonal');smartButton(panel,'desktop36-route','Toggle selected cable routing',desktopRouteSelected);for(const [id,title,mode] of [['align-left','Align left','alignStartX'],['align-right','Align right','alignEndX'],['align-top','Align top','alignStartY'],['align-bottom','Align bottom','alignEndY'],['align-center','Align centers','alignCenterX'],['align-middle','Align middles','alignCenterY'],['distribute-x','Distribute horizontally','distributeX'],['distribute-y','Distribute vertically','distributeY']])smartButton(panel,'desktop36-'+id,title,()=>desktopGeometry(mode));
 board.addEventListener('contextmenu',e=>{if(e.target.closest('input:not([readonly]),textarea:not([readonly])'))return;e.preventDefault();document.querySelector('.desktop36-topo-context')?.remove();const obj=e.target.closest('[data-device],[data-zone],[data-note],[data-link]');if(obj){const k=['device','zone','note','link'].find(k=>obj.dataset[k]);if(k&&!topoContains(k,obj.dataset[k]))topoSelect(k,obj.dataset[k])}const menu=el('div',{class:'desktop36-topo-context'});const close=()=>{menu.remove();document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',esc,true)};const outside=x=>{if(!menu.contains(x.target))close()};const esc=x=>{if(x.key==='Escape'){x.stopPropagation();close()}};const add=(name,fn)=>{const b=el('button',{type:'button'},name);b.onclick=()=>{close();fn()};menu.append(b)};if(obj?.dataset.device&&topo.devices.find(d=>d.id===obj.dataset.device)?.type!=='Node')add('Quick Edit',()=>lanQuickEdit(obj.dataset.device));if(topoSelection.length){add('Copy',topoCopy);add('Duplicate',()=>{topoCopy();topoPaste()});add('Lock / unlock',topoToggleLock);add('Align left',()=>desktopGeometry('alignStartX'));add('Align top',()=>desktopGeometry('alignStartY'));add('Delete',topoDelete);if(topoSelected?.kind==='link')add('Toggle orthogonal cable',desktopRouteSelected);if(topoSelected?.kind==='device')add('Device inspector',()=>{const d=chartData().devices.find(d=>d.topoId===topoSelected.id);if(d)smartOpenDevice(d.id)})}add('Paste',topoPaste);add('Zoom to fit',topoFitToScreen);document.body.append(menu);menu.style.left=Math.max(4,Math.min(e.clientX,innerWidth-menu.offsetWidth-5))+'px';menu.style.top=Math.max(4,Math.min(e.clientY,innerHeight-menu.offsetHeight-5))+'px';document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',esc,true)});
}
document.addEventListener('keydown',e=>{if(e.defaultPrevented||e.altKey||document.querySelector('dialog[open]'))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(active==='notes')notesCommit();if(active==='chart'&&lanInline&&!lanFinishInline(true))return;checkpoint();topoSave();return}if(e.key==='F2'&&active==='topology'&&!e.target.closest('input:not([readonly]),textarea:not([readonly]),[contenteditable=true]')){const r=topoSelected;if(!r||topoItem(r)?.locked)return;const node=$('topo-board')?.querySelector(`[data-${r.kind}="${CSS.escape(r.id)}"]`),input=node?.querySelector(r.kind==='device'?'.topo-node-name':r.kind==='zone'?'.topo-zone-name':'textarea');if(input){e.preventDefault();input.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))}}});
function desktopAssignmentImpact(id){const count=tkConfigRecords('project').filter(r=>r.ports?.some(p=>p.entryId===id)).length;return count?`${count} linked CLI configuration(s) will need review.`:'Linked documentation will update; existing manual configurations are unchanged.'}
function desktopSubnetImpact(s,cidr){const rows=chartData().entries.filter(e=>e.subnet===s.id),ids=new Set(rows.map(e=>e.id));let outside=0;if(cidr){try{const info=chartSubnetInfo(cidr),start=BigInt(info.net),end=start+BigInt(info.size)-1n;for(const e of rows){const ip=(e.ip||'').split('/')[0];if(!ip||/^dhcp$/i.test(ip))continue;try{const n=info.ipv6?parse6(ip):BigInt(parseIPv4(ip));if(n<start||n>end||(!info.ipv6&&info.prefix<31&&(n===start||n===end)))outside++}catch{outside++}}}catch{return 'Invalid CIDR.'}}const linked=tkConfigRecords('project').filter(r=>r.ports?.some(p=>p.lanId===s.id||ids.has(p.entryId))||r.autoPorts&&rows.some(e=>e.device===r.deviceId)).length;return `${rows.length} IP assignment(s), ${outside} outside the new usable range, ${linked} linked CLI configuration(s). Existing IPs are not renumbered; inherited masks and linked reports update.`}
function desktopConfirmSubnet(s,cidr){return !chartData().entries.some(e=>e.subnet===s.id)||confirm('Change '+s.name+' network?\n'+desktopSubnetImpact(s,cidr))}
function desktopSubnetPreview(dlg,id,old){const input=dlg.querySelector('[name=cidr]'),box=el('p',{class:'smart-muted','aria-live':'polite',hidden:''});input.closest('label').after(box);const draw=()=>{box.hidden=input.value.trim()===old;const s=lanRegistry().find(x=>x.id===id);if(s&&!box.hidden)box.textContent=desktopSubnetImpact(s,input.value.trim())};input.addEventListener('input',draw);draw()}
function lanDeletionPlan50(id,previous=null){const c=chartData(),entries=previous?.entries||c.entries.filter(e=>e.subnet===id),entryIds=new Set(entries.map(e=>e.id)),candidateIds=new Set(entries.map(e=>e.device)),retained=c.entries.filter(e=>e.subnet!==id),deviceIds=new Set(c.devices.filter(d=>candidateIds.has(d.id)&&!retained.some(e=>e.device===d.id)).map(d=>d.id));const linkedIds=new Set([...c.devices.filter(d=>deviceIds.has(d.id)),...(previous?.devices||[]).filter(d=>!c.devices.some(x=>x.id===d.id)&&!retained.some(e=>e.device===d.id))].map(d=>d.topoId).filter(Boolean));for(const d of c.devices)if(!deviceIds.has(d.id))linkedIds.delete(d.topoId);const removedNodes=topo.devices.filter(n=>linkedIds.has(n.id)||deviceIds.has(n.autoDeviceId)),nodeIds=new Set(removedNodes.map(n=>n.id)),removedLinks=topo.links.filter(l=>nodeIds.has(l.a)||nodeIds.has(l.b)),removedConfigs=[],removedPorts=[];for(const r of tkConfigRecords('project')){if(r.deviceId&&deviceIds.has(r.deviceId)){removedConfigs.push(r);continue}const ports=(r.ports||[]).filter(p=>p.lanId===id||entryIds.has(p.entryId));if(ports.length)removedPorts.push({id:r.id,ports})}return {entryIds,deviceIds,nodeIds,removedNodes,removedLinks,removedConfigs,removedPorts}}
function lanApplyDeletion50(id,plan){const c=chartData(),{entryIds,deviceIds,nodeIds,removedConfigs,removedPorts}=plan;const refs=[...plan.removedNodes.map(n=>({kind:'device',id:n.id})),...plan.removedLinks.map(l=>({kind:'link',id:l.id})),...topo.zones.filter(z=>z.lanId===id).map(z=>({kind:'zone',id:z.id}))];if(refs.some(r=>window.DevDenCollab?.canEditRef(r)===false))throw Error('A collaborator is editing an affected topology object.');c.entries=c.entries.filter(e=>e.subnet!==id);for(const row of c.entries)if(entryIds.has(row.connectedTo))row.connectedTo='';c.devices=c.devices.filter(d=>!deviceIds.has(d.id));c.subnets=c.subnets.filter(s=>s.id!==id);topo.zones=topo.zones.filter(z=>z.lanId!==id);topo.devices=topo.devices.filter(n=>!nodeIds.has(n.id));topo.links=topo.links.filter(l=>!nodeIds.has(l.a)&&!nodeIds.has(l.b));state.configLibrary=tkConfigRecords('project').filter(r=>!removedConfigs.some(x=>x.id===r.id)).map(r=>{const drop=removedPorts.find(x=>x.id===r.id);return drop?{...r,ports:(r.ports||[]).filter(p=>!drop.ports.some(x=>x.id===p.id))}:r});if(state.verification)delete state.verification['gateway-'+id];lanSelected=null;lanPersist()}
function lanDelete50(id){const lan=chartData().subnets.find(s=>s.id===id);if(!lan)return;const initial=lanDeletionPlan50(id),summary=`Remove this LAN, its assignments, ${initial.deviceIds.size} exclusive device(s), ${initial.removedLinks.length} cable(s) and linked configuration entries? Devices assigned to other LANs remain. Recover deleted items from Recycle bin.`;patchConfirm('Delete '+lan.name+'?',summary,()=>{try{if(!chartData().subnets.some(s=>s.id===id))return;const plan=lanDeletionPlan50(id);if([...plan.deviceIds].sort().join()!==[...initial.deviceIds].sort().join()||plan.removedLinks.length!==initial.removedLinks.length)throw Error('Project changed. Review the deletion again.');const {removedNodes,removedLinks,removedConfigs,removedPorts}=plan;if(!desktopTrashLAN(id,{removedNodes,removedLinks,removedConfigs,removedPorts}))throw Error('Could not save recovery copy. Nothing deleted.');lanApplyDeletion50(id,plan);navigate('chart')}catch(e){alert(e.message)}})}
function lanLegacyCleanup50(){const c=chartData();return desktopTrashRecords().filter(r=>r.kind==='LAN'&&r.payload?.lan&&!c.subnets.some(s=>s.id===r.payload.lan.id)).map(r=>({record:r,plan:lanDeletionPlan50(r.payload.lan.id,r.payload)})).filter(({plan:p})=>p.deviceIds.size||p.nodeIds.size||p.removedPorts.length||p.removedConfigs.length)}
function lanCleanupReview50(){const candidates=lanLegacyCleanup50();if(!candidates.length)return;patchConfirm('Clean up deleted LANs?',`Remove ${new Set(candidates.flatMap(({plan})=>[...plan.deviceIds])).size} leftover exclusive device(s) and obsolete linked CLI entries from previously deleted LANs. Active LAN assignments are preserved.`,()=>{try{for(const {record,plan} of lanLegacyCleanup50()){const {removedNodes,removedLinks,removedConfigs,removedPorts}=plan;const next=desktopTrashRecords().map(r=>r.id===record.id?{...r,payload:{...r.payload,removedNodes:[...(r.payload.removedNodes||[]),...structuredClone(removedNodes)],removedLinks:[...(r.payload.removedLinks||[]),...structuredClone(removedLinks)],removedConfigs:[...(r.payload.removedConfigs||[]),...structuredClone(removedConfigs)],removedPorts:[...(r.payload.removedPorts||[]),...structuredClone(removedPorts)]}}:r);if(!desktopTrashWrite(next))throw Error('Cannot save recovery data.');lanApplyDeletion50(record.payload.lan.id,plan)}navigate('audit')}catch(e){alert(e.message)}})}

function cfg50Arrange(target,structured){const form=target.querySelector('.ws-form'),actions=target.querySelector('.ws-inline'),preview=$('tk-r-preview');if(!form||!actions||!preview)return;const wrap=el('div',{class:'cfg50-editor-grid'}),fields=el('section',{class:'cfg50-fields'}),out=el('section',{class:'cfg50-output'}),details=el('details',{class:'cfg50-advanced'});details.append(el('summary',{},'Details'));for(const id of ['tk-r-description','tk-r-folder','tk-r-favorite']){const field=$(id)?.closest('label');if(field)details.append(field)}form.append(details);for(const id of ['tk-r-duplicate','tk-r-history','tk-r-transfer','tk-r-delete']){const b=$(id);if(b)details.append(b)}const status=$('tk-r-status'),format=$('tk-r-format').closest('label'),copy=preview.nextElementSibling,notice=copy.nextElementSibling;fields.append(actions,status,form);out.append(el('h3',{},'Generated CLI'),format,preview,copy);if(notice)out.append(notice);wrap.append(fields,out);target.append(wrap)}
function plannerTabs51(){const h=content.querySelector('.tool-title-row');if(!h||$('planner51-tabs'))return;const tabs=el('div',{id:'planner51-tabs',class:'tool-mode-switch',role:'tablist','aria-label':'Subnet planner'});for(const [name,key,on] of [['VLSM','vlsm',active==='vlsm'],['FLSM','flsm',active!=='vlsm']]){const b=el('button',{type:'button',role:'tab','aria-selected':String(on),class:on?'selected':''},name);b.onclick=()=>navigate(key);tabs.append(b)}h.after(tabs)}
function configTabs51(selected){const h=content.querySelector('.tool-title-row');if(!h||$('cli51-tabs'))return;const tabs=el('div',{id:'cli51-tabs',class:'tool-mode-switch',role:'tablist','aria-label':'Configuration Builder'});for(const [name,key,on] of [['CLI Editor','config',selected==='config'],['Configuration Checklist','checklist',selected==='checklist']]){const b=el('button',{type:'button',role:'tab','aria-selected':String(on),class:on?'selected':''},name);b.onclick=()=>navigate(key);tabs.append(b)}h.after(tabs)}
function cli51Gateway(assignments){
 const candidates=new Set();
 for(const e of assignments){const lan=lanRegistry().find(l=>l.id===e.subnet)||{};const raw=lanGateway(e,lan);for(const g of String(raw||'').split(/[,;\s]+/).filter(Boolean)){try{const n=parseIPv4(g),own=parseIPv4(String(e.ip||'').split('/')[0]),prefix=lanPrefix(e,lan).slice(1);if(n===own||!/^\d+$/.test(prefix)||+prefix>32)continue;const c=ipv4cidr(e.ip.split('/')[0]+'/'+prefix);if(n>=c.net&&n<c.net+c.size&&(c.p>=31||n!==c.net&&n!==c.net+c.size-1))candidates.add(g)}catch{}}}
 return candidates.size===1?'ip default-gateway '+[...candidates][0]:candidates.size>1?'! Review default gateway: '+[...candidates].join(', '):'! Set the intended management default gateway (if needed)';
}
function cli51Template(kind,device=null){const isSwitch=kind==='Switch',host=device?.name|| (isSwitch?'SW1':'R1'),domain=/^[a-z0-9][a-z0-9.-]*$/i.test(state.projectGuide?.domain||'')?state.projectGuide.domain:'lab.local';const safeHost=/^[A-Za-z][A-Za-z0-9-]{0,62}$/.test(host)&&!host.endsWith('-')?host:(isSwitch?'SW1':'R1');const lines=['enable','configure terminal','! === Basic configuration ===','hostname '+safeHost,'no ip domain-lookup','service password-encryption','enable secret {{enable.secret}}','banner motd #Authorized access only#','! === SSH / local accounts ===','ip domain-name '+domain,'username admin privilege 15 secret {{admin.secret}}','crypto key generate rsa modulus 2048','ip ssh version 2','! === Console / VTY ===','line console 0',' logging synchronous',' exec-timeout 10 0',' login local',' exit','line vty 0 '+(isSwitch?'15':'4'),' logging synchronous',' exec-timeout 10 0',' login local',' transport input ssh',' exit'];
 const assignments=device?chartData().entries.filter(e=>e.device===device.id&&e.ip&&e.port):[];const ports=[],usedPorts=new Set();for(const e of assignments){const lan=lanRegistry().find(l=>l.id===e.subnet)||{};const port=String(e.port).trim().replace(/^vlan\s+(\d+)$/i,'Vlan$1'),ip=String(e.ip).split('/')[0].replace(/[\r\n\x00-\x1f]/g,' '),prefix=lanPrefix(e,lan);if(!/^[A-Za-z][A-Za-z0-9/.-]*$/.test(port))continue;try{const vlan=port.match(/^vlan(\d+)$/i)?.[1],v6=ip.includes(':');if(isSwitch&&!vlan){ports.push('! Review IP assignment '+port+' '+ip+(prefix||'')+' (use an SVI on a Layer 2 switch)');continue}const sub=port.match(/^(.+)\.(\d+)$/),isSub=!isSwitch&&!!sub;if(isSub&&(v6||String(e.vlan||lan.vlan||sub[2])!==sub[2]))throw Error('Review subinterface VLAN or IPv6');const block=workspaceIOS({hostname:safeHost,port:isSub?sub[1]:port,mode:isSwitch?(v6?'svi6':'svi'):isSub?'subinterface':(v6?'routed6':'routed'),vlan:isSub?String(e.vlan||lan.vlan||sub[2]):vlan,description:e.description||lan.name||'',ip,prefix,enableIPv6:!isSwitch&&v6,shutdown:false,network:lan.cidr||undefined});const key=port.toLowerCase()+'|'+(v6?'6':'4');if(usedPorts.has(key)){ports.push('! Review additional address on '+port+' '+ip+' (not applied automatically)');continue}usedPorts.add(key);ports.push(...block.split('\n').slice(2,-1))}catch{ports.push('! Review IP assignment '+port+' '+ip+(prefix||''))}}
 if(isSwitch){lines.push('! === VLANs ===','vlan 10',' name USERS',' exit','vlan 20',' name SERVERS',' exit','vlan 99',' name MANAGEMENT',' exit','! === Access ports ===','interface range FastEthernet0/1 - 12',' switchport mode access',' switchport access vlan 10',' spanning-tree portfast',' spanning-tree bpduguard enable',' exit','interface range FastEthernet0/13 - 24',' switchport mode access',' switchport access vlan 20',' spanning-tree portfast',' spanning-tree bpduguard enable',' exit','! === Trunk ===','interface GigabitEthernet0/1',' switchport mode trunk',' switchport trunk allowed vlan 10,20,99',' no shutdown',' exit','! === Management ===',...(device?ports.length?ports:['! Set the management SVI address for this device']:['interface vlan 99',' ip address 192.168.99.2 255.255.255.0',' no shutdown',' exit']),(device?cli51Gateway(assignments):'ip default-gateway 192.168.99.1'),'! === Optional: port security (enable only on access ports) ===','! interface FastEthernet0/1','! switchport port-security','! switchport port-security maximum 2','! switchport port-security mac-address sticky','! switchport port-security violation restrict','! exit','! === Optional: EtherChannel (adjust ports) ===','! interface range GigabitEthernet0/1 - 2','! channel-group 1 mode active','! exit','! interface port-channel 1','! switchport mode trunk','! exit');}
 else{lines.push('! === Routed interfaces ===',...(device?ports.length?ports:['! Add the routed interfaces for this device']:['interface GigabitEthernet0/0',' description LAN 1',' ip address 192.168.10.1 255.255.255.0',' no shutdown',' exit','interface GigabitEthernet0/1',' description LAN 2',' ip address 192.168.20.1 255.255.255.0',' no shutdown',' exit']),'! === Optional: IPv6 ===','! ipv6 unicast-routing','! interface GigabitEthernet0/0','! ipv6 address 2001:DB8:ACAD:10::1/64','! exit','! === Optional: static / default route ===','! ip route 192.168.30.0 255.255.255.0 192.168.20.2','! ip route 0.0.0.0 0.0.0.0 192.168.20.2','! ipv6 route ::/0 2001:DB8:ACAD:20::2','! === Optional: router-on-a-stick (remove parent IP first) ===','! interface GigabitEthernet0/0.10','! encapsulation dot1Q 10','! ip address 192.168.10.1 255.255.255.0','! exit','! === Optional: DHCP ===','! ip dhcp excluded-address 192.168.10.1 192.168.10.20','! ip dhcp pool LAN10','! network 192.168.10.0 255.255.255.0','! default-router 192.168.10.1','! dns-server 192.168.10.10','! exit','! === Optional: NAT / PAT ===','! access-list 1 permit 192.168.10.0 0.0.0.255','! interface GigabitEthernet0/0','! ip nat inside','! exit','! interface GigabitEthernet0/1','! ip nat outside','! exit','! ip nat inside source list 1 interface GigabitEthernet0/1 overload','! === Optional: OSPF ===','! router ospf 1','! network 192.168.10.0 0.0.0.255 area 0','! network 192.168.20.0 0.0.0.255 area 0','! exit','! === Optional: named ACL (review direction before applying) ===','! ip access-list standard MANAGEMENT','! permit 192.168.10.0 0.0.0.255','! exit','! line vty 0 4','! access-class MANAGEMENT in','! exit');}
 return [...lines,'! === Save ===','end',...(toolkitPrefs().saveCommand?[toolkitPrefs().saveCommand]:[])].join('\n')+'\n';}
function cli51Color(text){return text.split('\n').map(l=>{if(/^\s*!/.test(l))return '<span class="cli51-comment">'+esc(l)+'</span>';let result=esc(l);result=result.replace(/(\{\{[a-zA-Z0-9_.-]+\}\})/g,'<span class="cli51-variable">$1</span>');return result.replace(/^(\s*)(enable|configure terminal|hostname|interface(?: range)?|line|vlan|router|ip access-list|ip route|ipv6 route|exit|end|write memory|copy running-config startup-config)(?=\s|$)/i,'$1<span class="cli51-keyword">$2</span>')}).join('\n')+'\n'}
var cli51BeforeLeave;
function renderConfig(){title('CONFIGURATION BUILDER');configTabs51('config');content.insertAdjacentHTML('beforeend',`<div class="cli51-toolbar"><label>Template <select id="cli51-kind" aria-label="Template"><option>Router</option><option>Switch</option></select></label><label>Device <select id="cli51-device" aria-label="IP-Plan device"><option value="">Manual</option></select></label><button id="cli51-new">+ New</button><button id="cli51-blank">Blank</button><label>Saved <select id="cli51-saved" aria-label="Saved configurations"></select></label><button id="cli51-open">Open</button><label>Name <input id="cli51-name" aria-label="Configuration name" value="Router configuration"></label><button id="cli51-save">Save</button><button id="cli51-personal">Save as template</button><details class="workspace-menu cli51-more"><summary>More ▾</summary><div><button id="cli51-import">Import CLI / library</button><input id="cli51-file" type="file" accept=".json,.cfg,.txt,.conf" hidden><button id="cli51-history">History</button><button id="cli51-delete">Delete</button></div></details><button id="cli51-find">Find</button><button id="cli51-copy" class="primary">Copy All</button></div><div class="cli51-find" id="cli51-findbar" hidden><input id="cli51-query" placeholder="Find in CLI" aria-label="Find in CLI"><button id="cli51-next">Next</button><button id="cli51-close-find">×</button></div><div class="cli51-editor"><pre id="cli51-numbers" aria-hidden="true"></pre><div class="cli51-code"><pre id="cli51-highlight" aria-hidden="true"></pre><textarea id="cli51-text" aria-label="Editable Cisco CLI" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off"></textarea></div></div><div class="cli51-status"><span id="cli51-count"></span><span id="cli51-status" role="status"></span></div>`);
 const text=$('cli51-text'),name=$('cli51-name'),kind=$('cli51-kind'),dev=$('cli51-device'),saved=$('cli51-saved'),status=$('cli51-status');let current=null,source=null,dirty=false;
 function list(){const prev=saved.value;saved.replaceChildren(el('option',{value:''},'Select configuration'));for(const [scope,label] of [['project','Project'],['global','Personal templates']]){const group=el('optgroup',{label});for(const r of tkConfigRecords(scope))group.append(el('option',{value:scope+':'+r.id},r.name));saved.append(group)}saved.value=current?'project:'+current:prev;if(!saved.value)saved.value=''}
 function devices(){dev.replaceChildren(el('option',{value:''},'Manual'));for(const d of chartData().devices.filter(d=>d.type===kind.value))dev.append(el('option',{value:d.id},d.name))}
 function paint(){const v=text.value; $('cli51-highlight').innerHTML=cli51Color(v);$('cli51-numbers').textContent=v.split('\n').map((_,i)=>i+1).join('\n')+'\n';$('cli51-count').textContent=v.split('\n').length+' lines';$('cli51-highlight').scrollTop=text.scrollTop;$('cli51-highlight').scrollLeft=text.scrollLeft;$('cli51-numbers').scrollTop=text.scrollTop;const vars=tkVariables(v);if(vars.length)status.textContent=vars.length+' placeholder(s) to replace';else status.textContent=dirty?'Unsaved changes':''}
 function open(scope,id){const r=tkConfigRecords(scope).find(x=>x.id===id);if(!r)return;try{const d=chartData().devices.find(d=>d.id===r.deviceId);current=scope==='project'?r.id:null;source=r;kind.value=d?.type==='Switch'||(!d&&/^SW|switch/i.test(r.name))?'Switch':'Router';devices();dev.value=d?.id||'';name.value=r.name;text.value=r.kind==='manual'?r.cli||'':tkConfigOutput(r);dirty=false;tkCfgSelection=current;tkCfgScope='project';list();paint()}catch(e){status.textContent=e.message;alert(e.message)}}
 function persist(){if(!dirty&&current)return true;const n=name.value.trim();if(!n){status.textContent='Enter a name';return false}const records=tkConfigRecords('project'),old=records.find(r=>r.id===current);const r={...(old||{}),id:current||chartId(),name:n,kind:'manual',cli:text.value,deviceId:dev.value||old?.deviceId||'',ports:[],variables:old?.variables||source?.variables||{}};if(old){const prior={...old};delete prior.history;const next={...r};delete next.history;if(JSON.stringify(prior)!==JSON.stringify(next))r.history=[{at:new Date().toISOString(),record:prior},...(old.history||[])].slice(0,8);}if(!tkSaveConfigs('project',[...records.filter(x=>x.id!==r.id),r]))return false;current=r.id;source=r;tkCfgSelection=current;tkCfgScope='project';dirty=false;list();paint();return true}
 function leaveDraft(){return !text.isConnected||!dirty||persist()}
 cli51BeforeLeave=leaveDraft;
 function fresh(blank=false){if(!leaveDraft())return;current=null;source=null;tkCfgSelection=null;const d=chartData().devices.find(x=>x.id===dev.value);name.value=(d?.name||kind.value)+' configuration';text.value=blank?'':cli51Template(kind.value,d);dirty=false;list();paint()}
 list();devices();const existing=tkConfigRecords('project').find(r=>r.id===tkCfgSelection);if(existing)open('project',existing.id);else fresh();
 text.oninput=()=>{dirty=true;paint()};text.onchange=()=>{if(dirty)persist()};text.onscroll=paint;name.oninput=()=>{dirty=true};name.onchange=()=>{if(dirty)persist()};text.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();persist()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();$('cli51-find').click()}else if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();document.execCommand('insertText',false,' ');dirty=true;paint()}};
 kind.onchange=()=>{if(!leaveDraft())return;devices();fresh()};dev.onchange=()=>{if(!leaveDraft())return;const r=tkConfigRecords('project').find(r=>r.deviceId&&r.deviceId===dev.value);if(r)open('project',r.id);else fresh()};$('cli51-new').onclick=()=>fresh();$('cli51-blank').onclick=()=>fresh(true);$('cli51-open').onclick=()=>{const v=saved.value;if(v&&leaveDraft()){const i=v.indexOf(':');open(v.slice(0,i),v.slice(i+1))}};$('cli51-save').onclick=()=>{if(persist())status.textContent='Saved'};$('cli51-copy').onclick=()=>{if(tkVariables(text.value).length&&!confirm('Replace all placeholders before deploying. Copy draft anyway?'))return;copyValue(text.value,$('cli51-copy'))};$('cli51-personal').onclick=()=>{const n=prompt('Template name',name.value);if(n?.trim()&&tkSaveConfigs('global',[...tkConfigRecords('global'),{id:chartId(),name:n.trim(),kind:'manual',cli:text.value,variables:{}}])){list();status.textContent='Template saved'}};$('cli51-import').onclick=()=>$('cli51-file').click();$('cli51-file').onchange=async e=>{const f=e.target.files[0];if(!f||!leaveDraft())return;try{if(f.size>2e6)throw Error('File exceeds 2 MB');const body=await f.text();if(!text.isConnected)return;let records;if(f.name.toLowerCase().endsWith('.json')){const parsed=JSON.parse(body);if(parsed.format!=='devden-cli-v1'||!Array.isArray(parsed.records))throw Error('Invalid CLI library');records=parsed.records.map(tkNormalizeConfig)}else records=[{id:chartId(),name:f.name.replace(/\.[^.]+$/,''),kind:'manual',cli:body}];if(tkSaveConfigs('project',[...tkConfigRecords('project'),...records])&&records.length)open('project',records[0].id)}catch(err){alert(err.message)}e.target.value=''};$('cli51-history').onclick=()=>{if(!leaveDraft())return;const r=tkConfigRecords('project').find(x=>x.id===current);if(!r?.history?.length){status.textContent='No saved revisions';return}tkHistoryDialog(r,value=>{if(tkSaveConfigs('project',tkConfigRecords('project').map(x=>x.id===r.id?value:x)))open('project',r.id)})};$('cli51-delete').onclick=()=>{if(!current)return;if(!confirm('Delete '+name.value+'?'))return;if(tkSaveConfigs('project',tkConfigRecords('project').filter(x=>x.id!==current))){dirty=false;current=null;tkCfgSelection=null;fresh()}};$('cli51-find').onclick=()=>{$('cli51-findbar').hidden=false;$('cli51-query').focus()};$('cli51-close-find').onclick=()=>{$('cli51-findbar').hidden=true;text.focus()};function find(){const q=$('cli51-query').value.toLowerCase();if(!q)return;const s=text.value.toLowerCase();let i=s.indexOf(q,text.selectionEnd);if(i<0)i=s.indexOf(q);if(i<0){status.textContent='No matches';return}text.focus();text.setSelectionRange(i,i+q.length);text.scrollTop=Math.max(0,(text.value.slice(0,i).split('\n').length-3)*20);paint()}$('cli51-next').onclick=find;$('cli51-query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find()}};
}

window.addEventListener('pagehide',()=>{if(active==='config')cli51BeforeLeave?.()});
function vlan52Read(){let p;try{p=JSON.parse(state.fields?.['vlan:plan']||'null')}catch{};return {vlans:Array.isArray(p?.vlans)?p.vlans:[],ports:Array.isArray(p?.ports)?p.ports:[],routing:['none','router','svi'].includes(p?.routing)?p.routing:'none',uplink:String(p?.uplink||'GigabitEthernet0/0')}}
function vlan52Validate(p){const errors=[],ids=new Set(),nets=[],ports=new Set();const int=x=>/^\d+$/.test(String(x))&&Number(x)>=1&&Number(x)<=4094;const iface=x=>/^[A-Za-z][A-Za-z0-9]*(?:\d)(?:[\/.]\d+)*$/.test(String(x));for(const [i,v] of p.vlans.entries()){const id=Number(v.id),label=`VLAN row ${i+1}`;if(!int(v.id)||[1002,1003,1004,1005].includes(id))errors.push(label+': use VLAN 1–4094 (excluding 1002–1005).');if(ids.has(id))errors.push(label+': duplicate VLAN ID.');ids.add(id);if(!/^[A-Za-z0-9_-]{1,32}$/.test(v.name||''))errors.push(label+': use a name of 1–32 letters, digits, underscores or hyphens.');if(v.cidr||v.gateway||p.routing!=='none'){try{const c=ipv4cidr(v.cidr||'');if(c.ip!==c.net||c.p>30)throw Error('Use an IPv4 network address /0–/30');if(nets.some(n=>c.net<n.net+n.size&&n.net<c.net+c.size))errors.push(label+': overlapping subnet.');nets.push(c);if(v.gateway||p.routing!=='none'){const g=parseIPv4(v.gateway||'');if(g<=c.net||g>=c.net+c.size-1)throw Error('Gateway must be a usable address in the subnet')}}catch(e){errors.push(label+': '+e.message)}}}for(const [i,r] of p.ports.entries()){const label=`Port row ${i+1}`,name=String(r.interface||'');if(!iface(name))errors.push(label+': invalid IOS interface name.');if(ports.has(name.toLowerCase()))errors.push(label+': duplicate interface.');ports.add(name.toLowerCase());if(r.mode==='access'){if(!int(r.vlan)||!ids.has(Number(r.vlan)))errors.push(label+': choose a defined access VLAN.')}else if(r.mode==='trunk'){const a=String(r.allowed||'').split(',').map(x=>x.trim());if(!a.length||a.some(x=>!int(x)||!ids.has(+x)))errors.push(label+': allowed VLANs must be comma-separated defined IDs.');if(r.native&&(!int(r.native)||!ids.has(+r.native)||!a.includes(String(+r.native))))errors.push(label+': native VLAN must be defined and allowed.')}else errors.push(label+': invalid mode.')}if(p.routing==='router'&&!iface(p.uplink))errors.push('Invalid router uplink interface.');return errors}
function vlan52CLI(p){const errors=vlan52Validate(p);if(errors.length)throw Error(errors.join('\n'));const sw=['enable','configure terminal'],router=['enable','configure terminal'];for(const v of p.vlans)sw.push('vlan '+Number(v.id),' name '+v.name,' exit');for(const r of p.ports){sw.push('interface '+r.interface,' switchport mode '+r.mode);if(r.mode==='access')sw.push(' switchport access vlan '+Number(r.vlan));else{sw.push(' switchport trunk allowed vlan '+String(r.allowed).split(',').map(x=>Number(x.trim())).join(','));if(r.native)sw.push(' switchport trunk native vlan '+Number(r.native))}sw.push(' no shutdown',' exit')}if(p.routing==='svi')sw.push('ip routing');if(p.routing==='router')router.push('interface '+p.uplink,' no shutdown',' exit');for(const v of p.vlans){if(p.routing==='none')continue;const c=ipv4cidr(v.cidr),line=' ip address '+v.gateway+' '+ip4(c.mask);if(p.routing==='svi')sw.push('interface vlan '+Number(v.id),line,' no shutdown',' exit');else router.push('interface '+p.uplink+'.'+Number(v.id),' encapsulation dot1Q '+Number(v.id),line,' no shutdown',' exit')}sw.push('end','write memory');router.push('end','write memory');return {switch:sw.join('\n'),router:p.routing==='router'?router.join('\n'):''}}
function vlan52Section(part='all'){const p=vlan52Read(),box=el('section');box.append(el('h2',{},'VLAN plan'));if(part!=='ports')box.append(exportTable(['VLAN ID','Name','IPv4 subnet','Gateway'],p.vlans.map(v=>[v.id,v.name,v.cidr,v.gateway])));if(part!=='vlans')box.append(exportTable(['Interface','Mode','Access VLAN','Allowed VLANs','Native VLAN'],p.ports.map(r=>[r.interface,r.mode,r.mode==='access'?r.vlan:'',r.mode==='trunk'?r.allowed:'',r.mode==='trunk'?r.native:''])));return box}
function renderVlan52(){title('VLAN PLANNER','Plan one switch and optional IPv4 inter-VLAN routing. Verify device capabilities before applying CLI.');const p=vlan52Read(),panel=el('section',{class:'ws-panel vlan52'});content.append(panel);const make=(tag,attrs,text)=>el(tag,attrs,text);const row=(values,fields,tbody,remove)=>{const tr=make('tr');for(const [k,label,options] of fields){const td=make('td'),input=make(options?'select':'input',{'aria-label':label});if(options)for(const v of options)input.append(make('option',{value:v},v));input.value=values[k]||'';input.onchange=()=>{values[k]=input.value.trim();save()};td.append(input);tr.append(td)}const td=make('td'),b=make('button',{type:'button'},'Remove');b.onclick=remove;td.append(b);tr.append(td);tbody.append(tr)};const table=(name,rows,fields,blank)=>{panel.append(make('h2',{},name));const wrap=make('div',{class:'table-wrap'}),t=make('table'),head=t.createTHead().insertRow();for(const [,label] of fields)head.append(make('th',{},label));head.append(make('th',{},''));const body=t.createTBody();rows.forEach((v,i)=>row(v,fields,body,()=>{rows.splice(i,1);save();renderVlan52()}));wrap.append(t);panel.append(wrap);const b=make('button',{type:'button'},'+ Add row');b.onclick=()=>{rows.push(blank());save();renderVlan52()};panel.append(b)};table('VLANs',p.vlans,[['id','VLAN ID'],['name','Name'],['cidr','IPv4 CIDR'],['gateway','Gateway']],()=>({id:'',name:'',cidr:'',gateway:''}));const from=make('button',{type:'button'},'Copy LAN from IP-Plan');from.onclick=()=>{const lans=lanRegistry();if(!lans.length)return alert('No LANs in IP-Plan.');const d=chartDialog('Copy LAN to VLAN',`<label>LAN<select name="lan">${lans.map(l=>`<option value="${esc(l.id)}">${esc(l.name)} · ${esc(l.cidr)}</option>`).join('')}</select></label><label>VLAN ID<input name="id" type="number" min="1" max="4094" required></label>`,f=>{const l=lanRegistry().find(x=>x.id===f.get('lan'));if(!l)throw Error('LAN removed');p.vlans.push({id:String(f.get('id')),name:String(l.name).replace(/[^\w-]/g,'_').slice(0,32),cidr:l.cidr||'',gateway:l.gateway||''});save()});d.addEventListener('close',()=>{if(active==='vlan')renderVlan52()},{once:true})};panel.append(from);table('Switch ports',p.ports,[['interface','Interface'],['mode','Mode',['access','trunk']],['vlan','Access VLAN'],['allowed','Allowed VLANs (comma-separated)'],['native','Native VLAN (optional)']],()=>({interface:'',mode:'access',vlan:'',allowed:'',native:''}));const routing=make('select',{'aria-label':'Inter-VLAN routing'});for(const [v,n] of [['none','None'],['router','Router-on-a-stick'],['svi','Layer 3 switch (SVI)']])routing.append(make('option',{value:v},n));routing.value=p.routing;const uplink=make('input',{'aria-label':'Router uplink'});uplink.value=p.uplink;const l=make('label',{},'Inter-VLAN routing'),u=make('label',{},'Router uplink (router-on-a-stick)');l.append(routing);u.append(uplink);panel.append(l,u,make('p',{class:'ws-muted'},'For router-on-a-stick, configure the connected switch port as a trunk. The generated router subinterfaces use tagged frames; leave native VLAN unset or use an unused native VLAN.'));const status=make('pre',{role:'status',class:'vlan52-status'}),sw=make('pre',{class:'ws-code'}),rt=make('pre',{class:'ws-code'}),copy=make('button',{type:'button'},'Copy switch CLI'),copyRt=make('button',{type:'button'},'Copy router CLI'),saveSw=make('button',{type:'button'},'Save switch CLI to project'),saveRt=make('button',{type:'button'},'Save router CLI to project');panel.append(status,make('h2',{},'Switch CLI'),copy,saveSw,sw,make('h2',{},'Router CLI'),copyRt,saveRt,rt);routing.onchange=()=>{p.routing=routing.value;save()};uplink.onchange=()=>{p.uplink=uplink.value.trim();save()};copy.onclick=()=>navigator.clipboard.writeText(sw.textContent).catch(()=>alert('Copy manually from the preview.'));copyRt.onclick=()=>navigator.clipboard.writeText(rt.textContent).catch(()=>alert('Copy manually from the preview.'));function storeCLI(kind){const cli=vlan52CLI(p)[kind];if(!cli||!p.vlans.length)return;const n=prompt('Save as a new project CLI configuration',kind==='switch'?'VLAN switch configuration':'VLAN router configuration');if(!n?.trim())return;if(tkSaveConfigs('project',[...tkConfigRecords('project'),{id:chartId(),name:n.trim().slice(0,100),kind:'manual',cli,variables:{}}]))alert('Saved as a new configuration. Existing configurations were not replaced.')}saveSw.onclick=()=>storeCLI('switch');saveRt.onclick=()=>storeCLI('router');function draw(){const errors=vlan52Validate(p);status.textContent=errors.length?errors.join('\n'):'No validation errors. Review against your topology.';status.classList.toggle('error',!!errors.length);copy.disabled=!!errors.length||!p.vlans.length;copyRt.disabled=!!errors.length||p.routing!=='router'||!p.vlans.length;saveSw.disabled=copy.disabled;saveRt.disabled=copyRt.disabled;let cli={switch:'',router:''};if(!errors.length&&p.vlans.length)cli=vlan52CLI(p);sw.textContent=cli.switch;rt.textContent=cli.router;u.hidden=p.routing!=='router'}function save(){state.fields['vlan:plan']=JSON.stringify(p);checkpoint();draw()}draw()}
let ux53Active=null,ux53FreshPreview=false,ux53PreferFreshOnce=false;
function ux53ReportDraft(plan){return ux53IsDoc(plan.format)&&!ux53FreshPreview?(ux53Active?.frame.isConnected&&ux53Active.unsaved()||ux53DraftRead()):null}
function ux53SourceControls(plan){
 const draft=ux53DraftRead(),row=$('ux53-source-row'),select=$('ux53-source');
 if(!row||!select)return;
 row.hidden=!draft||!ux53IsDoc(plan.format);
 select.value=ux53FreshPreview?'current':'draft';
 $('ux-credentials').disabled=!!draft&&!ux53FreshPreview&&ux53IsDoc(plan.format);
}
function ux53BeforeLeave(){if(!ux53Active||!ux53Active.frame.isConnected)return true;return ux53Active.flush()}
function ux53IsDoc(format){return ['pdf','word','html','onenote','zip'].includes(format)}
function ux53DraftKey(){const group=window.DevDenCollab?.sshStorageKey?.();return group?toolkitStorageKey(group+'-export-draft-v1'):null}
function ux53DraftRead(){try{const key=ux53DraftKey(),value=key?JSON.parse(toolkitStore.getItem(key)||'null'):state.exportDraft;return value&&typeof value.html==='string'?value:null}catch{return null}}
function ux53DraftWrite(draft){const key=ux53DraftKey();try{if(key){if(draft)toolkitStore.setItem(key,JSON.stringify(draft));else toolkitStore.removeItem(key);return true}const previous=state.exportDraft;if(draft)state.exportDraft=draft;else delete state.exportDraft;if(checkpoint()===false){if(previous)state.exportDraft=previous;else delete state.exportDraft;return false}return true}catch(e){storageWarning('export draft',e);return false}}
function ux53Clean(html){const root=el('div');root.innerHTML=notesSanitize(html);root.querySelectorAll('base').forEach(n=>n.remove());for(const n of root.querySelectorAll('[contenteditable],[draggable],[data-ux53-drop],[data-tk-ref],[data-tk-id],[data-lan-ref]')){for(const k of ['contenteditable','draggable','data-ux53-drop','data-tk-ref','data-tk-id','data-lan-ref'])n.removeAttribute(k)}for(const a of root.querySelectorAll('a[href]')){const href=a.getAttribute('href')||'';if(!/^(?:#|https?:\/\/|mailto:)/i.test(href.trim()))a.removeAttribute('href')}return root.innerHTML}
function ux53TOC(pages){const tocs=[...pages.querySelectorAll('section.report-toc')];if(!tocs.length)return;const headings=[...pages.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(h=>!h.closest('.report-toc,.report-cover,.notes-cover-template')&&h.textContent.trim());const used=new Set([...pages.querySelectorAll('[id]')].filter(n=>!headings.includes(n)).map(n=>n.id));for(const [i,h] of headings.entries()){let id=h.id||'ux53-heading-'+(i+1);while(used.has(id))id+='-h';h.id=id;used.add(id)}for(const toc of tocs){const ol=toc.querySelector('ol')||toc.appendChild(el('ol'));ol.replaceChildren(...headings.map(h=>{const li=el('li');li.style.marginLeft=(Math.max(0,+h.tagName.slice(1)-1)*12)+'px';li.append(el('a',{href:'#'+h.id},h.textContent));return li}))}}
function unifiedReport(plan,include=false){const draft=ux53ReportDraft(plan);if(!draft)return unifiedReportBase(plan,include);const pages=el('div',{id:'notes-print-pages'});pages.innerHTML=ux53Clean(draft.html);if(draft.wordSingle&&(state.notes?.pages||[]).some(p=>p.id===draft.wordSingle))pages.dataset.wordSingle=draft.wordSingle;ux53TOC(pages);return {pages,title:draft.title||plan.title||state.projectGuide?.name||'Network documentation'}}
function ux53Editor(plan,getInclude,redraw){const frame=$('ux-preview'),tools=$('ux53-tools'),status=$('ux53-status'),format=$('ux53-format');let doc=null,body=null,last='',selection=null,selected=null,marker=null,move=null,undo=[],redo=[],lastTime=0,lastType='',draftMeta=null,changed=false,pendingDraft=null;
const message=t=>{if(status.isConnected)status.textContent=t};const maxHistory=()=>{while(undo.length>40||undo.length>1&&undo.reduce((sum,x)=>sum+x.length,0)>8e6)undo.shift()};
function clearMarker(){if(marker)marker.removeAttribute('data-ux53-drop');marker=null}
function cleanBody(){clearMarker();return body?ux53Clean(body.innerHTML):''}
function updateStatus(){const draft=ux53DraftRead();message(draft?(window.DevDenStorage?.status()==='error'?'Draft save failed · export a copy':window.DevDenStorage?.status()==='pending'?'Saving draft locally…':'Draft saved · selection changes apply when reset'):'Edit or drop a block to start a separate draft');ux53SourceControls(plan);$('ux53-reset').disabled=!draft}
function persist(html,type='command',history=true){if(!body||!frame.isConnected)return true;if(html===last&&ux53DraftRead()&&!changed)return true;if(body&&!doc.getSelection()?.anchorNode?.parentElement?.closest('.report-toc')&&body.querySelector('.report-toc')){ux53TOC(body);html=cleanBody()}const now=Date.now();if(history&&html!==last){if(type==='command'||type!==lastType||now-lastTime>650||redo.length)undo.push(last);maxHistory();redo=[]}lastTime=now;lastType=type;const draft={html,title:draftMeta?.title||plan.title||state.projectGuide?.name||'Network documentation',wordSingle:draftMeta?.wordSingle||'',containsRaw:!!(draftMeta?.containsRaw||getInclude())};pendingDraft=draft;if(!ux53DraftWrite(draft)){message('Draft NOT saved · export a copy before closing, or reset the draft');$('ux53-reset').disabled=false;changed=true;return false}pendingDraft=null;last=html;draftMeta=draft;changed=false;updateStatus();return true}
function flush(){return !body||!changed||persist(cleanBody(),'command')}
function undoStep(forward=false){if(!body||!flush())return;const from=forward?redo:undo,to=forward?undo:redo;if(!from.length)return;const html=from.pop(),old=last,scroll=doc.scrollingElement?.scrollTop||0;to.push(old);body.innerHTML=html;selected=null;selection=null;changed=true;persist(html,'command',false);doc.scrollingElement.scrollTop=scroll;body.focus({preventScroll:true})}
const selector='h1,h2,h3,h4,h5,h6,p,pre,table,figure,img,ul,ol,blockquote,hr,section';
function blockFor(node){const e=node?.nodeType===1?node:node?.parentElement;if(!e||!body?.contains(e))return null;const b=e.closest('table,figure')||e.closest(selector);return b&&body.contains(b)?b:null}
function capture(){const sel=doc?.getSelection();if(sel?.rangeCount&&body.contains(sel.anchorNode)&&body.contains(sel.focusNode)){selection=sel.getRangeAt(0).cloneRange();selected=blockFor(sel.anchorNode)}}
function restore(){body.focus({preventScroll:true});const sel=doc.getSelection();if(selection&&body.contains(selection.commonAncestorContainer)){sel.removeAllRanges();sel.addRange(selection)}else{const range=doc.createRange();range.selectNodeContents(body);range.collapse(false);sel.removeAllRanges();sel.addRange(range)}return sel}
function targetAt(e){let target=blockFor(e.target);if(target?.tagName==='SECTION'&&target.querySelector('.notes-print-body'))target=target.querySelector('.notes-print-body').lastElementChild||target;return target}
function insertNode(node,e){const target=targetAt(e);if(!target||target===node||node.contains(target)){if(!target)body.append(node);return}const rect=target.getBoundingClientRect();if(e.clientY<rect.top+rect.height/2)target.before(node);else target.after(node)}
function makeBlock(key){if(!unifiedExportItems().some(([k])=>k===key))return null;let source;if(['notes','cover','toc'].includes(key)){const copy={...plan,order:[key],selected:[key]};source=unifiedReportBase(copy,getInclude()).pages}else source=unifiedSection(key,getInclude());if(!source)return null;const wrapper=doc.createElement('div');wrapper.innerHTML=ux53Clean(['notes','cover','toc'].includes(key)?source.innerHTML:source.outerHTML);if(!wrapper.firstElementChild)return null;return wrapper}
function drop(e){const data=e.dataTransfer?.getData('application/x-devden-export53');if(!data)return;e.preventDefault();e.stopPropagation();clearMarker();try{const item=JSON.parse(data);const node=item.move?move:makeBlock(item.key);if(!node)return;insertNode(node,e);move=null;selected=node;changed=true;persist(cleanBody());}catch(err){message(err.message)}}
function addAtCaret(html){restore();doc.execCommand('insertHTML',false,html);changed=true;persist(cleanBody());capture()}
function bind(){doc=frame.contentDocument;body=doc?.body;if(!body||!ux53IsDoc(plan.format)||ux53FreshPreview){body=null;return}const stored=ux53DraftRead();draftMeta=stored||{wordSingle:plan.noteId&&plan.selected.length===1&&plan.selected[0]==='notes'?plan.noteId:'',title:plan.title||state.projectGuide?.name,containsRaw:getInclude()};body.innerHTML=ux53Clean(body.innerHTML)||'<p><br></p>';body.contentEditable='true';body.spellcheck=!!toolkitPrefs().spellcheck;body.lang=toolkitPrefs().spellcheckLanguage||'en';body.setAttribute('role','textbox');body.setAttribute('aria-label','Export document');body.setAttribute('aria-multiline','true');const css=doc.createElement('style');css.textContent='[data-ux53-drop="before"]{outline:0;box-shadow:0 -3px 0 #487d79!important}[data-ux53-drop="after"]{outline:0;box-shadow:0 3px 0 #487d79!important}body[contenteditable=true]:focus{outline:none}img{max-width:100%;height:auto}hr.report-break{border:0;border-top:2px dashed #8293a5;break-after:page;page-break-after:always}';doc.head.append(css);last=cleanBody();changed=false;selected=null;selection=null;updateStatus();doc.addEventListener('selectionchange',capture);body.addEventListener('click',e=>{selected=blockFor(e.target)||selected;if(e.target.closest('a'))e.preventDefault()});body.addEventListener('input',e=>{changed=true;persist(cleanBody(),e.inputType||'command');capture()});body.addEventListener('beforeinput',e=>{if(e.inputType==='historyUndo'||e.inputType==='historyRedo'){e.preventDefault();undoStep(e.inputType==='historyRedo')}});body.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();undoStep(e.key.toLowerCase()==='y'||e.shiftKey)}else if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();addAtCaret('<hr class="report-break"><p><br></p>')}});body.addEventListener('paste',e=>{e.preventDefault();const html=e.clipboardData?.getData('text/html'),text=e.clipboardData?.getData('text/plain')||'';if(html)addAtCaret(ux53Clean(html));else if(/(^|\n)\s*(```|~~~)/.test(text))addAtCaret(notes52Markdown(text));else{restore();doc.execCommand('insertText',false,text);changed=true;persist(cleanBody())}});body.addEventListener('dragover',e=>{if(!Array.from(e.dataTransfer?.types||[]).includes('application/x-devden-export53'))return;e.preventDefault();e.dataTransfer.dropEffect=move?'move':'copy';clearMarker();marker=targetAt(e);if(marker){const r=marker.getBoundingClientRect();marker.dataset.ux53Drop=e.clientY<r.top+r.height/2?'before':'after'}});body.addEventListener('dragleave',e=>{if(!body.contains(e.relatedTarget))clearMarker()});body.addEventListener('drop',drop);}
frame.addEventListener('load',()=>{if(frame.isConnected&&ux53IsDoc(plan.format))bind()});
function beforePreview(){if(!flush())return false;if(!ux53DraftRead())ux53FreshPreview=false;ux53SourceControls(plan);const edit=ux53IsDoc(plan.format)&&!ux53FreshPreview;tools.hidden=!edit;doc=null;body=null;selection=null;selected=null;move=null;marker=null;changed=false;return true;}
for(const b of tools.querySelectorAll('[data-cmd]')){b.onmousedown=e=>e.preventDefault();b.onclick=()=>{if(!body)return;const cmd=b.dataset.cmd;if(cmd==='undo'||cmd==='redo')return undoStep(cmd==='redo');if(cmd==='break')return addAtCaret('<hr class="report-break"><p><br></p>');if(cmd==='image'){const img=selected?.matches('img')?selected:selected?.querySelector('img');if(!img)return message('Select an image first');const value=prompt('Image width in percent (10–100)',String(parseInt(img.style.width)||100));if(value===null)return;const w=Number(value);if(!Number.isFinite(w)||w<10||w>100)return message('Choose a width between 10 and 100');img.style.width=w+'%';img.style.height='auto'}else if(cmd==='row-add'||cmd==='row-delete'){const table=selected?.closest('table');if(!table)return message('Click a table cell first');const cell=(selection?.startContainer?.nodeType===1?selection.startContainer:selection?.startContainer?.parentElement)?.closest?.('td,th')||table.querySelector('td,th'),row=cell?.closest('tr');if(cmd==='row-add'){const section=row?.parentElement||table.tBodies[0]||table.createTBody(),index=row?row.sectionRowIndex+1:-1,newRow=section.insertRow(index),count=row?[...row.cells].reduce((n,c)=>n+(c.colSpan||1),0):1;for(let i=0;i<count;i++)newRow.insertCell().append(doc.createElement('br'))}else if(row){if(!confirm('Remove this row from the draft?'))return;row.remove()}}else if(cmd==='move-up'||cmd==='move-down'){if(!selected||!body.contains(selected))return message('Select a block first');const other=cmd==='move-up'?selected.previousElementSibling:selected.nextElementSibling;if(!other)return;cmd==='move-up'?other.before(selected):other.after(selected)}else{restore();doc.execCommand(cmd,false)}changed=true;persist(cleanBody());capture()}}
format.onchange=()=>{if(!body)return;restore();doc.execCommand('formatBlock',false,format.value);changed=true;persist(cleanBody());capture()};$('ux53-move').ondragstart=e=>{if(!selected||!body?.contains(selected)){e.preventDefault();return message('Select a document block first')}move=selected;e.dataTransfer.setData('application/x-devden-export53',JSON.stringify({move:true}));e.dataTransfer.effectAllowed='move'};$('ux53-move').ondragend=()=>{move=null;clearMarker()};$('ux53-reset').onclick=()=>{if(!ux53DraftRead()&&!pendingDraft)return;if(!confirm('Discard this export draft and rebuild from the selected sections? Your original Notes and networking data will not change.'))return;if(!ux53DraftWrite(null))return;ux53FreshPreview=false;changed=false;pendingDraft=null;body=null;undo=[];redo=[];redraw()};window.addEventListener('devden-storage-status',()=>{if(frame.isConnected&&body)updateStatus()});const api={frame,beforePreview,flush,unsaved:()=>pendingDraft};ux53Active=api;return api;}

// Flush any live export draft before a tab becomes hidden or closes.
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active==='export')ux53BeforeLeave()});
window.addEventListener('beforeunload',e=>{if(active==='export')ux53BeforeLeave();window.DevDenStorage?.guardUnload(e)});
