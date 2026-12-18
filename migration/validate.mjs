// R22B: reuse exact original backup decoder/context reader; no writes.
import {inspectEnvelope} from './preflight.mjs';
import {reviewBackup} from './legacy/banc-r9n-backup/backup.mjs';
export async function validateMigration(file,asOf,{active=()=>true,progress=()=>{},includeCoach=false}={}){
 try{
  const a=await inspectEnvelope(file,{active,progress:(n,total)=>progress('bytes',n,total)});
  if(a.status!=='BYTES_VERIFIED')return {status:a.status,restoreAuthorized:false};
  if(!active())return {status:'INTERRUPTED',restoreAuthorized:false};
  const b=await reviewBackup(file,asOf,{active,progress:(n,total)=>progress('catalog',n,total)});
  if(!active())return {status:'INTERRUPTED',restoreAuthorized:false};
  const r=b.report;
  if(r.originalArchivesVerified!==true||r.fullBackupRead!==true||r.fullContextRecalculated!==true||r.realStoresModified!==false||r.restoreAuthorized!==false||r.activationAuthorized!==false||r.independentFITs!==a.independentFITs)throw Error('PROOF');
  return {status:'VALIDATED',activities:r.activities,independentFITs:r.independentFITs,originals:a.originals,fullCatalogVerified:true,restoreAuthorized:false,activationAuthorized:false,...(includeCoach?{coach:r.coach}: {})};
 }catch{return {status:active()?'REVIEW':'INTERRUPTED',restoreAuthorized:false}}
}
