// Keep the proven screen-on, BLE, clock, hydration and map protocol unchanged.
// New report namespace and diagnostic only, never promotion of a passive criterion.
import {createIntegratedEvidence as baseEvidence} from '../r32m/protocol.mjs';
import {safeNavigationAudit} from './junction-audit.mjs';
export {criteria,readiness,durations,timeMarkers} from '../r32m/protocol.mjs';
export const protocol='R32N-ecran-allume-v1';
export function createIntegratedEvidence(start,options){
 const base=baseEvidence(start,options);
 return {...base,snapshot(options={}){
  const r=base.snapshot(options);
  return {...r,mode:'R32N-SCREEN-ON',protocolDigest:protocol,pilot:{status:'REVIEW',reasons:['PROTOCOLE-R32N-DISTINCT'],activationAuthorized:false},integrated:{...r.integrated,revision:protocol,navigationAudit:safeNavigationAudit(options.navigationAudit)}};
 }};
}
