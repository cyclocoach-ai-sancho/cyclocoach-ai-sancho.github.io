// Compact declared context for the independent R29A5 field pilot.
// Never infer physical screen state, precise location, or battery settings from JS.
import {protocolDigest} from '../field-protocol-v2.mjs';
export const addendumDigest='2498a772918ec6ec4dbbacf1044023df16103a77d7cfc573215749866076ea3d';
const ck=(b,m)=>{if(!b)throw Error(m)},version=x=>typeof x==='string'&&(/^[0-9]{1,3}(\.[0-9]{1,6}){0,3}$/.test(x)||x==='UNKNOWN');
const modes=['SCREEN-VISIBLE-DIMMED-DECLARED','SCREEN-HIDDEN-DECLARED'];
const guards=()=>({deviceStateVerified:false,preciseLocationVerified:false,screenPhysicalStateVerified:false,soundAudibilityProven:false,sameRideProven:false,rawDataRetained:false,activationAuthorized:false,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
const tri=x=>['YES','NO','UNKNOWN'].includes(x);
export function createFieldContext(input,capturedAt){
 ck(input&&Number.isSafeInteger(capturedAt)&&capturedAt>0&&modes.includes(input.mode)&&version(input.androidVersion)&&version(input.chromeVersion),'CONTEXT');
 ck(['INSTALLED-PWA','CHROME-TAB','UNKNOWN'].includes(input.launchMode)&&['DISABLED','ENABLED','UNKNOWN'].includes(input.batteryOptimization)&&['PRECISE','APPROXIMATE','DENIED','UNKNOWN'].includes(input.locationPermission),'DEVICE-DECLARATION');
 for(const k of ['soundTestHeard','externalTimerReady','phoneFixed','airplaneMode','wifiOff','bluetoothOn','gpsOn','stationary'])ck(tri(input[k]),'CHECK-'+k);
 const reasons=[];
 for(const k of ['androidVersion','chromeVersion','launchMode'])if(input[k]==='UNKNOWN')reasons.push(k);
 if(input.batteryOptimization!=='DISABLED')reasons.push('BATTERY-OPTIMIZATION');
 if(input.locationPermission!=='PRECISE')reasons.push('PRECISE-LOCATION');
 for(const k of ['soundTestHeard','externalTimerReady','phoneFixed','airplaneMode','wifiOff','bluetoothOn','gpsOn','stationary'])if(input[k]!=='YES')reasons.push(k);
 const doc={schema:'CCAI-R31F-field-context-v1',baseProtocolDigest:protocolDigest,addendumDigest,capturedAt,mode:input.mode,androidVersion:input.androidVersion,chromeVersion:input.chromeVersion,launchMode:input.launchMode,batteryOptimization:input.batteryOptimization,locationPermission:input.locationPermission};
 for(const k of ['soundTestHeard','externalTimerReady','phoneFixed','airplaneMode','wifiOff','bluetoothOn','gpsOn','stationary'])doc[k]=input[k];
 return {...doc,preflight:{status:reasons.length?'REVIEW':'DECLARED-CONTEXT-COMPLETE',reasons},...guards()};
}
export function attachContextToPassiveReports(contexts,reports){
 ck(Array.isArray(contexts)&&Array.isArray(reports)&&contexts.length<=2&&reports.length<=2,'REPORTS');
 const rows=[],used=new Set();
 for(const r of reports){
  ck(r?.schema==='CCAI-passive-evidence-v2'&&r.protocolDigest===protocolDigest&&r.guided?.revision==='R29A5'&&modes.includes(r.mode)&&Number.isSafeInteger(r.extra?.phoneStartUnixMs)&&r.activationAuthorized===false,'PASSIVE-REPORT');
  ck(!used.has(r.mode),'DUPLICATE-PHASE');used.add(r.mode);
  const a=contexts.filter(c=>c.mode===r.mode);ck(a.length<=1,'DUPLICATE-CONTEXT');
  const c=a[0];let state='NO-CONTEXT';
  if(c){const v=createFieldContext(c,c.capturedAt);ck(c.schema===v.schema&&c.baseProtocolDigest===protocolDigest&&c.addendumDigest===addendumDigest,'CONTEXT-DIGEST');
   // Temporal compatibility is only an association candidate. 45 minutes is a
   // pilot preflight window, not a sensor clock synchronization proof.
   const delta=r.extra.phoneStartUnixMs-v.capturedAt;
   state=delta<0||delta>45*60000?'CONTEXT-NOT-PRECEDING-OR-STALE':v.preflight.status!=='DECLARED-CONTEXT-COMPLETE'?'DECLARATIONS-INCOMPLETE':r.guided.soundConfirmedByUser!==true||r.guided.externalTimerDeclared!==true?'PASSIVE-SOUND-OR-TIMER-NOT-CONFIRMED':'DECLARED-CONTEXT-CANDIDATE';
   rows.push({mode:r.mode,state,context:v,passivePilotStatus:r.pilot?.status==='PILOT-CRITERIA-OK'?'PILOT-CRITERIA-OK':'REVIEW',associationProven:false});continue
  }
  rows.push({mode:r.mode,state,context:null,passivePilotStatus:'REVIEW',associationProven:false});
 }
 return {schema:'CCAI-R31F-context-association-v1',phases:rows,contextComplete:rows.length===2&&rows.every(r=>r.state==='DECLARED-CONTEXT-CANDIDATE'),...guards()};
}
