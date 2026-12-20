import {analyze} from '../coach-gpx-review/view.mjs';
import {compareProposals} from './rank-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
export const policy=Object.freeze({maxTraces:12,maxPoints:200000,maxBytes:20*1024*1024,windowFraction:.15});
export function derive(duration,speed){
 ck(duration?.schema==='R27D-duration-evidence-v1'&&duration.activationAuthorized===false&&duration.automaticPrescription===false&&speed?.schema==='R27G-speed-reference-v1'&&speed.activationAuthorized===false&&duration.asOf===speed.asOf,'CONTEXTE');
 const road=duration.groups.find(g=>g.kind==='road');ck(road?.recent&&typeof road.recent.support==='boolean','REFERENCE');
 const observed=road.recent.support===true&&finite(road.recent.middleObservedMs)&&road.recent.middleObservedMs>0?road.recent.middleObservedMs/60000:null;
 const pace=speed.days>=3&&finite(speed.speed)&&speed.speed>=3&&speed.speed<=70?speed.speed:null;
 const example=road.example?.nonActive===true&&road.example.practice==='road'&&finite(road.example.timerMs)&&road.example.timerMs>0?road.example.timerMs/60000:null;
 const minutes=example??observed,min=minutes===null?null:minutes*(1-policy.windowFraction),max=minutes===null?null:minutes*(1+policy.windowFraction);
 const target=pace!==null&&min!==null&&min>=1&&max<=720?{practice:'road',speedKmh:pace,minutesMin:min,minutesMax:max}:null;
 return {asOf:duration.asOf,observedMinutes:observed,observedDate:road.recent.referenceDate??null,speedKmh:pace,speedDate:speed.referenceDate??null,exampleMinutes:example,exampleDate:road.example?.sourceDate??null,caution:duration.planning.cautionToday,target,basis:target?(example!==null?'EXEMPLE-CONTEXTE':'REFERENCE-HISTORIQUE'):'DESCRIPTION',trainingPrescribed:false,activationAuthorized:false};
}
export function reviewBatch(items,refs){
 ck(Array.isArray(items)&&items.length>=1&&items.length<=policy.maxTraces&&refs?.activationAuthorized===false&&refs.trainingPrescribed===false,'LOT');
 let count=0;for(const e of items){count+=(e.item?.segments??[]).reduce((s,a)=>s+(Array.isArray(a)?a.length:0),0);ck(count<=policy.maxPoints,'BUDGET')}
 let comparison=null; if(refs.target)comparison=compareProposals(items,refs.target);
 const profiles=items.map(e=>{try{const p=analyze(e.item);return {id:e.id,distanceKm:p.distanceKm,rawAscentMetres:p.rawAscentMetres,altitudeCoverage:p.altitudeCoverage,bands:p.bands,minutes:refs.speedKmh===null?null:p.distanceKm/refs.speedKmh*60,valid:true}}catch(err){return {id:e.id,valid:false,reason:['TRACE','COORDONNEES','LACUNE','DISTANCE'].includes(err.message)?err.message:'TRACE'}}});
 const profileSelectedId=refs.basis==='EXEMPLE-CONTEXTE'||refs.basis==='FICTIF'?comparison?.selectedId??null:null;
 return {refs,profiles,comparison,profileSelectedId,closestId:comparison?.bestId??null,trainingValidated:false,roadValidated:false,weatherChecked:false,navigationAuthorized:false,activationAuthorized:false};
}
export const fixtureRefs=()=>({asOf:null,observedMinutes:null,observedDate:null,speedKmh:20,speedDate:null,exampleMinutes:30,exampleDate:null,caution:'FICTIF',target:{practice:'road',speedKmh:20,minutesMin:27,minutesMax:33,maxAscent:150},basis:'FICTIF',trainingPrescribed:false,activationAuthorized:false});
