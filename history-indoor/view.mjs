import {durations} from '../migration/legacy/banc-r8l-puissance/power.mjs';
import {policy} from '../migration/legacy/banc-r8o-derive/drift.mjs';
export const modes=['strict','provisional-interior','conditional-candidate','declared-only'];
const nn=x=>Number.isSafeInteger(x)&&x>=0,range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b,ck=(x,code)=>{if(!x)throw Error(code)};
export function projectIndoor(raw,indoorCount){
 ck(raw?.schema==='R8O-history-drift-v1'&&raw.readOnly===true&&raw.allFitIntegrityVerified===true&&raw.primaryCountedOnce===true&&raw.learningEligible===false&&raw.gridChangeAuthorized===false,'SOURCE');
 const p=raw.powerHistory,d=raw.driftHistory;
 ck(p?.schema==='R8L-indoor-power-v1'&&JSON.stringify(p.durations)===JSON.stringify(durations)&&p.maxAcceptedWatts===2000&&p.zeroIncluded===true&&p.ftpEstimated===false&&p.roadPowerEstimated===false&&p.deviceCalibrationVerified===false&&p.learningEligible===false&&p.method==='mean-of-two-recorded-endpoints-per-second','PUISSANCE-METHODE');
 ck(d?.schema==='R8O-indoor-drift-v1'&&Object.entries(policy).every(([k,v])=>d.policy?.[k]===v)&&d.minRidesForMedian===3&&d.withinRide===true&&d.nonOverlapping===true&&d.environmentControlled===false&&d.recoveryEstimated===false&&d.fitnessChangeInferred===false&&d.learningEligible===false,'DERIVE-METHODE');
 const groups={};let count=0;
 for(const mode of modes){
  const a=p.modes?.[mode],b=d.modes?.[mode],q=raw.timing?.indoor?.[mode],v=raw.driftSport?.[mode],w=raw.powerSport?.[mode];
  ck(a&&b&&q&&v&&w&&[a.files,a.filesWithPower,a.seconds,a.positiveSeconds,a.aboveLimitIntervals,a.longestRun,b.files,b.filesWithCandidates,b.filesWithComparable,b.validSeconds,b.candidates,b.powerRejected,b.cadenceRejected,b.comparable].every(nn),'INVENTAIRE');
  ck(a.files===b.files&&a.files===q.files&&a.filesWithPower<=a.files&&a.positiveSeconds<=a.seconds&&a.longestRun<=a.seconds&&a.seconds<=q.seconds.power&&a.positiveSeconds<=q.seconds.positivePower&&(a.filesWithPower===0)===(a.seconds===0),'COUVERTURE');
  ck(b.filesWithComparable<=b.filesWithCandidates&&b.filesWithCandidates<=b.files&&b.filesWithCandidates<=b.candidates&&b.filesWithComparable<=b.comparable&&b.comparable+b.powerRejected+b.cadenceRejected===b.candidates&&b.candidates*1200<=b.validSeconds&&b.validSeconds<=Math.min(q.seconds.heart,q.seconds.positivePower,q.seconds.positiveCadence),'DERIVE-COMPTES');
  let last=a.filesWithPower;
  const power=durations.map(seconds=>{
   const files=a.byDuration?.[seconds],watts=w[seconds];
   ck(nn(files)&&files<=last&&(files>0)===(a.longestRun>=seconds)&&(files===0?watts===null:range(watts,0,2000)),'PUISSANCE-COURBE');last=files;
   return {seconds,files,watts};
  });
  const enough=b.filesWithComparable>=3,metrics=[v.driftPercent,v.hrDelta,v.meanPower,v.meanCadence];
  ck(enough?Number.isFinite(v.driftPercent)&&range(v.hrDelta,-185,185)&&range(v.meanPower,40,2000)&&range(v.meanCadence,30,150):metrics.every(x=>x===null),'DERIVE-MEDIANE');
  if(mode==='declared-only')ck(a.seconds===0&&b.validSeconds===0,'CHRONOMETRE');
  count+=a.files;
  groups[mode]={files:a.files,filesWithPower:a.filesWithPower,seconds:a.seconds,positiveSeconds:a.positiveSeconds,longestRun:a.longestRun,power,drift:{validSeconds:b.validSeconds,candidates:b.candidates,comparable:b.comparable,filesWithComparable:b.filesWithComparable,powerRejected:b.powerRejected,cadenceRejected:b.cadenceRejected,available:enough,driftPercent:v.driftPercent,hrDelta:v.hrDelta,meanPower:v.meanPower,meanCadence:v.meanCadence}};
 }
 ck(nn(indoorCount)&&count===indoorCount&&raw.primary?.indoor?.files===indoorCount,'TOTAL');
 return {schema:'R23I-indoor-v1',indoorCount,groups,ftpEstimated:false,fitnessChangeInferred:false,recoveryEstimated:false,roadPowerEstimated:false,activationAuthorized:false};
}
export function select(view,mode){ck(view?.schema==='R23I-indoor-v1'&&modes.includes(mode),'FILTRE');return view.groups[mode]}
