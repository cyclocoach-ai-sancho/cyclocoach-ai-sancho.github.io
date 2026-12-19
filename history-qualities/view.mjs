import {capture as capturePeriod,normalize} from '../history-periods/view.mjs';
import {prepare,calendar} from '../history-seasons/view.mjs';
import {qualify} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {analyzeHeart,zones,validateProfile} from '../migration/legacy/banc-r8n-indice/load.mjs';
import {analyzeMessages} from '../climb-catalog/segments-v2.mjs';
const types=['road','indoor','virtual'],modes=['strict','provisional-interior','conditional-candidate','declared-only'];
const ck=(x,m)=>{if(!x)throw Error(m)},sum=(a,k)=>a.reduce((s,x)=>s+x[k],0),epoch=631065600000;
export const policy=Object.freeze({version:'R26B-observations-v1',longRideMs:5400000});
export function capture(rows,periodRows,r,profile){
 ck(!rows.has(r.id),'DOUBLON');capturePeriod(periodRows,r);
 const q=qualify(r.messages,r.kind,{gate:r.gate}),sec=q.result.seconds;
 const h=analyzeHeart(r.messages,r.gate,q.ordered,profile).result;
 ck(q.ordered===r.ordered&&q.result.declaredTimerMs===r.timerMs&&h.heartSeconds===sec.heart&&h.observedSeconds===sec.observed&&r.geometrySeconds===sec.roadGeometry,'QUALIFICATION');
 const climbs=r.kind==='road'?analyzeMessages(r.messages,r.kind,r.id,r.gate,q.ordered,sec.roadGeometry):null;
 const climbSeconds=climbs?.passages.reduce((s,x)=>s+x.seconds,0)??0,blockSeconds=climbs?.geometrySeconds??0;
 ck(climbSeconds<=blockSeconds&&blockSeconds<=sec.roadGeometry,'MONTEES');
 rows.set(r.id,{source:r.source,start:r.start,kind:r.kind,timerMs:r.timerMs,mode:q.mode,seconds:{...sec},thresholdSeconds:h.atOrAboveThresholdSeconds,zoneSeconds:{...h.zoneSeconds},blockSeconds,climbSeconds,climbCount:climbs?.passages.length??0});
}
export function project(s,rows,periodRows,profile,now){
 ck(s?.activationAuthorized===false&&s.analytics?.read.primary===s.activities&&rows.size===s.activities&&periodRows.size===s.activities,'SOURCE');
 const p=validateProfile(profile),raw=s.analytics;ck(JSON.stringify(p)===JSON.stringify(raw.loadSport.profile),'PROFIL');
 const base=prepare(normalize(s.catalog,periodRows),now),byTime=new Map();
 for(const a of s.catalog.manifest.activities){
  const r=rows.get(a.primary.id),key=JSON.parse(a.reviewKey);
  ck(r&&r.source===a.primary.source&&r.kind===a.kind&&r.start===key[0]&&r.timerMs===key[2]&&!byTime.has(epoch+r.start*1000),'RAPPROCHEMENT');
  byTime.set(epoch+r.start*1000,r);
 }
 for(const kind of types)for(const mode of modes){
  const group=[...rows.values()].filter(r=>r.kind===kind&&r.mode===mode),t=raw.timing[kind][mode],h=raw.loadHistory.totals[kind][mode];
  ck(group.length===t.files&&group.length===h.files&&sum(group,'timerMs')===t.declaredTimerMs&&sum(group,'timerMs')===h.declaredTimerMs,'INVENTAIRE');
  for(const k of Object.keys(t.seconds))ck(group.reduce((s,r)=>s+r.seconds[k],0)===t.seconds[k],'COUVERTURE');
  ck(group.reduce((s,r)=>s+r.thresholdSeconds,0)===h.atOrAboveThresholdSeconds&&zones.every(z=>group.reduce((s,r)=>s+r.zoneSeconds[z],0)===h.zoneSeconds[z]),'EXPOSITION');
 }
 base.rows=base.rows.map(r=>{const x=byTime.get(r.startMs);ck(x&&x.kind===r.kind&&x.timerMs===r.timerMs,'SESSION');return {...r,quality:{mode:x.mode,seconds:x.seconds,thresholdSeconds:x.thresholdSeconds,zoneSeconds:x.zoneSeconds,blockSeconds:x.blockSeconds,climbSeconds:x.climbSeconds,climbCount:x.climbCount}}});
 return {schema:'R26B-qualities-v1',calendar:base,reference:p,policy,activationAuthorized:false,fitnessChangeInferred:false,objectiveInferred:false,skillAcquiredInferred:false,historicalThresholdsKnown:false};
}
export function select(view,filters){
 ck(view?.schema==='R26B-qualities-v1'&&view.activationAuthorized===false,'SOURCE');return calendar(view.calendar,filters);
}
const obs=(r,k)=>r.reduce((s,x)=>s+x.quality.seconds[k],0);
const qsum=(r,k)=>r.reduce((s,x)=>s+x.quality[k],0);
export function summarize(p){
 ck(p&&Array.isArray(p.rows)&&p.rows.length===p.count,'PERIODE');
 const rows=p.rows,groups=[];
 for(const kind of types)for(const mode of modes){
  const r=rows.filter(x=>x.kind===kind&&x.quality?.mode===mode);if(!r.length)continue;
  const timerMs=sum(r,'timerMs'),heart=obs(r,'heart'),cad=obs(r,'cadence'),power=obs(r,'power'),geometry=qsum(r,'blockSeconds');
  const z=Object.fromEntries(zones.map(k=>[k,r.reduce((s,x)=>s+x.quality.zoneSeconds[k],0)]));
  ck(Object.values(z).reduce((a,b)=>a+b,0)===heart&&qsum(r,'thresholdSeconds')<=heart&&qsum(r,'climbSeconds')<=geometry&&geometry<=obs(r,'roadGeometry'),'EXPOSITION');
  groups.push({kind,mode,count:r.length,timerMs,longCount:r.filter(x=>x.timerMs>=policy.longRideMs).length,observedSeconds:obs(r,'observed'),heartSeconds:heart,thresholdSeconds:heart?qsum(r,'thresholdSeconds'):null,zones:heart?z:null,cadenceSeconds:cad,positiveCadenceSeconds:cad?obs(r,'positiveCadence'):null,powerSeconds:power,positivePowerSeconds:power?obs(r,'positivePower'):null,blockSeconds:geometry,climbSeconds:geometry?qsum(r,'climbSeconds'):null,climbCount:geometry?qsum(r,'climbCount'):null,rows:r});
 }
 ck(groups.reduce((s,g)=>s+g.count,0)===rows.length&&groups.reduce((s,g)=>s+g.timerMs,0)===p.timerMs,'DECOMPTE');
 return {count:p.count,longCount:rows.filter(r=>r.timerMs>=policy.longRideMs).length,timerMs:p.timerMs,groups,objectiveInferred:false,fitnessChangeInferred:false,skillAcquiredInferred:false,activationAuthorized:false};
}
