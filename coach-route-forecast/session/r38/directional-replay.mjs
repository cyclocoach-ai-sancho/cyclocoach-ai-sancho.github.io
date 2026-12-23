// R38M: finite offline replay only. No live GPS, DOM, audio, or navigation API.
// Reuses R32N, C45 anticipation/priority and the existing Antoine catalogue.
import {prepareDirectionalCandidatesV4} from './directional-candidates.mjs';
import {createObserver} from '../r32n/navigation-observation.mjs';
import {priority,label} from './legacy/h6g3g6c45-manoeuvres.mjs';
import {expected} from '../../../supplement/voice/catalogue.mjs';
import {FIELD_CUE_POLICY} from '../../../native-activity/r38/cued-audio-guide.mjs';
import {forward} from '../../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const catalog=new Map(expected.map(x=>[x.text,x.id]));
const flags={simulationOnly:true,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null,terrainValidated:false};
const emptyIndex=()=>({graph:{routingAuthorized:false,routeGuidanceActive:false},xy:new Map(),adj:new Map(),grid:new Map(),edges:[]});
const finite=Number.isFinite;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export async function replayDirections(options,frames,{explicitReplay=false}={}){
 if(!explicitReplay||!options?.item||!Array.isArray(frames)||frames.length>200000)return {status:'REPLAY-REFUSED',...flags};
 const item=structuredClone(options.item);
 const result=await prepareDirectionalCandidatesV4({...options,item});
 if(result.status!=='CANDIDATES-ONLY')return {status:result.status,...flags};
 const plan={events:result.candidates.filter(e=>e.type!=='rond_point').map(e=>({...e,km:e.startM/1000,endKm:e.endM/1000}))};
 const ob=createObserver(item,emptyIndex()),seen=new Set(),out=[];
 let last=null,streak=0,active=null,lastNow=-Infinity,suppressed=0;
 for(const f of frames){
  const n=f?.now,raw=f?.fix;
  let p=null,o=null;
  if(finite(n)&&n>lastNow){
   lastNow=n;o=ob.observe(raw,n);
   if(o.mode==='SUR-TRACE'&&o.gapM<=8&&raw.accuracy<=8&&raw.timestamp<=n&&n-raw.timestamp<=4000){
    try{p={xy:forward(raw.lat,raw.lon),t:raw.timestamp,a:raw.accuracy,progress:o.progressM}}catch{}
   }
  }
  let moving=false;
  if(p&&last){
   const dt=(p.t-last.t)/1000,travel=distance(p.xy,last.xy),delta=p.progress-last.progress;
   moving=dt>0&&dt<=4&&travel>=Math.max(8,p.a+last.a)&&travel/dt<=25&&delta>=5&&delta<=25*dt&&Math.abs(delta-travel)<=Math.max(6,p.a+last.a);
  }
  streak=moving?streak+1:0;last=p;
  if(active&&finite(n)&&active.until<=n)active=null;
  if(!p||streak<2){
   if(active?.kind==='direction'){active=null;out.push({kind:'cancel',at:n,reason:'POSITION-NON-CORROBOREE'})}
   suppressed++;continue;
  }
  const km=p.progress/1000,e=plan.events.find(e=>e.km>=km),d=e?(e.km-km)*1000:Infinity;
  // C45 uses 150 m / 25 m. Never request an imminent message < 8 m,
  // later positions never replay already passed turns.
  const allow=d>=8&&d<=150;
  const pri=priority(plan,{etat:'roule',km},seen,{enabled:allow,busy:!!active,active:active?.id});
  if(allow){
   // A persistent visual readout, independent of the two audible requests.
   out.push({kind:'display',id:e.id,at:n,distanceM:Math.round(d),symbol:e.side==='gauche'?'↰':'↱',text:'Simulation — '+label(e)});
  }
  if(pri.road){
   const clip=catalog.get(pri.road.text);
   if(!clip){suppressed++;continue}
   if(pri.preempt){out.push({kind:'cancel',at:n,reason:'PRIORITE-NAVIGATION',previous:active?.kind});active=null}
   seen.add(pri.road.id);
   // Intent only: no clip bytes decoded, no sound requested from hardware.
   out.push({kind:'direction',id:pri.road.id,at:n,distanceM:Math.round(d),clip,text:pri.road.text,bipMs:FIELD_CUE_POLICY.cueSeconds*1000,voiceDelayMs:FIELD_CUE_POLICY.voiceDelaySeconds*1000});
   active={kind:'direction',id:pri.road.id,until:n+3000};
  }else if(f.hydration===true&&!active&&!pri.hold){
   out.push({kind:'hydration',at:n,clip:'hydratation',bipMs:FIELD_CUE_POLICY.cueSeconds*1000,voiceDelayMs:FIELD_CUE_POLICY.voiceDelaySeconds*1000});
   active={kind:'hydration',id:'hydratation',until:n+3000};
  }
 }
 return {status:'REPLAY-ONLY',candidateCount:plan.events.length,excludedRoundabouts:result.candidates.length-plan.events.length,frames:frames.length,suppressed,events:out,...flags};
}
