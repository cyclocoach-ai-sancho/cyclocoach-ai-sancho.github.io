// R37F: independent, non-active static acquisition candidate. Never connects to coach or storage.
import {assessStaticCapture,STATIC_STUDY_POLICY} from './inertial-static-assessment.mjs';
const P=STATIC_STUDY_POLICY;
const flags=()=>({gradeQualified:false,roadElevationProven:false,referenceIndependentProven:false,activationAuthorized:false,cadenceTarget:null});
const validVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&Math.hypot(...v)>0;
const sources=new Set(['gravity','accelerationIncludingGravity']);
// Adapter must supply timestamp in same monotonic time origin and raw vector in m/s².
// This bench measures delivered samples, not verified internal sensor hardware rate.
export function createStaticCapture({clock,visible,subscribeVisibility,schedule,cancel,adapterFactory}={}){
 if([clock,visible,subscribeVisibility,schedule,cancel,adapterFactory].some(f=>typeof f!=='function'))throw Error('capture dependencies missing');
 let state='idle',result=null,adapter=null,unsub=null,timer=null,samples=[],start=null,source=null,axis=null,sign=null,last=-Infinity,generation=0;
 const status=()=>({state,source,samplesReceived:samples.length,elapsedMs:start===null?0:Math.min(P.durationMs,Math.max(0,clock()-start)),result,...flags()});
 const cleanup=()=>{const a=adapter,u=unsub,t=timer;adapter=unsub=timer=null;try{a?.stop();}catch{}try{u?.();}catch{}try{if(t!==null)cancel(t);}catch{}};
 const fail=reason=>{if(state!=='starting'&&state!=='capturing')return;state='stopped';result={status:'INCOMPLETE-CAPTURE',reason,...flags()};samples=[];cleanup();};
 const finish=()=>{if(state!=='capturing')return;const end=clock();if(!visible()){fail('hidden-page');return;}if(!Number.isFinite(end)||end<start+P.durationMs||end>start+P.durationMs+1000){fail('timer-window');return;}
  state='completed';const data={samples,startMs:start,endMs:end,forwardAxis:axis,source,visibleThroughout:true,declaredStill:true,clock:'monotonic'};result=assessStaticCapture(data);samples=[];cleanup();};
 async function startCapture(options={}){
  if(state!=='idle')throw Error('one capture per instance');
  if(options.explicitConsent!==true||options.declaredStill!==true||options.secureContext!==true||!visible()||!sources.has(options.source)||!validVec(options.forwardAxis)||![1,-1].includes(options.upSign)){state='stopped';result={status:'NOT-STARTED',reason:'preconditions',...flags()};return status();}
  state='starting';source=options.source;axis=[...options.forwardAxis];sign=options.upSign;const g=++generation;
  try{unsub=subscribeVisibility(()=>{if(!visible())fail('hidden-page');});if(state!=='starting'){cleanup();return status();}
   const a=await adapterFactory(source);if(state!=='starting'||g!==generation){try{a?.stop();}catch{}return status();}adapter=a;
   if(!a||typeof a.start!=='function'||typeof a.stop!=='function'){fail('unsupported-adapter');return status();}
   if(!visible()){fail('hidden-page');return status();}
   start=clock();if(!Number.isFinite(start)){fail('clock');return status();}state='capturing';
   timer=schedule(finish,P.durationMs);
   a.start({reading:({t,raw}={})=>{if(state!=='capturing'||g!==generation)return;const now=clock();if(!visible()){fail('hidden-page');return;}if(!Number.isFinite(t)||!Number.isFinite(now)||t<start||t<=last||t>now+5||now-t>500||!validVec(raw)){fail('invalid-or-stale-reading');return;}if(now>=start+P.durationMs){finish();return;}if(samples.length>=P.maxSamples){fail('sample-budget');return;}last=t;samples.push({t,up:raw.map(x=>x*sign)});},error:()=>fail('sensor-error')});
  }catch{fail('unavailable-or-denied');}
  return status();
 }
 return Object.freeze({start:startCapture,stop:()=>{fail('user-stop');return status();},status});
}

// Browser adapter is not instantiated until a later authorized, intentional UI action.
// Passing the window explicitly avoids browser access at module import time.
export async function makeBrowserStaticAdapter(win,source){
 if(!win?.isSecureContext||win.document?.visibilityState!=='visible'||!sources.has(source))throw Error('browser conditions');
 if(source==='gravity'){
  if(typeof win.GravitySensor!=='function')throw Error('GravitySensor unavailable');
  const sensor=new win.GravitySensor({frequency:20,referenceFrame:'device'});let read=null,err=null;
  return {start({reading,error}){read=()=>reading({t:sensor.timestamp,raw:[sensor.x,sensor.y,sensor.z]});err=error;sensor.addEventListener('reading',read);sensor.addEventListener('error',err);sensor.start();},stop(){try{sensor.stop();}finally{if(read)sensor.removeEventListener('reading',read);if(err)sensor.removeEventListener('error',err);read=err=null;}}};
 }
 if(typeof win.DeviceMotionEvent!=='function')throw Error('DeviceMotionEvent unavailable');
 if(typeof win.DeviceMotionEvent.requestPermission==='function'&&await win.DeviceMotionEvent.requestPermission()!=='granted')throw Error('permission denied');
 let read=null;
 return {start({reading}){read=e=>{const a=e.accelerationIncludingGravity;reading({t:e.timeStamp,raw:[a?.x,a?.y,a?.z]});};win.addEventListener('devicemotion',read);},stop(){if(read)win.removeEventListener('devicemotion',read);read=null;}};
}
