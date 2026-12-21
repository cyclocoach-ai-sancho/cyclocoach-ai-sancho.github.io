// R31D — passive same-way continuity; never a map-match certificate.
import {historyPolicy,matchHistoricalSample,buildHistoryIndex,projectSourceWay} from './historical-practicability-v1.mjs';
import {compareGraphSample} from './paired-graph-coverage-v1.mjs';
import {buildSourceRoadGraph} from '../coach-route-choice/policy-v4/source-graph-v4.mjs';
import {PROFILE as V4} from '../coach-route-choice/policy-v4/road-policy-v4.mjs';
const P=historyPolicy,cos=Math.cos(P.maxHeadingDeg*Math.PI/180);
export const ambiguityPolicy=Object.freeze({maxRunM:60,gapAdvantageM:3,headingAdvantageDeg:15,angularSpreadDeg:20,maxCandidates:256});
const ck=(b,m)=>{if(!b)throw Error(m)},edgeKey=(w,a,b)=>a+':'+b+':'+w,xy=p=>p[0]+','+p[1];
const guards=()=>({roadIdentityProven:false,surfaceProvenByFit:false,accessProven:false,automaticInclusionAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
function getCandidates(index,sample,graph){
 const {a,b}=sample,len=Math.hypot(b[0]-a[0],b[1]-a[1]);ck(len>0&&len<=P.maxStepM+1e-6,'SAMPLE');
 const p=[(a[0]+b[0])/2,(a[1]+b[1])/2],ux=(b[0]-a[0])/len,uy=(b[1]-a[1])/len,list=[];
 for(const e of index.grid.get(Math.floor(p[0]/P.cellM)+','+Math.floor(p[1]/P.cellM))??[]){
  if(graph&&!e.v4)continue;const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((p[0]-e.a[0])*dx+(p[1]-e.a[1])*dy)/(e.len*e.len))),gap=graph?Math.hypot(p[0]-e.a[0]-t*dx,p[1]-e.a[1]-t*dy):Math.hypot(p[0]-(e.a[0]+t*dx),p[1]-(e.a[1]+t*dy));
  if(gap>P.toleranceM)continue;
  const dot=(ux*dx+uy*dy)/e.len;if(Math.abs(dot)<cos)continue;
  const direction=dot>0,allowed=graph?!!(e.v4&(direction?1:2)):e.allowedDirection==='both'||e.allowedDirection===(direction?'forward':'reverse');
  // Raw observations use only the oriented endpoints of one source way, not turn topology.
  const from=graph?e.fromId:xy(e.a),to=graph?e.toId:xy(e.b);
  list.push({way:e.wayId,from:direction?from:to,to:direction?to:from,allowed,conflict:e.conflict,gap,angle:Math.acos(Math.min(1,Math.max(-1,Math.abs(dot))))*180/Math.PI,heading:Math.atan2(direction?dy:-dy,direction?dx:-dx)*180/Math.PI});
 }
 return list;
}
const isUnique=s=>s==='UNIQUE-SOURCE-CHAIN'||s==='UNIQUE-CANDIDATE-CHAIN';
export function observeAmbiguity(index,sample,{graph=false}={}){
 const baseline=graph?compareGraphSample(index,sample):matchHistoricalSample(index,sample),status=graph?baseline.v4:baseline.status;
 if(status!=='AMBIGUOUS'&&!isUnique(status))return {status,lengthM:baseline.lengthM,candidates:[],category:null};
 const candidates=getCandidates(index,sample,graph),ways=new Set(candidates.map(x=>x.way));
 let category=null;
 if(status==='AMBIGUOUS'){
  const eligible=candidates.filter(x=>x.allowed);
  const spread=eligible.some((x,i)=>eligible.slice(i+1).some(y=>{const d=Math.abs(x.heading-y.heading);return Math.min(d,360-d)>=ambiguityPolicy.angularSpreadDeg}));
  category=candidates.length>ambiguityPolicy.maxCandidates?'TOO-MANY':candidates.some(x=>x.conflict)?'CONFLICT':ways.size<=1?'SAME-WAY-COMPLEX':eligible.length===0?'NO-DIRECTION':spread?'MULTIWAY-ANGULAR':'MULTIWAY-CLOSE-HEADING';
 }
 return {status,lengthM:baseline.lengthM,candidates,category};
}
export function createV4AmbiguityIndex(source){
 const g=buildSourceRoadGraph(source,{profile:V4}),arcs=new Map(g.edges.map(e=>[edgeKey(e.wayId,e.from,e.to),e])),rows=[];
 for(const w of source.ways)for(let i=1;i<w.nodes.length;i++){
  const a=w.nodes[i-1],b=w.nodes[i],p=g.nodes.get(a),q=g.nodes.get(b);if(!p||!q)continue;
  const rec=[...projectSourceWay({properties:{osm_id:w.id,all_tags:w.tags},geometry:{type:'LineString',coordinates:[[p.lon,p.lat],[q.lon,q.lat]]}},source.dataset)][0];if(!rec)continue;
  const mask=(arcs.has(edgeKey(w.id,a,b))?1:0)|(arcs.has(edgeKey(w.id,b,a))?2:0);
  rows.push({...rec,fromId:a,toId:b,v3:0,v4:mask});
 }
 return {index:buildHistoryIndex(rows),arcs:g.edges.length,covers:(lat,lon)=>source.boxes.some(([s,w,n,e])=>lat>=s&&lat<=n&&lon>=w&&lon<=e),
  transition:(a,b)=>{const x=arcs.get(edgeKey(a.way,a.from,a.to)),y=arcs.get(edgeKey(b.way,b.from,b.to));return !!x&&!!y&&g.transition(x,y)},...guards()};
}
function good(row,way){return row.candidates.filter(x=>x.way===way&&x.allowed&&!x.conflict)}
function same(a,b){return a.way===b.way&&a.from===b.from&&a.to===b.to}
function linked(a,b,transition){return same(a,b)||(a.way===b.way&&a.to===b.from&&(!transition||transition(a,b)))}
// The graph-only extension verifies all adjacent transitions through the bounded
// run. Forward/backward viability must leave exactly one way at each sample.
// It does not infer a turn from source-only or coordinate coincidence.
function uniqueCrossWay(run,left,right,a,b,transition){
 const layers=[good(left,a),...run.map(r=>r.candidates.filter(x=>x.allowed&&!x.conflict)),good(right,b)];
 const link=(x,y)=>same(x,y)||x.to===y.from&&transition(x,y);
 const forward=[layers[0]];
 for(let i=1;i<layers.length;i++){forward[i]=layers[i].filter(y=>forward[i-1].some(x=>link(x,y)));if(!forward[i].length)return null}
 let viable=forward.at(-1);const ways=Array(layers.length);ways[ways.length-1]=b;
 for(let i=forward.length-2;i>=0;i--){
  viable=forward[i].filter(x=>viable.some(y=>link(x,y)));
  const unique=new Set(viable.map(x=>x.way));if(!viable.length||unique.size!==1)return null;ways[i]=[...unique][0]
 }
 return ways.slice(1,-1);
}
function anchor(row){
 if(!row||!isUnique(row.status)||!row.candidates.length||row.candidates.some(x=>x.conflict))return null;
 const ways=new Set(row.candidates.filter(x=>x.allowed).map(x=>x.way));return ways.size===1?[...ways][0]:null;
}
function margin(row,way){
 const a=good(row,way),b=row.candidates.filter(x=>x.way!==way&&x.allowed&&!x.conflict);
 return b.length>0&&Math.min(...b.map(x=>x.gap))-Math.min(...a.map(x=>x.gap))>=ambiguityPolicy.gapAdvantageM&&Math.min(...b.map(x=>x.angle))-Math.min(...a.map(x=>x.angle))>=ambiguityPolicy.headingAdvantageDeg;
}
// Only a run bounded on both sides by strict anchors of the same single way
// can receive a suggestion. The candidate must form a continuous directed
// chain over every sample; no bridge across missing data or gaps. Graph-only
// distinct anchors require a single surviving way per sample and valid transitions.
// Optional local-only run observer: exposes the proposed way sequence for relative
// validation, not a certified identity. The aggregate return stays unchanged.
export function resolveAmbiguousRuns(observations,{transition=null,onRun=null}={}){
 ck(onRun===null||typeof onRun==='function','RUN-OBSERVER');
 const out={baselineAmbiguousM:0,suggestedM:0,unresolvedM:0,suggestedRuns:0,unresolvedRuns:0,byCategory:{},byOutcome:{},joint:{},...guards()},add=(o,k,d)=>o[k]=(o[k]??0)+d;
 for(let i=0;i<observations.length;){
  if(observations[i]?.status!=='AMBIGUOUS'){i++;continue}
  let j=i,d=0;while(j<observations.length&&observations[j]?.status==='AMBIGUOUS'){d+=observations[j].lengthM;j++}
  const run=observations.slice(i,j),left=observations[i-1],right=observations[j],a=anchor(left),b=anchor(right);
  let outcome='CONTINUITY-CANDIDATE',suggestedWays=null;
  if(d>ambiguityPolicy.maxRunM)outcome='RUN-TOO-LONG';
  else if(run.some(r=>['CONFLICT','TOO-MANY','SAME-WAY-COMPLEX'].includes(r.category)))outcome='SOURCE-OR-CHAIN-CONFLICT';
  else if(a===null||b===null)outcome='ANCHOR-MISSING';
  else if(a!==b){suggestedWays=transition?uniqueCrossWay(run,left,right,a,b,transition):null;outcome=suggestedWays?'CONTINUITY-GRAPH-TRANSITIONS':'ANCHORS-DIFFER'}
  else {
   let frontier=good(left,a);
   for(const r of [...run,right]){
    const next=good(r,a);frontier=next.filter(y=>frontier.some(x=>linked(x,y,transition)));if(!frontier.length){outcome='NO-CONTINUOUS-DIRECTED-CHAIN';break}
   }
   if(outcome==='CONTINUITY-CANDIDATE'&&run.every(r=>margin(r,a)))outcome='CONTINUITY-AND-CAP-DISTANCE';
  }
  const suggested=outcome.startsWith('CONTINUITY-');
  if(suggested&&suggestedWays===null&&onRun)suggestedWays=run.map(()=>a);
  if(onRun)onRun({start:i,end:j,outcome,suggestedWays:suggested?suggestedWays:null,roadIdentityProven:false,navigationAuthorized:false,activationAuthorized:false});
  out.baselineAmbiguousM+=d;out[suggested?'suggestedM':'unresolvedM']+=d;out[suggested?'suggestedRuns':'unresolvedRuns']++;
  add(out.byOutcome,outcome,d);for(const r of run){add(out.byCategory,r.category,r.lengthM);add(out.joint,r.category+'|'+outcome,r.lengthM)}
  i=j;
 }
 return out;
}
