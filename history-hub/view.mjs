import {project,parisMonth} from '../history/view.mjs';
import {projectHistory} from '../history-comparisons-r23f2/view.mjs';
import {normalize,periods} from '../history-periods/view.mjs';
import {projectExposure} from '../history-exposure/view.mjs';
import {projectIndoor} from '../history-indoor/view.mjs';
const ck=(x,code)=>{if(!x)throw Error(code)};
const modeNames=['strict','provisional-interior','conditional-candidate','declared-only'];
export function summarize(s,captured,asOf,detail){
 ck(s?.activationAuthorized===false&&s.analytics&&s.added===1,'SOURCE');
 const c=project(s.catalog),raw=s.analytics;ck(c.rows.length===s.activities&&raw.read.primary===s.activities,'INVENTAIRE');
 const comps=projectHistory(raw,c.counts.road),cal=normalize(s.catalog,captured),exp=projectExposure(raw,s.catalog.source,asOf,s.activities),ind=projectIndoor(raw,c.counts.indoor);
 ck(cal.rows.length===c.rows.length&&exp.activityCount===c.rows.length&&ind.indoorCount===c.counts.indoor&&comps.roadCount===c.counts.road,'RAPPROCHEMENT');
 const last=c.rows[0],d=detail.fit,o=detail.observed,e=detail.energy,p=detail.slopes;
 ck(detail.startMs===last.startMs&&d.integrityVerified===true&&d.source===last.primary&&d.activationAuthorized===false&&d.clock.timerMs===last.timerMs&&o.timerMs===last.timerMs&&o.mode===d.clock.mode&&o.observedSeconds===d.clock.observed&&o.heart.seconds===d.clock.heart&&o.cadence.seconds===d.clock.cadence&&p.mode===o.mode&&p.eligible===(last.kind==='road')&&p.activationAuthorized===false&&p.optimalCadence===null,'DERNIER-FIT');
 ck(['fit-estimate','conflict','unavailable'].includes(e.status)&&(e.status==='fit-estimate'?Number.isSafeInteger(e.kcal)&&e.kcal>0:e.kcal===null),'ENERGIE');
 const latestMonth=parisMonth(last.startMs),latestYear=latestMonth.slice(0,4);
 const opts={kind:'road',today:asOf.slice(0,7)},month=periods(cal,{...opts,unit:'month'}).at(-1),year=periods(cal,{...opts,unit:'year'}).at(-1);
 ck(month.key===latestMonth&&year.key===latestYear,'CALENDRIER');
 const trim=({rows,...rest})=>rest;
 return {schema:'R23J-hub-v1',counts:c.counts,total:c.rows.length,represented:c.represented,paired:c.paired,last:{...last,mode:o.mode,ascentMeters:d.declared.ascentMeters,heart:o.heart.mean,heartSeconds:o.heart.seconds,cadence:o.cadence.mean,cadenceSeconds:o.cadence.seconds,energyStatus:e.status,kcal:e.kcal,geometrySeconds:p.geometrySeconds},month:trim(month),year:trim(year),
 cadence:{withCoarse:comps.withCoarse,strictCohorts:comps.coarse.cohorts.filter(g=>g.mode==='strict'&&g.available).length,strictPairs:comps.coarse.pairs.filter(g=>g.mode==='strict'&&g.available).length,strictFinePairs:comps.fine.pairs.filter(g=>g.mode==='strict'&&g.available).length},
 exposure:{anchor:exp.anchor,ageDays:exp.ageDays,recent:exp.groups.road.strict.recent,long:exp.groups.road.strict.long},
 indoor:{files:ind.indoorCount,strictPower:ind.groups.strict.filesWithPower,strictDrift:ind.groups.strict.drift.filesWithComparable,strictDriftAvailable:ind.groups.strict.drift.available},
 modes:modeNames,activationAuthorized:false,fitnessChangeInferred:false,archiveCompletenessKnown:false};
}
