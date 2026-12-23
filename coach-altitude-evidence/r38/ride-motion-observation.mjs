// R38A — isolated observational sidecar, no GPS/BLE, persistence, calibration or coach.
// This module cannot start itself. The caller must implement an explicit stationary
// start/stop flow; a failed sidecar must never stop the principal activity.
const SOURCES = new Set(['gravity','accelerationIncludingGravity']);
const FLAGS = Object.freeze({gradeQualified:false,grade:null,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,physicalValidated:false});
const finite = Number.isFinite;
const vec = v => Array.isArray(v)&&v.length===3&&v.every(x=>finite(x)&&Math.abs(x)<=100);
const ROUND = n=>Math.round(n*1000)/1000;
export const MOTION_POLICY = Object.freeze({windowMs:1000, minSamples:5, maxGapMs:500, maxSampleLagMs:500, maxClockDriftMs:2000, maxWindows:86400});
export function createRideMotionObservation({clock,wallClock,visible,subscribeVisibility,adapterFactory,maxWindows=MOTION_POLICY.maxWindows}={}) {
  if (![clock,wallClock,visible,subscribeVisibility,adapterFactory].every(x=>typeof x==='function')||!Number.isInteger(maxWindows)||maxWindows<1||maxWindows>MOTION_POLICY.maxWindows) throw Error('R38-dependencies');
  let state='idle',reason=null,source=null,adapter=null,unsub=null,anchor=null,last=null,window=null,rows=[],bad=0,gaps=0,discarded=0,alignment=true,ended=null;
  let resultTaken=false;
  const status=()=>({state,reason,source,completeWindows:rows.length,rejectedSamples:bad,missingWindows:gaps,discardedWindows:discarded,timeAlignmentCandidate:anchor!==null&&alignment,...FLAGS});
  function cleanup(){const a=adapter,u=unsub;adapter=unsub=null;try{a?.stop()}catch{}try{u?.()}catch{}}
  function end(why){if(!['starting','recording'].includes(state))return;state='ended';reason=why;ended=clock();const wall=wallClock();if(anchor&&(!finite(ended)||!finite(wall)||ended<anchor.monotonic||Math.abs((wall-anchor.wall)-(ended-anchor.monotonic))>MOTION_POLICY.maxClockDriftMs))alignment=false;if(window){discarded++;window=null;}cleanup();}
  function finalize(){if(!window)return;const w=window;window=null;
    if(rows.length>=maxWindows){end('observation-budget');return;}
    const usable=w.n>=MOTION_POLICY.minSamples&&w.first<=250&&w.last>=750&&w.largestGap<=MOTION_POLICY.maxGapMs&&!w.rejected;
    rows.push({second:w.index,samples:w.n,valid:usable,mean:usable?w.sums.map(x=>ROUND(x/w.n)):null,
      std:usable?w.squares.map((x,i)=>ROUND(Math.sqrt(Math.max(0,x/w.n-(w.sums[i]/w.n)**2)))):null,maxGapMs:Math.round(w.largestGap)});
  }
  function read({t,raw}={}){
    if(state!=='recording')return;
    if(!visible()){end('hidden-page');return;}
    const now=clock(),wall=wallClock();
    if(!finite(now)||!finite(wall)||now<anchor.monotonic){alignment=false;end('clock-unavailable');return;}
    if(Math.abs((wall-anchor.wall)-(now-anchor.monotonic))>MOTION_POLICY.maxClockDriftMs)alignment=false;
    if(!finite(t)||t<anchor.monotonic||t>now+5||now-t>MOTION_POLICY.maxSampleLagMs||last!==null&&t<=last||!vec(raw)){
      bad++;if(window)window.rejected=true;return;
    }
    const elapsed=t-anchor.monotonic,index=Math.floor(elapsed/1000),phase=elapsed%1000;
    if(window&&index!==window.index){const previous=window.index;finalize();gaps+=Math.max(0,index-previous-1);if(state!=='recording')return;}
    if(!window){if(last===null)gaps+=index;if(rows.length>=maxWindows){end('observation-budget');return;}window={index,n:0,first:phase,last:phase,largestGap:0,sums:[0,0,0],squares:[0,0,0],rejected:false};}
    if(last!==null&&t-last>MOTION_POLICY.maxGapMs)window.rejected=true;
    if(window.n)window.largestGap=Math.max(window.largestGap,phase-window.last);
    window.last=phase;window.n++;last=t;
    for(let i=0;i<3;i++){window.sums[i]+=raw[i];window.squares[i]+=raw[i]*raw[i];}
  }
  async function start(options={}){
    if(state!=='idle')throw Error('R38-single-instance');
    if(options.explicitConsent!==true||options.stationaryStart!==true||options.secureContext!==true||options.fixedMountDeclared!==true||!SOURCES.has(options.source)||!visible()) {state='ended';reason='preconditions';return status();}
    source=options.source;state='starting';
    try{
      const u=subscribeVisibility(()=>{if(!visible())end('hidden-page')});if(state!=='starting'){u?.();return status();}unsub=u;
      const a=await adapterFactory(source);if(state!=='starting'){a?.stop();return status();}adapter=a;
      if(!a||typeof a.start!=='function'||typeof a.stop!=='function'||!visible()){end('adapter-unavailable');return status();}
      const monotonic=clock(),wall=wallClock();if(!finite(monotonic)||!finite(wall)){end('clock-unavailable');return status();}
      anchor={monotonic,wall};state='recording';a.start({reading:read,error:()=>end('sensor-error')});
    }catch{end('unavailable-or-denied');}
    return status();
  }
  function stop({stationaryStop=false}={}){if(stationaryStop!==true)return status();end('user-stop');return status();}
  function takeReport({stationaryStop=false,explicitExport=false}={}){
    if(state!=='ended'||stationaryStop!==true||explicitExport!==true||resultTaken)return null;
    resultTaken=true;const data=rows;rows=[];
    return {schema:'R38A-motion-observation-v1',source,reason,wallStartMs:anchor?.wall??null,durationMs:anchor&&finite(ended)?Math.max(0,Math.round(ended-anchor.monotonic)):null,timeAlignmentCandidate:anchor!==null&&alignment,windows:data,rejectedSamples:bad,missingWindows:gaps,discardedWindows:discarded,units:'m/s² device axes; no sign correction or orientation calibration',...FLAGS};
  }
  const discard=()=>{end('discarded');rows=[];window=null;resultTaken=true;return status();};
  return Object.freeze({start,stop,status,takeReport,discard});
}
