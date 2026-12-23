// R35B. Isolated synthetic study. No transport, account, permission, GPS control,
// storage, prescription, route changes, or device-specific command.
// Each field has one explicit owner; no implicit value substitution.
const spec=(priority,unit,sources,{min=-Infinity,max=Infinity,cumulative=false,zero=false}={})=>
 Object.freeze({priority,unit,sources:Object.freeze(sources),min,max,cumulative,zero,maxAgeMs:2000});
const D='DURA-FIXTURE',G='PHONE-GPS-FIXTURE',P='POLAR-FIXTURE',W='WAHOO-FIXTURE',C='CALC-FIXTURE',B='BAROMETER-FIXTURE',R='ROUTE-PROFILE-FIXTURE';
export const FIELDS=Object.freeze({
 grade:spec('P0','%',[D,C],{min:-100,max:100,zero:true}),
 altitude:spec('P0','m',[D,G,B],{min:-1000,max:10000}),
 speed:spec('P0','m/s',[D,G,C],{min:0,max:100,zero:true}),
 activeTime:spec('P0','s',[D,C],{min:0,cumulative:true}),
 totalTime:spec('P0','s',[D,C],{min:0,cumulative:true}),
 heart:spec('P0','bpm',[D,P],{min:1,max:300}),
 cadence:spec('P0','rpm',[D,W],{min:0,max:300,zero:true}),
 distance:spec('P1','m',[D,G,C],{min:0,cumulative:true}),
 meanSpeed:spec('P1','m/s',[D,C],{min:0,max:100}),
 maxSpeed:spec('P1','m/s',[D,C],{min:0,max:100,cumulative:true}),
 elevationGain:spec('P1','m',[D,C],{min:0,cumulative:true}),
 elevationLoss:spec('P1','m',[D,C],{min:0,cumulative:true}),
 profileGradeAhead:spec('P2','%',[R],{min:-100,max:100,zero:true}),
 profileAltitude:spec('P2','m',[R],{min:-1000,max:10000}),
 movingTime:spec('P2','s',[D,C],{min:0,cumulative:true}),
 pausedTime:spec('P2','s',[D,C],{min:0,cumulative:true}),
 meanHeart:spec('P2','bpm',[D,C],{min:1,max:300}),
 maxHeart:spec('P2','bpm',[D,C],{min:1,max:300,cumulative:true}),
 meanCadence:spec('P2','rpm',[D,C],{min:0,max:300}),
 maxCadence:spec('P2','rpm',[D,C],{min:0,max:300,cumulative:true}),
 verticalSpeed:spec('P2','m/s',[D,C]),
 lapTime:spec('P2','s',[D,C],{min:0}),
 lapDistance:spec('P2','m',[D,C],{min:0}),
 lapCount:spec('P2','count',[D,C],{min:0,cumulative:true}),
 temperature:spec('P2','°C',[D],{min:-100,max:100}),
 // Dura-specific or measured power fields, only when source really supports them.
 power:spec('P2','W',[D],{min:0}),
 normalizedPower:spec('P2','W',[D],{min:0}),
 energy:spec('P2','kcal',[D],{min:0,cumulative:true}),
 trainingLoad:spec('P2','score',[D],{min:0}),
 aerobicEffect:spec('P2','score',[D],{min:0}),
 anaerobicEffect:spec('P2','score',[D],{min:0}),
});
export const ALL_SOURCES=Object.freeze([D,G,P,W,C,B,R]);
const MODES=['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX','FREE-GPS'];
const ms=x=>Number.isSafeInteger(x)&&x>=0;
const own=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const ok=(b,msg)=>{if(!b)throw Error(msg)};
const guard=()=>({simulationOnly:true,physicalQualified:false,gradeQualified:false,coachPrescriptionActive:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false,navigationSource:'PHONE-GPS',duraRealInterfaceVerified:false});
const fields=Object.keys(FIELDS);
const isSource=s=>ALL_SOURCES.includes(s);
const allowedEpoch=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(s);
const same=(a,b)=>a&&b&&Object.keys(a).every(k=>a[k]===b[k]);
const unavailable=(f,status,source=null,ageMs=null)=>({field:f,value:null,unit:FIELDS[f].unit,source,status,ageMs,confidence:'NONE',measurementAt:null,receivedAt:null});
export function createTelemetryStudy({mode,fixtureOnly=false}={}){
 ok(fixtureOnly===true&&MODES.includes(mode),'FIXTURE-ONLY');
 let owners={},connections=new Map(),history=new Map(),current=new Map(),usedEpochs=new Set(),now=0,configured=false;
 const tick=t=>{ok(ms(t)&&t>=now,'MONOTONIC-CLOCK');now=t};
 function configure({atRest=false,explicit=false,fieldOwners,at=0}={}){
  tick(at);ok(atRest===true&&explicit===true&&!configured,'SELECT-AT-REST-ONCE');
  ok(fieldOwners&&typeof fieldOwners==='object'&&!Array.isArray(fieldOwners),'OWNER-MAP');
  for(const [f,s] of Object.entries(fieldOwners)){
   ok(Object.hasOwn(FIELDS,f)&&isSource(s)&&FIELDS[f].sources.includes(s),'INVALID-OWNER-'+f);
  }
  owners=Object.freeze({...fieldOwners});configured=true;return guard();
 }
 function connect({source,epoch,at,explicit=false,atRest=false,automatic=false}={}){
  tick(at);ok(configured&&Object.values(owners).includes(source)&&allowedEpoch(epoch)&&!usedEpochs.has(epoch),'CONNECTION');
  const previous=connections.get(source);
  // Only the same explicitly selected owner can reconnect. No implicit switching.
  ok(!previous?explicit===true&&atRest===true:!previous.connected&&previous.authorized&&(automatic===true||explicit===true&&atRest===true),'CONNECTION-AUTHORIZATION');
  usedEpochs.add(epoch);connections.set(source,{epoch,connected:true,authorized:true,values:new Map(),highest:new Map()});
  for(const [f,s] of Object.entries(owners))if(s===source)current.delete(f);
  return guard();
 }
 function disconnect({source,at}={}){
  tick(at);ok(connections.has(source),'UNKNOWN-SOURCE');
  const c=connections.get(source);c.connected=false;c.values.clear();c.highest.clear();
  for(const [f,s] of Object.entries(owners))if(s===source)current.delete(f);
  return guard();
 }
 function ingest(record,at){
  tick(at);ok(configured,'NOT-CONFIGURED');
  // Adapter's clock mapping must be explicit, not receiver time treated as measure.
  ok(own(record,['schema','source','epoch','field','value','unit','measurementAt','receivedAt','clockUncertaintyMs','zeroConfirmed','seq'])&&record.schema==='CCAI-TELEMETRY-FIXTURE-v1','FIXTURE-SCHEMA');
  const {source,epoch,field:f,value,unit,measurementAt,receivedAt,clockUncertaintyMs,zeroConfirmed,seq}=record;
  ok(Object.hasOwn(FIELDS,f)&&owners[f]===source,'NOT-FIELD-OWNER');
  const c=connections.get(source);ok(c?.connected&&c.epoch===epoch,'WRONG-EPOCH');
  const p=FIELDS[f];const last=c.highest.get(f),old=c.values.get(f);
  if(last!==undefined&&seq===last){
   if(same(record,old))return {status:'DUPLICATE',...guard()};
   current.delete(f);return {status:'CONFLICT',...guard()};
  }
  const invalid=!ms(seq)||last!==undefined&&seq<last||unit!==p.unit||!Number.isFinite(value)||value<p.min||value>p.max||
   typeof zeroConfirmed!=='boolean'||(p.zero&&value===0&&!zeroConfirmed)||(!p.zero||value!==0)&&zeroConfirmed||
   !ms(measurementAt)||!ms(receivedAt)||!ms(clockUncertaintyMs)||measurementAt>receivedAt||receivedAt>at||
   old&&measurementAt<=old.measurementAt;
  if(invalid){current.delete(f);return {status:'INVALID',...guard()}}
  // Cumulative counters may not silently reset across reconnects; study reset
  // requires a new activity instance, not a radio reconnection.
  const prior=history.get(f);
  if(prior&&prior.epoch!==epoch&&measurementAt<=prior.measurementAt){current.delete(f);return {status:'OLD-MEASUREMENT',...guard()}}
  if(p.cumulative&&prior&&value<prior.value){current.delete(f);return {status:'COUNTER-RESET',...guard()}}
  const saved=Object.freeze({...record});c.highest.set(f,seq);c.values.set(f,saved);history.set(f,saved);
  const age=at-measurementAt+clockUncertaintyMs;
  if(age>=p.maxAgeMs){current.delete(f);return {status:'STALE',...guard()}}
  current.set(f,saved);return {status:'FIXTURE-CANDIDATE',...guard()};
 }
 function snapshot(at){
  tick(at);const observations={};
  for(const f of fields){
   const source=owners[f]??null,c=connections.get(source),r=current.get(f);
   if(!source){observations[f]=unavailable(f,'UNAVAILABLE');continue}
   if(!c?.connected){observations[f]=unavailable(f,'DISCONNECTED',source);continue}
   if(!r){observations[f]=unavailable(f,'NO-VALID-MEASUREMENT',source);continue}
   const ageMs=at-r.measurementAt+r.clockUncertaintyMs;
   observations[f]=ageMs>=FIELDS[f].maxAgeMs?unavailable(f,'STALE',source,ageMs):
    {field:f,value:r.value,unit:r.unit,source,status:'FIXTURE-CANDIDATE',measurementAt:r.measurementAt,receivedAt:r.receivedAt,ageMs,clockUncertaintyMs:r.clockUncertaintyMs,confidence:'SIMULATED-UNQUALIFIED',zeroConfirmed:r.zeroConfirmed};
  }
  return {at,mode,observations,...guard()};
 }
 return Object.freeze({configure,connect,disconnect,ingest,snapshot,...guard()});
}

