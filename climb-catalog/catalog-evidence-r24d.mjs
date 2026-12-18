import {analyzeMessages,geoDistance,policy as segmentation} from './segments-v2.mjs';
import {project} from '../history/view.mjs';
const types=['road','indoor','virtual'],modes=['strict','provisional-interior','conditional-candidate','declared-only'];
const ck=(x,code)=>{if(!x)throw Error(code)},valid=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
export const matchPolicy=Object.freeze({version:'R24B-geo-pilot-v1',endpointMeters:45,maxDeviationMeters:40,meanDeviationMeters:18,lengthFraction:.12,netRiseFraction:.25,minRiseTolerance:10,samples:21,maxPassages:20000});
const epoch=631065600000;
function interpolate(a,b,f){let dl=b[1]-a[1];if(dl>180)dl-=360;if(dl< -180)dl+=360;let lon=a[1]+f*dl;if(lon>180)lon-=360;if(lon< -180)lon+=360;return [a[0]+f*(b[0]-a[0]),lon]}
export function sampleTrace(p){
 if(!p.gpsQualified||!Array.isArray(p.trace)||p.trace.length<2)return null;
 const t=p.trace;let prior=-1;
 for(const x of t){ck(Array.isArray(x.gps)&&x.gps.length===2&&valid(x.gps[0],-90,90)&&valid(x.gps[1],-180,180)&&Number.isFinite(x.distance)&&x.distance>prior,'TRACE');prior=x.distance}
 ck(t[0].distance===0&&Math.abs(t.at(-1).distance-p.meters)<1e-5,'TRACE-LONGUEUR');
 let i=0;return Array.from({length:matchPolicy.samples},(_,n)=>{const d=p.meters*n/(matchPolicy.samples-1);while(i<t.length-2&&t[i+1].distance<d)i++;const a=t[i],b=t[i+1];return interpolate(a.gps,b.gps,Math.max(0,Math.min(1,(d-a.distance)/(b.distance-a.distance))))});
}
export function compatible(a,b){
 if(!a.samples||!b.samples)return false;
 const mean=(a.meters+b.meters)/2,rise=(a.netRise+b.netRise)/2;
 if(Math.abs(a.meters-b.meters)>mean*matchPolicy.lengthFraction||Math.abs(a.netRise-b.netRise)>Math.max(matchPolicy.minRiseTolerance,rise*matchPolicy.netRiseFraction))return false;
 if(geoDistance(a.samples[0],b.samples[0])>matchPolicy.endpointMeters||geoDistance(a.samples.at(-1),b.samples.at(-1))>matchPolicy.endpointMeters)return false;
 const gaps=a.samples.map((p,i)=>geoDistance(p,b.samples[i]));
 return Math.max(...gaps)<=matchPolicy.maxDeviationMeters&&gaps.reduce((s,x)=>s+x,0)/gaps.length<=matchPolicy.meanDeviationMeters;
}
// Complete-link: a new passage must agree with EVERY member; no chain merges.
export function groupPassages(input){
 ck(Array.isArray(input)&&input.length<=matchPolicy.maxPassages&&new Set(input.map(p=>p.passageKey)).size===input.length,'PASSAGES');
 const groups=[],unlocated=[],ambiguous=[],buckets=new Map();
 const sorted=input.slice().sort((a,b)=>a.start-b.start||a.passageKey.localeCompare(b.passageKey));
 const bucket=p=>Math.floor(p.samples[0][0]*1000);
 for(const p of sorted){
  const samples=sampleTrace(p),v={...p,samples};delete v.trace;
  if(!samples){unlocated.push(v);continue}
  const k=bucket(v),near=[...(buckets.get(k-1)??[]),...(buckets.get(k)??[]),...(buckets.get(k+1)??[])];
  const matches=[],partial=[];
  for(const g of near){const ok=g.passages.map(x=>compatible(x,v));if(ok.every(Boolean))matches.push(g);else if(ok.some(Boolean))partial.push(g)}
  if(matches.length===1&&partial.length===0)matches[0].passages.push(v);
  else if(matches.length||partial.length)ambiguous.push(v);
  else{const g={id:v.passageKey,passages:[v]};groups.push(g);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(g)}
 }
 ck(groups.reduce((s,g)=>s+g.passages.length,0)+unlocated.length+ambiguous.length===input.length,'DECOMPTE');
 return {groups,unlocated,ambiguous};
}
export function capture(rows,r){
 ck(r&&/^[a-f0-9]{64}$/.test(r.id)&&types.includes(r.kind)&&!rows.has(r.id)&&Number.isSafeInteger(r.start)&&Number.isSafeInteger(r.timerMs)&&Number.isSafeInteger(r.geometrySeconds),'SESSION');
 let v=null;
 if(r.kind==='road')v=analyzeMessages(r.messages,r.kind,r.id,r.gate,r.ordered,r.geometrySeconds);
 rows.set(r.id,{source:r.source,kind:r.kind,start:r.start,timerMs:r.timerMs,geometrySeconds:v?.geometrySeconds??0,passages:v?.passages??[]});
}
function presentation(g){
 const p=g.passages[0],dates=new Set(g.passages.map(x=>new Date(epoch+x.start*1000).toISOString().slice(0,10)));
 return {startGPS:p.startGPS,meters:p.meters,netRise:p.netRise,grade:p.grade,passageCount:g.passages.length,dates:dates.size,modes:Object.fromEntries(modes.map(m=>[m,g.passages.filter(x=>x.mode===m).length])),passages:g.passages.map(x=>({date:new Date(epoch+x.start*1000).toISOString().slice(0,10),mode:x.mode,meters:x.meters,netRise:x.netRise,grade:x.grade,seconds:x.seconds,vam:x.vam,heart:x.heart,heartSeconds:x.heartSeconds,cadence:x.cadence,cadenceSeconds:x.cadenceSeconds,ratio:x.ratio}))};
}
export function buildCatalogView(s,rows,{includeEvidence=false}={}){
 ck(s?.activationAuthorized===false&&s.added===1,'SOURCE');const c=project(s.catalog);ck(rows.size===c.rows.length&&c.rows.length===s.activities,'INVENTAIRE');
 let withGeometry=0,withPassages=0;const all=[];
 for(const a of s.catalog.manifest.activities){
  const x=rows.get(a.primary.id),key=JSON.parse(a.reviewKey);
  ck(x&&x.kind===a.kind&&x.source===a.primary.source&&x.start===key[0]&&x.timerMs===key[2],'RAPPROCHEMENT');
  if(x.kind==='road'){if(x.geometrySeconds)withGeometry++;if(x.passages.length)withPassages++;for(const p of x.passages){ck(p.start>=x.start&&p.end<=x.start+key[1]/1000&&p.passageKey.startsWith(a.primary.id+':'),'PROVENANCE');all.push(p)}}else ck(!x.passages.length,'TYPE');
 }
 const {groups,unlocated,ambiguous}=groupPassages(all);
 return {schema:'R24B-catalog-v1',policy:matchPolicy,segmentation:segmentation.version,roadCount:c.counts.road,withGeometry,withPassages,passages:all.length,gpsQualified:all.length-unlocated.length,unlocated:unlocated.length,ambiguous:ambiguous.length,repeated:groups.filter(g=>g.passages.length>=2).length,groups:groups.map(g=>includeEvidence===true?{passageCount:g.passages.length}:presentation(g)),geographicCandidatesOnly:true,roadGradeVerified:false,recordAuthorized:false,activationAuthorized:false,...(includeEvidence===true?{evidence:groups.map(g=>({passages:g.passages.map(p=>({start:p.start,mode:p.mode,meters:p.meters,netRise:p.netRise,grade:p.grade,seconds:p.seconds,vam:p.vam,heart:p.heart,heartSeconds:p.heartSeconds,cadence:p.cadence,cadenceSeconds:p.cadenceSeconds,ratio:p.ratio,gpsQualified:p.gpsQualified,samples:p.samples}))}))}:{})};
}
