// Fixed R32H relative holdout protocol. Actual road identity remains unproven.
import {historyPolicy} from './historical-practicability-v1.mjs';
import {ambiguityPolicy,resolveAmbiguousRuns} from './ambiguity-continuity-v1.mjs';
export const maskingPolicy=Object.freeze({windowSamples:7,maskedSamples:5,anchors:2,maxMaskedStepM:historyPolicy.maxStepM,maxOriginalRunM:ambiguityPolicy.maxRunM,joinToleranceM:.0001});
const categories=['MULTIWAY-CLOSE-HEADING','MULTIWAY-ANGULAR','SAME-WAY-COMPLEX','CONFLICT','TOO-MANY','NO-DIRECTION'];
const ck=(b,m)=>{if(!b)throw Error(m)},dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),inc=(o,k,n=1)=>o[k]=(o[k]??0)+n;
const guards=()=>({referenceIsRelative:true,roadIdentityProven:false,referenceIndependentGroundTruth:false,actualGpsLossRateProven:false,surfaceProvenByFit:false,automaticInclusionAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
const allowed=r=>r.candidates.filter(x=>x.allowed&&!x.conflict);
function uniqueWay(r){
 if(r?.status!=='UNIQUE-CANDIDATE-CHAIN'||!r.candidates?.length||r.candidates.some(x=>x.conflict))return null;
 const ways=new Set(allowed(r).map(x=>x.way));return ways.size===1?[...ways][0]:null;
}
const same=(a,b)=>a.way===b.way&&a.from===b.from&&a.to===b.to;
const linked=(a,b,transition)=>same(a,b)||a.to===b.from&&transition(a,b);
function reference(rows,transition){
 const ways=rows.map(uniqueWay);if(ways.some(w=>w===null))return {reason:'REFERENCE-NON-UNIQUE'};
 let frontier=allowed(rows[0]);
 for(const r of rows.slice(1)){frontier=allowed(r).filter(y=>frontier.some(x=>linked(x,y,transition)));if(!frontier.length)return {reason:'REFERENCE-TRANSITION-NON-CORROBOREE'}}
 return {ways};
}
function maskedChord(samples){
 for(let i=1;i<samples.length;i++)if(dist(samples[i-1].b,samples[i].a)>maskingPolicy.joinToleranceM)return {reason:'GEOMETRIE-DISCONTINUE'};
 const mid=samples.slice(1,-1),n=mid.length,from=mid[0].a,to=mid.at(-1).b;
 const originalM=mid.reduce((s,x)=>s+dist(x.a,x.b),0),chordM=dist(from,to);
 if(originalM>maskingPolicy.maxOriginalRunM+1e-6)return {reason:'INTERVALLE-TROP-LONG'};
 if(chordM<.001||chordM/n>maskingPolicy.maxMaskedStepM+1e-6)return {reason:'CORDE-NON-QUALIFIEE'};
 const interp=i=>[from[0]+(to[0]-from[0])*i/n,from[1]+(to[1]-from[1])*i/n];
 return {originalM,chordM,masked:Array.from({length:n},(_,i)=>({a:interp(i),b:interp(i+1)}))};
}
function emptyCategory(){return {samples:0,originalM:0,maskedM:0,suggested:0,agreed:0,disagreed:0,abstained:0}}
const outcomeRate=(n,d)=>d?n/d:null;
export function createMaskAudit({observe,transition,covers=()=>true}={}){
 ck(typeof observe==='function'&&typeof transition==='function'&&typeof covers==='function','MASK-ADAPTER');
 const summary={schema:'R32H-relative-masking-v1',policy:maskingPolicy,windowsConsidered:0,windowsQualified:0,windowExclusions:{},maskedSamples:0,maskedOriginalM:0,maskedChordM:0,partialWindows:0,partialSamples:0,windowsWithAmbiguity:0,windowsAllAgree:0,windowsDisagree:0,windowsAbstain:0,ambiguousWindowsAllAgree:0,ambiguousWindowsDisagree:0,ambiguousWindowsAbstain:0,ambiguousRuns:0,ambiguousRunsAgreed:0,ambiguousRunsDisagreed:0,ambiguousRunsAbstained:0,ambiguousSamples:0,ambiguousSuggested:0,ambiguousAgreed:0,ambiguousDisagreed:0,ambiguousAbstained:0,negativeMissingWindows:0,negativeMissingSuggestions:0,statusSamples:{},uniqueMaskedAgreed:0,uniqueMaskedDisagreed:0,uniqueMaskedUnqualified:0,unknownMaskedSamples:0,byCategory:Object.fromEntries(categories.map(c=>[c,emptyCategory()])),byOutcome:{},...guards()};
 let pending=[];
 function evaluate(window){
  summary.windowsConsidered++;
  const rows=window.map(x=>x.row),samples=window.map(x=>x.sample);
  const ref=reference(rows,transition);if(ref.reason){inc(summary.windowExclusions,ref.reason);return null}
  const chord=maskedChord(samples);if(chord.reason){inc(summary.windowExclusions,chord.reason);return null}
  const maskedRows=chord.masked.map(s=>covers(s)?observe(s):null);
  const seq=[rows[0],...maskedRows,rows.at(-1)],pred=new Map(),runOutcome=new Map();
  let runs=0;
  resolveAmbiguousRuns(seq,{transition,onRun:r=>{
   ck(r.start>=1&&r.end<=seq.length-1,'MASK-RUN-ANCHOR');runs++;
   summary.ambiguousRuns++;
   const ways=r.suggestedWays;
   if(ways===null)summary.ambiguousRunsAbstained++;
   else{
    ck(ways.length===r.end-r.start,'MASK-SUGGESTION-LENGTH');
    const exact=ways.every((w,k)=>w===ref.ways[r.start+k]);
    if(exact)summary.ambiguousRunsAgreed++;else summary.ambiguousRunsDisagreed++;
    for(let i=r.start;i<r.end;i++)pred.set(i,ways[i-r.start]);
   }
   for(let i=r.start;i<r.end;i++)runOutcome.set(i,r.outcome);
  }});
  const noData=resolveAmbiguousRuns([rows[0],...Array(maskingPolicy.maskedSamples).fill(null),rows.at(-1)],{transition});
  summary.negativeMissingWindows++;summary.negativeMissingSuggestions+=noData.suggestedRuns;ck(noData.suggestedRuns===0,'MISSING-DATA-PROMOTED');
  summary.windowsQualified++;summary.maskedSamples+=maskingPolicy.maskedSamples;summary.maskedOriginalM+=chord.originalM;summary.maskedChordM+=chord.chordM;
  let ambiguous=false,different=false,abstain=false;
  for(let i=1;i<=maskingPolicy.maskedSamples;i++){
   const row=seq[i],status=row?.status??'OUTSIDE-COMMON-PACKS',expected=ref.ways[i];inc(summary.statusSamples,status);
   if(status==='AMBIGUOUS'){
    ambiguous=true;summary.ambiguousSamples++;
    const c=summary.byCategory[row.category];ck(c,'MASK-CATEGORY');
    c.samples++;c.originalM+=dist(samples[i].a,samples[i].b);c.maskedM+=row.lengthM;
    const outcome=runOutcome.get(i);ck(outcome,'MASK-OUTCOME');
    const counter=summary.byOutcome[outcome]??(summary.byOutcome[outcome]={samples:0,suggested:0,agreed:0,disagreed:0,abstained:0});counter.samples++;
    if(pred.has(i)){
     c.suggested++;counter.suggested++;summary.ambiguousSuggested++;
     if(pred.get(i)===expected){c.agreed++;counter.agreed++;summary.ambiguousAgreed++}
     else{c.disagreed++;counter.disagreed++;summary.ambiguousDisagreed++;different=true}
    }else{c.abstained++;counter.abstained++;summary.ambiguousAbstained++;abstain=true}
   }else if(status==='UNIQUE-CANDIDATE-CHAIN'){
    const found=uniqueWay(row);
    if(found===null){summary.uniqueMaskedUnqualified++;abstain=true}
    else if(found===expected)summary.uniqueMaskedAgreed++;
    else{summary.uniqueMaskedDisagreed++;different=true}
   }else{summary.unknownMaskedSamples++;abstain=true}
  }
  ck((runs>0)===ambiguous,'MASK-RUN-STATUS');
  if(ambiguous)summary.windowsWithAmbiguity++;
  const kind=different?'Disagree':abstain?'Abstain':'AllAgree';
  summary['windows'+kind]++;if(ambiguous)summary['ambiguousWindows'+kind]++;
  return {qualified:true,ambiguous,allAgree:kind==='AllAgree',...guards()};
 }
 function push(sample,row){
  ck(sample&&Array.isArray(sample.a)&&Array.isArray(sample.b)&&sample.a.length===2&&sample.b.length===2&&[...sample.a,...sample.b].every(Number.isFinite)&&row&&typeof row.status==='string','MASK-SAMPLE');
  pending.push({sample,row});if(pending.length!==maskingPolicy.windowSamples)return null;
  const w=pending;pending=[];return evaluate(w);
 }
 function breakSequence(){if(pending.length){summary.partialWindows++;summary.partialSamples+=pending.length;pending=[]}}
 function result(){
  breakSequence();
  const s=structuredClone(summary),sum=(o)=>Object.values(o).reduce((a,b)=>a+b,0);
  ck(s.windowsQualified+sum(s.windowExclusions)===s.windowsConsidered&&s.windowsAllAgree+s.windowsDisagree+s.windowsAbstain===s.windowsQualified&&s.ambiguousWindowsAllAgree+s.ambiguousWindowsDisagree+s.ambiguousWindowsAbstain===s.windowsWithAmbiguity,'MASK-WINDOW-PARTITION');
  ck(s.maskedSamples===s.windowsQualified*maskingPolicy.maskedSamples&&sum(s.statusSamples)===s.maskedSamples&&s.ambiguousSamples+s.uniqueMaskedAgreed+s.uniqueMaskedDisagreed+s.uniqueMaskedUnqualified+s.unknownMaskedSamples===s.maskedSamples,'MASK-SAMPLE-PARTITION');
  ck(s.ambiguousAgreed+s.ambiguousDisagreed===s.ambiguousSuggested&&s.ambiguousSuggested+s.ambiguousAbstained===s.ambiguousSamples&&s.ambiguousRunsAgreed+s.ambiguousRunsDisagreed+s.ambiguousRunsAbstained===s.ambiguousRuns,'MASK-AMBIGUITY-PARTITION');
  for(const [k,c] of Object.entries(s.byCategory)){
   ck(c.agreed+c.disagreed===c.suggested&&c.suggested+c.abstained===c.samples,'MASK-CATEGORY-PARTITION');
   c.coverage=outcomeRate(c.suggested,c.samples);c.agreementAmongSuggestions=outcomeRate(c.agreed,c.suggested);
  }
  for(const k of ['samples','suggested','agreed','disagreed','abstained'])ck(Object.values(s.byCategory).reduce((n,c)=>n+c[k],0)===s['ambiguous'+(k[0].toUpperCase()+k.slice(1))],'MASK-CATEGORY-TOTAL');
  s.ambiguousCoverage=outcomeRate(s.ambiguousSuggested,s.ambiguousSamples);s.ambiguousAgreementAmongSuggestions=outcomeRate(s.ambiguousAgreed,s.ambiguousSuggested);s.ambiguousRunAgreementAmongSuggestions=outcomeRate(s.ambiguousRunsAgreed,s.ambiguousRunsAgreed+s.ambiguousRunsDisagreed);return s;
 }
 return Object.freeze({push,breakSequence,result});
}
