// R32AB: sealed descriptive route context, separate from the native journal.
// Fixture only. No route guidance, coach activation, or retrospective binding.
import {canonicalV4,digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {prepareImportedRoute,prepareGeneratedRoute,reviewFourConfigurations} from '../../coach-route-forecast/route-use-v4/four-configurations.mjs';
import {isPreparedGeoTiff} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
import {parseGPX} from '../../coach-route-weather/legacy/gpx.mjs';
import {verifyPackage} from '../../coach-route-forecast/session/package-r29-multi-v1.mjs';
import {summarizeRouteProfile} from '../../coach-route-forecast/route-use-v2/profile.mjs';
import {inspectPlan,limits} from '../banc-r32aa/intake.mjs';
import {beginJournal,verifyJournal,validId} from '../r32r/journal.mjs';
const schema='CCAI-route-context-r32ab-v1',bindingSchema='CCAI-route-reservation-r32ab-v1';
const ck=(b,m)=>{if(!b)throw Error(m)},eq=(a,b)=>canonicalV4(a)===canonicalV4(b),hash=x=>digestText(canonicalV4(x));
const active=s=>ck(!s?.aborted,'INTERROMPU'),keys=(x,a)=>x&&Object.keys(x).length===a.length&&a.every(k=>Object.hasOwn(x,k));
const tokens=new WeakMap(),modes=['TRAINING-GENERATED','TRAINING-IMPORTED','TRAINING-COMBINED-REVIEW','FREE-GPX'];
const guards=()=>({activationAuthorized:false,navigationAuthorized:false,gradeQualified:false,trainingValidated:false,cadenceTarget:null});
const terrainRef=t=>t?{manifestSha:t.manifestSha,sourceId:t.sourceId,revision:t.revision,horizontalCrs:t.horizontalCrs,verticalDatum:t.verticalDatum,tiles:t.tiles,cells:t.cells,binaryBytes:t.binaryBytes}:null;
async function rebuild(mode,input,planBytes,signal){
 ck(modes.includes(mode)&&Array.isArray(input)&&input.length>0&&input.length<=limits.gpxCount,'CONTEXTE-MODE');
 const free=mode==='FREE-GPX';ck(free?planBytes===null:planBytes instanceof Uint8Array,'CONTEXTE-PLAN');
 const plan=free?null:await inspectPlan({bytes:planBytes},{signal}),artifacts=[],entries=[],ids=new Set(),origins=new Set();let bytes=0,points=0;
 for(const x of input){
  active(signal);ck(typeof x?.id==='string'&&x.id.trim()===x.id&&x.id.length>0&&x.id.length<=100&&!ids.has(x.id),'CONTEXTE-ID');ids.add(x.id);
  let ref,item,artifact,packageId=null;
  if(x.source==='imported'){
   ck(keys(x,['id','source','bytes','itemIndex'])&&x.bytes instanceof Uint8Array&&x.bytes.length>0&&x.bytes.length<=limits.gpxEach&&Number.isSafeInteger(x.itemIndex)&&x.itemIndex>=0,'CONTEXTE-GPX');
   bytes+=x.bytes.length;ck(bytes<=limits.gpxTotal,'CONTEXTE-BUDGET');
   const raw=x.bytes.slice();ref=await prepareImportedRoute(raw,{id:x.id,itemIndex:x.itemIndex,explicit:true,signal});item=parseGPX(raw).items[x.itemIndex];artifact={id:x.id,source:x.source,bytes:raw,itemIndex:x.itemIndex};
  }else{
   ck(x.source==='generated'&&keys(x,['id','source','record'])&&x.record?.meta?.source==='generated','CONTEXTE-PAQUET');
   const record=await verifyPackage(x.record,x.record.meta.cacheRevision);packageId=record.id;ref=await prepareGeneratedRoute(record.trace,{id:x.id,explicit:true,signal});item={type:'trace',segments:record.trace.segments.map(s=>s.map(p=>({lat:p.lat,lon:p.lon,ele:null})))};artifact={id:x.id,source:x.source,record};
  }
  ck(ref.status==='PREPARED'&&item,'CONTEXTE-PARCOURS');points+=item.segments.reduce((n,s)=>n+s.length,0);ck(points<=200000,'CONTEXTE-BUDGET');
  const identity={originalSha256:ref.originalSha256,itemIndex:ref.itemIndex,generatedDigest:ref.generatedDigest},origin=canonicalV4(identity);ck(!origins.has(origin),'CONTEXTE-DOUBLON');origins.add(origin);
  entries.push({ref,item,descriptor:{id:x.id,source:x.source,packageId,identity}});artifacts.push(artifact)
 }
 ck(entries.every(x=>mode==='TRAINING-COMBINED-REVIEW'||x.ref.source===(mode==='TRAINING-GENERATED'?'generated':'imported'))&&(!free||entries.length===1),'CONTEXTE-SOURCE');
 return {entries,artifacts,planBytes:planBytes?.slice()??null,plan}
}
async function review(mode,r,terrain,signal){return reviewFourConfigurations(mode,{explicit:true,candidates:r.entries.map(x=>x.ref),workout:r.plan?.workout??null,terrain,explicitTerrain:!!terrain,signal})}
export async function prepareRouteContext({explicit=false,mode,candidates,planBytes=null,terrain=null,explicitTerrain=false,selectedId,signal}={}){
 ck(explicit===true&&(!terrain||explicitTerrain===true&&isPreparedGeoTiff(terrain)),'CONTEXTE-CONSENTEMENT');
 const r=await rebuild(mode,structuredClone(candidates),planBytes?.slice()??null,signal),decision=await review(mode,r,terrain,signal);
 ck(typeof selectedId==='string'&&decision.selectedId===selectedId,'CONTEXTE-CHOIX-NON-UNIQUE');
 const body={schema,mode,selectedId,descriptors:r.entries.map(x=>x.descriptor),planDigest:r.plan?.digest??null,terrain:terrainRef(terrain),decision};
 const contextDigest=await hash(body);active(signal);
 const token=Object.freeze({schema,mode,selectedId,contextDigest,fixtureOnly:true,...guards()});
 tokens.set(token,{body,artifacts:r.artifacts,planBytes:r.planBytes});return token
}
export async function makeReservation(token,{explicit=false,activityId,startAt}={}){
 ck(explicit===true&&tokens.has(token)&&validId(activityId),'RESERVATION-CONSENTEMENT');
 const x=tokens.get(token),start=await beginJournal(activityId,startAt,{provenance:'FIXTURE'});
 const binding={schema:bindingSchema,activityId,startAt,expectedStartDigest:start.row.digest,contextDigest:token.contextDigest};
 return {...structuredClone(x),binding,bindingDigest:await hash(binding)}
}
export async function verifyReservation(record,{explicit=false,terrain=null,explicitTerrain=false,signal}={}){
 ck(explicit===true&&(!terrain||explicitTerrain===true&&isPreparedGeoTiff(terrain)),'RESERVATION-CONSENTEMENT');
 const r=structuredClone(record);ck(keys(r,['body','artifacts','planBytes','binding','bindingDigest']),'RESERVATION-FORMAT');const {body,binding}=r;
 ck(keys(binding,['schema','activityId','startAt','expectedStartDigest','contextDigest'])&&binding.schema===bindingSchema&&keys(body,['schema','mode','selectedId','descriptors','planDigest','terrain','decision'])&&body.schema===schema,'RESERVATION-FORMAT');
 ck(await hash(binding)===r.bindingDigest&&await hash(body)===binding.contextDigest,'RESERVATION-EMPREINTE');
 const start=await beginJournal(binding.activityId,binding.startAt,{provenance:'FIXTURE'});ck(start.row.digest===binding.expectedStartDigest,'RESERVATION-START');
 const rebuilt=await rebuild(body.mode,r.artifacts,r.planBytes,signal);
 ck(eq(rebuilt.entries.map(x=>x.descriptor),body.descriptors)&&(rebuilt.plan?.digest??null)===body.planDigest,'RESERVATION-SOURCES');
 const selected=rebuilt.entries.find(x=>x.ref.id===body.selectedId),savedDecision=body.decision;
 ck(selected&&savedDecision?.selectedId===body.selectedId&&savedDecision.mode===body.mode&&savedDecision.rows?.length===rebuilt.entries.length&&savedDecision.rows.every((row,i)=>row.id===rebuilt.entries[i].ref.id&&eq(row.routeIdentity,rebuilt.entries[i].descriptor.identity)),'RESERVATION-CHOIX');
 // Source rasters are intentionally not duplicated in this fixture database.
 // Without the exact reopened terrain, archived relief is NOT a fresh result.
 ck(!terrain||eq(terrainRef(terrain),body.terrain),'RESERVATION-MNT-DIFFERENT');
 const replayed=body.terrain===null||!!terrain;
 if(replayed){const actual=await review(body.mode,rebuilt,terrain,signal);ck(actual.selectedId===body.selectedId&&eq(actual,savedDecision),'RESERVATION-RECALCUL')}
 active(signal);
 const row=savedDecision.rows.find(x=>x.id===body.selectedId);
 return {binding,contextDigest:binding.contextDigest,mode:body.mode,selectedId:body.selectedId,plan:rebuilt.plan?.workout??null,planIssuanceVerified:false,selectionReplayed:replayed,terrainStatus:body.terrain===null?'ABSENT':terrain?'REVERIFIED':'REFERENCE-NOT-REOPENED',terrainReference:body.terrain,selectedGeometry:selected.item,originalProfile:summarizeRouteProfile(selected.item,{source:selected.ref.source}),plannedProfile:replayed?row.profile:null,archivedDecision:savedDecision,fixtureOnly:true,...guards()}
}
export async function verifyBoundJournal(context,saved){
 ck(saved?.verified===true,'ACTIVITY-NOT-VERIFIED');const v=await verifyJournal(saved.header,saved.rows);
 ck(v.header.provenance==='FIXTURE'&&v.header.id===context.binding.activityId&&v.header.startAt===context.binding.startAt&&v.rows[0].digest===context.binding.expectedStartDigest,'ACTIVITY-START-CONFLICT');
 return v
}
