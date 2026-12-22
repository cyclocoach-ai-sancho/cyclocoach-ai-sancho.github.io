import {validateMigrationReceipt} from '../../supplement/migration-v6-r33e.mjs';
export const TICKET_SCHEMA='CCAI-migration-V6-isolated-ticket-r33g-v1';
const ck=(b,m)=>{if(!b)throw Error(m)};
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
export function validateTicket(x){
 ck(x&&Object.keys(x).sort().join('|')==='candidateId|receipt|schema'&&x.schema===TICKET_SCHEMA&&uuid(x.candidateId),'TICKET-COPIE-ISOLEE');
 return Object.freeze({schema:TICKET_SCHEMA,candidateId:x.candidateId,receipt:validateMigrationReceipt(x.receipt)});
}
export function ticketFor(receipt,proof){
 ck(proof?.isolatedCopyVerified===true&&proof.receiptMatched===true&&proof.temporaryRemoved===true&&proof.liveRestorePerformed===false&&proof.operationalDataRestored===false&&proof.activationAuthorized===false&&proof.restartVerified===false&&proof.rows===receipt.rows&&proof.databases===receipt.databases,'COPIE-ISOLEE-NON-VERIFIEE');
 return validateTicket({schema:TICKET_SCHEMA,candidateId:proof.id,receipt});
}
