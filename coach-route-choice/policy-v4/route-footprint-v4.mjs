// R29U — revision-bound, direction-independent unique physical coverage, no raw GPS.
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {canonicalV4,digestText} from './pack-v4.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},int=x=>Number.isSafeInteger(x)&&x>0,finite=Number.isFinite;
const keys=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const cmp=(a,b)=>a.from-b.from||a.to-b.to||a.wayId-b.wayId,k=s=>s.from+':'+s.to+':'+s.wayId;
const guard=()=>({noveltyProven:false,roadIdentityProven:false,actualRideProven:false,navigationAuthorized:false,activationAuthorized:false});
function merge(a){const out=[];for(const x of a.slice().sort((x,y)=>x[0]-y[0]||x[1]-y[1])){const last=out.at(-1);if(last&&x[0]<=last[1])last[1]=Math.max(last[1],x[1]);else out.push([...x])}return out}
const sum=s=>s.lengthM*s.intervals.reduce((a,[lo,hi])=>a+hi-lo,0);
export function validateFootprintV4(body){
 ck(keys(body,['schema','dataset','snapshot','profile','segments','uniqueM'])&&body.schema==='CCAI-route-footprint-v4-v1'&&/^osm-[a-f0-9]{64}$/.test(body.dataset??'')&&typeof body.snapshot==='string'&&Number.isFinite(Date.parse(body.snapshot))&&body.profile==='road-exclusion-v4'&&Array.isArray(body.segments)&&body.segments.length>0&&finite(body.uniqueM)&&body.uniqueM>0,'FOOTPRINT');
 let total=0,previous=null;
 for(const s of body.segments){
  ck(keys(s,['from','to','wayId','lengthM','intervals'])&&[s.from,s.to,s.wayId].every(int)&&s.from<s.to&&finite(s.lengthM)&&s.lengthM>0&&Array.isArray(s.intervals)&&s.intervals.length>0&&(!previous||cmp(previous,s)<0),'FOOTPRINT-SEGMENT');
  let end=-1;for(const a of s.intervals){ck(Array.isArray(a)&&a.length===2&&a.every(finite)&&a[0]>=0&&a[1]<=1&&a[1]>a[0]&&a[0]>end,'FOOTPRINT-INTERVAL');end=a[1]}
  total+=sum(s);previous=s
 }
 ck(Math.abs(total-body.uniqueM)<=1e-6,'FOOTPRINT-LENGTH');return body
}
// Caller must have independently verified the route's allowed edges and transitions.
export function footprintFromValidatedEdgesV4(graph,descriptor,edges,split=null){
 const map=new Map(),virtual=split?.projection.virtual?split.departureNode:null;
 for(const e of edges){
  let a=e.from,b=e.to,lo=0,hi=1;
  if(a===virtual||b===virtual){
   const pr=split.projection,real=a===virtual?b:a;ck(e.wayId===pr.wayId&&(real===pr.from||real===pr.to),'SPLIT-IDENTITY');a=pr.from;b=pr.to;
   const lower=Math.min(a,b),t=a===lower?pr.fraction:1-pr.fraction;if(real===lower)hi=t;else lo=t
  }
  const from=Math.min(a,b),to=Math.max(a,b),id=k({from,to,wayId:e.wayId}),row=map.get(id)??{from,to,wayId:e.wayId,lengthM:metres(graph.nodes.get(from),graph.nodes.get(to)),intervals:[]};
  ck(lo<hi,'FOOTPRINT-ZERO');row.intervals.push([lo,hi]);map.set(id,row)
 }
 const segments=[...map.values()].sort(cmp);for(const s of segments)s.intervals=merge(s.intervals);
 return validateFootprintV4({schema:'CCAI-route-footprint-v4-v1',dataset:descriptor[0],snapshot:descriptor[1],profile:descriptor[3],segments,uniqueM:segments.reduce((n,s)=>n+sum(s),0)})
}
export async function footprintIdV4(body){return digestText(canonicalV4(validateFootprintV4(body)))}
export function compareFootprintsV4(a,b){
 validateFootprintV4(a);validateFootprintV4(b);
 const none=reason=>({compatible:false,reason,commonKm:null,candidateShare:null,smallerShare:null,...guard()});
 if(a.dataset!==b.dataset||a.snapshot!==b.snapshot||a.profile!==b.profile)return none('DIFFERENT-REVISION');
 let i=0,j=0,common=0;
 while(i<a.segments.length&&j<b.segments.length){
  const x=a.segments[i],y=b.segments[j],c=cmp(x,y);if(c<0){i++;continue}if(c>0){j++;continue}
  if(Math.abs(x.lengthM-y.lengthM)>.001)return none('INCONSISTENT-SEGMENT-LENGTH');
  let n=0,p=0,q=0;while(p<x.intervals.length&&q<y.intervals.length){const u=x.intervals[p],v=y.intervals[q];n+=Math.max(0,Math.min(u[1],v[1])-Math.max(u[0],v[0]));if(u[1]<=v[1])p++;else q++}
  common+=Math.min(x.lengthM,y.lengthM)*n;i++;j++
 }
 return {compatible:true,reason:'SAME-REVISION',commonKm:common/1000,candidateShare:Math.min(1,common/a.uniqueM),smallerShare:Math.min(1,common/Math.min(a.uniqueM,b.uniqueM)),...guard()}
}
