import {horizon} from '../context-migration/legacy/banc-r11n-disponibilites/availability.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)};
const cautions=['SUSPENDRE','REPORTER-REEXAMINER','REEXAMINER','CONTEXTE-INSUFFISANT','AUCUNE-ALERTE-DECLAREE'];
const directions=['higher','lower','equal','overlap','unknown'];
export function projectPlanning(availability,load,context,input,now){
 const h=horizon(now);
 ck(availability?.schema==='R27A-availability-view-v1'&&availability.asOf===h.asOf&&availability.activationAuthorized===false&&availability.automaticPrescription===false&&availability.activePrescription===false&&availability.confirmedRestInferred===false&&availability.legacyUsedForDecision===false&&availability.days.length===14,'DISPONIBILITES');
 ck(load?.schema==='R25A-load-v1'&&load.asOf===h.asOf&&load.zone==='Europe/Paris'&&load.activationAuthorized===false&&load.recoveryEstimated===false&&load.fitnessEstimated===false&&load.fatigueEstimated===false&&load.archiveCompletenessKnown===false,'CHARGE');
 ck(context?.schema==='R25B-context-v1'&&context.date===h.asOf&&context.activationAuthorized===false&&context.automaticPrescription===false&&context.recoveryEstimated===false&&context.fitnessEstimated===false&&context.fatigueEstimated===false&&context.coros?.usedForDecision===false&&cautions.includes(context.caution),'CONTEXTE');
 ck(input?.schema==='R25C-input-v1'&&input.asOf===h.asOf&&input.activationAuthorized===false&&input.confirmed===load.confirmedDays&&context.confirmedDays===load.confirmedDays&&input.stale===load.staleDays,'CONCORDANCE');
 ck((input.today?.observedAt??null)===(context.observation?.observedAt??null)&&JSON.stringify(input.today?.feel??null)===JSON.stringify(context.observation?.feel??null),'RESSENTI');
 ck(directions.includes(context.strictDirection)&&directions.includes(context.conditionalDirection)&&context.strictDirection===load.strictComparison35.direction&&context.conditionalDirection===load.conditionalComparison35.direction,'TENDANCE');
 ck(load.rows.length===43&&load.rows[42].date===h.asOf&&load.rows[42].recordedSessions===context.todayRecorded&&Number.isSafeInteger(context.todayRecorded)&&context.todayRecorded>=0,'ACTIVITES');
 const periods=[['recent',7],['long',42]].map(([k,n])=>{const p=load.periods[k];ck(p.days===n&&Number.isInteger(p.confirmedDays)&&p.confirmedDays>=0&&p.confirmedDays<=n&&Number.isInteger(p.recordedDays)&&p.recordedDays>=0&&p.recordedDays<=n,'PERIODES');if(p.confirmedDays!==n)ck([p.meanLower,p.meanUpper,p.strictMeanLower,p.strictMeanUpper].every(v=>v===null),'IMPUTATION');return {days:n,confirmed:p.confirmedDays,recorded:p.recordedDays}});
 ck(periods[1].confirmed===load.confirmedDays,'COUVERTURE');
 const days=h.days.map((d,i)=>{
  const a=availability.days[i];
  ck(a.date===d.date&&a.today===d.today&&a.editable===d.editable&&a.week===d.week&&['available','unavailable','unknown'].includes(a.status)&&a.minutes===null&&a.candidate===null,'JOUR');
  const status=!d.editable?'PASSE':a.status==='unavailable'?'INDISPONIBLE':a.status==='unknown'?'A-DECLARER':!d.today?'REVOIR-LE-JOUR-MEME':context.caution;
  return {...d,availability:a.status,status,minutes:null,session:null,dayReviewRequired:d.editable&&a.status==='available',restInferred:false};
 });
 return {schema:'R27C-planning-context-v1',asOf:h.asOf,days,periods,availabilityRevision:availability.revision,journalRevision:input.revision,cautionToday:context.caution,observationState:context.observation?.state??'ABSENT',strictDirection:context.strictDirection,conditionalDirection:context.conditionalDirection,todayRecorded:context.todayRecorded,activationAuthorized:false,automaticPrescription:false,fitnessEstimated:false,fatigueEstimated:false,recoveryEstimated:false,legacyUsedForDecision:false,externalUsedForDecision:false};
}
