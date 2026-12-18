import {directory,extract} from '../migration/legacy/banc-r8b-sources/zip.mjs';
import {hash} from '../migration/legacy/banc-r8f2-stockage/storage.mjs';
import {fromHex} from '../patch/patch-bundle.mjs';
const ck=x=>{if(!x)throw Error('SOURCE')};
// Caller rebuilds and validates the whole candidate before opening a single primary.
export async function openPrimary(s,a){
 const selected=s.catalog.manifest.activities.find(x=>x.id===a.id);ck(selected===a&&a.primary?.id===a.id);
 const id=a.primary.id;
 if(a.primary.source==='cyclocoach'){
  const doc=JSON.parse(await s.seed.json.text()),r=doc.rides.filter(r=>r.id===id);ck(r.length===1);
  const bytes=fromHex(r[0].fit);ck(await hash(bytes)===id);return bytes;
 }
 ck(a.primary.source==='coros');
 const i=s.catalog.rows.findIndex(r=>r.id===id);
 if(i>=0){const bytes=new Uint8Array(await s.files[i].arrayBuffer());ck(await hash(bytes)===id);return bytes}
 const zip=await s.seed.zip.arrayBuffer();
 for(const e of directory(zip)){
  if(e.directory||!e.name.toLowerCase().endsWith('.fit'))continue;
  const bytes=await extract(zip,e);if(await hash(bytes)===id)return bytes;
 }
 throw Error('SOURCE');
}
