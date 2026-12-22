// R33K: sensitivity/latency BENCH ONLY. Uses exact R33A engine without changing
// raw D72, calibration, targets, navigation or any field bank. Synthetic truth
// describes fabricated geometry, not road-grade truth in real FIT data.
import {analysisBand} from './grade-analysis-policy-v2.mjs';
import {studyPolicy as P,windowSamples,createGradeStability} from './grade-stability-r33a.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const rate=(a,b)=>b>0?a/b:null;
const flags=()=>({physicalUncertaintyCalibrated:false,roadGradeQualified:false,speedOrVamAuthorized:false,cadenceTargetAuthorized:false,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false});
const policies=()=>P.windows.flatMap(windowMeters=>P.minMeters.flatMap(minMeters=>P.margins.map(margin=>({windowMeters,minMeters,margin,stepMeters:P.stepMeters}))));
// All profiles and grid fixed before running; no individual FIT data.
export const scenarios=Object.freeze([
 {name:'LONG-STEPS',runs:[{blocks:[[400,0],[400,1.7],[400,3.5],[400,5.5],[400,7.5],[400,9.5],[400,12],[400,-2]],noise:'none'}]},
 {name:'SHORT-STEPS',runs:[{blocks:[[300,0],[40,5.5],[80,0],[80,5.5],[80,0],[120,5.5],[300,0]],noise:'none'}]},
 {name:'NEAR-BOUNDARIES',runs:[{blocks:[[300,.9],[300,1],[300,1.1],[300,2.4],[300,2.5],[300,2.6],[300,-.9],[300,-1],[300,-1.1]],noise:'none'}]},
 {name:'QUANTIZED-STEPS',runs:[{blocks:[[400,0],[400,1.7],[400,3.5],[400,5.5],[400,7.5],[400,9.5],[400,12],[400,-2]],noise:'quantized'}]},
 {name:'RAMP',runs:[{blocks:[[300,0],[40,.5],[40,1.5],[40,2.5],[40,3.5],[40,4.5],[40,5.5],[40,6.5],[40,7.5],[40,8.5],[40,9.5],[40,10.5],[400,12]],noise:'quantized'}]},
 {name:'DISCONTINUITY',runs:[{blocks:[[400,5.5]],noise:'none'},{blocks:[[400,-2],[400,3.5]],noise:'none'}]}
]);
function geometry(run){
 let s=0,z=100;const truth=[],points=[{s:0,z}];
 const observed=(a,x)=>run.noise==='quantized'?Math.round((a+.05*Math.sin(x/17))/.2)*.2:a;
 for(const [length,grade] of run.blocks){
  ck(Number.isInteger(length)&&length>0&&length%5===0&&Number.isFinite(grade),'SYNTHETIC-BLOCK');
  const start=s,band=analysisBand(grade).band;ck(band!==null,'SYNTHETIC-BAND');
  for(let i=0;i<length/5;i++){s+=5;z+=grade*5/100;points.push({s,z:observed(z,s)})}
  truth.push({start,end:s,grade,band});
 }
 return {points,truth};
}
function forPolicy(scenario,p){
 let samples=0,rawMatch=0,stable=0,stableMatch=0,wrongStable=0,visibleChanges=0,confirmedChanges=0,transitions=0,censored=0;
 const latencies=[],perTransition=[];
 for(const run of scenario.runs){
  const g=geometry(run),engine=createGradeStability(p),w=windowSamples(g.points,p);
  let prev=null;const firstCorrect=new Map();
  for(let i=0;i<w.length;i++){
   const s=p.windowMeters+i*p.stepMeters;const j=g.truth.findIndex((b,k)=>s>=b.start&&(s<b.end||k===g.truth.length-1&&s<=b.end+1e-8));ck(j>=0,'SYNTHETIC-SAMPLE');
   const b=g.truth[j],x=engine.accept({...w[i],meters:p.stepMeters});
   samples++;rawMatch+=+(x.rawBand===b.band);
   if(x.status==='OBSERVATION-STABLE'){
    stable++;if(x.displayBand===b.band){stableMatch++;if(!firstCorrect.has(j))firstCorrect.set(j,s-b.start)}else wrongStable++;
   }
   if(x.confirmedChange)confirmedChanges++;
   const v=x.presentationStatus+':'+x.displayBand;
   if(prev!==null&&v!==prev)visibleChanges++;
   prev=v;
  }
  for(let j=1;j<g.truth.length;j++){
   const b=g.truth[j];if(b.band===g.truth[j-1].band)continue;
   transitions++;const d=firstCorrect.get(j);if(d===undefined){censored++;perTransition.push({length:b.end-b.start,latency:null})}else{latencies.push(d);perTransition.push({length:b.end-b.start,latency:d})}
  }
 }
 ck(stableMatch+wrongStable===stable&&transitions===censored+latencies.length,'SYNTHETIC-COUNTS');
 const sorted=[...latencies].sort((a,b)=>a-b);
 return {samples,stable,stableMatch,wrongStable,rawMatch,visibleChanges,confirmedChanges,coverage:rate(stable,samples),stableAgreement:rate(stableMatch,stable),rawAgreement:rate(rawMatch,samples),transitions,censored,observedLatencies:latencies.length,medianLatencyMeters:sorted.length?sorted[Math.floor((sorted.length-1)/2)]:null,maxLatencyMeters:sorted.at(-1)??null,perTransition};
}
export function runSyntheticStudy(){
 return {schema:'R33K-synthetic-sensitivity-v1',geometry:'fabricated 5m segments, true band at sample endpoint; transition latency measured until first correct stable sample before block ends; censored transitions retained',scenarios:scenarios.map(x=>({name:x.name,policies:policies().map(p=>({...p,...forPolicy(x,p)}))})),...flags()};
}
// Re-check R33A aggregate counts independently; private input never published.
// Compare each candidate with raw transitions of its SAME window; no cross-
// window physical inference and no new FIT reading/claim of independence.
export function reviewPriorAggregate(r){
 ck(r?.schema==='R33A-private-grade-stability-v1'&&Array.isArray(r.windows)&&r.windows.length===P.windows.length,'AGGREGATE');
 const all=[];for(let i=0;i<r.windows.length;i++){
  const w=r.windows[i],n=w.raw?.sampled;
  ck(w.windowMeters===P.windows[i]&&Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(w.raw.changes)&&w.raw.changes>0&&w.candidates.length===6,'AGGREGATE-WINDOW');
  for(const [j,c] of w.candidates.entries()){
   const q=c.counts;ck(c.minMeters===P.minMeters[Math.floor(j/2)]&&c.margin===P.margins[j%2]&&['stable','pending','uncertain','unavailable','changes','presentationTransitions'].every(k=>Number.isSafeInteger(q[k])&&q[k]>=0),'AGGREGATE-CANDIDATE');
   ck(q.stable+q.pending+q.uncertain+q.unavailable===n,'AGGREGATE-COUNTS');
   const stable=rate(q.stable,n),reduction=1-q.changes/w.raw.changes,visibleRatio=q.presentationTransitions/w.raw.changes;
   ck(Math.abs(stable-c.stableCoverage)<1e-12&&Math.abs(reduction-c.reduction)<1e-12,'AGGREGATE-RATES');
   all.push({windowMeters:w.windowMeters,minMeters:c.minMeters,margin:c.margin,stableCoverage:stable,confirmedReduction:reduction,visibleVsSameWindowRaw:visibleRatio});
  }
 }
 const pilot=all.find(p=>p.windowMeters===100&&p.minMeters===40&&p.margin===.15);
 return {schema:'R33K-prior-aggregate-review-v1',candidates:all.length,majorityCoverage:all.filter(p=>p.stableCoverage>=.5).length,majorityAndNoMoreVisibleTransitions:all.filter(p=>p.stableCoverage>=.5&&p.visibleVsSameWindowRaw<=1).length,bestCoverage:Math.max(...all.map(x=>x.stableCoverage)),pilot,all,priorCohortReprocessed:false,...flags()};
}
