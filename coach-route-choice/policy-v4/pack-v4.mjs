// Versioned, digest-checked V4 map pack. No silent relabeling or migration of V3 packs.
import {PROFILE} from './road-policy-v4.mjs';
import {validBox} from '../legacy/package.mjs';
import {fractionInBoxes} from '../../coach-route-road-review/source-coverage-v1.mjs';
import {buildSourceRoadGraph} from './source-graph-v4.mjs';
export const SCHEMA='cyclocoach-map-pack-v4-v1',DEFAULT_MAX_PACK_BYTES=16*1024*1024;
const ck=(b,m)=>{if(!b)throw Error(m)},enc=new TextEncoder(),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),int=x=>Number.isSafeInteger(x)&&x>0;
const keys=(x,allowed)=>obj(x)&&Object.keys(x).length===allowed.length&&allowed.every(k=>Object.hasOwn(x,k));
const tags=t=>obj(t)&&Object.entries(t).every(([k,v])=>k.length>0&&k.length<=256&&typeof v==='string'&&v.length<=4096);
const idOK=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$/.test(x);
const snapshotOK=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x.replace('Z','.000Z');
const guard=()=>({sourceAuthenticityProven:false,sourceClosureProven:false,networkCompletenessProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
export function canonicalV4(x){return Array.isArray(x)?'['+x.map(canonicalV4).join(',')+']':obj(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonicalV4(x[k])).join(',')+'}':JSON.stringify(x)}
export async function digestText(raw){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(raw))),v=>v.toString(16).padStart(2,'0')).join('')}
function validate(body){
 ck(keys(body,['schema','profile','id','dataset','snapshot','source','bbox','elements','elevations'])&&body.schema===SCHEMA&&body.profile===PROFILE,'V4-PACK-STRUCTURE-OR-PROFILE');
 ck(idOK(body.id)&&/^osm-[a-f0-9]{64}$/.test(body.dataset??'')&&snapshotOK(body.snapshot)&&typeof body.source==='string'&&body.source.trim()&&body.source.length<500&&validBox(body.bbox)&&Array.isArray(body.elements)&&body.elements.length>0&&Array.isArray(body.elevations),'V4-PACK-METADATA');
 const ids=new Set(),nodes=new Set(),ways=new Set();
 for(const x of body.elements){
  ck(obj(x)&&int(x.id)&&tags(x.tags),'V4-ELEMENT');const k=x.type+':'+x.id;ck(!ids.has(k),'V4-DUPLICATE');ids.add(k);
  if(x.type==='node'){ck(keys(x,['type','id','lat','lon','tags'])&&Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&Math.abs(x.lat)<=90&&Math.abs(x.lon)<=180,'V4-NODE');nodes.add(x.id)}
  else if(x.type==='way'){ck(keys(x,['type','id','nodes','tags'])&&Array.isArray(x.nodes)&&x.nodes.length>=2&&x.nodes.every(int),'V4-WAY');ways.add(x.id)}
  else if(x.type==='relation'){ck(keys(x,['type','id','members','tags'])&&(x.tags.type?.startsWith('restriction')||Object.keys(x.tags).some(k=>k.startsWith('restriction')))&&Array.isArray(x.members)&&x.members.every(m=>keys(m,['type','ref','role'])&&['way','node','relation'].includes(m.type)&&int(m.ref)&&typeof m.role==='string')&&!x.members.some(m=>m.type==='relation'),'V4-RELATION')}
  else throw Error('V4-ELEMENT-TYPE')
 }
 for(const x of body.elements){if(x.type==='way')ck(x.nodes.every(n=>nodes.has(n)),'V4-MISSING-NODE');if(x.type==='relation')ck(x.members.some(m=>m.type==='way'&&ways.has(m.ref)),'V4-UNBOUND-RELATION')}
 const heights=new Set();for(const x of body.elevations){ck(Array.isArray(x)&&x.length===2&&nodes.has(x[0])&&Number.isFinite(x[1])&&x[1]>=-1000&&x[1]<=10000&&!heights.has(x[0]),'V4-ELEVATION');heights.add(x[0])}
 return body
}
export async function sealPackV4(body){
 validate(body);const raw=canonicalV4({body,sha256:await digestText(canonicalV4(body))});ck(enc.encode(raw).length<=DEFAULT_MAX_PACK_BYTES,'V4-PACK-SIZE');return raw
}
export async function verifyPackV4(raw,{maxBytes=DEFAULT_MAX_PACK_BYTES}={}){
 ck(typeof raw==='string'&&int(maxBytes)&&maxBytes<=DEFAULT_MAX_PACK_BYTES&&raw.length<=maxBytes,'V4-PACK-SIZE');const size=enc.encode(raw).length;ck(size<=maxBytes,'V4-PACK-SIZE');const p=JSON.parse(raw);
 ck(keys(p,['body','sha256'])&&hex(p.sha256),'V4-PACK-ENVELOPE');validate(p.body);ck(await digestText(canonicalV4(p.body))===p.sha256,'V4-PACK-DIGEST');
 const {id,dataset,snapshot,source,bbox,profile,elements,elevations}=p.body;return {body:p.body,meta:{id,dataset,snapshot,source,bbox,profile,sha256:p.sha256,bytes:size,elementCount:elements.length,elevationCount:elevations.length},...guard()}
}
// Use raw PBF source data already validated by the external extractor, include whole ways
// and every incident restriction. Splitting rectangles does not create routing closure proof.
export async function makePackV4(rawSource,bbox,{id,source}={}){
 ck(rawSource?.dataset&&validBox(bbox)&&Array.isArray(rawSource.ways)&&Array.isArray(rawSource.nodes)&&Array.isArray(rawSource.relations),'V4-SOURCE');
 const nodes=new Map();for(const n of rawSource.nodes){ck(!nodes.has(n.id),'V4-SOURCE-DUPLICATE');nodes.set(n.id,n)}
 const ways=[],selected=new Set(),refs=new Set();
 for(const w of rawSource.ways){ck(w.nodes.every(n=>nodes.has(n)),'V4-MISSING-NODE');let intersects=false;
  for(let i=1;i<w.nodes.length&&!intersects;i++){intersects=fractionInBoxes(nodes.get(w.nodes[i-1]),nodes.get(w.nodes[i]),[bbox])>0}
  if(intersects){ck(!selected.has(w.id),'V4-SOURCE-DUPLICATE');selected.add(w.id);ways.push(w);for(const n of w.nodes)refs.add(n)}
 }
 ck(ways.length>0,'V4-EMPTY-ZONE');
 const rel=rawSource.relations.filter(r=>r.members.some(m=>m.type==='way'&&selected.has(m.ref)));
 const elevations=(rawSource.elevations??[]).filter(([id])=>refs.has(id));
 const body={schema:SCHEMA,profile:PROFILE,id,dataset:rawSource.dataset,snapshot:rawSource.snapshot,source,bbox,elements:[...refs].sort((a,b)=>a-b).map(n=>nodes.get(n)).concat(ways.sort((a,b)=>a.id-b.id),rel.sort((a,b)=>a.id-b.id)),elevations};
 return sealPackV4(body)
}
export async function rebuildV4FromPacks(raws,{includeSource=false}={}){
 ck(Array.isArray(raws)&&raws.length,'V4-NO-PACK');const seen=new Set(),elements=new Map(),elevations=new Map(),boxes=[];let descriptor=null;
 for(const raw of raws){const {body,meta}=await verifyPackV4(raw);const desc=[meta.dataset,meta.snapshot,meta.source,meta.profile];if(descriptor===null)descriptor=desc;ck(canonicalV4(desc)===canonicalV4(descriptor)&&!seen.has(meta.id),'V4-MIXED-REVISION-OR-DUPLICATE');seen.add(meta.id);boxes.push(body.bbox);
  for(const x of body.elements){const k=x.type+':'+x.id;ck(!elements.has(k)||canonicalV4(elements.get(k))===canonicalV4(x),'V4-CONFLICTING-ELEMENT');elements.set(k,x)}
  for(const [id,z] of body.elevations){ck(!elevations.has(id)||elevations.get(id)===z,'V4-CONFLICTING-ELEVATION');elevations.set(id,z)}
 }
 const all=[...elements.values()],source={dataset:descriptor[0],snapshot:descriptor[1],boxes,nodes:all.filter(e=>e.type==='node'),ways:all.filter(e=>e.type==='way'),relations:all.filter(e=>e.type==='relation')};
 const graph=buildSourceRoadGraph(source);return {graph,...(includeSource===true?{source}:{}),descriptor,packCount:seen.size,elevationCount:elevations.size,...guard()}
}
