import {metres} from './legacy/gpx.mjs';
import {plan,retrieve,evaluate,safeWeather,url} from '../coach-weather-context/legacy/h6g3g52-weather.mjs';
const H=3600000,MAX_CELLS=16,MAX_BYTES=1024*1024,MAX_AGE=15*60000,ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,preparedPlans=new WeakMap();
const norm=x=>((x+540)%360)-180;
export function fixtureTrace(){return {type:'trace',name:'Trace fictive',segments:[Array.from({length:13},(_,i)=>({lat:48+i*.001,lon:2,ele:null}))]}}
export async function prepareTrace(item,reference,now,{fixture=false}={}){
 ck(item?.type==='trace'&&Array.isArray(item.segments)&&item.segments.length===1&&item.segments[0].length>=2&&item.segments[0].length<=100000,'TRACE-SEGMENTS');
 ck(finite(now)&&reference?.activationAuthorized===false&&(fixture===true?reference.schema==='R27G-fixture-speed-v1'&&reference.speed===20:reference.schema==='R27G-speed-reference-v1'&&reference.days>=3&&finite(reference.speed)),'REFERENCE');
 const speed=reference.speed;ck(speed>=3&&speed<=70,'VITESSE');
 const pts=item.segments[0];ck(pts.every(p=>finite(p.lat)&&finite(p.lon)&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180),'COORDONNEES');
 const start=(Math.floor(now/H)+1)*H,segments=[];let total=0,time=start;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=metres(a,b);ck(finite(d)&&d<=250,'LACUNE');if(d===0)continue;
  const n=Math.ceil(d/100),point=f=>({lat:a.lat+(b.lat-a.lat)*f,lon:norm(a.lon+norm(b.lon-a.lon)*f)});
  for(let j=0;j<n;j++){const m=d/n,end=start+(total+m)/1000/speed*H;segments.push({start:time,end,metres:m,kmStart:total/1000,path:[point(j/n),point((j+1)/n)]});time=end;total+=m;ck(segments.length<=10000&&time-start<=12*H,'LIMITE')}
 }
 ck(total>0&&segments.length,'TRACE');const p=plan([{label:'A',profile:{segments,arrival:time}}],now);ck(p.cells.length<=MAX_CELLS,'MAILLES');
 const revision=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({pts:pts.map(({lat,lon})=>[lat,lon]),speed,start,fixture})))),x=>x.toString(16).padStart(2,'0')).join('');
 const out=Object.freeze({schema:'R27G-route-weather-plan-v1',revision,fixture,points:pts.length,distanceKm:total/1000,start,end:time,speed,referenceDate:fixture?null:reference.referenceDate,cells:Object.freeze(p.cells.map(c=>Object.freeze({lat:c.lat,lon:c.lon,key:c.key}))),requests:Math.ceil(p.cells.length/8),estimated:true,routeAuthorized:false,automaticPrescription:false,activationAuthorized:false});
 preparedPlans.set(out,p);return out;
}
export async function fetchRouteWeather(prepared,consent,{now=()=>Date.now(),fetcher=globalThis.fetch,signal}={}){
 const p=preparedPlans.get(prepared);ck(p&&consent?.explicit===true&&consent.revision===prepared.revision,'CONSENTEMENT');
 const startedAt=now();ck(startedAt<=prepared.start&&startedAt>=prepared.start-H,'CRENEAU');
 const expected=[];for(let i=0;i<p.cells.length;i+=8)expected.push(url(p.cells.slice(i,i+8)));
 let attempts=0;const controller=new AbortController(),cancel=()=>controller.abort(),timer=setTimeout(cancel,20000);
 if(signal?.aborted)controller.abort();else signal?.addEventListener('abort',cancel,{once:true});
 const base={schema:'R27G-route-weather-result-v1',revision:prepared.revision,fixture:prepared.fixture,routeAuthorized:false,automaticPrescription:false,activationAuthorized:false,weatherCanClearAthlete:false,weather:null};
 try{
  const result=await retrieve(p,{signal:controller.signal,fetcher:async(u,opts)=>{
   ck(!controller.signal.aborted&&u===expected[attempts]&&attempts<prepared.requests,'DESTINATION');attempts++;
   const r=await fetcher(u,{...opts,signal:controller.signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});if(!r.ok)return {ok:false,status:r.status};
   ck(r.headers.get('content-type')?.toLowerCase().includes('application/json'),'FORMAT');const reader=r.body?.getReader();ck(reader,'CORPS');const chunks=[];let size=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;ck(size<=MAX_BYTES,'TAILLE');chunks.push(value)}}catch(e){try{await reader.cancel()}catch{}throw e}finally{reader.releaseLock()}
   const bytes=new Uint8Array(size);let offset=0;for(const value of chunks){bytes.set(value,offset);offset+=value.byteLength}const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return {ok:true,json:async()=>data};
  }});
  const receivedAt=now();if(controller.signal.aborted||receivedAt-startedAt>20000||receivedAt<startedAt||receivedAt>prepared.start||result.errors.length||result.received!==p.cells.length)return {...base,status:'INDISPONIBLE',attempts};
  const weather=safeWeather(evaluate(p.routes[0],result.data)),complete=weather.couvertureComplete>=1-1e-8&&weather.couvertureVent>=1-1e-8;
  return {...base,status:complete?'PREVISION-OK':'INCOMPLETE',attempts,weather,receivedAt,expiresAt:Math.min(receivedAt+MAX_AGE,prepared.start),source:'Open-Meteo'};
 }catch{return {...base,status:'INDISPONIBLE',attempts}}finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
}
export function expireRouteWeather(result,now){return result.expiresAt!==undefined&&(now>=result.expiresAt||now<result.receivedAt)?{...result,status:'PERIMEE',weather:null}:result}
