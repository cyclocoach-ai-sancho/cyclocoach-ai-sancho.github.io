// R31C2: geometric description, not a time qualification or a coaching decision.
import {records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {geometryBlocks} from '../climb-catalog/segments-v2.mjs';
import {qualify,selectGate} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {summarizeBlocks,policy} from './view.mjs';
const MODES=['strict','provisional-interior','conditional-candidate','declared-only'];
const labels=['Descente','0 %','1–2 %','3–4 %','5–6 %','7–8 %','9–10 %','11 % et +','Inconnue'];
const names={gentle:['0 %','1–2 %'],climb:['3–4 %','5–6 %','7–8 %','9–10 %'],steep:['7–8 %','9–10 %','11 % et +']};
const fail=m=>{throw Error(m)};
const flags=()=>({trainingPrescribed:false,activationAuthorized:false,navigationAuthorized:false,roadGradeQualified:false,speedOrVamAuthorized:false,cadenceTargetAuthorized:false});
function interval(bands,ls){const lo=bands.filter(b=>ls.includes(b.label)).reduce((n,b)=>n+b.fraction,0),unknown=bands[8].fraction;return {min:lo,max:Math.min(1,lo+unknown)}}
function sanitized(summary){
 if(!summary||summary.coverage===null||summary.bands===null)return null;
 if(!Number.isFinite(summary.coverage)||summary.coverage<0||summary.coverage>1||summary.bands.length!==9||summary.bands.some((b,i)=>b.label!==labels[i]||!Number.isFinite(b.fraction)||b.fraction<0||b.fraction>1)||Math.abs(summary.bands.reduce((n,b)=>n+b.fraction,0)-1)>1e-8||Math.abs(1-summary.bands[8].fraction-summary.coverage)>1e-8)fail('BANDS');
 return {coverage:summary.coverage,bands:summary.bands.map(b=>({...b})),ranges:Object.fromEntries(Object.entries(names).map(([k,ls])=>[k,interval(summary.bands,ls)]))};
}
export function describeRelief(messages,kind){
 if(kind!=='road')return {mode:null,profile:null,eligible:false,reason:'NOT-ROAD',...flags()};
 const gate=selectGate(messages),q=qualify(messages,kind,{gate}),declared=messages.find(x=>x.global===18)?.fields?.[9];
 if(!MODES.includes(gate.mode))fail('MODE');
 let profile=null;
 if(q.ordered&&gate.windows.length&&gate.mode!=='declared-only'){
  const blocks=geometryBlocks(records(messages),gate.windows),summary=summarizeBlocks(blocks,Number.isFinite(declared)?declared/100:null);
  if(summary.seconds>q.result.seconds.roadGeometry)fail('GEOMETRY');
  profile=sanitized(summary);
 }
 const eligible=profile!==null&&profile.coverage>=policy.minCoverage;
 return {mode:gate.mode,profile,eligible,confidence:eligible?(gate.mode==='strict'?'STRICT-TIMING-DESCRIPTIVE':'CONDITIONAL-TIMING-DESCRIPTIVE'):null,reason:eligible?'DESCRIPTIVE-RELIEF':!q.ordered?'UNORDERED':gate.mode==='declared-only'?'NO-QUALIFIED-WINDOW':profile===null?'GEOMETRY-UNKNOWN':'COVERAGE-BELOW-80',...flags()};
}
// Caller supplies one already deduplicated historical ride per item; prefer better timing on
// same local day, then more covered distance, then latest start. Never pool timed performance.
export function referenceProfiles(items){
 if(!Array.isArray(items))fail('ITEMS');
 const seen=new Set(),days=new Map(),modeCounts=Object.fromEntries(MODES.map(m=>[m,0]));
 const quality=m=>m==='strict'?2:m==='provisional-interior'?1:0;
 for(const {id,day,start,evidence} of items){
  if(typeof id!=='string'||seen.has(id)||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isSafeInteger(start)||!evidence||evidence.activationAuthorized!==false||evidence.roadGradeQualified!==false)fail('ITEM');
  seen.add(id);
  if(!evidence.eligible)continue;
  if(!MODES.includes(evidence.mode)||evidence.mode==='declared-only'||!evidence.profile||evidence.profile.coverage<policy.minCoverage)fail('ELIGIBILITY');
  const p=sanitized(evidence.profile),candidate={id,day,start,mode:evidence.mode,profile:p};modeCounts[evidence.mode]++;
  const old=days.get(day);
  if(!old||quality(candidate.mode)>quality(old.mode)||(quality(candidate.mode)===quality(old.mode)&&(p.coverage>old.profile.coverage||(p.coverage===old.profile.coverage&&(start>old.start||(start===old.start&&id<old.id))))))days.set(day,candidate);
 }
 const values=[...days.values()];
 const sorted=values.sort((a,b)=>a.profile.ranges.climb.min-b.profile.ranges.climb.min||a.profile.ranges.climb.max-b.profile.ranges.climb.max||a.start-b.start||a.id.localeCompare(b.id));
 const n=sorted.length,ready=n>=policy.minDays,low=ready?sorted[Math.floor((n-1)/3)]:null,mid=ready?sorted[Math.floor((n-1)/2)]:null,high=ready?sorted[Math.ceil(2*(n-1)/3)]:null;
 const gap=ready?high.profile.ranges.climb.min-low.profile.ranges.climb.max:null;
 const publicRef=r=>r?{id:r.id,mode:r.mode,profile:r.profile}:null;
 // Quantiles describe references, not an exercise goal. Unknown distance is not flat.
 return {eligibleRides:Object.values(modeCounts).reduce((a,b)=>a+b,0),distinctDays:n,modeCounts,selectedModeCounts:sorted.reduce((m,r)=>(m[r.mode]=(m[r.mode]??0)+1,m),{}),ready,contrastConservative:ready&&gap>=policy.contrast,contrastLowerBound:gap,references:ready?{lowerRelief:publicRef(low),middleRelief:publicRef(mid),higherRelief:publicRef(high)}:null,...flags()};
}
// Compare a candidate and historical reference on the same relief bands; all unknown
// length propagates as an interval. No geographical identity/performance assumption.
export function compareDescriptive(candidate,reference){
 const a=sanitized(candidate),b=sanitized(reference);
 if(!a||!b)return {status:'UNDETERMINED',ranges:null,...flags()};
 const ranges=Object.fromEntries(Object.keys(names).map(k=>[k,{min:a.ranges[k].min-b.ranges[k].max,max:a.ranges[k].max-b.ranges[k].min}]));
 return {status:a.coverage>=policy.minCoverage&&b.coverage>=policy.minCoverage?'DESCRIPTIVE-COMPARISON':'PARTIAL-DESCRIPTION',ranges,...flags()};
}
