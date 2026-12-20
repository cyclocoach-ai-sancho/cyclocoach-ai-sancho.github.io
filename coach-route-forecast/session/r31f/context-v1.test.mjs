import test from 'node:test';import assert from 'node:assert/strict';import {createFieldContext,attachContextToPassiveReports,addendumDigest} from './context-v1.mjs';import {protocolDigest} from '../field-protocol-v2.mjs';
const visible='SCREEN-VISIBLE-DIMMED-DECLARED',hidden='SCREEN-HIDDEN-DECLARED',input={mode:visible,androidVersion:'15',chromeVersion:'143.0.7499.1',launchMode:'INSTALLED-PWA',batteryOptimization:'DISABLED',locationPermission:'PRECISE',soundTestHeard:'YES',externalTimerReady:'YES',phoneFixed:'YES',airplaneMode:'YES',wifiOff:'YES',bluetoothOn:'YES',gpsOn:'YES',stationary:'YES'};
const report=(mode,start)=>({schema:'CCAI-passive-evidence-v2',protocolDigest,mode,guided:{revision:'R29A5',soundConfirmedByUser:true,externalTimerDeclared:true},extra:{phoneStartUnixMs:start},pilot:{status:'PILOT-CRITERIA-OK'},activationAuthorized:false});
test('flat declared device context omits personal identifiers, no browser or sensor state proof',()=>{
 const d=createFieldContext({...input,imei:'not retained',latitude:49},1000);assert.equal(d.preflight.status,'DECLARED-CONTEXT-COMPLETE');assert.equal(d.deviceStateVerified,false);assert.equal(d.imei,undefined);assert.equal(d.latitude,undefined);assert.equal(d.addendumDigest,addendumDigest);assert.equal(d.activationAuthorized,false)
});
test('unknown or restricted settings and missing confirmation flagged; arbitrary freeform version refused',()=>{
 const d=createFieldContext({...input,androidVersion:'UNKNOWN',batteryOptimization:'ENABLED',locationPermission:'APPROXIMATE',soundTestHeard:'NO'},1000);assert.deepEqual(d.preflight.reasons,['androidVersion','BATTERY-OPTIMIZATION','PRECISE-LOCATION','soundTestHeard']);assert.throws(()=>createFieldContext({...input,androidVersion:'15;device ID'},1000))
});
test('only temporally compatible records in each mode form declared context candidate; no physical proof',()=>{
 const a=createFieldContext(input,1000),b=createFieldContext({...input,mode:hidden},6000000),r=attachContextToPassiveReports([a,b],[report(visible,2000),report(hidden,6001000)]);
 assert.equal(r.contextComplete,true);assert.equal(r.phases[0].associationProven,false);assert.equal(r.sameRideProven,false);assert.equal(r.screenPhysicalStateVerified,false);assert.equal(r.phases[0].state,'DECLARED-CONTEXT-CANDIDATE');
});
test('stale or future declarations and independent sound/timer confirmation remain review',()=>{
 const a=createFieldContext(input,1000),r=report(visible,3000000);assert.equal(attachContextToPassiveReports([a],[r]).phases[0].state,'CONTEXT-NOT-PRECEDING-OR-STALE');r.extra.phoneStartUnixMs=2000;r.guided.soundConfirmedByUser=false;assert.equal(attachContextToPassiveReports([a],[r]).phases[0].state,'PASSIVE-SOUND-OR-TIMER-NOT-CONFIRMED');assert.throws(()=>attachContextToPassiveReports([a,a],[r]));
});
