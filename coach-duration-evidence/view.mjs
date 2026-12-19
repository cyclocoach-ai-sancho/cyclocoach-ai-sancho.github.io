import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const DAY=86400000,epoch=631065600000,types=['road','indoor','virtual'],modes=['strict','provisional-interior','conditional-candidate','declared-only'];
const ck=(b,m)=>{if(!b)throw Error(m)},safe=Number.isSafeInteger;
export const policy=Object.freeze({version:'R27D-duration-evidence-v1',windowDays:42,minDistinctDays:3});
export function projectDurations(planning,snapshot,rows,now){
 const asOf=localDay(now),from=new Date(Date.parse(asOf+'T00:00:00Z')-policy.windowDays*DAY).toISOString().slice(0,10);
 ck(planning?.schema==='R27C-planning-context-v1'&&planning.asOf===asOf&&planning.activationAuthorized===false&&planning.automaticPrescription===false&&planning.fitnessEstimated===false&&planning.fatigueEstimated===false&&planning.recoveryEstimated===false&&planning.legacyUsedForDecision===false&&planning.externalUsedForDecision===false,'CONTEXTE');
 ck(snapshot?.activationAuthorized===false&&snapshot.analytics?.primaryCountedOnce===true&&snapshot.activities===rows.size&&snapshot.catalog.manifest.activities.length===rows.size,'SOURCE');
 const seen=new Set(),records=[];
 for(const a of snapshot.catalog.manifest.activities){
  const k=JSON.parse(a.reviewKey),r=rows.get(a.primary.id);
  ck(r&&!seen.has(a.primary.id)&&r.kind===a.kind&&types.includes(r.kind)&&r.source===a.primary.source&&r.start===k[0]&&modes.includes(r.mode)&&r.timer?.mode===r.mode&&r.timer.extrapolated===false&&r.timer.declaredTimerMs===k[2]&&r.reference.result.declaredTimerMs===k[2]&&safe(k[1])&&safe(k[2])&&k[2]>0&&k[2]<=k[1]&&k[1]<=DAY,'PROVENANCE');
  const start=epoch+k[0]*1000,end=start+k[1];ck(safe(start)&&safe(end)&&end<=now,'HORLOGE');seen.add(a.primary.id);
  const first=localDay(start),last=localDay(end-1),qualified=r.mode==='strict'&&r.timer.exact===true;
  records.push({kind:r.kind,mode:r.mode,first,last,start,timerMs:k[2],qualified});
 }
 ck(seen.size===rows.size,'INVENTAIRE');
 const today=planning.days.filter(d=>d.today);ck(today.length===1&&today[0].date===asOf,'JOUR');
 ck(records.filter(r=>r.last===asOf).length===planning.todayRecorded,'ACTIVITES-JOUR');
 const allowed=today[0].availability==='available'&&planning.cautionToday==='AUCUNE-ALERTE-DECLAREE'&&planning.observationState==='DATE-RECENTE'&&planning.todayRecorded===0&&planning.strictDirection===planning.conditionalDirection&&['equal','lower'].includes(planning.strictDirection);
 function summarize(data){
  const eligible=data.filter(r=>r.qualified).sort((a,b)=>a.timerMs-b.timerMs||a.start-b.start),n=eligible.length,days=new Set(eligible.map(r=>r.first)).size,reference=n?eligible[Math.floor((n-1)/2)]:null;
  return {recorded:data.length,qualified:n,distinctDays:days,minMs:n?eligible[0].timerMs:null,maxMs:n?eligible.at(-1).timerMs:null,middleObservedMs:reference?.timerMs??null,referenceDate:reference?.first??null,sourceModeCounts:Object.fromEntries(modes.map(m=>[m,data.filter(r=>r.mode===m).length])),support:days>=policy.minDistinctDays};
 }
 const groups=types.map(kind=>{
  const all=records.filter(r=>r.kind===kind&&r.last<asOf),recent=all.filter(r=>r.first>=from),a=summarize(all),b=summarize(recent);
  const example=allowed&&b.support?{timerMs:b.middleObservedMs,sourceDate:b.referenceDate,method:'LOWER-MIDDLE-OBSERVED',practice:kind,nonActive:true}:null;
  return {kind,all:a,recent:b,excludedToday:records.filter(r=>r.kind===kind&&r.last===asOf).length,example};
 });
 ck(groups.reduce((sum,g)=>sum+g.all.recorded+g.excludedToday,0)===records.length,'DECOMPTE');
 return {schema:'R27D-duration-evidence-v1',asOf,from,groups,policy,planning,weather:{status:'NON-CONSULTEE',usedForDecision:false},historicalReferenceOnly:true,archiveCompletenessKnown:false,fitnessEstimated:false,automaticPrescription:false,activationAuthorized:false};
}
