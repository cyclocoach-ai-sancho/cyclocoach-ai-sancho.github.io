// Reuse R24B's accepted 50 m blocks. R23E bands are kept; short samples are
// descriptive (never promoted to the existing >=60s / >=3 block qualification).
import {labels} from '../history-slopes/slopes.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)},finite=Number.isFinite;
export const slopePolicy=Object.freeze({version:'R26E-slope-context-v1',altitudeDifferenceMeters:100,qualifiedSeconds:60,qualifiedBlocks:3});
export const slopeBand=g=>g<-.5?0:g<.5?1:g<2.5?2:g<4.5?3:g<6.5?4:g<8.5?5:g<10.5?6:7;
const blank=()=>({seconds:0,blocks:0,meters:0,rise:0,hs:0,hr:0,cs:0,cad:0,pairedSeconds:0,pairedHeart:0,pairedRise:0,altSum:0,minAlt:Infinity,maxAlt:-Infinity});
export function cells(blocks,records,mode){
 const groups=labels.map(blank),byTime=new Map();
 for(const r of records)if(Number.isSafeInteger(r.time)){if(byTime.has(r.time))byTime.set(r.time,null);else byTime.set(r.time,r.alt)}
 for(const b of blocks){
  const g=groups[slopeBand(b.grade)],a=byTime.get(b.start),z=byTime.get(b.end);
  ck(finite(a)&&finite(z)&&Math.abs(z-a-b.rise)<1e-5&&b.end-b.start===b.seconds,'ALTITUDE');
  g.seconds+=b.seconds;g.blocks++;g.meters+=b.meters;g.rise+=b.rise;g.hs+=b.hs;g.hr+=b.hr;g.cs+=b.cs;g.cad+=b.cad;
  if(b.hs===b.seconds){g.pairedSeconds+=b.hs;g.pairedHeart+=b.hr;g.pairedRise+=b.rise}
  for(let t=b.start;t<b.end;t++){
   const x=byTime.get(t),y=byTime.get(t+1);ck(finite(x)&&finite(y),'ALTITUDE');
   g.altSum+=(x+y)/2;g.minAlt=Math.min(g.minAlt,x,y);g.maxAlt=Math.max(g.maxAlt,x,y);
  }
 }
 return groups.flatMap((g,i)=>{
  if(!g.seconds)return [];
  ck(g.meters>0&&g.blocks>0&&g.hs<=g.seconds&&g.cs<=g.seconds&&g.pairedSeconds<=g.hs,'COUVERTURE');
  const heartCoverage=g.hs*100/g.seconds,cadenceCoverage=g.cs*100/g.seconds,ratioCoverage=g.pairedSeconds*100/g.seconds,ratio=i>=2&&g.pairedHeart>0&&g.pairedRise>0?3600*g.pairedRise/g.pairedHeart:null;
  return [{band:i,label:labels[i],mode,seconds:g.seconds,blocks:g.blocks,meters:g.meters,grade:100*g.rise/g.meters,altitude:g.altSum/g.seconds,minAltitude:g.minAlt,maxAltitude:g.maxAlt,
   enough:g.seconds>=slopePolicy.qualifiedSeconds&&g.blocks>=slopePolicy.qualifiedBlocks,speed:g.meters/g.seconds*3.6,vam:i>=2&&g.rise>0?g.rise/g.seconds*3600:null,
   heart:g.hs===g.seconds?g.hr/g.hs:null,cadence:g.cs===g.seconds?g.cad/g.cs:null,ratio:ratioCoverage===100?ratio:null,
   heartCoverage,cadenceCoverage,ratioCoverage,partial:{heart:g.hs>0&&g.hs<g.seconds?{value:g.hr/g.hs,coverage:heartCoverage}:null,cadence:g.cs>0&&g.cs<g.seconds?{value:g.cad/g.cs,coverage:cadenceCoverage}:null,ratio:ratio!==null&&ratioCoverage<100?{value:ratio,coverage:ratioCoverage}:null}}];
 });
}
