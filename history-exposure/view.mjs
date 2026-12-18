import {buildContext} from '../migration/legacy/banc-r9a-contexte/context.mjs';
import {evolution} from '../migration/legacy/banc-r9c-evolution/evolution.mjs';
export const kinds=['road','indoor','virtual'],modes=['strict','provisional-interior','conditional-candidate','declared-only'];
const ck=(x,code)=>{if(!x)throw Error(code)},close=(a,b)=>Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b)),nn=x=>Number.isSafeInteger(x)&&x>=0;
function score(raw,c,k,m,n){
 const row=c.periods[n][k][m],i=raw.indexSport?.[n]?.[k]?.[m];
 ck(i&&nn(i.qualifiedSeconds)&&i.qualifiedSeconds===row.qualifiedSeconds&&i.excludedOutsideReferenceSeconds===row.heartSeconds-row.qualifiedSeconds,'COUVERTURE');
 const s=i.qualifiedSeconds;
 if(!s){ck(i.equivalentMinutes===null&&i.meanReservePercent===null,'INDICE-ABSENT');return 0}
 ck(Number.isFinite(i.equivalentMinutes)&&i.equivalentMinutes>=0&&i.equivalentMinutes<=s/60+1e-8&&Number.isFinite(i.meanReservePercent)&&i.meanReservePercent>=0&&i.meanReservePercent<=100&&close(i.meanReservePercent,i.equivalentMinutes*6000/s),'INDICE');
 return i.equivalentMinutes;
}
function sub(a,b){ck(a+1e-8>=b,'FENETRES');return Math.max(0,a-b)}
function metric(p,index){
 const s=p.qualifiedMinutes*60;ck(nn(Math.round(s))&&close(s,Math.round(s))&&index<=p.qualifiedMinutes+1e-8,'INTEGRALE');
 return {...p,equivalentMinutes:s?index:null,meanReservePercent:s?100*index/p.qualifiedMinutes:null};
}
function day(anchor,offset){const t=Date.parse(anchor+'T00:00:00Z');ck(Number.isFinite(t),'DATE');return new Date(t+offset*86400000).toISOString().slice(0,10)}
export function projectExposure(raw,source,asOf,expectedCount){
 const c=buildContext(raw,source,asOf),e=evolution(c);
 ck(raw.read.primary===expectedCount&&e.archiveCompletenessKnown===false&&e.fitnessChangeInferred===false&&e.recoveryEstimated===false,'SOURCE');
 ck(raw.indexHistory.method==='linear-HRR-integral-qualified-seconds-only'&&raw.indexHistory.extrapolated===false&&raw.indexHistory.clinicalScore===false&&raw.loadHistory.historicalThresholdsKnown===false,'METHODE');
 const groups={};
 for(const k of kinds){groups[k]={};for(const m of modes){
  const a=score(raw,c,k,m,'7'),b=score(raw,c,k,m,'28'),d=score(raw,c,k,m,'42'),all=score(raw,c,k,m,'all');sub(all,d);
  const g=e.groups[k][m],recent=metric(g.recent,a),prior=metric(g.prior,sub(b,a)),older=metric(g.older,sub(d,b));
  const q=c.periods['42'][k][m],long=metric({days:42,files:q.files,declaredMinutes:q.declaredTimerMs/60000,declaredMinutesPerWeek:q.declaredTimerMs/60000/6,qualifiedMinutes:q.qualifiedSeconds/60,coveragePercent:q.coveragePercent},d);
  groups[k][m]={recent,prior,older,long,volumeDeltaPerWeek:g.weeklyDeclaredMinutesDifference,relativeVolumePercent:g.relativeDeclaredVolumePercent,coverageComparable:g.coverageComparable};
 }}
 return {schema:'R23H-exposure-v1',anchor:e.anchor,asOf:c.asOf,ageDays:e.ageDays,activityCount:expectedCount,groups,periods:{recent:[day(e.anchor,-6),e.anchor],prior:[day(e.anchor,-27),day(e.anchor,-7)],older:[day(e.anchor,-41),day(e.anchor,-28)],long:[day(e.anchor,-41),e.anchor]},archiveCompletenessKnown:false,fitnessChangeInferred:false,recoveryEstimated:false,activationAuthorized:false};
}
export function select(view,kind,mode){ck(view?.schema==='R23H-exposure-v1'&&kinds.includes(kind)&&modes.includes(mode),'FILTRE');return view.groups[kind][mode]}
