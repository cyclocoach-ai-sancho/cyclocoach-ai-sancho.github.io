import {fixtureTrace,prepareTrace,fetchRouteWeather,expireRouteWeather} from '../coach-route-weather/view.mjs';
import {generateCandidates,evaluate,resolveDeparture} from '../coach-training-terrain/engine-v1.mjs';
import {buildIndex} from '../coach-route-road-review/view.mjs';
import {controlPoint} from '../coach-map-departure-r27p2/view.mjs';
const plans=new WeakMap(),MAX=3, ck=(b,m)=>{if(!b)throw Error(m)};
export function run(graph,imported,refs,options={}){
 const index=buildIndex(graph),departure=imported.length?imported[0]?.item?.segments?.[0]?.[0]:controlPoint(graph,options),dep=resolveDeparture(index,departure);
 const g=generateCandidates(index,dep,refs,options),v=evaluate(index,g.items,imported,refs,departure);
 const ids=v.roadCandidateIds, items=[...g.items,...imported].filter(x=>ids.includes(x.id));
 // Do not truncate a comparison in favour of one source, or transmit rejected alternatives.
 const sessionItems=[...g.items,...imported].filter(x=>v.rows.some(r=>r.id===x.id&&r.profile?.valid&&r.road?.continuous&&!r.road?.limited)).map(({id,item})=>({id,item}));
 return {sessionItems,view:{...v,departureMode:imported.length?'PREMIER-GPX':'CONTROLE-CARTE',departureReason:dep.reason,departureGap:dep.gap,generatedCount:g.items.length,importedCount:imported.length,searchLimited:g.limited},weatherItems:items.length<=MAX?items.map(({id,item})=>({id,item})):[],weatherOmitted:items.length>MAX?items.length:0};
}
export async function prepareBatch(items,reference,now){
 ck(Array.isArray(items)&&items.length<=MAX&&new Set(items.map(x=>x.id)).size===items.length,'LOT');
 const prepared=[],refused=[];
 for(const x of items){try{ck(typeof x.id==='string','IDENTITE');prepared.push({id:x.id,p:await prepareTrace(x.item,reference,now)})}catch(e){refused.push({id:x.id,reason:e.message})}}
 const rows=prepared.map(({id,p})=>Object.freeze({id,revision:p.revision,start:p.start,end:p.end,speed:p.speed,cells:p.cells,requests:p.requests}));
 const out=Object.freeze({rows:Object.freeze(rows),refused:Object.freeze(refused.map(Object.freeze)),requests:rows.reduce((s,r)=>s+r.requests,0),activationAuthorized:false});
 plans.set(out,prepared);return out;
}
export async function requestBatch(batch,consent,opts={}){
 const list=plans.get(batch);ck(list&&list.length>0&&consent?.explicit===true&&JSON.stringify(consent.revisions)===JSON.stringify(batch.rows.map(r=>[r.id,r.revision])),'CONSENTEMENT');
 const now=opts.now??Date.now;
 ck(list.every(({p})=>now()>=p.start-3600000&&now()<p.start),'CRENEAU');
 return Promise.all(list.map(async({id,p})=>({id,result:await fetchRouteWeather(p,{explicit:true,revision:p.revision},opts)})));
}
export function reviewBatchWeather(batch,results,view,now){
 ck(batch.activationAuthorized===false&&view.activationAuthorized===false&&view.navigationAuthorized===false,'ACTIVATION');
 const rows=batch.rows.map(p=>{const matches=results.filter(x=>x.id===p.id&&x.result?.revision===p.revision),r=matches.length===1?expireRouteWeather(matches[0].result,now):null;return {id:p.id,result:r}});
 const complete=!batch.refused.length&&rows.length>0&&rows.length===view.roadCandidateIds.length&&view.roadCandidateIds.every(id=>rows.some(r=>r.id===id))&&rows.every(x=>x.result?.status==='PREVISION-OK'&&['aucun_seuil','prudence','alternative'].includes(x.result.weather?.statut));
 const status=rows.map(({id,result:r})=>({id,status:r?.weather?.statut==='alternative'?'DEFAVORABLE':r?.status!=='PREVISION-OK'?'INCONNU':r.weather.statut==='prudence'?'PRUDENCE':r.weather.statut==='aucun_seuil'?'SANS-SEUIL':'INCONNU'}));
 // Never treat favourable weather as a proof of sport or road suitability.
 const remaining=complete&&!view.searchLimited&&!view.limited?view.profileChoiceIds.filter(id=>status.some(x=>x.id===id&&x.status==='SANS-SEUIL')):[];
 return {rows,status,complete,remaining,activationAuthorized:false};
}

export async function diagnostic(now){
 const a=fixtureTrace(),b={...a,segments:[a.segments[0].slice().reverse()]};
 const p=await prepareBatch([{id:'A',item:a},{id:'B',item:b}],{schema:'R27G-speed-reference-v1',activationAuthorized:false,speed:20,days:3,referenceDate:null},now);
 return {passed:p.rows.length===2&&p.rows[0].revision!==p.rows[1].revision&&p.rows[0].start===p.rows[1].start&&p.requests===2,requests:p.requests};
}
