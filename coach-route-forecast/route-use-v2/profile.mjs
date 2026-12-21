// Shared descriptive route profile, without creating an activity or editing its
// source. R32O altitude portions are reused; the route-review geometry does not
// build R32N's navigation index or infer a connection between segments.
import {forward} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
import {prepareAltitudeProfile,PROFILE_RULES,DISTANCE_BASIS} from '../session/r32o/altitude-profile.mjs';
import {analysisBand,labels,policyId} from '../../coach-altitude-evidence/grade-analysis-policy-v2.mjs';
const finite=Number.isFinite,validZ=z=>finite(z)&&z>=-500&&z<=9000,Q=PROFILE_RULES;
const flags=()=>({gradeQualified:false,roadElevationProven:false,trainingValidated:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null});
const ck=(b,m)=>{if(!b)throw Error(m)};
const validPoint=p=>finite(p?.lat)&&finite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
function geometry(item){
 ck(['trace','itineraire'].includes(item?.type)&&Array.isArray(item.segments)&&item.segments.length>0&&item.segments.length<=100000,'TRACE');
 let count=0;for(const s of item.segments){ck(Array.isArray(s)&&s.every(validPoint),'COORDONNEE');count+=s.length;ck(count<=100000,'BUDGET-POINTS')}
 let xy;try{xy=item.segments.map(s=>s.map(p=>forward(p.lat,p.lon)))}catch{xy=null}
 let total=0,sparse=0,nonempty=0;const segments=item.segments.map((s,k)=>{
  if(s.length)nonempty++;
  let m=0;const edges=[];
  for(let i=1;i<s.length;i++){
   const len=xy?Math.hypot(xy[k][i][0]-xy[k][i-1][0],xy[k][i][1]-xy[k][i-1][1]):metres(s[i-1],s[i]);
   ck(finite(len),'DISTANCE');if(len<.001)continue;
   edges.push({i:i-1,start:m,len});m+=len;if(len>Q.maxAltitudeEdgeM)sparse+=len;
  }
  total+=m;return {segments:edges,total:m};
 });
 ck(total>0&&finite(total),'DISTANCE');
 return {segments,total,sparse,nonempty,distanceBasis:xy?DISTANCE_BASIS:'GPX-Spherical-Geodesic-Descriptive-v1',geometryReview:item.type==='itineraire'||nonempty!==1||sparse>0};
}
export function exactAltitudeOverlay(original,overlay,{explicit=false}={}){
 ck(explicit===true,'CONSENTEMENT');
 const a=original?.segments,b=overlay?.segments;
 ck(['trace','itineraire'].includes(original?.type)&&overlay?.type===original.type&&Array.isArray(a)&&Array.isArray(b)&&a.length===b.length,'GEOMETRIE');
 ck(a.every((s,k)=>Array.isArray(s)&&Array.isArray(b[k])&&s.length===b[k].length&&s.every((p,i)=>validPoint(p)&&p.lat===b[k][i]?.lat&&p.lon===b[k][i]?.lon)),'GEOMETRIE');
 ck(b.some(s=>s.some(p=>validZ(p.ele))),'ALTITUDE');
 // Separate full profile, not a splice of incompatible elevation datums.
 return {type:original.type,segments:a.map((s,k)=>s.map((p,i)=>({lat:p.lat,lon:p.lon,ele:validZ(b[k][i].ele)?b[k][i].ele:null})))};
}
function altitudeAnalysis(item,g,source){
 if(Math.ceil(g.total/Q.portionM)+g.segments.length>Q.maxPortions)return {coverage:0,portions:[],climbs:0,rawKnown:0,gain:0,loss:0,lo:Infinity,hi:-Infinity,status:'BUDGET-REVIEW'};
 let known=0,rawKnown=0,gain=0,loss=0,lo=Infinity,hi=-Infinity,climbs=0;const portions=[],statuses=[];
 for(let k=0;k<g.segments.length;k++){
  const p=g.segments[k],points=item.segments[k];if(!p.total)continue;
  const alt=prepareAltitudeProfile({segments:[points]},p,source);statuses.push(alt.status);
  if(alt.status!=='PREPARED')continue;
  known+=alt.knownM;climbs+=alt.climbs.length;for(const a of alt.portions)portions.push(a);
  for(const s of p.segments){const a=points[s.i]?.ele,b=points[s.i+1]?.ele;
   if(!validZ(a)||!validZ(b)||s.len>Q.maxAltitudeEdgeM||Math.abs(100*(b-a)/s.len)>Q.maxGrade)continue;
   rawKnown+=s.len;gain+=Math.max(0,b-a);loss+=Math.max(0,a-b);lo=Math.min(lo,a,b);hi=Math.max(hi,a,b);
  }
 }
 return {coverage:known/g.total,portions,climbs,rawKnown,gain,loss,lo,hi,status:known?'PREPARED':statuses.includes('CONFLICT')?'CONFLICT':statuses.includes('BUDGET-REVIEW')?'BUDGET-REVIEW':source==='generated'?'NO-SOURCE':'NO-ALTITUDE'};
}
export function summarizeRouteProfile(item,{source,overlay=null,explicitOverlay=false}={}){
 ck(['imported','generated'].includes(source),'SOURCE');
 let g;try{g=geometry(item)}catch(e){return {status:'TRACE-REVIEW',reason:e.message,source:'NONE',policyId,distanceM:null,altitudeCoverage:null,slopeCoverage:null,ascentM:null,descentM:null,observedAscentM:null,observedDescentM:null,bands:null,climbCandidates:null,...flags()}}
 let provenance=source==='imported'?'GPX-ORIGINAL':'NONE',alt=altitudeAnalysis(item,g,source),overlayStatus='ABSENT';
 if(overlay){
  try{
   const copy=exactAltitudeOverlay(item,overlay,{explicit:explicitOverlay});
   const alternative=altitudeAnalysis(copy,g,'imported');
   // Do not prefer an alternative if it adds no usable coverage.
   if(alternative.status==='PREPARED'&&alternative.coverage>alt.coverage+1e-8){alt=alternative;provenance='GPX-EXACT-OVERLAY';overlayStatus='USED'}else overlayStatus='NO-IMPROVEMENT';
  }catch{overlayStatus='REFUSED'}
 }
 const meters=Array(9).fill(0),unknown=8,neutral={exactZeroM:0,underOnePositiveM:0,underOneNegativeM:0};
 for(const p of alt.portions){const d=p.end-p.start,r=analysisBand(p.grade,{maxAbs:Q.maxGrade});meters[r.band??unknown]+=d;if(r.kind==='PLAT-0')neutral.exactZeroM+=d;else if(r.kind==='QUASI-PLAT-POSITIF')neutral.underOnePositiveM+=d;else if(r.kind==='QUASI-PLAT-NEGATIF')neutral.underOneNegativeM+=d}
 const known=meters.slice(0,8).reduce((a,b)=>a+b,0);meters[unknown]=Math.max(0,g.total-known);
 const full=!g.geometryReview&&alt.status==='PREPARED'&&alt.rawKnown>=g.total-1e-6&&alt.coverage>=1-1e-8;
 return {status:full?'PROFILE-COMPLETE':alt.coverage>0?'PROFILE-PARTIAL':'PROFILE-ABSENT',profileStatus:alt.status,source:provenance,overlayStatus,policyId,distanceM:g.total,distanceBasis:g.distanceBasis,geometryReview:g.geometryReview,
  sparseEdgeDistanceM:g.sparse,segmentCount:g.nonempty,altitudeCoverage:Math.min(1,alt.coverage),slopeCoverage:Math.min(1,known/g.total),
  ascentM:full?alt.gain:null,descentM:full?alt.loss:null,observedAscentM:alt.rawKnown>0?alt.gain:null,observedDescentM:alt.rawKnown>0?alt.loss:null,minAltitudeM:finite(alt.lo)?alt.lo:null,maxAltitudeM:finite(alt.hi)?alt.hi:null,
  bands:meters.map((m,i)=>({id:i,label:i===unknown?'Inconnue':labels[i],metres:m,fraction:Math.min(1,m/g.total)})),neutral,climbCandidates:alt.climbs,
  originalModified:false,automaticElevationRecoveryAvailable:false,...flags()};
}
