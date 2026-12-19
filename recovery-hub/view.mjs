import {projectEvolab} from '../recovery-evolab/view.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)};
export function projectHub(load,context,input,catalog,transfer,now){
 const external=projectEvolab(load,context,catalog,transfer,now);
 ck(input?.schema==='R25C-input-v1'&&input.activationAuthorized===false&&input.asOf===load.asOf&&input.confirmed===load.confirmedDays&&context.confirmedDays===load.confirmedDays&&input.stale===load.staleDays,'CONCORDANCE');
 ck((input.today?.observedAt??null)===(context.observation?.observedAt??null)&&JSON.stringify(input.today?.feel??null)===JSON.stringify(context.observation?.feel??null),'RESSENTI');
 ck(load.rows.length===43&&load.periods.recent.days===7&&load.periods.long.days===42&&load.periods.long.confirmedDays===input.confirmed,'PERIODES');
 const periods=[load.periods.recent,load.periods.long].map(p=>({days:p.days,confirmedDays:p.confirmedDays,recordedDays:p.recordedDays,recordedLower:p.recordedLower,recordedUpper:p.recordedUpper,strictMeanLower:p.strictMeanLower,strictMeanUpper:p.strictMeanUpper,meanLower:p.meanLower,meanUpper:p.meanUpper}));
 for(const p of periods){
  ck(p.confirmedDays>=0&&p.confirmedDays<=p.days&&p.recordedDays>=0&&p.recordedDays<=p.days,'COUVERTURE');
  if(p.confirmedDays!==p.days)ck([p.strictMeanLower,p.strictMeanUpper,p.meanLower,p.meanUpper].every(v=>v===null),'IMPUTATION');
 }
 return {...external,schema:'R25F-hub-v1',periods,revision:input.revision,pilotSaved:input.pilotSaved,feel:context.observation?.feel??null,flags:context.flags,observationState:context.observation?.state??'ABSENT',staleDays:load.staleDays,activities:load.activities,backupReadOnly:true,archiveCompletenessKnown:false};
}
