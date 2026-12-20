// Rebuild source candidate graph from new raw ways, NOT by relabelling old v3 packs.
// Non-active private candidate, original PBF extraction and completeness checked externally.
import {qualify as qualifyV3,nodeSafe as nodeSafeV3,PROFILE as V3} from '../legacy/policy.mjs';
import {qualifyRoadV4,nodeSafeV4,PROFILE as V4} from './road-policy-v4.mjs';
import {segmentCovered,validBox} from '../legacy/package.mjs';
import {compileTurns} from '../../coach-route-road-review/turn-policy-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const int=x=>Number.isSafeInteger(x)&&x>0,tagOK=t=>t&&typeof t==='object'&&!Array.isArray(t)&&Object.values(t).every(x=>typeof x==='string');
const key=e=>e.from+':'+e.to+':'+e.wayId;
const supported=new Set(['no_left_turn','no_right_turn','no_straight_on','no_u_turn','only_left_turn','only_right_turn','only_straight_on','only_u_turn']);
const guard=()=>({sourceClosureProven:false,networkCompletenessProven:false,routingAuthorized:false,routeGuidanceActive:false,navigationAuthorized:false,activationAuthorized:false});
const restriction=r=>r.tags.type?.startsWith('restriction')||Object.keys(r.tags).some(k=>k.startsWith('restriction'));
function rawAdj(w,via,incoming,d){
 if(!w||!d||w.nodes.filter(n=>n===via).length!==1)return [];
 const i=w.nodes.indexOf(via),a=w.nodes[i-1],b=w.nodes[i+1],out=[];
 if(d==='both'||d==='forward'){const other=incoming?a:b;if(int(other)&&other!==via)out.push(incoming?{from:other,to:via,wayId:w.id}:{from:via,to:other,wayId:w.id})}
 if(d==='both'||d==='reverse'){const other=incoming?b:a;if(int(other)&&other!==via)out.push(incoming?{from:other,to:via,wayId:w.id}:{from:via,to:other,wayId:w.id})}
 return out
}
export function buildSourceRoadGraph(source,{profile=V4}={}){
 ck([V3,V4].includes(profile)&&/^osm-[a-f0-9]{64}$/.test(source?.dataset??'')&&typeof source.snapshot==='string'&&Array.isArray(source.boxes)&&source.boxes.length&&source.boxes.every(validBox)&&Array.isArray(source.nodes)&&Array.isArray(source.ways)&&Array.isArray(source.relations),'SOURCE');
 const nodes=new Map(),ways=new Map(),relations=new Map(),directions=new Map(),rejected=Object.create(null),restricted=new Set();
 const reject=k=>{rejected[k]=(rejected[k]??0)+1};
 for(const n of source.nodes){ck(n.type==='node'&&int(n.id)&&!nodes.has(n.id)&&Number.isFinite(n.lat)&&Number.isFinite(n.lon)&&Math.abs(n.lat)<=90&&Math.abs(n.lon)<=180&&tagOK(n.tags),'SOURCE-NODE');nodes.set(n.id,n)}
 for(const w of source.ways){ck(w.type==='way'&&int(w.id)&&!ways.has(w.id)&&tagOK(w.tags)&&Array.isArray(w.nodes)&&w.nodes.length>=2&&w.nodes.every(int),'SOURCE-WAY');ways.set(w.id,w)}
 for(const r of source.relations){ck(r.type==='relation'&&int(r.id)&&!relations.has(r.id)&&tagOK(r.tags)&&restriction(r)&&Array.isArray(r.members)&&r.members.every(m=>int(m.ref)&&['node','way','relation'].includes(m.type)&&typeof m.role==='string'),'SOURCE-RELATION');ck(!r.members.some(m=>m.type==='relation'),'RESTRICTION-IMBRIQUEE');const members=r.members.filter(m=>m.type==='way');ck(members.length>0&&members.some(m=>ways.has(m.ref)),'RELATION-UNBOUND');for(const m of members)restricted.add(m.ref);relations.set(r.id,r)}
 const qualify=t=>profile===V3?(()=>{const [reason,direction]=qualifyV3(t);return {reason,direction,preference:null}})():qualifyRoadV4(t);const nodeSafe=profile===V3?nodeSafeV3:nodeSafeV4;
 const edges=[],edgeMap=new Map();
 function add(a,b,w,q){const e={from:a.id,to:b.id,wayId:w.id,qualification:q.reason,preference:q.preference,elevationGain:null};const k=key(e);if(edgeMap.has(k)){reject('duplicate-directed-edge');return}edgeMap.set(k,e);edges.push(e)}
 for(const w of ways.values()){
  const q=qualify(w.tags);directions.set(w.id,q.direction);if(!q.direction){reject(q.reason);continue}
  if(w.nodes.some(n=>!nodes.has(n))){reject('missing-way-node');continue}
  for(let i=1;i<w.nodes.length;i++){const a=nodes.get(w.nodes[i-1]),b=nodes.get(w.nodes[i]);
   if(a.id===b.id||a.lat===b.lat&&a.lon===b.lon){reject('degenerate');continue}
   if(!nodeSafe(a.tags)||!nodeSafe(b.tags)){reject('node-restriction');continue}
   if(!segmentCovered(a,b,source.boxes)){reject('zone-gap');continue}
   if(q.direction==='forward'||q.direction==='both')add(a,b,w,q);if(q.direction==='reverse'||q.direction==='both')add(b,a,w,q)
  }
 }
 const conservative=edges.filter(e=>!restricted.has(e.wayId)),confirmed=[],pairs=[],blocked=new Set(),reasons=Object.create(null);
 function deny(r,reason){for(const m of r.members)if(m.type==='way')blocked.add(m.ref);reasons[reason]=(reasons[reason]??0)+1}
 for(const r of relations.values()){
  const t=r.tags,m=r.members,k=t.restriction,from=m.filter(x=>x.type==='way'&&x.role==='from'),to=m.filter(x=>x.type==='way'&&x.role==='to'),via=m.filter(x=>x.type==='node'&&x.role==='via');
  if(t.type!=='restriction'||Object.keys(t).some(k=>!['type','restriction'].includes(k))||!supported.has(k)||m.length!==3||from.length!==1||to.length!==1||via.length!==1){deny(r,'COMPLEX-OR-UNSUPPORTED');continue}
  const a=rawAdj(ways.get(from[0].ref),via[0].ref,true,directions.get(from[0].ref)),b=rawAdj(ways.get(to[0].ref),via[0].ref,false,directions.get(to[0].ref));
  if(a.length!==1||b.length!==1){deny(r,'RAW-ADJACENCY-NOT-UNIQUE-OR-MISSING');continue}
  const x=edgeMap.get(key(a[0])),y=edgeMap.get(key(b[0]));
  if(!x||!y){deny(r,'CANDIDATE-EDGE-MISSING');continue}
  if(k.endsWith('u_turn')!==(x.from===y.to)){deny(r,'TURN-SHAPE-CONFLICT');continue}confirmed.push(r);pairs.push({x,y,only:k.startsWith('only_')})
 }
 const compiled=compileTurns({edges,...guard()},confirmed);ck(compiled.summary.compiled===confirmed.length&&compiled.summary.unresolved===0,'COMPILER-DIVERGENCE');
 const remaining=compiled.remainingEdges.filter(e=>!blocked.has(e.wayId)),allowed=new Map(remaining.map(e=>[key(e),e]));ck(conservative.every(e=>allowed.has(key(e))),'CONSERVATIVE-EDGE-LOST');
 function transition(a,b){if(!a||!b)return false;const x=allowed.get(key(a)),y=allowed.get(key(b));return !!x&&!!y&&compiled.transition(x,y)}
 const outgoing=new Map();for(const e of remaining){const a=outgoing.get(e.from)??[];a.push(e);outgoing.set(e.from,a)}
 let constraintChecks=0;for(const {x,y,only} of pairs){if(!allowed.has(key(x)))continue;for(const z of outgoing.get(x.to)??[])if(only?key(z)!==key(y):key(z)===key(y)){ck(!transition(x,z),'RESTRICTION-BYPASS');constraintChecks++}}
 return {profile,sourceDataset:source.dataset,nodes,edges:remaining,transition,summary:{schema:'R29M-source-candidate-v4-v1',profile,dataset:source.dataset,rawWays:ways.size,rawNodes:nodes.size,relations:relations.size,compiled:confirmed.length,unresolved:relations.size-confirmed.length,unresolvedReasons:reasons,constraintChecks,rejected,conservativeDirectedEdges:conservative.length,shadowDirectedEdges:edges.length,directedEdges:remaining.length,...guard()},...guard()}
}
