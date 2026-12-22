// No DNS purchase, reservation, navigation, browser storage or service-worker
// mutation here. Review identity before first admission of operational data.
const flags=()=>({productionActivationAuthorized:false,dataAdmissionAllowed:false,addressReservedByThisCheck:false,storageIsolationProven:false,migrationPerformed:false});
function origin(s){try{const u=new URL(s);return u.protocol==='https:'&&u.origin===s&&!u.username&&!u.password&&u.hostname.includes('.')&&u.port===''?s:null}catch{return null}}
export function reviewDedicatedOrigin({candidateOrigin,bankOrigins=[],deploymentEvidence=null,existingDataOrigin=null}={}){
 if(!Array.isArray(bankOrigins)||bankOrigins.some(s=>!origin(s))||existingDataOrigin!==null&&!origin(existingDataOrigin))throw Error('ORIGINS');
 const candidate=origin(candidateOrigin);
 if(!candidate)return {status:'ORIGIN-NOT-CANONICAL',...flags()};
 // Same origin with distinct paths is still shared origin.
 if(bankOrigins.includes(candidate))return {status:'SHARED-WITH-BANK',candidate,...flags()};
 if(existingDataOrigin!==null&&existingDataOrigin!==candidate)return {status:'ORIGIN-CHANGE-HOLD',candidate,sourceOrigin:existingDataOrigin,requiresManualVerifiedMigration:true,...flags()};
 const e=deploymentEvidence,reported=!!e&&e.origin===candidate&&e.exactDeploymentVerified===true&&e.controlVerified===true&&e.noUnrelatedSameOriginPagesReviewed===true&&e.stableFreeHostingReviewed===true;
 return {status:reported?'DEDICATED-CANDIDATE-REVIEW':'CANDIDATE-NOT-RESERVED-OR-VERIFIED',candidate,distinctFromListedBankOrigins:true,ownershipAndDeploymentReported:reported,...flags()};
}
export function originChangePlan({from,to,sourcePreserved,exportVerified,externalCopiesReported,secretAvailable,exactReceipt,isolatedDestinationVerified,readbackVerified,explicitMigrationApproval}={}){
 if(!origin(from)||!origin(to)||from===to)throw Error('DISTINCT-ORIGINS');
 const requirements={sourcePreserved,exportVerified,externalCopiesReported,secretAvailable,exactReceipt,isolatedDestinationVerified,readbackVerified,explicitMigrationApproval};
 const pending=Object.keys(requirements).filter(k=>requirements[k]!==true);
 return {status:pending.length?'MIGRATION-HOLD':'MANUAL-REVIEW-ONLY',from,to,pending,automaticRedirectAllowed:false,automaticDataTransferAllowed:false,sourceDeletionAllowed:false,requiresD75Review:true,...flags()};
}
