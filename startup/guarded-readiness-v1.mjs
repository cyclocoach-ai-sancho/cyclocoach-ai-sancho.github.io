// Future common entry: the restoration barrier precedes history/resource reads.
// R30F: the passive readiness page uses this wrapper; no live module enabled.
import {evaluateRecoveryStartup} from './recovery-gate-v1.mjs';
import {checkReadiness} from '../readiness/gate.mjs';
export async function checkRecoveryAwareReadiness({explicit=false,idb=globalThis.indexedDB,signal,history,resources,progress=()=>{}}={}){
 const deny={activationAuthorized:false,navigationAuthorized:false,automaticPrescription:false,corosAuthorized:false};
 if(!explicit)return {status:'CONSENTEMENT',...deny};
 progress('RECUPERATION');
 const gate=await evaluateRecoveryStartup({explicit:true,idb,signal});
 if(!gate.dataAccessAllowed)return {...deny,status:gate.status,recoveryGate:gate.status,dataRead:false};
 if(signal?.aborted)return {...deny,status:'INTERROMPU',recoveryGate:gate.status,dataRead:false};
 // Use the existing readiness gate unchanged; positivity here is never
 // activation and must not be used to authorize navigation or prescription.
 const r=await checkReadiness({history,resources,active:()=>!signal?.aborted,progress});
 return {...r,...deny,recoveryGate:gate.status,dataRead:true};
}
