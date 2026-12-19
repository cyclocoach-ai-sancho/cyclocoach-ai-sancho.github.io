import {plan,retrieve,evaluate,safeWeather} from '../coach-weather-context/legacy/h6g3g52-weather.mjs';
import {simulation} from '../coach-weather-context/view.mjs';
const LIMIT=256*1024,MAX_AGE=15*60000,MAX_REQUEST_MS=15000;
const ck=(b,m)=>{if(!b)throw Error(m)};
function base(duration){
 ck(duration?.schema==='R27D-duration-evidence-v1'&&duration.activationAuthorized===false&&duration.automaticPrescription===false&&duration.historicalReferenceOnly===true&&duration.planning?.activationAuthorized===false&&duration.planning.automaticPrescription===false,'CONTEXTE');
 return {schema:'R27F-live-weather-v1',cautionToday:duration.planning.cautionToday,weatherStatus:'NON-CONSULTEE',routes:[],networkAttempted:false,activationAuthorized:false,automaticPrescription:false,routeAuthorized:false,weatherCanClearAthlete:false,fixtureOnly:true};
}
export function localView(duration){return base(duration)}
// Fixed non-personal public test cell only, never uses GPS or user routes.
export async function fetchTestForecast(duration,consent,{now=()=>Date.now(),fetcher=globalThis.fetch,signal}={}){
 const b=base(duration);ck(consent?.explicit===true&&consent.scope==='fixed-public-test-cell','CONSENTEMENT');
 const startedAt=now(),dummy=simulation(startedAt),p=plan(dummy.candidates.map(({label,profile})=>({label,profile})),startedAt);
 ck(p.cells.length===1&&p.cells[0].lat===48&&p.cells[0].lon===2,'SECTEUR');
 const controller=new AbortController(),cancel=()=>controller.abort(),timer=setTimeout(cancel,MAX_REQUEST_MS);
 if(signal?.aborted)controller.abort();else signal?.addEventListener('abort',cancel,{once:true});
 let attempts=0;
 try{
  const result=await retrieve(p,{signal:controller.signal,fetcher:async(url,options)=>{
   ck(!controller.signal.aborted,'ANNULE');
   const u=new URL(url);ck(u.origin==='https://api.open-meteo.com'&&u.pathname==='/v1/forecast'&&u.searchParams.get('latitude')==='48.00'&&u.searchParams.get('longitude')==='2.00'&&u.searchParams.get('timeformat')==='unixtime'&&u.searchParams.get('timezone')==='GMT','DESTINATION');
   attempts++;ck(attempts===1,'REQUETE');
   const r=await fetcher(url,{...options,signal:controller.signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
   if(!r.ok)return {ok:false,status:r.status};
   ck(r.headers.get('content-type')?.toLowerCase().includes('application/json'),'FORMAT');
   const reader=r.body?.getReader();ck(reader,'CORPS');let total=0;const chunks=[];
   try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;ck(total<=LIMIT,'TAILLE');chunks.push(value)}}catch(e){try{await reader.cancel()}catch{}throw e}finally{reader.releaseLock()}
   const bytes=new Uint8Array(total);let offset=0;for(const value of chunks){bytes.set(value,offset);offset+=value.byteLength}
   const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return {ok:true,json:async()=>data};
  }});
  const receivedAt=now(),valid=Number.isFinite(receivedAt)&&receivedAt>=startedAt&&receivedAt-startedAt<=MAX_REQUEST_MS&&!controller.signal.aborted;
  if(!valid||result.errors.length||result.received!==1)return {...b,weatherStatus:'INDISPONIBLE',networkAttempted:attempts>0};
  const routes=p.routes.map(route=>safeWeather(evaluate(route,result.data)));
  const complete=routes.every(r=>r.couvertureComplete>=1-1e-8&&r.couvertureVent>=1-1e-8);
  return {...b,weatherStatus:complete?'REELLE-TEST':'INCOMPLETE',networkAttempted:true,source:'Open-Meteo',receivedAt,expiresAt:receivedAt+MAX_AGE,window:{start:p.routes[0].edges[0].start,end:p.routes[0].edges.at(-1).end},routes};
 }catch{return {...b,weatherStatus:'INDISPONIBLE',networkAttempted:attempts>0}}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
}
export function expire(v,now){
 ck(v?.schema==='R27F-live-weather-v1'&&v.activationAuthorized===false,'CONTEXTE');
 if(v.expiresAt!==undefined&&(!Number.isFinite(now)||now>=v.expiresAt||now<v.receivedAt))return {...v,weatherStatus:'PERIMEE',routes:[]};
 return v;
}
