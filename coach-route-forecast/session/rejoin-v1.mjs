// R28A core: bounded, directed, graph-only return candidate. No GPS snap or live guidance authorization.
const ck=(b,m)=>{if(!b)throw Error(m)};
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const guard=()=>({navigationAuthorized:false,activationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
class Heap{
 a=[];
 push(v){const a=this.a;a.push(v);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p][0]<=v[0])break;a[i]=a[p];i=p}a[i]=v}
 pop(){const a=this.a,v=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(a[j][0]>=last[0])break;a[i]=a[j];i=j}a[i]=last}return v}
}
// Inputs are graph node ids explicitly supplied by a separately qualified association, not raw GPS.
export function rejoin(index,{start,targets,progressM,maxDistanceM=5000,maxExpanded=25000}){
 const base={...guard(),route:null,reason:'INCONNU',expanded:0};
 ck(index?.graph?.routingAuthorized===false&&index.graph.routeGuidanceActive===false&&index.adj instanceof Map&&index.xy instanceof Map,'GRAPHE');
 ck(Number.isFinite(progressM)&&progressM>=0&&Number.isFinite(maxDistanceM)&&maxDistanceM>0&&maxDistanceM<=20000&&Number.isSafeInteger(maxExpanded)&&maxExpanded>0&&maxExpanded<=100000,'LIMITES');
 ck(Array.isArray(targets)&&targets.length<=10000&&targets.every(t=>index.xy.has(t.node)&&Number.isFinite(t.progressM)&&t.progressM>=0),'CIBLES');
 if(!index.xy.has(start))return {...base,reason:'DEPART-NON-CORROBORE'};
 const goal=new Map();for(const t of targets)if(t.progressM>=progressM){const last=goal.get(t.node);if(last===undefined||t.progressM<last)goal.set(t.node,t.progressM)}
 if(!goal.size)return {...base,reason:'AUCUNE-REPRISE-AVAL'};
 const heap=new Heap(),cost=new Map([[start,0]]),prior=new Map();heap.push([0,start]);let expanded=0;
 while(heap.a.length){const [len,node]=heap.pop();if(cost.get(node)!==len)continue;
  if(expanded>=maxExpanded)return {...base,reason:'LIMITE-CALCUL',expanded};expanded++;
  if(goal.has(node)){const nodes=[node];let n=node;while(n!==start){const e=prior.get(n);ck(e&&e.to===n,'CHAINE');n=e.from;nodes.push(n)}nodes.reverse();return {...base,reason:'RACCORDEMENT-CANDIDAT',expanded,route:{nodes,distanceM:len,rejoinProgressM:goal.get(node),rejoinNode:node}}}
  for(const e of index.adj.get(node)??[]){ck(e.from===node&&point(index.xy.get(e.to))&&point(index.xy.get(node))&&Number.isFinite(e.len)&&e.len>=1&&Math.abs(d(index.xy.get(node),index.xy.get(e.to))-e.len)<.001,'ARC');const next=len+e.len;if(next>maxDistanceM||next>=(cost.get(e.to)??Infinity))continue;cost.set(e.to,next);prior.set(e.to,e);heap.push([next,e.to])}
 }
 return {...base,reason:'AUCUN-RACCORDEMENT-DANS-ZONE',expanded};
}
