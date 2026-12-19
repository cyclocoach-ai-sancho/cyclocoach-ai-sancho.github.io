import {analyzeHeart,validateProfile} from '../migration/legacy/banc-r8n-indice/load.mjs';
import {partitionHeart,verifyPartition} from './legacy/banc-r10i-local-load/partition.mjs';
import {allocateTimer,summarizeCoverage} from './legacy/banc-r10j-local-coverage/coverage.mjs';
import {conditionalBounds} from './legacy/banc-r10m-conditional-load/conditional.mjs';
import {localTrends} from './legacy/banc-r10n-local-trends/trends.mjs';
import {localInventory} from './legacy/banc-r10h-local-calendar/local.mjs';
import {dayInventory,reconcile,emptyLedger} from '../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),close=(a,b)=>Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b));
export function capture(rows,r,profile){
 ck(!rows.has(r.id)&&/^[a-f0-9]{64}$/.test(r.id),'IDENTITE');
 const p=validateProfile(profile),reference=analyzeHeart(r.messages,r.gate,r.ordered,p),partition=partitionHeart(r.messages,r.gate,r.ordered,p);
 verifyPartition(partition,reference,p);
 ck(reference.result.declaredTimerMs===r.timerMs,'DUREE');
 rows.set(r.id,{id:r.id,kind:r.kind,mode:r.gate.mode,source:r.source,start:r.start,partition,reference,timer:allocateTimer(r.messages,r.gate,partition)});
}
export function projectRecovery(s,rows,profile,ledger,now){
 ck(s?.activationAuthorized===false&&s.analytics?.primaryCountedOnce===true&&s.activities===rows.size,'SOURCE');
 const p=validateProfile(profile),raw=s.analytics;ck(same(p,raw.loadSport.profile),'PROFIL');
 const entries=[];
 for(const a of s.catalog.manifest.activities){
  const r=rows.get(a.primary.id),key=JSON.parse(a.reviewKey);
  ck(r&&r.kind===a.kind&&r.source===a.primary.source&&r.start===key[0]&&r.reference.result.declaredTimerMs===key[2],'PROVENANCE');entries.push(r);
 }
 ck(entries.length===rows.size&&new Set(entries.map(r=>r.id)).size===rows.size,'INVENTAIRE');
 // Reconcile independent per-session calculation with existing all-history aggregate before projecting calendar.
 const den=2*(p.max-p.rest)*60;
 for(const kind of ['road','indoor','virtual'])for(const mode of ['strict','provisional-interior','conditional-candidate','declared-only']){
  const a=entries.filter(r=>r.kind===kind&&r.mode===mode),t=raw.loadHistory.totals[kind][mode],i=raw.indexSport.all[kind][mode],sum=k=>a.reduce((s,x)=>s+x.reference.result[k],0);
  ck(a.length===t.files&&sum('declaredTimerMs')===t.declaredTimerMs&&sum('heartSeconds')===t.heartSeconds&&sum('inRangeSeconds')===i.qualifiedSeconds,'COUVERTURE');
  ck(i.equivalentMinutes===null?sum('inRangeSeconds')===0:close(sum('reserveNumerator')/den,i.equivalentMinutes),'INTEGRALE');
 }
 const inv=localInventory(s.catalog,now),d=dayInventory(s.catalog,now),proof=reconcile(ledger??emptyLedger(),d);
 const cov=summarizeCoverage(entries,inv,p),model=conditionalBounds(cov,p),trend=localTrends(model,inv,s.catalog.source,proof.proof);
 return {schema:'R25A-load-v1',asOf:inv.asOf,zone:inv.zone,activities:s.activities,confirmedDays:trend.confirmedDays,staleDays:proof.stale.length,exactTimerSessions:cov.exactSessions,unknownTimerSessions:cov.unknownSessions,
 rows:trend.rows.map((r,i)=>({...r,observedStrict:cov.rows[i].coverageGroups?Object.entries(cov.rows[i].coverageGroups).filter(([k])=>k.endsWith('/strict')).reduce((a,[,g])=>a+g.qualifiedSeconds,0):0,recordedStrictLower:model.rows[i].strictLower,recordedStrictUpper:model.rows[i].strictUpper})),
 periods:trend.periods,strictComparison35:trend.strictComparison35,conditionalComparison35:trend.comparison35,
 archiveCompletenessKnown:false,fitnessEstimated:false,fatigueEstimated:false,recoveryEstimated:false,activationAuthorized:false};
}
