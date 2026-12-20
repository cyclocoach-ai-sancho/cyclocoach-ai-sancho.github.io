// Semantic checks on the two newly inventoried V4 stores, never writes live data.
import {verifyPackV4,digestText,canonicalV4} from '../coach-route-choice/policy-v4/pack-v4.mjs';
import {revisionKeyV4} from '../coach-route-choice/policy-v4/map-catalog-v4.mjs';
import {footprintIdV4,validateFootprintV4} from '../coach-route-choice/policy-v4/route-footprint-v4.mjs';
import {checkProposalV4,newPresentedProposalV4,updateProposalV4} from '../coach-route-choice/policy-v4/route-choice-memory-v4.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},same=(a,b)=>canonicalV4(a)===canonicalV4(b),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const MAP='cyclocoach-map-catalog-v4-v1',MEMORY='cyclocoach-route-choice-memory-v4-v1';
function rowMap(stores,name){const s=stores.find(s=>s.name===name);ck(s&&Array.isArray(s.rows),'V4-BACKUP-STORE');const rows=new Map(s.rows.map(([k,v])=>[canonicalV4(k),{key:k,value:v}]));ck(rows.size===s.rows.length,'V4-BACKUP-DUPLICATE');return rows}
export async function validateV4DatabaseRows(name,stores){
 if(name!==MAP&&name!==MEMORY)return;
 if(name===MAP){
  const rs=rowMap(stores,'revisions'),ms=rowMap(stores,'metadata'),ps=rowMap(stores,'payloads'),count=new Map();
  ck(ms.size===ps.size,'V4-BACKUP-PACK-COUNT');
  for(const [k,{key,value:m}] of ms){
   ck(Array.isArray(key)&&key.length===2&&hex(key[0])&&typeof key[1]==='string'&&m?.schema==='CCAI-map-catalog-pack-v4-v1'&&m.revision===key[0]&&m.pack?.id===key[1]&&hex(m.rawSha256),'V4-BACKUP-PACK');
   const raw=ps.get(k)?.value;ck(typeof raw==='string'&&await digestText(raw)===m.rawSha256,'V4-BACKUP-RAW');const {meta}=await verifyPackV4(raw);ck(same(meta,m.pack)&&await revisionKeyV4(meta)===m.revision,'V4-BACKUP-PACK-MATCH');
   const revision=rs.get(canonicalV4(key[0]))?.value;ck(revision&&same(revision.descriptor,[meta.dataset,meta.snapshot,meta.source,meta.profile]),'V4-BACKUP-REVISION');
   const c=count.get(key[0])??{packs:0,bytes:0};c.packs++;c.bytes+=meta.bytes;count.set(key[0],c)
  }
  for(const {key,value:r} of rs.values()){
   const c=count.get(key);ck(hex(key)&&r?.schema==='CCAI-map-catalog-revision-v4-v1'&&r.key===key&&c&&r.packCount===c.packs&&r.generation===c.packs&&r.encodedBytes===c.bytes,'V4-BACKUP-REVISION-COUNT')
  }
 }else{
  const fs=rowMap(stores,'footprints'),ps=rowMap(stores,'proposals'),events=stores.find(s=>s.name==='events')?.rows,replay=new Map(),used=new Set();
  ck(Array.isArray(events),'V4-BACKUP-EVENTS');
  for(const {key,value:f} of fs.values()){ck(hex(key)&&await footprintIdV4(validateFootprintV4(f))===key,'V4-BACKUP-FOOTPRINT')}
  for(const {key,value:p} of ps.values()){checkProposalV4(p,key);const f=fs.get(canonicalV4(p.coverageId))?.value;ck(f&&f.uniqueM<=p.routeKm*1000+.001,'V4-BACKUP-PROPOSAL');used.add(p.coverageId)}
  let last=0;
  for(const [k,e] of events){
   ck(Number.isSafeInteger(k)&&k>last&&e&&typeof e.proposalId==='string','V4-BACKUP-EVENT');last=k;
   const final=ps.get(canonicalV4(e.proposalId))?.value;ck(final&&final.coverageId===e.coverageId,'V4-BACKUP-EVENT-PROPOSAL');
   if(e.kind==='PRESENTED'){ck(!replay.has(e.proposalId),'V4-BACKUP-EVENT-DUPLICATE');replay.set(e.proposalId,newPresentedProposalV4({proposalId:e.proposalId,coverageId:e.coverageId,routeKm:final.routeKm,atMs:e.atMs,displayed:true}))}
   else{const before=replay.get(e.proposalId);ck(before,'V4-BACKUP-EVENT-ORDER');const r=updateProposalV4(before,{...e,explicit:true});ck(r.changed,'V4-BACKUP-EVENT-DUPLICATE');replay.set(e.proposalId,r.state)}
  }
  ck(replay.size===ps.size&&used.size===fs.size,'V4-BACKUP-MEMORY-COUNT');
  for(const {key,value:p} of ps.values())ck(same(replay.get(key),p),'V4-BACKUP-MEMORY-REPLAY')
 }
}
