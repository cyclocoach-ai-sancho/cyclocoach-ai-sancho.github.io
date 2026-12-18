import {reason} from '../climb-comparisons/view.mjs';
export const policy=Object.freeze({version:'R24D-pilot-v1',minDates:3,minGroups:4,maxHeartSpread:12,maxCadenceSpread:10,maxDurationRatio:1.2,minRelativeSeparation:.10});
const epoch=631065600000,day=p=>new Date(epoch+p.start*1000).toISOString().slice(0,10),ck=(x,m)=>{if(!x)throw Error(m)},valid=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const median=a=>{const s=a.slice().sort((x,y)=>x-y),i=Math.floor(s.length/2);return s.length?(s.length%2?s[i]:(s[i-1]+s[i])/2):null};
const spread=a=>Math.max(...a)-Math.min(...a);
const categories=['faible','moyenne','élevée','très élevée'];
function enough(p,profile){return p.mode==='strict'&&p.gpsQualified&&p.samples?.length===21&&p.heartSeconds===p.seconds&&p.cadenceSeconds===p.seconds&&valid(p.heart,profile.rest,profile.max)&&p.heart>profile.rest&&valid(p.cadence,30,150)&&Number.isSafeInteger(p.seconds)&&p.seconds>0&&valid(p.grade,2.5,30)}
function inspectGroup(g,profile){
 const newest=g.passages.slice().sort((a,b)=>b.start-a.start),eligible=newest.filter(p=>enough(p,profile)),chosen=[],dates=new Set();
 for(const p of eligible){const d=day(p);if(dates.has(d))continue;
  if(chosen.every(a=>reason(a,p)===null)){chosen.push(p);dates.add(d)}
 }
 const a=chosen.map(p=>({date:day(p),seconds:p.seconds,heart:p.heart,cadence:p.cadence,burden:p.seconds/60*(p.heart-profile.rest)/(profile.max-profile.rest)}));
 const ref=chosen[0]??newest[0];ck(ref,'GROUPE');
 const heartSpread=a.length?spread(a.map(p=>p.heart)):null,cadenceSpread=a.length?spread(a.map(p=>p.cadence)):null,durationRatio=a.length?Math.max(...a.map(p=>p.seconds))/Math.min(...a.map(p=>p.seconds)):null;
 const stable=a.length>=policy.minDates&&heartSpread<=policy.maxHeartSpread&&cadenceSpread<=policy.maxCadenceSpread&&durationRatio<=policy.maxDurationRatio;
 const status=a.length<policy.minDates?'DATES-INSUFFISANTES':!stable?'OBSERVATIONS-VARIABLES':'ADMISSIBLE';
 return {meters:ref.meters,grade:ref.grade,totalPassages:newest.length,qualifiedDates:a.length,heartSpread,cadenceSpread,durationRatio,medianMinutes:a.length?median(a.map(p=>p.seconds/60)):null,medianHeart:a.length?median(a.map(p=>p.heart)):null,medianCadence:a.length?median(a.map(p=>p.cadence)):null,burden:stable?median(a.map(p=>p.burden)):null,status,observedClass:null,difficulty:'NON-EVALUEE',sources:a};
}
export function projectDemand(catalog,profile){
 ck(catalog?.schema==='R24B-catalog-v1'&&catalog.activationAuthorized===false&&catalog.recordAuthorized===false&&Array.isArray(catalog.evidence)&&catalog.evidence.length===catalog.groups.length,'CATALOGUE');
 ck(profile&&[profile.rest,profile.threshold,profile.max].every(x=>Number.isSafeInteger(x)&&valid(x,35,220))&&profile.rest<profile.threshold&&profile.threshold<=profile.max,'PROFIL');
 const rows=catalog.evidence.map(g=>inspectGroup(g,profile)),pool=rows.filter(r=>r.status==='ADMISSIBLE').sort((a,b)=>a.burden-b.burden);
 const category=r=>{const lo=pool.filter(x=>x.burden<r.burden).length,eq=pool.filter(x=>x.burden===r.burden).length;return Math.min(3,Math.floor(4*(lo+eq/2)/pool.length))};
 if(pool.length>=policy.minGroups){
  const max=pool.at(-1).burden,min=pool[0].burden;
  for(const r of pool){
   const close=pool.some(x=>x!==r&&category(x)!==category(r)&&Math.abs(x.burden-r.burden)/((x.burden+r.burden)/2)<=policy.minRelativeSeparation);
   if(max-min<=(max+min)/2*policy.minRelativeSeparation||close)r.status='ECART-INSUFFISANT';
   else r.observedClass=categories[category(r)];
  }
 }else for(const r of pool)r.status='BASE-INSUFFISANTE';
 return {schema:'R24D-demand-v1',entries:rows,eligibleGroups:pool.length,classified:rows.filter(r=>r.observedClass!==null).length,groups:rows.length,roadCount:catalog.roadCount,reference:'profil sauvegardé rétrospectif',difficultyEstimated:false,fitnessChangeInferred:false,activationAuthorized:false};
}
