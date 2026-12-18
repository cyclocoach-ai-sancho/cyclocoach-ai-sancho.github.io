import {readLocalCandidate} from '../context-migration/local-reader-v3.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {hash} from '../migration/legacy/banc-r8f2-stockage/storage.mjs';
import {inspectCollection} from '../migration/legacy/banc-r9j-collection/reader.mjs?rev=r23g';
import {checkedContext} from '../migration/legacy/banc-r9l-direct/reader.mjs';
import {buildCatalog} from '../migration/legacy/banc-r9j-collection/collection.mjs';
import {sourceIdentity} from '../migration/legacy/banc-r9a-contexte/context.mjs';
import {token} from '../patch/delta-proof.mjs';
import {canonical} from '../patch/proof.mjs';
import {verifyPayload,fromHex,settingStatus} from '../patch/patch-bundle.mjs';
const check=(x,m='REVIEW')=>{if(!x)throw Error(m)};
async function readHistory(){
 const r=await readLocalCandidate('cyclocoach-r22c-migration-staging-v1');
 check(r.schema==='R22C-staged-backup-v1'&&r.blob instanceof Blob&&r.size===r.blob.size&&r.size<=1024**3,'STAGE-STRUCTURE');
 const chunks=[],CHUNK=4*1024*1024;for(let i=0;i<r.blob.size;i+=CHUNK)chunks.push(await hash(await r.blob.slice(i,i+CHUNK).arrayBuffer()));
 check(await hash(new TextEncoder().encode(JSON.stringify({version:1,size:r.blob.size,chunks})))===r.fingerprint,'STAGE-INTEGRITE');
 const out=await readBackup(r.blob),s=out.collection;
 check(canonical({activities:s.catalog.manifest.activities.length,independentFITs:s.files.length,originals:s.files.length+3})===canonical(r.proof),'STAGE-PREUVE');return out;
}
export async function rebuildCandidate(p,asOf,{includeAnalytics=false,onPrimary=()=>{}}={}){
 await verifyPayload(p);const {seed,collection:s}=await readHistory();check(canonical(await token(s.catalog))===canonical(p.prior),'PREFIXE');
 const doc=JSON.parse(await seed.json.text());for(const c of p.changes)check(canonical(doc.settings.find(x=>x.id===c.id)??null)===canonical(c.before),'SETTINGS-BASE');
 const files=[...s.files,new Blob([fromHex(p.fit.hex)])],catalog=await buildCatalog(seed,files);check(canonical(await token(catalog))===canonical(p.target),'TARGET');
 check(catalog.manifest.activities.some(a=>a.primary.id===p.root.id||a.alternate?.id===p.root.id),'PROVENANCE');
 const head={schema:'R9K-head-v1',base:[...sourceIdentity(seed)],catalog:[...catalog.source],count:files.length};
 const raw=await inspectCollection(seed,files,{onPrimary}),c=checkedContext(raw,{files,catalog,head},asOf);
 return {seed,files,catalog,activities:c.summary.context.activities,added:1,settings:settingStatus(p),activationAuthorized:false,...(includeAnalytics===true?{analytics:raw}:{})};
}
