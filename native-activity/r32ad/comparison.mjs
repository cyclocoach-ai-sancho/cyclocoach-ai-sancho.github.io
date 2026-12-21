// Independent denominators; descriptive proximity is not proof of following
// a route or equivalence of altitude datums. No live guidance or targets.
import {forward} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {analyzeNativeAltitude,nativeRollingStep} from '../r32v/altitude-native.mjs';
import {verifyJournal} from '../r32r/journal.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},active=s=>ck(!s?.aborted,'INTERROMPU'),cell=50,radius=18;
function index(item,signal){
 // Never bridge segments or interpolate across a sparse edge. Outside the
 // supported Lambert domain or geometry budget -> explicitly not compared.
 if(item?.segments?.length!==1)return null;
 const map=new Map();let total=0,budget=0;
 try{const pts=item.segments[0].map(p=>forward(p.lat,p.lon));
  for(let i=1;i<pts.length;i++){active(signal);const [x,y]=pts[i-1],[u,v]=pts[i],dx=u-x,dy=v-y,len=Math.hypot(dx,dy);if(len<.001)continue;if(len>250)return null;
   const edge={x,y,dx,dy,len,at:total};total+=len;
   for(let a=Math.floor((Math.min(x,u)-radius)/cell);a<=Math.floor((Math.max(x,u)+radius)/cell);a++)for(let b=Math.floor((Math.min(y,v)-radius)/cell);b<=Math.floor((Math.max(y,v)+radius)/cell);b++){
    if(++budget>2_000_000)return null;const k=a+','+b;if(!map.has(k))map.set(k,[]);map.get(k).push(edge)
   }
  }
 }catch(e){active(signal);return null}
 return total>0?{map,total}:null
}
function near(idx,g){
 let p;try{p=forward(g.lat,g.lon)}catch{return null}
 const [x,y]=p,edges=idx.map.get(Math.floor(x/cell)+','+Math.floor(y/cell))??[];if(edges.length>500)return null;
 const candidates=[];
 for(const e of edges){const t=Math.max(0,Math.min(1,((x-e.x)*e.dx+(y-e.y)*e.dy)/(e.len*e.len))),d=Math.hypot(x-e.x-t*e.dx,y-e.y-t*e.dy);if(d<=radius)candidates.push({d,s:e.at+t*e.len,e,p})}
 if(!candidates.length)return {outside:true};candidates.sort((a,b)=>a.d-b.d);const first=candidates[0];
 // Nearby parallel branches/self intersections cannot be disambiguated
 // when the progress locations differ and both are within GPS uncertainty.
 if(candidates.some(c=>c.d<=first.d+2*g.accuracyM&&Math.abs(c.s-first.s)>25))return null;
 return first
}
function candidate(idx,step){
 const a=step.a.gps,b=step.b.gps;if(!idx||a.accuracyM>8||b.accuracyM>8||step.dx<=a.accuracyM+b.accuracyM)return {kind:'unknown'};
 const p=near(idx,a),q=near(idx,b);if(!p||!q)return {kind:'unknown'};
 if(p.outside&&q.outside)return {kind:'outside'};if(p.outside||q.outside)return {kind:'unknown'};
 const ds=q.s-p.s,dx=q.p[0]-p.p[0],dy=q.p[1]-p.p[1],norm=Math.hypot(dx,dy);
 const alignment=e=>(dx*e.dx+dy*e.dy)/(norm*e.len);
 if(!(ds>0&&Math.abs(ds-step.dx)<=Math.max(4,a.accuracyM+b.accuracyM)&&alignment(p.e)>=.5&&alignment(q.e)>=.5))return {kind:'unknown'};
 return {kind:'matched',from:p.s,to:q.s}
}
function union(intervals){
 intervals.sort((a,b)=>a[0]-b[0]);let end=0,sum=0;
 for(const [a,b] of intervals){sum+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b)}return sum
}
export async function compareDeviceActivity(bank,id,options={}){
 ck(options.explicit===true&&bank?.deviceBankOnly===true,'COMPARISON-CONSENTEMENT');const context=await bank.context(id,options);if(context===null)return null;ck(context.actualActivityCreated&&context.status==='STOPPED','ACTIVITY-NOT-SAVED');const saved=await bank.store.read(id),v=await verifyJournal(saved.header,saved.rows);ck(v.header.status==='STOPPED'&&v.header.provenance==='DEVICE'&&v.header.id===id&&v.header.head===context.sourceHead&&v.rows[0].digest===context.binding.expectedStartDigest,'ACTIVITY-START-CONFLICT');
 const {signal}=options,native=await analyzeNativeAltitude(v.header,v.rows,{signal}),idx=index(context.selectedGeometry,signal);
 const groups={matched:{metres:0,ms:0},outside:{metres:0,ms:0},unknown:{metres:0,ms:0}},intervals=[];let last=null;
 for(const {event} of v.rows){active(signal);const step=nativeRollingStep(last,event);last=event;if(!step)continue;
  const c=candidate(idx,step),g=groups[c.kind];g.metres+=step.dx;g.ms+=step.dt;if(c.kind==='matched')intervals.push([c.from,c.to])
 }
 const observed=native.observedRollingDistanceM,checked=Object.values(groups).reduce((n,g)=>n+g.metres,0);
 ck(Math.abs((observed??0)-checked)<1e-6&&Object.values(groups).reduce((n,g)=>n+g.ms,0)===native.observedRollingMs,'COMPARISON-DENOMINATOR');
 const planned=context.plannedProfile??context.originalProfile;
 return {schema:'CCAI-route-device-comparison-r32ad-v1',deviceBankOnly:true,activityId:v.header.id,sourceHead:v.header.head,contextDigest:context.binding.contextDigest,selectedId:context.selectedId,mode:context.mode,selectionReplayed:context.selectionReplayed,terrainStatus:context.terrainStatus,
  planned:{profile:planned,source:context.plannedProfile?'REPLAYED-PROFILE':'ORIGINAL-ONLY-MNT-NOT-REOPENED',distanceM:planned.distanceM,ascentM:planned.ascentM},observed:native,
  geometry:{status:idx?'DESCRIPTIVE-PROXIMITY':'GEOMETRY-NOT-COMPARABLE',plannedDistanceLambertM:idx?.total??null,observedRollingDistanceM:observed,groups,unknownMotionMs:native.unknownMotionMs,distinctProximityIntervalsM:idx?union(intervals):null,matchedFractionOfObservedRolling:observed?groups.matched.metres/observed:null,completionRate:null,routeIdentityProven:false},
  bands: native.groups.map(g=>({id:g.id,label:g.label,plannedFraction:planned.bands?.[g.id]?.fraction??null,observedRollingFraction:g.fractionOfObservedRolling,observedDistanceM:g.candidateDistanceM,heart:g.heart,cadence:g.cadence,speedCandidateKmh:g.speedCandidateKmh,identicalPortionsProven:false})),
  samePortionComparison:false,plannedAndObservedAltitudeMerged:false,trainingAssessment:context.mode==='FREE-GPX'?'NOT-APPLICABLE':'NOT-EVALUATED',activityCountIncrement:0,reportReplaced:false,gradeQualified:false,activationAuthorized:false,navigationAuthorized:false,trainingValidated:false,cadenceTarget:null}
}
