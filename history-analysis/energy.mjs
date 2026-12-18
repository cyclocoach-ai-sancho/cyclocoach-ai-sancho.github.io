import {describe} from '../migration/legacy/banc-r8c2-preuves/sources.mjs';
import {readFIT} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {directory,extract} from '../migration/legacy/banc-r8b-sources/zip.mjs';
import {hash} from '../migration/legacy/banc-r8f2-stockage/storage.mjs';
import {evidenceMatch} from '../supplement/reference.mjs';
import {fingerprint,unpack} from '../supplement/container.mjs';
import {token} from '../patch/delta-proof.mjs';
import {canonical} from '../patch/proof.mjs';
import {openPrimary} from '../history-detail/source.mjs';
import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
const ck=x=>{if(!x)throw Error('ENERGY-PROOF')},valid=x=>Number.isSafeInteger(x)&&x>0&&x<=65534;
export function energyFor(values,timerMs){
 ck(Array.isArray(values)&&values.length>0&&values.length<=3&&values[0].role==='primary'&&new Set(values.map(x=>x.role)).size===values.length&&values.every(x=>['primary','catalogue-alternate','supplement-alternate'].includes(x.role)));
 const sources=values.map(x=>({role:x.role,kcal:valid(x.kcal)?x.kcal:null})),present=sources.filter(x=>x.kcal!==null);
 const primary=sources[0].kcal;
 const conflict=new Set(present.map(x=>x.kcal)).size>1;
 // Do not fill missing primary values from a FIT variant without a separately qualified provider summary.
 const kcal=conflict?null:primary;
 return {status:conflict?'conflict':kcal===null?'unavailable':'fit-estimate',sources,kcal,perHour:kcal!==null&&Number.isSafeInteger(timerMs)&&timerMs>0?kcal*3600000/timerMs:null};
}
export function fitEnergy(raw){const b=raw.slice().buffer;checkEnvelope(b);const s=readFIT(b).filter(x=>x.global===18);ck(s.length===1);return s[0].fields[11]??null}
export async function catalogueAlternate(s,a,primary){
 if(a.alternate===null)return null;
 ck(s.catalog.manifest.activities.find(x=>x.id===a.id)===a&&a.alternate.source==='coros');
 const p=await describe(primary);ck(p.id===a.primary.id&&p.reviewKey===a.reviewKey);
 if(a.proof==='binary'){ck(a.alternate.id===p.id);return primary}
 const raw=await s.seed.zip.arrayBuffer();let found=null;
 for(const e of directory(raw)){
  if(e.directory||!e.name.toLowerCase().endsWith('.fit'))continue;
  const bytes=await extract(raw,e);if(await hash(bytes)===a.alternate.id){found=bytes;break}
 }
 ck(found);const d=await describe(found);ck(d.id===a.alternate.id&&evidenceMatch(d,p));return found;
}
async function storedSupplement(){
 let db;try{
  db=await new Promise((ok,no)=>{const r=indexedDB.open('cyclocoach-r22q-supplement-isolated-v1',1);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('ABSENT'))};r.onblocked=()=>{failed=true;no(Error('DB'))};r.onerror=()=>no(Error('DB'));r.onsuccess=()=>{if(failed){r.result.close();return}r.result.onversionchange=()=>r.result.close();ok(r.result)}});
  ck(db.objectStoreNames.length===1&&db.objectStoreNames[0]==='supplement');
  return await new Promise((ok,no)=>{const t=db.transaction('supplement','readonly'),st=t.objectStore('supplement'),r=st.get('candidate'),c=st.count();t.oncomplete=()=>{if(c.result!==1||!r.result)no(Error('ABSENT'));else ok(r.result)};t.onabort=()=>no(Error('DB'))});
 }finally{db?.close()}
}
export async function validateVariant(s,blob){
 const m=await unpack(blob),known=new Set(s.catalog.manifest.activities.flatMap(a=>[a.primary.id,...(a.alternate?[a.alternate.id]:[])]));
 ck(canonical(m.source)===canonical(await token(s.catalog))&&m.exact.length>0&&m.exact.every(id=>known.has(id))&&!known.has(m.alternate.id));
 const entries=m.entries.filter(e=>e.kind==='alternate-fit');ck(entries.length===1&&entries[0].key===m.alternate.id&&entries[0].blob.size<=16*1024*1024);
 const raw=new Uint8Array(await entries[0].blob.arrayBuffer()),d=await describe(raw);
 const a=s.catalog.manifest.activities.find(a=>a.primary.id===m.alternate.primary);
 ck(a&&d.id===m.alternate.id&&a.reviewKey===d.reviewKey);
 const p=await openPrimary(s,a),reference=m.alternate.match===a.primary.id?p:m.alternate.match===a.alternate?.id?await catalogueAlternate(s,a,p):null;
 ck(reference&&evidenceMatch(d,await describe(reference)));
 return {primary:a.primary.id,raw};
}
export async function readVariant(s){
 const r=await storedSupplement();ck(r.schema==='R22Q-stage-v1'&&r.blob instanceof Blob&&await fingerprint(r.blob)===r.digest);
 return validateVariant(s,r.blob);
}
export async function inspectEnergy(s,a,primary,variant){
 const p=await describe(primary);ck(p.id===a.primary.id&&p.reviewKey===a.reviewKey);
 const values=[{role:'primary',kcal:fitEnergy(primary)}],alt=await catalogueAlternate(s,a,primary);
 if(alt)values.push({role:'catalogue-alternate',kcal:fitEnergy(alt)});
 if(variant?.primary===a.primary.id)values.push({role:'supplement-alternate',kcal:fitEnergy(variant.raw)});
 return energyFor(values,JSON.parse(a.reviewKey)[2]);
}
