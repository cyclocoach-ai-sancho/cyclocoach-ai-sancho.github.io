// R32AO: read-only consistency review of R32AN temporary observations.
// Copied JSON has no signature: matching the verified journal head does not
// attest the observer, the physical display, sound, connection mode or hardware.
import {verifyJournal,validId,validDigest} from '../r32r/journal.mjs';
import {durations,timeMarkers} from '../../coach-route-forecast/session/r32m/protocol.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},uint=x=>Number.isSafeInteger(x)&&x>=0,bool=x=>typeof x==='boolean',one=(x,a)=>a.includes(x);
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const assertFields=(x,k)=>ck(exact(x,k.split(' ')),'BILAN-SCHEMA');
const counts=(x,k)=>ck(k.split(' ').every(n=>uint(x[n])),'BILAN-COMPTEURS');
const booleans=(x,k)=>ck(k.split(' ').every(n=>bool(x[n])),'BILAN-BOOLEENS');
const flags=x=>ck(x.physicalScreenObserved===false&&x.physicalAudibilityProven===false,'BILAN-PREUVE-PHYSIQUE');
const maxBytes=65536,period=600000;
const batt=x=>x===null||uint(x)&&x<=100;
const routeStatuses=['TRACE-SEULE','CARTE-PREPAREE-EXACTE','SANS-PARCOURS','REPRISE-TRACE-NON-RECHARGEE','TRACE-NON-OBSERVABLE','CONTEXTE-DIFFERENT',null];
const modes=['FREE-GPS','TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX'];
const active=signal=>ck(!signal?.aborted,'INTERROMPU');
function parse(bytes){
 ck(bytes instanceof Uint8Array&&bytes.byteLength>0&&bytes.byteLength<=maxBytes,'BILAN-TAILLE');let x;
 try{x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{throw Error('BILAN-JSON')}
 assertFields(x,'schema activityId sourceHead evidence cap routeStatus sameDuraDeclared map batteryBefore batteryEnd noChargingDeclared hydrationHeard stageBipsHeardDeclared physicalAudibilityProven physicalScreenObserved');
 ck(x.schema==='CCAI-R32AN-observations-temporaires-v1'&&validId(x.activityId)&&validDigest(x.sourceHead),'BILAN-IDENTITE');flags(x);
 ck(batt(x.batteryBefore)&&batt(x.batteryEnd)&&one(x.routeStatus,routeStatuses)&&one(x.sameDuraDeclared,[true,null])&&one(x.hydrationHeard,[null,'all','some','none','no-slot']),'BILAN-VALEURS');
 booleans(x,'noChargingDeclared stageBipsHeardDeclared');
 const e=x.evidence;
 assertFields(e,'activityId recovered finished plannedMinutes observedMs stage stageText clockGaps bipTested bipConfirmed bipRequested guide voiceStatus voiceSource voiceTestCompleted voiceConfirmed hydration wake physicalScreenObserved physicalAudibilityProven navigationAuthorized activationAuthorized cadenceTarget');
 ck(e.activityId===x.activityId&&e.navigationAuthorized===false&&e.activationAuthorized===false&&e.cadenceTarget===null,'BILAN-IDENTITE');flags(e);
 counts(e,'observedMs stage clockGaps bipRequested');booleans(e,'recovered finished bipTested bipConfirmed voiceTestCompleted voiceConfirmed');
 ck(one(e.plannedMinutes,[null,...durations])&&typeof e.stageText==='string'&&e.stageText.length<=200&&e.stage<=4&&e.bipRequested<=e.stage,'BILAN-ETAPES');
 const stage=e.plannedMinutes===null||e.recovered?0:timeMarkers(e.plannedMinutes).filter(t=>t<=e.observedMs).length;
 ck(e.stage===stage&&(!e.bipConfirmed||e.bipTested)&&(!e.bipRequested||e.bipConfirmed)&&(!x.stageBipsHeardDeclared||e.bipRequested>0),'BILAN-ETAPES');
 ck(one(e.voiceStatus,['NOT-CHECKED','ABSENT','REVIEW','VERIFIED','AUDIO-REVIEW'])&&one(e.voiceSource,[null,'R22Q','FICHIER'])&&(!e.voiceSource||e.voiceStatus==='VERIFIED')&&(!e.voiceTestCompleted||e.voiceStatus==='VERIFIED')&&(!e.voiceConfirmed||e.voiceTestCompleted&&e.bipConfirmed&&e.voiceSource!==null),'BILAN-VOIX');
 const g=e.guide;
 assertFields(g,'soundConfirmedByUser tonesRequested tonesUnavailable audioFault audibilityProven hiddenDeadlineSoundGuaranteed');
 counts(g,'tonesRequested tonesUnavailable');booleans(g,'soundConfirmedByUser audioFault');ck(g.audibilityProven===false&&g.hiddenDeadlineSoundGuaranteed===false&&g.tonesRequested>=e.bipRequested,'BILAN-SON');
 const h=e.hydration;
 assertFields(h,'periodMs rollingMs slots requests ended cancelled errors skippedUnavailable skippedInterrupted skippedExpired rawPositionRetained physicalAudibilityProven coachActivated');
 counts(h,'rollingMs slots requests ended cancelled errors skippedUnavailable skippedInterrupted skippedExpired');
 ck(h.periodMs===period&&h.slots===Math.floor(h.rollingMs/period)&&h.requests+h.skippedUnavailable+h.skippedInterrupted+h.skippedExpired<=h.slots&&h.ended+h.cancelled+h.errors<=h.requests&&(!e.finished||h.ended+h.cancelled+h.errors===h.requests)&&(!h.requests||e.voiceConfirmed)&&(!e.recovered||h.slots===0)&&h.rawPositionRetained===false&&h.physicalAudibilityProven===false&&h.coachActivated===false,'BILAN-HYDRATATION');
 const w=e.wake;
 assertFields(w,'state requests acquired losses reacquired refused unavailable physicalScreenObserved');
 counts(w,'requests acquired losses reacquired refused unavailable');
 ck(one(w.state,['NOT-REQUESTED','REQUESTED','ACQUIRED','RELEASED','REFUSED','UNAVAILABLE','STOPPED'])&&w.acquired+w.refused<=w.requests&&w.losses<=w.acquired&&w.reacquired<=w.losses&&w.reacquired<=w.acquired&&(!e.finished||w.state==='STOPPED')&&w.physicalScreenObserved===false,'BILAN-ECRAN');
 const m=x.map;assertFields(m,'zoomChanges recentres overviewChanges fullscreenAccepted fullscreenRefused fullscreenObserved');
 counts(m,'zoomChanges recentres overviewChanges fullscreenAccepted fullscreenRefused');booleans(m,'fullscreenObserved');ck(!m.fullscreenAccepted||m.fullscreenObserved,'BILAN-CARTE');
 if(x.cap!==null){assertFields(x.cap,'nativeFixes estimatedFixes unconfirmedFixes rawCourseRetained terrainValidated');counts(x.cap,'nativeFixes estimatedFixes unconfirmedFixes');ck(x.cap.rawCourseRetained===false&&x.cap.terrainValidated===false,'BILAN-CAP')}
 return x
}
const signalStatus=n=>n>0?'MESURE-ENREGISTREE':'NON-OBSERVE';
export async function reviewTemporaryEvidence({header,rows,mode,bytes=null,explicit=false,signal}={}){
 ck(explicit===true&&one(mode,modes),'CONSENTEMENT-REVUE');active(signal);
 const x=bytes===null?null:parse(bytes);const v=await verifyJournal(header,rows);active(signal);ck(v.header.status==='STOPPED'&&v.header.provenance==='DEVICE','ACTIVITE-NON-ARRETEE');
 const journal={samples:0,gpsDistinct:0,gpsDistinctFresh12m:0,heartDistinct:0,cadenceDistinct:0,interruptions:0,pauses:0,observedMsUpper:0,elapsedMs:v.header.lastAt-v.header.startAt};
 const seen={gps:new Set(),cap:new Set(),heart:new Set(),cadence:new Set()};let at=null;
 for(const {event:e} of v.rows){active(signal);
  if(e.kind==='START'||e.kind==='RESUME'){at=e.at;continue}
  if(e.kind!=='SAMPLE'){if(e.kind==='INTERRUPT')journal.interruptions++;if(e.kind==='PAUSE')journal.pauses++;at=null;continue}
  journal.samples++;if(at!==null&&e.at-at<=3000)journal.observedMsUpper+=e.at-at;at=e.at;
  for(const name of ['gps','heart','cadence']){const d=e[name];if(d.status==='OBSERVED'&&!seen[name].has(d.timestamp)){seen[name].add(d.timestamp);journal[name+'Distinct']++}}
  const g=e.gps;if(g.status==='OBSERVED'&&g.accuracyM<=12&&e.at-g.timestamp<4000&&!seen.cap.has(g.timestamp)){seen.cap.add(g.timestamp);journal.gpsDistinctFresh12m++}
 }
 const signals={gps:signalStatus(journal.gpsDistinct),heart:signalStatus(journal.heartDistinct),cadence:signalStatus(journal.cadenceDistinct)};
 const base={schema:'CCAI-R32AO-revue-descriptive-v1',mode,journal,signals,journalIntegrityVerified:true,contextBindingVerified:false,reportBindingVerified:false,rawPositionRetained:false,sourceWritten:false,temporaryEvidenceAuthenticated:false,physicalScreenObserved:false,physicalAudibilityProven:false,offlineProven:false,onlineProven:false,routeIdentityProven:false,gradeQualified:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null};
 if(x===null)return {...base,status:'BILAN-NON-FOURNI',observations:null,alerts:['BILAN-TEMPORAIRE-ABSENT']};
 const e=x.evidence,h=e.hydration,w=e.wake,c=x.cap,m=x.map;
 ck(x.activityId===v.header.id&&x.sourceHead===v.header.head,'BILAN-JOURNAL-DIFFERENT');
 ck(e.observedMs<=journal.observedMsUpper&&h.rollingMs<=journal.elapsedMs&&(!c||c.nativeFixes+c.estimatedFixes+c.unconfirmedFixes<=journal.gpsDistinctFresh12m),'BILAN-HORS-BORNES-JOURNAL');
 ck(!(mode==='FREE-GPS'&&x.sameDuraDeclared===true)&&(!e.recovered||x.sameDuraDeclared===null)&&!(mode==='FREE-GPS'&&one(x.routeStatus,['TRACE-SEULE','CARTE-PREPAREE-EXACTE','TRACE-NON-OBSERVABLE']))&&!(mode!=='FREE-GPS'&&x.routeStatus==='SANS-PARCOURS'),'BILAN-CONTEXTE');
 const alerts=[];
 if(!e.finished)alerts.push('BILAN-SESSION-INCOMPLET');if(e.recovered)alerts.push('REPRISE-BILAN-PARTIEL');if(x.routeStatus==='CONTEXTE-DIFFERENT')alerts.push('CONTEXTE-VUE-A-REVOIR');
 if(w.losses||w.refused||w.unavailable)alerts.push('MAINTIEN-ECRAN-A-EXAMINER');
 if(h.errors||h.cancelled)alerts.push('SON-A-EXAMINER');
 const heard=x.hydrationHeard;
 if(heard==='no-slot'&&h.slots>0||one(heard,['all','some'])&&(h.slots===0||h.requests===0)||heard==='all'&&h.requests<h.slots)alerts.push('DECLARATION-HYDRATATION-A-REVOIR');
 const both=x.batteryBefore!==null&&x.batteryEnd!==null,delta=both?x.batteryBefore-x.batteryEnd:null;
 if(both&&x.noChargingDeclared&&delta<0)alerts.push('BATTERIE-DECLARATION-A-REVOIR');
 return {...base,status:alerts.length?'BILAN-A-EXAMINER':'BILAN-COMPATIBLE-NON-AUTHENTIFIE',observations:{
  session:{finished:e.finished,recovered:e.recovered,observedMs:e.observedMs,plannedMinutes:e.plannedMinutes,stage:e.stage,bipRequested:e.bipRequested,stageBipsHeard:x.stageBipsHeardDeclared?'DECLARE-ENTENDU':'NON-DECLARE'},
  wake:{requests:w.requests,acquired:w.acquired,losses:w.losses,reacquired:w.reacquired,refused:w.refused,unavailable:w.unavailable},
  cap:c===null?null:{nativeFixes:c.nativeFixes,estimatedFixes:c.estimatedFixes,unconfirmedFixes:c.unconfirmedFixes},
  map:{...m},routeStatus:x.routeStatus,sameDuraDeclared:x.sameDuraDeclared,
  hydration:{rollingMs:h.rollingMs,slots:h.slots,requests:h.requests,ended:h.ended,cancelled:h.cancelled,errors:h.errors,skippedUnavailable:h.skippedUnavailable,skippedInterrupted:h.skippedInterrupted,skippedExpired:h.skippedExpired,voiceConfirmed:e.voiceConfirmed,heard},
  battery:{before:x.batteryBefore,after:x.batteryEnd,noChargingDeclared:x.noChargingDeclared,declaredDropPercentagePoints:both&&x.noChargingDeclared&&delta>=0?delta:null,autonomyEstimate:null}
 },alerts}
}
// The only device adapter: use the existing field bank and common lease,
// re-read the same stopped journal, saved report AND bound context. No writes.
export async function reviewRecordedEvidence(bank,reportBank,id,{bytes=null,explicit=false,atRest=false,idleConfirmed=false,signal,visible=()=>!globalThis.document?.hidden}={}){
 ck(explicit===true&&atRest===true&&idleConfirmed===true&&validId(id)&&bank?.deviceBankOnly===true&&reportBank?.deviceBankOnly===true&&typeof bank.acquire==='function'&&typeof bank.context==='function'&&typeof bank.store?.read==='function'&&typeof reportBank.read==='function','CONSENTEMENT-REVUE');
 const check=()=>{active(signal);ck(visible(),'ACTION-A-L-ARRET')};check();
 // Pin the untrusted upload before asynchronous operations.
 const input=bytes===null?null:(ck(bytes instanceof Uint8Array&&bytes.byteLength>0&&bytes.byteLength<=maxBytes,'BILAN-TAILLE'),bytes.slice());
 const release=await bank.acquire();
 try{check();
  const j=await bank.store.read(id),c=await bank.context(id,{signal}),r=await reportBank.read(id);
  ck(j.verified===true&&j.header.id===id&&j.header.status==='STOPPED'&&r?.verified===true&&r.report?.id===id&&r.report?.sourceHead===j.header.head&&(c===null||c.sourceHead===j.header.head&&c.actualActivityCreated===true&&c.status==='STOPPED'&&modes.slice(1).includes(c.mode)&&validDigest(c.binding?.contextDigest)),'SOURCE-NON-VERIFIEE');
  check();const result=await reviewTemporaryEvidence({header:j.header,rows:j.rows,mode:c?.mode??'FREE-GPS',bytes:input,explicit:true,signal});check();
  const again=await bank.store.read(id),cc=await bank.context(id,{signal}),rr=await reportBank.read(id);check();
  ck(again.verified===true&&again.header.id===id&&again.header.status==='STOPPED'&&again.header.head===j.header.head&&rr?.verified===true&&rr.report?.id===id&&rr.report?.sourceHead===j.header.head&&rr.fitSha===r.fitSha&&(cc===null)===(c===null)&&cc?.mode===c?.mode&&cc?.sourceHead===c?.sourceHead&&cc?.binding?.contextDigest===c?.binding?.contextDigest&&cc?.status===c?.status&&cc?.actualActivityCreated===c?.actualActivityCreated,'SOURCE-MODIFIEE');
  return {...result,sourceRechecked:true,reportBindingVerified:true,contextBindingVerified:true}
 }finally{release()}
}
