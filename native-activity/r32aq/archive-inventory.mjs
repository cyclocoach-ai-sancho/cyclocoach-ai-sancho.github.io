// Read-only local selection list from authenticated CCFT, never the active banks.
// Full semantic validation and verified cleanup before any activity is listed.
import {orderBackupVolumes,readBackupVolumes} from '../../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {withVolumeSpool} from '../../coach-route-forecast/long-distance/volume-spool-v1.mjs';
import {fingerprint} from '../../supplement/container.mjs';
import {validateFieldManifest,validateFieldClosing,unwrapFieldPayload,FIELD_ARCHIVE_SCHEMA,FIELD_PURPOSE,FIELD_RECEIPT_SCHEMA} from '../r32ag/field-archive-format.mjs';
import {parseSnapshot} from '../../origin-backup/snapshot-v6.mjs';
import {ACTIVITY_DB,REPORT_DB,ROUTE_DB} from '../../origin-backup/inventory-v6.mjs';
import {acquireRecorderLease} from '../r32t/browser-observations.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},rootName='ccai-r32aq-inventory-v1',lockName='cyclocoach-long-volume-spool-v1';
const modes=['FREE-GPS','FREE-GPX','TRAINING-IMPORTED','TRAINING-GENERATED'];
export async function listArchivedActivities(files,password,{explicit=false,atRest=false,idleConfirmed=false,signal,visible=()=>!globalThis.document?.hidden,
 storage=globalThis.navigator?.storage,locks=globalThis.navigator?.locks,idb=globalThis.indexedDB}={}){
 ck(explicit===true&&atRest===true&&idleConfirmed===true&&typeof visible==='function','CONSENTEMENT-REVUE-ARCHIVE');
 const check=()=>ck(!signal?.aborted&&visible(),'ACTION-A-L-ARRET');check();
 ck(Array.isArray(files)&&files.length>=2&&files.every(f=>f instanceof Blob)&&typeof password==='string'&&typeof idb?.cmp==='function'&&typeof storage?.getDirectory==='function'&&typeof locks?.request==='function','REVUE-ARCHIVE-ENTREE');
 const inputs=files.slice(),release=await acquireRecorderLease(locks);
 try{
  check();const ordered=await orderBackupVolumes(inputs,password,{explicit:true,signal,progress:check});check();
  const result=await withVolumeSpool(async spool=>{
   const closing=await readBackupVolumes(ordered.files,password,{explicit:true,signal,onPart:async(p,h)=>{check();await spool.append(p,h)},progress:check});
   validateFieldClosing(closing.meta);ck(closing.volumeCount===ordered.volumeCount&&closing.totalBytes===ordered.totalBytes,'ARCHIVE-SELECTION-DIFFERENTE');
   const closingFingerprint=await fingerprint(ordered.files.at(-1),()=>!signal?.aborted&&visible());check();
   const blob=await unwrapFieldPayload(await spool.finish(closing.totalBytes));
   const sessions=new Map(),reports=new Set(),routes=new Map();
   const manifest=await parseSnapshot(blob,{signal,idb:Object.freeze({cmp:idb.cmp.bind(idb)}),binaryMode:'view',onManifest:m=>{check();validateFieldManifest(m)},onRecord:r=>{
    check();if(r.database===ACTIVITY_DB&&r.store==='sessions')sessions.set(r.key,{id:r.key,startAt:r.value.startAt,status:r.value.status,provenance:r.value.provenance});
    else if(r.database===REPORT_DB&&r.store==='reports')reports.add(r.key);
    else if(r.database===ROUTE_DB&&r.store==='reservations')routes.set(r.key,r.value.body.mode)
   }});
   validateFieldClosing(closing.meta,manifest);check();const stopped=[],unclosed=[...sessions.values()].filter(s=>s.status!=='STOPPED').length;let unsupported=0,pending=0;
   for(const s of sessions.values()){if(s.status!=='STOPPED'||s.provenance!=='DEVICE')continue;const mode=routes.get(s.id)??'FREE-GPS';if(!modes.includes(mode)){unsupported++;continue}
    stopped.push({id:s.id,startAt:s.startAt,mode,reportPresent:reports.has(s.id)})
   }
   for(const id of routes.keys())if(!sessions.has(id))pending++;
   stopped.sort((a,b)=>b.startAt-a.startAt||a.id.localeCompare(b.id));
   return {stopped,unclosed,unsupported,pending,rows:manifest.rowCount,volumeCount:closing.volumeCount,receipt:{schema:FIELD_RECEIPT_SCHEMA,format:FIELD_ARCHIVE_SCHEMA,purpose:FIELD_PURPOSE,volumeCount:closing.volumeCount,closingFingerprint}}
  },{explicit:true,signal,storage:{async getDirectory(){check();const root=await storage.getDirectory();check();return root.getDirectoryHandle(rootName,{create:true})}},locks:{request(n,o,f){check();ck(n===lockName,'VERROU-REVUE-REFUSE');return locks.request(rootName+':'+n,o,f)}}});
  check();ck(result.temporaryRemoved===true,'ESPACE-TEMPORAIRE-NETTOYAGE');
  // IDs and start times are PRIVATE session input for the local choice list,
  // not export/report data. Receipt pins the second read, not physical proof.
  return {...result.result,archiveAuthenticated:true,archiveSemanticsVerified:true,temporaryRemoved:true,liveRestorePerformed:false,liveDatabaseOpened:false,activationAuthorized:false}
 }finally{release()}
}
