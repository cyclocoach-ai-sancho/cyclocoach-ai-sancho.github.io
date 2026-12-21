// Reuse prepared R29A5 records without writing/rebinding them to a new cache.
import {DB,read} from '../storage-r29-multi-v1.mjs';
import {verifySession,normalize} from '../package-r29-multi-v1.mjs';
import {mapStore} from '../../../coach-map-storage/storage.mjs';
import {buildIndex} from '../../../coach-route-road-review/view.mjs';
import {parseGPX,metres} from '../../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),revision=x=>typeof x==='string'&&/^cyclocoach-session-r29-v4-[a-f0-9]{16}$/.test(x);
async function openExisting(idb){
 const dbs=await idb.databases();if(!dbs.some(x=>x.name===DB))return null;
 ck(dbs.find(x=>x.name===DB).version===1,'BASE-VERSION');
 return new Promise((ok,no)=>{const r=idb.open(DB);r.onupgradeneeded=()=>{r.transaction.abort();no(Error('BASE-DISPARUE'))};r.onblocked=()=>no(Error('BASE-OCCUPEE'));r.onerror=()=>no(Error('BASE-LECTURE'));r.onsuccess=()=>{const d=r.result;if(d.version!==1||[...d.objectStoreNames].join(',')!=='sessions'){d.close();no(Error('BASE-SCHEMA'))}else ok(d)}});
}
export function candidateLabel(r){
 ck(hash(r?.id)&&revision(r.meta?.cacheRevision)&&['generated','imported'].includes(r.meta.source),'SESSION');
 const trace=normalize(r.trace),pts=trace.segments[0],distanceM=pts.reduce((s,p,i)=>i?s+metres(pts[i-1],p):0,0);
 return {id:r.id,revision:r.meta.cacheRevision,source:r.meta.source,points:pts.length,distanceM,verified:false};
}
export async function listPrepared({explicit=false,idb=globalThis.indexedDB}={}){
 ck(explicit===true&&typeof idb?.databases==='function','CONSENTEMENT');const db=await openExisting(idb);if(!db)return [];
 try{return await new Promise((ok,no)=>{const t=db.transaction('sessions','readonly'),q=t.objectStore('sessions').openCursor(),rows=[];let n=0,failure=null;t.oncomplete=()=>ok(rows);t.onabort=()=>no(failure??Error('SESSION-LECTURE'));q.onsuccess=()=>{const c=q.result;if(!c)return;try{ck(++n<=6,'INVENTAIRE');const x=candidateLabel(c.value);ck(x.id===c.primaryKey,'SESSION-CLE');rows.push(x);c.continue()}catch(e){failure=e;t.abort()}}})}finally{db.close()}
}
export async function loadPrepared(ref,{explicit=false,readMap=()=>mapStore.readGraph()}={}){
 ck(explicit===true&&hash(ref?.id)&&revision(ref.revision),'CONSENTEMENT');const record=await read(ref.id,ref.revision);ck(record,'SESSION-ABSENTE');
 const map=await readMap(),v=await verifySession(record,ref.revision,map);
 ck(v.record.id===ref.id&&v.activationAuthorized===false&&v.navigationAuthorized===false&&v.cadenceTarget===null,'SESSION');
 return {trace:v.record.trace,index:buildIndex(map.graph),source:v.source,points:v.points,distanceM:v.distanceM,closed:v.closed,verified:true,sourceRevision:'R29A5',navigationAuthorized:false};
}
// Decimal form (including tiny non-exponential values) roundtrips JS numeric coordinates.
function decimal(n){
 ck(Number.isFinite(n),'GPX');const s=String(n);if(!/[eE]/.test(s))return s;const [m,e]=s.split('e'),sign=m.startsWith('-')?'-':'',digits=m.replace('-','').replace('.',''),dot=(m.replace('-','').split('.')[0].length)+Number(e);
 return sign+(dot<=0?'0.'+'0'.repeat(-dot)+digits:dot>=digits.length?digits+'0'.repeat(dot-digits.length):digits.slice(0,dot)+'.'+digits.slice(dot));
}
export function makeSelectedGPX(trace){
 const normalized=normalize(trace),pts=normalized.segments[0],body=pts.map(p=>'<trkpt lat="'+decimal(p.lat)+'" lon="'+decimal(p.lon)+'">'+(p.ele===null?'':'<ele>'+decimal(p.ele)+'</ele>')+'</trkpt>').join('');
 const text='<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="CycloCoach AI" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>CycloCoach AI - trace de controle</name><trkseg>'+body+'</trkseg></trk></gpx>';
 const bytes=new TextEncoder().encode(text),parsed=parseGPX(bytes);ck(parsed.items.length===1&&JSON.stringify(normalize(parsed.items[0]))===JSON.stringify(normalized),'GPX-RELECTURE');
 return new Blob([bytes],{type:'application/gpx+xml'});
}
