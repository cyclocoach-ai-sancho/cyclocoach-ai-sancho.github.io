// R35G — combine R35B latency/coverage and R35C paired comparisons on the
// SAME synthetic ride and same numeric samples; no actual evidence promotion.
import {FIELDS,assessFixtureField} from './telemetry-contract.mjs';
import {COMPARISON_PILOTS,compareFixtureAfterStop} from './telemetry-comparison.mjs';
const modes=['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS'];
const ck=(b,m)=>{if(!b)throw Error(m)};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const timeKeys=['slot','measurementAt','receivedAt','consumedAt','clockUncertaintyMs'];
const sampleKeys=[...timeKeys,'value','definition','unit','segment','zeroConfirmed'];
const same=(a,b)=>Object.keys(a).every(k=>a[k]===b[k]);
const flags=()=>({fixtureOnly:true,physicalQualified:false,gradeQualified:false,activationAuthorized:false,coachPrescriptionActive:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false});
const AGG=['distance','elevationGain','elevationLoss'];
// No field can inherit another field's successful review, or evidence from a
// different source, mode or interface revision. The caller cannot supply a
// precomputed successful report; the raw synthetic input is inspected here.
export function reviewFixtureField({fixtureOnly=false,field,source,mode,interfaceRevision,rides=[]}={}){
 ck(fixtureOnly===true&&Object.hasOwn(FIELDS,field)&&FIELDS[field].sources.includes(source)&&modes.includes(mode)&&typeof interfaceRevision==='string'&&interfaceRevision.length>0&&Array.isArray(rides),'FIXTURE-FIELD-SOURCE-MODE');
 const result={field,source,mode,interfaceRevision,priority:FIELDS[field].priority,minimumRides:3,reports:[],...flags()};
 const pilot=COMPARISON_PILOTS[field];
 if(!pilot)return {...result,status:AGG.includes(field)?'AGGREGATE-INTERVAL-REVIEW-REQUIRED':'NO-COMPARISON-PILOT'};
 if(!rides.length)return {...result,status:'NO-EVIDENCE'};
 const ids=new Set();
 for(const r of rides){
  ck(exact(r,['fixtureOnly','ride','field','source','mode','interfaceRevision','stopped','matchingReference','referenceSource','schedule','samples','reference','unperturbed','reconnected','noAccountDependency'])&&r.fixtureOnly===true&&r.field===field&&r.source===source&&r.mode===mode&&r.interfaceRevision===interfaceRevision&&typeof r.ride==='string'&&r.ride.length>0&&!ids.has(r.ride),'FIXTURE-RIDE-BINDING');
  ids.add(r.ride);
  let malformed=0,conflicts=0;const originals=new Map(),timing=[];
  ck(Array.isArray(r.samples),'SAMPLES');
  for(const s of r.samples){
   if(!exact(s,sampleKeys)||!Number.isFinite(s.value)||s.value<FIELDS[field].min||s.value>FIELDS[field].max||s.definition!==pilot.definition||s.unit!==pilot.unit||typeof s.segment!=='string'||!s.segment.length||
    typeof s.zeroConfirmed!=='boolean'||(FIELDS[field].zero&&s.value===0)!==s.zeroConfirmed){malformed++;continue}
   const previous=originals.get(s.slot);
   if(previous){if(!same(previous,s))conflicts++}
   else originals.set(s.slot,s);
   timing.push(Object.fromEntries(timeKeys.map(k=>[k,s[k]])));
  }
  const timed=assessFixtureField(field,[{fixtureOnly:true,ride:r.ride,schedule:r.schedule,samples:timing,unperturbed:r.unperturbed,reconnected:r.reconnected,noAccountDependency:r.noAccountDependency}]).reports[0];
  let comparison=null,comparisonPassed=false,comparisonStatus='NOT-COMPARABLE';
  // Only compare actual, fresh, valid original measurements used by the
  // timing assessment. R35C uses the same timestamp and numerical value.
  if(timed.pass&&!malformed&&!conflicts&&r.stopped===true&&r.matchingReference===true){
   const data=[...originals.values()].sort((a,b)=>a.measurementAt-b.measurementAt).map(s=>({timestamp:s.measurementAt,value:s.value,definition:s.definition,unit:s.unit,segment:s.segment}));
   try{
    comparison=compareFixtureAfterStop({field,fixtureOnly:true,stopped:true,matchingReference:true,referenceSource:r.referenceSource,observed:data,reference:r.reference});
    // A small paired subset must not pass even with perfect value agreement.
    comparisonPassed=comparison.fixtureWithinPilot===true&&comparison.pairs/timed.expected>=.95&&comparison.pairs/comparison.referenceRecords>=.95&&comparison.ambiguous===0;
    comparisonStatus=comparison.status;
   }catch{comparisonStatus='INVALID-COMPARISON'}
  }
  result.reports.push({ride:r.ride,timing:timed,malformed,conflicts,comparison,comparisonStatus,pass:timed.pass===true&&!malformed&&!conflicts&&comparisonPassed});
 }
 const enough=result.reports.length>=3,all=result.reports.every(x=>x.pass);
 return {...result,status:!enough?'INSUFFICIENT-RIDES':!all?'FIXTURE-CRITERIA-NOT-MET':field==='grade'?'ADDITIONAL-GRADE-EVIDENCE-REQUIRED':'FIXTURE-CRITERIA-MET'};
}
// Inventory all fields. A Dura-only field is not investigated through a phone
// source that cannot own it. Nothing in this inventory states that an actual
// connection or a documented COROS protocol exists.
export function createFieldReviewInventory(){
 return Object.entries(FIELDS).map(([field,s])=>({field,priority:s.priority,unit:s.unit,possibleFixtureSources:[...s.sources],
  comparison:COMPARISON_PILOTS[field]?'SERIES-PILOT':AGG.includes(field)?'AGGREGATE-PILOT':'PENDING-PILOT',
  status:'NO-REAL-EVIDENCE',...flags()}));
}
