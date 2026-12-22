// R34C — three descriptive live states are distinct from D72's eight analysis
// classes. No source has been physically qualified: no actual target or voice.
import {analysisBand} from '../grade-analysis-policy-v2.mjs';
const finite=Number.isFinite, states=['DESCENTE','PLAT-OU-QUASI-PLAT','MONTEE'];
const flags=()=>({gradeQualified:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false});
export function coarseBand({grade,lower,upper}={}){
 const b=analysisBand(grade),l=analysisBand(lower),u=analysisBand(upper);
 const coarse=x=>x.band===null?null:x.band===0?0:x.band===1?1:2;
 if(b.band===null||l.band===null||u.band===null||lower>grade||upper<grade||[-1,1].some(t=>lower<=t&&upper>=t)||coarse(l)!==coarse(b)||coarse(u)!==coarse(b))return {state:null,status:'INCERTAIN',...flags()};
 return {state:states[coarse(b)],status:'DESCRIPTIVE-CANDIDATE',...flags()};
}
export const COARSE_STUDY=Object.freeze({minWindowM:100,confirmationM:40,stepM:20});
export function createCoarseDiagnostic(){
 const Q=COARSE_STUDY;let pending=null,dist=0;
 const reset=()=>{pending=null;dist=0};
 return Object.freeze({reset,accept({grade,lower,upper,windowM,stepM,continuous,source}={}){
  const refuse=status=>{reset();return {status,state:null,...flags()}};
  // Unknown source, source change, discontinuity or nonqualified GPS envelope
  // never preserves a previous current display. Input uncertainty still a proxy.
  if(continuous!==true||!['GPS-ALTITUDE-INDICATIVE','REPLAY-SYNTHETIC'].includes(source)||!finite(windowM)||windowM<Q.minWindowM||stepM!==Q.stepM)return refuse('INDISPONIBLE');
  const r=coarseBand({grade,lower,upper});if(!r.state)return refuse(r.status);
  const key=source+'|'+r.state;if(key!==pending){pending=key;dist=0}dist+=stepM;
  return dist>=Q.confirmationM?r:{status:'CONFIRMATION',state:null,...flags()};
 }});
}
// Free GPS mode deliberately does not convert an indicative grade to a
// coaching target. No route known, no precomputed grade available.
export function liveSourcePolicy(mode){return {mode,source:mode==='FREE-GPS'?'TELEPHONE-GPS-INDICATIVE-IF-AVAILABLE':'KNOWN-ROUTE-PROFILE-CANDIDATE',duraAltitudeLiveAvailable:false,gradeQualified:false,cadenceTarget:null,voiceAllowed:false,activationAuthorized:false}}
