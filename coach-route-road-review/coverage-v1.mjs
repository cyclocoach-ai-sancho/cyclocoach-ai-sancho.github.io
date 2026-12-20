// Diagnostic length-weighted coverage of observed trace on retained graph; not map matching or routing.
import {forward} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {policy} from './view.mjs';
const valid=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=85&&Math.abs(p.lon)<=180&&!(p.lat===0&&p.lon===0);
const pt=p=>forward(p.lat,p.lon),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const ck=(b,m)=>{if(!b)throw Error(m)};
const categories=['outside','noRetainedAxis','directionMismatch','ambiguous','nearDirected'];
function classify(index,xy,u){
 const es=index.grid.get(Math.floor(xy[0]/policy.cell)+','+Math.floor(xy[1]/policy.cell))??[],physical=new Set();let near=false;
 for(const e of es){const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((xy[0]-e.a[0])*dx+(xy[1]-e.a[1])*dy)/(e.len*e.len)));if(dist(xy,[e.a[0]+t*dx,e.a[1]+t*dy])>policy.tolerance)continue;near=true;if((u[0]*dx+u[1]*dy)/e.len>=Math.cos(Math.PI/4))physical.add(e.physical)}
 return physical.size>1?'ambiguous':physical.size===1?'nearDirected':near?'directionMismatch':'noRetainedAxis';
}
export function coverage(index,segments,boxes){
 ck(Array.isArray(segments)&&Array.isArray(boxes)&&boxes.length>0&&boxes.length<=1000&&boxes.every(b=>b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3]),'ZONES');
 let points=0,total=0,gap=0,gapPairs=0,invalidPairs=0,samples=0;
 const lengths=Object.fromEntries(categories.map(k=>[k,0]));
 for(const seg of segments){ck(Array.isArray(seg),'TRACE');points+=seg.length;ck(points<=100000,'POINTS');
  for(let i=1;i<seg.length;i++){const a=seg[i-1],b=seg[i];if(!valid(a)||!valid(b)){invalidPairs++;continue}
   let x,y;try{x=pt(a);y=pt(b)}catch{invalidPairs++;continue}const d=dist(x,y);if(d>policy.maxGap){gap+=d;gapPairs++;continue}if(d<.001)continue;
   const n=Math.ceil(d/policy.step),u=[(y[0]-x[0])/d,(y[1]-x[1])/d];total+=d;
   for(let j=0;j<n;j++){ck(++samples<=200000,'BUDGET');const f=(j+.5)/n,lat=a.lat+(b.lat-a.lat)*f,lon=a.lon+(b.lon-a.lon)*f,inside=boxes.some(([south,west,north,east])=>lat>=south&&lat<=north&&lon>=west&&lon<=east);
    lengths[inside?classify(index,[x[0]+(y[0]-x[0])*f,x[1]+(y[1]-x[1])*f],u):'outside']+=d/n;
   }
  }
 }
 return {lengthM:total,excludedGapM:gap,gapPairs,invalidPairs,samples,lengths,coveredNearbyM:lengths.nearDirected+lengths.ambiguous,withinBoxesM:total-lengths.outside,roadIdentityProven:false,filterReasonProven:false,activationAuthorized:false};
}
