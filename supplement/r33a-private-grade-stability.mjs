// Local-only aggregate. Never publish original FIT, filenames, hashes of individual
// rides, positions, individual ride metrics or sensor data.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readFIT,records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {classifyActivity} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--activity.mjs';
import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {analysisBand} from '../coach-altitude-evidence/grade-analysis-policy-v2.mjs';
import {studyPolicy as P,geometryRuns,windowSamples,createGradeStability} from '../coach-altitude-evidence/grade-stability-r33a.mjs';
const [dir,cohortPath,baselinePath,out]=process.argv.slice(2);
if(!dir||!cohortPath||!baselinePath||!out)throw Error('ARGS');
const cohort=JSON.parse(await readFile(cohortPath)),baseline=JSON.parse(await readFile(baselinePath));
if(cohort.schema!=='R33A-cohort-v1'||cohort.sha256.length!==231||new Set(cohort.sha256).size!==231||!cohort.sha256.every(x=>/^[0-9a-f]{64}$/.test(x)))throw Error('COHORT');
const baseStats=()=>({sampled:0,valid:0,changes:0,alternations:0,ridesWithSamples:0});
const stats=()=>({stable:0,uncertain:0,pending:0,unavailable:0,changes:0,alternations:0,displayTransitions:0,presentationTransitions:0,ridesWithStable:0});
const W=P.windows.map(windowMeters=>({windowMeters,raw:baseStats(),candidates:P.minMeters.flatMap(minMeters=>P.margins.map(margin=>({minMeters,margin,counts:stats()})))}));
const types={};let fitRecords=0,altitudeRecords=0,totalGeometryMeters=0,roadRidesWithGeometry=0;
for(const hash of cohort.sha256){
 const raw=await readFile(dir+'/'+hash+'.fit');if(createHash('sha256').update(raw).digest('hex')!==hash)throw Error('HASH');
 const ab=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);checkEnvelope(ab);const m=readFIT(ab),kind=classifyActivity(m).type;
 types[kind]=(types[kind]??0)+1;if(kind!=='road')continue;
 const r=records(m);fitRecords+=r.length;altitudeRecords+=r.filter(x=>Number.isFinite(x.alt)&&x.alt>=-500&&x.alt<=9000).length;
 const g=geometryRuns(r);totalGeometryMeters+=g.acceptedMeters;roadRidesWithGeometry+=+(g.acceptedMeters>0);
 for(const w of W){
  let rideValid=0;const rideStable=w.candidates.map(()=>0);
  for(const run of g.runs){
   const samples=windowSamples(run,{windowMeters:w.windowMeters,stepMeters:P.stepMeters});if(!samples.length)continue;
   let last=null,before=null;const states=w.candidates.map(c=>({engine:createGradeStability({minMeters:c.minMeters,margin:c.margin,stepMeters:P.stepMeters}),lastDisplay:null,lastPresentation:null,lastAnchor:null,beforeAnchor:null,seen:false}));
   for(const s of samples){
    w.raw.sampled++;const b=s?analysisBand(s.grade).band:null;
    if(b===null){last=before=null}else{
     w.raw.valid++;rideValid++;
     if(last!==null&&b!==last){w.raw.changes++;if(before===b)w.raw.alternations++;before=last}
     last=b;
    }
    for(let i=0;i<states.length;i++){
     const st=states[i],c=w.candidates[i].counts,x=st.engine.accept({...s,meters:P.stepMeters});
     if(x.status==='OBSERVATION-STABLE'){
      c.stable++;rideStable[i]++;
      if(x.confirmedChange){c.changes++;if(st.beforeAnchor===x.displayBand)c.alternations++;st.beforeAnchor=st.lastAnchor}
      st.lastAnchor=x.displayBand;
     }else if(x.status==='CLASSE-INCERTAINE')c.uncertain++;
     else if(x.status==='CONFIRMATION-EN-COURS')c.pending++;
     else{c.unavailable++;st.lastAnchor=st.beforeAnchor=null}
     const display=x.status+':'+x.displayBand;
     if(st.seen&&st.lastDisplay!==display)c.displayTransitions++;
     const presentation=x.presentationStatus+':'+x.displayBand;
     if(st.seen&&st.lastPresentation!==presentation)c.presentationTransitions++;
     st.lastPresentation=presentation;st.lastDisplay=display;st.seen=true;
    }
   }
  }
  w.raw.ridesWithSamples+=+(rideValid>0);w.candidates.forEach((c,i)=>c.counts.ridesWithStable+=+(rideStable[i]>0));
 }
}
const prior=baseline.allRoadFiles;
if(types.road!==180||types.indoor!==51||fitRecords!==prior.records||altitudeRecords!==prior.validAltitudeRecords)throw Error('BASELINE-DENOMINATORS');
const rate=(n,km)=>km>0?n/km:null;
const windows=W.map(w=>{
 const km=w.raw.sampled*P.stepMeters/1000,rawRate=rate(w.raw.changes,km);
 return {windowMeters:w.windowMeters,representedKm:km,validKm:w.raw.valid*P.stepMeters/1000,raw:w.raw,rawChangesPerKm:rawRate,rawAlternationsPerKm:rate(w.raw.alternations,km),candidates:w.candidates.map(c=>{
  const q=c.counts; if(q.stable+q.uncertain+q.pending+q.unavailable!==w.raw.sampled)throw Error('COUNT');
  const coverage=q.stable/w.raw.sampled,reduction=rawRate>0?1-q.changes/w.raw.changes:null;
  return {minMeters:c.minMeters,margin:c.margin,stableCoverage:coverage,uncertainCoverage:q.uncertain/w.raw.sampled,pendingCoverage:q.pending/w.raw.sampled,unavailableCoverage:q.unavailable/w.raw.sampled,confirmedChangesPerKm:rate(q.changes,km),confirmedAlternationsPerKm:rate(q.alternations,km),internalStatusTransitionsPerKm:rate(q.displayTransitions,km),presentationTransitionsPerKm:rate(q.presentationTransitions,km),reduction,counts:q};
 })};
});
// Predeclared rule favors short spatial windows rather than maximizing disappearance
// of class changes. A coverage floor and improvement threshold are pilot criteria,
// NOT evidence that removed fluctuations were false or that retained ones are true.
const eligible=windows.flatMap(w=>w.candidates.filter(c=>c.stableCoverage>=P.minimumCoverage&&c.reduction>=P.minimumReduction).map(c=>({...c,windowMeters:w.windowMeters,rawChangesPerKm:w.rawChangesPerKm})));
eligible.sort((a,b)=>a.windowMeters-b.windowMeters||b.stableCoverage-a.stableCoverage||a.minMeters-b.minMeters||a.margin-b.margin);
const selected=eligible[0]??null;
const report={schema:'R33A-private-grade-stability-v1',policy:P,cohort:{uniqueFiles:cohort.sha256.length,types,fitRecords,altitudeRecords,priorAggregateDenominatorsReproduced:true,priorManifestIdentityProven:false,laterFileExcluded:cohort.excludedLaterFileCount},geometry:{acceptedKm:totalGeometryMeters/1000,roadRidesWithGeometry},windows,selected,selection:'First shortest eligible window, then maximum stable coverage, shorter confirmation, smaller margin; floors 45% stable coverage and 30% reduction',rawD72Unchanged:true,physicalUncertaintyCalibrated:false,roadGradeQualified:false,speedOrVamAuthorized:false,cadenceTargetAuthorized:false,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false};
await writeFile(out,JSON.stringify(report,null,2),{mode:0o600});
console.log(JSON.stringify({cohort:report.cohort,geometry:report.geometry,windows:windows.map(w=>({windowMeters:w.windowMeters,km:w.representedKm,rawChangesPerKm:w.rawChangesPerKm,candidates:w.candidates.map(c=>({min:c.minMeters,margin:c.margin,coverage:c.stableCoverage,changes:c.confirmedChangesPerKm,statusTransitions:c.internalStatusTransitionsPerKm,visibleTransitions:c.presentationTransitionsPerKm,reduction:c.reduction}))})),selected},null,2));
