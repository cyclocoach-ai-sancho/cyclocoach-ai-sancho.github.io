// Experimental transition restrictions. Never consumed by active routing.
// Anything other than a simple, exact, unconditional via-node restriction fails closed.
const supported=new Set(['no_left_turn','no_right_turn','no_straight_on','no_u_turn','only_left_turn','only_right_turn','only_straight_on','only_u_turn']);
const edgeKey=e=>e.from+':'+e.to+':'+e.wayId;
const ck=(b,m)=>{if(!b)throw Error(m)};
export function compileTurns(graph,relations){
 ck(graph?.routingAuthorized===false&&graph.routeGuidanceActive===false&&Array.isArray(graph.edges)&&Array.isArray(relations)&&relations.length<=50000,'ENTREE');
 const incoming=new Map(),outgoing=new Map();const put=(m,k,e)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(e)};
 for(const e of graph.edges){put(incoming,e.to,e);put(outgoing,e.from,e)}
 const denied=new Map(),only=new Map(),blockedWays=new Set(),counts={compiled:0,unresolved:0},seen=new Set();
 const block=r=>{const ways=(r.members??[]).filter(m=>m.type==='way'&&Number.isSafeInteger(m.ref)&&m.ref>0);ck(ways.length>0,'RESTRICTION-SANS-VOIE');counts.unresolved++;for(const m of ways)blockedWays.add(m.ref)};
 for(const r of relations){ck(Number.isSafeInteger(r.id)&&!seen.has(r.id),'RELATION');seen.add(r.id);const t=r.tags??{},m=r.members??[],kind=t.restriction,from=m.filter(x=>x.role==='from'&&x.type==='way'),to=m.filter(x=>x.role==='to'&&x.type==='way'),via=m.filter(x=>x.role==='via'&&x.type==='node');
  if(m.some(x=>x.type==='relation'))throw Error('RESTRICTION-IMBRIQUEE');
  if(t.type!=='restriction'||Object.keys(t).some(k=>!['type','restriction'].includes(k))||!supported.has(kind)||m.length!==3||from.length!==1||to.length!==1||via.length!==1){block(r);continue}
  const a=(incoming.get(via[0].ref)??[]).filter(e=>e.wayId===from[0].ref),b=(outgoing.get(via[0].ref)??[]).filter(e=>e.wayId===to[0].ref);
  // Same-way U-turn only resolves when the exact reverse edge is uniquely identifiable.
  let pair=null;
  if(a.length===1&&b.length===1){const reversing=a[0].from===b[0].to;if((kind.endsWith('u_turn')&&reversing)||(!kind.endsWith('u_turn')&&!reversing))pair=[a[0],b[0]]}
  if(!pair){block(r);continue}
  const [x,y]=pair.map(edgeKey);put(kind.startsWith('only_')?only:denied,x,y);counts.compiled++;
 }
 function transition(previous,next){if(!previous||!next||previous.to!==next.from||blockedWays.has(previous.wayId)||blockedWays.has(next.wayId))return false;
  const a=edgeKey(previous),b=edgeKey(next),permitted=only.get(a);return !(denied.get(a)??[]).includes(b)&&(!permitted||permitted.every(x=>x===b))}
 const remainingEdges=graph.edges.filter(e=>!blockedWays.has(e.wayId));
 return {transition,remainingEdges,summary:{...counts,blockedWays:blockedWays.size,remainingDirectedEdges:remainingEdges.length,activationAuthorized:false,routingAuthorized:false,routeGuidanceActive:false}};
}
// A route starting with no incoming edge must not be used to circumvent a known turn.
// This is an offline fixture validator, not a navigation engine.
export function checkSequence(compiled,edges,{incomingEdge=null}={}){if(!Array.isArray(edges)||!edges.length||!incomingEdge)return false;const allowed=new Set(compiled.remainingEdges.map(edgeKey));let previous=incomingEdge;if(!allowed.has(edgeKey(previous)))return false;for(const e of edges){if(!allowed.has(edgeKey(e))||!compiled.transition(previous,e))return false;previous=e}return true}
