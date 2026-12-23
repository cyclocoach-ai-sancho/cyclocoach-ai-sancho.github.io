import test from 'node:test';
import assert from 'node:assert/strict';
import {createFieldAdapters} from './field-adapters.mjs';
import {listenDuraPassively} from './dura-settled-listener.mjs';
import {createFieldRideDisplay} from './ride-display.mjs';
import {mountFieldAssembly} from './field-assembly.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const turn=()=>new Promise(r=>setImmediate(r));
const token={passiveMetadataOnly:true,businessWriteAllowed:false,listenMs:45000};
const direct={knownSensorsOnly:true};
function fixture(overrides={}){
 let state='IDLE',record='IDLE',prepares=0,releases=0,stops=0,t=0;
 const source={status:()=>({state}),read:()=>({heart:{status:'OBSERVED',value:105},cadence:{status:'OBSERVED',value:93}}),stop:async()=>{stops++;state='IDLE'}};
 const recorder={status:()=>({state:record}),prepare:async()=>{prepares++;state='READY';record='READY'}};
 const opts={source,recorder,visible:()=>true,secure:()=>true,now:()=>t,sleep:async n=>{t+=n},acquireDiagnosticLease:async()=>()=>{releases++},...overrides};
 return {a:createFieldAdapters(opts),source,recorder,opts,counts:()=>({prepares,releases,stops})}
}
test('real R34P derivative waits for a late native GATT connect after cancellation before reporting cleanup',async()=>{
 let resolve,connected=false,disconnects=0;const device=new EventTarget();
 const gatt={get connected(){return connected},connect:()=>new Promise(r=>resolve=()=>{connected=true;r(gatt)}),disconnect(){connected=false;disconnects++}};
 Object.assign(device,{name:'COROS DURA',gatt});
 const ctl=new AbortController();let finished=false;
 const p=listenDuraPassively({bluetooth:{requestDevice:async()=>device},atRest:true,explicit:true,isolatedTest:true,secureContext:true,signal:ctl.signal,listenMs:20,operationMs:1000}).then(x=>{finished=true;return x});
 await turn();ctl.abort();await turn();assert.equal(finished,false);resolve();const report=await p;
 assert.equal(report.cleanupConfirmed,true);assert.equal(report.status,'USER-STOP');assert.equal(gatt.connected,false);assert.equal(disconnects,1);
});
test('one lease, one direct recorder/source, Dura cannot be promoted; sample values remain from direct source',async()=>{
 let finish;const f=fixture({listen:()=>new Promise(r=>finish=r)});
 const dura=f.a.listenDura(token);await turn();await assert.rejects(f.a.connectDirect(direct),/DIRECT-PREFLIGHT/);assert.equal(f.counts().releases,0);
 finish({cleanupConfirmed:true,status:'WINDOW-COMPLETE',observedNotificationCount:22,grade:5});const r=await dura;
 assert.deepEqual(r,{settled:true,result:{status:'WINDOW-COMPLETE',observedNotificationCount:22}});assert.equal(f.counts().releases,1);
 assert.deepEqual(await f.a.connectDirect(direct),{settled:true,result:{heart:'OBSERVED',cadence:'OBSERVED'}});assert.equal(f.a.readLive().cadence.value,93);assert.equal(f.counts().prepares,1);assert.equal(f.a.status().cadenceTarget,null);await assert.rejects(f.a.connectDirect(direct));
});
test('unconfirmed Dura cleanup retains lease and refuses direct fallback',async()=>{
 const f=fixture({listen:async()=>({cleanupConfirmed:false})});assert.equal((await f.a.listenDura(token)).settled,false);
 assert.equal(f.counts().releases,0);await assert.rejects(f.a.connectDirect(direct));assert.equal(f.counts().prepares,0);
});
test('direct observation times out without fabricating a sensor; does not restart source',async()=>{
 const f=fixture();f.source.read=()=>({heart:{status:'OBSERVED',value:105},cadence:{status:'STALE',value:93}});
 assert.deepEqual((await f.a.connectDirect(direct)).result,{heart:'OBSERVED',cadence:'UNAVAILABLE'});assert.equal(f.counts().prepares,1);
});
class El{
 constructor(doc){Object.assign(this,{ownerDocument:doc,children:[],style:{},handlers:{},textContent:'',disabled:false,hidden:false,checked:false})}
 setAttribute(){} append(...c){this.children.push(...c)} replaceChildren(...c){this.children=c} addEventListener(n,f){this.handlers[n]=f} fire(n){this.handlers[n]?.()}
}
function dom(){const doc={createElement:()=>new El(doc),createTextNode:text=>({textContent:text}),addEventListener(){},removeEventListener(){}};return ()=>new El(doc)}
test('assembled preflight shares actual live source, one callback only, no START; missing readings become dash',async()=>{
 const f=fixture(),el=dom(),root=el(),heart=el(),cadence=el(),banner=el();let prepared=0;
 const a=mountFieldAssembly({root,heart,cadence,banner,...f.opts,source:f.source,recorder:f.recorder,adapterOptions:{...f.opts,listen:async()=>({cleanupConfirmed:true})},onPrepared:r=>{prepared++;assert.equal(r.rideStartAuthorized,false)}});
 const [,checks,,,go]=root.children;const step=()=>{let b=checks.children[0].children[0];b.checked=true;b.fire('change');go.fire('click')};
 step();step();step();await turn();a.refresh();assert.equal(heart.textContent,'105');assert.equal(cadence.textContent,'93');step();step();
 assert.equal(prepared,1);assert.equal(f.counts().prepares,1);f.source.read=()=>({cadence:{status:'STALE',value:93}});a.refresh();assert.equal(heart.textContent,'—');assert.equal(cadence.textContent,'—');await a.close();assert.equal(banner.hidden,true);
});
test('display always hides a missing message, clears on suspend and never invents measurements',()=>{
 const f=fixture(),el=dom();const banner=el(),heart=el(),cadence=el();const d=createFieldRideDisplay({banner,heart,cadence,source:f.source,visible:()=>true});
 assert.equal(banner.hidden,true);assert.equal(heart.textContent,'—');d.suspend();assert.equal(banner.hidden,true);d.close();
});
test('Hydratation is rendered as large visible banner during one audio announcement, then hidden on suspend',async()=>{
 const el=dom(),f=fixture(),banner=el(),heart=el(),cadence=el();let n=0,voices=[];
 const node=()=>({frequency:{value:0},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(){},stop(){}});
 const ctx={currentTime:0,state:'running',destination:{},resume:async()=>{},close:async()=>{},createOscillator:node,createGain:node,createBufferSource(){let v=node();voices.push(v);return v},decodeAudioData:async()=>({duration:1})};
 const d=createFieldRideDisplay({banner,heart,cadence,source:f.source,guideOptions:{context:()=>ctx,now:()=>n},visible:()=>true});
 try{
  const e=d.experience;await e.testBip();ctx.currentTime=1;n=1000;e.confirmBip();
  await e.prepareVoice({status:'VERIFIED',clip:new Blob([new Uint8Array(100)],{type:'audio/wav'}),source:'FICHIER'});
  const p=e.previewVoice();d.refresh();assert.equal(banner.hidden,false);assert.equal(banner.textContent,'Hydratation');assert.equal(banner.style.fontWeight,'800');assert.equal(d.cueEvidence().cueRequests,1);
  voices.at(-1).onended();assert.equal(await p,true);assert.equal(banner.hidden,false);
  d.suspend();assert.equal(banner.hidden,true);assert.equal(banner.textContent,'');assert.equal(d.cueEvidence().physicalAudibilityProven,false);
 }finally{d.close()}
});
test('close does not declare settlement before the late listener returns',async()=>{
 let finish;const f=fixture({listen:()=>new Promise(r=>finish=r)});void f.a.listenDura(token);await turn();
 let done=false;const p=f.a.close().then(r=>{done=true;return r});await turn();assert.equal(done,false);assert.equal(f.counts().releases,0);
 finish({cleanupConfirmed:true,status:'USER-STOP'});assert.deepEqual(await p,{settled:true});assert.equal(f.counts().releases,1);
});
test('host can await the same assembly close after visibility loss or repeated cancel',async()=>{
 const f=fixture(),el=dom(),root=el(),heart=el(),cadence=el(),banner=el();
 const a=mountFieldAssembly({root,heart,cadence,banner,...f.opts,source:f.source,recorder:f.recorder,adapterOptions:f.opts});
 const one=a.close(),two=a.close();assert.equal(one,two);assert.deepEqual(await one,{settled:true});assert.deepEqual(await a.close(),{settled:true});
});
