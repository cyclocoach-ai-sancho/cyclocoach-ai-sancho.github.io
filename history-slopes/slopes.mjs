// R23E: descriptive FIT block geometry, never road grade or a cadence prescription.
import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {readFIT,records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {qualify,selectGate} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {compareCadences} from '../migration/legacy/banc-r5-cadences/cadences.mjs';
const valid=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b, ck=x=>{if(!x)throw Error('SLOPES')};
export const labels=Object.freeze(['Descente','0 %','1–2 %','3–4 %','5–6 %','7–8 %','9–10 %','11 % et +']);
const bin=g=>g<-.5?0:g<.5?1:g<2.5?2:g<4.5?3:g<6.5?4:g<8.5?5:g<10.5?6:7;
const empty=()=>({seconds:0,blocks:0,meters:0,rise:0,heartSeconds:0,heartSum:0,heartBlocks:0,heartBlockSeconds:0,heartBlockSum:0,heartBlockRise:0,cadenceSeconds:0,cadenceSum:0,positiveSeconds:0,positiveSum:0});
export function analyzeSlopes(raw,kind){
 const buffer=raw.slice().buffer;checkEnvelope(buffer);
 const m=readFIT(buffer),gate=selectGate(m),q=qualify(m,kind,{gate}),timer=q.result.declaredTimerMs/1000;
 const r=records(m),windows=kind==='road'&&q.ordered?gate.windows:[],counts=new Map();
 for(const x of r)if(Number.isSafeInteger(x.time))counts.set(x.time,(counts.get(x.time)??0)+1);
 const unique=x=>Number.isSafeInteger(x.time)&&counts.get(x.time)===1;
 const agg=labels.map(empty);let block=[],meters=0,wi=0,geometrySeconds=0;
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
  const x=agg[bin(grade)];x.blocks++;x.seconds+=block.length;x.meters+=meters;x.rise+=rise;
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
 const comparison=compareCadences(r,windows,timer);
 ck(geometrySeconds===comparison.geometrySeconds&&geometrySeconds<=q.result.seconds.roadGeometry&&agg.reduce((s,x)=>s+x.seconds,0)===geometrySeconds);
 const groups=agg.map((x,i)=>{
  const enough=x.seconds>=60&&x.blocks>=3,heartEnough=enough&&x.heartSeconds>=60&&x.heartBlocks>=3,cadEnough=enough&&x.cadenceSeconds>=60,positiveEnough=enough&&x.positiveSeconds>=60,ratioEnough=i>=2&&x.heartBlockSeconds>=60&&x.heartBlocks>=3&&x.heartBlockRise>0;
  return {slope:labels[i],seconds:x.seconds,blocks:x.blocks,heartSeconds:x.heartSeconds,cadenceSeconds:x.cadenceSeconds,positiveSeconds:x.positiveSeconds,pairedHeartSeconds:x.heartBlockSeconds,pairedHeartBlocks:x.heartBlocks,
   displayable:enough,speed:enough?x.meters/x.seconds*3.6:null,vam:enough&&i>=2?x.rise/x.seconds*3600:null,heart:heartEnough?x.heartSum/x.heartSeconds:null,cadence:cadEnough?x.cadenceSum/x.cadenceSeconds:null,positiveCadence:positiveEnough?x.positiveSum/x.positiveSeconds:null,ratio:ratioEnough?3600*x.heartBlockRise/x.heartBlockSum:null};
 });
 const cohorts=comparison.groups.filter(x=>x.sampleSufficientForDisplay).map(x=>({slope:x.slope,cadence:x.cadence,seconds:x.seconds,blocks:x.blocks,speed:x.speedKmh,vam:x.vam,heart:x.heartSeconds===x.seconds?x.heart:null,ratio:x.heartSeconds===x.seconds?x.vamPerHeart:null}));
 return {schema:'R23E-fit-slopes-v1',eligible:kind==='road',mode:q.mode,ordered:q.ordered,timerSeconds:timer,geometrySeconds,groups,cohorts,cadenceAcceptedSeconds:comparison.acceptedSeconds,optimalCadence:null,activationAuthorized:false};
}
