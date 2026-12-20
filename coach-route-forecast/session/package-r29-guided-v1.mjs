import {parseGPX,MAX_BYTES,metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {KNOWN_ARCHIVE} from '../../coach-map-review/view.mjs';
import {buildIndex,match} from '../../coach-route-road-review/view.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export const sha=async input=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',input))].map(x=>x.toString(16).padStart(2,'0')).join('');
const jsonHash=x=>sha(new TextEncoder().encode(JSON.stringify(x)));
const guard=()=>({activationAuthorized:false,navigationAuthorized:false,trainingValidated:false,roadValidated:false,voiceAllowed:false,cadenceTarget:null});
export function normalize(item){
 ck(item?.type==='trace'&&Array.isArray(item.segments)&&item.segments.length===1&&item.segments[0].length>=2&&item.segments[0].length<=100000,'TRACE');
 const pts=item.segments[0].map(p=>{ck(finite(p.lat)&&finite(p.lon)&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180&&(p.ele===null||finite(p.ele)),'COORDONNEES');return {lat:p.lat,lon:p.lon,ele:p.ele}});
 let d=0;for(let i=1;i<pts.length;i++){const gap=metres(pts[i-1],pts[i]);ck(finite(gap)&&gap<=250,'LACUNE');d+=gap}
 ck(d>=1000,'DISTANCE');return {type:'trace',segments:[pts]};
}
export async function makePackage({item,source,original=null,originalDigest=null,traceIndex=null,cacheRevision,mapDigest}){
 ck(['generated','imported'].includes(source)&&typeof cacheRevision==='string'&&/^cyclocoach-session-r29-v2-[a-f0-9]{16}$/.test(cacheRevision)&&mapDigest===KNOWN_ARCHIVE,'REVISION');
 const trace=normalize(item),traceDigest=await jsonHash(trace);
 if(source==='imported'){
  ck(original instanceof Blob&&original.size>0&&original.size<=MAX_BYTES&&hash(originalDigest)&&Number.isSafeInteger(traceIndex)&&traceIndex>=0,'ORIGINAL');
  const bytes=new Uint8Array(await original.arrayBuffer());ck(await sha(bytes)===originalDigest,'ORIGINAL-EMPREINTE');
  const selected=parseGPX(bytes).items[traceIndex];ck(selected&&await jsonHash(normalize(selected))===traceDigest,'ORIGINAL-TRACE');
 }else ck(original===null&&originalDigest===null&&traceIndex===null,'ORIGINAL');
 const meta={schema:'CCAI-R29-guided-prepared-v1',source,mapDigest,cacheRevision,traceDigest,originalDigest,traceIndex};
 const id=await jsonHash(meta);return {id,meta,trace,original};
}
export async function verifyPackage(record,cacheRevision){
 ck(record&&hash(record.id)&&record.meta?.schema==='CCAI-R29-guided-prepared-v1'&&record.meta.cacheRevision===cacheRevision,'REVISION');
 const rebuilt=await makePackage({item:record.trace,source:record.meta.source,original:record.original,originalDigest:record.meta.originalDigest,traceIndex:record.meta.traceIndex,cacheRevision,mapDigest:record.meta.mapDigest});
 ck(rebuilt.id===record.id&&rebuilt.meta.traceDigest===record.meta.traceDigest&&JSON.stringify(rebuilt.meta)===JSON.stringify(record.meta),'EMPREINTE');
 return rebuilt;
}
export async function verifySession(record,cacheRevision,map){
 const x=await verifyPackage(record,cacheRevision);
 ck(map?.status==='VERIFIED'&&map.view?.knownArchive===true&&map.view.directedEdges===map.graph?.edges?.length,'CARTE');
 const r=match(buildIndex(map.graph),x.trace);
 ck(r.continuous===true&&r.limited===false,'CORRESPONDANCE');
 const pts=x.trace.segments[0],distanceM=pts.reduce((s,p,i)=>i?s+metres(pts[i-1],p):0,0);
 return {record:x,source:x.meta.source,points:pts.length,distanceM,closed:metres(pts[0],pts.at(-1))<=30,road:r,...guard()};
}
