// R32R — native free-ride data model, independent of planned GPX, FIT and
// compact passive evidence. Fixture-only persistence in store.mjs.
import {canonicalV4,digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
export const schema='CCAI-native-activity-journal-v1';
export const limits=Object.freeze({gpsAgeMs:10000,gpsAccuracyM:25,bleAgeMs:3500,maxSampleGapMs:3000,maxStepSpeedMps:25,maxBatch:60});
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,integer=Number.isSafeInteger;
export const validId=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
export const validDigest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ms=x=>integer(x)&&x>=0,range=(x,a,b)=>finite(x)&&x>=a&&x<=b,number=(x,a,b)=>range(x,a,b)?x:null;
const exact=(a,b)=>canonicalV4(a)===canonicalV4(b);
const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k));
const guards=()=>({navigationAuthorized:false,activationAuthorized:false,coachPrescriptionActive:false,cadenceTarget:null});
const gpsFields=['status','timestamp','lat','lon','accuracyM','altitudeM','altitudeAccuracyM','speedMps'];
const blankGPS=(status,timestamp=null)=>({status,timestamp,lat:null,lon:null,accuracyM:null,altitudeM:null,altitudeAccuracyM:null,speedMps:null});
function gps(position,t){
 if(position==null)return blankGPS('ABSENT');
 const p=position.coords??position,at=position.timestamp;
 if(!ms(at)||at>t||t-at>limits.gpsAgeMs)return blankGPS('STALE-OR-CLOCK',ms(at)?at:null);
 const accuracyM=number(p.accuracy,0,100000);
 if(!range(p.latitude??p.lat,-90,90)||!range(p.longitude??p.lon,-180,180)||!finite(accuracyM)||accuracyM<=0)return blankGPS('INVALID',at);
 return {status:accuracyM<=limits.gpsAccuracyM?'OBSERVED':'INACCURATE',timestamp:at,lat:p.latitude??p.lat,lon:p.longitude??p.lon,accuracyM,
  altitudeM:number(p.altitude??p.ele,-500,9000),altitudeAccuracyM:number(p.altitudeAccuracy,0,100000),speedMps:number(p.speed,0,limits.maxStepSpeedMps)};
}
const blankBLE=status=>({status,timestamp:null,value:null,zeroConfirmed:false});
function ble(sample,t,kind){
 if(!sample||sample.linked!==true)return blankBLE('UNLINKED');
 if(sample.valid!==true)return blankBLE('UNAVAILABLE');
 if(!ms(sample.timestamp)||sample.timestamp>t||t-sample.timestamp>limits.bleAgeMs)return blankBLE('STALE-OR-CLOCK');
 const v=sample.value,ok=kind==='heart'?range(v,25,250):range(v,15,220)||v===0&&sample.zeroConfirmed===true;
 return ok?{status:'OBSERVED',timestamp:sample.timestamp,value:v,zeroConfirmed:kind==='cadence'&&v===0&&sample.zeroConfirmed===true}:blankBLE('UNAVAILABLE');
}
export function normalizeSample({at,position=null,heart=null,cadence=null}={}){
 ck(ms(at),'CLOCK');
 return {kind:'SAMPLE',at,gps:gps(position,at),heart:ble(heart,at,'heart'),cadence:ble(cadence,at,'cadence')};
}
function verifyGPS(g,t){
 ck(keys(g,gpsFields)&&['ABSENT','STALE-OR-CLOCK','INVALID','OBSERVED','INACCURATE'].includes(g.status),'GPS-SCHEMA');
 if(['ABSENT','STALE-OR-CLOCK','INVALID'].includes(g.status)){
  ck(exact(g,blankGPS(g.status,g.timestamp))&&(g.timestamp===null||ms(g.timestamp)),'GPS-ABSENT');
  if(g.status==='ABSENT')ck(g.timestamp===null,'GPS-ABSENT');
  if(g.status==='INVALID')ck(ms(g.timestamp)&&g.timestamp<=t&&t-g.timestamp<=limits.gpsAgeMs,'GPS-TIME');
  if(g.status==='STALE-OR-CLOCK')ck(g.timestamp===null||g.timestamp>t||t-g.timestamp>limits.gpsAgeMs,'GPS-STALE');
  return
 }
 ck(ms(g.timestamp)&&g.timestamp<=t&&t-g.timestamp<=limits.gpsAgeMs&&range(g.lat,-90,90)&&range(g.lon,-180,180)&&range(g.accuracyM,0,100000)&&g.accuracyM>0&&(g.status==='OBSERVED')===(g.accuracyM<=limits.gpsAccuracyM),'GPS-VALUE');
 for(const [k,a,b] of [['altitudeM',-500,9000],['altitudeAccuracyM',0,100000],['speedMps',0,limits.maxStepSpeedMps]])ck(g[k]===null||range(g[k],a,b),'GPS-VALUE')
}
function verifyBLE(b,t,kind){
 ck(keys(b,['status','timestamp','value','zeroConfirmed'])&&['UNLINKED','UNAVAILABLE','STALE-OR-CLOCK','OBSERVED'].includes(b.status),'BLE-SCHEMA');
 if(b.status!=='OBSERVED'){ck(exact(b,blankBLE(b.status)),'BLE-ABSENT');return}
 ck(ms(b.timestamp)&&b.timestamp<=t&&t-b.timestamp<=limits.bleAgeMs&&(kind==='heart'?range(b.value,25,250)&&b.zeroConfirmed===false:range(b.value,15,220)&&b.zeroConfirmed===false||b.value===0&&b.zeroConfirmed===true),'BLE-VALUE')
}
function validateEvent(e,previous){
 ck(e&&ms(e.at)&&(!previous||e.at>previous.lastAt),'EVENT-CLOCK');
 if(!previous){ck(keys(e,['kind','at','provenance'])&&e.kind==='START'&&['FIXTURE','DEVICE'].includes(e.provenance),'START');return 'RECORDING'}
 if(e.kind==='SAMPLE'){ck(previous.status==='RECORDING'&&keys(e,['kind','at','gps','heart','cadence']),'SAMPLE-STATE');verifyGPS(e.gps,e.at);verifyBLE(e.heart,e.at,'heart');verifyBLE(e.cadence,e.at,'cadence');return 'RECORDING'}
 ck(keys(e,['kind','at']),'CONTROL');
 if(e.kind==='PAUSE'||e.kind==='INTERRUPT'){ck(previous.status==='RECORDING','PAUSE-STATE');return e.kind==='PAUSE'?'PAUSED':'INTERRUPTED'}
 if(e.kind==='RESUME'){ck(['PAUSED','INTERRUPTED'].includes(previous.status),'RESUME-STATE');return 'RECORDING'}
 if(e.kind==='STOP'){ck(['RECORDING','PAUSED','INTERRUPTED'].includes(previous.status),'STOP-STATE');return 'STOPPED'}
 throw Error('EVENT')
}
export function validateHeader(h){
 ck(keys(h,['schema','id','mode','provenance','startAt','lastAt','status','count','head'])&&h.schema===schema&&validId(h.id)&&h.mode==='FREE-GPS'&&['FIXTURE','DEVICE'].includes(h.provenance)&&ms(h.startAt)&&ms(h.lastAt)&&h.lastAt>=h.startAt&&['RECORDING','PAUSED','INTERRUPTED','STOPPED'].includes(h.status)&&integer(h.count)&&h.count>0&&validDigest(h.head),'HEADER');return h
}
async function advance(previous,id,event){
 ck(validId(id)&&(!previous||validateHeader(previous).id===id),'IDENTITY');
 const status=validateEvent(event,previous),seq=previous?.count??0,prior=previous?.head??null;
 const cloned=structuredClone(event),digest=await digestText(canonicalV4([schema,id,seq,prior,cloned]));
 const row={id,seq,prior,event:cloned,digest},header={schema,id,mode:'FREE-GPS',provenance:previous?.provenance??cloned.provenance,startAt:previous?.startAt??cloned.at,lastAt:cloned.at,status,count:seq+1,head:digest};
 validateHeader(header);return {row,header}
}
export async function beginJournal(id,startAt,{provenance}={}){return advance(null,id,{kind:'START',at:startAt,provenance})}
export async function appendJournal(header,events){
 validateHeader(header);ck(Array.isArray(events)&&events.length>0&&events.length<=limits.maxBatch,'BATCH');
 let h=structuredClone(header);const rows=[];
 for(const event of structuredClone(events)){const x=await advance(h,h.id,event);rows.push(x.row);h=x.header}
 return {header:h,rows}
}
export async function verifyJournal(header,rows){
 validateHeader(header);ck(Array.isArray(rows)&&rows.length===header.count,'COUNT');
 header=structuredClone(header);rows=structuredClone(rows);let h=null;
 for(const row of rows){const x=await advance(h,header.id,row?.event);ck(exact(row,x.row),'JOURNAL-DIGEST');h=x.header}
 ck(exact(header,h),'HEADER-DIGEST');return {verified:true,header:h,rows,...guards()}
}
