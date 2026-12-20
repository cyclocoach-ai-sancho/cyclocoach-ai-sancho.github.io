// R31B: explain the absence of a source-only candidate without inventing causes.
// Wider-radius proximity is a diagnostic only; it NEVER promotes a route.
import {historyPolicy,matchHistoricalSample,observationTile} from './historical-practicability-v1.mjs';
const P=historyPolicy,cos=Math.cos(P.maxHeadingDeg*Math.PI/180),radii=[16,30];
const ck=(b,m)=>{if(!b)throw Error(m)},pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const guards=()=>({roadIdentityProven:false,surfaceProvenByFit:false,accessProven:false,gpsNoiseProven:false,sourceCompletenessProven:false,automaticInclusionAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
export function sourceSegmentDiagnosticTiles(e){
 ck(pt(e?.a)&&pt(e?.b),'SEGMENT');const pad=radii[1],s=P.tileM,x0=Math.floor((Math.min(e.a[0],e.b[0])-pad)/s),x1=Math.floor((Math.max(e.a[0],e.b[0])+pad)/s),y0=Math.floor((Math.min(e.a[1],e.b[1])-pad)/s),y1=Math.floor((Math.max(e.a[1],e.b[1])+pad)/s);ck((x1-x0+1)*(y1-y0+1)<=1000,'SEGMENT-EMPRISE');const out=[];for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)out.push(x+','+y);return out;
}
function gap(p,e){const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((p[0]-e.a[0])*dx+(p[1]-e.a[1])*dy)/(e.len*e.len)));return Math.hypot(p[0]-e.a[0]-t*dx,p[1]-e.a[1]-t*dy)}
export function classifySourceAbsence(index,sample,{insidePacks,sourceEnvelope}={}){
 ck(typeof insidePacks==='boolean'&&Array.isArray(sourceEnvelope)&&sourceEnvelope.length===4&&sourceEnvelope.every(Number.isFinite)&&sourceEnvelope[0]<=sourceEnvelope[2]&&sourceEnvelope[1]<=sourceEnvelope[3],'CONTEXT');
 const strict=matchHistoricalSample(index,sample),base={status:strict.status,lengthM:strict.lengthM,packScope:insidePacks?'INSIDE-PACKS':'OUTSIDE-PACKS',...guards()};
 if(strict.status!=='NO-SOURCE-CANDIDATE')return {...base,absenceDetail:null,tagReason:strict.status==='UNIQUE-SOURCE-CHAIN'?strict.tagReason:null};
 const {a,b}=sample,mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],ux=(b[0]-a[0])/strict.lengthM,uy=(b[1]-a[1])/strict.lengthM;
 const env=mid[0]<sourceEnvelope[0]||mid[0]>sourceEnvelope[2]||mid[1]<sourceEnvelope[1]||mid[1]>sourceEnvelope[3]?'OUTSIDE-SOURCE-LINE-ENVELOPE':'INSIDE-SOURCE-LINE-ENVELOPE';
 const x=Math.floor(mid[0]/P.cellM),y=Math.floor(mid[1]/P.cellM),n=Math.ceil(radii[1]/P.cellM),seen=new Set();let min=Infinity,alignedMin=Infinity;
 for(let i=x-n;i<=x+n;i++)for(let j=y-n;j<=y+n;j++)for(const e of index.grid.get(i+','+j)??[]){
  if(seen.has(e.key))continue;seen.add(e.key);const d=gap(mid,e);if(d>radii[1])continue;
  min=Math.min(min,d);const dot=(ux*(e.b[0]-e.a[0])+uy*(e.b[1]-e.a[1]))/e.len;
  if(!e.conflict&&Math.abs(dot)>=cos)alignedMin=Math.min(alignedMin,d);
 }
 ck(min>P.toleranceM,'STRICT-ABSENCE-CONTRADICTION');
 let proximity;if(alignedMin<=radii[0])proximity='ALIGNED-8-16M';else if(alignedMin<=radii[1])proximity='ALIGNED-16-30M';else if(min<=radii[0])proximity='UNALIGNED-8-16M';else if(min<=radii[1])proximity='UNALIGNED-16-30M';else proximity='NO-LINE-WITHIN-30M';
 return {...base,absenceDetail:{envelopeScope:env,proximity},...guards()};
}
