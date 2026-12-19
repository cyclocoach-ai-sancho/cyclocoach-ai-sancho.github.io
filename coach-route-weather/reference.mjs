import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const DAY=86400000,epoch=631065600000,ck=(v,m)=>{if(!v)throw Error(m)};
export function referenceSpeed(snapshot,rows,now){
 const asOf=localDay(now),from=new Date(Date.parse(asOf+'T00:00:00Z')-42*DAY).toISOString().slice(0,10);
 ck(snapshot?.activationAuthorized===false&&snapshot.analytics?.primaryCountedOnce===true&&snapshot.activities===rows.size&&snapshot.catalog.manifest.activities.length===rows.size,'SOURCE');
 const values=[],seen=new Set();
 for(const a of snapshot.catalog.manifest.activities){const r=rows.get(a.primary.id),k=JSON.parse(a.reviewKey);ck(r&&!seen.has(a.primary.id)&&r.kind===a.kind&&r.source===a.primary.source&&r.start===k[0]&&r.reference.result.declaredTimerMs===k[2]&&r.timer.declaredTimerMs===k[2],'PROVENANCE');seen.add(a.primary.id);
  if(r.kind!=='road'||r.mode!=='strict'||r.timer.exact!==true||!Number.isSafeInteger(k[3])||k[3]<=0)continue;
  const start=epoch+k[0]*1000,end=start+k[1],date=localDay(start);ck(Number.isSafeInteger(end)&&end<=now&&k[2]>0,'HORLOGE');if(date<from||localDay(end-1)>=asOf)continue;
  const speed=k[3]/100000/(k[2]/3600000);if(speed>=3&&speed<=70)values.push({speed,date,start});
 }
 const days=new Set(values.map(v=>v.date)).size,sorted=values.sort((a,b)=>a.speed-b.speed||a.start-b.start),middle=sorted[Math.floor((sorted.length-1)/2)];
 return {schema:'R27G-speed-reference-v1',asOf,from,days,qualified:values.length,speed:days>=3?middle.speed:null,referenceDate:days>=3?middle.date:null,activationAuthorized:false};
}
