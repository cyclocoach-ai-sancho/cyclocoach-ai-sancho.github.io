import {plan,evaluate,safeWeather} from './legacy/h6g3g52-weather.mjs';
import {parseForecast,FIELDS,UNITS} from './legacy/h6g3e1-weather.mjs';
const H=3600000,MAX_AGE=15*60000,ck=(v,m)=>{if(!v)throw Error(m)},finite=Number.isFinite;
export const policy=Object.freeze({version:'R27E-weather-context-v1',maxAgeMs:MAX_AGE,simulationOnly:true});
function context(v){ck(v?.schema==='R27D-duration-evidence-v1'&&v.activationAuthorized===false&&v.automaticPrescription===false&&v.historicalReferenceOnly===true&&v.planning?.activationAuthorized===false&&v.planning.automaticPrescription===false,'CONTEXTE');return v.planning}
function base(v){const c=context(v);return {schema:'R27E-weather-context-v1',asOf:c.asOf,cautionToday:c.cautionToday,observationState:c.observationState,weatherStatus:'NON-CONSULTEE',routes:[],networkUsed:false,simulationOnly:true,activationAuthorized:false,automaticPrescription:false,routeAuthorized:false,weatherCanClearAthlete:false}}
function routePlan(candidates,now){
 ck(Array.isArray(candidates)&&candidates.length>0&&candidates.length<=3,'PARCOURS');
 const eligible=candidates.filter(c=>c.admissible===true),labels=new Set();
 for(const c of candidates)ck(typeof c.admissible==='boolean'&&typeof c.label==='string'&&/^[A-C]$/.test(c.label)&&!labels.has(c.label)&&(labels.add(c.label),true),'IDENTITE');
 for(const c of eligible){
  const p=c.profile;ck(Array.isArray(p?.segments)&&p.segments.length>0&&p.segments.length<=1000&&finite(p.arrival)&&p.arrival===p.segments.at(-1).end,'PROFIL');
  for(const [i,s] of p.segments.entries())ck(finite(s.start)&&finite(s.end)&&s.end>s.start&&finite(s.metres)&&s.metres>0&&finite(s.kmStart)&&Array.isArray(s.path)&&s.path.length>=2&&s.path.length<=1000&&s.path.every(p=>finite(p.lat)&&finite(p.lon)&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180)&&(!i||s.start===p.segments[i-1].end),'PORTION');
 }
 return eligible.length?plan(eligible.map(({label,profile})=>({label,profile})),now):{cells:[],routes:[]};
}
// Packet is simulation only until a consented, verified real fetch adapter exists.
export function reviewWeather(duration,candidates,packet,now){
 const v=base(duration);if(packet===null)return v;
 ck(packet?.schema==='R27E-simulated-forecast-v1'&&packet.source==='Open-Meteo-fixture'&&finite(now)&&finite(packet.capturedAt)&&packet.capturedAt<=now,'PREVISION');
 ck(packet.routeRevision===JSON.stringify(candidates),'REVISION');
 const p=routePlan(candidates,now);if(now-packet.capturedAt>MAX_AGE)return {...v,weatherStatus:'SIMULATION-PERIMEE'};
 ck(Array.isArray(packet.cells)&&packet.cells.length<=p.cells.length,'MAILLES');
 const wanted=new Map(p.cells.map(c=>[c.key,c])),data=new Map();
 for(const c of packet.cells){const k=wanted.get(c.key);ck(k&&!data.has(c.key)&&c.raw?.latitude===k.lat&&c.raw?.longitude===k.lon,'MAILLE');data.set(c.key,parseForecast(c.raw))}
 const routes=candidates.map(c=>{if(!c.admissible)return {label:c.label,admissible:false,status:'INADMISSIBLE',weather:null};
  const r=safeWeather(evaluate(p.routes.find(r=>r.label===c.label),data));return {label:c.label,admissible:true,status:r.statut,weather:r}});
 return {...v,weatherStatus:'SIMULATION',routes,source:packet.source,capturedAt:packet.capturedAt,weatherCanClearAthlete:false};
}
export function simulation(now,{missing=false,stale=false,wind=20,from=0,danger=false,excludeB=false}={}){
 const start=(Math.floor(now/H)+1)*H,end=start+H;
 const profile=(a,b)=>({segments:[{start,end,metres:1000,kmStart:0,path:[a,b]}],arrival:end});
 const candidates=[{label:'A',admissible:true,profile:profile({lat:48,lon:2},{lat:48.009,lon:2})},{label:'B',admissible:!excludeB,profile:profile({lat:48,lon:2},{lat:47.991,lon:2})}];
 const p=routePlan(candidates,now),t=start/1000,values=[15,15,0,0,danger?95:0,wind,from,wind+5];
 const cells=p.cells.map(c=>{const hourly={time:[t,t+3600]},hourly_units={time:'unixtime'};for(const [i,k] of FIELDS.entries()){hourly[k]=[values[i],values[i]];hourly_units[k]=UNITS[i]}if(missing)hourly.wind_direction_10m=[null,null];return {key:c.key,raw:{latitude:c.lat,longitude:c.lon,hourly,hourly_units}}});
 return {candidates,packet:{schema:'R27E-simulated-forecast-v1',source:'Open-Meteo-fixture',capturedAt:now-(stale?MAX_AGE+1:0),routeRevision:JSON.stringify(candidates),cells}};
}
