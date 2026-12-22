// R32AP: verify/review a selected CCFT without restoring anything.
// The authenticated archive and the untrusted copied R32AN JSON are distinct.
// No GPS/BLE, live journal, report or operational store is opened.
import {orderBackupVolumes,readBackupVolumes} from '../../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {withVolumeSpool} from '../../coach-route-forecast/long-distance/volume-spool-v1.mjs';
import {fingerprint} from '../../supplement/container.mjs';
import {validateFieldManifest,validateFieldClosing,validateFieldReceipt,unwrapFieldPayload,FIELD_ARCHIVE_SCHEMA,FIELD_PURPOSE} from '../r32ag/field-archive-format.mjs';
import {parseSnapshot} from '../../origin-backup/snapshot-v6.mjs';
import {ACTIVITY_DB,REPORT_DB,ROUTE_DB} from '../../origin-backup/inventory-v6.mjs';
import {validId} from '../r32r/journal.mjs';
import {acquireRecorderLease} from '../r32t/browser-observations.mjs';
import {reviewTemporaryEvidence} from '../r32ao/evidence-review.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const modes=['FREE-GPX','TRAINING-IMPORTED','TRAINING-GENERATED'];
const spoolName='ccai-r32ap-evidence-review-v1',spoolLock='cyclocoach-long-volume-spool-v1';
function pinSelection(activityId,bytes){
 if(bytes===null){ck(validId(activityId),'ACTIVITE-CHOIX-REQUIS');return {id:activityId,bytes:null}}
 ck(bytes instanceof Uint8Array&&bytes.byteLength>0&&bytes.byteLength<=65536,'BILAN-TAILLE');const input=bytes.slice();let x;
 try{x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(input))}catch{throw Error('BILAN-JSON')}
 ck(x?.schema==='CCAI-R32AN-observations-temporaires-v1'&&validId(x.activityId)&&(activityId===null||activityId===x.activityId),'BILAN-IDENTITE');
 return {id:x.activityId,bytes:input}
}
// A dedicated root and lock; existing field/ordinary spools and copies cannot
// be reached through this adapter. No fallback to a RAM concatenation.
function isolatedSpool(storage,locks,check){
 ck(typeof storage?.getDirectory==='function'&&typeof locks?.request==='function','ESPACE-TEMPORAIRE-INDISPONIBLE');
 return {storage:Object.freeze({async getDirectory(){check();const root=await storage.getDirectory();check();return root.getDirectoryHandle(spoolName,{create:true})}}),
  locks:Object.freeze({request(name,opts,fn){check();ck(name===spoolLock,'VERROU-REVUE-REFUSE');return locks.request(spoolName+':'+name,opts,fn)}})}
}
export async function reviewArchivedFieldEvidence(files,password,{activityId=null,bytes=null,receipt=null,explicit=false,atRest=false,idleConfirmed=false,signal,
 visible=()=>!globalThis.document?.hidden,storage=globalThis.navigator?.storage,locks=globalThis.navigator?.locks,idb=globalThis.indexedDB}={}){
 ck(explicit===true&&atRest===true&&idleConfirmed===true&&typeof visible==='function','CONSENTEMENT-REVUE-ARCHIVE');
 const check=()=>ck(!signal?.aborted&&visible(),'ACTION-A-L-ARRET');check();
 ck(Array.isArray(files)&&files.length>=2&&files.every(f=>f instanceof Blob)&&typeof password==='string'&&typeof idb?.cmp==='function','REVUE-ARCHIVE-ENTREE');
 // Pin only encrypted input references and the small untrusted evidence before
 // awaiting locks. No exposure of the original archive's private contents.
 const input=files.slice(),chosen=pinSelection(activityId,bytes),expected=receipt===null?null:Object.freeze({...validateFieldReceipt(receipt)});
 const spoolOptions=isolatedSpool(storage,locks,check),comparator=Object.freeze({cmp:idb.cmp.bind(idb)});
 const release=await acquireRecorderLease(locks);
 try{
  check();const ordered=await orderBackupVolumes(input,password,{explicit:true,signal,progress:check});check();
  if(expected)ck(expected.volumeCount===ordered.volumeCount,'TERRAIN-RECU-DIFFERENT');
  const taken=await withVolumeSpool(async spool=>{
   const closing=await readBackupVolumes(ordered.files,password,{explicit:true,signal,onPart:async(piece,h)=>{check();await spool.append(piece,h)},progress:check});
   validateFieldClosing(closing.meta);ck(closing.volumeCount===ordered.volumeCount&&closing.totalBytes===ordered.totalBytes,'ARCHIVE-SELECTION-DIFFERENTE');
   if(expected)ck(expected.closingFingerprint===await fingerprint(ordered.files.at(-1),()=>!signal?.aborted&&visible()),'TERRAIN-RECU-DIFFERENT');check();const blob=await unwrapFieldPayload(await spool.finish(closing.totalBytes));
   let header=null,report=null,context=null;const rows=[];
   // onRecord is a staging-only sink. Nothing may be returned before the
   // COMPLETE parser has verified all rows, including unselected activities,
   // associated FIT, original GPX, terrain, and reservation replay.
   const manifest=await parseSnapshot(blob,{signal,idb:comparator,binaryMode:'view',onManifest:m=>{check();validateFieldManifest(m)},onRecord:r=>{
    check();if(r.database===ACTIVITY_DB&&r.store==='sessions'&&r.key===chosen.id){ck(!header,'ACTIVITE-DOUBLON');header=r.value}
    else if(r.database===ACTIVITY_DB&&r.store==='events'&&Array.isArray(r.key)&&r.key[0]===chosen.id)rows.push(r.value);
    else if(r.database===REPORT_DB&&r.store==='reports'&&r.key===chosen.id){ck(!report,'RAPPORT-DOUBLON');report={id:r.value.id,sourceHead:r.value.sourceHead,fitAssociated:Object.hasOwn(r.value,'fitSha')}}
    else if(r.database===ROUTE_DB&&r.store==='reservations'&&r.key===chosen.id){ck(!context,'CONTEXTE-DOUBLON');context={mode:r.value.body.mode,startAt:r.value.binding.startAt,startDigest:r.value.binding.expectedStartDigest,activityId:r.value.binding.activityId}}
   }});
   validateFieldClosing(closing.meta,manifest);check();
   ck(header?.id===chosen.id&&header.status==='STOPPED'&&header.provenance==='DEVICE','ACTIVITE-ABSENTE-OU-NON-ARRETEE');
   ck(context===null||modes.includes(context.mode)&&context.activityId===chosen.id&&context.startAt===header.startAt&&context.startDigest===rows[0]?.digest,'CONTEXTE-JOURNAL-DIFFERENT');
   ck(report===null||report.id===chosen.id&&report.sourceHead===header.head,'RAPPORT-JOURNAL-DIFFERENT');
   const review=await reviewTemporaryEvidence({header,rows,mode:context?.mode??'FREE-GPS',bytes:chosen.bytes,explicit:true,signal});check();
   return {review:{...review,contextBindingVerified:true,reportBindingVerified:report!==null},archiveStatus:report===null?'ARCHIVE-VERIFIEE-RAPPORT-ABSENT':'ARCHIVE-VERIFIEE-RAPPORT-PRESENT',
    fitAssociationPresent:report===null?null:report.fitAssociated,volumeCount:closing.volumeCount,archiveRows:manifest.rowCount,archiveDatabases:closing.meta.databases}
  },{...spoolOptions,explicit:true,signal});
  check();ck(taken.temporaryRemoved===true,'ESPACE-TEMPORAIRE-NETTOYAGE');
  return {...taken.result,format:FIELD_ARCHIVE_SCHEMA,purpose:FIELD_PURPOSE,archiveAuthenticated:true,archiveSemanticsVerified:true,
   receiptMatchesSelectedSet:expected!==null,receiptAuthenticityProven:false,temporaryStorageUsed:true,temporaryRemoved:true,externalBackupVerified:false,
   candidateCreated:false,liveRestorePerformed:false,liveDatabaseOpened:false,operationalAdmissionAuthorized:false,activationAuthorized:false,navigationAuthorized:false,gradeQualified:false};
 }finally{release()}
}
