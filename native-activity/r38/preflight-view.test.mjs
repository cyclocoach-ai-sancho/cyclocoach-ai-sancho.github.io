import test from 'node:test';
import assert from 'node:assert/strict';
import {mountFieldPreflight} from './preflight-view.mjs';
// Minimal DOM harness exercising the actual event handlers and control properties.
class Element{
 constructor(tag,ownerDocument){Object.assign(this,{tag,ownerDocument,children:[],style:{},handlers:{},checked:false,hidden:false,disabled:false,textContent:''})}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=children}
 setAttribute(){}
 addEventListener(name,fn){this.handlers[name]=fn}
 fire(name){this.handlers[name]?.()}
}
function fixture(opts={}){
 const doc={createElement:tag=>new Element(tag,doc),createTextNode:text=>({textContent:text})};
 const root=doc.createElement('main');let completed=0;
 const app=mountFieldPreflight({root,onComplete:()=>completed++,...opts});
 const [,checks,result,notice,primary,stop]=root.children;
 function check(i){let el=checks.children[i].children[0];el.checked=true;el.fire('change')}
 return {app,check,click:()=>primary.fire('click'),stop:()=>stop.fire('click'),primary,stopButton:stop,result,notice,completed:()=>completed};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('single highlighted action, direct-first without unsupported Dura, explicit missing-field acknowledgement',async()=>{
 let calls=0;const f=fixture({connectDirect:async()=>{calls++;return {settled:true,result:{heart:'OBSERVED'}}},interruptAcquisition(){}});
 assert.equal(f.primary.disabled,true);f.click();assert.equal(f.app.view().state,'CHOICE');
 f.check(0);f.click();assert.equal(f.app.view().state,'DURA_CLEANUP');assert.equal(f.primary.disabled,true);
 f.check(0);f.click();f.check(0);f.click();f.click();await tick();assert.equal(calls,1);
 assert.match(f.result.textContent,/Cardio : Mesure reçue · Cadence : —/);assert.equal(f.primary.disabled,true);
 f.check(0);f.click();f.check(0);f.click();assert.equal(f.completed(),1);assert.equal(f.primary.hidden,true);
});
test('Dura metadata only; second action cannot start until cleanup has been explicitly declared',async()=>{
 let requests=0,resolve,token;const f=fixture({listenDura:t=>{requests++;token=t;return new Promise(r=>resolve=r)},connectDirect:async()=>({settled:true,result:{}}),interruptAcquisition(){}});
 f.check(0);f.check(1);assert.equal(f.primary.disabled,true);f.check(2);f.click();f.check(0);f.click();f.click();
 assert.equal(requests,1);assert.equal(token.businessWriteAllowed,false);assert.equal(f.primary.hidden,true);assert.equal(f.stopButton.hidden,false);
 resolve({settled:true,result:{observedNotificationCount:60,grade:9}});await tick();assert.equal(f.app.view().state,'DURA_CLEANUP');assert.match(f.result.textContent,/60 notification/);assert.equal(f.app.view().gradeQualified,false);assert.equal(f.primary.disabled,true);
});
test('interruption remains pending until adapter confirms cleanup',async()=>{
 let resolve,stops=0;const f=fixture({listenDura:()=>new Promise(r=>resolve=r),connectDirect:async()=>({settled:true}),interruptAcquisition(){stops++}});
 [0,1,2].forEach(f.check);f.click();f.check(0);f.click();f.stop();f.stop();assert.equal(stops,1);assert.equal(f.app.view().state,'DURA_PENDING');
 resolve({settled:true,result:{status:'USER-STOP'}});await tick();assert.equal(f.app.view().state,'DURA_CLEANUP');assert.equal(f.app.view().duraObservation.interrupted,true);assert.equal(f.primary.disabled,true);
});
test('uncertain transport termination blocks progression',async()=>{
 const f=fixture({listenDura:async()=>{throw Error('transport')},interruptAcquisition(){}});[0,1,2].forEach(f.check);f.click();f.check(0);f.click();await tick();assert.equal(f.app.view().state,'DURA_PENDING');assert.match(f.notice.textContent,/non confirmée/);assert.equal(f.primary.hidden,true);assert.equal(f.stopButton.hidden,false);
});
test('missing acquisition adapter does not pretend the sensors are connected',()=>{
 const f=fixture();f.check(0);f.click();f.check(0);f.click();f.check(0);f.click();assert.equal(f.app.view().state,'DIRECT_READY');assert.equal(f.primary.disabled,true);assert.match(f.notice.textContent,/non raccordée/);
});
