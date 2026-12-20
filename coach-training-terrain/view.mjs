import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {reviewBatch as baseReview} from '../coach-gpx-choice-r27q/context.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,epoch=631065600000,DAY=86400000;
export const policy=Object.freeze({windowDays:42,minDays:3,minCoverage:.8,contrast:.05,blockMetres:100});
const labels=['Descente','0 %','1–2 %','3–4 %','5–6 %','7–8 %','9–10 %','11 % et +','Inconnue'];
const band=g=>g<-.5?0:Math.round(g)<=0?1:Math.round(g)<=2?2:Math.round(g)<=4?3:Math.round(g)<=6?4:Math.round(g)<=8?5:Math.round(g)<=10?6:7;
export function summarizeBlocks(blocks,declared){
 const meters=Array(9).fill(0);let block=0,rise=0,previous=null,seconds=0;
 const flush=()=>{if(block>0){const g=100*rise/block;meters[block>=30&&Math.abs(g)<=35?band(g):8]+=block}block=rise=0};
 for(const b of blocks){ck(finite(b.meters)&&b.meters>0&&finite(b.rise)&&Number.isSafeInteger(b.seconds)&&b.seconds>0,'BLOC');
  if(previous&&(previous.window!==b.window||previous.end!==b.start||Math.abs(previous.to-b.from)>1e-6))flush();
  let at=0;while(at<b.meters-1e-8){const part=Math.min(policy.blockMetres-block,b.meters-at);block+=part;rise+=b.rise*part/b.meters;at+=part;if(block>=policy.blockMetres-1e-8)flush()}seconds+=b.seconds;previous=b;
 }
 flush();const measured=meters.reduce((s,x)=>s+x,0),known=measured-meters[8];
 if(!finite(declared)||declared<=0||measured>declared+1)return {coverage:null,bands:null,seconds};
 const den=Math.max(declared,measured),unknown=Math.max(0,den-known);
 return {coverage:known/den,bands:meters.map((m,i)=>({label:labels[i],fraction:(i===8?unknown:m)/den})),seconds};
}
export function capture(rows,r,now,records,geometryBlocks){
 ck(!rows.has(r.id)&&/^[a-f0-9]{64}$/.test(r.id),'IDENTITE');
 const d=r.messages.find(m=>m.global===18)?.fields?.[9]??null,startMs=epoch+r.start*1000;
 let terrain=null;
 if(r.kind==='road'&&r.ordered===true&&r.gate.mode==='strict'&&startMs>=now-(policy.windowDays+2)*DAY){
  terrain=summarizeBlocks(geometryBlocks(records(r.messages),r.gate.windows),d===null?null:d/100);ck(terrain.seconds<=r.geometrySeconds,'GEOMETRIE');
 }
 rows.set(r.id,{source:r.source,start:r.start,kind:r.kind,timerMs:r.timerMs,distanceCm:d,terrain});
}
const sum=(bands,names)=>bands.filter(b=>names.includes(b.label)).reduce((s,b)=>s+b.fraction,0);
const gentle=['0 %','1–2 %'],climb=['3–4 %','5–6 %','7–8 %','9–10 %'],steep=['7–8 %','9–10 %','11 % et +'];
export function inventory(snapshot,rows,now){
 ck(snapshot?.activationAuthorized===false&&snapshot.analytics?.primaryCountedOnce===true&&snapshot.activities===rows.size&&snapshot.catalog.manifest.activities.length===rows.size,'SOURCE');
 const asOf=localDay(now),from=new Date(Date.parse(asOf+'T00:00:00Z')-policy.windowDays*DAY).toISOString().slice(0,10),seen=new Set(),recent=[];
 for(const a of snapshot.catalog.manifest.activities){const r=rows.get(a.primary.id),k=JSON.parse(a.reviewKey);ck(r&&!seen.has(a.primary.id)&&r.source===a.primary.source&&r.kind===a.kind&&r.start===k[0]&&r.timerMs===k[2]&&r.distanceCm===k[3],'PROVENANCE');seen.add(a.primary.id);
  if(r.kind!=='road')continue;const start=epoch+r.start*1000,end=start+k[1],date=localDay(start);ck(Number.isSafeInteger(end)&&end>start&&end<=now,'HORLOGE');if(date<from||localDay(end-1)>=asOf)continue;
  const t=r.terrain,b=t?.bands;recent.push({date,start,coverage:t?.coverage??null,eligible:b!=null&&t.coverage>=policy.minCoverage,gentle:b?sum(b,gentle):null,climb:b?sum(b,climb):null,steep:b?sum(b,steep):null,unknown:b?sum(b,['Inconnue']):null});
 }
 recent.sort((a,b)=>b.start-a.start);const unique=new Map();for(const r of recent)if(r.eligible&&!unique.has(r.date))unique.set(r.date,r);
 return {asOf,from,roadCount:recent.length,covered:recent.filter(x=>x.eligible).length,days:[...unique.values()],activationAuthorized:false};
}
const floor=x=>Math.floor(x*100+1e-8)/100,ceil=x=>Math.min(1,Math.ceil(x*100-1e-8)/100);
export function propose(refs,terrain){
 ck(refs?.activationAuthorized===false&&refs.trainingPrescribed===false&&terrain?.activationAuthorized===false&&refs.asOf===terrain.asOf,'CONTEXTE');
 const byClimb=[...terrain.days].sort((a,b)=>a.climb-b.climb||a.start-b.start),n=byClimb.length,ready=n>=policy.minDays,latest=terrain.days[0]??null;
 const low=ready?byClimb[Math.floor((n-1)/3)]:null,mid=ready?byClimb[Math.floor((n-1)/2)]:null,high=ready?byClimb[Math.ceil(2*(n-1)/3)]:null;
 const contrast=ready&&high.climb-low.climb>=policy.contrast;
 const types=ready?[{id:'FLUIDITE',ref:low,constraints:[{name:'PLAT-DOUX',bands:gentle,min:floor(low.gentle)},{name:'PENTES-FORTES',bands:steep,max:ceil(low.steep+low.unknown)}]},{id:'ENDURANCE',ref:mid,constraints:[{name:'PENTES-FORTES',bands:steep,max:ceil(mid.steep+mid.unknown)}]},{id:'MONTEES',ref:high,constraints:[{name:'MONTEES-CIBLES',bands:climb,min:floor(high.climb)},{name:'PENTES-FORTES',bands:steep,max:ceil(high.steep+high.unknown)}]}]:[];
 let id=null,why='CONTEXTE-OU-DUREE-INDISPONIBLE';
 if(refs.basis==='EXEMPLE-CONTEXTE'&&refs.caution==='AUCUNE-ALERTE-DECLAREE'&&refs.target){
  if(!ready){why='HISTORIQUE-RELIEF-INSUFFISANT';id='ENDURANCE-DUREE'}
  else if(contrast&&latest.climb>=high.climb){id='FLUIDITE';why='ALTERNER-APRES-RELIEF-ELEVE'}
  else if(contrast&&latest.climb<=low.climb&&floor(high.climb)>0){id='MONTEES';why='ALTERNER-APRES-RELIEF-FAIBLE'}
  else{id='ENDURANCE';why='REFERENCE-MEDIANE'}
 }
 const picked=types.find(x=>x.id===id)??null;
 // When context is unavailable, keep a descriptive comparison against a middle observed route,
 // not a proposed session. Never turn warning context into an active workout.
 const comparison=picked??(ready&&refs.target&&refs.basis==='REFERENCE-HISTORIQUE'?types.find(x=>x.id==='ENDURANCE'):null);
 return {...refs,terrain:{roadCount:terrain.roadCount,covered:terrain.covered,distinctDays:n,from:terrain.from,latest,contrast,types},objective:id,objectiveReason:why,reference:comparison?.ref??null,constraints:comparison?.constraints??[],trainingPrescribed:false,activationAuthorized:false};
}
export function reviewBatch(items,refs){
 const out=baseReview(items,refs);if(!out.comparison||!refs.constraints?.length)return out;
 const byId=new Map(out.profiles.map(p=>[p.id,p]));
 for(const r of out.comparison.results){if(r.status==='TRACE-REFUSEE')continue;const p=byId.get(r.id),unknown=p.bands.at(-1).km/p.distanceKm;
  for(const c of refs.constraints){const observed=p.bands.filter(b=>c.bands.includes(b.label)).reduce((s,b)=>s+b.km,0)/p.distanceKm,lower=Math.max(0,Math.min(1,observed)),upper=Math.max(lower,Math.min(1,observed+unknown));let ok,penalty;
   if(c.min!==undefined){ok=lower+1e-8>=c.min?true:upper<c.min-1e-8?false:null;penalty=Math.max(0,c.min-upper)}
   else {ok=upper<=c.max+1e-8?true:lower>c.max+1e-8?false:null;penalty=Math.max(0,lower-c.max)}
   r.checks.push({name:c.name,observed:{min:lower,max:upper},ok,penalty:ok===null?null:penalty});
  }
  r.failed=r.checks.filter(c=>c.ok===false).length;r.unknown=r.checks.filter(c=>c.ok===null).length;r.score=r.checks.reduce((s,c)=>s+(c.penalty??0),0);r.status=r.failed?'HORS-OBJECTIF':r.unknown?'A-COMPLETER':'CONFORME-PROFIL';r.sportsValidated=r.failed===0&&r.unknown===0;
 }
 const ranked=out.comparison.results.filter(r=>r.status!=='TRACE-REFUSEE').sort((a,b)=>a.failed-b.failed||a.unknown-b.unknown||a.score-b.score||a.id.localeCompare(b.id)),best=ranked[0];
 Object.assign(out.comparison,{rankedIds:ranked.map(x=>x.id),bestId:best?.id??null,selectedId:best?.sportsValidated?best.id:null,sportsProfileValidated:best?.sportsValidated===true});
 out.closestId=best?.id??null;out.profileSelectedId=['EXEMPLE-CONTEXTE','FICTIF'].includes(refs.basis)?out.comparison.selectedId:null;return out;
}
export function sportFixture(){
 const trace=(step,missing=false)=>({type:'trace',segments:[Array.from({length:91},(_,i)=>({lat:48+i*.001,lon:2,ele:missing?null:100+i*step}))]});
 const refs={basis:'FICTIF',speedKmh:20,target:{practice:'road',speedKmh:20,minutesMin:27,minutesMax:33},constraints:[{name:'MONTEES-CIBLES',bands:climb,min:.2}],trainingPrescribed:false,activationAuthorized:false};
 const result=reviewBatch([{id:'PLAT',item:trace(0)},{id:'MONTEE',item:trace(4)},{id:'INCONNU',item:trace(0,true)}],refs);
 return {picked:result.profileSelectedId,flat:result.comparison.results.find(x=>x.id==='PLAT').status,unknown:result.comparison.results.find(x=>x.id==='INCONNU').status,passed:result.profileSelectedId==='MONTEE'&&result.comparison.results.find(x=>x.id==='PLAT').status==='HORS-OBJECTIF'&&result.comparison.results.find(x=>x.id==='INCONNU').status==='A-COMPLETER'};
}
