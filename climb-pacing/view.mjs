import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {readFIT,records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {selectGate,qualify} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {geometryBlocks,candidatesFromBlocks} from '../climb-catalog/segments-v2.mjs';
export const policy=Object.freeze({version:'R24E-pilot-v1',minCompareSeconds:30,minCompareBlocks:2,maxGradeDifference:.75,maxDistanceFraction:.20});
const ck=(x,m)=>{if(!x)throw Error(m)},close=(a,b)=>Math.abs(a-b)<1e-5;
function section(blocks,name){
 ck(blocks.length>0,'SECTION');const sum=k=>blocks.reduce((s,b)=>s+b[k],0),meters=sum('meters'),seconds=sum('seconds'),rise=sum('rise'),hs=sum('hs'),cs=sum('cs'),start=blocks[0],end=blocks.at(-1),heart=hs?sum('hr')/hs:null,cadence=cs?sum('cad')/cs:null;
 ck(seconds===end.end-start.start&&close(meters,end.to-start.from)&&hs<=seconds&&cs<=seconds,'COUVERTURE');
 return {name,from:start.from,to:end.to,meters,seconds,netRise:rise,grade:100*rise/meters,blocks:blocks.length,speed:meters/seconds*3.6,vam:rise/seconds*3600,heart,heartSeconds:hs,cadence,cadenceSeconds:cs,ratio:hs===seconds&&heart>0&&rise>0?rise/seconds*3600/heart:null};
}
export function splitPassage(p,blocks){
 const run=blocks.filter(b=>b.start>=p.start&&b.end<=p.end);
 ck(run.length>=3&&run[0].start===p.start&&run.at(-1).end===p.end,'PASSAGE');
 for(let i=1;i<run.length;i++)ck(run[i-1].end===run[i].start&&run[i-1].window===run[i].window&&close(run[i-1].to,run[i].from),'CONTINUITE');
 const prefix=[0];for(const b of run)prefix.push(prefix.at(-1)+b.meters);const total=prefix.at(-1);
 ck(close(total,p.meters),'LONGUEUR');
 // Nearest whole-block boundaries to one and two thirds; never interpolate measurements.
 const cut=(target,lo,hi)=>{let best=lo;for(let i=lo+1;i<=hi;i++)if(Math.abs(prefix[i]-target)<Math.abs(prefix[best]-target))best=i;return best};
 const a=cut(total/3,1,run.length-2),b=cut(2*total/3,a+1,run.length-1);
 const parts=[section(run.slice(0,a),'Début'),section(run.slice(a,b),'Milieu'),section(run.slice(b),'Fin')];
 ck(parts.reduce((s,x)=>s+x.seconds,0)===p.seconds&&close(parts.reduce((s,x)=>s+x.netRise,0),p.netRise),'BILAN');
 return parts;
}
const diff=(a,b)=>a===null||b===null?null:a-b;
export function compareSections(a,b,mode){
 const why=mode!=='strict'?'CHRONOMETRE':a.seconds<policy.minCompareSeconds||b.seconds<policy.minCompareSeconds||a.blocks<policy.minCompareBlocks||b.blocks<policy.minCompareBlocks?'DUREE':Math.abs(a.grade-b.grade)>policy.maxGradeDifference?'PENTE':Math.abs(a.meters-b.meters)>(a.meters+b.meters)/2*policy.maxDistanceFraction?'LONGUEUR':null;
 const full=(p,k)=>p[k+'Seconds']===p.seconds?p[k]:null;
 const comparable=why===null;
 return {from:a.name,to:b.name,comparable,reason:why,gradeDelta:b.grade-a.grade,speedDelta:comparable?diff(b.speed,a.speed):null,vamDelta:comparable?diff(b.vam,a.vam):null,heartDelta:comparable?diff(full(b,'heart'),full(a,'heart')):null,cadenceDelta:comparable?diff(full(b,'cadence'),full(a,'cadence')):null,ratioDelta:comparable?diff(b.ratio,a.ratio):null,fitnessChangeInferred:false,pacingVerdict:null};
}
export function analyzePacing(raw,kind,primaryId,{active=()=>true}={}){
 const b=raw.slice().buffer;checkEnvelope(b);const m=readFIT(b),gate=selectGate(m),q=qualify(m,kind,{gate,active});
 const eligible=kind==='road'&&q.ordered&&gate.windows.length>0,blocks=geometryBlocks(records(m),eligible?gate.windows:[],active),passages=candidatesFromBlocks(blocks,primaryId,gate.mode);
 ck(blocks.reduce((s,b)=>s+b.seconds,0)<=q.result.seconds.roadGeometry,'GEOMETRIE');
 return {schema:'R24E-pacing-v1',mode:gate.mode,eligible,passages:passages.map(p=>{
  const parts=splitPassage(p,blocks),comparisons=[compareSections(parts[0],parts[1],gate.mode),compareSections(parts[0],parts[2],gate.mode)];
  return {from:p.from,to:p.to,meters:p.meters,netRise:p.netRise,grade:p.grade,seconds:p.seconds,parts,comparisons,pacingVerdict:null};
 }),activationAuthorized:false,fitnessChangeInferred:false,pacingVerdict:null,roadGradeVerified:false};
}
