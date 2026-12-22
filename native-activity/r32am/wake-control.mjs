// Screen Wake Lock only. Never keep a sentinel when hidden or after STOP.
// A request/acceptance is not proof of actual physical display continuity.
export function createWakeControl({nav=globalThis.navigator,visible=()=>!globalThis.document?.hidden,onChange=()=>{},onLoss=()=>{}}={}){
 let wanted=false,activeRide=false,pending=false,sentinel=null,generation=0,state='NOT-REQUESTED',retried=false;
 const counters={requests:0,acquired:0,losses:0,reacquired:0,refused:0,unavailable:0};
 const emit=()=>{try{onChange(summary())}catch{}};
 const summary=()=>({state,...counters,physicalScreenObserved:false});
 const release=async w=>{try{await w?.release()}catch{}};
 async function request(){
  if(!wanted||!visible()||pending||sentinel)return false;
  if(typeof nav?.wakeLock?.request!=='function'){state='UNAVAILABLE';counters.unavailable++;emit();return false}
  const pin=generation;pending=true;counters.requests++;state='REQUESTED';emit();
  try{
   const w=await nav.wakeLock.request('screen');
   if(pin!==generation||!wanted||!visible()||w?.released===true){await release(w);return false}
   if(!w||typeof w.addEventListener!=='function'){await release(w);throw Error('WAKE')}
   sentinel=w;const again=counters.losses>counters.reacquired;state='ACQUIRED';counters.acquired++;if(again)counters.reacquired++;emit();
   w.addEventListener('release',()=>{
    if(sentinel!==w)return;sentinel=null;state='RELEASED';counters.losses++;emit();
    if(wanted&&activeRide&&visible()){try{onLoss()}catch{}if(!retried){retried=true;void request()}}
   },{once:true});
   return true
  }catch{if(pin===generation){state='REFUSED';counters.refused++;emit()}return false}
  finally{pending=false}
 }
 function arm(){wanted=true;return request()}
 function riding(value){activeRide=value===true}
 function close(){wanted=false;activeRide=false;generation++;const previous=sentinel;sentinel=null;state='STOPPED';emit();void release(previous)}
 return {arm,riding,close,summary}
}
