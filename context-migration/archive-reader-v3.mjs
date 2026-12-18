import {readLocalCandidate} from './local-reader-v3.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {hash} from '../migration/legacy/banc-r8f2-stockage/storage.mjs';
const check=(x,m)=>{if(!x)throw Error(m)};
async function fingerprint(blob){
 check(blob instanceof Blob&&blob.size>=13&&blob.size<=1024**3,'STAGE-STRUCTURE');
 const chunks=[],CHUNK=4*1024*1024;
 for(let i=0;i<blob.size;i+=CHUNK)chunks.push(await hash(await blob.slice(i,i+CHUNK).arrayBuffer()));
 return hash(new TextEncoder().encode(JSON.stringify({version:1,size:blob.size,chunks})));
}
export async function readStageCatalogue(){
 const r=await readLocalCandidate('cyclocoach-r22c-migration-staging-v1');
 check(r.schema==='R22C-staged-backup-v1'&&r.blob instanceof Blob&&r.size===r.blob.size,'STAGE-STRUCTURE');
 check(await fingerprint(r.blob)===r.fingerprint,'STAGE-INTEGRITE');
 const {collection}=await readBackup(r.blob);
 const p={activities:collection.catalog.manifest.activities.length,independentFITs:collection.files.length,originals:collection.files.length+3};
 check(JSON.stringify(p)===JSON.stringify(r.proof),'STAGE-PREUVE');
 return collection.catalog;
}
