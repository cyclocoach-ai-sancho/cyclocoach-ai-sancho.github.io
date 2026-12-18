// R24A: pilot segmentation of observed FIT geometry, not a road-grade certificate.
import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {readFIT,records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {qualify,selectGate} from '../migration/legacy/banc-r8h-durees/timing.mjs';
export const policy=Object.freeze({version:'R24B-pilot-v2',blockMeters:50,maxBlockSeconds:120,maxGrade:30,strongGrade:2,bridgeMaxBlocks:1,minMeters:300,minNetRise:15,minMeanGrade:2.5,minStrongBlocks:3,minSeconds:60});
const valid=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b,check=(x,m)=>{if(!x)throw Error(m)};
const gps=r=>valid(r.lat,-90,90)&&valid(r.lon,-180,180)&&!(r.lat===0&&r.lon===0);
export function geoDistance(a,b){
 const rad=Math.PI/180,lat1=a[0]*rad,lat2=b[0]*rad,dl=(b[0]-a[0])*rad,dn=(b[1]-a[1])*rad;
 const h=Math.sin(dl/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dn/2)**2;
 return 6371000*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
function makeBlock(pairs,meters,rise,window){
 const first=pairs[0].a,last=pairs.at(-1).b;let hs=0,hr=0,cs=0,cad=0,ps=0,pos=0,gpsMeters=0,gpsOK=true;
 for(const {a,b} of pairs){
  if(gps(a)&&gps(b)){const d=geoDistance([a.lat,a.lon],[b.lat,b.lon]);gpsMeters+=d;if(d>Math.max(25,3*(b.distance-a.distance)+5))gpsOK=false}else gpsOK=false;
  if([a.hr,b.hr].every(x=>valid(x,35,220))){hs++;hr+=(a.hr+b.hr)/2}
  if([a.cadence,b.cadence].every(x=>valid(x,0,200))){cs++;cad+=(a.cadence+b.cadence)/2;if(a.cadence>0&&b.cadence>0){ps++;pos+=(a.cadence+b.cadence)/2}}
 }
 return {window,start:first.time,end:last.time,from:first.distance,to:last.distance,meters,rise,grade:100*rise/meters,seconds:pairs.length,hs,hr,cs,cad,ps,pos,gpsPresent:pairs.every(({a,b})=>gps(a)&&gps(b)),gpsMeters,gpsOK,startGPS:gps(first)?[first.lat,first.lon]:null,endGPS:gps(last)?[last.lat,last.lon]:null};
}
export function geometryBlocks(rows,windows,active=()=>true){
 const counts=new Map();for(const r of rows)if(Number.isSafeInteger(r.time))counts.set(r.time,(counts.get(r.time)??0)+1);
 const unique=r=>Number.isSafeInteger(r.time)&&counts.get(r.time)===1;
 let wi=0,pairs=[],meters=0;const blocks=[];
 const reset=()=>{pairs=[];meters=0};
 for(let i=0;i<rows.length-1;i++){
  if(i%4096===0)check(active(),'INTERROMPU');const a=rows[i],b=rows[i+1],previous=wi;
  while(wi<windows.length&&windows[wi][1]<=a.time)wi++;if(wi!==previous)reset();
  const w=windows[wi],dx=b.distance-a.distance,dz=b.alt-a.alt;
  if(!w||!unique(a)||!unique(b)||b.time-a.time!==1||a.time<w[0]||b.time>w[1]||!valid(a.distance,0,3e8)||!valid(b.distance,0,3e8)||!valid(dx,.01,30)||!valid(a.alt,-500,9000)||!valid(b.alt,-500,9000)||Math.abs(dz)>5){reset();continue}
  if(pairs.length&&pairs.at(-1).b!==a)reset();
  pairs.push({a,b,dz});meters+=dx;if(pairs.length>policy.maxBlockSeconds){reset();continue}if(meters<policy.blockMeters)continue;
  const rise=pairs.reduce((s,p)=>s+p.dz,0);if(Math.abs(100*rise/meters)<=policy.maxGrade)blocks.push(makeBlock(pairs,meters,rise,wi));reset();
 }
 check(active(),'INTERROMPU');return blocks;
}
export function candidatesFromBlocks(blocks,primaryId,mode){
 check(/^[a-f0-9]{64}$/.test(primaryId),'IDENTITE');
 const out=[];let run=[],bridge=null,previous=null;
 const contiguous=(a,b)=>a&&a.window===b.window&&a.end===b.start&&Math.abs(a.to-b.from)<1e-6;
 function flush(){
  if(run.length){
   const sum=k=>run.reduce((s,b)=>s+b[k],0),first=run[0],last=run.at(-1),meters=sum('meters'),rise=sum('rise'),seconds=sum('seconds'),strong=run.filter(b=>b.grade>=policy.strongGrade).length,grade=100*rise/meters;
   if(meters>=policy.minMeters&&rise>=policy.minNetRise&&grade>=policy.minMeanGrade&&seconds>=policy.minSeconds&&strong>=policy.minStrongBlocks){
    check(last.end-first.start===seconds&&Math.abs(last.to-first.from-meters)<1e-5,'CONTINUITE');const hs=sum('hs'),cs=sum('cs'),ps=sum('ps'),heart=hs?sum('hr')/hs:null,cadence=cs?sum('cad')/cs:null;
    const gpsMeters=sum('gpsMeters'),gpsQualified=run.every(b=>b.gpsOK)&&gpsMeters>=meters*.65&&gpsMeters<=meters*1.5;
    const trace=gpsQualified?[{distance:0,gps:first.startGPS},...run.map(b=>({distance:b.to-first.from,gps:b.endGPS}))]:null;
    out.push({trace,gpsQualified,passageKey:primaryId+':'+first.start+':'+last.end+':'+policy.version,mode,start:first.start,end:last.end,from:first.from,to:last.to,meters,netRise:rise,grade,seconds,blocks:run.length,strongBlocks:strong,vam:rise/seconds*3600,heart,heartSeconds:hs,cadence,cadenceSeconds:cs,positiveCadence:ps?sum('pos')/ps:null,positiveSeconds:ps,ratio:hs===seconds&&heart>0?rise/seconds*3600/heart:null,gpsPresent:run.every(b=>b.gpsPresent),startGPS:first.startGPS,endGPS:last.endGPS,geographicIdentity:null,roadGradeVerified:false,recordAuthorized:false});
   }
  }
  run=[];bridge=null;
 }
 for(const b of blocks){
  if(previous&&!contiguous(previous,b))flush();
  if(b.grade>=policy.strongGrade){if(bridge&&run.length)run.push(bridge);bridge=null;run.push(b)}
  else if(b.grade>=0&&run.length&&!bridge)bridge=b;
  else flush();
  previous=b;
 }
 flush();return out;
}
export function analyzeMessages(m,kind,primaryId,gate,ordered,verifiedGeometry,{active=()=>true}={}){
 const eligible=kind==='road'&&ordered&&gate.windows.length>0;
 const blocks=geometryBlocks(records(m),eligible?gate.windows:[],active),seconds=blocks.reduce((s,b)=>s+b.seconds,0),passages=candidatesFromBlocks(blocks,primaryId,gate.mode);
 check(seconds<=verifiedGeometry&&passages.reduce((s,p)=>s+p.seconds,0)<=seconds,'GEOMETRIE');
 return {schema:'R24B-climb-candidates-v2',policy,kind,mode:gate.mode,eligible,geometrySeconds:seconds,passages,activationAuthorized:false,geographicGrouping:false,optimalCadence:null,roadGradeVerified:false};
}
export function analyzeClimbs(raw,kind,primaryId,{active=()=>true}={}){
 const b=raw.slice().buffer;checkEnvelope(b);const m=readFIT(b),gate=selectGate(m),q=qualify(m,kind,{gate,active});
 return analyzeMessages(m,kind,primaryId,gate,q.ordered,q.result.seconds.roadGeometry,{active});
}
