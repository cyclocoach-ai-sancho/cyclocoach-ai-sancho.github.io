import {analyze as cycles} from '../coach-map-departure-r27p2/cycle-catalog-v1.mjs';
import {controlPoint} from '../coach-map-departure-r27p2/view.mjs';
import {buildIndex,match} from '../coach-route-road-review/view.mjs';
import {reviewBatch} from '../coach-gpx-choice-r27q/context.mjs';
import {distance} from '../coach-weather-context/legacy/h6g3g1-routes.mjs';
import {inverse} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,edgeKey=(a,b)=>a<b?a+':'+b:b+':'+a;
const GAP=30;
export function resolveDeparture(index,p){
 if(!p||!finite(p.lat)||!finite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180)return {reason:'DEPART-ABSENT',node:null,gap:null};
 const nodes=new Set(index.edges.flatMap(e=>[e.from,e.to])),links=new Set(index.edges.map(e=>e.physical));let node=null,gap=Infinity;
 for(const id of nodes){const d=distance(p,index.graph.nodes.get(id));if(d<gap||d===gap&&id<node){node=id;gap=d}}
 if(node===null||gap>GAP)return {reason:'HORS-COUVERTURE',node:null,gap:finite(gap)?gap:null};
 if(p.mode==='control'&&p.nodeId!==node)return {reason:'DEPART-AMBIGU',node:null,gap};
 if(p.mode!=='control')for(const id of nodes)if(id!==node&&!links.has(edgeKey(node,id))&&distance(p,index.graph.nodes.get(id))<=Math.max(3,gap+3))return {reason:'DEPART-AMBIGU',node:null,gap};
 return {reason:'NOEUD-PROCHE',node,gap};
}
function fromCycle(index,c,root){
 const i=c.nodes.indexOf(root);ck(i>=0,'DEPART');const nodes=c.nodes.slice(i).concat(c.nodes.slice(0,i)),pts=[],physical=new Set();let km=0;
 for(let j=0;j<nodes.length;j++){const from=nodes[j],to=nodes[(j+1)%nodes.length],es=(index.adj.get(from)??[]).filter(e=>e.to===to);if(es.length!==1)return null;const e=es[0];ck(!physical.has(e.physical),'ARC');physical.add(e.physical);
  const a=index.graph.nodes.get(from),b=index.graph.nodes.get(to),d=distance(a,b),steps=Math.ceil(d/100);km+=d/1000;for(let k=0;k<steps;k++){const f=k/steps;pts.push({lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f,ele:null})}
 }pts.push({...pts[0]});ck(Math.abs(km-c.distanceKm)<1e-8,'DISTANCE');
 return {item:{type:'trace',segments:[pts]},graphKm:km,physical,source:'generated',exactGraphChain:true};
}
export function generateCandidates(index,dep,refs,{minKm=5,maxKm=100,maxGenerated=3}={}){
 if(dep.node===null)return {items:[],limited:false};
 ck(Number.isSafeInteger(maxGenerated)&&maxGenerated>=1&&maxGenerated<=3,'LOT');
 let list=[];const stats=cycles(index.graph,{root:dep.node,minKm,maxKm,onCycle:c=>{if(c.nodes.includes(dep.node)&&c.distanceKm>=minKm&&c.distanceKm<=maxKm)list.push(c)}});
 const target=refs.target,midKm=target?(target.minutesMin+target.minutesMax)/2*target.speedKmh/60:null;
 list.sort((a,b)=>midKm===null?b.distanceKm-a.distanceKm:Math.abs(a.distanceKm-midKm)-Math.abs(b.distanceKm-midKm));
 const lengths=new Map(index.edges.map(e=>[e.physical,e.len])),items=[];
 for(const c of list){if(items.length>=maxGenerated)break;const x=fromCycle(index,c,dep.node);if(!x)continue;
  if(items.every(y=>[...x.physical].filter(k=>y.physical.has(k)).reduce((s,k)=>s+lengths.get(k),0)/(Math.min(x.graphKm,y.graphKm)*1000)<=.7))items.push({...x,id:'G'+(items.length+1),name:'Boucle générée '+(items.length+1)})
 }
 return {items,limited:stats.limited};
}
function geometry(item,p){
 try{const pts=item.segments[0],a=pts[0],b=pts.at(-1),start=p?distance(a,p):null,closure=distance(a,b);return {startGap:start,closureGap:closure,sameDeparture:start!==null&&start<=GAP,closed:closure<=GAP}}catch{return {startGap:null,closureGap:null,sameDeparture:false,closed:false}}
}
const compare=(a,b)=>a.failed-b.failed||a.unknown-b.unknown||a.score-b.score;
const ties=(xs,best)=>best?xs.filter(r=>r.failed===best.failed&&r.unknown===best.unknown&&Math.abs(r.score-best.score)<1e-8).map(r=>r.id):[];
export function evaluate(index,generated,imported,refs,departure){
 ck(Array.isArray(generated)&&generated.length<=3&&Array.isArray(imported)&&imported.length<=12&&refs.activationAuthorized===false,'LOT');
 const all=[...generated,...imported.map(x=>({...x,source:'imported'}))],ids=new Set(),bySport=new Map(),profiles=new Map();
 for(const x of all){ck(typeof x.id==='string'&&!ids.has(x.id),'IDENTITE');ids.add(x.id)}
 for(const group of [generated,imported])if(group.length){const v=reviewBatch(group,refs);for(const p of v.profiles)profiles.set(p.id,p);for(const c of v.comparison?.results??[])bySport.set(c.id,c)}
 const ranked=[...bySport.values()].filter(r=>r.status!=='TRACE-REFUSEE').sort(compare),sorted=[...all].sort((a,b)=>{const ia=ranked.findIndex(x=>x.id===a.id),ib=ranked.findIndex(x=>x.id===b.id);return (ia<0?Infinity:ia)-(ib<0?Infinity:ib)||a.id.localeCompare(b.id)});
 const budget={samples:0,work:0},rows=[],departureCorroborated=resolveDeparture(index,departure).node!==null;
 for(const x of sorted){const profile=profiles.get(x.id),sport=bySport.get(x.id)??null,geo=geometry(x.item,departure),road=profile?.valid?match(index,x.item,budget):null;
  rows.push({id:x.id,source:x.source,profile,sport,road,...geo,roadCandidate:departureCorroborated&&profile?.valid===true&&geo.sameDeparture&&geo.closed&&road?.continuous===true&&!road.limited,exactGraphChain:x.source==='generated'&&x.exactGraphChain===true,graphKm:x.graphKm??null});
 }
 const roadById=new Map(rows.map(x=>[x.id,x])),comparable=ranked.filter(x=>roadById.get(x.id)?.roadCandidate),best=comparable[0]??null,top=ties(comparable,best),sports=ties(ranked,ranked[0]);
 // Neither a duration example nor a synthetic goal constitutes a complete training/road decision.
 const profileChoiceIds=best?.sportsValidated===true&&['EXEMPLE-CONTEXTE','FICTIF'].includes(refs.basis)?top:[];
 return {rows,rankedIds:ranked.map(x=>x.id),sportBestIds:sports,roadCandidateIds:comparable.map(x=>x.id),bestCandidateIds:top,profileChoiceIds,limited:rows.some(r=>r.road?.limited),trainingValidated:false,roadValidated:false,weatherChecked:false,navigationAuthorized:false,activationAuthorized:false};
}
export function run(graph,imported,refs,options={}){
 const index=buildIndex(graph),first=imported[0]?.item?.segments?.[0]?.[0],control=imported.length?null:controlPoint(graph,options);
 const departure=imported.length?first:control,dep=resolveDeparture(index,departure);
 const g=generateCandidates(index,dep,refs,options),v=evaluate(index,g.items,imported,refs,departure);
 return {...v,departureMode:imported.length?'PREMIER-GPX':'CONTROLE-CARTE',departureReason:dep.reason,departureGap:dep.gap,generatedCount:g.items.length,importedCount:imported.length,searchLimited:g.limited};
}
// Fully fictional mixed input, deliberately distinct from verified local graph and actual FIT.
const pos=(x,y)=>({...inverse(700000+x,6600000+y),ele:null});
function trace(coords){const pts=[];for(let i=1;i<coords.length;i++){const [x,y]=coords[i-1],[a,b]=coords[i],n=Math.ceil(Math.hypot(a-x,b-y)/100);for(let j=0;j<n;j++)pts.push(pos(x+(a-x)*j/n,y+(b-y)*j/n))}pts.push(pos(...coords.at(-1)));return {type:'trace',segments:[pts]}}
export function fixture(){
 const coords=[[0,0],[1500,0],[1500,1500],[0,1500],[-2500,0],[-2500,-2500],[0,-2500]];
 const graph={nodes:new Map(coords.map(([x,y],i)=>[i+1,pos(x,y)])),edges:[[1,2],[2,3],[3,4],[4,1],[1,5],[5,6],[6,7],[7,1]].map(([from,to])=>({from,to,wayId:1,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false};
 const refs={basis:'FICTIF',speedKmh:20,target:{practice:'road',speedKmh:20,minutesMin:17,minutesMax:19},trainingPrescribed:false,activationAuthorized:false};
 const index=buildIndex(graph),departure={...pos(0,0),mode:'control',nodeId:1},dep=resolveDeparture(index,departure);
 const g=generateCandidates(index,dep,{...refs,target:null},{minKm:.1,maxKm:20,maxGenerated:1});
 const imported=[{id:'I-ADAPTE',item:trace([[0,0],[1500,0],[1500,1500],[0,1500],[0,0]])},{id:'I-HORS-CARTE',item:trace([[0,0],[0,1400],[-1601.34,1400],[-1601.34,0],[0,0]])}];
 return {view:evaluate(index,g.items,imported,refs,departure),refs};
}
