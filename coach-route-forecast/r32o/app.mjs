import {listPrepared,loadPrepared,makeSelectedGPX} from '../session/r32j/source.mjs';
import {createIntegratedEvidence,readiness,durations} from '../session/r32o/protocol.mjs';
import {createReportKey,saveIntegrated,lastIntegrated} from '../session/r32o/report-storage.mjs';
import {prepareLocal,verifyLocal} from './cache-control.mjs';
import {attachRouteScreen} from '../session/r32o/route-screen.mjs';
import {replay,fixtureReplay} from '../session/replay-v1.mjs';
import {SerialGate,AutoChannel,readRoles,findKnown,configs} from '../session/field-legacy/h6g3g6c861-v4f-core.mjs';
import {validFix} from '../session/passive-evidence-v1.mjs';
import {percent,storageSnapshot,MAX_MS} from '../session/passive-evidence-v2.mjs';
import {createGuide} from '../session/r32m/guide.mjs';
import {loadApprovedVoice,loadApprovedFile} from '../session/r32m/private-voice.mjs';
import {createHydration} from '../session/r32m/hydration.mjs';
import {createClock} from '../../clock/paris-clock-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},rolesKeys=['heart','cadence'],num=e=>e.value.trim()===''?null:percent(Number(e.value)),strBool=x=>x==='yes'?true:x==='no'?false:null;
const fmt=ms=>{const s=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
export function createApp({doc=document,nav=navigator,clock=createClock(),source={list:listPrepared,load:loadPrepared},cache={prepare:prepareLocal,verify:verifyLocal},reports={save:saveIntegrated,last:lastIntegrated},makeGuide=createGuide,voiceReader={stored:loadApprovedVoice,file:loadApprovedFile},interval=setInterval,clear=clearInterval}={}){
 const $=id=>doc.getElementById(id),go=$('go'),stop=$('stop'),route=$('route'),screenContainer=$('screen'),setup=$('setup'),checks=$('checks');
 let state='INIT',busy=false,refs=[],selected=null,screen=null,gpxRequested=false,devices={},roles={heart:null,cadence:null},soundConfirmed=false,soundTested=false,lease=null,abort=null,tasks=null,ble=null,watch=null,timer=null,wake=null,wakeStatus='NOT-REQUESTED',wakeRequest=false,wakeRetry=0,lastGPS=null,lastFixT=null,display=null;
 let evidence=null,sessionClock=null,started=0,reportKey=null,record=null,reason='checkpoint',saved=false,chain=Promise.resolve(),lastCheckpoint=0,storageStart=null,storageEnd=null,baseline={},planned=0,finishing=false,lastStage=0;
 let hydration=null,voiceStatus='NOT-CHECKED',voiceSource=null,voiceTestCompleted=false,voiceConfirmed=false;
 const guide=makeGuide({render:(title,text)=>{$('title').textContent=title;$('info').textContent=text},status:t=>$('sound').textContent=t});
 const visible=()=>!doc.hidden,online=()=>nav.onLine!==false;
 function setState(s,title,text,{urgent=false,audible=true}={}){state=s;$('result').textContent='R32O · '+s+' · NON-ACTIVE';guide.step(s,title,text,{urgent,audible})}
 function action(label,fn){go.textContent=label;go.disabled=!fn||busy;go.onclick=fn?()=>run(fn):null}
 async function run(fn){if(busy)return;busy=true;go.disabled=true;try{await fn()}catch(e){if(['RUNNING','PREFLIGHT','CONNECTING'].includes(state)){await finish('erreur-interface')}else if(state==='BILAN'||state==='RAPPORT-ENREGISTRE'||state==='RAPPORT-A-CONSERVER'){setState('BILAN','Rapport à conserver','L’export a échoué. Réessaie sans effacer la page.');action('Exporter le rapport',exportFinal)}else{setState('REVIEW','Contrôle non terminé','Reprends à l’arrêt. '+String(e?.message??'ERREUR').slice(0,100)+'. Aucune activation.');action('Réessayer la préparation',boot)}}finally{busy=false;if(go.onclick)go.disabled=false}}
 const statusWake=()=>{$('wake').textContent='Maintien écran : '+({ACQUIRED:'verrou acquis',RELEASED:'verrou perdu',REFUSED:'refusé',UNAVAILABLE:'indisponible','NOT-REQUESTED':'non demandé'})[wakeStatus];$('wake').dataset.warning=String(wakeStatus!=='ACQUIRED')};
 async function requestWake(){
  if(wakeRequest||wake||!visible())return;wakeRequest=true;
  try{if(!nav.wakeLock?.request){wakeStatus='UNAVAILABLE';return}const w=await nav.wakeLock.request('screen');if(!visible()||!['PREFLIGHT','CONNECTING','RUNNING'].includes(state)){await w.release();return}wake=w;const reacquired=wakeStatus==='RELEASED';wakeStatus='ACQUIRED';if(reacquired){evidence?.wakeReacquired();if(state==='RUNNING')guide.step('wake-restored','Maintien écran rétabli','Le verrou d’écran a été retrouvé. Le rapport conservera la perte observée.',{audible:false})}w.addEventListener('release',()=>{if(wake!==w)return;wake=null;wakeStatus='RELEASED';statusWake();if(state==='RUNNING'){evidence?.wakeLoss();guide.step('wake-lost','Maintien écran perdu','Le verrou d’écran a été perdu. Continue seulement si l’écran reste allumé ; arrête-toi en sécurité si nécessaire.',{urgent:true});if(visible()&&wakeRetry++===0)void requestWake()}else if(state==='PREFLIGHT')updatePreflight()},{once:true})}catch{wakeStatus='REFUSED'}finally{wakeRequest=false;statusWake();if(state==='PREFLIGHT')updatePreflight()}
 }
 async function storage(){let p=null,e={};try{p=await nav.storage?.persisted?.()}catch{}try{e=await nav.storage?.estimate?.()??{}}catch{}const s=storageSnapshot({persisted:p,usage:e.usage,quota:e.quota});const m=n=>n===null?'inconnu':Math.round(n/1048576)+' Mio';$('storage').textContent='Stockage : '+m(s.usageBytes)+' / '+m(s.quotaBytes)+' estimés ; persistance '+(p===true?'confirmée':p===false?'non confirmée':'inconnue')+'. '+(s.warning==='SPACE-LOW'?'Espace estimé faible. ':'')+'Aucune garantie de conservation.';return s}
 function download(blob,name){const u=URL.createObjectURL(blob),a=doc.createElement('a');a.href=u;a.download=name;doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
 function renderReport(r){const t=JSON.stringify(r,null,2);$('report').textContent=t;$('report').hidden=false;download(new Blob([t],{type:'application/json'}),'CycloCoach-R32O-rapport.json')}
 async function prior(){try{const p=await reports.last({explicit:true});$('recovery').hidden=!p;if(p){$('recover').disabled=false;$('recoveryInfo').textContent=p.reason==='checkpoint'?'Checkpoint d’un essai interrompu retrouvé (la cause et une éventuelle fermeture du processus sont inconnues).':'Dernier rapport R32O retrouvé.';$('recover').onclick=()=>renderReport({...p,integrated:{...p.integrated,reloadObserved:performance.getEntriesByType('navigation')[0]?.type==='reload'}})}}catch{$('recovery').hidden=false;$('recoveryInfo').textContent='Relecture du dernier rapport indisponible.'}}
 async function boot(){
  await prior();let proof;try{proof=await cache.verify()}catch{if(!online()){setState('CACHE-REVIEW','Ressources non vérifiées','Reconnecte Internet à l’arrêt pour préparer le banc.');action('Réessayer',boot);return}setState('CACHE-A-PREPARER','Préparation hors connexion','Télécharge et vérifie une fois les ressources publiques. Aucun fichier personnel envoyé.');action('Préparer les ressources',async()=>{await cache.prepare(msg=>$('info').textContent=msg);await boot()});return}
  ck(proof?.count>0,'CACHE');refs=await source.list({explicit:true});$('routes').hidden=false;route.disabled=false;route.replaceChildren(new Option('Choisir un parcours',''),...refs.map((r,i)=>new Option((r.source==='imported'?'GPX':'Boucle')+' '+(i+1)+' · '+(r.distanceM/1000).toFixed(2)+' km · '+r.points+' points',String(i))));
  $('prepareLink').hidden=!online();
  if(!refs.length){setState('PARCOURS-ABSENT','Aucun parcours R29A5 conservé','Prépare un parcours avec le lien ci-dessous dans Chrome, puis reviens ici en ligne.');action('Relire les parcours locaux',boot);return}
  setState('PARCOURS-A-CHOISIR','Choisir le parcours','Sélectionne le parcours que tu veux réellement suivre. '+proof.count+' ressources vérifiées.');action('Vérifier le parcours choisi',null);
  route.onchange=()=>{if(state==='PARCOURS-A-CHOISIR')action('Vérifier le parcours choisi',route.value!==''?choose:null)}
 }
 async function choose(){
  ck(route.value!==''&&refs[Number(route.value)],'PARCOURS');route.disabled=true;selected=await source.load(refs[Number(route.value)],{explicit:true});ck(selected.verified&&selected.navigationAuthorized===false,'PARCOURS');
  const d=fixtureReplay(),r=replay(selected.trace,selected.index);ck(d.passed&&r.samples>0&&r.activationAuthorized===false,'SIMULATION');
  if(screen)screen.remove();screen=attachRouteScreen(screenContainer,{trace:selected.trace,index:selected.index,source:selected.source,clock:clock.now,follow:true});screenContainer.hidden=false;
  $('routeInfo').textContent=(selected.distanceM/1000).toFixed(2)+' km · '+selected.points+' points · tracé et carte R29A5 relus. Simulation : '+r.on+' / '+r.samples+' positions fictives proches ; '+r.ambiguous+' ambiguïtés. Aucune certification routière. '+(screen.navigationPlan().status==='PREPARED'?screen.navigationPlan().candidates+' carrefours potentiels du graphe filtré :':'Analyse des carrefours non disponible :')+' aucune manœuvre qualifiée.';
  $('gpx').disabled=false;$('gpx').onclick=()=>{if(['PARCOURS-VERIFIE','AVION'].includes(state)){try{download(makeSelectedGPX(selected.trace),'CycloCoach-R32O-trace.gpx');gpxRequested=true;$('routeInfo').textContent+=' Téléchargement GPX demandé (import dans le GPS non vérifié).';$('gpx').disabled=true}catch{ $('routeInfo').textContent+=' Export du GPX refusé.'}}};
  setState('PARCOURS-VERIFIE','Parcours exact vérifié','Télécharge si nécessaire la trace pour ton GPS habituel, vérifie-la à l’arrêt. Ensuite coupe Internet, garde GPS et Bluetooth actifs.');action('Vérifier en mode avion',offlineReady)
 }
 async function offlineReady(){
  if(online()){setState('AVION','Passer en mode avion','Coupe aussi le Wi-Fi. Garde GPS et Bluetooth actifs. Reviens ici sans fermer la page.');action('Vérifier en mode avion',offlineReady);return}
  ck(visible()&&selected&&await cache.verify(),'CACHE');$('gpx').disabled=true;$('prepareLink').hidden=true;$('routes').hidden=true;setup.hidden=false;
  setState('CONDITIONS','Préparer le test à l’arrêt','Choisis la durée selon la météo, renseigne la batterie, le trajet et le minuteur de secours. Aucun objectif sportif.');
  const fields=['minutes','before','sameRoute','alarm'];for(const k of fields)$(k).oninput=()=>conditions();conditions()
 }
 function conditions(){if(state!=='CONDITIONS')return;const ok=durations.includes(Number($('minutes').value))&&num($('before'))!==null&&$('sameRoute').checked&&$('alarm').checked&&!online()&&visible();action('Tester le bip hors connexion',ok?sound:null)}
 async function sound(){setState('SON','Vérifier le son','Écoute le bip de test et confirme seulement si tu l’entends.',{audible:false});soundTested=await guide.test();action(soundTested?'J’ai entendu le bip':'Réessayer le bip',soundTested?confirmSound:sound)}
 async function confirmSound(){ck(soundTested&&guide.confirm(),'SON');soundConfirmed=true;$('sound').textContent='Bip de test entendu et confirmé. Son non garanti en circulation.';
  $('voicePanel').hidden=false;$('voiceFileRow').hidden=true;$('voiceSkip').hidden=true;setState('VOIX-A-VERIFIER','Vérifier la voix Antoine','La bibliothèque privée transférée R22Q est relue localement, sans aucun envoi.',{audible:false});action('Vérifier la voix Antoine',()=>prepareVoice(false));
 }
 async function prepareVoice(fromFile){
  ck(!online()&&visible(),'CONDITIONS');voiceConfirmed=false;voiceTestCompleted=false;guide.clearVoice();$('voiceSkip').hidden=true;$('voiceFileRow').hidden=true;setState('VOIX-VERIFICATION','Vérification de la bibliothèque privée','Vérification des empreintes. Patiente à l’arrêt.',{audible:false});
  const active=()=>state==='VOIX-VERIFICATION'&&visible()&&!online();const options={explicit:true,active};
  let r;try{r=fromFile?await voiceReader.file($('voiceFile').files?.[0],options):await voiceReader.stored(options)}catch{r={status:'REVIEW'}}
  if(!active()||!r||r.status!=='VERIFIED'){voiceStatus=r?.status==='ABSENT'?'ABSENT':'REVIEW';voiceSource=null;showVoiceFallback();return}
  voiceStatus='VERIFIED';voiceSource=r.source;if(!await guide.prepareVoice(r.clip)||!active()){voiceStatus='AUDIO-REVIEW';showVoiceFallback();return}
  $('voiceInfo').textContent='Bibliothèque Antoine exacte : clip Hydratation vérifié localement.';setState('VOIX-A-ECOUTER','Écouter le test Hydratation','Vérifie le volume multimédia du téléphone. Confirme seulement si tu entends le mot.',{audible:false});action('Écouter Hydratation',voicePreview);$('voiceSkip').hidden=false;
 }
 function showVoiceFallback(){guide.clearVoice();$('voiceInfo').textContent='Bibliothèque ou son Antoine indisponible. Aucun remplacement vocal ni envoi de fichier.';$('voiceFileRow').hidden=false;$('voiceSkip').hidden=false;setState('VOIX-REVIEW','Voix non qualifiée','Tu peux sélectionner la bibliothèque Antoine originale privée, ou poursuivre sans rappel vocal pour les autres contrôles.',{audible:false});action('Réessayer la bibliothèque locale',()=>prepareVoice(false));}
 $('voiceFile').onchange=()=>{if(state==='VOIX-REVIEW'&&$('voiceFile').files?.length===1)action('Vérifier le fichier privé',()=>prepareVoice(true))};
 async function voicePreview(){ck(!online()&&visible(),'CONDITIONS');$('voiceSkip').hidden=true;setState('VOIX-TEST','Test sonore à l’arrêt','Écoute le mot Hydratation.',{audible:false});voiceTestCompleted=await guide.preview();if(!voiceTestCompleted||online()||!visible()){voiceStatus='AUDIO-REVIEW';showVoiceFallback();return}setState('VOIX-A-CONFIRMER','As-tu entendu le mot Hydratation ?','Confirme uniquement si tu as entendu clairement la voix.',{audible:false});action('J’ai entendu Hydratation',confirmVoice);$('voiceSkip').hidden=false;}
 async function confirmVoice(){ck(voiceTestCompleted&&voiceStatus==='VERIFIED'&&guide.voiceUsable()&&!online()&&visible(),'VOIX');voiceConfirmed=true;await proceedAfterVoice()}
 async function skipVoice(){ck(!online()&&visible(),'CONDITIONS');voiceConfirmed=false;guide.clearVoice();await proceedAfterVoice()}
 $('voiceSkip').onclick=()=>run(skipVoice);
 async function proceedAfterVoice(){$('voicePanel').hidden=true;$('voiceFile').value='';$('hydrationStatus').textContent=voiceConfirmed?'Hydratation : voix testée à l’arrêt.':'Hydratation : voix non confirmée ; créneaux observés uniquement.';roles=readRoles(localStorage);const known=typeof nav.bluetooth?.getDevices==='function'?await nav.bluetooth.getDevices():[];for(const k of rolesKeys)devices[k]=findKnown(known,roles[k]);pairNext()}
 function pairNext(){
  ck(nav.bluetooth?.requestDevice&&nav.geolocation,'GPS-OU-BLUETOOTH');const k=rolesKeys.find(k=>!devices[k]);
  if(k){setState('AUTORISER-'+k.toUpperCase(),'Autoriser '+(k==='heart'?'Polar H10':'Wahoo cadence'),k==='heart'?'Mets la ceinture. Laisse le Dura éteint.':'Réveille le Wahoo à l’arrêt si possible. Laisse le Dura éteint.');action('Autoriser '+(k==='heart'?'Polar':'Wahoo'),async()=>{ck(!online()&&visible(),'CONDITIONS');try{const d=await nav.bluetooth.requestDevice({filters:[{services:[configs[k].service]}]});ck(d?.gatt&&d.id!==devices[k==='heart'?'cadence':'heart']?.id,'CAPTEUR');devices[k]=d;roles[k]=d.id;try{localStorage.setItem('cyclocoach-known-ble-v1',JSON.stringify(roles))}catch{}pairNext()}catch{setState('AUTORISATION-REFUSEE','Autorisation non obtenue','Réessaie à l’arrêt.',{urgent:true});pairNext()}});return}
  setState('CAPTEURS-A-CONNECTER','Connecter GPS et capteurs','Reste à l’arrêt au départ du parcours ; allume le GPS du téléphone et garde le Dura éteint.');action('Connecter les capteurs',connect)
 }
 function lock(){ck(typeof nav.locks?.request==='function','VERROU');return new Promise((ok,no)=>nav.locks.request('cyclocoach-terrain-ble-owner-v1',{mode:'exclusive',ifAvailable:true},l=>{if(!l){no(Error('AUTRE-SESSION'));return}return new Promise(release=>ok(release))}).catch(no))}
 async function connect(){
  ck(!online()&&visible()&&selected&&soundConfirmed,'CONDITIONS');setup.hidden=true;checks.hidden=false;stop.disabled=false;setState('CONNECTING','Connexion en cours','Attends les mesures GPS et Polar, et la liaison Wahoo. Reste à l’arrêt.');
  lease=await lock();if(state!=='CONNECTING'){lease?.();lease=null;return}storageStart=await storage();if(state!=='CONNECTING')return;await requestWake();if(state!=='CONNECTING')return;ck(!online()&&visible(),'CONDITIONS');abort=new AbortController();const gate=new SerialGate();ble=Object.fromEntries(rolesKeys.map(k=>[k,new AutoChannel(k,{gate,log:(kind,event)=>{if(state==='RUNNING')evidence?.ble(kind,event,clock.now())}})]));
  lastGPS=lastFixT=null;display=null;screen.clear();state='PREFLIGHT';tasks=Promise.allSettled(rolesKeys.map(k=>ble[k].run(devices[k],abort.signal)));watch=nav.geolocation.watchPosition(onFix,()=>{lastGPS=null;display=screen.fix(null,clock.now());if(state==='RUNNING'){evidence?.gpsError();hydration?.gap()}},{enableHighAccuracy:true,maximumAge:0,timeout:20000});timer=interval(tick,1000);tick()
 }
 function onFix(p){
  if(!['PREFLIGHT','RUNNING'].includes(state))return;const now=clock.now(),ok=validFix(p,now)&&now-p.timestamp<=4000&&(lastFixT===null||p.timestamp>lastFixT);
  if(ok){lastGPS=p.timestamp;lastFixT=p.timestamp}else lastGPS=null;
  const begin=performance.now();try{display=screen.fix(ok?{lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,timestamp:p.timestamp,speed:p.coords.speed,heading:p.coords.heading}:null,now)}catch{display=null;lastGPS=null;screen.clear();evidence?.screenError()}
  if(state==='RUNNING'){
   try{clock.check(sessionClock)}catch{void finish('horloge');return}
   evidence.fix(p,now,ok&&display?.positionAvailable===true,display,Math.max(0,performance.now()-begin));
   // Movement qualification is independent of route matching/heading. A bad fix never credits rolling time.
   if(ok&&visible()&&!online()&&Number.isSafeInteger(p.timestamp))hydration?.observe({t:p.timestamp,lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,speed:p.coords.speed},now);else hydration?.gap();
  }
 }
 function sample(){const now=clock.now(),h=ble?.heart.view()??{},c=ble?.cadence.view()??{},fresh=lastGPS!==null&&now>=lastGPS&&now-lastGPS<=4000&&display?.positionAvailable===true;return {now,h,c,fresh,v:{gps:fresh,heartLinked:h.linked,heartValid:h.valid,cadenceLinked:c.linked,cadenceValid:c.valid,hidden:!visible(),online:online()}}}
 function updatePreflight(){
  if(state!=='PREFLIGHT')return;const {h,c,fresh}=sample(),r=readiness({offline:!online(),visible:visible(),soundConfirmed,heart:h,cadence:c,gpsFresh:fresh,anchored:display?.mode==='SUR-TRACE'&&display.progressM<=45,wakeStatus});
  $('preflight').textContent=r.ready?'GPS au départ, Polar mesuré, Wahoo lié. '+(r.cadenceMeasurementConfirmed?'Cadence reçue.':'Cadence encore inconnue si aucun tour.'): 'En attente : '+r.missing.join(' · ');
  $('retryWake').hidden=wakeStatus==='ACQUIRED';$('retryWake').disabled=wakeStatus==='ACQUIRED';$('retryWake').onclick=()=>requestWake();
  $('duraRow').hidden=!r.ready;
  if(r.ready){guide.step('ready','Capteurs prêts','Allume le Dura maintenant. Confirme son enregistrement, puis démarre le test à l’arrêt. La cadence doit apparaître en pédalant.');action('Démarrer le test', $('dura').checked?start:null)}
  else{guide.step('wait','Vérifications avant départ','Reste à l’arrêt. Vérifie la position de départ, le Polar, le Wahoo et le maintien écran.');action('Attendre les contrôles',null)}
 }
 $('dura').onchange=updatePreflight;
 function snapshot(){
  return evidence.snapshot({reason,batteryEnd:num($('after')),noChargingConfirmed:$('noCharge').checked,storageEnd,wakeLockStatus:wakeStatus,packets:Object.fromEntries(rolesKeys.map(k=>[k,Math.max(0,(ble?.[k].count??0)-(baseline[k]??0))])),guide:guide.summary(),cartography:screen?.diagnostic(),navigationAudit:screen?.navigationDiagnostic(),altitudeAudit:screen?.altitudeDiagnostic(),hydration:{...hydration?.summary(),voiceStatus,voiceSource,voiceTestCompleted,voiceConfirmed,heard:$('hydrationHeard').value},followedSameRoute:strBool($('followed').value),soundStagesHeard:strBool($('heard').value)});
 }
 function checkpoint(){const current=snapshot(),key=reportKey;record=current;chain=chain.then(()=>reports.save(key,current,{explicit:true})).then(()=>{saved=true;return true},()=>{saved=false;return false});return chain}
 async function start(){
  const {h,c,fresh}=sample(),r=readiness({offline:!online(),visible:visible(),soundConfirmed,heart:h,cadence:c,gpsFresh:fresh,anchored:display?.mode==='SUR-TRACE'&&display.progressM<=45,wakeStatus});ck(r.ready&&$('dura').checked,'DEPART-NON-CORROBORE');
  planned=Number($('minutes').value);sessionClock=clock.capture();started=sessionClock.instantMs;baseline=Object.fromEntries(rolesKeys.map(k=>[k,ble[k].count]));evidence=createIntegratedEvidence(started,{minutes:planned,battery:num($('before')),storage:storageStart,routeDeclared:true,context:Object.fromEntries(['android','chrome','displayMode','batteryOptimization','preciseLocation'].map(k=>[k,$(k).value||'UNKNOWN'])),gpxRequested});
  for(const [k,v] of [['heart',h],['cadence',c]]){if(v.linked)evidence.ble(k,'Notifications actives',started);if(v.valid)evidence.ble(k,'Première mesure valide',started)}
  hydration=createHydration({play:done=>state==='RUNNING'&&voiceConfirmed&&visible()&&!online()&&guide.playVoice(done),stop:()=>guide.stopVoice()});
  reportKey=createReportKey(started);reason='checkpoint';lastCheckpoint=started;ck(await checkpoint(),'SAUVEGARDE');if(state!=='PREFLIGHT'||!lease)return;ck(!online()&&visible(),'CONDITIONS');
  state='RUNNING';doc.body.classList.add('running');doc.documentElement.scrollTop=0;doc.body.scrollTop=0;$('duraRow').hidden=true;$('retryWake').hidden=true;$('recovery').hidden=true;screen.clear();screen.beginObservation(started);display=null;lastGPS=null;lastStage=0;
  setState('RUNNING','Test en cours','Roule seulement lorsque c’est sûr. Garde l’écran allumé, le GPS et les capteurs actifs. Aucune commande en circulation.',{urgent:true});action('Test en cours',null);tick()
 }
 function tick(){
  if(!['PREFLIGHT','RUNNING'].includes(state))return;const {now,h,c,v}=sample();
  try{display=screen.refresh(ble,now)}catch{display=null;lastGPS=null;evidence?.screenError()}
  if(state==='PREFLIGHT'){if(online()||!visible()){void finish('conditions-modifiees');return}updatePreflight();return}
  let elapsed;try{elapsed=clock.check(sessionClock).elapsedMs}catch{void finish('horloge');return}
  const stage=evidence.tick(now,v);$('timer').hidden=false;$('timer').textContent=elapsed>=planned*60000?'Durée cible atteinte':fmt(planned*60000-elapsed)+' restantes';
  if(stage&&stage!==lastStage){lastStage=stage;guide.step('stage-'+stage,stage===4?'Durée cible atteinte':'Étape '+stage+'/4',stage===4?'Arrête-toi dès que tu peux le faire en sécurité, puis clique sur Arrêter.':'Contrôle en cours. Aucun geste demandé en circulation.',{urgent:stage===4});void checkpoint()}
  $('preflight').textContent=(saved?'Checkpoint confirmé. ':'Checkpoint en attente. ')+(h.valid&&c.valid?'Deux mesures reçues.':'Capteur(s) en attente ou inconnus.')+' GPS '+(v.gps?'récent':'inconnu')+'.';
  if(online()){evidence.network();void finish('reseau-detecte');return}if(!visible()){evidence.hidden();void finish('page-masquee');return}if(elapsed>=MAX_MS){void finish('limite-diagnostic');return}
  if(!v.gps)hydration?.gap();else hydration?.pump(now,{voiceReady:voiceConfirmed&&guide.voiceUsable(),priorityBusy:guide.tonesBusy()||stage===4||elapsed>=planned*60000,visible:visible()&&!online()});
  const hStatus=hydration?.summary();if(hStatus)$('hydrationStatus').textContent='Hydratation : '+hStatus.requests+' / '+hStatus.slots+' rappels vocaux demandés.'+(voiceConfirmed?'':' Voix non confirmée.');
  if(now-lastCheckpoint>=15000){lastCheckpoint=now;void checkpoint()}
 }
 async function closeDevices(){
  hydration?.end();guide.clearVoice();
  if(timer!==null){clear(timer);timer=null}if(watch!==null){nav.geolocation.clearWatch(watch);watch=null}abort?.abort();stop.disabled=true;const release=lease;lease=null;
  if(tasks)void Promise.resolve(tasks).finally(()=>release?.());else release?.();
  const w=wake;wake=null;try{await w?.release()}catch{}$('wake').textContent='Maintien écran libéré à l’arrêt.';$('wake').dataset.warning='false';try{screen?.endObservation();screen?.clear()}catch{}doc.body.classList.remove('running')
 }
 async function finish(why){
  if(finishing||!['RUNNING','PREFLIGHT','CONNECTING','REVIEW'].includes(state))return;finishing=true;const was=state==='RUNNING'&&evidence;reason=why;
  state='STOPPING';hydration?.end();guide.stopVoice();action('Arrêt…',null);
  if(was){if(why!=='horloge'){const {now,v}=sample();evidence.tick(now,v)}await checkpoint()}
  await closeDevices();
  if(was){storageEnd=await storage();await checkpoint();$('end').hidden=false;$('timer').hidden=true;setState('BILAN','Test terminé — bilan à l’arrêt','Renseigne la batterie restante, les bips et rappels entendus, et si le tracé a réellement été suivi. Aucun guidage activé.',{urgent:true});$('after').oninput=()=>action('Exporter le rapport',num($('after'))!==null?exportFinal:null);action('Renseigner la batterie après',null)}
  else{setState('PREPARATION-INTERROMPUE','Préparation arrêtée','Aucune sortie n’a été créditée. Recharge la page à l’arrêt pour recommencer.',{urgent:true});action('Recharger la préparation',()=>location.reload())}
  finishing=false
 }
 async function exportFinal(){ck(record&&num($('after'))!==null,'BILAN');await checkpoint();renderReport(record);setState(saved?'RAPPORT-ENREGISTRE':'RAPPORT-A-CONSERVER','Rapport exportable','Conserve le rapport et le FIT original du Dura. '+(saved?'Copie locale relue.':'Copie locale non confirmée.')+' Aucune qualification de navigation ni du coach.');action('Exporter de nouveau le rapport',exportFinal)}
 stop.onclick=()=>{void finish('arret-volontaire')};
 globalThis.addEventListener('online',()=>{if(state.startsWith('VOIX-'))guide.stopVoice();if(['RUNNING','PREFLIGHT'].includes(state))void finish('reseau-detecte');else if(state==='CONDITIONS')conditions()});
 globalThis.addEventListener('offline',()=>{if(state==='CONDITIONS')conditions()});
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&state.startsWith('VOIX-'))guide.stopVoice();if(state==='RUNNING'){evidence.visibility(visible()?'visible':'hidden');if(!visible()){evidence.hidden();void finish('page-masquee')}}else if((state==='PREFLIGHT'||state==='CONNECTING')&&!visible())void finish('page-masquee')});
 globalThis.addEventListener('pagehide',()=>{if(state.startsWith('VOIX-'))guide.stopVoice();if(state==='RUNNING')void finish('page-quittee');else if(state==='PREFLIGHT'||state==='CONNECTING')void finish('page-quittee')});
 void run(boot);return {get state(){return state}};
}
