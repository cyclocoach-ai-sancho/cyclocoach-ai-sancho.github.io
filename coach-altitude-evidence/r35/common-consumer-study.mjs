// R35J — common non-active consumer of R35B/D/E. No actual Dura interface,
// paired devices, navigation changes, storage, target or coach activation.
import {FIELDS,createTelemetryStudy} from './telemetry-contract.mjs';
import {createDirectProviderFixture} from './direct-provider.mjs';
import {createDerivedProviderFixture} from './derived-provider.mjs';
const ms=x=>Number.isSafeInteger(x)&&x>=0;
const ck=(b,m)=>{if(!b)throw Error(m)};
const D='DURA-FIXTURE',modes=['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS'];
const fields=Object.keys(FIELDS);
const directOwners=Object.freeze({heart:'POLAR-FIXTURE',cadence:'WAHOO-FIXTURE',speed:'PHONE-GPS-FIXTURE',altitude:'PHONE-GPS-FIXTURE'});
const duraOwners=Object.freeze(Object.fromEntries(fields.filter(f=>FIELDS[f].sources.includes(D)).map(f=>[f,D])));
const guards=()=>({fixtureOnly:true,physicalQualified:false,duraRealInterfaceVerified:false,gradeQualified:false,coachPrescriptionActive:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null,voiceAllowed:false,navigationSource:'PHONE-GPS',automaticSourceSwitch:false,originalEventModified:false});
const blank=(f,source,status)=>({field:f,unit:FIELDS[f].unit,source,status,value:null,measurementAt:null,receivedAt:null,ageMs:null,confidence:'NONE',newMeasurement:false,eligibleForCoach:false});

