// R35I — volatile fixture-only instrumentation of the existing phone pipeline.
// No GATT subscription, GPS watch, account, storage, raw data capture or coach.
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
const fields=Object.freeze({heart:'heart',cadence:'cadence',speed:'gps',altitude:'gps'});
const flags=()=>({fixtureOnly:true,physicalQualified:false,gradeQualified:false,activationAuthorized:false,coachPrescriptionActive:false,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null,physicalMeasurementAt:null,endToEndLatencyMs:null,packetLossMeasured:false});
const stamp=(kind,r)=>kind==='heart'?r.at:r.eventAt;
export function createReceiptTimingFixture({fixtureOnly=false,monotonic,clockUncertaintyMs}={}){
 ck(fixtureOnly===true&&typeof monotonic==='function'&&Number.isSafeInteger(clockUncertaintyMs)&&clockUncertaintyMs>=0,'FIXTURE-CLOCK');
 let last=-Infinity,active=true,generation=0;const tokens=new Map(),highest=new Map(),readers=new Map(),tickets=new WeakMap();
 const counts={heart:{callbacks:0,origins:0,repeated:0,invalid:0},cadence:{callbacks:0,origins:0,repeated:0,invalid:0},gps:{callbacks:0,origins:0,repeated:0,invalid:0}};
 function clear(){tokens.clear();generation++}
 function tick(){const t=monotonic();if(!finite(t)||t<0||t<last){clear();active=false;throw Error('MONOTONIC-CLOCK')}last=t;return t}
 const invalidate=kind=>tokens.delete(kind);
 function wrapBleReader(kind,reader){
  ck(active&&['heart','cadence'].includes(kind)&&!readers.has(kind)&&reader&&typeof reader.feed==='function'&&typeof reader.reset==='function','FIXTURE-READER');
  const feed=reader.feed,reset=reader.reset;
  readers.set(kind,reader);
  // Hook existing feed/reset only. No additional notification listener.
  reader.reset=function(...args){invalidate(kind);return reset.apply(this,args)};
  reader.feed=function(value,receivedAt){
   if(!active)return feed.call(this,value,receivedAt);
   const entered=tick(),c=counts[kind],previous=tokens.get(kind);c.callbacks++;
   let result;
   try{result=feed.call(this,value,receivedAt)}catch(e){invalidate(kind);c.invalid++;throw e}
   const decodedAt=tick(),origin=stamp(kind,this);
   if(!result?.valid||!finite(receivedAt)||receivedAt<0||receivedAt>entered||!finite(origin)||origin>receivedAt){invalidate(kind);c.invalid++;return result}
   if(previous&&origin===previous.origin){
    // For CSC identical crank counters reuse the original event, even though
    // packetAt changes. For HRS equal clock stamps are ambiguous, not fresh.
    c.repeated++;
    if(kind==='heart')invalidate(kind);
    return result
   }
   if(origin!==receivedAt||highest.has(kind)&&origin<=highest.get(kind)){invalidate(kind);c.invalid++;return result}
   highest.set(kind,origin);tokens.set(kind,{origin,receivedAt,decodedAt,used:new Set()});c.origins++;
   return result
  };
  return reader
 }
 // Fixture callback wrapper for the existing watchPosition callback. Never
 // starts a watch. Geolocation epoch timestamp is only a correlation key.
 function gpsCallback(accept){
  ck(active&&typeof accept==='function','FIXTURE-GPS-CALLBACK');
  return position=>{
   if(!active)return accept(position);
   const receivedAt=tick(),c=counts.gps,origin=position?.timestamp;c.callbacks++;
   let result;try{result=accept(position)}catch(e){invalidate('gps');c.invalid++;throw e}
   const decodedAt=tick();
   if(!finite(origin)||origin<0||!position?.coords){invalidate('gps');c.invalid++;return result}
   const key=Math.floor(origin);
   if(highest.has('gps')&&key<=highest.get('gps')){c.repeated++;return result}
   highest.set('gps',key);tokens.set('gps',{origin:key,receivedAt,decodedAt,used:new Set()});c.origins++;return result
  }
 }
 function gpsError(){invalidate('gps')}
 function sampleRead(event,anchor){
  ck(active&&event?.kind==='SAMPLE'&&Number.isSafeInteger(anchor?.instantMs)&&finite(anchor?.monotonicMs)&&anchor.monotonicMs>=0,'FIXTURE-SAMPLE-ANCHOR');
  const readAt=tick(),bound={};
  // This method is called synchronously after a single real source.read in
  // a fixture. It binds receipt metadata; it never creates sensor values.
  for(const [field,kind] of Object.entries(fields)){
   const t=tokens.get(kind);
   if(!t)continue;
   if(kind==='gps'){
    const g=event.gps;
    if(g?.status!=='OBSERVED'||g.timestamp!==t.origin||!finite(field==='speed'?g.speedMps:g.altitudeM))continue
   }else if(event[kind]?.status!=='OBSERVED'||stamp(kind,readers.get(kind))!==t.origin||t.origin<anchor.monotonicMs||event[kind].timestamp!==anchor.instantMs+Math.floor(t.origin-anchor.monotonicMs))continue;
   if(readAt>=t.decodedAt)bound[field]=t
  }
  const ticket=Object.freeze({fixtureOnly:true});tickets.set(ticket,{readAt,gen:generation,bound});return ticket
 }
 function consume(ticket){
  ck(active&&tickets.has(ticket),'FIXTURE-READ-TICKET');
  const x=tickets.get(ticket);tickets.delete(ticket);const consumerAt=tick(),out={};
  for(const [field,kind] of Object.entries(fields)){
   const t=x.bound[field],base={field,status:'NO-BOUND-RECEIPT',timestampBasis:kind==='gps'?'GPS-CALLBACK':'BLE-NOTIFICATION-OR-EVENT',receiptToDecodedMs:null,decodedToReadMs:null,readToConsumerMs:null,receiptToConsumerMs:null,receiptAgeUpperMs:null};
   if(x.gen!==generation||!t||tokens.get(kind)!==t){out[field]=base;continue}
   if(t.used.has(field)){out[field]={...base,status:'REPEATED-ORIGINAL-NOT-NEW-EVIDENCE'};continue}
   t.used.add(field);
   const age=consumerAt-t.receivedAt,upper=age+clockUncertaintyMs;
   out[field]={...base,status:upper<2000?'FIXTURE-PHONE-PIPELINE-FRESH':'FIXTURE-PHONE-PIPELINE-STALE',
    receiptToDecodedMs:t.decodedAt-t.receivedAt,decodedToReadMs:x.readAt-t.decodedAt,readToConsumerMs:consumerAt-x.readAt,receiptToConsumerMs:age,receiptAgeUpperMs:upper};
  }
  return {fields:out,clockUncertaintyMs,scope:'RECEIPT-TO-FIXTURE-CONSUMER-ONLY',...flags()}
 }
 function interrupt(){clear()}
 function stop(){clear();active=false}
 function summary(){return {counts:structuredClone(counts),status:active?'FIXTURE-ONLY':'STOPPED',...flags()}}
 return Object.freeze({wrapBleReader,gpsCallback,gpsError,sampleRead,consume,interrupt,stop,summary,...flags()});
}
