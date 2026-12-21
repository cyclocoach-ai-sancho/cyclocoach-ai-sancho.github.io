import test from 'node:test';
import assert from 'node:assert/strict';
import {measurementView,attachLiveTelemetry} from './live-telemetry.mjs';
import {AutoChannel,SerialGate} from '../field-legacy/h6g3g6c861-v4f-core.mjs';
const element=()=>({children:[],style:{},textContent:'',setAttribute(){},append(...children){this.children.push(...children)},remove(){this.removed=true}});
const document={createElement:element};
test('real BLE reader view supplies live heart and cadence; numbers disappear when stale or disconnected',()=>{
 let now=1000;const heart=new AutoChannel('heart',{gate:new SerialGate(),clock:()=>now});const cadence=new AutoChannel('cadence',{gate:new SerialGate(),clock:()=>now});
 for(const c of [heart,cadence]){c.device={gatt:{connected:true}};c.linked=true}
 heart.reader.feed(new DataView(Uint8Array.from([0,129]).buffer),now);
 function csc(rev,ticks){const v=new DataView(new ArrayBuffer(5));v.setUint8(0,2);v.setUint16(1,rev,true);v.setUint16(3,ticks,true);return v}
 cadence.reader.feed(csc(10,1024),now);
 now+=640;cadence.reader.feed(csc(11,1679),now);
 const container=element(),ui=attachLiveTelemetry(container,{document});ui.refresh({heart,cadence});
 const [h,c]=container.children[0].children;
 assert.equal(h.children[1].textContent,'129 bpm');assert.equal(c.children[1].textContent,'94 tr/min');
 now+=6000;ui.refresh({heart,cadence});
 assert.equal(h.children[1].textContent,'— bpm');assert.equal(c.children[1].textContent,'— tr/min');assert.equal(c.children[2].textContent,'Signal périmé');
 heart.device.gatt.connected=false;ui.refresh({heart,cadence});assert.equal(h.children[2].textContent,'Non connecté');
 ui.clear();assert.equal(c.children[1].textContent,'— tr/min');ui.remove();assert.equal(container.children[0].removed,true);
});
test('absent/linked/invalid/zero CSC never displayed as a measured cadence',()=>{
 for(const v of [null,{linked:false,valid:true,value:94},{linked:true,valid:false,value:94},{linked:true,valid:true,value:0},{linked:true,valid:true,value:NaN},{linked:true,valid:true,value:221}])
  assert.equal(measurementView('cadence',v).value,'—');
 assert.match(measurementView('cadence',{linked:true,valid:false,detail:'aucun tour récent'}).status,/cadence inconnue/);
 assert.equal(measurementView('cadence',{linked:true,valid:true,value:94.2}).value,'94');
});
test('failure of one reader does not hide the other and clear never retains a number',()=>{
 const container=element(),ui=attachLiveTelemetry(container,{document});
 ui.refresh({heart:{view(){throw Error('read')}},cadence:{view:()=>({linked:true,valid:true,value:89})}});
 const [h,c]=container.children[0].children;assert.equal(h.children[1].textContent,'— bpm');assert.equal(c.children[1].textContent,'89 tr/min');
 ui.clear();assert.equal(c.children[1].textContent,'— tr/min');
});
