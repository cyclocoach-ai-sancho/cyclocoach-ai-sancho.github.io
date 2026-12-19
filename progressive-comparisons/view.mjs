import {project as climbProject} from '../history-climbs/view.mjs';
import {capture as periodCapture} from '../history-periods/view.mjs';
import {geometryBlocks,candidatesFromBlocks} from '../climb-catalog/segments-v2.mjs';
import {records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {cells,slopePolicy} from './slopes.mjs';
import {compareGroup} from '../climb-comparisons/view.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';

// Pilot geometry-only matching; no selection on measured speed, VAM, cadence, FC or time.
// R24C remains the only exact geographical comparison service.
export const policy=Object.freeze({version:'R26E-progressive-v1',closeGradePoints:.75,closeLengthFraction:.20,slopeContextPoints:1.5,sessionDistanceFraction:.25,sessionDensityMin:5,sessionDensityFraction:.30});
const ck=(x,m)=>{if(!x)throw Error(m)},finite=Number.isFinite,epoch=631065600000;
const passKeys=['seconds','speed','vam','heart','cadence','ratio'],sessionKeys=['distance','ascent','hours','speed','density'];
export function capture(rows,periodRows,r){
 periodCapture(periodRows,r);ck(!rows.has(r.id),'DOUBLON');
 const eligible=r.kind==='road'&&r.ordered&&r.gate.windows.length>0,rec=eligible?records(r.messages):[],blocks=geometryBlocks(rec,eligible?r.gate.windows:[]),geometrySeconds=blocks.reduce((s,b)=>s+b.seconds,0),passages=candidatesFromBlocks(blocks,r.id,r.gate.mode);
 ck(geometrySeconds<=r.geometrySeconds&&passages.reduce((s,p)=>s+p.seconds,0)<=geometrySeconds,'GEOMETRIE');
 const slopeCells=cells(blocks,rec,r.gate.mode);ck(slopeCells.reduce((s,c)=>s+c.seconds,0)===geometrySeconds,'PENTES');
 rows.set(r.id,{source:r.source,kind:r.kind,start:r.start,timerMs:r.timerMs,geometrySeconds,passages,slopeCells});
}
const rank=['exact','near','slope','context'];
const fraction=(a,b)=>a+b>0?Math.abs(a-b)/((a+b)/2):0;
const median=a=>{const b=a.slice().sort((x,y)=>x-y),i=Math.floor(b.length/2);return b.length?(b.length%2?b[i]:(b[i-1]+b[i])/2):null};
function sessionMetrics(r){
 const distance=r.distanceCm===null?null:r.distanceCm/100000,ascent=r.ascentMeters;
 return {...r,distance,ascent,hours:r.timerMs/3600000,speed:distance===null?null:distance/(r.timerMs/3600000),density:distance!==null&&distance>0&&ascent!==null?ascent/distance:null};
}
function passMetrics(r){
 return {...r,speed:3.6*r.meters/r.seconds};
}
const source=(p,key)=>({startMs:p.startMs,activityStartMs:p.activityStartMs??p.startMs,value:p[key],mode:p.mode??null,grade:p.grade??null,meters:p.meters??null,distance:p.distance??null,density:p.density??null,seconds:p.seconds??null,altitude:p.altitude??null,minAltitude:p.minAltitude??null,maxAltitude:p.maxAltitude??null,blocks:p.blocks??null,enough:p.enough??null,heartCoverage:p.heartCoverage??null,cadenceCoverage:p.cadenceCoverage??null,ratioCoverage:p.ratioCoverage??null});
// One representative per distinct local date, selected by geometry and then recency,
// never by the performance value. All distinct dates with admissible evidence retained.
function summarize(pool,key,score){
 const sorted=pool.filter(x=>finite(x[key])).sort((a,b)=>score(a)-score(b)||b.startMs-a.startMs);
 const byDay=new Map();for(const p of sorted)if(!byDay.has(p.day))byDay.set(p.day,p);
 const chosen=[...byDay.values()].sort((a,b)=>b.startMs-a.startMs),values=chosen.map(x=>x[key]);
 return chosen.length?{days:chosen.length,candidates:pool.filter(x=>finite(x[key])).length,median:median(values),min:Math.min(...values),max:Math.max(...values),sources:chosen.map(p=>source(p,key))}:null;
}
function metric(current,key,pools,partial=null,supplementary=[]){
 if(!finite(current[key])){
  if(partial===null)return {key,current:null,status:'missing-current',partial:null,level:null,reference:null};
  // Keep the observed portion; historical values are context, not a full-duration comparison.
  for(const p of pools){const summary=summarize(p.rows,key,p.score);if(summary)return {key,current:null,status:'partial-current',partial,level:p.level,reference:summary,descriptiveOnly:true,referenceForContextOnly:true}}
  const supplementaryContexts=supplementary.map(p=>({label:p.label,summary:summarize(p.rows,key,()=>0)})).filter(p=>p.summary!==null);
  return {key,current:null,status:'partial-current',partial,level:null,reference:null,supplementaryContexts};
 }
 for(const p of pools){
  const summary=summarize(p.rows,key,p.score);if(summary)return {key,current:current[key],status:'available',level:p.level,reference:summary,partial:null,descriptiveOnly:p.level==='context'||(key==='seconds'&&p.level!=='exact')};
 }
 const supplementaryContexts=supplementary.map(p=>({label:p.label,summary:summarize(p.rows,key,()=>0)})).filter(p=>p.summary!==null);
 return {key,current:current[key],level:null,status:supplementaryContexts.length?'context-only':'current-only',reference:null,partial:null,supplementaryContexts};
}
function chronology(rows,current){
 const earlier=rows.filter(p=>p.startMs<current.startMs),sameDay=earlier.filter(p=>p.day===current.day);
 const laterRows=rows.filter(p=>p.startMs>current.startMs);return {prior:earlier.filter(p=>p.day!==current.day),sameDay:sameDay.length,later:laterRows.length,sameDayRows:sameDay,laterRows};
}
export function attach(climbs,rawRows){
 ck(climbs?.schema==='R26D-climbs-v1'&&climbs.activationAuthorized===false&&climbs.recordAuthorized===false&&rawRows.size===climbs.base.rows.length,'SOURCE');
 const activities=climbs.base.rows.map(r=>({...sessionMetrics(r),day:r.date})).sort((a,b)=>b.startMs-a.startMs),byActivity=new Map(activities.map(r=>[r.startMs,r])),partial=new Map(),slopeRows=[],slopeByRide=new Map();
 ck(byActivity.size===activities.length,'SESSION');
 for(const r of rawRows.values()){
  const startMs=epoch+r.start*1000,a=byActivity.get(startMs);ck(a&&a.kind===r.kind&&Array.isArray(r.slopeCells)&&r.slopeCells.reduce((s,c)=>s+c.seconds,0)===r.geometrySeconds,'PENTES');
  const seen=new Set(),cellRows=[];for(const c of r.slopeCells){ck(r.kind==='road'&&!seen.has(c.band)&&Number.isSafeInteger(c.seconds)&&c.seconds>0&&Number.isSafeInteger(c.blocks)&&c.blocks>0&&finite(c.altitude)&&finite(c.grade)&&c.minAltitude<=c.altitude&&c.altitude<=c.maxAltitude,'PENTES');seen.add(c.band);const x={...c,startMs,activityStartMs:startMs,day:a.day};slopeRows.push(x);cellRows.push(x)}
  slopeByRide.set(startMs,cellRows);
  for(const p of r.passages){
  const l=climbs.links.get(p.start);ck(l&&l.seconds===p.seconds&&l.activityStartMs===epoch+r.start*1000&&!partial.has(l.startMs),'PASSAGE');
  ck(l.heartCoverage===p.heartSeconds*100/p.seconds&&l.cadenceCoverage===p.cadenceSeconds*100/p.seconds,'COUVERTURE');
  partial.set(l.startMs,{heart:p.heartSeconds>0&&p.heartSeconds<p.seconds&&finite(p.heart)?{value:p.heart,coverage:l.heartCoverage}:null,cadence:p.cadenceSeconds>0&&p.cadenceSeconds<p.seconds&&finite(p.cadence)?{value:p.cadence,coverage:l.cadenceCoverage}:null});
 }}
 ck(partial.size===climbs.links.size,'INVENTAIRE');
 const passages=[...climbs.links.values()].map(l=>({...passMetrics(l),day:localDay(l.startMs)})),byPass=new Map(passages.map(p=>[p.startMs,p])),byRide=new Map();
 for(const p of passages){ck(byActivity.has(p.activityStartMs),'SESSION');if(!byRide.has(p.activityStartMs))byRide.set(p.activityStartMs,[]);byRide.get(p.activityStartMs).push(p)}
 for(const a of byRide.values())a.sort((x,y)=>y.startMs-x.startMs);
 return {schema:'R26E-progressive-v1',climbs,activities,byActivity,passages,byPass,byRide,partial,slopeRows,slopeByRide,activationAuthorized:false,recordAuthorized:false,fitnessChangeInferred:false};
}
export function project(s,rows,periodRows,now){return attach(climbProject(s,rows,periodRows,now),rows)}
export function inventory(view){
 ck(view?.schema==='R26E-progressive-v1'&&view.activationAuthorized===false,'SOURCE');
 return {activities:view.activities.map(r=>({startMs:r.startMs,kind:r.kind,distance:r.distance,hours:r.hours,passages:view.byRide.get(r.startMs)?.length??0})),count:view.activities.length,road:view.activities.filter(r=>r.kind==='road').length,candidates:view.passages.length,slopeSessions:view.activities.filter(r=>view.slopeByRide.get(r.startMs)?.length).length};
}
function sessionComparison(view,current){
 const same=view.activities.filter(r=>r.kind===current.kind),c=chronology(same,current);
 const comparable=r=>current.distance!==null&&r.distance!==null&&current.distance>0&&r.distance>0&&current.density!==null&&r.density!==null&&fraction(r.distance,current.distance)<=policy.sessionDistanceFraction&&Math.abs(r.density-current.density)<=Math.max(policy.sessionDensityMin,(r.density+current.density)/2*policy.sessionDensityFraction);
 const near=c.prior.filter(comparable),score=r=>fraction(r.distance,current.distance)+Math.abs(r.density-current.density)/Math.max(1,current.density);
 const supplements=[{label:'same-day',rows:c.sameDayRows},{label:'later',rows:c.laterRows}];
 const measures=sessionKeys.map(k=>metric(current,k,[{level:'near',rows:near,score},{level:'context',rows:c.prior,score:()=>0}],null,supplements));
 return {kind:current.kind,startMs:current.startMs,measures,archiveSameType:same.length-1,previous:c.prior.length,near:near.length,sameDay:c.sameDay,later:c.later,archiveCompletenessKnown:false,conditionsControlled:false};
}
function exactPool(view,current){
 if(current.group===null)return [];
 const g=view.climbs.catalog.evidence[current.group];ck(g&&g.passages[current.index],'GROUPE');
 if(g.passages.length<2)return [];
 const r=compareGroup(view.climbs.catalog,current.group,current.index);
 ck(r.reference.startMs===current.startMs&&r.recordAuthorized===false&&r.fitnessChangeInferred===false,'COMPARAISON');
 return r.comparisons.filter(p=>localDay(p.startMs)!==current.day).map(x=>{
  const p=view.byPass.get(x.startMs);ck(p&&p.group===current.group&&p.startMs<current.startMs&&p.mode===current.mode,'REFERENCE');return p;
 });
}
function passageComparison(view,current){
 const c=chronology(view.passages,current),same=c.prior.filter(p=>p.mode===current.mode);
 const exact=exactPool(view,current),near=same.filter(p=>Math.abs(p.grade-current.grade)<=policy.closeGradePoints&&fraction(p.meters,current.meters)<=policy.closeLengthFraction);
 const slope=same.filter(p=>Math.abs(p.grade-current.grade)<=policy.slopeContextPoints);
 const closeScore=p=>Math.abs(p.grade-current.grade)/policy.closeGradePoints+fraction(p.meters,current.meters)/policy.closeLengthFraction;
 const slopeScore=p=>Math.abs(p.grade-current.grade)/policy.slopeContextPoints+fraction(p.meters,current.meters)*.1;
 const pools=[{level:'exact',rows:exact,score:()=>0},{level:'near',rows:near,score:closeScore},{level:'slope',rows:slope,score:slopeScore},{level:'context',rows:same,score:()=>0}];
 const observed=view.partial.get(current.startMs);
 const supplements=[{label:'same-day',rows:c.sameDayRows.filter(p=>p.mode===current.mode)},{label:'later',rows:c.laterRows.filter(p=>p.mode===current.mode)},...['strict','provisional-interior','conditional-candidate','declared-only'].filter(m=>m!==current.mode).map(m=>({label:'mode:'+m,rows:c.prior.filter(p=>p.mode===m)}))];
 const measures=passKeys.map(k=>metric(current,k,k==='seconds'?[pools[0],{level:'context',rows:same,score:()=>0}]:pools,observed?.[k]??null,supplements));
 const levels=Object.fromEntries(rank.map(l=>[l,measures.filter(m=>m.level===l).length]));
 // Other timer qualifications are descriptive, separate counts, never pooled with current mode.
 const otherModes=Object.fromEntries([...new Set(c.prior.filter(p=>p.mode!==current.mode).map(p=>p.mode))].map(m=>[m,c.prior.filter(p=>p.mode===m).length]));
 return {startMs:current.startMs,activityStartMs:current.activityStartMs,mode:current.mode,status:current.status,grade:current.grade,meters:current.meters,netRise:current.netRise,heartCoverage:current.heartCoverage,cadenceCoverage:current.cadenceCoverage,measures,levels,search:{allOther:view.passages.length-1,priorAll:c.prior.length,sameMode:same.length,exact:exact.length,near:near.length,slope:slope.length,sameDay:c.sameDay,later:c.later,otherModes},exactCriterionMet:exact.length>0,conditionsControlled:false};
}
function slopeComparison(view,current){
 const direction=p=>p.band===0?'down':p.band===1?'flat':'up',relevant=view.slopeRows.filter(p=>direction(p)===direction(current));
 const c=chronology(relevant,current),same=c.prior.filter(p=>p.mode===current.mode);
 const close=same.filter(p=>p.enough&&current.enough&&Math.abs(p.grade-current.grade)<=policy.closeGradePoints&&Math.abs(p.altitude-current.altitude)<=slopePolicy.altitudeDifferenceMeters);
 const slope=same.filter(p=>p.enough&&current.enough&&Math.abs(p.grade-current.grade)<=policy.slopeContextPoints);
 const band=same.filter(p=>p.band===current.band||Math.abs(p.grade-current.grade)<=policy.slopeContextPoints);
 const score=p=>Math.abs(p.grade-current.grade)+Math.abs(p.altitude-current.altitude)/slopePolicy.altitudeDifferenceMeters;
 const pools=[{level:'near',rows:close,score},{level:'slope',rows:slope,score:p=>Math.abs(p.grade-current.grade)},{level:'context',rows:band,score}];
 const related=p=>p.band===current.band||Math.abs(p.grade-current.grade)<=policy.slopeContextPoints;
 const supplementary=[{label:'same-day',rows:c.sameDayRows.filter(p=>p.mode===current.mode&&related(p))},{label:'later',rows:c.laterRows.filter(p=>p.mode===current.mode&&related(p))},...['strict','provisional-interior','conditional-candidate','declared-only'].filter(m=>m!==current.mode).map(m=>({label:'mode:'+m,rows:c.prior.filter(p=>p.mode===m&&related(p))}))];
 const keys=current.band>=2?['speed','vam','heart','cadence','ratio','altitude']:['speed','heart','cadence','altitude'];
 const measures=keys.map(k=>metric(current,k,pools,current.partial?.[k]??null,supplementary));
 return {band:current.band,label:current.label,mode:current.mode,seconds:current.seconds,blocks:current.blocks,grade:current.grade,altitude:current.altitude,minAltitude:current.minAltitude,maxAltitude:current.maxAltitude,enough:current.enough,measures,search:{priorSameMode:same.length,close:close.length,slope:slope.length,band:band.length},conditionsControlled:false};
}
export function describe(view,startMs,passageStartMs=null){
 ck(view?.schema==='R26E-progressive-v1'&&view.activationAuthorized===false&&view.recordAuthorized===false,'SOURCE');
 const current=view.byActivity.get(startMs);ck(current,'ACTIVITE');
 const passes=view.byRide.get(startMs)??[],p=passageStartMs===null?passes[0]:passes.find(r=>r.startMs===passageStartMs);
 ck(passageStartMs===null||p,'PASSAGE');
 return {schema:'R26E-detail-v1',activity:sessionComparison(view,current),passages:passes.map(p=>({startMs:p.startMs,grade:p.grade,meters:p.meters})),passage:p?passageComparison(view,p):null,slopes:(view.slopeByRide.get(startMs)??[]).map(c=>slopeComparison(view,c)),policy,slopePolicy,activationAuthorized:false,recordAuthorized:false,fitnessChangeInferred:false,optimalCadenceInferred:false,learningPolicyChanged:false};
}
