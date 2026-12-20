// R29U — isolated local proposal/choice/FIT-association register. No raw tracks.
import {canonicalV4} from './pack-v4.mjs';
import {validateFootprintV4,footprintIdV4,compareFootprintsV4} from './route-footprint-v4.mjs';
const DB='cyclocoach-route-choice-memory-v4-v1',STORES=['footprints','proposals','events'];
const ck=(b,m)=>{if(!b)throw Error(m)},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),pid=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$/.test(x),time=x=>Number.isSafeInteger(x)&&x>=0;
const guard=()=>({actualRideProven:false,exactProposedRideProven:false,noveltyProven:false,roadIdentityProven:false,navigationAuthorized:false,activationAuthorized:false,automaticSelection:false});
const same=(a,b)=>canonicalV4(a)===canonicalV4(b);
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error??Error('MEMORY-REQUEST'))});
function checkAssociation(a){ck(a&&hex(a.fitDigest)&&time(a.atMs)&&Number.isFinite(a.overlapKm)&&a.overlapKm>0&&Number.isFinite(a.routeKm)&&a.routeKm>=a.overlapKm-1e-8,'FIT-ASSOCIATION');return a}
export function checkProposalV4(p,id=p?.proposalId){
 ck(p?.schema==='CCAI-proposal-memory-v4-v1'&&pid(id)&&p.proposalId===id&&hex(p.coverageId)&&Number.isFinite(p.routeKm)&&p.routeKm>0&&time(p.presentedAtMs)&&time(p.lastEventAtMs)&&p.lastEventAtMs>=p.presentedAtMs&&['NONE','SELECTED','DISMISSED'].includes(p.choice)&&Array.isArray(p.associations),'PROPOSAL');
 const seen=new Set();for(const a of p.associations){checkAssociation(a);ck(a.atMs>=p.presentedAtMs&&a.atMs<=p.lastEventAtMs&&!seen.has(a.fitDigest)&&Math.abs(a.routeKm-p.routeKm)<1e-6,'FIT-ASSOCIATION');seen.add(a.fitDigest)}return p
}
export function newPresentedProposalV4({proposalId,coverageId,routeKm,atMs,displayed}){
 ck(displayed===true&&pid(proposalId)&&hex(coverageId)&&Number.isFinite(routeKm)&&routeKm>0&&time(atMs),'PRESENTATION-REQUIRED');
 return {schema:'CCAI-proposal-memory-v4-v1',proposalId,coverageId,routeKm,presentedAtMs:atMs,lastEventAtMs:atMs,choice:'NONE',associations:[]}
}
// Pure reducer; persistence uses the same logic inside a single transaction.
export function updateProposalV4(prior,event){
 checkProposalV4(prior);ck(event?.explicit===true&&time(event.atMs)&&event.atMs>=prior.lastEventAtMs,'EXPLICIT-ORDERED-EVENT');
 if(event.kind==='SELECTED'||event.kind==='DISMISSED'){
  if(prior.choice===event.kind)return {state:prior,changed:false};
  return {state:{...prior,choice:event.kind,lastEventAtMs:event.atMs},changed:true}
 }
 if(event.kind==='FIT-ASSOCIATED'){
  const a=checkAssociation({fitDigest:event.fitDigest,atMs:event.atMs,overlapKm:event.overlapKm,routeKm:event.routeKm});ck(Math.abs(a.routeKm-prior.routeKm)<1e-6,'FIT-ASSOCIATION-DISTANCE');const old=prior.associations.find(x=>x.fitDigest===a.fitDigest);
  if(old){ck(old.overlapKm===a.overlapKm&&old.routeKm===a.routeKm,'FIT-ASSOCIATION-CONFLICT');return {state:prior,changed:false}}
  return {state:{...prior,lastEventAtMs:event.atMs,associations:[...prior.associations,a]},changed:true}
 }
 throw Error('EVENT-KIND')
}
function open(name,create){return new Promise((ok,no)=>{
 const r=indexedDB.open(name,1);let absent=false,failed=false;
 r.onupgradeneeded=()=>{if(!create){absent=true;r.transaction.abort();return}r.result.createObjectStore('footprints');r.result.createObjectStore('proposals');r.result.createObjectStore('events',{autoIncrement:true})};
 r.onerror=()=>absent?ok(null):no(r.error??Error('MEMORY-DB'));r.onblocked=()=>{failed=true;no(Error('MEMORY-BLOCKED'))};
 r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>d.close();if(failed)d.close();else if(d.objectStoreNames.length!==STORES.length||STORES.some(s=>!d.objectStoreNames.contains(s))){d.close();no(Error('MEMORY-SCHEMA'))}else ok(d)}
})}
async function tx(name,stores,mode,fn,{create=false}={}){
 const db=await open(name,create);if(!db)return null;try{const t=db.transaction(stores,mode),done=new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=t.onerror=()=>no(t.error??Error('MEMORY-TX'))});done.catch(()=>{});
  let r;try{r=await fn(t)}catch(e){try{t.abort()}catch{}await done.catch(()=>{});throw e}await done;return r
 }finally{db.close()}
}
const os=(t,n)=>t.objectStore(n);
function journal(p,kind,atMs,extra={}){return {proposalId:p.proposalId,coverageId:p.coverageId,kind,atMs,...extra}}
export function routeChoiceMemoryV4({dbName=DB}={}){
 ck(typeof dbName==='string'&&/^cyclocoach-route-choice-memory-v4-v1(?:-fixture-[a-zA-Z0-9_-]{1,60})?$/.test(dbName),'MEMORY-DB');
 async function presented({proposalId,evaluation,atMs,displayed=false}){
  ck(evaluation?.activationAuthorized===false&&Number.isFinite(evaluation.distanceKm)&&evaluation.distanceKm>0,'EVALUATED-CANDIDATE');const body=validateFootprintV4(structuredClone(evaluation.footprint)),coverageId=await footprintIdV4(body),state=newPresentedProposalV4({proposalId,coverageId,routeKm:evaluation.distanceKm,atMs,displayed});ck(body.uniqueM<=evaluation.distanceKm*1000+.001,'PROPOSAL-LENGTH');
  const result=await tx(dbName,STORES,'readwrite',async t=>{
   const ps=os(t,'proposals'),fs=os(t,'footprints'),es=os(t,'events'),old=await req(ps.get(proposalId)),foot=await req(fs.get(coverageId));
   if(foot!==undefined)ck(same(foot,body),'FOOTPRINT-CONFLICT');
   if(old!==undefined){checkProposalV4(old,proposalId);ck(foot&&old.coverageId===coverageId&&old.presentedAtMs===atMs&&old.routeKm===state.routeKm,'PROPOSAL-CONFLICT');return {state:old,changed:false}}
   if(foot===undefined)await req(fs.add(body,coverageId));await req(ps.add(state,proposalId));await req(es.add(journal(state,'PRESENTED',atMs)));return {state,changed:true}
  },{create:true});return {...result,...guard()}
 }
 async function apply(proposalId,event,{expectedCoverageId=null}={}){
  ck(pid(proposalId),'PROPOSAL-ID');const result=await tx(dbName,['proposals','events'],'readwrite',async t=>{const ps=os(t,'proposals'),es=os(t,'events'),old=await req(ps.get(proposalId));ck(old,'PROPOSAL-NOT-FOUND');checkProposalV4(old,proposalId);if(expectedCoverageId!==null)ck(old.coverageId===expectedCoverageId&&Math.abs(old.routeKm-event.routeKm)<1e-6,'ASSOCIATION-FOOTPRINT-MISMATCH');
   const r=updateProposalV4(old,event);if(r.changed){await req(ps.put(r.state,proposalId));const extra=event.kind==='FIT-ASSOCIATED'?{fitDigest:event.fitDigest,overlapKm:event.overlapKm,routeKm:event.routeKm}:{};await req(es.add(journal(r.state,event.kind,event.atMs,extra)))}return r
  });ck(result,'PROPOSAL-NOT-FOUND');return {...result,...guard()}
 }
 async function choice({proposalId,kind,atMs,explicit=false}){ck(['SELECTED','DISMISSED'].includes(kind),'CHOICE');return apply(proposalId,{kind,atMs,explicit})}
 // The history engine must already contain the specified deduplicated road FIT
 // supplied by the verified-import pipeline. A link is an association, not proof
 // that the proposal was ridden in full or that the file is authentic by itself.
 async function associateFit({proposalId,history,route,projection=null,fitDigest,atMs,explicit=false}){
  ck(explicit===true&&hex(fitDigest)&&typeof history?.evaluateRoute==='function','FIT-EVIDENCE-REQUIRED');
  const evaluation=history.evaluateRoute(route,{projection,rideId:fitDigest});ck(evaluation.specificRideKnown===true&&evaluation.specificRideOverlapKm>0&&evaluation.activationAuthorized===false,'FIT-NO-QUALIFIED-OVERLAP');
  const coverageId=await footprintIdV4(evaluation.footprint);
  return apply(proposalId,{kind:'FIT-ASSOCIATED',fitDigest,atMs,explicit,overlapKm:evaluation.specificRideOverlapKm,routeKm:evaluation.distanceKm},{expectedCoverageId:coverageId})
 }
 async function read(proposalId){ck(pid(proposalId),'PROPOSAL-ID');const p=await tx(dbName,['proposals'],'readonly',t=>req(os(t,'proposals').get(proposalId)));return p?{state:checkProposalV4(p,proposalId),...guard()}:null}
 async function snapshot({maxProposals=5000}={}){
  ck(Number.isSafeInteger(maxProposals)&&maxProposals>0,'MEMORY-BUDGET');
  const data=await tx(dbName,STORES,'readonly',async t=>{const ps=os(t,'proposals'),fs=os(t,'footprints'),es=os(t,'events'),count=await req(ps.count()),eventCount=await req(es.count());if(count>maxProposals)return {limited:true,count,eventCount};
   const proposals=await req(ps.getAll()),footprints=new Map();for(const p of proposals){checkProposalV4(p);if(!footprints.has(p.coverageId)){const f=await req(fs.get(p.coverageId));ck(f,'FOOTPRINT-MISSING');footprints.set(p.coverageId,validateFootprintV4(f))}}return {limited:false,count,eventCount,proposals,footprints}
  });
  const a=data??{limited:false,count:0,eventCount:0,proposals:[],footprints:new Map()};if(a.limited)return {...a,reason:'MEMORY-BUDGET',...guard()};
  ck(a.proposals.length===a.count,'MEMORY-INVENTORY');for(const [id,f] of a.footprints)ck(await footprintIdV4(f)===id,'FOOTPRINT-DIGEST');
  return {...a,reason:'AVAILABLE',selected:a.proposals.filter(p=>p.choice==='SELECTED').length,dismissed:a.proposals.filter(p=>p.choice==='DISMISSED').length,associated:a.proposals.filter(p=>p.associations.length>0).length,uniqueFootprints:a.footprints.size,...guard()}
 }
 async function compare(footprint,{maxProposals=5000,sinceMs=0}={}){
  footprint=validateFootprintV4(structuredClone(footprint));ck(time(sinceMs),'SINCE');const id=await footprintIdV4(footprint),s=await snapshot({maxProposals});
  if(s.limited)return {reason:'MEMORY-BUDGET',compared:0,limited:true,...guard()};
  const groups={presented:{count:0,exactCoverageRepeats:0,maxCandidateShare:null,maxSmallerShare:null},selected:{count:0,exactCoverageRepeats:0,maxCandidateShare:null,maxSmallerShare:null},dismissed:{count:0,exactCoverageRepeats:0,maxCandidateShare:null,maxSmallerShare:null},associated:{count:0,exactCoverageRepeats:0,maxCandidateShare:null,maxSmallerShare:null}};
  let skippedRevision=0,older=0;const cache=new Map();
  for(const p of s.proposals){if(p.presentedAtMs<sinceMs){older++;continue}
   let r=cache.get(p.coverageId);if(!r){r=compareFootprintsV4(footprint,s.footprints.get(p.coverageId));cache.set(p.coverageId,r)}
   if(!r.compatible){skippedRevision++;continue}
   const names=['presented',...(p.choice==='SELECTED'?['selected']:p.choice==='DISMISSED'?['dismissed']:[]),...(p.associations.length?['associated']:[])];
   for(const name of names){const g=groups[name];g.count++;if(id===p.coverageId)g.exactCoverageRepeats++;g.maxCandidateShare=Math.max(g.maxCandidateShare??0,r.candidateShare);g.maxSmallerShare=Math.max(g.maxSmallerShare??0,r.smallerShare)}
  }
  return {reason:'AVAILABLE',limited:false,compared:groups.presented.count,skippedRevision,older,groups,...guard()}
 }
 return {presented,choice,associateFit,read,snapshot,compare}
}