export function createCommonConsumerFixture({fixtureOnly=false,explicit=false,atRest=false,mode,sourceMode,wallOrigin,monoOrigin,clockUncertaintyMs,initialEpoch,duraFields}={}){
 ck(fixtureOnly===true&&explicit===true&&atRest===true&&modes.includes(mode)&&['DIRECT',D,'HYBRID-FIXTURE'].includes(sourceMode),'FIXTURE-SOURCE-SELECTION-AT-REST');
 const options={fixtureOnly:true,mode,wallOrigin,monoOrigin,clockUncertaintyMs};
 // Two pure projections of the SAME supplied SAMPLE, no second acquisition
 // or recorder. R35E remains an explicitly partial counter projection.
 const direct=createDirectProviderFixture(options),derived=createDerivedProviderFixture(options);
 const hybrid=sourceMode==='HYBRID-FIXTURE',hasDura=sourceMode!== 'DIRECT';
 if(hybrid)ck(Array.isArray(duraFields)&&duraFields.length>0&&new Set(duraFields).size===duraFields.length&&duraFields.every(f=>Object.hasOwn(duraOwners,f))&&Object.keys(directOwners).some(f=>!duraFields.includes(f)),'EXPLICIT-HYBRID-FIELDS');
 else ck(duraFields===undefined,'HYBRID-FIELDS-ONLY');
 const selectedDura=hybrid?Object.freeze(Object.fromEntries(duraFields.map(f=>[f,D]))):sourceMode===D?duraOwners:{};
 const owners=hybrid?Object.freeze({...directOwners,...selectedDura}):sourceMode===D?duraOwners:directOwners;
 let bus=null,connected=false,lastAt=monoOrigin,state='IDLE',fault=false,freshAfter=monoOrigin,duraFreshAfter=monoOrigin,reason='UNAVAILABLE';
 const shown=new Map(),conflicts=new Map();
 if(hasDura){
  bus=createTelemetryStudy({fixtureOnly:true,mode});
  bus.configure({atRest:true,explicit:true,fieldOwners:selectedDura,at:monoOrigin});
  bus.connect({source:D,epoch:initialEpoch,at:monoOrigin,explicit:true,atRest:true});connected=true
 }else ck(initialEpoch===undefined,'DIRECT-NO-DURA-EPOCH');
 function tick(at){if(!ms(at)||at<lastAt){fault=true;state='HOLD';throw Error('MONOTONIC-CLOCK')}lastAt=at}
 function acceptEvent(event,at){
  tick(at);ck(!fault,'FIXTURE-SESSION-HOLD');
  // R35E checks session state and event shape before any consumer frame.
  try{derived.accept(event,at);if(event.kind==='SAMPLE')direct.accept(event,at)}catch(e){fault=true;state='HOLD';direct.invalidate(at);throw e}
  if(event.kind==='SAMPLE')return;
  {
   direct.invalidate(at);freshAfter=at;
   state={START:'RECORDING',RESUME:'RECORDING',PAUSE:'PAUSED',INTERRUPT:'INTERRUPTED',STOP:'STOPPED'}[event.kind]
  }
 }
 // Only R35B's exact synthetic field envelope is accepted. Structural
 // errors hold the selected simulated source; field-level invalid values
 // remain independently unavailable according to the existing contract.
 function ingestDura(record,at){
  tick(at);ck(hasDura&&state==='RECORDING'&&connected,'SELECTED-RECORDING-DURA-ONLY');
  try{return bus.ingest(record,at)}
  catch{bus.disconnect({source:D,at});connected=false;reason='HOLD-INVALID-ENVELOPE';return {status:reason,...guards()}}
 }
 function disconnectDura(at){
  tick(at);ck(hasDura&&connected,'DURA-NOT-CONNECTED');
  bus.disconnect({source:D,at});connected=false;reason='DURA-DISCONNECTED';return guards()
 }
 function reconnectDura({at,epoch,automatic=false,explicit=false,atRest=false}={}){
  tick(at);ck(hasDura&&!connected&&state!=='STOPPED'&&!fault,'DURA-RECONNECT-STATE');
  if(reason==='HOLD-INVALID-ENVELOPE')ck(explicit===true&&atRest===true,'INVALID-ENVELOPE-RESELECT-AT-REST');
  // Same owner, new epoch, no reset or substitution. R35B validates permission.
  bus.connect({source:D,epoch,at,automatic,explicit,atRest});connected=true;reason='UNAVAILABLE';duraFreshAfter=at;return guards()
 }
 function snapshot(at){
  tick(at);
  const local=direct.snapshot(at),partial=derived.snapshot(at);
  const remote=bus?.snapshot(at),diagnosticFields={},coachInputs={};
  for(const field of fields){
   const owner=owners[field]??null,f=(owner===D?remote:local).observations[field];
   coachInputs[field]=null;
   if(state!=='RECORDING'){diagnosticFields[field]=blank(field,owner,'SESSION-NOT-RECORDING');continue}
   if(owner===null){diagnosticFields[field]=blank(field,null,'UNAVAILABLE');continue}
   if(owner===D&&!connected){diagnosticFields[field]=blank(field,owner,reason);continue}
   if(f.value===null){diagnosticFields[field]={...blank(field,owner,f.status),ageMs:f.ageMs};continue}
   if(f.measurementAt<=freshAfter||owner===D&&f.measurementAt<=duraFreshAfter){diagnosticFields[field]=blank(field,owner,'PRE-RESUME-OR-RECONNECT');continue}
   let comparison='NOT-COMPARABLE';
   // R34H's descriptive conflict thresholds, not a sensor calibration.
   if(owner===D&&['heart','cadence'].includes(field)){
    const d=local.observations[field],sameTime=d.value!==null&&Math.abs(d.measurementAt-f.measurementAt)<=1000;
    if(sameTime){
     comparison=Math.abs(d.value-f.value)>(field==='heart'?5:3)?'DISAGREE':'DESCRIPTIVE-AGREEMENT';
     if(comparison==='DISAGREE')conflicts.set(field,f.measurementAt)
    }
    // A conflicting original stays blocked until a genuinely newer one,
    // even if the contradicting local sensor subsequently disappears.
    if(conflicts.get(field)===f.measurementAt){diagnosticFields[field]={...blank(field,owner,'SOURCE-CONFLICT'),comparison:'DISAGREE'};continue}
   }
   const newMeasurement=shown.get(field)!==f.measurementAt;shown.set(field,f.measurementAt);
   diagnosticFields[field]={...f,newMeasurement,comparison,eligibleForCoach:false};
  }
  return {at,mode,sourceMode,state,fieldOwners:{...owners},diagnosticFields,coachInputs,
   partialLocalCounters:{source:'CALC-FIXTURE',status:fault?'FIXTURE-SESSION-HOLD':partial.status,counters:fault?null:partial.counters,fullDistanceCompared:false,definitionsEquivalenceProven:false},
   ...guards()};
 }
 return Object.freeze({acceptEvent,ingestDura,disconnectDura,reconnectDura,snapshot,...guards()});
}
