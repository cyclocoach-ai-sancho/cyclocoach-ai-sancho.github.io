// R23E-V2: same FIT block geometry, R32O1 signed-1 classification for analysis, never qualified road grade or prescription.
import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {readFIT,records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {qualify,selectGate} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {compareCadences as compareGeometryV1} from '../migration/legacy/banc-r5-cadences/cadences.mjs';
import {compareCadencesV2} from './cadence-cohorts-v2.mjs';
import {analysisBand,labels,policyId} from '../coach-altitude-evidence/grade-analysis-policy-v2.mjs';
export {labels};
const valid=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b, ck=x=>{if(!x)throw Error('SLOPES')};
const empty=()=>({seconds:0,blocks:0,meters:0,rise:0,heartSeconds:0,heartSum:0,heartBlocks:0,heartBlockSeconds:0,heartBlockSum:0,heartBlockRise:0,cadenceSeconds:0,cadenceSum:0,positiveSeconds:0,positiveSum:0});
export function analyzeSlopesV2(raw,kind){
 const buffer=raw.slice().buffer;checkEnvelope(buffer);
 const m=readFIT(buffer),gate=selectGate(m),q=qualify(m,kind,{gate}),timer=q.result.declaredTimerMs/1000;
 const r=records(m),windows=kind==='road'&&q.ordered?gate.windows:[],counts=new Map();
 for(const x of r)if(Number.isSafeInteger(x.time))counts.set(x.time,(counts.get(x.time)??0)+1);
 const unique=x=>Number.isSafeInteger(x.time)&&counts.get(x.time)===1;
 const agg=labels.map(empty);let block=[],meters=0,wi=0,geometrySeconds=0;const neutralSeconds={exactZero:0,underOnePositive:0,underOneNegative:0};
 function reset(){block=[];meters=0}
 for(let i=0;i<r.length-1;i++){
  const a=r[i],b=r[i+1],previous=wi;
  while(wi<windows.length&&windows[wi][1]<=a.time)wi++;if(wi!==previous)reset();
  const w=windows[wi],dx=b.distance-a.distance,dz=b.alt-a.alt;
  if(!w||!unique(a)||!unique(b)||b.time-a.time!==1||a.time<w[0]||b.time>w[1]||!valid(a.distance,0,3e8)||!valid(b.distance,0,3e8)||!valid(dx,.01,30)||!valid(a.alt,-500,9000)||!valid(b.alt,-500,9000)||Math.abs(dz)>5){reset();continue}
  if(block.length&&block.at(-1).b!==a)reset();
  block.push({a,b,dz});meters+=dx;
  if(block.length>120){reset();continue}if(meters<50)continue;
  const rise=block.reduce((s,p)=>s+p.dz,0),grade=100*rise/meters;
  if(Math.abs(grade)>30){reset();continue}
  geometrySeconds+=block.length;
  const terrain=analysisBand(grade);ck(terrain.band!==null);if(terrain.kind==='PLAT-0')neutralSeconds.exactZero+=block.length;else if(terrain.kind==='QUASI-PLAT-POSITIF')neutralSeconds.underOnePositive+=block.length;else if(terrain.kind==='QUASI-PLAT-NEGATIF')neutralSeconds.underOneNegative+=block.length;const x=agg[terrain.band];x.blocks++;x.seconds+=block.length;x.meters+=meters;x.rise+=rise;
  let hrSecs=0,hrSum=0;
  for(const {a,b} of block){
   if([a.hr,b.hr].every(v=>valid(v,35,220))){hrSecs++;hrSum+=(a.hr+b.hr)/2}
   if([a.cadence,b.cadence].every(v=>valid(v,0,200))){x.cadenceSeconds++;x.cadenceSum+=(a.cadence+b.cadence)/2;if(a.cadence>0&&b.cadence>0){x.positiveSeconds++;x.positiveSum+=(a.cadence+b.cadence)/2}}
  }
  x.heartSeconds+=hrSecs;x.heartSum+=hrSum;
  if(hrSecs===block.length){x.heartBlocks++;x.heartBlockSeconds+=hrSecs;x.heartBlockSum+=hrSum;x.heartBlockRise+=rise}
  reset();
 }
 // Match the existing R5 geometry exactly, regardless of cadence acceptance.
 const comparison=compareCadencesV2(r,windows,timer),old=compareGeometryV1(r,windows,timer);
 ck(geometrySeconds===old.geometrySeconds&&geometrySeconds===comparison.geometrySeconds&&Object.values(neutralSeconds).reduce((a,b)=>a+b,0)===agg[1].seconds&&geometrySeconds<=q.result.seconds.roadGeometry&&agg.reduce((s,x)=>s+x.seconds,0)===geometrySeconds);
 const groups=agg.map((x,i)=>{
  const enough=x.seconds>=60&&x.blocks>=3,heartEnough=enough&&x.heartSeconds>=60&&x.heartBlocks>=3,cadEnough=enough&&x.cadenceSeconds>=60,positiveEnough=enough&&x.positiveSeconds>=60,ratioEnough=i>=2&&x.heartBlockSeconds>=60&&x.heartBlocks>=3&&x.heartBlockRise>0;
  return {slope:labels[i],seconds:x.seconds,blocks:x.blocks,heartSeconds:x.heartSeconds,cadenceSeconds:x.cadenceSeconds,positiveSeconds:x.positiveSeconds,pairedHeartSeconds:x.heartBlockSeconds,pairedHeartBlocks:x.heartBlocks,
   displayable:enough,speed:enough?x.meters/x.seconds*3.6:null,vam:enough&&i>=2?x.rise/x.seconds*3600:null,heart:heartEnough?x.heartSum/x.heartSeconds:null,cadence:cadEnough?x.cadenceSum/x.cadenceSeconds:null,positiveCadence:positiveEnough?x.positiveSum/x.positiveSeconds:null,ratio:ratioEnough?3600*x.heartBlockRise/x.heartBlockSum:null};
 });
 const cohorts=comparison.groups.filter(x=>x.sampleSufficientForDisplay).map(x=>({slope:x.slope,cadence:x.cadence,seconds:x.seconds,blocks:x.blocks,speed:x.speedKmh,vam:x.vam,heart:x.heartSeconds===x.seconds?x.heart:null,ratio:x.heartSeconds===x.seconds?x.vamPerHeart:null}));
 return {schema:'R23E-fit-slopes-v2',policyId,neutralSeconds,eligible:kind==='road',mode:q.mode,ordered:q.ordered,timerSeconds:timer,geometrySeconds,groups,cohorts,cadenceAcceptedSeconds:comparison.acceptedSeconds,optimalCadence:null,activationAuthorized:false};
}
