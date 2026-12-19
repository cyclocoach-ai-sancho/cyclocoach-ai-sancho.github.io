import {periods as narrativePeriods,describe as narrativeDescribe} from '../history-narrative/view.mjs';
import {describe as compare,inventory} from '../progressive-comparisons/view.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
const sessionKeys=['distance','ascent','hours','speed','density'];
const slopeKeys=b=>b>=2?['speed','vam','heart','cadence','ratio','altitude']:['speed','heart','cadence','altitude'];
// Join the two read-only projections by their exact verified session inventory.
export function project(narrative,progressive){
 ck(narrative?.schema==='R26C-narrative-v1'&&narrative.activationAuthorized===false&&progressive?.schema==='R26E-progressive-v1'&&progressive.activationAuthorized===false,'SOURCE');
 const inv=inventory(progressive),rows=narrative.qualities.calendar.rows;
 ck(rows.length===inv.count&&narrative.qualities.calendar.asOf===progressive.climbs.base.asOf,'INVENTAIRE');
 const seen=new Set();
 for(const r of rows){
  const a=progressive.byActivity.get(r.startMs);
  ck(a&&!seen.has(r.startMs)&&['kind','timerMs','elapsedMs','distanceCm','ascentMeters','date'].every(k=>a[k]===r[k]),'CONCORDANCE');
  const cells=progressive.slopeByRide.get(r.startMs)??[],passes=progressive.byRide.get(r.startMs)??[];
  ck(cells.every(c=>c.mode===r.quality.mode)&&passes.every(p=>p.mode===r.quality.mode)&&cells.reduce((s,c)=>s+c.seconds,0)===r.quality.blockSeconds&&passes.length===r.quality.climbCount&&passes.reduce((s,p)=>s+p.seconds,0)===r.quality.climbSeconds,'GEOMETRIE');
  seen.add(r.startMs);
 }
 return {schema:'R26F-period-progress-v1',narrative,progressive,inventory:inv,activationAuthorized:false};
}
export function periods(view,{unit='season',kind='all'}={}){
 ck(view?.schema==='R26F-period-progress-v1'&&view.activationAuthorized===false,'SOURCE');
 return narrativePeriods(view.narrative,{unit,kind}).map(p=>({key:p.key,label:p.label,count:p.count}));
}
// Most recent available observation per metric, selected by date and availability only.
// Never treat this selection as a period average, or concatenate unlike timer modes.
function selectMetric(rows,key,get){
 ck(rows.length,'OBSERVATIONS');
 const focal=rows.find(r=>finite(r[key])||finite(r.partial?.[key]?.value))??rows[0];
 const m=get(focal).find(m=>m.key===key);ck(m,'MESURE');
 return {startMs:focal.startMs,activityStartMs:focal.activityStartMs??focal.startMs,latestStartMs:rows[0].startMs,observedCount:rows.filter(r=>finite(r[key])||finite(r.partial?.[key]?.value)).length,qualifiedCount:rows.filter(r=>finite(r[key])).length,metric:m};
}
export function describe(view,filters){
 ck(view?.schema==='R26F-period-progress-v1'&&view.activationAuthorized===false,'SOURCE');
 const d=narrativeDescribe(view.narrative,filters),p=d.period,ids=new Set(p.rows.map(r=>r.startMs)),v=view.progressive;
 const selected=v.activities.filter(r=>ids.has(r.startMs)),cache=new Map();
 ck(selected.length===p.count,'PERIODE');
 function detail(t){if(!cache.has(t))cache.set(t,compare(v,t));return cache.get(t)}
 const sessions=[];
 for(const kind of ['road','indoor','virtual']){
  const rows=selected.filter(r=>r.kind===kind);if(!rows.length)continue;
  sessions.push({kind,count:rows.length,measures:sessionKeys.map(k=>selectMetric(rows,k,r=>detail(r.startMs).activity.measures))});
 }
 const byCell=new Map();
 for(const r of selected)for(const c of v.slopeByRide.get(r.startMs)??[]){
  const k=c.band+'|'+c.mode;
  if(!byCell.has(k))byCell.set(k,[]);
  byCell.get(k).push(c);
 }
 const slopes=[...byCell.values()].sort((a,b)=>a[0].band-b[0].band||a[0].mode.localeCompare(b[0].mode)).map(rows=>{
  const c=rows[0],get=r=>{const s=detail(r.activityStartMs).slopes.find(x=>x.band===r.band&&x.mode===r.mode);ck(s,'PENTE');return s.measures};
  const measures=slopeKeys(c.band).map(k=>selectMetric(rows,k,get));
  // Give the altitude, slope and observation duration of every focal observation, not those of another ride.
  for(const m of measures){const r=rows.find(r=>r.startMs===m.startMs);m.grade=r.grade;m.altitude=r.altitude;m.seconds=r.seconds;m.enough=r.enough}
  return {band:c.band,label:c.label,mode:c.mode,count:rows.length,days:new Set(rows.map(r=>r.day)).size,seconds:rows.reduce((s,r)=>s+r.seconds,0),measures};
 });
 const road=selected.filter(r=>r.kind==='road');
 const slopeSessions=road.filter(r=>(v.slopeByRide.get(r.startMs)??[]).length).length,passages=road.reduce((s,r)=>s+(v.byRide.get(r.startMs)??[]).length,0);
 ck(slopes.reduce((s,r)=>s+r.seconds,0)===d.qualities.groups.reduce((s,r)=>s+r.blockSeconds,0),'PENTES');
 return {schema:'R26F-period-detail-v1',period:{key:p.key,label:p.label,start:p.start,end:p.end,count:p.count,ongoing:p.ongoing,edge:p.edge},volumeText:d.volumeText,calendarComparison:d.comparison.status==='OBSERVE'?{status:d.comparison.status,days:d.comparison.days,current:{start:d.comparison.current.start,end:d.comparison.current.end},reference:{start:d.comparison.reference.start,end:d.comparison.reference.end},changes:d.comparison.changes}:{status:d.comparison.status,reason:d.comparison.reason},
  journal:{recorded:d.journal.rows.length,elapsedDays:d.journal.elapsedDays},legacy:{observations:d.legacy.journal.length,goals:d.legacy.goals.length,available:d.legacy.available},quality:d.qualities.groups.map(({rows,...r})=>r),sessions,slopes,road:road.length,slopeSessions,passages,archiveCount:view.inventory.count,conditionsControlled:false,archiveCompletenessKnown:false,fitnessChangeInferred:false,activationAuthorized:false};
}
