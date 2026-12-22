// R34B — anticipation as a read-only descriptive study, NOT an early cadence
// correction. A spatial forecast must not be presented as the current grade.
import {forward} from '../legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {analysisBand} from '../grade-analysis-policy-v2.mjs';
import {buildGeoTiffOverlay} from '../../coach-route-forecast/route-use-v4/geotiff-overlay.mjs';
import {isPreparedGeoTiff} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
import {parseGPX,MAX_BYTES} from '../../coach-route-weather/legacy/gpx.mjs';
import {digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,validZ=z=>finite(z)&&z>=-500&&z<=9000;
const flags=()=>({currentGradeQualified:false,previewQualified:false,roadElevationProven:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false});
const prepared=new WeakMap(), modes=['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX'];
const bounds=[-1,1,2.5,4.5,6.5,8.5,10.5];
export const PREVIEW_STUDY=Object.freeze({blockM:20,minRemainderM:10,maxEdgeM:250,maxGrade:30,lookaheadM:40,maxLookaheadM:120,maxBlocks:200000});
function profileBlocks(points){
 const Q=PREVIEW_STUDY,xy=points.map(p=>forward(p.lat,p.lon)),edges=[];let total=0;
 for(let i=1;i<points.length;i++){
  const d=Math.hypot(xy[i][0]-xy[i-1][0],xy[i][1]-xy[i-1][1]);if(d<.001)continue;
  const a=points[i-1].ele,b=points[i].ele,valid=d<=Q.maxEdgeM&&validZ(a)&&validZ(b)&&Math.abs(100*(b-a)/d)<=Q.maxGrade;
  edges.push({start:total,end:total+d,grade:valid?100*(b-a)/d:null});total+=d;
 }
 ck(total>0&&finite(total),'TRACE-DISTANCE');ck(Math.ceil(total/Q.blockM)<=Q.maxBlocks,'PROFILE-BUDGET-REVIEW');const blocks=[];let edgeIndex=0;
 for(let start=0;start<total-1e-8;start+=Q.blockM){
  const end=Math.min(total,start+Q.blockM),d=end-start;let covered=0,sum=0,lo=Infinity,hi=-Infinity;
  while(edgeIndex<edges.length&&edges[edgeIndex].end<=start+1e-8)edgeIndex++;
  for(let i=edgeIndex;i<edges.length&&edges[i].start<end-1e-8;i++){
   const e=edges[i],len=Math.max(0,Math.min(end,e.end)-Math.max(start,e.start));if(e.grade===null)continue;covered+=len;sum+=e.grade*len;lo=Math.min(lo,e.grade);hi=Math.max(hi,e.grade);
  }
  const estimate=d>=Q.minRemainderM&&covered>=d-1e-5?sum/d:null,band=analysisBand(estimate).band;
  // Never label a mixed/threshold-crossing interval as one class. No
  // calibrated uncertainty is asserted even on a uniform point estimate.
  const stable=band!==null&&!bounds.some(t=>lo<=t&&hi>=t)&&analysisBand(lo).band===band&&analysisBand(hi).band===band;
  blocks.push(Object.freeze({startM:start,endM:end,observedM:covered,grade:stable?estimate:null,band:stable?band:null,status:stable?'DESCRIPTIVE-BAND':'UNCERTAIN',...flags()}));
 }
 return {total,blocks};
}
export async function prepareRoutePreview({mode,routeId,revision,gpxBytes=null,itemIndex=null,generated=null,terrain=null,explicit=false,explicitTerrain=false,signal}={}){
 ck(explicit===true&&modes.includes(mode)&&typeof routeId==='string'&&routeId.length>0&&typeof revision==='string'&&revision.length>0,'ROUTE-CONSENTEMENT');ck(!signal?.aborted,'INTERRUPTED');
 let item,identity;
 if(mode==='TRAINING-GENERATED'){
  ck(gpxBytes===null&&generated?.type==='trace'&&Array.isArray(generated.segments),'GENERATED');item={type:generated.type,segments:generated.segments.map(s=>s.map(p=>({lat:p.lat,lon:p.lon,ele:null})))};identity=await digestText(JSON.stringify(item));
 }else{
  ck(generated===null&&gpxBytes instanceof Uint8Array&&gpxBytes.length>0&&gpxBytes.length<=MAX_BYTES,'GPX');const raw=gpxBytes.slice(),p=parseGPX(raw);identity=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');ck(p.items.length===1&&itemIndex===null||Number.isSafeInteger(itemIndex)&&itemIndex>=0&&itemIndex<p.items.length,'GPX-SELECTION');item=structuredClone(p.items[itemIndex??0]);
 }
 ck(item.type==='trace'&&item.segments.length===1&&item.segments[0].length>=2&&item.segments[0].length<=100000,'CONTINUOUS-TRACE-REQUIRED');
 let points=item.segments[0],source=mode==='TRAINING-GENERATED'?'NO-ALTITUDE':'GPX-DECLARED',terrainDigest=null;
 // Complete MNT alternative; do not silently splice GPX and terrain vertical datums.
 if(terrain!==null){ck(explicitTerrain===true&&isPreparedGeoTiff(terrain),'MNT-CONSENTEMENT');const t=buildGeoTiffOverlay(terrain,item,{explicit:true,signal});if(t.denseOverlay&&t.denseKnownPoints>0){points=t.denseOverlay.segments[0];source='MNT-CANDIDATE';terrainDigest=terrain.manifestSha}}
 ck(!signal?.aborted,'INTERRUPTED');const {total,blocks}=profileBlocks(points);
 const ref=Object.freeze({status:'PREVIEW-PREPARED',mode,routeId,revision,identity,itemIndex:mode==='TRAINING-GENERATED'?null:itemIndex??0,source,terrainDigest,distanceM:total,blocks:Object.freeze(blocks),...flags()});
 // Keep the exact geometry of the profile distance axis privately, including
 // densified MNT geometry; never reinterpret an original trace's chainage.
 prepared.set(ref,{type:'trace',segments:[points.map(p=>({lat:p.lat,lon:p.lon,ele:null}))]});return ref;
}
export function readPreviewGeometry(profile,{explicit=false}={}){ck(explicit===true&&prepared.has(profile),'PREVIEW-GEOMETRY');return structuredClone(prepared.get(profile))}
export function previewForPosition(profile,position,{lookaheadM=PREVIEW_STUDY.lookaheadM}={}){
 ck(prepared.has(profile)&&finite(lookaheadM)&&lookaheadM>=0&&lookaheadM<=PREVIEW_STUDY.maxLookaheadM,'PREVIEW');
 const result=(status,extra={})=>({status,currentBand:null,upcomingBand:null,transitionM:null,...extra,...flags()});
 // This is a declared diagnostic position contract, not GPS qualification;
 // require exact route/revision/identity and a bounded unambiguous position.
 if(!position||position.routeId!==profile.routeId||position.revision!==profile.revision||position.identity!==profile.identity||position.onRoute!==true||position.forward!==true||position.fresh!==true||position.unique!==true||!finite(position.lowerM)||!finite(position.upperM)||position.lowerM<0||position.upperM<position.lowerM||position.upperM>=profile.distanceM)return result('POSITION-UNCERTAIN');
 const bs=profile.blocks,lo=position.lowerM,hi=position.upperM,first=Math.floor(lo/PREVIEW_STUDY.blockM),last=Math.floor(hi/PREVIEW_STUDY.blockM);
 // Crossing an artificial 20 m block boundary is not a class transition.
 // Accept an interval spanning multiple blocks ONLY if every block is known
 // and has the same descriptive class; a real class boundary remains silent.
 if(!bs[first]||!bs[last]||lo<bs[first].startM||hi>=bs[last].endM||bs[first].band===null)return result('CURRENT-INTERVAL-UNCERTAIN');
 const current=bs[first].band;for(let i=first+1;i<=last;i++)if(bs[i].band!==current)return result('CURRENT-INTERVAL-UNCERTAIN');
 for(let i=last+1;i<bs.length;i++){
  const b=bs[i];if(b.startM-lo>lookaheadM)return result('NO-TRANSITION-IN-LOOKAHEAD',{currentBand:current});
  if(b.band===null)return result('PROFILE-GAP',{currentBand:current});
  if(b.band!==current)return result('UPCOMING-DESCRIPTIVE',{currentBand:current,upcomingBand:b.band,transitionM:b.startM,distanceRangeM:[b.startM-hi,b.startM-lo]});
 }
 return result('NO-TRANSITION-IN-LOOKAHEAD',{currentBand:current});
}
