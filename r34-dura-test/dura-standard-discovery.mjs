// R34L. Diagnostic only: a device name and a standard service are not
// evidence of COROS live telemetry, valid measurements or supported access.
// No characteristic values, subscriptions, writes, network or persistence.
export const STANDARD_SERVICES=Object.freeze([
  [0x180d,'Heart Rate'],[0x1816,'Cycling Speed and Cadence'],
  [0x1818,'Cycling Power'],[0x1819,'Location and Navigation'],
  [0x181a,'Environmental Sensing'],[0x1826,'Fitness Machine'],
  [0x180f,'Battery']
].map(Object.freeze));
const uuid=n=>n.toString(16).padStart(8,'0')+'-0000-1000-8000-00805f9b34fb';
const result=(status,services=[])=>({status,services,scope:'STANDARD-SERVICES-ONLY',
  deviceIdentityVerified:false,liveTelemetryEstablished:false,gradeAvailable:false,
  physicalDataQualified:false,coachActivationAllowed:false,navigationSource:'PHONE-GPS',
  privateProtocolTested:false,characteristicValuesRead:false,absenceConclusive:false});
function errorStatus(e){
  if(e?.name==='NotFoundError')return 'NOT-FOUND-OR-NOT-EXPOSED';
  if(e?.name==='SecurityError'||e?.name==='NotAllowedError')return 'ACCESS-DENIED';
  if(e?.name==='NetworkError')return 'CONNECTION-ERROR';
  if(e?.name==='TimeoutError')return 'TIMEOUT';
  if(e?.name==='AbortError')return 'USER-STOP';
  return 'ERROR';
}
const timeoutError=()=>Object.assign(new Error('TIMEOUT'),{name:'TimeoutError'});
const abortError=()=>Object.assign(new Error('USER-STOP'),{name:'AbortError'});
function bounded(p,ms,onLate=()=>{},signal){
  let expired=false,id,abort;
  const observed=Promise.resolve(p).then(x=>{if(expired)onLate(x);return x});
  return Promise.race([observed,new Promise((_,reject)=>{
    id=setTimeout(()=>{expired=true;reject(timeoutError())},ms);
    abort=()=>{expired=true;reject(abortError())};
    if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  })]).finally(()=>{clearTimeout(id);signal?.removeEventListener('abort',abort)});
}
const safeDisconnect=gatt=>{try{if(gatt?.connected)gatt.disconnect()}catch{}};
// Call ONLY after explicit approval and an actual user click at rest.
// A native pairing prompt must be cancelled; a disconnected existing session
// or unexpected change means stop. This function does not initiate re-pairing.
export async function inspectStandardDuraServices({
  bluetooth,explicit=false,atRest=false,isolatedTest=false,
  secureContext=false,selectionConfirmed=false,timeoutMs=2500,signal
}={}){
  if(!(explicit===true&&atRest===true&&isolatedTest===true&&secureContext===true&&selectionConfirmed===true))
    return result('BLOCKED-NO-EXPLICIT-ISOLATED-TEST');
  if(!bluetooth||typeof bluetooth.requestDevice!=='function')return result('WEB-BLUETOOTH-UNAVAILABLE');
  if(!Number.isInteger(timeoutMs)||timeoutMs<10||timeoutMs>5000)return result('INVALID-TIMEOUT');
  if(signal?.aborted)return result('USER-STOP');
  let device,gatt,owned=false;
  const services=[];
  try{
    // Chrome limits service access to these public standard UUIDs; do not
    // grant arbitrary manufacturer services or assume a hidden UUID.
    try{device=await bluetooth.requestDevice({acceptAllDevices:true,
      optionalServices:STANDARD_SERVICES.map(([n])=>n)});}catch(e){
      return result(e?.name==='NotFoundError'?'CHOOSER-CANCELLED-OR-NO-DEVICE':errorStatus(e));
    }
    if(signal?.aborted)return result('USER-STOP');
    if(typeof device?.name!=='string'||!/(^|[\s_-])DURA($|[\s_-])/i.test(device.name))
      return result('WRONG-OR-UNIDENTIFIED-DEVICE');
    gatt=device.gatt;
    if(!gatt||typeof gatt.connect!=='function')return result('GATT-UNAVAILABLE');
    // Do not inspect or disconnect a connection already held by this context.
    if(gatt.connected)return result('ALREADY-CONNECTED-STOP');
    owned=true;
    const server=await bounded(gatt.connect(),timeoutMs,()=>safeDisconnect(gatt),signal);
    for(const [id,label] of STANDARD_SERVICES){
      if(signal?.aborted)return result('USER-STOP',services);
      if(!server.connected)return result('DISCONNECTED-DURING-INSPECTION',services);
      try{
        const service=await bounded(server.getPrimaryService(id),timeoutMs,undefined,signal);
        if(service.uuid!==uuid(id)){services.push({id,label,status:'UNEXPECTED-SERVICE-IDENTITY'});continue}
        const chars=await bounded(service.getCharacteristics(),timeoutMs,undefined,signal);
        const characteristicMetadata=chars.map(c=>({uuid:c.uuid,
          readable:c.properties?.read===true,
          notifiable:c.properties?.notify===true,
          indicatable:c.properties?.indicate===true}));
        services.push({id,label,status:'STANDARD-SERVICE-VISIBLE',characteristicMetadata});
      }catch(e){
        const status=errorStatus(e);services.push({id,label,status});
        if(status==='USER-STOP')return result('USER-STOP',services);
        if(status==='TIMEOUT'||status==='CONNECTION-ERROR'||status==='ACCESS-DENIED')
          return result('INCOMPLETE-STOP',services);
      }
    }
    return result('STANDARD-INVENTORY-COMPLETE',services);
  }catch(e){return result(errorStatus(e),services)}
  finally{if(owned)safeDisconnect(gatt)}
}
