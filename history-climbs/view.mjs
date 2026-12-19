import {capture as periodCapture,normalize} from '../history-periods/view.mjs';
import {prepare,calendar} from '../history-seasons/view.mjs';
import {capture as climbCapture,buildCatalogView,sampleTrace} from '../climb-catalog/catalog-evidence-r24d.mjs';
import {compareGroup,listGroups} from '../climb-comparisons/view.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const epoch=631065600000,ck=(v,m)=>{if(!v)throw Error(m)};
const modes=['strict','provisional-interior','conditional-candidate','declared-only'];
const finite=Number.isFinite;
const fields=['start','mode','meters','netRise','grade','seconds','vam','heart','heartSeconds','cadence','cadenceSeconds','ratio','gpsQualified'];
function metrics(p){
 ck(Number.isSafeInteger(p.start)&&Number.isSafeInteger(p.seconds)&&p.seconds>0&&modes.includes(p.mode)&&finite(p.meters)&&p.meters>0&&finite(p.netRise)&&p.netRise>0&&finite(p.grade)&&finite(p.vam)&&p.vam>0&&[p.heartSeconds,p.cadenceSeconds].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=p.seconds),'MESURES');
 const covered=(v,s)=>s===p.seconds&&finite(v)?v:null;
 return {startMs:epoch+p.start*1000,mode:p.mode,meters:p.meters,netRise:p.netRise,grade:p.grade,seconds:p.seconds,vam:p.vam,heart:covered(p.heart,p.heartSeconds),cadence:covered(p.cadence,p.cadenceSeconds),ratio:covered(p.ratio,p.heartSeconds),heartCoverage:p.heartSeconds*100/p.seconds,cadenceCoverage:p.cadenceSeconds*100/p.seconds};
}
export function capture(rows,periodRows,r){
 periodCapture(periodRows,r);climbCapture(rows,r);
}
export function project(s,rows,periodRows,now){
 const base=prepare(normalize(s.catalog,periodRows),now),catalog=buildCatalogView(s,rows,{includeEvidence:true});
 return reconcile(base,catalog,rows,now);
}
// Join the existing R24B grouping, not a second geographical grouping. The catalogue
// primary sessions are non-overlapping; every passage timestamp is unique or refused.
export function reconcile(base,catalog,rows,now){
 ck(base?.schema==='R26A-calendar-v1'&&base.activationAuthorized===false&&base.asOf===localDay(now)&&catalog?.schema==='R24B-catalog-v1'&&catalog.activationAuthorized===false&&catalog.recordAuthorized===false&&catalog.roadGradeVerified===false&&rows.size===base.rows.length,'SOURCE');
 listGroups(catalog); // verifies the shape consumed by the existing comparison engine.
 const bySession=new Map(base.rows.map(r=>[r.startMs,r])),sessions=[],links=new Map(),raw=new Map();
 ck(bySession.size===base.rows.length,'SESSION');
 for(const [id,r] of rows){
  const startMs=epoch+r.start*1000,b=bySession.get(startMs);
  ck(b&&b.kind===r.kind&&b.timerMs===r.timerMs&&Number.isSafeInteger(r.geometrySeconds)&&r.geometrySeconds>=0&&Array.isArray(r.passages),'SESSION');
  bySession.delete(startMs);
  ck(r.kind==='road'||(r.geometrySeconds===0&&r.passages.length===0),'TYPE');
  if(r.kind!=='road')continue;
  sessions.push({startMs,geometrySeconds:r.geometrySeconds,passages:r.passages.length});
  ck(r.passages.reduce((s,p)=>s+p.seconds,0)<=r.geometrySeconds,'GEOMETRIE');
  for(const p of r.passages){
   ck(p.passageKey.startsWith(id+':')&&p.start>=r.start&&p.end===p.start+p.seconds&&epoch+p.end*1000<=startMs+b.elapsedMs&&epoch+p.end*1000<=now&&!links.has(p.start),'PROVENANCE');
   const m=metrics(p),qualified=sampleTrace(p)!==null;
   links.set(p.start,{...m,activityStartMs:startMs,group:null,status:qualified?'ambiguous':'unlocated'});raw.set(p.start,p);
  }
 }
 ck(bySession.size===0&&sessions.length===catalog.roadCount&&links.size===catalog.passages&&sessions.filter(r=>r.geometrySeconds).length===catalog.withGeometry&&sessions.filter(r=>r.passages).length===catalog.withPassages,'INVENTAIRE');
 catalog.evidence.forEach((g,gi)=>{
  ck(g.passages.length===catalog.groups[gi].passageCount,'GROUPE');
  for(const [pi,p] of g.passages.entries()){
   const r=raw.get(p.start),l=links.get(p.start);ck(r&&l&&l.status==='ambiguous'&&fields.every(k=>r[k]===p[k])&&p.samples?.length===21,'RAPPROCHEMENT');
   l.group=gi;l.index=pi;l.status='grouped';
  }
 });
 const counts=Object.fromEntries(['grouped','unlocated','ambiguous'].map(k=>[k,[...links.values()].filter(p=>p.status===k).length]));
 ck(counts.unlocated===catalog.unlocated&&counts.ambiguous===catalog.ambiguous&&counts.grouped+counts.unlocated+counts.ambiguous===catalog.passages,'DECOMPTE');
 return {schema:'R26D-climbs-v1',base,catalog,sessions,links,activationAuthorized:false,recordAuthorized:false,fitnessChangeInferred:false};
}
export function periods(view,unit){
 ck(view?.schema==='R26D-climbs-v1'&&view.activationAuthorized===false,'SOURCE');
 return calendar(view.base,{kind:'road',unit}).reverse();
}
function publicPass(p){
 const {group,index,...out}=p;return out;
}
export function describe(view,unit,key){
 const p=periods(view,unit).find(r=>r.key===key);ck(p,'PERIODE');
 const selected=new Set(p.rows.map(r=>r.startMs)),sessions=view.sessions.filter(r=>selected.has(r.startMs)),chosen=[...view.links.values()].filter(r=>selected.has(r.activityStartMs)).sort((a,b)=>b.startMs-a.startMs);
 ck(sessions.length===p.count&&sessions.reduce((s,r)=>s+r.passages,0)===chosen.length,'PERIODE');
 const grouped=new Map();for(const r of chosen)if(r.status==='grouped'){if(!grouped.has(r.group))grouped.set(r.group,[]);grouped.get(r.group).push(r)}
 const groups=[...grouped].map(([gi,same])=>{
  const current=same[0],g=view.catalog.evidence[gi];
  const excluded={};let comparable=[],prior=null;
  if(g.passages.length>1){
   const c=compareGroup(view.catalog,gi,current.index);ck(c.reference.startMs===current.startMs&&c.recordAuthorized===false&&c.fitnessChangeInferred===false,'COMPARAISON');
   Object.assign(excluded,c.excluded);
   // R24C already requires distinct UTC dates. Also exclude the same Paris calendar day.
   comparable=c.comparisons.filter(r=>{
    if(localDay(r.startMs)===localDay(current.startMs)){excluded['MEME-JOUR-PARIS']=(excluded['MEME-JOUR-PARIS']??0)+1;return false}return true;
   });
   if(comparable.length){
    const c0=comparable[0],source=view.links.get((c0.startMs-epoch)/1000);
    ck(source&&source.group===gi&&source.startMs<current.startMs,'REFERENCE');
    prior={...publicPass(source),deltas:c0.deltas};
   }
  }
  return {current:publicPass(current),prior,periodPassages:same.length,periodDates:new Set(same.map(r=>localDay(r.startMs))).size,archivePassages:g.passages.length,eligibleEarlier:comparable.length,excluded};
 });
 const total={road:p.count,withGeometry:sessions.filter(r=>r.geometrySeconds>0).length,withPassages:sessions.filter(r=>r.passages>0).length,candidates:chosen.length,grouped:chosen.filter(r=>r.status==='grouped').length,unlocated:chosen.filter(r=>r.status==='unlocated').length,ambiguous:chosen.filter(r=>r.status==='ambiguous').length};
 ck(total.grouped===groups.reduce((s,g)=>s+g.periodPassages,0)&&total.grouped+total.unlocated+total.ambiguous===total.candidates,'DECOMPTE');
 return {schema:'R26D-period-v1',period:{key:p.key,label:p.label,start:p.start,end:p.end,ongoing:p.ongoing,edge:p.edge},total,groups,passages:chosen.map(publicPass),comparableGroups:groups.filter(g=>g.prior!==null).length,recordAuthorized:false,fitnessChangeInferred:false,activationAuthorized:false};
}
