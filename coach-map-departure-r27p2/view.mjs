import {analyze} from './cycle-catalog-v1.mjs';
import {distance} from '../coach-weather-context/legacy/h6g3g1-routes.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,key=(a,b)=>a<b?a+':'+b:b+':'+a;
export const policy=Object.freeze({gapMetres:30,gpsAccuracyMetres:25,gpsAgeMs:30000,minKm:5,maxKm:100});
const validPoint=p=>p&&finite(p.lat)&&finite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
export function validatePoint(p,now){
 ck(validPoint(p)&&['control','manual','gps'].includes(p.mode)&&finite(now),'POINT');
 if(p.mode==='gps')ck(finite(p.accuracy)&&p.accuracy>0&&p.accuracy<=policy.gpsAccuracyMetres&&finite(p.timestamp)&&p.timestamp<=now&&now-p.timestamp<=policy.gpsAgeMs,'GPS-QUALITE');
 return {lat:p.lat,lon:p.lon,mode:p.mode};
}
export function controlPoint(graph,{minKm=policy.minKm,maxKm=policy.maxKm}={}){
 let best=null;analyze(graph,{onCycle:c=>{if(c.distanceKm>=minKm&&c.distanceKm<=maxKm&&(!best||c.distanceKm>best.distanceKm))best=c}});
 if(!best)return null;
 const n=graph.nodes.get(best.nodes[0]);return {lat:n.lat,lon:n.lon,mode:'control',nodeId:best.nodes[0]};
}
function usable(graph){
 const links=new Map();
 for(const e of graph.edges){const len=distance(graph.nodes.get(e.from),graph.nodes.get(e.to));if(!(len>=1))continue;const k=key(e.from,e.to);if(!links.has(k))links.set(k,{len,dirs:new Map()});const l=links.get(k),previous=l.dirs.get(e.from);if(previous&&previous.wayId!==e.wayId)l.ambiguous=true;else l.dirs.set(e.from,e)}
 const nodes=new Set();for(const l of links.values())if(!l.ambiguous)for(const e of l.dirs.values()){nodes.add(e.from);nodes.add(e.to)}
 return {links,nodes};
}
export function review(graph,input,now,{minKm=policy.minKm,maxKm=policy.maxKm}={}){
 ck(graph?.routingAuthorized===false&&graph.routeGuidanceActive===false,'GRAPHE');const p=validatePoint(input,now),{links,nodes}=usable(graph);
 const base={mode:p.mode,gapMetres:null,nearbyNode:false,connectionProven:false,routeAuthorized:false,activationAuthorized:false,searchExhaustive:false,actualDepartureKnown:false,personalPointProvided:p.mode!=='control',examples:[],inRange:0,limited:false};
 let nearest=null,gap=Infinity;
 for(const id of nodes){const d=distance(p,graph.nodes.get(id));if(d<gap||d===gap&&id<nearest){nearest=id;gap=d}}
 if(nearest===null||gap>policy.gapMetres)return {...base,reason:'HORS-COUVERTURE',gapMetres:Number.isFinite(gap)?gap:null};
 // A close point is not a map match. In particular, another road could be even closer.
 // Exact control node is internal and must match its known coordinates, never a personal fix.
 if(p.mode==='control'&&input.nodeId!==nearest) return {...base,reason:'CONTROLE-AMBIGU',gapMetres:gap};
 if(p.mode!=='control'){
  for(const id of nodes)if(id!==nearest){const d=distance(p,graph.nodes.get(id));if(d<=Math.max(3,gap+3)&&!links.has(key(nearest,id)))return {...base,reason:'PROXIMITE-AMBIGUE',gapMetres:gap}}
 }
 const candidates=[];const stats=analyze(graph,{minKm,maxKm,root:nearest,onCycle:c=>{
  const i=c.nodes.indexOf(nearest);if(i<0||c.distanceKm<minKm||c.distanceKm>maxKm)return;
  const order=c.nodes.slice(i).concat(c.nodes.slice(0,i)),physical=[],lengths=[];let gain=0;
  ck(order[0]===nearest&&new Set(order).size===order.length,'BOUCLE');
  for(let j=0;j<order.length;j++){
    const a=order[j],b=order[(j+1)%order.length],k=key(a,b),l=links.get(k),edge=l?.dirs.get(a);
    ck(edge&&!l.ambiguous&&edge.to===b,'SENS');physical.push(k);lengths.push(l.len);gain=gain===null||!finite(edge.elevationGain)?null:gain+edge.elevationGain;
  }
  ck(new Set(physical).size===physical.length,'RETOUR');
  const distanceKm=lengths.reduce((s,x)=>s+x,0)/1000;ck(Math.abs(distanceKm-c.distanceKm)<1e-8,'DISTANCE');
  candidates.push({distanceKm,arcs:physical.length,elevationGain:gain,physical,closed:true});
 }});
 candidates.sort((a,b)=>b.distanceKm-a.distanceKm);const examples=[];
 for(const a of candidates){if(examples.length>=3)break;const ap=new Set(a.physical);if(examples.every(b=>b.physical.filter(k=>ap.has(k)).reduce((s,k)=>s+links.get(k).len,0)/(Math.min(a.distanceKm,b.distanceKm)*1000)<=.7))examples.push(a)}
 return {...base,reason:examples.length?'BOUCLES':'AUCUNE-BOUCLE-TROUVEE',gapMetres:gap,nearbyNode:true,inRange:candidates.length,limited:stats.limited,examples:examples.map(({physical,...r})=>r)};
}
export function diagnostic(graph,now,options={}){
 const p=controlPoint(graph,options);if(!p)return {control:null,outside:null,passed:false,reason:'AUCUN-POINT-CONTROLE',activationAuthorized:false};
 const control=review(graph,p,now,options),outside=review(graph,{lat:-89,lon:0,mode:'manual'},now,options);
 return {control,outside,passed:control.reason==='BOUCLES'&&control.gapMetres<.001&&control.examples.every(x=>x.closed)&&outside.reason==='HORS-COUVERTURE'&&!outside.examples.length,activationAuthorized:false};
}