// Evaluate a *synthetic* eligible schedule. The expected count must be declared
// before observation; unknown schedule is not interpreted as zero losses.
// Per ride, end-to-end delay upper bound <2 s and conservative coverage/loss.
// No evidence promotion: even passing all cases remains synthetic.
export function assessFixtureField(field,rides,{minCoverage=.95,maxLoss=.05}={}){
 ok(Object.hasOwn(FIELDS,field)&&Array.isArray(rides)&&minCoverage>=0&&minCoverage<=1&&maxLoss>=0&&maxLoss<=1,'ASSESSMENT');
 const ids=new Set(),reports=[];
 for(const r of rides){
  ok(own(r,['fixtureOnly','ride','schedule','samples','unperturbed','reconnected','noAccountDependency'])&&r.fixtureOnly===true&&typeof r.ride==='string'&&r.ride.length>0&&!ids.has(r.ride),'FIXTURE-RIDE');ids.add(r.ride);
  if(!Array.isArray(r.schedule)||!r.schedule.length||r.schedule.some((t,i)=>!ms(t)||i>0&&t<=r.schedule[i-1])||!Array.isArray(r.samples)){
   reports.push({ride:r.ride,status:'UNKNOWN-SCHEDULE',pass:false});continue;
  }
  const expected=new Set(r.schedule),seen=new Set(),priorSamples=new Map(),covered=new Set(),latencies=[],transport=[],consumer=[];let invalid=0,duplicates=0,conflicts=0,late=0;
  for(const s of r.samples){
   if(!own(s,['slot','measurementAt','receivedAt','consumedAt','clockUncertaintyMs'])||!expected.has(s.slot)||!ms(s.measurementAt)||!ms(s.receivedAt)||!ms(s.consumedAt)||!ms(s.clockUncertaintyMs)||s.measurementAt>s.receivedAt||s.receivedAt>s.consumedAt||s.slot!==s.measurementAt){invalid++;continue}
   if(seen.has(s.slot)){duplicates++;if(!same(s,priorSamples.get(s.slot))){conflicts++;covered.delete(s.slot)}continue}seen.add(s.slot);priorSamples.set(s.slot,s);
   const upper=s.consumedAt-s.measurementAt+s.clockUncertaintyMs;latencies.push(upper);transport.push(s.receivedAt-s.measurementAt+s.clockUncertaintyMs);consumer.push(s.consumedAt-s.receivedAt);
   if(upper<2000)covered.add(s.slot);else late++;
  }
  latencies.sort((a,b)=>a-b);
  const n=expected.size,loss=(n-seen.size)/n,coverage=covered.size/n;
  let gap=0,longestGap=0;for(const slot of r.schedule){gap=covered.has(slot)?0:gap+1;longestGap=Math.max(longestGap,gap)}
  const pass=coverage>=minCoverage&&loss<maxLoss&&late===0&&invalid===0&&conflicts===0&&r.unperturbed===true&&r.reconnected===true&&r.noAccountDependency===true;
  reports.push({ride:r.ride,expected:n,received:seen.size,fresh:covered.size,coverage,loss,p50Ms:latencies.length?latencies[Math.ceil(latencies.length*.5)-1]:null,p95Ms:latencies.length?latencies[Math.ceil(latencies.length*.95)-1]:null,maxMs:latencies.at(-1)??null,transportMaxMs:transport.length?transport.reduce((a,b)=>Math.max(a,b),0):null,consumerMaxMs:consumer.length?consumer.reduce((a,b)=>Math.max(a,b),0):null,late,invalid,duplicates,conflicts,longestGapSlots:longestGap,pass});
 }
 return {field,minimumRides:3,fixtureThresholds:{minCoverage,maxLoss,maxLatencyMsExclusive:2000},reports,fixturePass:reports.length>=3&&reports.every(r=>r.pass),...guard()};
}
