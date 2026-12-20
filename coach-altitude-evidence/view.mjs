import {records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {PastGrade,referenceWindows} from './legacy/banc-r20g-pente-historique/history.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,epoch=631065600000;
export const policy=Object.freeze({rides:12,records:80000,spacingMetres:100});
export function mask(raw,windows){
 if(!Array.isArray(windows)||!windows.length||raw.length<2||raw.length>policy.records)return null;
 let last=-Infinity,w=0,previous=-1;const out=[];
 for(const p of raw){
  if(!finite(p.time)||p.time<=last)return null;last=p.time;
  while(w<windows.length&&p.time>windows[w][1])w++;
  const inside=w<windows.length&&p.time>=windows[w][0],boundary=inside&&previous!==-1&&previous!==w;
  const valid=inside&&!boundary;
  out.push({time:p.time,distance:p.distance,lat:valid?p.lat:null,lon:valid?p.lon:null,alt:valid?p.alt:null});
  if(inside)previous=w;
 }
 return out;
}
export function capture(rows,r){
 ck(!rows.has(r.id)&&/^[a-f0-9]{64}$/.test(r.id)&&['road','indoor','virtual'].includes(r.kind),'IDENTITE');
 const d=r.messages.find(m=>m.global===18)?.fields?.[9]??null;
 const row={source:r.source,kind:r.kind,start:r.start,timerMs:r.timerMs,distanceCm:d,raw:null};rows.set(r.id,row);
 if(r.kind!=='road')return;
 const sorted=[...rows.values()].filter(x=>x.kind==='road').sort((a,b)=>b.start-a.start);
 if(sorted.indexOf(row)<policy.rides&&r.ordered===true&&r.gate.mode==='strict')row.raw=mask(records(r.messages),r.gate.windows);
 let count=0;for(let i=0;i<sorted.length;i++){const x=sorted[i];if(i>=policy.rides||count+(x.raw?.length??0)>policy.records)x.raw=null;count+=x.raw?.length??0}
}
export function inventory(s,rows,now){
 ck(s?.activationAuthorized===false&&s.analytics?.primaryCountedOnce===true&&s.activities===rows.size&&s.catalog.manifest.activities.length===rows.size,'SOURCE');
 const seen=new Set(),routes=[];
 for(const a of s.catalog.manifest.activities){const r=rows.get(a.primary.id),k=JSON.parse(a.reviewKey);ck(r&&!seen.has(a.primary.id)&&r.kind===a.kind&&r.source===a.primary.source&&r.start===k[0]&&r.timerMs===k[2]&&r.distanceCm===k[3],'PROVENANCE');seen.add(a.primary.id);
  if(r.kind!=='road')continue;const startMs=epoch+r.start*1000,endMs=startMs+k[1];ck(Number.isSafeInteger(startMs)&&Number.isSafeInteger(endMs)&&endMs>startMs&&endMs<=now,'HORLOGE');
  routes.push({...r,startMs,endMs,date:localDay(startMs)});
 }
 return routes.sort((a,b)=>b.startMs-a.startMs);
}
const median=xs=>{if(!xs.length)return null;xs.sort((a,b)=>a-b);return (xs[(xs.length-1)>>1]+xs[xs.length>>1])/2};
export function replay(current,history){
 const result={records:current?.length??0,referenceWindows:0,candidates:0,pairedWindows:0,median40:null,median100:null,activationAuthorized:false,roadElevationProven:false};
 if(!current)return result;
 let p=[];if(history.length>=2){const g=new PastGrade(history,current[0].time);p=current.map(({time,lat,lon,distance})=>g.observe({time,lat,lon,distance},time,{fitReplay:true}));}
 const ref=referenceWindows(current);result.referenceWindows=ref.filter(Boolean).length;
 let last=-Infinity,a=[],b=[];
 for(let i=0;i<p.length;i++){const v=p[i];ck(v.qualified===false&&v.target===null&&v.voiceAllowed===false&&v.navigationAuthorized===false,'ACTIVATION');if(!finite(v.grade40)||!finite(v.grade100))continue;result.candidates++;
  if(!ref[i]||!finite(current[i].distance)||current[i].distance-last<policy.spacingMetres)continue;
  last=current[i].distance;a.push(Math.abs(v.grade40-ref[i].grade40));b.push(Math.abs(v.grade100-ref[i].grade100));
 }
 return {...result,pairedWindows:a.length,median40:median(a),median100:median(b)};
}
export function project(routes){
 const current=routes[0],prior=[];let dates=new Set(current?[current.date]:[]),end=current?.raw?.[0]?.time??-Infinity;
 for(const r of routes.slice(1,policy.rides))if(r.raw&&r.endMs<=current.startMs&&!dates.has(r.date)&&r.raw.at(-1).time<end){
  dates.add(r.date);prior.push(r.raw);end=r.raw[0].time;
 }
 return {roadCount:routes.length,currentDate:current?.date??null,retained:routes.filter(r=>r.raw).length,priorDays:prior.length,...replay(current?.raw,prior)};
}
export const terrainAudit=Object.freeze({tiles:5,nodes:8634,nodesTerrainCovered:525,directedEdges:15821,edgeEndpointsTerrainCovered:871,roadElevationProven:false,source:'Audit local des cinq dalles IGN R20D, 17/12/2026'});
