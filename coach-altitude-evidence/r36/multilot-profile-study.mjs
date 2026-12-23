// R36C — descriptive offline study: full original route denominator, sequential
// prepared lots of ONE declared delivery/method, never splice a partial edge.
import {forward} from '../legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {sampleGeoTiffXY,checkGeoTiffSegment,isPreparedGeoTiff,TIFF_RULES} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
import {analysisBand} from '../grade-analysis-policy-v2.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,active=s=>ck(!s?.aborted,'INTERRUPTED');
export const MULTILOT_PILOT=Object.freeze({stepM:5,maxEdgeM:250,blockM:20,minRemainderM:10,maxGrade:30,maxSamplesPerLot:250000,maxPoints:100000,maxLots:64,maxBlocks:200000});
const Q=MULTILOT_PILOT,eps=1e-6,bounds=[-1,1,2.5,4.5,6.5,8.5,10.5];
const flags=()=>({gradeQualified:false,roadElevationProven:false,referenceIndependentProven:false,currentGradeQualified:false,sourceAuthenticityProven:false,verticalDatumVerified:false,activationAuthorized:false,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null,routeChanged:false});
export async function reviewSequentialTerrainLots(item,lotCount,loadLot,{explicit=false,signal}={}){
 ck(explicit===true&&typeof loadLot==='function'&&Number.isSafeInteger(lotCount)&&lotCount>=1&&lotCount<=Q.maxLots,'LOT-CONSENT-OR-BUDGET');active(signal);
 ck(item?.type==='trace'&&Array.isArray(item.segments)&&item.segments.length===1&&Array.isArray(item.segments[0])&&item.segments[0].length>=2&&item.segments[0].length<=Q.maxPoints,'SINGLE-TRACE-PILOT');
 // Snapshot the original axis before asynchronous calls. Ignore GPX altitude.
 const pts=item.segments[0].map(p=>forward(p.lat,p.lon)),edges=[];let total=0;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);ck(finite(d),'AXIS');if(d<=1e-8)continue;edges.push({a,b,d,start:total,end:total+d,n:Math.ceil(d/Q.stepM),state:null,conflict:false,noData:false});total+=d}
 ck(total>0&&Math.ceil(total/Q.blockM)<=Q.maxBlocks,'AXIS-BUDGET');
 const manifests=new Set(),lotReceipts=[];let identity=null;
 for(let j=0;j<lotCount;j++){
  active(signal);const t=await loadLot(j);active(signal);ck(isPreparedGeoTiff(t)&&t.tiles<=TIFF_RULES.maxTiles,'LOT-NOT-VERIFIED');
  const id=JSON.stringify([t.sourceId,t.revision,t.horizontalCrs,t.verticalDatum]);ck(identity===null||id===identity,'LOT-SOURCE-MISMATCH');identity=id;
  ck(!manifests.has(t.manifestSha),'LOT-DUPLICATE');manifests.add(t.manifestSha);let checks=0,samples=0,accepted=0;
  for(const e of edges){active(signal);if(e.d>Q.maxEdgeM)continue;
   const {a,b,n}=e,c=checkGeoTiffSegment(t,...a,...b,{explicit:true,signal,maxChecks:TIFF_RULES.maxCoverageChecks-checks});checks+=c.checks;
   if(c.status==='BUDGET-REVIEW')throw Error('LOT-COVERAGE-BUDGET');if(c.status==='CONFLICT')e.conflict=true;if(c.status==='NO-DATA')e.noData=true;if(c.status!=='CANDIDATE')continue;
   const heights=[];let complete=true;
   for(let k=0;k<=n;k++){active(signal);ck(++samples<=Q.maxSamplesPerLot,'LOT-SAMPLE-BUDGET');const f=k/n,z=sampleGeoTiffXY(t,a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f);if(z.status==='CONFLICT')e.conflict=true;if(z.status==='NO-DATA')e.noData=true;if(z.status!=='CANDIDATE'||!finite(z.altitudeM)){complete=false;break}heights.push(z.altitudeM)}
   if(!complete)continue;
   if(e.state&&heights.some((z,k)=>Math.abs(z-e.state.heights[k])>eps))e.conflict=true;
   // Keep one whole edge from a single lot. Never join partially known halves.
   if(e.state===null){e.state={lot:j,heights};accepted++}
  }
  lotReceipts.push({index:j,manifestSha:t.manifestSha,binaryBytes:t.binaryBytes,tiles:t.tiles,checks,samples,newWholeEdges:accepted});
 }
 // A shared original endpoint must agree even if its adjacent edges came
 // from different lots; otherwise both edges are unavailable.
 for(let i=1;i<edges.length;i++){const a=edges[i-1],b=edges[i];if(a.state&&b.state&&Math.hypot(a.b[0]-b.a[0],a.b[1]-b.a[1])<=eps&&Math.abs(a.state.heights.at(-1)-b.state.heights[0])>eps){a.conflict=true;b.conflict=true}}
 let known=0,overlong=0,conflicts=0,missing=0,noData=0,gradeUnknown=0;const detailed=[],runs=[];
 for(const e of edges){let reason=null;if(e.d>Q.maxEdgeM){reason='ORIGINAL-EDGE-TOO-LONG';overlong+=e.d}else if(e.conflict){reason='CONFLICT';conflicts+=e.d}else if(e.noData){reason='NODATA';noData+=e.d}else if(!e.state){reason='NO-SINGLE-LOT-COVERAGE';missing+=e.d}
  if(reason){detailed.push({start:e.start,end:e.end,grade:null});const last=runs.at(-1);if(last?.reason===reason)last.endM=e.end;else runs.push({startM:e.start,endM:e.end,reason});continue}
  known+=e.d;const h=e.state.heights;for(let k=0;k<e.n;k++){const a=e.start+e.d*k/e.n,b=e.start+e.d*(k+1)/e.n,g=100*(h[k+1]-h[k])/(b-a),grade=Math.abs(g)<=Q.maxGrade?g:null;if(grade===null)gradeUnknown+=b-a;detailed.push({start:a,end:b,grade})}
 }
 ck(Math.abs(known+overlong+conflicts+missing+noData-total)<1e-4,'DENOMINATOR');
 let knownBandM=0,ix=0;const bands=Array(8).fill(0);for(let start=0;start<total-1e-8;start+=Q.blockM){const end=Math.min(start+Q.blockM,total),d=end-start;let cov=0,sum=0,lo=Infinity,hi=-Infinity;while(ix<detailed.length&&detailed[ix].end<=start+1e-8)ix++;for(let j=ix;j<detailed.length&&detailed[j].start<end-1e-8;j++){const v=detailed[j],len=Math.max(0,Math.min(end,v.end)-Math.max(start,v.start));if(v.grade===null)continue;cov+=len;sum+=v.grade*len;lo=Math.min(lo,v.grade);hi=Math.max(hi,v.grade)}const g=d>=Q.minRemainderM&&cov>=d-1e-5?sum/d:null,band=analysisBand(g).band;if(band!==null&&!bounds.some(t=>lo<=t&&hi>=t)&&analysisBand(lo).band===band&&analysisBand(hi).band===band){knownBandM+=d;bands[band]+=d}}
 return {status:'SEQUENTIAL-SAME-SOURCE-DESCRIPTIVE',distanceM:total,knownAltitudeM:known,knownAltitudeFraction:known/total,unknownAltitudeM:total-known,overlongM:overlong,conflictM:conflicts,missingSingleLotM:missing,noDataM:noData,unusableGradeM:gradeUnknown,knownBandM,knownBandFraction:knownBandM/total,unknownBandM:total-knownBandM,metresByBand:bands,unknownRanges:runs,lotReceipts,sourceIdentity:JSON.parse(identity),...flags()};
}
