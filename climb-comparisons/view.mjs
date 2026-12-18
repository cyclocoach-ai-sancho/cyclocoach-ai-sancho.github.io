import {geoDistance} from '../climb-catalog/segments-v2.mjs';
export const comparisonPolicy=Object.freeze({version:'R24C-pilot-v1',endpointMeters:15,maxDeviationMeters:20,meanDeviationMeters:10,lengthFraction:.05,netRiseFraction:.10,minRiseTolerance:3});
const epoch=631065600000,ck=(v,m)=>{if(!v)throw Error(m)},finite=Number.isFinite;
const day=p=>new Date(epoch+p.start*1000).toISOString().slice(0,10);
export function reason(a,b){
 if(a.start<=b.start)return 'POSTERIEUR';
 if(day(a)===day(b))return 'MEME-DATE';
 if(a.mode!=='strict'||b.mode!=='strict')return 'CHRONOMETRE';
 if(!a.gpsQualified||!b.gpsQualified||!a.samples||!b.samples||a.samples.length!==b.samples.length)return 'TRACE';
 if(Math.abs(a.meters-b.meters)>(a.meters+b.meters)/2*comparisonPolicy.lengthFraction)return 'LONGUEUR';
 if(Math.abs(a.netRise-b.netRise)>Math.max(comparisonPolicy.minRiseTolerance,(a.netRise+b.netRise)/2*comparisonPolicy.netRiseFraction))return 'RELIEF';
 if(geoDistance(a.samples[0],b.samples[0])>comparisonPolicy.endpointMeters||geoDistance(a.samples.at(-1),b.samples.at(-1))>comparisonPolicy.endpointMeters)return 'LIMITES';
 const ds=a.samples.map((p,i)=>geoDistance(p,b.samples[i]));
 if(Math.max(...ds)>comparisonPolicy.maxDeviationMeters||ds.reduce((s,x)=>s+x,0)/ds.length>comparisonPolicy.meanDeviationMeters)return 'TRACE';
 return null;
}
function safe(p){
 ck(p&&Number.isSafeInteger(p.start)&&Number.isSafeInteger(p.seconds)&&p.seconds>0&&finite(p.meters)&&p.meters>0&&finite(p.netRise)&&p.netRise>0&&finite(p.vam)&&p.vam>0,'MESURES');
 const covered=(v,s)=>s===p.seconds&&finite(v)?v:null;
 return {date:day(p),startMs:epoch+p.start*1000,mode:p.mode,meters:p.meters,netRise:p.netRise,grade:p.grade,seconds:p.seconds,vam:p.vam,heart:covered(p.heart,p.heartSeconds),cadence:covered(p.cadence,p.cadenceSeconds),ratio:covered(p.ratio,p.heartSeconds),heartCoverage:p.heartSeconds*100/p.seconds,cadenceCoverage:p.cadenceSeconds*100/p.seconds};
}
const diff=(a,b)=>a===null||b===null?null:a-b;
export function listGroups(catalog){
 ck(catalog?.schema==='R24B-catalog-v1'&&catalog.activationAuthorized===false&&catalog.recordAuthorized===false&&Array.isArray(catalog.evidence)&&catalog.evidence.length===catalog.groups.length,'CATALOGUE');
 return catalog.evidence.map((g,index)=>({index,reference:safe(g.passages[0]),count:g.passages.length,dates:new Set(g.passages.map(day)).size})).filter(g=>g.count>=2);
}
export function compareGroup(catalog,groupIndex,referenceIndex){
 ck(Number.isSafeInteger(groupIndex)&&Number.isSafeInteger(referenceIndex),'SELECTION');
 const g=catalog.evidence[groupIndex];ck(g&&g.passages.length>=2,'GROUPE');const reference=g.passages[referenceIndex];ck(reference,'REFERENCE');
 const ref=safe(reference),comparisons=[],excluded={};
 for(let i=0;i<g.passages.length;i++){
  if(i===referenceIndex)continue;const p=g.passages[i],why=reason(reference,p);
  if(why){excluded[why]=(excluded[why]??0)+1;continue}
  const item=safe(p);comparisons.push({...item,deltas:{seconds:diff(ref.seconds,item.seconds),vam:diff(ref.vam,item.vam),heart:diff(ref.heart,item.heart),cadence:diff(ref.cadence,item.cadence),ratio:diff(ref.ratio,item.ratio)}});
 }
 comparisons.sort((a,b)=>b.startMs-a.startMs);
 const dates=new Set([ref.date,...comparisons.map(p=>p.date)]).size;
 const values=[ref,...comparisons],extremum=(key,low=false)=>{
  if(!comparisons.length)return null;
  const pool=values.filter(x=>finite(x[key]));
  if(pool.length<2||new Set(pool.map(x=>x.date)).size<2)return null;
  const sorted=pool.slice().sort((a,b)=>(low?a[key]-b[key]:b[key]-a[key])||a.startMs-b.startMs);
  return {value:sorted[0][key],date:sorted[0].date,dates:new Set(pool.map(p=>p.date)).size,passages:pool.length};
 };
 return {schema:'R24C-comparisons-v1',reference:ref,comparisons,excluded,dates,extrema:{time:extremum('seconds',true),vam:extremum('vam'),ratio:extremum('ratio')},recordAuthorized:false,fitnessChangeInferred:false,activationAuthorized:false};
}
export function listReferences(catalog,index){const g=catalog.evidence[index];ck(g&&g.passages.length>=2,'GROUPE');return g.passages.map((p,i)=>({index:i,...safe(p)})).reverse()}
