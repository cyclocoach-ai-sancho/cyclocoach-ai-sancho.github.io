// Independent projected geometric/topological check of the actual C45
// intersection candidates. An audit, not a direction validator or dispatcher.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {rebuildV4FromPacks} from '../coach-route-choice/policy-v4/pack-v4.mjs';
const dir=process.argv[2];assert.ok(dir);
const stats=JSON.parse(await readFile(join(dir,'receipt.json'),'utf8'));
const reports=[];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function interpolate(pts,cum,t){
 let i=1;while(i<cum.length-1&&cum[i]<t)i++;
 const f=(t-cum[i-1])/(cum[i]-cum[i-1]);
 return pts[i-1].map((x,k)=>x+f*(pts[i][k]-x));
}
for(const r of stats.tests.filter(x=>x.manoeuvreStatus==='CANDIDATES-ONLY')){
 const data=JSON.parse(await readFile(join(dir,'study-'+r.tag+'.json'),'utf8'));
 const list=JSON.parse(data.manifest).body.records;
 const {graph}=await rebuildV4FromPacks(await Promise.all(list.map(x=>readFile(join(dir,x.id+'.json'),'utf8'))));
 const pts=data.item.segments[0],gdal=spawnSync('gdaltransform',['-s_srs','EPSG:4326','-t_srs','EPSG:2154'],{input:pts.map(p=>p.lon+' '+p.lat).join('\n')+'\n',encoding:'utf8'});
 assert.equal(gdal.status,0);const xy=gdal.stdout.trim().split('\n').map(l=>l.trim().split(/\s+/).slice(0,2).map(Number));assert.equal(xy.length,pts.length);
 const cum=[0];for(let i=1;i<xy.length;i++)cum.push(cum.at(-1)+dist(xy[i],xy[i-1]));
 const edges=data.edges, byKey=new Map(graph.edges.map(e=>[e.from+':'+e.to+':'+e.wayId,e])),lookup=e=>byKey.get(e.from+':'+e.to+':'+e.wayId);
 const out=[];
 for(const c of data.direction.candidates){
  if(c.type!=='intersection'&&c.type!=='bifurcation'){out.push({type:c.type,status:'UNSUPPORTED-INDEPENDENT-REFERENCE'});continue}
  let idx=1;for(let i=2;i<cum.length-1;i++)if(Math.abs(cum[i]-c.startM)<Math.abs(cum[idx]-c.startM))idx=i;
  const delta=Math.abs(cum[idx]-c.startM),center=cum[idx],pivot=xy[idx],before=interpolate(xy,cum,Math.max(0,center-20)),after=interpolate(xy,cum,Math.min(cum.at(-1),center+20));
  const u=[pivot[0]-before[0],pivot[1]-before[1]],v=[after[0]-pivot[0],after[1]-pivot[1]];
  const angle=Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])*180/Math.PI;
  const incoming=lookup(edges[idx-1]),outgoing=lookup(edges[idx]),branch=incoming&&outgoing?graph.edges.filter(e=>e.from===incoming.to&&e.to!==incoming.from&&e.to!==outgoing.to&&graph.transition(incoming,e)):[],
   matchesSide=c.side===(angle>0?'gauche':'droite'),matchedVertex=delta<=8,angleAdequate=Math.abs(angle)>=25&&Math.abs(angle)<=155,transitionOK=!!incoming&&!!outgoing&&graph.transition(incoming,outgoing);
  out.push({type:c.type,chainageDeltaM:delta,angleDegrees:angle,matchesSide,matchedVertex,angleAdequate,transitionOK,alternativeLegalBranch:branch.length>0,passed:matchesSide&&matchedVertex&&angleAdequate&&transitionOK&&branch.length>0});
 }
 reports.push({tag:r.tag,candidateCount:out.length,passed:out.filter(x=>x.passed).length,candidates:out});
}
const receipt={schema:'R38L-manoeuvre-reference-v1',windows:reports,candidateCount:reports.reduce((n,r)=>n+r.candidateCount,0),passed:reports.reduce((n,r)=>n+r.passed,0),navigationAuthorized:false,fieldValidated:false,independentReference:'GDAL/PROJ Lambert93 and V4 directed legal branch; not road sign inspection'};
await writeFile(join(dir,'manoeuvre-reference.json'),JSON.stringify(receipt,null,2));
console.log(JSON.stringify({candidateCount:receipt.candidateCount,passed:receipt.passed,windows:reports.map(r=>({candidateCount:r.candidateCount,passed:r.passed,candidates:r.candidates}))}));
