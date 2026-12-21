// Reuse R32N/R32M evidence, adding a separately whitelisted descriptive profile.
import {createIntegratedEvidence as baseEvidence} from '../r32n/protocol.mjs';
import {safeAltitudeAudit} from './altitude-profile.mjs';
export {criteria,readiness,durations,timeMarkers} from '../r32n/protocol.mjs';
export const protocol='R32O-ecran-allume-v1';
export function createIntegratedEvidence(start,options){
 const base=baseEvidence(start,options);
 return {...base,snapshot(options={}){
  const r=base.snapshot(options);
  return {...r,mode:'R32O-SCREEN-ON',protocolDigest:protocol,pilot:{status:'REVIEW',reasons:['PROTOCOLE-R32O-DISTINCT'],activationAuthorized:false},integrated:{...r.integrated,revision:protocol,altitudeAudit:safeAltitudeAudit(options.altitudeAudit)}};
 }};
}
