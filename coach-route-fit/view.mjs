import {sealPack,verifyPack,buildCandidateGraph,SCHEMA} from '../coach-route-choice/legacy/package.mjs';
import {PROFILE} from '../coach-route-choice/legacy/policy.mjs';
import {prepare,fixturePacket,review} from '../coach-route-choice/view.mjs';
import {distance} from '../coach-weather-context/legacy/h6g3g1-routes.mjs';
import {overlap} from './legacy/route-diversity.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},H=3600000;
export const target=Object.freeze({minutesMin:25,minutesMax:50,gainMax:250,speed:20,simulationOnly:true});
export function mapFixture(now){
 const coords=[[48,2,100],[48.04,2,150],[48.02,2.035,120],[48,2.06,180],[48.025,2.035,150],[47.96,2,650],[47.98,2.035,300],[47.96,1.96,120],[47.98,1.96,110]];
 const node=coords.map(([lat,lon],i)=>({type:'node',id:i+1,lat,lon,tags:{}}));
 const way=(id,nodes,surface)=>({type:'way',id,nodes,tags:{highway:'residential',surface}});
 return {schema:SCHEMA,profile:PROFILE,id:'fiction',dataset:'fiction',snapshot:new Date(Math.floor(now/1000)*1000).toISOString().replace('.000Z','Z'),source:'R27H fictional map only',bbox:[47.9,1.9,48.1,2.1],elements:[...node,way(11,[1,2,3,1],'asphalt'),way(12,[1,4,5,1],'concrete'),way(13,[1,6,7,1],'asphalt'),way(14,[1,8,9,1],'gravel')],elevations:coords.map((p,i)=>[i+1,p[2]])};
}
// Bounded enumeration on a verified candidate graph. No virtual link or reverse duplicate.
export async function generate(raw,now,{maxExpansions=10000}={}){
 ck(Number.isSafeInteger(maxExpansions)&&maxExpansions>0&&maxExpansions<=10000,'BUDGET');
 const {body}=await verifyPack(raw);
 ck(body.source==='R27H fictional map only'&&body.dataset==='fiction'&&Math.abs(now-Date.parse(body.snapshot))<60000,'SIMULATION');
 const g=buildCandidateGraph([body]),seen=new Set(),routes=[];let expansions=0,limited=false;
 function visit(node,edges,visited,metres,gain){
  for(const e of g.adjacency.get(node)??[]){
   if(expansions>=maxExpansions){limited=true;return}expansions++;
   const d=distance(g.nodes.get(node),g.nodes.get(e.to));if(!(d>=1))continue;
   const next=[...edges,{from:e.from,to:e.to,wayId:e.wayId,length:d,fromNode:e.from,toNode:e.to}],sum=metres+d,up=gain===null||e.elevationGain===null?null:gain+e.elevationGain;
   if(e.to===1){
    if(next.length<3)continue;
    const edgeKeys=next.map(x=>[x.from,x.to].sort((a,b)=>a-b).join(':')+':'+x.wayId).sort(),key=edgeKeys.join('|');
    if(seen.has(key))continue;seen.add(key);
    const minutes=sum/1000/target.speed*60,reason=up===null?'Dénivelé inconnu':minutes<target.minutesMin||minutes>target.minutesMax?'Durée estimée hors exemple':up>target.gainMax?'Dénivelé hors exemple':null;
    routes.push({route:{segments:next},distanceKm:sum/1000,gain:up,minutes,reason,eligible:reason===null});continue;
   }
   if(visited.has(e.to)||next.length>=30||sum>target.minutesMax/60*target.speed*1000){if(next.length>=30)limited=true;continue}
   visit(e.to,next,new Set([...visited,e.to]),sum,up);
   if(limited&&expansions>=maxExpansions)return;
  }
 }
 visit(1,[],new Set([1]),0,0);
 const suitable=routes.filter(r=>r.eligible).sort((a,b)=>Math.abs(a.minutes-37.5)-Math.abs(b.minutes-37.5)),selected=[];
 for(const r of suitable)if(selected.length<3&&selected.every(s=>overlap(s,r)<=.7))selected.push(r);
 return {routes,selected,expansions,limited,graphExclusions:g.rejected,routingAuthorized:false};
}
export function localReferences(ctx,speed){
 ck(ctx?.schema==='R27D-duration-evidence-v1'&&ctx.activationAuthorized===false&&ctx.automaticPrescription===false&&speed?.schema==='R27G-speed-reference-v1'&&speed.activationAuthorized===false&&speed.asOf===ctx.asOf,'CONTEXTE');
 const road=ctx.groups.find(g=>g.kind==='road');ck(road?.recent&&typeof road.recent.support==='boolean','REFERENCE');
 const ex=road.example;return {caution:ctx.planning.cautionToday,referenceDurationMs:road.recent.support?road.recent.middleObservedMs:null,referenceDate:road.recent.support?road.recent.referenceDate:null,referenceSpeed:speed.days>=3?speed.speed:null,speedDate:speed.days>=3?speed.referenceDate:null,exampleMs:ex?.timerMs??null,exampleDate:ex?.sourceDate??null,personalRouteProposed:false};
}
export async function run(ctx,speed,now,mode='normal'){
 const refs=localReferences(ctx,speed),raw=await sealPack(mapFixture(now)),g=await generate(raw,now);
 const selected=g.selected.map((r,i)=>({label:'ABC'[i],edges:r.route.segments.map(({from,to,wayId})=>({from,to,wayId}))}));
 const cap=selected.length?await prepare(raw,selected,now):null,w=cap?review(ctx,cap,fixturePacket(cap,mode),now):null;
 const chosen=g.selected.map((r,i)=>({label:'ABC'[i],distanceKm:r.distanceKm,durationMinutes:r.minutes,elevationGain:r.gain,weather:w?.routes[i]?.weather??null}));
 return {refs,target,chosen,rejected:g.routes.filter(r=>!r.eligible).map(r=>({reason:r.reason,distanceKm:r.distanceKm,elevationGain:r.gain})),graphExclusions:g.graphExclusions,limited:g.limited,comparisonAvailable:w?.comparisonAvailable===true&&!g.limited,simulationOnly:true,networkUsed:false,automaticPrescription:false,routingAuthorized:false,activationAuthorized:false};
}
