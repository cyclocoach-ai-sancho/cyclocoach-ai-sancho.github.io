import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectStandardDuraServices,STANDARD_SERVICES} from './dura-standard-discovery.mjs';
const all={explicit:true,atRest:true,isolatedTest:true,secureContext:true,selectionConfirmed:true,timeoutMs:100};
const uuid=id=>id.toString(16).padStart(8,'0')+'-0000-1000-8000-00805f9b34fb';
function mock({name='COROS DURA',services=[],initiallyConnected=false,connectDelay=0,fail=null}={}){
 const calls=[];let connected=initiallyConnected;
 const gatt={get connected(){return connected},
   async connect(){calls.push('connect');if(connectDelay)await new Promise(r=>setTimeout(r,connectDelay));connected=true;return this},
   disconnect(){calls.push('disconnect');connected=false},
   async getPrimaryService(id){calls.push(id);
     if(fail&&fail.id===id)throw Object.assign(new Error(),{name:fail.name});
     if(!services.includes(id))throw Object.assign(new Error(),{name:'NotFoundError'});
     return {uuid:uuid(id),async getCharacteristics(){return [{
       uuid:uuid(0x2a37),properties:{read:true,notify:true},
       readValue(){throw Error('MUST NOT READ')},writeValue(){throw Error('MUST NOT WRITE')},
       startNotifications(){throw Error('MUST NOT SUBSCRIBE')}
     }]}}
   }};
 return {calls,gatt,bluetooth:{async requestDevice(options){calls.push(options);return {name,gatt}}}};
}
const run=(m,opts={})=>inspectStandardDuraServices({...all,bluetooth:m.bluetooth,...opts});
test('all consent and isolation gates mandatory before any Bluetooth operation',async()=>{
 for(const key of ['explicit','atRest','isolatedTest','secureContext','selectionConfirmed']){
  const m=mock();assert.match((await run(m,{[key]:false})).status,/BLOCKED/);assert.deepEqual(m.calls,[]);
 }
});
test('no Web Bluetooth distinguished from no DURA service',async()=>{
 assert.equal((await inspectStandardDuraServices(all)).status,'WEB-BLUETOOTH-UNAVAILABLE');
});
test('wrong device and existing connection not touched',async()=>{
 for(const [options,status] of [[{name:'Polar H10'},'WRONG-OR-UNIDENTIFIED-DEVICE'],[{initiallyConnected:true},'ALREADY-CONNECTED-STOP']]){
  const m=mock(options);assert.equal((await run(m)).status,status);assert.equal(m.calls.length,1);
 }
});
test('standard services visible, without reading data or claiming a real live source',async()=>{
 const m=mock({services:[0x180d,0x1816]});const r=await run(m);
 assert.equal(r.status,'STANDARD-INVENTORY-COMPLETE');
 assert.deepEqual(m.calls[0].optionalServices,STANDARD_SERVICES.map(([id])=>id));
 assert.equal(r.services.filter(s=>s.status==='STANDARD-SERVICE-VISIBLE').length,2);
 assert.equal(r.services[0].characteristicMetadata[0].notifiable,true);
 assert.equal(m.gatt.connected,false);assert.equal(m.calls.at(-1),'disconnect');
 for(const k of ['deviceIdentityVerified','liveTelemetryEstablished','gradeAvailable','physicalDataQualified','coachActivationAllowed','privateProtocolTested','characteristicValuesRead','absenceConclusive'])assert.equal(r[k],false);
 assert.equal(r.navigationSource,'PHONE-GPS');
});
test('no standard service is not proof of no proprietary service',async()=>{
 const r=await run(mock());assert.equal(r.status,'STANDARD-INVENTORY-COMPLETE');
 assert.equal(r.services.length,STANDARD_SERVICES.length);assert.ok(r.services.every(s=>s.status==='NOT-FOUND-OR-NOT-EXPOSED'));
 assert.equal(r.absenceConclusive,false);
});
test('access or connectivity failure stops and releases owned connection',async()=>{
 for(const name of ['SecurityError','NetworkError']){
  const m=mock({fail:{id:0x1816,name}}),r=await run(m);
  assert.equal(r.status,'INCOMPLETE-STOP');assert.equal(r.services.length,2);
  assert.equal(m.gatt.connected,false);
 }
});
test('late connection after timeout disconnected; no service inspection',async()=>{
 const m=mock({connectDelay:40});assert.equal((await run(m,{timeoutMs:10})).status,'TIMEOUT');
 await new Promise(r=>setTimeout(r,60));
 assert.equal(m.gatt.connected,false);assert.equal(m.calls.at(-1),'disconnect');
 assert.equal(m.calls.some(Number.isInteger),false);
});
test('chooser rejection not presented as absence of service',async()=>{
 const r=await inspectStandardDuraServices({...all,bluetooth:{requestDevice:async()=>{throw Object.assign(new Error(),{name:'NotFoundError'})}}});
 assert.equal(r.status,'CHOOSER-CANCELLED-OR-NO-DEVICE');assert.equal(r.services.length,0);assert.equal(r.absenceConclusive,false);
});
test('stop while awaiting chooser does not touch the selected device',async()=>{
 const ctrl=new AbortController(),m=mock();
 const delayed={async requestDevice(options){await new Promise(r=>setTimeout(r,25));return m.bluetooth.requestDevice(options)}};
 const p=inspectStandardDuraServices({...all,bluetooth:delayed,signal:ctrl.signal});ctrl.abort();
 assert.equal((await p).status,'USER-STOP');assert.equal(m.calls.length,1);assert.equal(m.gatt.connected,false);
});
test('stop during pending GATT connection releases late completion',async()=>{
 const ctrl=new AbortController(),m=mock({connectDelay:40});
 const p=run(m,{signal:ctrl.signal});await new Promise(r=>setTimeout(r,5));ctrl.abort();
 assert.equal((await p).status,'USER-STOP');await new Promise(r=>setTimeout(r,60));
 assert.equal(m.gatt.connected,false);assert.equal(m.calls.some(Number.isInteger),false);
});
