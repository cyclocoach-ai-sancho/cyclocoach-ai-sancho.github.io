import {describe} from '../migration/legacy/banc-r8c2-preuves/sources.mjs';
import {directory,extract} from '../migration/legacy/banc-r8b-sources/zip.mjs';
import {hash} from '../migration/legacy/banc-r8f2-stockage/storage.mjs';
const check=(x,m='REVIEW')=>{if(!x)throw Error(m)},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export async function referenceDescriptions(l,rows,active){
 const keys=new Set(rows.map(r=>r.description?.reviewKey).filter(Boolean)),wanted=new Set();
 for(const a of l.catalog.manifest.activities)if(keys.has(a.reviewKey))for(const r of [a.primary,a.alternate])if(r)wanted.add(r.id);
 const found=new Map();
 async function add(b,id){
  check(active(),'INTERRUPTED');if(!wanted.has(id)||found.has(id))return;const d=await describe(b,{active});check(d.id===id,'REFERENCE');found.set(id,d);
 }
 if(wanted.size){
  const doc=JSON.parse(await l.seed.json.text());
  for(const r of doc.rides)if(wanted.has(r.id)){const b=Uint8Array.from(r.fit.match(/../g),h=>parseInt(h,16));await add(b,r.id)}
  for(let i=0;i<l.files.length;i++)if(wanted.has(l.catalog.rows[i].id))await add(new Uint8Array(await l.files[i].arrayBuffer()),l.catalog.rows[i].id);
  if(found.size<wanted.size){const raw=await l.seed.zip.arrayBuffer();for(const e of directory(raw)){
   check(active(),'INTERRUPTED');if(e.directory||!e.name.toLowerCase().endsWith('.fit'))continue;
   const b=await extract(raw,e,{active}),id=await hash(b);if(wanted.has(id))await add(b,id);if(found.size===wanted.size)break;
  }}
  check(found.size===wanted.size,'REFERENCE');
 }
 return found;
}
export function evidenceMatch(a,b){
 return !!a?.reviewKey&&a.reviewKey===b?.reviewKey&&a.kind===b.kind&&a.records===b.records&&hex(a.evidence)&&a.evidence===b.evidence&&((a.key!==null&&b.key!==null)||(a.key===null&&b.key===null&&a.kind==='indoor'));
}
