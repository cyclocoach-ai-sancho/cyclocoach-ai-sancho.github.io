// R29S — transient split of one explicitly selected admissible physical axis.
// No mutation of verified map packs or GPS/road-identity qualification.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const int=x=>Number.isSafeInteger(x)&&x>0,key=e=>e.from+':'+e.to+':'+e.wayId;
const point=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
const guard=()=>({gpsAssociationProven:false,actualDepartureKnown:false,offNetworkAccessProven:false,roadIdentityProven:false,networkCompletenessProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false,routeGuidanceActive:false});
function sphericalPoint(a,b,t){
 const rad=Math.PI/180,unit=p=>[Math.cos(p.lat*rad)*Math.cos(p.lon*rad),Math.cos(p.lat*rad)*Math.sin(p.lon*rad),Math.sin(p.lat*rad)];
 const arc=metres(a,b)/6371000;ck(arc>0&&arc<Math.PI-1e-8,'AXIS-LENGTH');const x=unit(a),y=unit(b),s=Math.sin(arc),u=Math.sin((1-t)*arc)/s,v=Math.sin(t*arc)/s,z=x.map((n,i)=>u*n+v*y[i]);
 return {lat:Math.atan2(z[2],Math.hypot(z[0],z[1]))/rad,lon:Math.atan2(z[1],z[0])/rad}
}
export function splitSelectedAxisV4(graph,axis,{signal}={}){
 ck(graph?.profile==='road-exclusion-v4'&&graph.summary?.schema==='R29M-source-candidate-v4-v1'&&graph.routingAuthorized===false&&graph.navigationAuthorized===false&&graph.activationAuthorized===false&&graph.routeGuidanceActive===false&&graph.transientProjection!==true&&graph.nodes instanceof Map&&Array.isArray(graph.edges)&&typeof graph.transition==='function','GRAPH');
 ck(axis&&[axis.from,axis.to,axis.wayId].every(int)&&axis.from!==axis.to&&Number.isFinite(axis.fraction)&&axis.fraction>=0&&axis.fraction<=1&&typeof axis.forward==='boolean'&&typeof axis.reverse==='boolean'&&(axis.forward||axis.reverse),'AXIS');
 if(signal?.aborted)throw Error('INTERRUPTED');
 const a=graph.nodes.get(axis.from),b=graph.nodes.get(axis.to);ck(point(a)&&point(b),'AXIS-NODES');
 const originals=new Set(),physical=[];for(const e of graph.edges){
  if(signal?.aborted)throw Error('INTERRUPTED');
  const k=key(e);ck(!originals.has(k),'DUPLICATE-EDGE');originals.add(k);
  if(e.from===axis.from&&e.to===axis.to||e.from===axis.to&&e.to===axis.from)physical.push(e)
 }
 ck(physical.length===(axis.forward?1:0)+(axis.reverse?1:0)&&physical.every(e=>e.wayId===axis.wayId)&&physical.some(e=>e.from===axis.from)===axis.forward&&physical.some(e=>e.from===axis.to)===axis.reverse,'AXIS-NOT-UNIQUE-OR-ADMITTED');
 const lengthM=metres(a,b);ck(lengthM>0,'AXIS-LENGTH');
 const meta={wayId:axis.wayId,from:axis.from,to:axis.to,fraction:axis.fraction,forward:axis.forward,reverse:axis.reverse,originalLengthM:lengthM,...guard()};
 // Millimetre-near endpoints use the existing exact node and disclose adjustment.
 if(axis.fraction*lengthM<=.001||(1-axis.fraction)*lengthM<=.001){
  const atStart=axis.fraction<=.5,n=atStart?a:b,departureNode=atStart?axis.from:axis.to;
  return {graph,departureNode,projection:{...meta,kind:'AXIS-ENDPOINT',position:{lat:n.lat,lon:n.lon},adjustmentM:Math.min(axis.fraction,1-axis.fraction)*lengthM,virtual:false}}
 }
 const position=sphericalPoint(a,b,axis.fraction),left=metres(a,position),right=metres(position,b);
 ck(left>0&&right>0&&Math.abs(left+right-lengthM)<=.001&&Math.abs(left-axis.fraction*lengthM)<=.001,'SPLIT-DISTANCE');
 let departureNode=0;for(const n of graph.nodes.keys()){if(signal?.aborted)throw Error('INTERRUPTED');ck(int(n),'NODE-ID');departureNode=Math.max(departureNode,n)}departureNode++;ck(int(departureNode),'VIRTUAL-ID-EXHAUSTED');
 const nodes=new Map(graph.nodes);nodes.set(departureNode,{type:'node',id:departureNode,...position,tags:{},virtual:true});
 const edges=[],mapped=new Map();
 function add(e,original){const k=key(e);ck(!mapped.has(k),'SPLIT-EDGE-CONFLICT');edges.push(e);mapped.set(k,{edge:e,original})}
 for(const e of graph.edges){
  if(signal?.aborted)throw Error('INTERRUPTED');
  if(!physical.includes(e)){add(e,e);continue}
  add({...e,to:departureNode,elevationGain:null},e);add({...e,from:departureNode,elevationGain:null},e)
 }
 function transition(a,b){
  if(!a||!b||a.to!==b.from)return false;
  const x=mapped.get(key(a)),y=mapped.get(key(b));if(!x||!y)return false;
  if(a.to===departureNode)return x.original===y.original&&x.edge.from===x.original.from&&y.edge.to===y.original.to&&x.edge.from!==y.edge.to;
  return graph.transition(x.original,y.original)
 }
 // Safeguard each original orientation and every pre-existing transition at
 // its real end vertices through the wrapper, without altering the map graph.
 for(const e of physical){const x={from:e.from,to:departureNode,wayId:e.wayId},y={from:departureNode,to:e.to,wayId:e.wayId};ck(transition(x,y)&&!transition(x,{from:departureNode,to:e.from,wayId:e.wayId}),'SPLIT-TRANSITION')}
 const projection={...meta,kind:'VIRTUAL-AXIS-POINT',position,virtual:true,virtualNodeId:departureNode,partFromM:left,partToM:right,adjustmentM:0};
 return {graph:{...graph,nodes,edges,transition,summary:{...graph.summary,directedEdges:edges.length,sourceDirectedEdges:graph.edges.length,transientProjection:true},transientProjection:true,...guard()},departureNode,projection}
}
