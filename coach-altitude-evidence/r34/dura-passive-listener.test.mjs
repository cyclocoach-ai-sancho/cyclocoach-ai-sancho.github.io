import test from 'node:test';
import assert from 'node:assert/strict';
import {listenDuraPassively,DURA_CHANNELS} from './dura-passive-listener.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const auth={explicit:true,atRest:true,isolatedTest:true,secureContext:true,listenMs:20,operationMs:100};
function fixture({name='COROS DURA',preconnected=false,missing=[],badIdentity=false,denied=false,lateConnect=0,lateSubscribe=0,emit=true,disconnectDuring=false}={}){
 const trace=[],device=new EventTarget();
 let connected=preconnected,reads=0,rawReads=0,writes=0,subscriptions=0;
 Object.assign(device,{name,id:'NOT-TO-BE-EXPOSED'});
 const chars=DURA_CHANNELS.map((row,i)=>{
  const c=new EventTarget();
  Object.assign(c,{uuid:badIdentity&&i===0?'incorrect':row.notify,properties:{notify:true},
   value:{byteLength:4+i,get buffer(){rawReads++;throw Error('raw prohibited')}},
   async startNotifications(){trace.push('subscribe:'+i);subscriptions++;if(lateSubscribe)await delay(lateSubscribe);
    if(emit){c.dispatchEvent(new Event('characteristicvaluechanged'));c.dispatchEvent(new Event('characteristicvaluechanged'))}
    if(disconnectDuring){connected=false;device.dispatchEvent(new Event('gattserverdisconnected'))}
    return c},
   async readValue(){reads++;throw Error('read forbidden')},
   async writeValue(){writes++;throw Error('write forbidden')}
  });return c;
 });
 const gatt={get connected(){return connected},async connect(){trace.push('connect');if(lateConnect)await delay(lateConnect);connected=true;return this},
 disconnect(){trace.push('disconnect');connected=false;device.dispatchEvent(new Event('gattserverdisconnected'))},
 async getPrimaryService(uuid){trace.push('service:'+uuid);const i=DURA_CHANNELS.findIndex(c=>c.service===uuid);
  if(denied)throw new DOMException('private','SecurityError');
  if(missing.includes(i))throw new DOMException('absent','NotFoundError');
  assert.ok(i>=0);return {uuid,async getCharacteristic(id){assert.equal(id,DURA_CHANNELS[i].notify);return chars[i]}}
 }};
 device.gatt=gatt;
 const bluetooth={async requestDevice(options){trace.push('chooser');assert.deepEqual(options.optionalServices,DURA_CHANNELS.map(c=>c.service));return device}};
 return {bluetooth,trace,device,chars,get connected(){return connected},metrics:()=>({reads,rawReads,writes,subscriptions})};
}
test('all four authorization conditions required and no chooser on failure',async()=>{
 for(const key of ['explicit','atRest','isolatedTest','secureContext']){
  const f=fixture(),r=await listenDuraPassively({...auth,[key]:false,bluetooth:f.bluetooth});
  assert.equal(r.status,'BLOCKED-NO-EXPLICIT-ISOLATED-TEST');assert.deepEqual(f.trace,[]);
 }
});
test('three exact optional service ids, notification counts, lengths and no raw, reads or writes',async()=>{
 const f=fixture(),r=await listenDuraPassively({...auth,bluetooth:f.bluetooth});
 assert.equal(r.status,'WINDOW-COMPLETE');assert.equal(r.observedNotificationCount,6);
 assert.deepEqual(r.channels.map(c=>[c.status,c.count,c.totalBytes,c.minBytes,c.maxBytes]),[
  ['SUBSCRIBED',2,8,4,4],['SUBSCRIBED',2,10,5,5],['SUBSCRIBED',2,12,6,6]]);
 assert.ok(r.channels.every(c=>c.firstMs!==null&&c.lastMs>=c.firstMs&&c.maxGapMs>=0));
 assert.deepEqual(f.metrics(),{reads:0,rawReads:0,writes:0,subscriptions:3});assert.equal(f.connected,false);
 assert.equal(r.liveTelemetryEstablished,false);assert.equal(r.gradeAvailable,false);assert.equal(r.coachActivationAllowed,false);
 assert.equal(r.navigationSource,'PHONE-GPS');assert.equal(r.payloadRetained,false);
 assert.doesNotMatch(JSON.stringify(r),/NOT-TO-BE-EXPOSED|COROS DURA/);
});
test('no notification does not imply no possible telemetry',async()=>{
 const f=fixture({emit:false}),r=await listenDuraPassively({...auth,bluetooth:f.bluetooth});
 assert.equal(r.status,'WINDOW-COMPLETE');assert.equal(r.observedNotificationCount,0);assert.equal(r.liveTelemetryEstablished,false);
 assert.ok(r.channels.every(c=>c.lastMs===null&&c.status==='SUBSCRIBED'));
});
test('missing channel reported separately; other channels examined',async()=>{
 const f=fixture({missing:[1]}),r=await listenDuraPassively({...auth,bluetooth:f.bluetooth});
 assert.equal(r.status,'WINDOW-COMPLETE');assert.equal(r.channels[1].status,'NOT-FOUND');assert.equal(r.observedNotificationCount,4);
});
test('no available channels cleanly stops',async()=>{
 const f=fixture({missing:[0,1,2]}),r=await listenDuraPassively({...auth,bluetooth:f.bluetooth});
 assert.equal(r.status,'NO-SUBSCRIPTION');assert.equal(f.connected,false);
});
test('wrong device is not connected',async()=>{
 const f=fixture({name:'Other'}),r=await listenDuraPassively({...auth,bluetooth:f.bluetooth});
 assert.equal(r.status,'WRONG-OR-UNIDENTIFIED-DEVICE');assert.deepEqual(f.trace,['chooser']);
});
test('preexisting connection is not touched',async()=>{
 const f=fixture({preconnected:true}),r=await listenDuraPassively({...auth,bluetooth:f.bluetooth});
 assert.equal(r.status,'ALREADY-CONNECTED-STOP');assert.equal(f.connected,true);assert.deepEqual(f.trace,['chooser']);
});
test('unexpected characteristic identity stops rather than trying other services',async()=>{
 const f=fixture({badIdentity:true}),r=await listenDuraPassively({...auth,bluetooth:f.bluetooth});
 assert.equal(r.status,'ERROR');assert.equal(r.channels[0].status,'UNEXPECTED-IDENTITY');assert.equal(f.metrics().subscriptions,0);assert.equal(f.connected,false);
});
test('permission denial stops without probing further',async()=>{
 const f=fixture({denied:true}),r=await listenDuraPassively({...auth,bluetooth:f.bluetooth});
 assert.equal(r.status,'ACCESS-DENIED');assert.equal(f.trace.filter(x=>x.startsWith('service:')).length,1);assert.equal(f.connected,false);
});
test('abort before selection returns avoids contact with device',async()=>{
 const f=fixture(),c=new AbortController(),b={async requestDevice(){c.abort();return f.device}};
 const r=await listenDuraPassively({...auth,bluetooth:b,signal:c.signal});assert.equal(r.status,'USER-STOP');assert.deepEqual(f.trace,[]);
});
test('late connect after abort is disconnected',async()=>{
 const f=fixture({lateConnect:50}),c=new AbortController();
 const pending=listenDuraPassively({...auth,bluetooth:f.bluetooth,signal:c.signal});await delay(5);c.abort();
 const r=await pending;assert.equal(r.status,'USER-STOP');await delay(65);
 assert.equal(f.connected,false);assert.equal(f.metrics().subscriptions,0);assert.deepEqual(f.trace,['chooser','connect','disconnect']);
});
test('late notification subscription after timeout cannot count packets',async()=>{
 const f=fixture({lateSubscribe:50}),r=await listenDuraPassively({...auth,operationMs:15,bluetooth:f.bluetooth});
 assert.equal(r.status,'TIMEOUT');assert.equal(r.observedNotificationCount,0);await delay(60);
 assert.equal(f.connected,false);assert.equal(r.observedNotificationCount,0);
});
test('disconnect event stops all remaining subscriptions',async()=>{
 const f=fixture({disconnectDuring:true}),r=await listenDuraPassively({...auth,bluetooth:f.bluetooth});
 assert.equal(r.status,'DISCONNECTED');assert.equal(f.metrics().subscriptions,1);assert.equal(f.connected,false);
});
test('abort listening removes all listeners and disconnects',async()=>{
 const f=fixture(),c=new AbortController();
 const r=await listenDuraPassively({...auth,bluetooth:f.bluetooth,listenMs:500,signal:c.signal,
  onProgress:p=>{if(p.phase==='LISTENING')c.abort()}});
 assert.equal(r.status,'USER-STOP');assert.equal(f.connected,false);
 for(const ch of f.chars)ch.dispatchEvent(new Event('characteristicvaluechanged'));
 assert.equal(r.observedNotificationCount,6);
});
test('unavailable bluetooth and invalid time bounds',async()=>{
 assert.equal((await listenDuraPassively(auth)).status,'WEB-BLUETOOTH-UNAVAILABLE');
 const f=fixture();assert.equal((await listenDuraPassively({...auth,bluetooth:f.bluetooth,listenMs:0})).status,'INVALID-TIMEOUT');assert.deepEqual(f.trace,[]);
});
