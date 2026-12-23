// R38J — derived from frozen R34P; waits for native settlement. Isolated diagnostic: only the three GATT paths observed on Android.
// No RX, no reads, no payload retention or decoding, no storage or network.
export const DURA_CHANNELS=Object.freeze([
 ['Nordic UART','e50e24dcca9e'],['Canal 2','77656c6f6f70'],['Canal 3','77757c7f7f70']
].map(([label,tail])=>Object.freeze({label,service:'6e400001-b5a3-f393-e0a9-'+tail,
 notify:'6e400003-b5a3-f393-e0a9-'+tail})));
const err=name=>Object.assign(new Error(name),{name});
const status=e=>({AbortError:'USER-STOP',TimeoutError:'TIMEOUT',NotFoundError:'NOT-FOUND',
 SecurityError:'ACCESS-DENIED',NotAllowedError:'ACCESS-DENIED',NetworkError:'CONNECTION-ERROR',
 DisconnectedError:'DISCONNECTED'}[e?.name]||'ERROR');
function bound(p,ms,signal,onLate=()=>{}){
 let expired=false,t,abort;
 const observed=Promise.resolve(p).then(v=>{if(expired)onLate(v);return v});
 return Promise.race([observed,new Promise((_,reject)=>{
  abort=()=>{expired=true;reject(err('AbortError'))};
  t=setTimeout(()=>{expired=true;reject(err('TimeoutError'))},ms);
  if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});
 })]).finally(()=>{clearTimeout(t);signal.removeEventListener('abort',abort)});
}
function delay(ms,signal){
 let t,abort;
 return new Promise((resolve,reject)=>{
  abort=()=>{clearTimeout(t);reject(err('AbortError'))};
  if(signal.aborted){abort();return}
  signal.addEventListener('abort',abort,{once:true});t=setTimeout(resolve,ms);
 }).finally(()=>{clearTimeout(t);signal.removeEventListener('abort',abort)});
}
const disconnect=gatt=>{try{if(gatt?.connected)gatt.disconnect()}catch{}};
export async function listenDuraPassively({bluetooth,explicit=false,atRest=false,isolatedTest=false,
 secureContext=false,signal:external,listenMs=45000,operationMs=4000,onProgress=()=>{},now=()=>performance.now()}={}){
 const rows=DURA_CHANNELS.map(({label})=>({label,status:'NOT-EXAMINED',count:0,totalBytes:0,
  minBytes:null,maxBytes:null,firstMs:null,lastMs:null,maxGapMs:null}));
 const controller=new AbortController(),signal=controller.signal;
 let device,gatt,owned=false,lost=false,started=null,listenStarted=null,ended=null,phase='NOT-STARTED';
 const listeners=[],pending=new Set();
 // R34P can publish a timeout before the native browser promise settles.
 // The integrated preflight must not hand off the BLE lease in that interval.
 const track=p=>{const task=Promise.resolve(p);pending.add(task);task.then(()=>pending.delete(task),()=>pending.delete(task));return task};
 const disconnected=()=>{try{return !gatt?.connected}catch{return false}};
 const snapshot=reason=>({status:reason,phase,channels:rows.map(r=>({...r})),
  observedNotificationCount:rows.reduce((s,r)=>s+r.count,0),
  elapsedMs:started===null?0:Math.max(0,Math.round((ended??now())-started)),
  observationWindowMs:listenStarted===null?0:Math.max(0,Math.round((ended??now())-listenStarted)),
  liveTelemetryEstablished:false,gradeAvailable:false,coachActivationAllowed:false,
  navigationSource:'PHONE-GPS',payloadRetained:false,deviceIdentityVerified:false,cleanupConfirmed:!owned||(pending.size===0&&disconnected())});
 const publish=reason=>{try{onProgress(snapshot(reason))}catch{}};
 const abort=()=>controller.abort();
 const onLost=()=>{lost=true;controller.abort()};
 const check=()=>{if(signal.aborted)throw err(lost?'DisconnectedError':'AbortError')};
 if(!(explicit===true&&atRest===true&&isolatedTest===true&&secureContext===true))
  return snapshot('BLOCKED-NO-EXPLICIT-ISOLATED-TEST');
 if(!bluetooth||typeof bluetooth.requestDevice!=='function')return snapshot('WEB-BLUETOOTH-UNAVAILABLE');
 if(!Number.isInteger(listenMs)||listenMs<10||listenMs>60000||
    !Number.isInteger(operationMs)||operationMs<10||operationMs>5000)return snapshot('INVALID-TIMEOUT');
 if(external?.aborted)return snapshot('USER-STOP');
 external?.addEventListener('abort',abort,{once:true});
 let outcome='ERROR';
 try{
  phase='CHOOSER';publish('RUNNING');
  // Browser chooser cannot be closed programmatically; never connect if stopped.
  try{device=await bluetooth.requestDevice({acceptAllDevices:true,
   optionalServices:DURA_CHANNELS.map(c=>c.service)})}catch(e){if(signal.aborted)throw err('AbortError');
   outcome=e?.name==='NotFoundError'?'CHOOSER-CANCELLED-OR-NO-DEVICE':status(e);return snapshot(outcome)}
  check();
  if(typeof device?.name!=='string'||!/(^|[\s_-])DURA($|[\s_-])/i.test(device.name))
   return snapshot('WRONG-OR-UNIDENTIFIED-DEVICE');
  gatt=device.gatt;
  if(!gatt||typeof gatt.connect!=='function')return snapshot('GATT-UNAVAILABLE');
  if(gatt.connected)return snapshot('ALREADY-CONNECTED-STOP');
  owned=true;started=now();phase='CONNECTING';publish('RUNNING');
  device.addEventListener('gattserverdisconnected',onLost);
  const server=await bound(track(gatt.connect()),operationMs,signal,()=>disconnect(gatt));
  phase='SUBSCRIBING';publish('RUNNING');
  for(let i=0;i<DURA_CHANNELS.length;i++){
   check();if(!server.connected)throw err('DisconnectedError');
   const channel=DURA_CHANNELS[i],row=rows[i];
   try{
    const service=await bound(track(server.getPrimaryService(channel.service)),operationMs,signal);
    check();if(service.uuid!==channel.service){row.status='UNEXPECTED-IDENTITY';throw err('IdentityError')}
    const characteristic=await bound(track(service.getCharacteristic(channel.notify)),operationMs,signal);
    check();if(characteristic.uuid!==channel.notify){row.status='UNEXPECTED-IDENTITY';throw err('IdentityError')}
    if(characteristic.properties?.notify!==true){row.status='NOT-NOTIFIABLE';continue}
    const receive=event=>{
     if(signal.aborted||event.target!==characteristic)return;
     // Only byte length of the notification; never access individual bytes.
     const length=event.target.value?.byteLength;
     if(!Number.isSafeInteger(length)||length<0)return;
     const t=Math.max(0,Math.round(now()-started));
     if(row.count>0)row.maxGapMs=Math.max(row.maxGapMs??0,t-row.lastMs);
     else row.firstMs=t;
     row.lastMs=t;row.count++;row.totalBytes+=length;
     row.minBytes=Math.min(row.minBytes??length,length);row.maxBytes=Math.max(row.maxBytes??length,length);
    };
    characteristic.addEventListener('characteristicvaluechanged',receive);
    listeners.push([characteristic,receive]);
    // CCCD subscription only. No business-message write, read or handshake.
    await bound(track(characteristic.startNotifications()),operationMs,signal,()=>disconnect(gatt));
    check();row.status='SUBSCRIBED';
   }catch(e){
    if(row.status!=='UNEXPECTED-IDENTITY')row.status=status(e);
    if(e?.name==='NotFoundError')continue;
    throw e;
   }finally{publish('RUNNING')}
  }
  if(!rows.some(r=>r.status==='SUBSCRIBED'))outcome='NO-SUBSCRIPTION';
  else{
   listenStarted=now();phase='LISTENING';publish('RUNNING');
   await delay(listenMs,signal);outcome='WINDOW-COMPLETE';
  }
 }catch(e){outcome=lost?'DISCONNECTED':status(e)}
 finally{
  ended=now();phase='FINISHED';
  external?.removeEventListener('abort',abort);
  for(const [characteristic,receive] of listeners)characteristic.removeEventListener('characteristicvaluechanged',receive);
  device?.removeEventListener?.('gattserverdisconnected',onLost);
  // Disconnect only our diagnostic connection. This ends its subscriptions.
  // Never unpair, retry, or disconnect a preexisting connection.
  if(owned)disconnect(gatt);
  // No timeout-to-success: a late connect/subscription can still be active.
  // Wait for the real promises and the registered onLate handlers, then
  // recheck our own connection. Never disconnect preexisting GATT.
  await Promise.allSettled([...pending]);
  if(owned)disconnect(gatt);
 }
 return snapshot(outcome);
}
