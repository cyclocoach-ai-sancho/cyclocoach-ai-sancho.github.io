import {trainingContext} from './legacy/context.mjs';
import {summarize,empty,KEYS} from '../context-migration/legacy/banc-r10s-wellbeing-journal/journal.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)},unknown=()=>Object.fromEntries(KEYS.map(k=>[k,'unknown']));
export const policy=Object.freeze({version:'R25B-pilot-v1',freshHours:6});
const adverse={fatigue:['high'],legs:['heavy','pain'],sleep:['poor'],stress:['high'],health:['unwell','warning']};
const directions=['higher','lower','equal','overlap','unknown'];
// Project read-only archived observations; no score or autonomous training decision.
export function projectContext(load,catalog,journal,legacy,now){
 ck(load?.schema==='R25A-load-v1'&&load.activationAuthorized===false&&load.recoveryEstimated===false&&load.rows.length===43&&load.asOf===localDay(now),'CHARGE');
 ck(catalog?.manifest?.activities?.length===load.activities,'CATALOGUE');
 const s=summarize(journal??empty(),now);ck(s.date===load.asOf&&s.currentStateInferred===false&&s.activePrescription===false,'JOURNAL');
 let lastEnd=null;
 for(const a of catalog.manifest.activities){const key=JSON.parse(a.reviewKey),end=631065600000+key[0]*1000+key[1];ck(Number.isSafeInteger(end)&&end<=now,'HORLOGE');if(localDay(end-1)===s.date)lastEnd=lastEnd===null?end:Math.max(lastEnd,end)}
 const today=s.today,age=today?(now-today.observedAt)/3600000:null,beforeActivity=!!today&&lastEnd!==null&&today.observedAt<lastEnd;
 const state=!today?'ABSENT':beforeActivity?'AVANT-ACTIVITE':age>policy.freshHours?'ANCIEN':'DATE-RECENTE';
 // A stale same-day adverse declaration should prompt reconfirmation, never become reassurance.
 // Only current-day observations count; previous days are historical context, not today's state.
 const feel=unknown();
 if(today)for(const k of KEYS)if(state==='DATE-RECENTE'||adverse[k].includes(today.feel[k]))feel[k]=today.feel[k];
 const strict=load.strictComparison35.direction,conditional=load.conditionalComparison35.direction;
 ck(directions.includes(strict)&&directions.includes(conditional),'TENDANCE');
 const trend={schema:'R10N-local-trends-v1',zone:load.zone,cyclingOnly:true,modelConditional:true,imputed:false,activePrescription:false,rows:load.rows,periods:load.periods,comparison35:load.conditionalComparison35,confirmedDays:load.confirmedDays};
 const base=trainingContext(trend,feel),flags=[...base.flags];
 if(state!=='DATE-RECENTE')flags.push('fresh-feelings-unavailable');
 if(beforeActivity)flags.push('feelings-before-activity');
 if(strict==='higher')flags.push('higher-strict-load');
 if(strict==='unknown'||strict==='overlap'||strict!==conditional)flags.push('strict-load-uncertain');
 const caution=base.caution==='stop-and-seek-medical-help'?'SUSPENDRE':base.caution==='defer-intensity-review'?'REPORTER-REEXAMINER':base.caution==='review-before-intensity'||strict==='higher'?'REEXAMINER':base.caution==='no-reported-alert'&&state==='DATE-RECENTE'&&strict===conditional&&['equal','lower'].includes(strict)?'AUCUNE-ALERTE-DECLAREE':'CONTEXTE-INSUFFISANT';
 // Even with no reported alert, this bank cannot clear an athlete for intensity.
 const currentLegacy=legacy===null?[]:legacy.journal.filter(r=>r.date===s.date);
 const legacyPast=legacy===null?[]:legacy.journal.filter(r=>r.date<=s.date),latestLegacy=legacyPast.reduce((d,r)=>d===null||r.date>d?r.date:d,null);
 const futureLegacy=(legacy?.journal.length??0)-legacyPast.length;
 return {schema:'R25B-context-v1',date:s.date,observation:today?{observedAt:today.observedAt,ageHours:age,feel:{...today.feel},state}:null,latestDate:s.latestDate,history:s.periods,decisionFeel:feel,strictDirection:strict,conditionalDirection:conditional,
 flags:[...new Set(flags)],caution,todayRecorded:base.todayRecorded,confirmedDays:load.confirmedDays,
 legacy:{records:legacy?.journal.length??0,todayRecords:currentLegacy.length,latestDate:latestLegacy,futureRecords:futureLegacy,usedForDecision:false},
 coros:{state:'NON-ACTIVE',usedForDecision:false},fitnessEstimated:false,fatigueEstimated:false,recoveryEstimated:false,automaticPrescription:false,activationAuthorized:false};
}
