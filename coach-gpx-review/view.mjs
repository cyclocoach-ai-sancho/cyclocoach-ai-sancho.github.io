import {metres} from '../coach-route-weather/legacy/gpx.mjs';
import {compare,policy} from '../coach-route-memory/view.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,R=6371000,STEP=policy.sampleMetres,MAX=300000;
const pos=p=>finite(p?.lat)&&Math.abs(p.lat)<=85&&finite(p.lon)&&Math.abs(p.lon)<=180;
const altitude=p=>finite(p.ele)&&p.ele>=-500&&p.ele<=9000;
const ecef=p=>{const a=p.lat*Math.PI/180,b=p.lon*Math.PI/180,c=Math.cos(a);return [R*c*Math.cos(b),R*c*Math.sin(b),R*Math.sin(a)]};
const interpolate=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
const band=g=>g<-.5?0:Math.round(g)<=0?1:Math.round(g)<=2?2:Math.round(g)<=4?3:Math.round(g)<=6?4:Math.round(g)<=8?5:Math.round(g)<=10?6:7;
const labels=['Descente','0 %','1–2 %','3–4 %','5–6 %','7–8 %','9–10 %','11 % et +','Inconnue'];
export function analyze(item){
 ck(item?.type==='trace'&&Array.isArray(item.segments)&&item.segments.length===1&&item.segments[0].length>=2&&item.segments[0].length<=100000,'TRACE');
 const pts=item.segments[0];ck(pts.every(pos),'COORDONNEES');
 let total=0,chunk=0,first=null,last=null,qualified=0,buf=[],gain=0,altMetres=0,block=0,blockRise=0,blockKnown=true;const bands=labels.map(label=>({label,metres:0}));
 function sampleFlush(){if(chunk>=5&&first&&last){const d=Math.hypot(...last.map((v,i)=>v-first[i]));if(d>=chunk*.5&&d<=chunk*1.6){buf.push(...interpolate(first,last,.5),...last.map((v,i)=>(v-first[i])/d),chunk);qualified+=chunk}}chunk=0;first=last=null}
 function gradeFlush(){if(block>0){const g=blockKnown&&block>=30?100*blockRise/block:null;bands[g===null||Math.abs(g)>35?8:band(g)].metres+=block}block=0;blockRise=0;blockKnown=true}
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],d=metres(a,b);ck(finite(d)&&d<=250,'LACUNE');if(d===0)continue;
  total+=d;ck(total<=MAX,'DISTANCE');
  const x=ecef(a),y=ecef(b);let at=0;
  while(at<d-1e-8){const part=Math.min(STEP-chunk,d-at);if(!first)first=interpolate(x,y,at/d);last=interpolate(x,y,(at+part)/d);chunk+=part;at+=part;if(chunk>=STEP-1e-8)sampleFlush()}
  const known=altitude(a)&&altitude(b),dz=known?b.ele-a.ele:0;if(known){altMetres+=d;gain+=Math.max(0,dz)}
  at=0;while(at<d-1e-8){const part=Math.min(100-block,d-at);block+=part;blockRise+=dz*part/d;blockKnown&&=known;at+=part;if(block>=100-1e-8)gradeFlush()}
 }
 sampleFlush();gradeFlush();ck(total>=1000,'DISTANCE');
 return {distanceKm:total/1000,altitudeCoverage:altMetres/total,rawAscentMetres:altMetres>=total-1e-6?gain:null,bands:bands.map(x=>({label:x.label,km:x.metres/1000})),sample:{metres:qualified,coverage:qualified/total,samples:new Float64Array(buf)},roadIdentityProven:false,routeAuthorized:false,activationAuthorized:false};
}
export function fixtureTrace(){return {type:'trace',name:'Trace fictive',segments:[Array.from({length:25},(_,i)=>({lat:48+i*.0005,lon:2,ele:100+i*2}))]}}
export function reviewTrace(item,archive,now,{fixture=false}={}){
 ck(archive?.activationAuthorized===false&&Array.isArray(archive.routes)&&finite(now),'ARCHIVE');
 const p=analyze(item);const {sample,...summary}=p;
 const candidate={...sample,distanceCm:Math.round(p.distanceKm*100000),date:null,startMs:now,endMs:now+1};
 // GPX is a candidate geometry, not an activity or FIT. Synthetic trace never interrogates personal history.
 const previous=fixture?[{...sample,date:'FICTIF',startMs:now-2000,endMs:now-1000}]:archive.routes;
 const v=compare({routes:[candidate,...previous]},0);
 return {...summary,fixture,proximity:{prior:v.prior,usable:v.usable,incomplete:v.incomplete,omitted:v.omitted,observedKm:v.current.observedKm,coverage:v.current.coverage,matchedKm:v.matchedKm,matchedPercent:v.matchedPercent,best:v.best},archiveCompletenessKnown:false,noveltyProven:false,automaticPrescription:false,routeGuidanceActive:false,networkUsed:false};
}
