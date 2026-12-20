import {records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,epoch=631065600000,R=6371000,STEP=30,NEAR=25,SIZE=25,STRIDE=7,MAX_SAMPLES=600000,COS=Math.cos(35*Math.PI/180);
export const policy=Object.freeze({version:'R27J-proximity-v1',sampleMetres:STEP,maxDistanceMetres:NEAR,maxAngleDegrees:35,maxSamples:MAX_SAMPLES,coverageThreshold:.95});
const valid=(r)=>finite(r.lat)&&Math.abs(r.lat)<=90&&finite(r.lon)&&Math.abs(r.lon)<=180&&!(r.lat===0&&r.lon===0);
const ecef=p=>{const a=p.lat*Math.PI/180,b=p.lon*Math.PI/180,c=Math.cos(a);return [R*c*Math.cos(b),R*c*Math.sin(b),R*Math.sin(a)]};
const length=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),lerp=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
export function sampleRows(rows,windows,declared){
 if(!finite(declared)||declared<1000||declared>300000||!Array.isArray(windows)||!windows.length)return {coverage:0,metres:0,samples:new Float64Array()};
 const counts=new Map();for(const r of rows)if(Number.isSafeInteger(r.time))counts.set(r.time,(counts.get(r.time)??0)+1);
 let last=-1;for(const r of rows)if(finite(r.distance)){if(r.distance<last||r.distance<0||r.distance>declared+1)return {coverage:0,metres:0,samples:new Float64Array()};last=r.distance}
 let wi=0,chunk=0,first=null,tail=null,metres=0,buf=[];
 const flush=()=>{if(chunk>=5&&first&&tail){const d=length(first,tail);if(d>=chunk*.5&&d<=chunk*1.6){const mid=lerp(first,tail,.5),u=tail.map((v,i)=>(v-first[i])/d);buf.push(...mid,...u,chunk);metres+=chunk}}chunk=0;first=tail=null};
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],old=wi;while(wi<windows.length&&windows[wi][1]<=a.time)wi++;if(wi!==old)flush();
  const w=windows[wi],dx=b.distance-a.distance,dt=b.time-a.time;
  if(!w||!valid(a)||!valid(b)||!Number.isSafeInteger(a.time)||!Number.isSafeInteger(b.time)||counts.get(a.time)!==1||counts.get(b.time)!==1||dt<1||dt>10||a.time<w[0]||b.time>w[1]||!finite(a.distance)||!finite(b.distance)||dx<=0||dx>100||dx/dt>25){flush();continue}
  const x=ecef(a),y=ecef(b),geo=length(x,y);if(geo<dx*.55||geo>dx*1.5+3){flush();continue}
  let done=0;while(done<dx-1e-8){const part=Math.min(STEP-chunk,dx-done),p=lerp(x,y,done/dx),q=lerp(x,y,(done+part)/dx);if(!first)first=p;tail=q;chunk+=part;done+=part;if(chunk>=STEP-1e-8)flush()}
 }
 flush();ck(metres<=declared+1,'DISTANCE');
 return {coverage:Math.min(1,metres/declared),metres,samples:new Float64Array(buf)};
}
export function capture(rows,r,budget){
 ck(!rows.has(r.id)&&/^[a-f0-9]{64}$/.test(r.id)&&['road','indoor','virtual'].includes(r.kind),'IDENTITE');
 const session=r.messages.find(m=>m.global===18)?.fields,declared=Number.isSafeInteger(session?.[9])&&session[9]>0?session[9]/100:null;
 let trace=r.kind==='road'&&r.ordered===true&&r.gate.mode==='strict'?sampleRows(records(r.messages),r.gate.windows,declared):{coverage:0,metres:0,samples:new Float64Array()};
 const omitted=budget.samples+trace.samples.length/STRIDE>MAX_SAMPLES;if(omitted)trace={coverage:0,metres:0,samples:new Float64Array()};else budget.samples+=trace.samples.length/STRIDE;
 rows.set(r.id,{source:r.source,kind:r.kind,start:r.start,timerMs:r.timerMs,distanceCm:session?.[9]??null,mode:r.gate.mode,omitted,...trace});
}
export function inventory(s,rows,now){
 ck(s?.activationAuthorized===false&&s.analytics?.primaryCountedOnce===true&&s.activities===rows.size&&s.catalog.manifest.activities.length===rows.size,'SOURCE');
 const seen=new Set(),routes=[];
 for(const a of s.catalog.manifest.activities){const r=rows.get(a.primary.id),k=JSON.parse(a.reviewKey);ck(r&&!seen.has(a.primary.id)&&r.kind===a.kind&&r.source===a.primary.source&&r.start===k[0]&&r.timerMs===k[2]&&r.distanceCm===k[3],'PROVENANCE');seen.add(a.primary.id);
  if(r.kind!=='road')continue;const start=epoch+r.start*1000,end=start+k[1];ck(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&end>start&&end<=now,'HORLOGE');
  routes.push({...r,startMs:start,endMs:end,date:localDay(start)});
 }
 routes.sort((a,b)=>b.startMs-a.startMs);
 return {routes,roadCount:routes.length,qualified:routes.filter(r=>r.coverage>=policy.coverageThreshold).length,partial:routes.filter(r=>r.coverage>0&&r.coverage<policy.coverageThreshold).length,absent:routes.filter(r=>r.coverage===0&&!r.omitted).length,omitted:routes.filter(r=>r.omitted).length,activationAuthorized:false};
}
export function list(v){return {roadCount:v.roadCount,qualified:v.qualified,partial:v.partial,absent:v.absent,omitted:v.omitted,routes:v.routes.map((r,index)=>({index,date:r.date,distanceKm:r.distanceCm===null?null:r.distanceCm/100000,coverage:r.coverage,mode:r.mode,omitted:r.omitted})),activationAuthorized:false}}
function cells(data){const m=new Map();for(let i=0;i<data.length;i+=STRIDE){const key=[0,1,2].map(j=>Math.floor(data[i+j]/SIZE)).join(':');if(!m.has(key))m.set(key,[]);m.get(key).push(i)}return m}
export function compare(v,index){
 ck(Number.isSafeInteger(index)&&v.routes[index],'SELECTION');const r=v.routes[index],prior=v.routes.filter(x=>x.endMs<=r.startMs&&x!==r),cur=r.samples,covered=cur.length>0,grid=cells(cur),union=new Uint8Array(cur.length/STRIDE);let best=null;
 const pct=m=>covered?Math.min(100,m/r.metres*100):null;
 if(covered)for(const p of prior){const seen=new Uint8Array(union.length),a=p.samples;
  if(!a.length)continue;
  for(let j=0;j<a.length;j+=STRIDE){
   const [x,y,z]=[0,1,2].map(k=>Math.floor(a[j+k]/SIZE));
   for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++)for(const i of grid.get([x+dx,y+dy,z+dz].join(':'))??[]){
    if(seen[i/STRIDE])continue;
    const d=Math.hypot(cur[i]-a[j],cur[i+1]-a[j+1],cur[i+2]-a[j+2]),dot=Math.abs(cur[i+3]*a[j+3]+cur[i+4]*a[j+4]+cur[i+5]*a[j+5]);
    if(d<=NEAR&&dot>=COS){seen[i/STRIDE]=1;union[i/STRIDE]=1}
   }
  }
  let m=0;for(let i=0;i<seen.length;i++)if(seen[i])m+=cur[i*STRIDE+6];
  if(m>0&&(!best||m>best.metres))best={date:p.date,metres:m,percent:pct(m),coverage:p.coverage};
 }
 let matched=0;for(let i=0;i<union.length;i++)if(union[i])matched+=cur[i*STRIDE+6];
 const usable=prior.filter(p=>p.metres>0).length,qualified=prior.filter(p=>p.coverage>=policy.coverageThreshold).length;
 return {current:{date:r.date,distanceKm:r.distanceCm===null?null:r.distanceCm/100000,coverage:r.coverage,observedKm:r.metres/1000},prior:prior.length,usable,qualified,incomplete:prior.length-qualified,omitted:prior.filter(p=>p.omitted).length,matchedKm:covered&&usable?matched/1000:null,matchedPercent:usable?pct(matched):null,best,archiveCompletenessKnown:false,roadIdentityProven:false,noveltyProven:false,automaticPrescription:false,activationAuthorized:false};
}
