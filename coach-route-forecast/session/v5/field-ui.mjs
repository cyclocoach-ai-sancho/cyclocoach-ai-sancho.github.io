import {SerialGate,AutoChannel,readRoles,findKnown,configs} from '../field-legacy/h6g3g6c861-v4f-core.mjs';
import {createEvidence,validFix,MAX_MS,percent} from '../passive-evidence-v1.mjs';
import {saveReport,lastReport} from '../passive-storage-v1.mjs';
import {createObserver} from '../navigation-observation-v1.mjs';
const $=id=>document.getElementById(id);
const panel=$('field'),msg=$('fieldMsg'),choose=$('chooseField'),next=$('fieldNext'),stop=$('fieldStop'),exportBtn=$('fieldExport'),prior=$('fieldPrior'),battery=$('batteryBefore'),endBattery=$('batteryAfter');
let active=false,starting=false,closing=false,available=false,trace=null,index=null,devices={},roles={heart:null,cadence:null},record=null,id=null,evidence=null,ble=null,abort=null,watch=null,timer=null,lastGPS=null,started=0,lease=null,tasks=null,chain=Promise.resolve(),saved=false,previous=null,lastCheckpoint=0;
const bat=field=>field.value.trim()===''?null:percent(Number(field.value));
function action(label,fn){next.textContent=label;next.disabled=!fn;next.onclick=fn??null}
function exportReport(value){if(!value)return;const u=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='CycloCoach-R28C-diagnostic-passif.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)}
async function lock(){if(typeof navigator.locks?.request!=='function')throw Error('Verrou indisponible');return new Promise((ok,no)=>{navigator.locks.request('cyclocoach-terrain-ble-owner-v1',{mode:'exclusive',ifAvailable:true},l=>{if(!l){no(Error('Autre session ouverte'));return}return new Promise(release=>ok(release))}).catch(no)})}
async function resolve(){roles=readRoles(localStorage);const known=typeof navigator.bluetooth?.getDevices==='function'?await navigator.bluetooth.getDevices():[];for(const k of ['heart','cadence'])devices[k]=findKnown(known,roles[k])??devices[k]??null;}
function steps(){
 if(!available||navigator.onLine){action('Préparation hors connexion requise',null);return}
 if(!navigator.bluetooth?.requestDevice||!navigator.geolocation){msg.textContent='GPS ou Bluetooth Web indisponible sur ce navigateur.';action('Diagnostic indisponible',null);return}
 const k=['heart','cadence'].find(k=>!devices[k]);
 if(k){msg.textContent='À l’arrêt uniquement. '+(k==='heart'?'Sélectionne le Polar H10.':'Sélectionne le Wahoo cadence (réveille-le en tournant doucement le pédalier si possible à l’arrêt).');action(k==='heart'?'Autoriser le capteur cardiaque':'Autoriser le capteur cadence',()=>pair(k));return}
 msg.textContent='Deux autorisations disponibles (liaisons à vérifier au démarrage). Dura éteint ; reste à l’arrêt. Renseigne éventuellement la batterie. Démarre uniquement si tu acceptes le diagnostic local.';
 action('Démarrer le diagnostic passif',start);
}
async function pair(k){if(navigator.onLine||document.hidden||active)return;action('Sélection en cours…',null);try{const d=await navigator.bluetooth.requestDevice({filters:[{services:[configs[k].service]}]});if(!d?.gatt||d.id===devices[k==='heart'?'cadence':'heart']?.id)throw Error('Capteur distinct requis');devices[k]=d;roles[k]=d.id;try{localStorage.setItem('cyclocoach-known-ble-v1',JSON.stringify(roles))}catch{}steps()}catch{steps();msg.textContent='Autorisation non obtenue. Réessaie à l’arrêt.'}}
function snapshot(reason='checkpoint'){return evidence.snapshot({reason,batteryEnd:bat(endBattery),packets:{heart:ble?.heart.count??0,cadence:ble?.cadence.count??0}})}
function checkpoint(reason='checkpoint'){if(!evidence)return Promise.resolve(false);const current=snapshot(reason),key=id;record=current;chain=chain.then(()=>saveReport(key,current)).then(()=>{saved=true;return true},()=>{saved=false;return false});return chain}
function tick(){if(!active)return;const now=Date.now(),h=ble.heart.view(),c=ble.cadence.view(),fresh=lastGPS!==null&&now>=lastGPS&&now-lastGPS<=4000;evidence.tick(now,{gps:fresh,heartLinked:h.linked,heartValid:h.valid,cadenceLinked:c.linked,cadenceValid:c.valid,hidden:document.hidden,online:navigator.onLine});const elapsed=now-started;msg.textContent='Diagnostic passif : '+Math.max(0,Math.round(elapsed/1000))+' s. GPS '+(fresh?'récent':'en attente')+' ; Polar '+(h.valid?'mesure reçue':h.linked?'lié, mesure en attente':'en attente')+' ; Wahoo '+(c.valid?'mesure reçue':c.linked?'lié, aucun tour récent ou mesure indisponible':'en attente')+'. Aucun guidage. '+(saved?'Point de sauvegarde local confirmé.':'Sauvegarde en attente.');if(elapsed<0||elapsed>=MAX_MS){void finish('limite-ou-horloge');return}if(navigator.onLine){void finish('reseau-detecte');return}if(now-lastCheckpoint>=15000){lastCheckpoint=now;void checkpoint()}}
async function start(){
 if(active||starting||closing||!available||navigator.onLine||document.hidden||!devices.heart||!devices.cadence)return;
 starting=true;action('Préparation…',null);battery.disabled=true;try{
  lease=await lock();if(navigator.onLine||document.hidden||!available)throw Error('Conditions modifiées');
  started=Date.now();id=String(started).padStart(15,'0')+'-'+crypto.randomUUID();evidence=createEvidence(started,{battery:bat(battery)});lastGPS=null;lastCheckpoint=started;abort=new AbortController();const gate=new SerialGate();ble=Object.fromEntries(['heart','cadence'].map(k=>[k,new AutoChannel(k,{gate,log:(kind,event)=>evidence.ble(kind,event,Date.now())})]));if(!await checkpoint())throw Error('Sauvegarde locale indisponible');if(navigator.onLine||document.hidden||!available)throw Error('Conditions modifiées');
  let observer=null;try{observer=createObserver(trace,index)}catch{}active=true;stop.disabled=false;action('Diagnostic en cours',null);prior.disabled=true;exportBtn.disabled=true;
  tasks=Promise.allSettled(['heart','cadence'].map(k=>ble[k].run(devices[k],abort.signal)));
  watch=navigator.geolocation.watchPosition(p=>{if(!active)return;const now=Date.now(),ok=validFix(p,now);let mode=null;if(ok){lastGPS=p.timestamp;try{mode=observer?.observe({lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,timestamp:p.timestamp},now).mode??null}catch{observer=null}}else{lastGPS=null;observer?.resetFix()}evidence.gps(mode,ok)},e=>{if(!active)return;lastGPS=null;observer?.resetFix();evidence.gpsError();if(e.code===1)void finish('gps-refuse')},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
  timer=setInterval(tick,1000);tick();
 }catch{if(active)await finish('demarrage-interrompu');else{lease?.();lease=null;battery.disabled=false;steps();msg.textContent='Départ refusé : contrôle local ou verrou indisponible.'}}finally{starting=false}
}
async function finish(reason){
 if(!active)return;active=false;closing=true;stop.disabled=true;clearInterval(timer);timer=null;if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null}evidence.tick(Date.now(),{});abort?.abort();const release=lease;lease=null;Promise.resolve(tasks).finally(()=>{release?.();closing=false});action('Diagnostic terminé',null);await checkpoint(reason);endBattery.disabled=false;exportBtn.disabled=false;msg.textContent='Diagnostic arrêté : '+(saved?'sauvegarde locale confirmée.':'sauvegarde non confirmée ; exporte immédiatement.')+' Renseigne la batterie restante si possible, puis exporte. Aucune activation.'; $('result').textContent='R28C · DIAGNOSTIC-PASSIF-'+(saved?'ENREGISTRE':'A-EXPORTER')+' · NON-ACTIVE';
}
stop.onclick=()=>finish('arret-volontaire');exportBtn.onclick=async()=>{if(!record||active)return;await checkpoint(record.reason);exportReport(record)};prior.onclick=()=>exportReport(previous);
window.addEventListener('online',()=>{if(active){evidence.network();void finish('reseau-detecte')}else if(!starting&&available&&!record)steps()});window.addEventListener('offline',()=>{if(available&&!active&&!starting&&!record)steps()});
document.addEventListener('visibilitychange',()=>{if(active){evidence.visibility();void checkpoint();if(!document.hidden)tick()}});window.addEventListener('pagehide',()=>{if(active)void finish('page-quittée')});
export function offerField(t,i){trace=t;index=i;available=true;choose.hidden=false;choose.disabled=false}
export function clearField(){if(active)void finish('verification-relancee');available=false;choose.hidden=true;panel.hidden=true}
choose.onclick=async()=>{if(!available||navigator.onLine)return;choose.disabled=true;panel.hidden=false;$('gps').hidden=true;$('gps').disabled=true;$('simulate').disabled=true;try{previous=await lastReport();prior.hidden=!previous;prior.disabled=!previous;await resolve();steps()}catch{msg.textContent='Impossible de relire les autorisations ou les sauvegardes locales.';action('Préparation indisponible',null)}};
