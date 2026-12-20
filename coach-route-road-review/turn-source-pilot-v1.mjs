// Offline shadow graph: no user routing, no changes to legacy buildCandidateGraph.
import {buildCandidateGraph} from '../coach-route-choice/legacy/package.mjs';
import {qualify} from '../coach-route-choice/legacy/policy.mjs';
import {compileTurns} from './turn-policy-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const key=e=>e.from+':'+e.to+':'+e.wayId;
const int=x=>Number.isSafeInteger(x)&&x>0;
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x!==null&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const same=(a,b)=>canonical(a)===canonical(b);
const supported=new Set(['no_left_turn','no_right_turn','no_straight_on','no_u_turn','only_left_turn','only_right_turn','only_straight_on','only_u_turn']);
const restriction=r=>r.tags?.type?.startsWith('restriction')||Object.keys(r.tags??{}).some(k=>k.startsWith('restriction'));
function merge(map,x){ck(int(x.id),'IDENTIFIANT');if(map.has(x.id))ck(same(map.get(x.id),x),'SOURCE-CONFLIT');else map.set(x.id,x)}
function sourceAdj(w,via,incoming){
 if(!w||w.nodes.filter(n=>n===via).length!==1)return [];
 const [,d]=qualify(w.tags),i=w.nodes.indexOf(via),a=w.nodes[i-1],b=w.nodes[i+1],out=[];
 if(d==='both'||d==='forward'){const other=incoming?a:b;if(int(other)&&other!==via)out.push(incoming?{from:other,to:via,wayId:w.id}:{from:via,to:other,wayId:w.id})}
 if(d==='both'||d==='reverse'){const other=incoming?b:a;if(int(other)&&other!==via)out.push(incoming?{from:other,to:via,wayId:w.id}:{from:via,to:other,wayId:w.id})}
 return out;
}
export function auditTurnSource(packs,source){
 ck(Array.isArray(packs)&&packs.length&&/^osm-[a-f0-9]{64}$/.test(source?.dataset??'')&&Array.isArray(source.ways)&&Array.isArray(source.relations),'SOURCE');
 ck(packs.every(p=>p.dataset===source.dataset&&p.snapshot===source.snapshot),'SOURCE-REVISION');
 const ways=new Map(),rels=new Map(),rawWays=new Map(),rawRels=new Map();
 for(const p of packs)for(const e of p.elements){if(e.type==='way')merge(ways,e);else if(e.type==='relation'&&restriction(e))merge(rels,e)}
 for(const w of source.ways){ck(w.type==='way'&&Array.isArray(w.nodes)&&w.nodes.every(int)&&w.nodes.length>=2,'SOURCE-WAY');merge(rawWays,w)}
 ck(rawWays.size===ways.size&&[...ways].every(([id,w])=>same(w,rawWays.get(id))),'SOURCE-WAYS-DIVERGENT');
 for(const r of source.relations){
  ck(r.type==='relation'&&restriction(r)&&Array.isArray(r.members)&&r.members.every(m=>int(m.ref)&&['node','way','relation'].includes(m.type)&&typeof m.role==='string'),'SOURCE-RELATION');
  ck(!r.members.some(m=>m.type==='relation'),'RESTRICTION-IMBRIQUEE');
  ck(r.members.some(m=>m.type==='way'&&ways.has(m.ref)),'RELATION-HORS-SELECTION');merge(rawRels,r)
 }
 ck(rels.size===rawRels.size&&[...rels].every(([id,r])=>same(r,rawRels.get(id))),'SOURCE-RESTRICTIONS-DIVERGENT');
 const baseline=buildCandidateGraph(packs),shadow=buildCandidateGraph(packs.map(p=>({...p,elements:p.elements.filter(e=>e.type!=='relation'||!restriction(e))})));
 const edges=new Map();for(const e of shadow.edges){ck(!edges.has(key(e)),'ARETE-DUPLIQUEE');edges.set(key(e),e)}
 const confirmed=[],blocked=new Set(),reasons=Object.create(null),pairs=[];
 const deny=(r,reason)=>{const ws=r.members.filter(m=>m.type==='way');ck(ws.length,'RESTRICTION-SANS-VOIE');for(const m of ws)blocked.add(m.ref);reasons[reason]=(reasons[reason]??0)+1};
 for(const r of rawRels.values()){
  const m=r.members,t=r.tags,k=t.restriction,from=m.filter(x=>x.type==='way'&&x.role==='from'),to=m.filter(x=>x.type==='way'&&x.role==='to'),via=m.filter(x=>x.type==='node'&&x.role==='via');
  if(t.type!=='restriction'||Object.keys(t).some(x=>!['type','restriction'].includes(x))||!supported.has(k)||m.length!==3||from.length!==1||to.length!==1||via.length!==1){deny(r,'COMPLEX-OR-UNSUPPORTED');continue}
  const a=sourceAdj(rawWays.get(from[0].ref),via[0].ref,true),b=sourceAdj(rawWays.get(to[0].ref),via[0].ref,false);
  // A raw source adjacency must be unique BEFORE zone and node filters, not only after.
  if(a.length!==1||b.length!==1){deny(r,'RAW-ADJACENCY-NOT-UNIQUE-OR-MISSING');continue}
  const x=edges.get(key(a[0])),y=edges.get(key(b[0]));
  if(!x||!y){deny(r,'CANDIDATE-EDGE-MISSING');continue}
  if(k.endsWith('u_turn')!==(x.from===y.to)){deny(r,'TURN-SHAPE-CONFLICT');continue}
  confirmed.push(r);pairs.push({x,y,only:k.startsWith('only_')})
 }
 const compiled=compileTurns(shadow,confirmed);
 ck(compiled.summary.compiled===confirmed.length&&compiled.summary.unresolved===0,'COMPILER-DIVERGENCE');
 const remaining=compiled.remainingEdges.filter(e=>!blocked.has(e.wayId)),allowed=new Map(remaining.map(e=>[key(e),e]));
 const transition=(previous,next)=>{
  if(!previous||!next)return false;const a=allowed.get(key(previous)),b=allowed.get(key(next));
  return !!a&&!!b&&compiled.transition(a,b)
 };
 const incoming=new Map(),outgoing=new Map();for(const e of remaining){for(const [map,id] of [[incoming,e.to],[outgoing,e.from]]){const list=map.get(id)??[];list.push(e);map.set(id,list)}}
 let deniedTransitions=0,permittedTransitions=0;for(const [id,ins] of incoming)for(const a of ins)for(const b of outgoing.get(id)??[]){if(transition(a,b))permittedTransitions++;else deniedTransitions++}
 // Every exact no/only constraint is checked against every surviving outgoing edge.
 let constraintChecks=0,blockedConfirmed=0;
 for(const {x,y,only} of pairs){
  if(!allowed.has(key(x))||!allowed.has(key(y)))blockedConfirmed++;
  if(!allowed.has(key(x)))continue;
  for(const z of outgoing.get(x.to)??[]){if(only?key(z)!==key(y):key(z)===key(y)){ck(!transition(x,z),'RESTRICTION-BYPASS');constraintChecks++}}
 }
 const base= new Set(baseline.edges.map(key));
 ck([...base].every(k=>allowed.has(k)),'BASELINE-EDGE-LOST');
 const recovered=remaining.filter(e=>!base.has(key(e)));
 const physical=es=>new Set(es.map(e=>e.wayId+':'+Math.min(e.from,e.to)+':'+Math.max(e.from,e.to))).size;
 return {remainingEdges:remaining,transition,summary:{schema:'R29G-turn-source-pilot-v1',sourceDataset:source.dataset,packWays:ways.size,restrictionRelations:rawRels.size,compiled:confirmed.length,unresolved:rawRels.size-confirmed.length,unresolvedReasons:reasons,blockedWays:blocked.size,blockedConfirmed,baselineDirectedEdges:baseline.edges.length,shadowDirectedEdges:shadow.edges.length,remainingDirectedEdges:remaining.length,recoveredDirectedEdges:recovered.length,recoveredPhysicalSegments:physical(recovered),permittedTransitions,deniedTransitions,constraintChecks,sourceClosureProven:false,networkCompletenessProven:false,roadIdentityProven:false,routeGuidanceActive:false,routingAuthorized:false,activationAuthorized:false}};
}
// Require a real retained incoming edge at every continuation; no implicit start bypass.
export function checkTurnContinuation(pilot,edges,incoming){
 if(!Array.isArray(edges)||!edges.length||!incoming)return false;let previous=incoming;
 for(const e of edges){if(!pilot.transition(previous,e))return false;previous=e}return true
}
