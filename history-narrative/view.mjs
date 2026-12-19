import {select,summarize} from '../history-qualities/view.mjs';
import {comparison} from '../history-seasons/view.mjs';
import {narrative} from '../history-periods/view.mjs';
import {validate,KEYS,OPTIONS} from '../context-migration/legacy/banc-r10s-wellbeing-journal/journal.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)};
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export function project(qualities,state,legacy,now){
 ck(qualities?.schema==='R26B-qualities-v1'&&qualities.activationAuthorized===false&&qualities.objectiveInferred===false&&qualities.calendar?.asOf===localDay(now),'SOURCE');
 ck(state?.schema==='R25C-pilot-v1'&&Number.isSafeInteger(state.revision)&&state.revision>=0,'REGISTRE');
 const journal=validate(state.journal);
 ck(journal.records.every(r=>r.observedAt<=now),'HORLOGE');
 // The legacy setting was authenticated and classified by R22K; never interpret free notes.
 const old={available:legacy!==null,journal:[],goals:[],futureJournal:0,futureGoals:0};
 if(legacy!==null){
  ck(Array.isArray(legacy.journal)&&Array.isArray(legacy.goals)&&legacy.journal.length<=10000&&legacy.goals.length<=10000,'LEGACY');
  for(const r of legacy.journal){
   ck(dateOK(r.date)&&Number.isInteger(r.fatigue)&&r.fatigue>=0&&r.fatigue<=10&&['good','normal','poor'].includes(r.sleep)&&typeof r.pain==='boolean','LEGACY');
   if(r.date>qualities.calendar.asOf){old.futureJournal++;continue}
   old.journal.push({date:r.date,fatigue:r.fatigue,sleep:r.sleep,pain:r.pain});
  }
  for(const g of legacy.goals){
   ck(dateOK(g.date)&&['court','moyen','long'].includes(g.horizon)&&['endurance','cadence'].includes(g.kind),'LEGACY');
   if(g.date>qualities.calendar.asOf){old.futureGoals++;continue}
   old.goals.push({date:g.date,horizon:g.horizon,kind:g.kind});
  }
  for(const a of [old.journal,old.goals])a.sort((x,y)=>x.date.localeCompare(y.date));
 }
 return {schema:'R26C-narrative-v1',qualities,journal:{revision:journal.revision,pilotRevision:state.revision,rows:journal.records.map(r=>({date:r.date,observedAt:r.observedAt,feel:{...r.feel}}))},legacy:old,
 generatedAt:now,activationAuthorized:false,fitnessChangeInferred:false,objectiveAttainmentInferred:false,historicalDecisionReconstructed:false};
}
export function periods(view,filters){
 ck(view?.schema==='R26C-narrative-v1'&&view.activationAuthorized===false,'SOURCE');
 return select(view.qualities,filters);
}
export function describe(view,{unit='season',kind='all',key}){
 const p=periods(view,{unit,kind}).find(p=>p.key===key);ck(p,'PERIODE');
 const q=summarize(p),c=comparison(view.qualities.calendar,p,kind,unit);
 const inPeriod=r=>r.date>=p.start&&r.date<p.end;
 const rows=view.journal.rows.filter(inPeriod);
 const fields=Object.fromEntries(KEYS.map(k=>[k,{known:rows.filter(r=>r.feel[k]!=='unknown').length,counts:Object.fromEntries(OPTIONS[k].filter(v=>v!=='unknown').map(v=>[v,rows.filter(r=>r.feel[k]===v).length]))}]));
 const days=Math.max(0,Math.round((Date.parse(p.end+'T00:00:00Z')-Date.parse(p.start+'T00:00:00Z'))/86400000));
 const elapsed=Math.min(days,Math.max(0,Math.round((Date.parse(view.qualities.calendar.asOf+'T00:00:00Z')-Date.parse(p.start+'T00:00:00Z'))/86400000)+1));
 ck(rows.length<=elapsed,'COUVERTURE');
 const archive={available:view.legacy.available,journal:view.legacy.journal.filter(inPeriod),goals:view.legacy.goals.filter(inPeriod),futureJournal:view.legacy.futureJournal,futureGoals:view.legacy.futureGoals};
 return {period:p,volumeText:narrative(p,kind),qualities:q,comparison:c,journal:{rows,fields,elapsedDays:elapsed,revision:view.journal.revision,pilotRevision:view.journal.pilotRevision,activityAssociationInferred:false},legacy:archive,
 interpretation:{fitnessChangeInferred:false,objectiveAttainmentInferred:false,skillAcquiredInferred:false,causalityInferred:false,historicalDecisionReconstructed:false},activationAuthorized:false};
}
