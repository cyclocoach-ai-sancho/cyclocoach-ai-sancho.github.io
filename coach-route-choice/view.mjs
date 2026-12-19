import {sealPack,verifyPack,buildCandidateGraph,SCHEMA} from './legacy/package.mjs';
import {PROFILE} from './legacy/policy.mjs';
import {distance} from '../coach-weather-context/legacy/h6g3g1-routes.mjs';
import {plan} from '../coach-weather-context/legacy/h6g3g52-weather.mjs';
import {FIELDS,UNITS} from '../coach-weather-context/legacy/h6g3e1-weather.mjs';
import {reviewWeather} from '../coach-weather-context/view.mjs';
const H=3600000,check=(v,m)=>{if(!v)throw Error(m)};
const source='R27H fictional map only', token=new WeakMap();
export function fixtureBody(now){
 const coords=[[48,2],[48.012,2],[48.006,2.002],[48,2.015],[48.002,2.008],[47.99,2],[47.99,2.01]];
 const node=coords.map(([lat,lon],i)=>({type:'node',id:i+1,lat,lon,tags:{}}));
 const way=(id,nodes,surface)=>({type:'way',id,nodes,tags:{highway:'residential',surface}});
 return {schema:SCHEMA,profile:PROFILE,id:'fiction',dataset:'fiction',snapshot:new Date(Math.floor(now/1000)*1000).toISOString().replace('.000Z','Z'),source,bbox:[47.9,1.9,48.1,2.1],elements:[...node,way(11,[1,2,3,1],'asphalt'),way(12,[1,4,5,1],'concrete'),way(13,[1,6,7,1],'gravel')],elevations:[]};
}
const loop=(label,wayId,nodes)=>({label,edges:nodes.slice(1).map((to,i)=>({from:nodes[i],to,wayId}))});
export const fixtureRoutes=()=>[loop('A',11,[1,2,3,1]),loop('B',12,[1,4,5,1]),loop('C',13,[1,6,7,1])];
export async function prepare(raw,routes,now){
 check(Number.isFinite(now),'DATE');const pack=await verifyPack(raw);
 // Only a test dataset is accepted here; a hash is not authentic cartographic provenance.
 check(pack.body.source===source&&pack.body.dataset==='fiction'&&Math.abs(now-Date.parse(pack.body.snapshot))<60000,'SIMULATION-ONLY');
 const graph=buildCandidateGraph([pack.body]),wayMap=new Map(pack.body.elements.filter(e=>e.type==='way').map(e=>[e.id,e]));
 check(Array.isArray(routes)&&routes.length>0&&routes.length<=3,'CANDIDATES');
 const labels=new Set(),start=(Math.floor(now/H)+1)*H,views=[],candidates=[];
 for(const r of routes){
  check(/^[A-C]$/.test(r.label)&&!labels.has(r.label)&&Array.isArray(r.edges)&&r.edges.length<=1000,'ROUTE');labels.add(r.label);
  let reason=null,metres=0,at=start,gain=0,gainKnown=true;const segments=[],seen=new Set(),visited=new Set();
  if(r.edges.length<3||r.edges[0].from!==1||r.edges.at(-1).to!==1)reason='Boucle non fermée au départ commun';
  for(let i=0;!reason&&i<r.edges.length;i++){
   const e=r.edges[i],key=[e.from,e.to].sort((a,b)=>a-b).join(':');
   if((i&&r.edges[i-1].to!==e.from)||seen.has(key)||visited.has(e.from)){reason='Raccordement discontinu ou retour répété';break}
   seen.add(key);visited.add(e.from);
   const exact=(graph.adjacency.get(e.from)??[]).find(x=>x.to===e.to&&x.wayId===e.wayId);
   if(!exact){const s=wayMap.get(e.wayId)?.tags.surface;reason='Portion exclue par le graphe routier'+(s?' (surface déclarée : '+s+')':'');break}
   const a=graph.nodes.get(e.from),b=graph.nodes.get(e.to),d=distance(a,b),end=at+d/20000*H;
   if(!(d>=1)){reason='Géométrie insuffisante';break}
   segments.push({start:at,end,metres:d,kmStart:metres/1000,path:[{lat:a.lat,lon:a.lon},{lat:b.lat,lon:b.lon}]});at=end;metres+=d;
   if(exact.elevationGain===null)gainKnown=false;else gain+=exact.elevationGain;
  }
  const eligible=reason===null;
  candidates.push({label:r.label,admissible:eligible,profile:eligible?{segments,arrival:at}:null});
  views.push({label:r.label,eligible,reason,distanceKm:eligible?metres/1000:null,elevationGain:eligible&&gainKnown?gain:null});
 }
 const eligible=candidates.filter(c=>c.admissible),p=eligible.length?plan(eligible.map(({label,profile})=>({label,profile})),now):{cells:[],routes:[]};
 const cap=Object.freeze({mapDigest:pack.meta.sha256,routeRevision:JSON.stringify({map:pack.meta.sha256,candidates}),simulationOnly:true,routingAuthorized:false,routeGuidanceActive:false});
 token.set(cap,{views,candidates,p,now});return cap;
}
export function fixturePacket(cap,mode='normal'){
 const s=token.get(cap);check(s,'PREPARATION');check(['normal','missing','stale','danger'].includes(mode),'MODE');
 const start=(Math.floor(s.now/H)+1)*H/1000;
 const cells=s.p.cells.map(c=>{const time=Array.from({length:14},(_,i)=>start+i*3600),hourly={time},hourly_units={time:'unixtime'},values=[15,15,0,0,mode==='danger'?95:0,20,0,25];
 for(const [i,k] of FIELDS.entries()){hourly[k]=time.map(()=>mode==='missing'&&k==='wind_direction_10m'?null:values[i]);hourly_units[k]=UNITS[i]}return {key:c.key,raw:{latitude:c.lat,longitude:c.lon,hourly,hourly_units}}});
 return {schema:'R27H-fixture-v1',revision:cap.routeRevision,capturedAt:s.now-(mode==='stale'?900001:0),cells};
}
export function review(ctx,cap,packet,now){
 const s=token.get(cap);check(s,'PREPARATION');check(packet?.schema==='R27H-fixture-v1'&&packet.revision===cap.routeRevision,'REVISION');
 const v=reviewWeather(ctx,s.candidates,{schema:'R27E-simulated-forecast-v1',source:'Open-Meteo-fixture',capturedAt:packet.capturedAt,routeRevision:JSON.stringify(s.candidates),cells:packet.cells},now);
 const routes=s.views.map(r=>({...r,weather:r.eligible?v.routes.find(w=>w.label===r.label)?.weather??null:null}));
 // No weighted sport score: incomplete or adverse weather cannot produce a preferred choice.
 const usable=routes.filter(r=>r.eligible),complete=usable.length>1&&usable.every(r=>r.weather?.statut==='aucun_seuil'&&r.weather.couvertureComplete>=1-1e-8&&r.weather.couvertureVent>=1-1e-8);
 return {cautionToday:v.cautionToday,routes,weatherStatus:v.weatherStatus,comparisonAvailable:complete,simulationOnly:true,activationAuthorized:false,automaticPrescription:false,routingAuthorized:false,routeGuidanceActive:false,networkUsed:false};
}
export async function simulation(ctx,now,mode='normal'){const cap=await prepare(await sealPack(fixtureBody(now)),fixtureRoutes(),now);return review(ctx,cap,fixturePacket(cap,mode),now)}
