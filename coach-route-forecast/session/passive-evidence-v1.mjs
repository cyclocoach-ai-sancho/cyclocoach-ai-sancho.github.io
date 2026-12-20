// Diagnostic only. No raw positions, athlete measurements, route or sensor identifiers retained.
const finite=Number.isFinite;
export const MAX_MS=6*3600*1000;
const channels=['gps','heartLinked','heartValid','cadenceLinked','cadenceValid','allValid','hidden'];
export function createEvidence(start,{battery=null}={}){
 if(!finite(start))throw Error('CLOCK');
 const state={schema:'CCAI-passive-evidence-v1',activationAuthorized:false,voiceAllowed:false,cadenceTarget:null,rawDataRetained:false,elapsedMs:0,observedMs:0,unobservedMs:0,longestGapMs:0,ticks:0,clockFaults:0,networkSeen:false,hiddenEvents:0,gpsFixes:0,gpsRejected:0,gpsErrors:0,counts:Object.fromEntries(channels.map(x=>[x,0])),ble:{heart:{connections:0,losses:0,firstMs:null,validPackets:0},cadence:{connections:0,losses:0,firstMs:null,validPackets:0}},modes:{},batteryStart:percent(battery),batteryEnd:null,reason:'checkpoint'};
 let last=start;
 function tick(now,v={}){
  if(!finite(now)||now<last){state.clockFaults++;return}
  const dt=now-last;last=now;state.elapsedMs=Math.round(now-start);if(!dt)return;
  state.ticks++;state.longestGapMs=Math.max(state.longestGapMs,Math.round(dt));
  // A sample supports at most one second; a frozen/background page never gets credit for missed time.
  const counted=Math.min(1000,dt);state.observedMs+=counted;state.unobservedMs+=dt-counted;
  const h=v.heartLinked===true,c=v.cadenceLinked===true,hv=h&&v.heartValid===true,cv=c&&v.cadenceValid===true,g=v.gps===true;
  for(const [k,ok] of Object.entries({gps:g,heartLinked:h,heartValid:hv,cadenceLinked:c,cadenceValid:cv,allValid:g&&hv&&cv,hidden:v.hidden===true}))if(ok)state.counts[k]+=counted;
  if(v.online===true)state.networkSeen=true;
 }
 function gps(mode,valid){if(valid){state.gpsFixes++;if(typeof mode==='string'&&/^[A-Z-]{1,50}$/.test(mode))state.modes[mode]=(state.modes[mode]??0)+1}else state.gpsRejected++}
 function ble(kind,event,now){const b=state.ble[kind];if(!b)return;if(event==='Notifications actives')b.connections++;if(event==='Perte GATT')b.losses++;if(event==='Première mesure valide'&&b.firstMs===null&&finite(now)&&now>=start)b.firstMs=Math.round(now-start)}
 function snapshot({reason='checkpoint',batteryEnd=null,packets={}}={}){const a=structuredClone(state);a.reason=reason;a.batteryEnd=percent(batteryEnd);for(const k of ['heart','cadence'])a.ble[k].validPackets=Number.isSafeInteger(packets[k])&&packets[k]>=0?packets[k]:0;for(const k of ['observedMs','unobservedMs'])a[k]=Math.round(a[k]);for(const k of channels)a.counts[k]=Math.round(a.counts[k]);return a}
 return {tick,gps,ble,snapshot,gpsError(){state.gpsErrors++},visibility(){state.hiddenEvents++},network(){state.networkSeen=true}};
}
export function percent(n){return Number.isInteger(n)&&n>=0&&n<=100?n:null}
export function validFix(p,now){return !!p&&finite(now)&&finite(p.timestamp)&&p.timestamp<=now+1000&&now-p.timestamp<=10000&&finite(p.coords?.latitude)&&Math.abs(p.coords.latitude)<=90&&finite(p.coords.longitude)&&Math.abs(p.coords.longitude)<=180&&finite(p.coords.accuracy)&&p.coords.accuracy>0&&p.coords.accuracy<=12}
