// R29J: compare historical source-segment evidence on baseline and R29G shadow.
// A retained segment is not a validated transition or proof of a historical road.
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const int=x=>Number.isSafeInteger(x)&&x>0,pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const dirKey=e=>e.from+':'+e.to+':'+e.wayId;
const physical=e=>e.wayId+':'+Math.min(e.from,e.to)+':'+Math.max(e.from,e.to);
const norm=p=>p.map(x=>Math.round(x*1000)).join(',');
const segment=(way,a,b)=>way+':'+[norm(a),norm(b)].sort().join(':');
const angle=Math.cos(Math.PI/4),guard=()=>({roadIdentityProven:false,surfaceProvenByFit:false,accessProven:false,transitionProven:false,networkCompletenessProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
function parseKey(s,dataset){
 ck(typeof s==='string'&&s.startsWith(dataset+':'),'SOURCE-KEY');
 const tokens=s.slice(dataset.length+1).split(':');ck(tokens.length===3&&/^\d+$/.test(tokens[0]),'SOURCE-KEY');
 const id=Number(tokens[0]),ends=tokens.slice(1).map(t=>t.split(',').map(x=>x.trim()?Number(x):NaN));
 ck(int(id)&&ends.every(pt)&&Math.hypot(ends[0][0]-ends[1][0],ends[0][1]-ends[1][1])>=1,'SOURCE-KEY');
 return segment(id,...ends)
}
export function createHistoryTurnGain(baseline,pilot){
 const dataset=baseline?.dataset;
 ck(/^osm-[a-f0-9]{64}$/.test(dataset??'')&&baseline.routingAuthorized===false&&baseline.routeGuidanceActive===false&&baseline.nodes instanceof Map&&Array.isArray(baseline.edges)&&pilot?.summary?.schema==='R29G-turn-source-pilot-v1'&&pilot.summary.sourceDataset===dataset&&pilot.summary.activationAuthorized===false&&pilot.summary.routingAuthorized===false&&Array.isArray(pilot.remainingEdges),'GRAPH-REVISION');
 const old=new Set(baseline.edges.map(dirKey)),accepted=new Map(),index=new Map();
 for(const e of pilot.remainingEdges){
  ck([e.from,e.to,e.wayId].every(int)&&!accepted.has(dirKey(e)),'EDGE');
  const x=baseline.nodes.get(e.from),y=baseline.nodes.get(e.to);ck(x&&y,'NODE');const a=forward(x.lat,x.lon),b=forward(y.lat,y.lon),len=Math.hypot(b[0]-a[0],b[1]-a[1]);ck(len>0,'EDGE-LENGTH');
  const k=segment(e.wayId,a,b),entry={edgeKey:dirKey(e),physical:physical(e),a,b,len,baseline:old.has(dirKey(e))},list=index.get(k)??[];
  list.push(entry);index.set(k,list);accepted.set(dirKey(e),entry);
 }
 ck([...old].every(k=>accepted.has(k)),'BASELINE-LOSS');
 function classify(sample,match){
  const lengthM=Math.hypot(sample.b[0]-sample.a[0],sample.b[1]-sample.a[1]);ck(pt(sample.a)&&pt(sample.b)&&lengthM>0&&lengthM<=12+1e-6&&Math.abs(lengthM-match.lengthM)<1e-6&&match.roadIdentityProven===false&&match.automaticInclusionAuthorized===false,'SAMPLE');
  const result=status=>({status,lengthM,...guard()});
  if(match.status!=='UNIQUE-SOURCE-CHAIN'){
   ck(['AMBIGUOUS','NO-SOURCE-CANDIDATE','HEADING-UNCERTAIN'].includes(match.status),'MATCH-STATUS');return result(match.status)
  }
  if(match.candidateType==='UNKNOWN-ORDINARY-SURFACE')return result('UNKNOWN-SURFACE-STAYS-EXCLUDED');
  if(['EXCLUSION-REMAINS','EXPLICIT-OR-UNRESOLVED-DIRECTION'].includes(match.candidateType))return result('SOURCE-EXCLUSION-STAYS');
  ck(match.candidateType==='TAG-CANDIDATE','MATCH-CANDIDATE');
  const o=match.segmentObservation;if(!o)return result('NO-EXACT-SEGMENT');
  ck(o.dataset===dataset&&o.candidateType===match.candidateType&&o.tagReason===match.tagReason&&o.highway===match.highway&&o.surface===match.surface,'OBSERVATION-REVISION');
  const found=index.get(parseKey(o.segmentKey,dataset))??[];
  if(!found.length)return result('EXACT-SEGMENT-NOT-RETAINED');
  if(new Set(found.map(e=>e.physical)).size!==1)return result('GRAPH-IDENTITY-AMBIGUOUS');
  const ux=(sample.b[0]-sample.a[0])/lengthM,uy=(sample.b[1]-sample.a[1])/lengthM,aligned=found.filter(e=>(ux*(e.b[0]-e.a[0])+uy*(e.b[1]-e.a[1]))/e.len>=angle);
  if(aligned.length!==1)return result(aligned.length?'GRAPH-IDENTITY-AMBIGUOUS':'GRAPH-DIRECTION-ABSENT');
  return result(aligned[0].baseline?'BASELINE-AND-PILOT':'PILOT-ONLY')
 }
 return {classify,summary:{dataset,baselineDirectedEdges:old.size,pilotDirectedEdges:accepted.size,recoveredDirectedEdges:accepted.size-old.size,...guard()}}
}
