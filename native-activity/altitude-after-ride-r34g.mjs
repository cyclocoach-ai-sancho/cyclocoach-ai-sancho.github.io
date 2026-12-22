// After STOP only, read-only paired telephone GPS vs exact original FIT altitude.
// The FIT field is not automatically a barometric reference or road truth.
import {inspectFitOriginal,evaluateFitMatch,FIT_EPOCH_MS} from './r32w/fit-reconciliation.mjs';
import {verifyJournal} from './r32r/journal.mjs';
import {nativeRollingStep} from './r32v/altitude-native.mjs';
import {readFIT,records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {metres} from '../coach-route-weather/legacy/gpx.mjs';
export const comparisonRules=Object.freeze({timeToleranceMs:1000,positionToleranceM:10,minBiasPairs:60,windowM:100,minWindows:3});
const Q=comparisonRules,finite=Number.isFinite,validZ=z=>finite(z)&&z>=-500&&z<=9000,coord=p=>finite(p?.lat)&&finite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const flags=()=>({sourceModified:false,automaticMerge:false,referenceIndependentProven:false,fitBarometricProvenanceVerified:false,gradeQualified:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false});
function metrics(xs,min){const n=xs.length;return {count:n,mean:n>=min?xs.reduce((a,b)=>a+b,0)/n:null,meanAbsolute:n>=min?xs.reduce((a,b)=>a+Math.abs(b),0)/n:null}}
export async function compareAfterRide(journal,fitBytes,{explicit=false,mode,fitAltitudeSource='FIT-ALTITUDE-UNKNOWN',signal}={}){
 if(explicit!==true||mode!=='FREE-GPS'||!['FIT-ALTITUDE-UNKNOWN','FIT-BAROMETRIC-DECLARED','FIT-MNT-CORRECTED'].includes(fitAltitudeSource)||!(fitBytes instanceof Uint8Array))throw Error('FREE-GPS-REVIEW');
 const v=await verifyJournal(journal.header,journal.rows);if(v.header.status!=='STOPPED')throw Error('STOP-REQUIRED');
 const raw=fitBytes.slice(),f=await inspectFitOriginal(raw,{explicit:true,signal}),e=await evaluateFitMatch(v,f,{signal});
 if(e.status!=='CONCORDANCE-CANDIDATE')return {status:'MATCH-REVIEW',reason:e.reason??e.status,fitAltitudeSource,...flags()};
 // Only actually observed rolling native samples, and chronological unique
 // matched original FIT records with a strict time and geometry guard.
 const fit=records(readFIT(raw.buffer)),matches=new Map(),deltas=[];let cursor=0,lastMatched=-1,previous=null,rollingM=0,pairedM=0,paired=0,withAltitude=0,rollingPoints=new Set(),lastWindow=null,windowDistance=0,windows=[];
 function flush(){lastWindow=null;windowDistance=0}
 function pair(p){
  if(matches.has(p.timestamp))return matches.get(p.timestamp);
  while(cursor<fit.length&&FIT_EPOCH_MS+fit[cursor].time*1000<p.timestamp-Q.timeToleranceMs)cursor++;
  let best=-1,distTime=Infinity,tied=false;
  for(let i=Math.max(cursor,lastMatched+1);i<fit.length&&FIT_EPOCH_MS+fit[i].time*1000<=p.timestamp+Q.timeToleranceMs;i++){
   const x=fit[i],dt=Math.abs(FIT_EPOCH_MS+x.time*1000-p.timestamp);
   if(!coord(x)||metres(p,x)>Q.positionToleranceM)continue;
   if(dt<distTime){best=i;distTime=dt;tied=false}else if(dt===distTime)tied=true
  }
  let out=null;
  if(best>=0&&!tied){lastMatched=best;paired++;const x=fit[best];if(validZ(p.altitudeM)&&validZ(x.alt)){withAltitude++;deltas.push(p.altitudeM-x.alt);out={i:best,phone:p.altitudeM,fit:x.alt,ts:p.timestamp}}}
  matches.set(p.timestamp,out);return out;
 }
 for(const {event:ev} of v.rows){
  if(signal?.aborted)throw Error('INTERRUPTED');
  const st=nativeRollingStep(previous,ev);previous=ev;
  if(!st){flush();continue}
  rollingM+=st.dx;rollingPoints.add(st.a.gps.timestamp);rollingPoints.add(st.b.gps.timestamp);
  const a=pair(st.a.gps),b=pair(st.b.gps);
  if(!a||!b||b.i!==a.i+1||Math.abs(b.phone-a.phone)>8||Math.abs(b.fit-a.fit)>8){flush();continue}
  pairedM+=st.dx;
  if(!lastWindow||lastWindow.last.ts!==a.ts){flush();lastWindow={start:a,last:a}}
  lastWindow.last=b;windowDistance+=st.dx;
  if(windowDistance>=Q.windowM){const phone=100*(b.phone-lastWindow.start.phone)/windowDistance,reference=100*(b.fit-lastWindow.start.fit)/windowDistance;if(Math.abs(phone)<=35&&Math.abs(reference)<=35)windows.push({distanceM:windowDistance,phoneGrade:phone,fitGrade:reference,deltaPP:phone-reference});flush()}
 }
 const usable=withAltitude>=Q.minBiasPairs;
 return {status:usable?'DESCRIPTIVE-PAIRED-ALTITUDE':'INSUFFICIENT-PAIRED-ALTITUDE',mode,fitAltitudeSource,phoneAltitudeSource:'GPS-POSITION-ALTITUDE',fixture:v.header.provenance==='FIXTURE',rollingM,pairedM,rollingPoints:rollingPoints.size,pairedRecords:paired,altitudePairs:withAltitude,pairedAltitudeFraction:rollingPoints.size?withAltitude/rollingPoints.size:null,pairedRollingFraction:rollingM?pairedM/rollingM:null,altitudeDifferenceM:metrics(deltas,Q.minBiasPairs),slopeDifferencePP:metrics(windows.map(w=>w.deltaPP),Q.minWindows),windows,sourceHead:v.header.head,fitSha256:f.sha256,...flags()};
}
