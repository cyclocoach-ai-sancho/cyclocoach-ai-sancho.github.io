import {speedDisplay,createFieldMotionSidecar} from '../r38v/field-observation.mjs';
import {reviewRecordedStudy} from '../r38s/read-only-study.mjs';
import {readStudyBundle,summarizeStudy,MAX_STUDY_BYTES} from '../r38s/study-bundle.mjs';
import {mountFieldAssembly} from '../r38o/field-assembly.mjs';
import {loadApprovedDirections,inspectApprovedDirectionFile,approvedStudyClips} from '../r38n/directional-voice.mjs';
import {VIEW_WIDTHS} from '../../coach-route-forecast/session/r32l/camera.mjs';
import {createPassiveObserver} from '../r32an/passive-observer.mjs';
import {matchPrepared} from '../r32an/prepared-match.mjs';
import {reviewRecordedFieldNavigation} from '../r32ak/read-only-review.mjs';
import {parseGPX} from '../../coach-route-weather/legacy/gpx.mjs';
import {assertFieldEntry,assertFieldScope,admitFieldSession} from '../r38v-guard/field-scope.mjs';
import {createPartitionedOperationalBackup,FIELD_SEPARATE_CONFIRMATION} from '../r38v-guard/operational-backup.mjs';
import {verifySavedOriginVolumes} from '../../origin-backup/saved-copy-v6.mjs';
import {createFieldNamespace} from '../r38v-guard/field-namespace.mjs';
import {createFieldArchiveBank} from '../r38v-guard/field-archive.mjs';
import {readRecoveryMarker} from '../../startup/recovery-gate-v1.mjs';
import {createRouteContextDeviceBank} from '../r38v-guard/device-context-bank.mjs';
import {compareDeviceActivity} from '../r32ad/comparison.mjs';
import {prepareTerrainOriginal} from '../r32ac/device-context.mjs';
import {prepareRouteContext} from '../r32ab/context.mjs';
import {listPrepared,makeSelectedGPX} from '../../coach-route-forecast/session/r32j/source.mjs';
import {read as readPrepared} from '../../coach-route-forecast/session/storage-r29-multi-v1.mjs';
import {prepareGeneratedRoute,reviewFourConfigurations} from '../../coach-route-forecast/route-use-v4/four-configurations.mjs';
import {captureFiles,inspectPlan,inspectGPXBatch,bindGPXChoices,inspectTerrainManifest,limits} from '../banc-r32aa/intake.mjs';
import {renderProfile,renderRouteReview} from '../banc-r32aa/profile-view.mjs';
import {createNativeRecorderDeviceBank} from '../r38v-guard/device-recorder-bank.mjs';
import {createBrowserObservations,acquireRecorderLease} from '../r32an/browser-observations.mjs';
import {inspectOrigin,readDatabase,ACTIVITY_DB,REPORT_DB} from '../../origin-backup/inventory-v6.mjs';
import {createCoachReportDeviceBank} from '../r38v-guard/device-report-bank.mjs';
import {validateCoachReportRows,emptyNativeStores,emptyReportStores} from '../../origin-backup/coach-report-validation-v1.mjs';
import {createEncryptedIntake} from '../../origin-backup/picker-intake-v1.mjs';
import {inspectRestoreBudget,restoreBudgetMessage} from '../../origin-backup/backup-budget-v1.mjs';
import {renderReport} from '../banc-r32y/report-view.mjs';
import {recoveryAwareSourceIdbV6} from '../../startup/recovery-source-v6.mjs';
import {confirmSecret} from '../../coach-route-forecast/long-distance/verified-seal-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,ck=(b,m)=>{if(!b)throw Error(m)};
const user={explicit:true,atRest:true},panels=['consentPanel','ordinaryPanel','menu','recoveryPanel','telemetry','summary','savedPanel','reportPanel','studyPanel','fitPanel','pendingPanel','idle','filesPanel','secret','confirmation','planPanel','generatedPanel','gpxPanel','terrainChoicePanel','manifestPanel','tilesPanel','reviewPanel','chosenPanel','reservationsPanel','protocolPanel'];
let phase='CACHE',prepared=false,busy=false,action=null,secondary=null,taskAbort=null,exportAbort=null,iterator=null,volume=null,receipt=null,url=null,lease=null,recorder=null,source=null,tick=null,restoreMode=false,selectedRecovery=null,intake=null,nativeStore=null,reportBank=null,currentId=null,currentReport=null,reviewSha=null;
let motion=null;
let assembly=null,fieldPrepared=false,observation=null,navReview=null,studyReview=null,experience=null,experienceReport=null,soundStep='test',viewWidth=600,overviewMode=false,batteryBefore=null,sameDuraDeclared=null,selectedGpxBlob=null;
let mapAudit={zoomChanges:0,recentres:0,overviewChanges:0,fullscreenAccepted:0,fullscreenRefused:0,fullscreenObserved:false};
let ns=null,archive=null,ordinary=null,ordinaryReview=null,archiveDomain='field';
function ordinaryArchive(){assertFieldScope();return ordinary??=createPartitionedOperationalBackup({explicit:true})}
function field(){assertFieldScope();return ns??=createFieldNamespace({explicit:true})}
function fieldArchive(){assertFieldScope();return archive??=createFieldArchiveBank({explicit:true})}
let rideContextText='',routeBank=null,currentComparison=null,routeMode=null,plan=null,planBytes=null,gpx=[],gen=[],refs=[],names=new Map(),routeInputs=[],manifestFile=null,manifest=null,terrain=null,terrainToken=null,review=null,routeValid=()=>true,routeOnError=null;
const active=s=>ck(!s?.aborted&&!document.hidden,'ACTION-A-L-ARRET');
function display(s,title,info,visible=[],label='',fn=null,stopLabel='Interrompre à l’arrêt',stopFn=null){
 routeValid=()=>true;routeOnError=null;phase=s;go.hidden=s==='RIDE-PREFLIGHT';$('fieldPreflight').hidden=s!=='RIDE-PREFLIGHT';$('result').textContent='R38V · '+s+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;
 for(const id of panels)$(id).hidden=!visible.includes(id);
 action=fn;secondary=stopFn;go.textContent=label||'Continuer';stop.textContent=stopLabel;controls()
}
function controls(){
 let enabled=!!action&&routeValid()&&!document.hidden;
 if(action===acceptConsent)enabled=enabled&&$('consentAtRest').checked&&$('consentField').checked;
 if(action===reviewNavigation)enabled=enabled&&$('idleConfirmed').checked;
 if(action===reviewStudy)enabled=enabled&&$('idleConfirmed').checked&&$('studyFile').files.length===1&&$('studyFile').files[0].size>0&&$('studyFile').files[0].size<=MAX_STUDY_BYTES;
 if(action===reviewOrdinary)enabled=enabled&&$('idleConfirmed').checked;
 if(action===startOrdinary)enabled=enabled&&$('idleConfirmed').checked&&(!ordinaryReview?.fieldBackupSeparateRequired||$('ordinaryConfirmed').checked);
 if(action===checkFiles)enabled=enabled&&!!intake?.summary().count&&!intake.summary().cleanupRequired;
 if(action===openSaved)enabled=enabled&&$('savedActivity').value!=='';
 if(action===reviewSavedFit)enabled=enabled&&$('pendingFit').value!=='';
 if(action===soundAction&&soundStep==='confirm-bip'&&experience?.tonesBusy())enabled=false;
 go.disabled=busy||!enabled||phase==='RIDE-PREFLIGHT';stop.disabled=busy?!taskAbort:!secondary;
 const p=assembly?.status().preflight;stop.hidden=phase==='RIDE-PREFLIGHT'&&!!(p?.stopAvailable||p?.state==='DURA_READY');
 for(const field of document.querySelectorAll('input,select'))field.disabled=busy;
 $('soundAction').disabled=busy||soundStep==='done'||(soundStep==='confirm-bip'&&experience?.tonesBusy());$('voiceFile').disabled=busy;$('downloadSelected').disabled=busy||!selectedGpxBlob||phase!=='CHOIX-DESCRIPTIF';
}
function progress(n,t,kind){$('progress').textContent=({inventaire:'Inventaire',chiffrement:'Chiffrement',dechiffrement:'Déchiffrement',comparaison:'Comparaison',structure:'Enregistrements contrôlés','ordre-authentifie':'Fichiers authentifiés',prevalidation:'Prévalidation',ecriture:'Copie isolée','relecture-persistante':'Relecture persistante'}[kind]??'Contrôle')+' : '+n+' / '+t}
const clearSecret=()=>{$('password').value='';$('confirm').value=''};
function clearVolume(){if(url)URL.revokeObjectURL(url);url=null;volume=null}
async function abandon(){exportAbort?.abort();const i=iterator;iterator=null;exportAbort=null;if(i)try{await i.return()}catch{}clearVolume();receipt=null;clearSecret();lease?.();lease=null}
function menu(message='Choisis une opération. Les données restent locales.') {
 ck(!intake,'RECEPTION-NETTOYAGE');motion?.discard();motion=null;currentId=null;currentReport=null;reviewSha=null;currentComparison=null;navReview=null;studyReview=null;$('studyFile').value='';observation=null;requireSourcesStopped();if(assembly){void assembly.close();assembly=null}fieldPrepared=false;experience?.close();experience=null;experienceReport=null;clearRoute();$('comparison').replaceChildren();$('reportRubrics').replaceChildren();
 $('progress').textContent='';$('idleConfirmed').checked=false;$('files').value='';clearSecret();receipt=null;archiveDomain='field';ordinaryReview=null;$('ordinaryConfirmed').checked=false;display('CACHE-OK','Journal des essais terrain',message,['menu'],'Continuer',choose)
}
function errorCode(e){const s=String(e?.message??'ERREUR');return /^[A-Z0-9-]{1,120}$/.test(s)?s:'ERREUR-TECHNIQUE'}
async function run(fn,routeError=routeOnError){
 if(busy||!fn||document.hidden)return;busy=true;taskAbort=new AbortController();controls();const original=phase;if(original.startsWith('RIDE-')&&original!=='RIDE-PREPARATION')stop.disabled=true;
 try{if(tick)await tick;await fn(taskAbort.signal)}
 catch(e){
  const reason=taskAbort.signal.aborted?'INTERROMPU':errorCode(e);clearSecret();$('progress').textContent='';
  if(original==='RIDE-PREPARATION'||original==='RIDE-PREFLIGHT'){blockField('Préparation interrompue : '+reason+'. Ferme le contrôle à l’arrêt.');void assembly?.close()}
  else if(routeError&&prepared&&!['CACHE-INTEGRITE','CONTROLEUR','DELAI-CACHE'].includes(reason)){routeError(reason)}else if(phase.startsWith('RAPPORT-')||phase.startsWith('FIT-')||original.startsWith('RAPPORT-')||original.startsWith('FIT-')){
   if(currentId){display('RAPPORT-REVIEW','Activité sauvegardée','Le dernier STOP est conservé. L’état durable sera relu ; aucune confirmation affichée. '+reason+'. Relis le rapport.',[],'Relire le rapport',loadReport,'Revenir au menu',()=>menu())}
   else menu('Opération refusée : '+reason+'.')
  }else if(original.startsWith('RIDE-')&&recorder){const st=recorder.status();if(st.state==='REVIEW')display('RIDE-REVIEW','Enregistrement à relire','Dernier état durable à vérifier. '+reason+'. Ne rien effacer.',[],'Revenir au menu',cancelReview);else renderRecorder(reason)}
  else if(original.startsWith('VERIFICATION-')||original.startsWith('RESTAURATION-')||original.startsWith('RECEPTION-')||phase.startsWith('VERIFICATION-')||phase.startsWith('RESTAURATION-')||phase.startsWith('RECEPTION-')||intake){
   lease?.();lease=null;display(restoreMode?'RESTAURATION-REVIEW':'VERIFICATION-REVIEW','Contrôle non réussi','Aucune preuve positive. '+reason+'. Ressaisis la phrase secrète et contrôle le jeu complet.',restoreMode?['filesPanel','secret','idle']:['filesPanel','secret'],!intake?'Repréparer la réception':restoreMode?'Réessayer la restauration isolée':'Réessayer la vérification',intake?checkFiles:()=>showFiles(restoreMode),'Annuler la sélection',leaveFiles)
  }else if(original.startsWith('ORDINARY-')){await abandon();ordinaryReview=null;showOrdinaryReview('Nouvelle revue nécessaire : '+reason+'.');
  }else if(original==='EXPORT-PRET'&&!iterator){
   await abandon();display('EXPORT-PRET','Archive chiffrée des essais terrain (.ccft)','Saisie ou conditions non valides. '+reason+'.',['idle','secret','confirmation'],'Créer le premier volume',startExport,'Annuler',()=>menu())
  }else{await abandon();if(prepared){if(original==='CONSENTEMENT'){display('CONSENTEMENT','Consentement nécessaire','Confirme les conditions à l’arrêt.',['consentPanel'],'Entrer dans l’espace d’essai',acceptConsent)}else menu('Opération refusée : '+reason+'. Aucun jeu incomplet ne constitue une sauvegarde.')}else display('CACHE-REVIEW','Ressources non vérifiées','Préparation impossible : '+reason+'.',[],'Préparer les ressources',install)}
 }finally{busy=false;taskAbort=null;controls();if(phase.startsWith('RIDE-')&&phase!=='RIDE-REVIEW')refreshTelemetry()}
}
go.onclick=()=>run(action);
stop.onclick=()=>{if(busy){taskAbort?.abort();exportAbort?.abort();if(phase==='RIDE-PREPARATION'){assembly?.cancelDirectionPreview();void source?.stop()}return}if(secondary)void run(secondary)};
async function cacheProof(signal){
 // Exact local CacheStorage verification performed by the controlling SW.
 // MessageChannel avoids synthetic fetch after picker reception and avoids
 // importing the worker's self-excluded manifest into the offline page.
 const worker=navigator.serviceWorker?.controller;ck(!signal?.aborted&&worker?.scriptURL===script,'CONTROLEUR');
 const channel=new MessageChannel();let timer,cancel;
 try{const p=await new Promise((ok,no)=>{
  timer=setTimeout(()=>no(Error('DELAI-CACHE')),30000);cancel=()=>no(Error('INTERROMPU'));signal?.addEventListener('abort',cancel,{once:true});
  channel.port1.onmessage=e=>ok(e.data);if(signal?.aborted)cancel();else worker.postMessage({type:'R38V-PROOF'},[channel.port2])
 });
 ck(!signal?.aborted&&navigator.serviceWorker?.controller===worker&&p?.status==='OK'&&/^cyclocoach-native-r38v-v1-[a-f0-9]{16}$/.test(p.cacheName)&&Number.isSafeInteger(p.count)&&p.count>0,'CACHE-INTEGRITE');return p
 }finally{clearTimeout(timer);if(cancel)signal?.removeEventListener('abort',cancel);channel.port1.close()}
}
async function boot(signal){
 try{assertFieldEntry();ck(window.top===window.self&&location.pathname===scope.pathname+'index.html','BANC-ORIGINE-EXACTE')}catch{display('BANC-VERROUILLE','Enregistrement non activé','Cette adresse n’est pas celle de l’espace d’essai autorisé. Aucune donnée personnelle n’est ouverte.',[],'Enregistrement indisponible');return}
 if(navigator.serviceWorker?.controller?.scriptURL!==script){display('CACHE-A-PREPARER','Préparation hors connexion','Prépare les ressources publiques avant l’essai hors connexion.',[],'Préparer les ressources',install);return}
 const p=await cacheProof(signal);prepared=true;$('consentAtRest').checked=false;$('consentField').checked=false;display('CONSENTEMENT','Essai terrain non opérationnel',p.count+' ressources vérifiées. Avant d’accéder aux journaux, confirme les conditions à l’arrêt.',['consentPanel'],'Entrer dans l’espace d’essai',acceptConsent,'Interrompre à l’arrêt',()=>{display('INTERROMPU','Essai non démarré','Aucune donnée ouverte. Recharge la page à l’arrêt pour reprendre.')})
}
async function acceptConsent(signal){
 await cacheProof(signal);active(signal);ck($('consentAtRest').checked&&$('consentField').checked,'CONSENTEMENT-TERRAIN');admitFieldSession({explicit:true,atRest:true,fieldOnly:true,priorGps:true,screenOn:true});menu('Choisis une opération. Les deux historiques et leurs archives restent distincts.')
}
$('consentAtRest').onchange=controls;$('consentField').onchange=controls;$('idleConfirmed').onchange=controls;$('ordinaryConfirmed').onchange=controls;
async function install(signal){
 assertFieldEntry();ck(navigator.onLine&&navigator.serviceWorker&&window.top===window.self,'RESEAU-OU-CONTEXTE');
 const previous=await navigator.serviceWorker.getRegistration(scope.href);ck(!previous||previous.scope===scope.href&&[previous.active,previous.installing,previous.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){ck(!signal.aborted&&Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{
  const c=new MessageChannel();try{await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('DELAI-CACHE')),60000);c.port1.onmessage=e=>{clearTimeout(timer);e.data?.ok?ok():no(Error('CACHE-REPARATION'))};navigator.serviceWorker.controller.postMessage({type:'R38V-REPAIR'},[c.port2])})}finally{c.port1.close()}
 }
 await boot(signal)
}
async function sourceInventory(signal){
 const scope=field();ck(await readRecoveryMarker({explicit:true,idb:scope.idb,signal})===null,'RECOVERY-SOURCE-BLOQUEE');const idb=await recoveryAwareSourceIdbV6({explicit:true,idb:scope.idb,signal}),inv=await inspectOrigin({explicit:true,idb,storage:scope.settings});ck(inv.unknownDatabases.length===0&&inv.unknownLocalKeys.length===0,'SOURCES-NON-QUALIFIEES');return {idb,inv}
}
function requireSourcesStopped(){ck(!source||source.status().state==='IDLE','ATTENDRE-ARRET-CAPTEURS')}
function stores(){const {idb}=field();routeBank=createRouteContextDeviceBank({explicit:true,idb});nativeStore=routeBank.store;reportBank=createCoachReportDeviceBank({nativeStore,explicit:true,idb})}
async function withStopped(signal,fn){
 requireSourcesStopped();ck(!document.hidden&&!signal?.aborted,'ACTION-A-L-ARRET');if(!routeBank)stores();const release=await routeBank.acquire();try{ck(!signal?.aborted&&!document.hidden,'ACTION-A-L-ARRET');await cacheProof(signal);const inventory=await sourceInventory(signal);ck(!signal?.aborted&&!document.hidden,'ACTION-A-L-ARRET');return await fn(inventory)}finally{release()}
}
async function choose(signal){
 assertFieldScope();ck(prepared,'CACHE');const mode=$('mode').value;
 // Lock the selection and remove any previous menu/refusal synchronously.
 display('OPERATION-EN-COURS','Contrôle préalable','Vérification des ressources et des conditions.',[],'Traitement…',null);
 await cacheProof(signal);requireSourcesStopped();
 if(mode==='protocol'){display('PROTOCOLE-OK','Protocole des sorties test','À lire avant le départ, exclusivement à l’arrêt.',['protocolPanel'],'Revenir au menu',()=>menu())}
 else if(mode==='ride'){await beginRide(signal)}
 else if(['TRAINING-GENERATED','TRAINING-IMPORTED','FREE-GPX'].includes(mode)){routeMode=mode;stores();if(mode==='FREE-GPX')showGPX();else showPlan()}
 else if(mode==='reservations'){stores();await showReservations(signal)}
 else if(mode==='reports'){stores();await listSaved(signal)}else if(mode==='export'){await prepareExport(signal)}else if(mode==='ordinary-export'){showOrdinaryReview()}else if(mode==='ordinary-verify'){archiveDomain='ordinary';receipt=null;await showFiles(false)}else{ck(['verify','restore'].includes(mode),'OPERATION');archiveDomain='field';receipt=null;await showFiles(mode==='restore')}
}
async function beginRide(signal,token=null,mnt=null,label=null,passive=null,duraDeclared=null){
 motion?.discard();motion=createFieldMotionSidecar();$('motionConsent').checked=false;$('motionState').hidden=true;sameDuraDeclared=null;rideContextText=token?('Parcours préparé : '+(label??token.selectedId)):'Sortie GPS sans parcours';
 await sourceInventory(signal);stores();routeBank.choose(token,mnt);observation=passive??createPassiveObserver();fieldPrepared=false;experienceReport=null;soundStep='test';viewWidth=600;overviewMode=false;batteryBefore=null;
 mapAudit={zoomChanges:0,recentres:0,overviewChanges:0,fullscreenAccepted:0,fullscreenRefused:0,fullscreenObserved:false};$('testMinutes').value='';$('batteryStart').value='';$('voiceFile').value='';$('voiceFileRow').hidden=true;$('soundState').textContent='Aucun son confirmé. Tu peux poursuivre sans audio.';$('soundAction').textContent='Tester le bip à l’arrêt (facultatif)';$('fullscreenState').textContent='';
 source=createBrowserObservations({lease:()=>routeBank.acquire()});recorder=createNativeRecorderDeviceBank({explicit:true,store:nativeStore,source,observation:{
 start:(...args)=>{try{observation.start(...args)}catch{}try{experience.start(...args)}catch{}},
 recover:(...args)=>{try{observation.recover(...args)}catch{}try{experience.recover(...args)}catch{}},
 accept:(...args)=>{try{observation.accept(...args)}catch{observation.stopView(args[0].at,'OBSERVATION-INTERROMPUE')}try{experience.accept(...args)}catch{experience.suspend()}},
 stopView:(...args)=>{try{observation.stopView(...args)}catch{}try{experience.suspend()}catch{}}
 }});
 assembly=mountFieldAssembly({root:$('fieldPreflight'),banner:$('cueBanner'),heart:$('heart'),cadence:$('cadence'),source,recorder,
  acquireDiagnosticLease:()=>routeBank.acquire(),displayOptions:{onChange:renderExperience},
  onPreflightChange:v=>{if(phase==='RIDE-PREFLIGHT')stop.hidden=!!(v.stopAvailable||v.state==='DURA_READY')},
  onPrepared:r=>{
   if(phase!=='RIDE-PREFLIGHT'||document.hidden||!['READY','RECOVERY-REQUIRED'].includes(r.recorderState)){blockField('Prévol non confirmé. Arrête le contrôle à l’arrêt.');void assembly?.close();return}
   fieldPrepared=true;void experience.armWake();renderRecorder()
  },onBlocked:()=>{blockField('Sources non prêtes. Aucun départ autorisé.');void assembly?.close()}});
 experience=assembly.experience;clearRoute();
 display('RIDE-PREPARATION',token?'Préparer la sortie avec parcours':'Préparer la sortie libre',token?'Choix confirmé, non encore enregistré. Le contexte exact sera conservé avant START ; aucun guidage ni cible.':'Sans parcours ni entraînement. Prépare le GPS et les capteurs déjà associés, à l’arrêt. Si un capteur est absent, ses mesures restent inconnues.',['telemetry'],'Tester le bip',soundAction,'Poursuivre sans audio à l’arrêt',prepareRide)
}
async function showReservations(signal){
 const rows=await withStopped(signal,()=>routeBank.listReservations());const pending=rows.filter(r=>!r.actualActivityCreated),box=$('reservationList');box.replaceChildren();for(const r of pending){const p=document.createElement('p');p.textContent=r.mode+' · '+r.id.slice(0,8)+' · Réserve sans journal trouvé';box.append(p)}
 display('RESERVATIONS-OK','Réservations à examiner',pending.length?pending.length+' réserve(s) sans journal. Pas une sortie ; aucune reprise ni suppression automatique.':'Aucune réserve sans journal trouvée.',['reservationsPanel'],'Revenir au menu',()=>menu())
}
function optionalBattery(id){const v=$(id).value.trim(),n=Number(v);return v!==''&&Number.isInteger(n)&&n>=0&&n<=100?n:null}
async function prepareRide(signal){
 await cacheProof(signal);await sourceInventory(signal);active(signal);if($('motionConsent').checked)motion?.arm({explicitConsent:true,fixedMountDeclared:true,atRest:true});experience.configure(Number($('testMinutes').value));batteryBefore=optionalBattery('batteryStart');experience.ready();
 display('RIDE-PREFLIGHT','Préparer les capteurs','À l’arrêt uniquement. Suis l’action mise en évidence.',['telemetry'],'',null,'Annuler le contrôle à l’arrêt',cancelReview)
}
function blockField(message){fieldPrepared=false;experience?.suspend();display('RIDE-REVIEW','Prévol interrompu',message,[],'Départ indisponible',null,'Fermer le contrôle à l’arrêt',cancelReview)}

function renderExperience(){
 if(!experience)return;const v=experience.summary(),status={'NOT-REQUESTED':'non demandé',REQUESTED:'demande en cours',ACQUIRED:'verrou acquis',RELEASED:'verrou perdu',REFUSED:'refusé',UNAVAILABLE:'indisponible',STOPPED:'arrêté'}[v.wake.state]??'non observé';
 $('wakeState').textContent='Maintien écran : '+status+(v.wake.losses?' · '+v.wake.losses+' perte(s)':'');
 $('stageState').textContent=v.stageText;$('hydrationState').textContent='Hydratation : '+v.hydration.slots+' créneau(x) · '+v.hydration.ended+' fin(s) technique(s)'+(v.voiceConfirmed?' · voix confirmée à l’arrêt':' · voix non confirmée');
}
function soundLabel(step,label,message){soundStep=step;$('soundAction').textContent=label;$('soundState').textContent=message;go.textContent=step==='done'?'Préparer les capteurs':label;action=step==='done'?prepareRide:soundAction;stop.textContent=step==='done'?'Annuler à l’arrêt':['preview-direction','confirm-direction'].includes(step)?'Poursuivre sans confirmer la direction':'Poursuivre sans voix à l’arrêt';secondary=step==='done'?cancelReview:prepareRide;controls()}
async function soundAction(signal){
 ck(phase==='RIDE-PREPARATION'&&experience,'ACTION-A-L-ARRET');
 if(soundStep==='test'){const ok=await experience.testBip();active(signal);soundLabel(ok?'confirm-bip':'test',ok?'J’ai entendu le bip':'Réessayer le bip',ok?'Écoute jusqu’à la fin. Confirme seulement si réellement entendu.':'Bip indisponible. Poursuis sans audio si nécessaire.')}
 else if(soundStep==='confirm-bip'){ck(experience.confirmBip(),'BIP');soundLabel('verify-voice','Vérifier la voix Antoine (facultatif)','Bip confirmé. Pour la voix, coupe Internet à l’arrêt ; garde GPS et Bluetooth actifs.')}
 else if(soundStep==='verify-voice'){
  if(navigator.onLine!==false){$('soundState').textContent='Voix : active le mode hors connexion à l’arrêt avant de vérifier.';return}
  let r;await withStopped(signal,async()=>{const guard=await recoveryAwareSourceIdbV6({explicit:true,signal});await guard.databases();r=await loadApprovedDirections({explicit:true,idb:guard,active:()=>!signal.aborted&&!document.hidden&&navigator.onLine===false});await guard.databases()});active(signal);await acceptVoiceResult(r,'R22Q')
 }else if(soundStep==='preview-voice'){ck(navigator.onLine===false,'HORS-CONNEXION');const ok=await experience.previewVoice();active(signal);soundLabel(ok?'confirm-voice':'preview-voice',ok?'J’ai entendu Hydratation':'Réessayer le mot Hydratation',ok?'Confirme uniquement si ce mot exact a été entendu.':'Fin technique non confirmée.')}
 else if(soundStep==='confirm-voice'){ck(navigator.onLine===false,'HORS-CONNEXION');experience.confirmVoice();if(assembly.status().directionPreview.ready)soundLabel('preview-direction','Tester une direction à l’arrêt','SIMULATION : observe la flèche et écoute le bip puis le message. Aucun déplacement demandé.');else soundLabel('done','Voix confirmée','Hydratation confirmée ; direction non disponible.')}
 else if(soundStep==='preview-direction'){ck(navigator.onLine===false,'HORS-CONNEXION');const ok=await assembly.directionPreview();active(signal);soundLabel(ok?'confirm-direction':'done',ok?'J’ai compris et vu la direction':'Voix de direction non confirmée',ok?'Confirme seulement si le bip, la direction et la flèche étaient perceptibles. Sinon poursuis sans confirmation.':'Fin de simulation non confirmée ; hydratation reste distincte.')}
 else if(soundStep==='confirm-direction'){ck(assembly.confirmDirectionPreview(),'DIRECTION-NON-CONFIRMEE');soundLabel('done','Prévol sonore terminé','Tu as déclaré le message et son affichage perceptibles à l’arrêt. Cette simulation ne valide pas le guidage ni l’audition en roulant.')}
}
async function acceptVoiceResult(ticket,source){
 const clip=approvedStudyClips(ticket,['hydratation'])?.get('hydratation')??null;
 const r={status:clip?'VERIFIED':'REVIEW',source,clip};
 let ok=await experience.prepareVoice(r);
 if(ok&&!await assembly.prepareDirectionPreview(ticket))ok=await experience.prepareVoice(r);
 $('voiceFileRow').hidden=ok;
 soundLabel(ok?'preview-voice':'verify-voice',ok?'Écouter Hydratation':'Revérifier la voix locale',ok?'Bibliothèque privée approuvée relue. Test sonore distinct nécessaire.':'Bibliothèque non disponible ou non approuvée. Sélectionne l’original privé ou poursuis sans voix.')
}
$('soundAction').onclick=()=>run(soundAction);
$('voiceFile').onchange=()=>{
 const file=$('voiceFile').files[0];$('voiceFile').value='';if(!file||busy||phase!=='RIDE-PREPARATION'||soundStep!=='verify-voice'||navigator.onLine!==false)return;
 // File reference captured on explicit picker action. No upload or write.
 void run(async signal=>{let r=null;try{r=await inspectApprovedDirectionFile(file,{explicit:true,active:()=>!signal.aborted&&!document.hidden&&navigator.onLine===false})}catch{}active(signal);await acceptVoiceResult(r,'FICHIER')})
};

async function cancelReview(){
 motion?.discard();fieldPrepared=false;experience?.close();const r=assembly?await assembly.close():{settled:true};await source?.stop();
 if(r?.settled!==true){blockField('Fin Bluetooth non confirmée. Ne lance aucune autre acquisition dans ce banc. Ferme la page à l’arrêt.');return}
 assembly=null;recorder=null;observation=null;menu('Préparation interrompue ; les activités durables existantes ne sont pas effacées.')
}
async function cancelRide(){await recorder.cancel(user);await cancelReview()}
function retainExperience(st){
 if(!experience||!st.activityId||experienceReport?.activityId===st.activityId)return;
 try{motion?.seal(st,{atRest:true})}catch{}
 experienceReport={activityId:st.activityId,evidence:experience.summary(),preflight:assembly?.status().preflight??null,cue:assembly?.status().cue??null,directionPreview:assembly?.status().directionPreview??null,cap:observation?.summary().course??null,routeStatus:observation?.summary().routeStatus??null,sameDuraDeclared,map:{...mapAudit},batteryBefore,motion:motion?.status()??null};experience.close();
 $('batteryEnd').value='';$('noCharge').checked=false;$('heard').value='';$('stagesHeard').checked=false;$('readability').value='';$('voiceClarity').value='';$('experienceJson').hidden=true;$('experienceJson').value='';$('copyState').textContent='Bilan de cette session seulement, non inclus dans les archives. À copier avant de fermer la page.'
}
async function callRide(method,arg=user){
 if(method==='start'){ck(fieldPrepared===true&&assembly?.status().sources.preflightSourcesReady===true,'PREVOL-NON-PRET');await cacheProof(taskAbort?.signal)}
 if(['start','resume'].includes(method))overviewMode=false;
 if(method==='reconnect')void experience?.armWake();

 if(['start','recover','resume','reconnect'].includes(method))await sourceInventory();if(method==='retryAnalysis')await withStopped(taskAbort?.signal,()=>recorder[method](arg));else await recorder[method](arg);
 if(method==='recover'){sameDuraDeclared=null;const c=await routeBank.context(recorder.status().activityId);rideContextText=c?'Parcours retrouvé : '+c.selectedId:'Journal sans parcours rattaché'}
 const st=recorder.status();try{if(method==='start'&&st.state==='RECORDING')await motion?.start(st,{atRest:true});else if(['pause','finish'].includes(method))motion?.endAtRest(st,{atRest:true});motion?.observeOwner(st)}catch{}if(st.state==='SAVED'){retainExperience(st);currentId=st.activityId;display('RAPPORT-EN-COURS','Essai terrain enregistré','STOP relu. Arrêt des capteurs puis calcul du rapport ; attends la fin.',[],'Traitement…',null);
  await source.stop();recorder=null;await loadReport(taskAbort?.signal);return}
 renderRecorder()
}
function refreshTelemetry(){
 if(!recorder)return;const st=recorder.status();try{motion?.observeOwner(st)}catch{}let sample=null;$('rideSetup').hidden=phase!=='RIDE-PREPARATION';renderExperience();assembly?.refresh();try{sample=source.read()}catch{}
 const measurement=(x)=>x?.status==='OBSERVED'?String(Math.round(x.value)):'—';
 if(!assembly){$('heart').textContent=measurement(sample?.heart);$('cadence').textContent=measurement(sample?.cadence)}
 $('speed').textContent=speedDisplay(sample).text;const motionView=motion?.status();$('motionState').hidden=!motionView?.enabled;$('motionState').textContent=motionView?.observation?.state==='recording'?'Observation inertielle facultative : '+motionView.completedWindows+' fenêtres recueillies, pente non qualifiée':motionView?.observation?.state==='ended'?'Observation inertielle terminée ; aucune pente calculée':'Observation inertielle non démarrée';
 $('gps').textContent=sample?.gps?.status==='OBSERVED'?'GPS : position disponible':'GPS : position indisponible ou non qualifiée';
 if(fieldPrepared)renderPassive(st.state);else{$('passive').hidden=true;$('mapControls').hidden=true}
 $('durable').textContent=rideContextText+' · '+st.durableEvents+' événements relus · '+(st.durableStatus??'aucune activité');
 let enabled=!!action;
 if(st.state==='READY'||['PAUSED','INTERRUPTED'].includes(st.state)&&source.status().state==='READY')enabled=enabled&&sample?.gps?.status==='OBSERVED';
 if(['PAUSED','INTERRUPTED'].includes(st.state)&&source.status().state==='STOPPING')enabled=false;
 if(st.state==='RECOVERY-REQUIRED')enabled=enabled&&$('activity').value!=='';
 if(['SAVED','SAVED-ANALYSIS-PENDING'].includes(st.state)&&source.status().state==='STOPPING')enabled=false;
 if(phase==='RIDE-PREFLIGHT'){const p=assembly?.status().preflight;stop.hidden=!!(p?.stopAvailable||p?.state==='DURA_READY');enabled=false}
 if(action===soundAction&&soundStep==='confirm-bip'&&experience?.tonesBusy())enabled=false;go.disabled=busy||!enabled;$('soundAction').disabled=busy||soundStep==='done'||(soundStep==='confirm-bip'&&experience?.tonesBusy())
}
$('activity').onchange=refreshTelemetry;
function renderRecorder(error=''){
 if(!fieldPrepared&&['RIDE-PREPARATION','RIDE-PREFLIGHT','RIDE-REVIEW'].includes(phase)){refreshTelemetry();return}
 const st=recorder.status(),s=st.state,src=source.status().state,pending=error?' '+error+'.':'';
 if(s==='READY')display('RIDE-READY','Prêt à enregistrer','Le GPS doit être disponible. Les mesures des capteurs absentes restent inconnues.'+pending,['telemetry'],'Démarrer la sortie à l’arrêt',()=>callRide('start'),'Annuler',cancelRide);
 else if(s==='RECOVERY-REQUIRED'){
  const old=$('activity').value;$('activity').replaceChildren(new Option('Choisir une activité',''),...st.unclosed.map((a,i)=>new Option('Activité '+(i+1)+' · '+a.status,a.id)));if(st.unclosed.some(a=>a.id===old))$('activity').value=old;
  display('RIDE-RECUPERATION','Sortie à récupérer','Sélectionne le journal durable. Le nouveau parcours préparé ne sera pas associé à cette ancienne sortie. Aucune reprise automatique.',['recoveryPanel','telemetry'],'Relire et récupérer',()=>callRide('recover',{...user,id:$('activity').value}),'Annuler',cancelRide)
 }else if(s==='RECORDING')display('RIDE-RECORDING','Enregistrement en cours','Les mesures sont enregistrées uniquement dans le journal d’essai. Trajet connu ; Dura enregistreur FIT. Actions à l’arrêt.'+pending,['telemetry'],'Mettre en pause à l’arrêt',()=>callRide('pause'),'Arrêter et enregistrer à l’arrêt',()=>callRide('finish'));
 else if(s==='PAUSED'||s==='INTERRUPTED')display('RIDE-'+s,s==='PAUSED'?'En pause':'Sortie interrompue','Aucune mesure ajoutée tant que la reprise n’est pas demandée.'+pending,['telemetry'],src==='READY'?'Reprendre à l’arrêt':'Reconnecter GPS et capteurs à l’arrêt',()=>callRide(src==='READY'?'resume':'reconnect'),'Arrêter et enregistrer à l’arrêt',()=>callRide('finish'));
 else if(s==='SAVED'||s==='SAVED-ANALYSIS-PENDING'){
  if(!experienceReport)retainExperience(st);const a=st.analysis;$('metrics').textContent=a?'Durée enregistrée : '+Math.round(a.recordingMs/1000)+' s · Pause : '+Math.round(a.pausedMs/1000)+' s · FC observée : '+(a.heart.mean===null?'—':Math.round(a.heart.mean)+' bpm')+' · Cadence observée : '+(a.cadence.mean===null?'—':Math.round(a.cadence.mean)+' tr/min'):'STOP relu. Analyse initiale à relancer.';
  display('RIDE-'+s,'Essai terrain enregistré',s==='SAVED'?'Analyse initiale enregistrée. Crée ensuite une sauvegarde chiffrée vérifiable.':'Arrêt sauvegardé durablement ; analyse non terminée.',['summary'],s==='SAVED'?'Calculer le rapport':'Relancer l’analyse',s==='SAVED'?async signal=>{currentId=st.activityId;await source.stop();recorder=null;await loadReport(signal)}:()=>callRide('retryAnalysis'),'Revenir au menu',()=>{requireSourcesStopped();recorder=null;menu()});
 }else if(s==='REVIEW')display('RIDE-REVIEW','Enregistrement à relire','Dernier état durable conservé ; aucune confirmation d’enregistrement final.',[],'Revenir au menu',cancelReview);
 refreshTelemetry()
}
function renderPassive(state){
 const box=$('passive'),canvas=$('traceCanvas'),ctx=canvas.getContext('2d');
 const atRest=['IDLE','READY','PAUSED','INTERRUPTED','RECOVERY-REQUIRED'].includes(state);
 box.hidden=state!=='RECORDING'&&!atRest;ctx.clearRect(0,0,canvas.width,canvas.height);canvas.hidden=true;$('mapControls').hidden=!atRest||box.hidden;
 for(const id of ['zoomIn','zoomOut','recenter','overview','fullscreen'])$(id).disabled=busy||!atRest;
 $('zoomIn').disabled=busy||!atRest||overviewMode||viewWidth===VIEW_WIDTHS[0];$('zoomOut').disabled=busy||!atRest||overviewMode||viewWidth===VIEW_WIDTHS.at(-1);
 $('fullscreen').textContent=document.fullscreenElement?'Quitter plein écran':'Plein écran';
 if(box.hidden||!observation)return;
 try{
  const v=observation.summary();$('overview').disabled=busy||!atRest||!['TRACE-SEULE','CARTE-PREPAREE-EXACTE'].includes(v.routeStatus);const frame=state==='RECORDING'?observation.frame(canvas.width,canvas.height,viewWidth):observation.previewFrame(canvas.width,canvas.height,viewWidth,overviewMode);
  const scope={'TRACE-SEULE':'Tracé seul, carte non associée','CARTE-PREPAREE-EXACTE':'Carte préparée, non qualifiée','SANS-PARCOURS':'Sans parcours','REPRISE-TRACE-NON-RECHARGEE':'Reprise : tracé non rechargé','TRACE-NON-OBSERVABLE':'Tracé non observable','CONTEXTE-DIFFERENT':'Contexte non concordant'}[v.routeStatus]??'Observation indisponible';
  const position=v.reason==='GPS-OBSERVE'?'GPS enregistré':'GPS non observé';
  $('passiveStatus').textContent=scope+' · '+position+' · '+v.usable+' positions distinctes';
  $('passiveProgress').textContent=v.progressM===null?'Projection : —':'Projection descriptive : '+(v.progressM/1000).toFixed(2)+' km';
  $('passiveAscent').textContent=v.ascentMode==='ascent'?'Ascension candidate sur le profil GPX':'Ascension : non observée';
  $('passiveJunction').textContent=v.junctions?'Passages projetés : '+v.junctions.projectedPassages:'Carrefours : non observés';
  if(!frame){$('passiveMapLabel').textContent='Affichage local indisponible';return}
  canvas.hidden=false;$('passiveMapLabel').textContent=(frame.roadMap?'Carte préparée + tracé':'Tracé / position seuls, sans fond routier')+' · '+(frame.orientation==='CAP'?(frame.courseSource==='native'?'cap natif':'cap estimé'):'nord carte')+(frame.preview?' · aperçu sans position':'')+(frame.overview?' · vue d’ensemble':' · fenêtre '+viewWidth+' m');
  const line=(segments,color,width)=>{ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;for(const [a,b] of segments){ctx.moveTo(...a);ctx.lineTo(...b)}ctx.stroke()};
  ctx.fillStyle='#edf2ef';ctx.fillRect(0,0,canvas.width,canvas.height);line(frame.roads,'#9baba3',1.5);line(frame.trace,'#176c53',4);
  if(frame.point){ctx.save();ctx.translate(...frame.point);ctx.fillStyle='#285aa5';ctx.beginPath();if(Number.isFinite(frame.relativeArrow)){ctx.rotate(frame.relativeArrow*Math.PI/180);ctx.moveTo(0,-12);ctx.lineTo(8,9);ctx.lineTo(0,5);ctx.lineTo(-8,9);ctx.closePath()}else ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();ctx.restore()}
 }catch{$('passiveStatus').textContent='Observation indisponible ; journal conservé';$('passiveProgress').textContent='';$('passiveAscent').textContent='';$('passiveJunction').textContent='';$('passiveMapLabel').textContent='';canvas.hidden=true}
}
function mapAtRest(){return !busy&&!document.hidden&&recorder&&['IDLE','READY','PAUSED','INTERRUPTED','RECOVERY-REQUIRED'].includes(recorder.status().state)}
function mapZoom(step){if(!mapAtRest()||overviewMode)return;const next=VIEW_WIDTHS[VIEW_WIDTHS.indexOf(viewWidth)+step];if(next){viewWidth=next;mapAudit.zoomChanges++;refreshTelemetry()}}
$('zoomIn').onclick=()=>mapZoom(-1);$('zoomOut').onclick=()=>mapZoom(1);
$('recenter').onclick=()=>{if(mapAtRest()){overviewMode=false;mapAudit.recentres++;refreshTelemetry()}};
$('overview').onclick=()=>{if(mapAtRest()&&['TRACE-SEULE','CARTE-PREPAREE-EXACTE'].includes(observation?.summary().routeStatus)){overviewMode=true;mapAudit.overviewChanges++;refreshTelemetry()}};
$('fullscreen').onclick=async()=>{if(!mapAtRest())return;try{if(document.fullscreenElement){await document.exitFullscreen()}else{await document.documentElement.requestFullscreen();if(document.fullscreenElement!==document.documentElement)throw Error('FULLSCREEN');mapAudit.fullscreenAccepted++;mapAudit.fullscreenObserved=true}$('fullscreenState').textContent='Plein écran : commande acceptée.'}catch{mapAudit.fullscreenRefused++;$('fullscreenState').textContent='Plein écran indisponible ou refusé.'}if(recorder)refreshTelemetry()};
document.addEventListener('fullscreenchange',()=>{if(recorder&&document.fullscreenElement===document.documentElement)mapAudit.fullscreenObserved=true;if(recorder)refreshTelemetry()});
function showExperienceReport(){
 const r=experienceReport;$('experiencePanel').hidden=!r||r.activityId!==currentId;if($('experiencePanel').hidden)return;
 $('directionCheckSummary').textContent=r.directionPreview?.understoodAndVisibleDeclared?'Direction de simulation : message et affichage déclarés perceptibles à l’arrêt.':r.directionPreview?.requests?'Direction de simulation : essai sans confirmation.':'Direction de simulation : non réalisée.';
 const e=r.evidence,h=e.hydration,w=e.wake;
 $('experienceText').textContent=[
 'Temps observé : '+Math.round(e.observedMs/1000)+' s · étapes : '+e.stage+' · bips d’étape demandés : '+e.bipRequested,
 'Maintien écran : '+w.acquired+' acquisition(s), '+w.losses+' perte(s), '+w.refused+' refus.',
 'Voix : '+e.voiceStatus+(e.voiceConfirmed?' · confirmée à l’arrêt':' · non confirmée'),
 'Hydratation : '+Math.round(h.rollingMs/1000)+' s de mouvement corroboré ; '+h.slots+' créneau(x), '+h.requests+' demande(s), '+h.ended+' fin(s) technique(s), '+h.cancelled+' annulation(s).',
 'Cap GPS : '+(r.cap?r.cap.nativeFixes+' natif(s), '+r.cap.estimatedFixes+' estimé(s), '+r.cap.unconfirmedFixes+' non confirmé(s)':'non observé')+'.',
 'Dura : enregistreur FIT ; navigation non demandée. '+(r.preflight?.duraObservation?'Observation Bluetooth : '+(r.preflight.duraObservation.notifications??'inconnu')+' notifications, télémétrie non qualifiée.':'Pas d’écoute Dura rapportée.'),
 'Inertie : '+(r.motion?.enabled?(r.motion.observation?.reason??'non observée')+' · '+r.motion.completedWindows+' fenêtres, '+(r.motion.validWindows??'—')+' valides ; aucune pente qualifiée.':'non demandée.'),
 'Zoom : '+r.map.zoomChanges+' · recentrage : '+r.map.recentres+' · plein écran : '+r.map.fullscreenAccepted+' accepté(s), '+r.map.fullscreenRefused+' refusé(s). Ni écran physique ni audibilité prouvés.'
 ].join('\n')
}
$('copyEvidence').onclick=async()=>{if(busy||document.hidden||!experienceReport||experienceReport.activityId!==currentId)return;
 const r=experienceReport,e=r.evidence;const details={schema:'CCAI-R38V-observations-temporaires-v1',activityId:currentId,sourceHead:currentReport?.report?.sourceHead??null,...r,batteryEnd:optionalBattery('batteryEnd'),noChargingDeclared:$('noCharge').checked,hydrationHeard:$('heard').value||null,stageBipsHeardDeclared:e.bipRequested>0&&$('stagesHeard').checked,readabilityDeclared:$('readability').value||null,voiceClarityDeclared:$('voiceClarity').value||null,physicalAudibilityProven:false,physicalScreenObserved:false};
 try{await navigator.clipboard.writeText(JSON.stringify(details,null,2));$('copyState').textContent='Bilan copié. Conserve-le dans tes notes si tu souhaites le relire.'}catch{$('copyState').textContent='Copie indisponible ; sélectionne le bilan JSON affiché ci-dessous.';$('experienceJson').hidden=false;$('experienceJson').value=JSON.stringify(details,null,2)}
};
async function listSaved(signal){
 display('RAPPORT-LISTE-EN-COURS','Essais terrain enregistrés','Lecture des activités durables à l’arrêt.',[],'Traitement…',null);
 const hs=await withStopped(signal,async()=>{try{return await nativeStore.list()}catch(e){if(e.message==='DATABASE-ABSENT')return [];throw e}});
 const stopped=hs.filter(h=>h.status==='STOPPED').sort((a,b)=>b.startAt-a.startAt);
 $('savedActivity').replaceChildren(new Option('Choisir une sortie',''),...stopped.map(h=>new Option(new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(h.startAt),h.id)));
 display('RAPPORT-LISTE','Essais terrain enregistrés',stopped.length?stopped.length+' sortie(s) arrêtée(s). Sélectionne une activité.':'Aucune activité STOP disponible.',['savedPanel'],'Consulter le rapport',openSaved,'Annuler',()=>menu())
}
$('savedActivity').onchange=controls;$('pendingFit').onchange=controls;
async function openSaved(signal){navReview=null;studyReview=null;$('studyFile').value='';currentId=$('savedActivity').value;ck(currentId,'ACTIVITY-ABSENT');await loadReport(signal)}
async function loadReport(signal){
 ck(currentId,'ACTIVITY-ABSENT');if(!reportBank)stores();
 display('RAPPORT-EN-COURS','Essai terrain enregistré','Vérification du journal et calcul des 12 rubriques.',[],'Traitement…',null);
 const result=await withStopped(signal,async()=>{const j=await nativeStore.read(currentId);ck(j.verified&&j.header.status==='STOPPED','ACTIVITY-NOT-SAVED');if(j.analysisPending)await nativeStore.analyzeSaved(currentId);const result=await reportBank.save(currentId,{explicit:true});currentComparison=await compareDeviceActivity(routeBank,currentId,{explicit:true,signal});return result});
 ck(result?.verified&&!signal?.aborted,'RAPPORT-NON-VERIFIE');currentReport=result;showReport()
}
function showReport(message=''){
 ck(currentReport?.verified&&currentReport.report.id===currentId,'RAPPORT-NON-VERIFIE');const view=renderReport($('reportRubrics'),currentReport.report);renderComparison();showExperienceReport();$('navReview').textContent=navReview??'Relecture GPS/navigation à l’arrêt disponible dans les opérations ci-dessous.';$('studyReview').textContent=studyReview??'';
 $('reportStatus').textContent='12 rubriques relues et conservées. '+view.source+'. Analyse sportive partielle ; aucune cible ni note inventée.';
 $('motionOption').disabled=!(motion?.status().availableForExport&&motion.status().activityId===currentId);$('reportAction').value='export';reviewSha=null;
 display('RAPPORT-OK','Rapport d’essai terrain',message||'Essai STOP et rapport sauvegardés séparément de l’historique habituel. Le FIT du Dura est facultatif.',['reportPanel'],'Continuer',reportNext,'Revenir au menu',()=>menu())
}
async function reportNext(signal){
 const next=$('reportAction').value;ck(currentReport?.verified&&currentId,'RAPPORT-NON-VERIFIE');
 if(next==='navigation'){
  $('idleConfirmed').checked=false;display('RAPPORT-NAVIGATION','Relire les observations GPS','À l’arrêt, ferme les autres onglets CycloCoach AI. Une carte préparée exactement concordante est nécessaire pour les carrefours.', ['idle'],'Relire le journal GPS',reviewNavigation,'Revenir au rapport',()=>showReport());
 }else if(next==='study'){
  $('studyFile').value='';$('idleConfirmed').checked=false;display('RAPPORT-ETUDE','Évaluer les directions après la sortie','À l’arrêt uniquement. Sélectionne le fichier privé préparé pour cette comparaison, puis confirme. Ce contrôle est facultatif.',['studyPanel','idle'],'Comparer au journal GPS',reviewStudy,'Revenir au rapport',()=>{$('studyFile').value='';showReport()});
 }else if(next==='motion'){
  const r=motion?.exportReport({atRest:true,explicit:true,id:currentId});ck(r,'OBSERVATION-INERTIELLE-ABSENTE');active(signal);
  const u=URL.createObjectURL(new Blob([JSON.stringify(r)],{type:'application/json'}));try{const a=document.createElement('a');a.href=u;a.download='CycloCoach-R38V-observation-privee.ccmotion';document.body.append(a);a.click();a.remove();motion.acknowledgeExport(currentId)}finally{setTimeout(()=>URL.revokeObjectURL(u),30000)}
  showReport('Téléchargement de l’observation privée demandé. Ce n’est ni une mesure de pente ni une preuve de conservation du fichier.');
 }else if(next==='export')await prepareExport(signal);else if(next==='menu')menu();else if(next==='fit'){
  $('fitFile').value='';display('FIT-SELECTION','Importer le FIT original','Sélectionne le fichier de cette sortie, à l’arrêt. L’original sera conservé même sans rapprochement.',['fitPanel'],'Sélectionner le fichier',null,'Revenir au rapport',()=>showReport())
 }else if(next==='pending')await listPending(signal);else throw Error('OPERATION')
}
async function reviewNavigation(signal){
 ck(currentId&&$('idleConfirmed').checked,'CONSENTEMENT-REVUE-TERRAIN');requireSourcesStopped();
 display('RAPPORT-NAVIGATION-EN-COURS','Relire les observations GPS','Recherche locale du tracé préparé exact, puis relecture du même journal STOP.',[],'Traitement…',null);
 let ref=null;
 await withStopped(signal,async()=>{const context=await routeBank.context(currentId,{signal});if(context){try{ref=(await matchPrepared(context.selectedGeometry,{signal}))?.ref??null}catch(e){active(signal);ref=null}}});
 const v=await reviewRecordedFieldNavigation(routeBank,currentId,{...user,idleConfirmed:true,preparedRef:ref,signal});
 ck(v.sourceRechecked&&!v.sourceWritten,'REVUE-NON-VERIFIEE');
 navReview=v.status==='REJOUE'?'Relecture descriptive : '+v.stats.distinctUsableFixes+' positions distinctes · '+v.navigation.projectedPassages+' passages candidats · '+v.altitude.entries+' entrées en ascension candidates. Ni écran/son physique, ni pente qualifiée.':v.status==='NON-APPLICABLE'?'Sans parcours : navigation non applicable.':'Navigation non observée : aucune carte préparée exactement concordante. Le journal reste disponible.';
 showReport()
}
$('studyFile').onchange=controls;
async function reviewStudy(signal){
 ck(currentId&&currentReport?.verified&&$('idleConfirmed').checked&&phase==='RAPPORT-ETUDE','CONSENTEMENT-REVUE-TERRAIN');requireSourcesStopped();active(signal);
 const file=$('studyFile').files[0],id=currentId;$('studyFile').value='';studyReview=null;
 display('RAPPORT-ETUDE-EN-COURS','Évaluer les directions','Relecture locale du journal STOP et du fichier privé.',[],'Traitement…',null);
 try{const bundle=await readStudyBundle(file,{explicit:true,signal});await withStopped(signal,async()=>{});active(signal);
 const v=await reviewRecordedStudy(routeBank,id,{...bundle,...user,idleConfirmed:true,signal});active(signal);ck(id===currentId,'ACTIVITY-DIFFERENTE');
 studyReview=summarizeStudy(v);showReport('Comparaison terminée. Résultat descriptif de cette session ; le journal et le rapport durable restent inchangés.');
 }catch(e){studyReview=null;showReport('Comparaison non réalisée ('+errorCode(e)+'). Journal conservé ; aucune modification. Tu peux reprendre les autres opérations.')}
}
async function listPending(signal){
 display('FIT-LISTE-EN-COURS','FIT conservés','Inventaire vérifié des FIT en attente.',[],'Traitement…',null);
 const v=await withStopped(signal,async({idb,inv})=>{const n=inv.databases.find(d=>d.name===ACTIVITY_DB),r=inv.databases.find(d=>d.name===REPORT_DB),ns=n.version===null?emptyNativeStores():await readDatabase(idb,n,{signal}),rs=r.version===null?emptyReportStores():await readDatabase(idb,r,{signal});return validateCoachReportRows(ns,rs,{signal})});
 const pending=v.fitRefs.filter(f=>!f.associated);$('pendingFit').replaceChildren(new Option('Choisir un FIT',''),...pending.map(f=>new Option(new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(f.startMs)+' · '+f.sha256.slice(0,8),f.sha256)));
 display('FIT-LISTE','FIT déjà conservés',pending.length?pending.length+' original(aux) en attente. Aucun n’est compté comme une seconde sortie.':'Aucun FIT en attente.',['pendingPanel'],'Examiner le FIT',reviewSavedFit,'Revenir au rapport',()=>showReport())
}
async function reviewSavedFit(signal){const sha=$('pendingFit').value;ck(sha,'FIT-ABSENT');await inspectAssociation(sha,signal)}
$('fitFile').onchange=()=>{
 const file=$('fitFile').files[0];if(!file||busy||phase!=='FIT-SELECTION'||!currentReport||document.hidden)return;
 // Read while access to the selected document is available, before any
 // cache/OPFS/lease awaits. The bytes are then validated and durably re-read.
 if(file.size<14||file.size>16*1024*1024){$('fitFile').value='';$('info').textContent='Fichier FIT de taille non admissible.';return}
 let binary;try{binary=file.arrayBuffer()}catch{$('fitFile').value='';$('info').textContent='Fichier sélectionné illisible. Sélectionne à nouveau le FIT.';return}binary.catch(()=>{});
 void run(async signal=>{
  display('FIT-RECEPTION','Réception du FIT','Lecture de l’original sélectionné.',[],'Traitement…',null);
  const buffer=await binary;ck(buffer.byteLength===file.size&&!signal.aborted,'FIT-LECTURE');$('fitFile').value='';
  const f=await withStopped(signal,()=>reportBank.importFit(new Uint8Array(buffer),{explicit:true}));ck(f.originalStored&&!f.independentActivityCreated,'FIT-READBACK');
  await inspectAssociation(f.sha256,signal)
 })
};
async function inspectAssociation(sha,signal){
 display('FIT-REVUE-EN-COURS','Contrôle du rapprochement','Vérification du temps et des positions avec tous les journaux natifs.',[],'Traitement…',null);
 const v=await withStopped(signal,()=>reportBank.reviewFit(sha,{explicit:true}));ck(!signal?.aborted,'INTERROMPU');reviewSha=null;
 if(currentReport.fitSha===sha){showReport('FIT exact déjà associé. Aucun doublon créé.');return}
 if(currentReport.fitSha){showReport('Autre FIT original conservé. L’association précédente n’a pas été remplacée.');return}
 if(v.status!=='UNIQUE-CANDIDATE'||v.candidate?.nativeId!==currentId||v.candidate?.sourceHead!==currentReport.report.sourceHead){showReport('FIT original conservé sans association : concordance unique non établie pour cette sortie. Aucun second comptage.');return}
 reviewSha=sha;const s=v.candidate.spatial;
 display('FIT-CANDIDAT','Confirmer le rapprochement','Concordance candidate : '+s.pairedRecords+' relevés appariés, '+Math.round(s.closeFraction*100)+' % proches. Vérifie que c’est bien la même sortie. Les sources resteront distinctes ; le FIT ne sera pas compté deux fois.',[],'Associer le FIT à cette sortie',confirmAssociation,'Conserver sans associer',()=>showReport('FIT original conservé en attente.'))
}
async function confirmAssociation(signal){
 const sha=reviewSha;ck(sha&&currentId,'FIT-ASSOCIATION-REFUSEE');display('FIT-ASSOCIATION-EN-COURS','Rapprochement','Nouvelle vérification des preuves et de l’original conservé.',[],'Traitement…',null);
 const v=await withStopped(signal,()=>reportBank.save(currentId,{explicit:true,confirmFitSha:sha}));ck(v.verified&&v.fitSha===sha&&v.report.fitAssociation?.fitCountedSeparately===false&&!signal?.aborted,'FIT-ASSOCIATION-REFUSEE');currentReport=v;showReport('FIT associé, journal GPS conservé : une seule activité logique.')
}
function showOrdinaryReview(message=''){
 archiveDomain='ordinary';ordinaryReview=null;clearSecret();$('idleConfirmed').checked=false;$('ordinaryConfirmed').checked=false;
 display('ORDINARY-REVIEW','Sauvegarde habituelle distincte',message||'Ferme les autres onglets CycloCoach AI. L’inventaire sera relu sans ouvrir les bases terrain.',['idle'],'Examiner l’inventaire habituel',reviewOrdinary,'Annuler',()=>menu())
}
async function reviewOrdinary(signal){
 await cacheProof(signal);requireSourcesStopped();ck($('idleConfirmed').checked,'AUTRES-ONGLETS');ordinaryReview=await ordinaryArchive().review({...user,idleConfirmed:true,signal});
 ck(ordinaryReview.status==='REVIEW-READY','SOURCES-NON-QUALIFIEES');ck(ordinaryReview.operationalDatabaseCount+ordinaryReview.operationalLocalKeyCount>0,'AUCUNE-DONNEE-LOCALE');
 $('ordinaryConfirmed').checked=false;$('ordinaryDetails').textContent=ordinaryReview.operationalDatabaseCount+' base(s) habituelle(s) · '+ordinaryReview.operationalLocalKeyCount+' réglage(s). '+ordinaryReview.fieldBackupMessage;$('ordinaryConfirmationLabel').hidden=!ordinaryReview.fieldBackupSeparateRequired;
 display('ORDINARY-EXPORT-PRET','Sauvegarde habituelle V6','Les fichiers habituels ne contiennent pas le journal d’essai. Saisis deux fois la phrase secrète.',['idle','ordinaryPanel','secret','confirmation'],'Créer le premier volume',startOrdinary,'Annuler',()=>menu())
}
async function startOrdinary(signal){
 ck(ordinaryReview&&$('idleConfirmed').checked,'REVUE-ABSENTE');const pass=$('password').value,confirm=$('confirm').value;clearSecret();confirmSecret(pass,confirm);
 const consent=ordinaryReview.fieldBackupSeparateRequired;ck(!consent||$('ordinaryConfirmed').checked,'CONFIRMATION-SAUVEGARDE-TERRAIN-SEPAREE');await cacheProof(signal);requireSourcesStopped();active(signal);
 exportAbort=new AbortController();const review=ordinaryReview;ordinaryReview=null;iterator=ordinaryArchive().exportOrdinary(review,pass,confirm,{...user,idleConfirmed:true,fieldConfirmation:consent?FIELD_SEPARATE_CONFIRMATION:null,signal:exportAbort.signal,progress});await nextVolume(signal)
}
async function prepareExport(signal){
 archiveDomain='field';requireSourcesStopped();await cacheProof(signal);const {inv}=await sourceInventory(signal);const count=inv.databases.filter(d=>d.version!==null).length;
 ck(count+inv.localKeys.filter(x=>x.present).length>0,'AUCUNE-DONNEE-LOCALE');recorder=null;clearSecret();$('idleConfirmed').checked=false;
 display('EXPORT-PRET','Archive chiffrée des essais terrain (.ccft)',count+' base(s) terrain présente(s). L’historique habituel n’est pas inclus. Ferme les autres onglets et saisis deux fois la phrase secrète.',['idle','secret','confirmation'],'Créer le premier volume',startExport,'Annuler',async()=>{await abandon();menu()})
}
async function startExport(signal){
 const pass=$('password').value,confirm=$('confirm').value;clearSecret();ck($('idleConfirmed').checked,'AUTRES-ONGLETS');confirmSecret(pass,confirm);
 await cacheProof(signal);requireSourcesStopped();ck(!signal.aborted,'INTERROMPU');
 exportAbort=new AbortController();await sourceInventory(exportAbort.signal);ck(!signal.aborted,'INTERROMPU');
 iterator=fieldArchive().exportArchive(pass,confirm,{...user,idleConfirmed:true,signal:exportAbort.signal,progress});await nextVolume(signal)
}
async function nextVolume(signal){
 ck(iterator&&!signal.aborted,'EXPORT-INTERROMPU');clearVolume();display('EXPORT-EN-COURS','Création du volume','Chiffrement local et relecture.',[],'Traitement…',null);
 const s=await iterator.next();ck(!signal.aborted&&!s.done&&s.value.proof?.localReadbackVerified===true,'RELECTURE');
 volume=s.value;receipt=volume.final?volume.receipt:null;$('progress').textContent='';
 display(volume.final?'CLOTURE-PRETE':'VOLUME-PRET',volume.final?'Clôture prête':'Volume '+(volume.index+1)+' prêt',volume.final?'Télécharge la clôture indispensable.':'Volume chiffré et relu exactement.',[],volume.final?'Télécharger la clôture':'Télécharger ce volume',download,'Interrompre',async()=>{await abandon();menu('Export interrompu.')})
}
async function download(){
 ck(volume,'VOLUME-ABSENT');if(!url)url=URL.createObjectURL(volume.file);const a=document.createElement('a');a.href=url;a.download=volume.name;document.body.append(a);a.click();a.remove();
 if(volume.final){const it=iterator;iterator=null;exportAbort=null;await it.return();lease?.();lease=null;display('CLOTURE-DEMANDEE','Téléchargement demandé','La sauvegarde n’est pas encore vérifiée sur disque.',[],'Vérifier les fichiers téléchargés',async()=>{clearVolume();await showFiles(false)})}
 else display('VOLUME-DEMANDE','Téléchargement demandé','Assure-toi que le fichier est présent avant le suivant.',[],'Préparer le volume suivant',nextVolume,'Interrompre',async()=>{await abandon();menu('Export interrompu.')})
}
async function closeIntake(){
 if(intake){const removed=await intake.close();ck(removed.temporaryEncryptedFilesRemoved===true,'RECEPTION-NETTOYAGE');intake=null}
 $('files').value='';$('fileCount').textContent='';$('budget').hidden=true
}
async function leaveFiles(){clearSecret();await closeIntake();menu('Sélection temporaire effacée. Les originaux restent inchangés.')}
async function showFiles(restore){
 ck(!restore||archiveDomain==='field','RESTAURATION-HABITUELLE-INTERDITE');restoreMode=restore;clearSecret();$('files').value='';$('idleConfirmed').checked=false;
 display('RECEPTION-PREPARATION','Préparer la réception','Création d’une réception locale temporaire des volumes chiffrés.',[],'Traitement…',null);
 await closeIntake();intake=await createEncryptedIntake({explicit:true,storage:archiveDomain==='field'?field().storage:navigator.storage});updateFileCount();filesReady()
}
function filesReady(message=''){
 const kind=restoreMode?'RESTAURATION':'VERIFICATION';
 display(kind+'-PRETE',restoreMode?'Restaurer une copie terrain isolée':archiveDomain==='ordinary'?'Vérifier une archive habituelle':'Vérifier une archive terrain',message||(restoreMode?'Copie terrain isolée ; aucune donnée en service ne sera remplacée.':'Sélectionne tous les volumes et la clôture ; copie locale immédiate.'),restoreMode?['filesPanel','secret','idle']:['filesPanel','secret'],restoreMode?'Contrôler et restaurer la copie':'Vérifier la sauvegarde',checkFiles,'Annuler la sélection',leaveFiles)
}
function updateFileCount(){const s=intake?.summary();$('fileCount').textContent=(s?.count??0)+' fichier(s) reçu(s) et relu(s) localement · '+((s?.bytes??0)/1048576).toFixed(1)+' Mio'}
async function updateBudget(){const bytes=intake?.summary().bytes??0;$('budget').hidden=!bytes;if(bytes)try{$('budget').textContent=restoreBudgetMessage(await inspectRestoreBudget(bytes))}catch{$('budget').textContent='Diagnostic de stockage indisponible. Aucune garantie d’espace.'}}
$('files').onchange=()=>{
 const chosen=[...$('files').files];if(!chosen.length||!intake||intake.summary().cleanupRequired||busy||!['VERIFICATION-PRETE','VERIFICATION-REVIEW','RESTAURATION-PRETE','RESTAURATION-REVIEW'].includes(phase))return;
 // No cache proof or other asynchronous work precedes the first external read.
 void run(async signal=>{
  clearSecret();display('RECEPTION-EN-COURS','Réception des volumes','Copie immédiate des fichiers chiffrés.',[],'Traitement…',null);let refused=0,duplicates=0;
  for(let i=0;i<chosen.length&&!signal.aborted;i++){progress(i+1,chosen.length,'Réception');try{const r=await intake.add(chosen[i],{signal});if(r.duplicate)duplicates++}catch{refused++;if(intake.summary().cleanupRequired)break}updateFileCount()}
  $('files').value='';$('progress').textContent='';await updateBudget();filesReady((signal.aborted?'Réception interrompue. ':'')+(refused?refused+' fichier(s) refusé(s). Ajoute les volumes manquants de nouveau. ':'Volumes reçus et relus. ')+(duplicates?duplicates+' doublon(s) exact(s) ignoré(s). ':'')+'Contrôle le jeu complet avant de saisir la phrase secrète.')
 })
};
async function checkFiles(signal){
 const pass=$('password').value,idleConfirmed=$('idleConfirmed').checked;clearSecret();
 display(restoreMode?'RESTAURATION-EN-COURS':'VERIFICATION-EN-COURS','Contrôle intégral','Authentification et vérification de tous les enregistrements.',[],'Traitement…',null);
 ck(intake?.summary().count>0&&[...pass].length>=12&&pass.length<=256,'FICHIERS-OU-PHRASE');
 if(restoreMode)ck(idleConfirmed,'AUTRES-ONGLETS');await cacheProof(signal);requireSourcesStopped();
 const files=await intake.files({signal});
 let r;if(archiveDomain==='ordinary'){ck(!restoreMode,'RESTAURATION-HABITUELLE-INTERDITE');lease=await acquireRecorderLease();try{r=await verifySavedOriginVolumes(files,pass,{explicit:true,receipt,signal,progress})}finally{lease?.();lease=null}}else r=restoreMode?await fieldArchive().restoreCopy(files,pass,{...user,isolatedConfirmed:true,signal,progress}):await fieldArchive().verify(files,pass,{...user,receipt,signal,progress});
 if(restoreMode)ck(r.status==='VERIFIED'&&r.verifiedAfterTemporaryRemoval&&r.liveRestorePerformed===false,'RESTAURATION-PREUVE');else ck(r.selectedFilesVerified&&r.temporaryRemoved&&(!receipt||r.exactGeneratedSetVerified),'RELECTURE');
 await closeIntake();lease?.();lease=null;receipt=null;$('progress').textContent='';
 display(restoreMode?'COPIE-ISOLEE-OK':r.exactGeneratedSetVerified?'JEU-EXACT-VERIFIE':'JEU-VALIDE',restoreMode?'Copie isolée vérifiée':'Sauvegarde vérifiée',r.rows+' enregistrements · '+(r.databases??'—')+' base(s). '+(restoreMode?'Données en service inchangées.':r.exactGeneratedSetVerified?'Correspondance exacte au jeu généré.':'Jeu authentifié, identité du dernier export non établie.'),[],'Revenir au menu',()=>menu())
}
function hide(){if(document.hidden&&phase==='RIDE-PREPARATION'&&source?.status().state==='IDLE'){experience?.suspend();taskAbort?.abort();controls();return}if(document.hidden&&recorder&&!fieldPrepared&&phase==='RIDE-PREFLIGHT'){taskAbort?.abort();blockField('Écran masqué avant la fin du prévol. Ferme le contrôle à l’arrêt.');void assembly?.close();return}if(document.hidden)experience?.suspend();if(document.hidden&&!recorder)taskAbort?.abort();controls();if(document.hidden&&recorder)void recorder.hidden().then(()=>{if(!busy&&phase.startsWith('RIDE-'))renderRecorder()})}
window.addEventListener('online',()=>{if(phase==='RIDE-PREPARATION')assembly?.cancelDirectionPreview();experience?.networkChanged()});window.addEventListener('offline',()=>experience?.networkChanged());
document.addEventListener('visibilitychange',hide);
window.addEventListener('pagehide',()=>{motion?.discard();experience?.close();void assembly?.close();clearRoute();void recorder?.hidden();taskAbort?.abort();exportAbort?.abort();void abandon();if(!busy&&intake)void closeIntake().catch(()=>{})});
setInterval(()=>{
 if(!recorder||busy||tick||!phase.startsWith('RIDE-')||document.hidden)return;
 if(recorder.status().state==='RECORDING'){tick=recorder.tick().then(()=>{if(!busy)renderRecorder()}).catch(()=>{if(!busy)renderRecorder()}).finally(()=>{tick=null})}
 else if(['PAUSED','INTERRUPTED'].includes(recorder.status().state))renderRecorder();
 else refreshTelemetry()
},1000);
function inputCapture(input,options,fn,fail){
 if(busy||document.hidden)return;let reading;
 try{const files=[...input.files];if(!files.length)return;reading=captureFiles(files,options)}catch(e){input.value='';fail(errorCode(e));return}
 // Reads are already initiated, before run / cache proof / lease.
 input.value='';void run(async signal=>{const result=await reading;active(signal);await fn(result,signal)},fail)
}
function showPlan(error=''){
 plan=null;planBytes=null;$('planSummary').textContent='';routeDisplay('PLAN-SELECTION','Plan d’entraînement déclaré',error?'Plan refusé : '+error+'. Sélectionne à nouveau le plan.':'Sélectionne le fichier du plan déjà préparé. Aucune séance ne sera inventée.',['planPanel'],'Sélectionner le plan',null)
}
$('planFile').onchange=()=>{if(!['PLAN-SELECTION','PLAN-PRET'].includes(phase))return;inputCapture($('planFile'),{count:1,each:limits.plan},async(files,signal)=>{
 routeDisplay('PLAN-EN-COURS','Lecture du plan','Contrôle des critères et de l’empreinte.',[],'Traitement…');await cacheProof(signal);plan=await inspectPlan(files[0],{signal});planBytes=files[0].bytes.slice();$('planSummary').textContent=plan.workout.objective+' · '+plan.workout.criteria.length+' critère(s) · SHA-256 '+plan.digest.slice(0,12)+'. Émission par le coach non attestée.';
 routeDisplay('PLAN-PRET','Plan déclaré relu','Critères structurés disponibles pour une comparaison descriptive.',['planPanel'],'Choisir les parcours',nextRoutes,()=>!!plan,showPlan)
 },showPlan)};
async function nextRoutes(signal){ck(plan,'PLAN-ABSENT');if(routeMode==='TRAINING-IMPORTED')showGPX();else await listGenerated(signal)}
async function listGenerated(signal){
 routeDisplay('PARCOURS-LISTE-EN-COURS','Parcours déjà préparés','Inventaire local R29A5 en lecture seule.',[],'Traitement…');
 gen=(await withStopped(signal,async()=>{const idb=await recoveryAwareSourceIdbV6({explicit:true,signal});return listPrepared({explicit:true,idb})})).filter(x=>x.source==='generated');const box=$('generatedList');box.replaceChildren();
 for(const [i,r] of gen.entries()){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.dataset.index=String(i);check.onchange=controls;label.className='choice';label.append(check,document.createTextNode(' Boucle '+(i+1)+' · '+(r.distanceM/1000).toFixed(2)+' km · '+r.points+' points'));box.append(label)}
 routeDisplay('PARCOURS-GENERES','Parcours proposés déjà préparés',gen.length?'Coche les boucles à comparer. Chaque paquet sera relu.':'Aucune boucle générée R29A5 disponible. Prépare d’abord un parcours dans le module existant.',['generatedPanel'],'Contrôler les parcours cochés',bindGenerated,()=>!!box.querySelector('input:checked'),code=>{routeDisplay('PARCOURS-GENERES','Parcours à revoir','Contrôle refusé : '+code+'. Aucun parcours retenu.',['generatedPanel'],'Contrôler les parcours cochés',bindGenerated,()=>!!box.querySelector('input:checked'))})
}
async function bindGenerated(signal){
 const selected=[...$('generatedList').querySelectorAll('input:checked')].map(e=>Number(e.dataset.index));ck(selected.length>0&&selected.length<=6,'PARCOURS');
 routeDisplay('PARCOURS-RELECTURE','Relire les paquets','Vérification de leur empreinte et géométrie candidate.',[],'Traitement…');
 const out=await withStopped(signal,async()=>{const result=[];const ordinary=await recoveryAwareSourceIdbV6({explicit:true,signal});await ordinary.databases();for(const i of selected){active(signal);const ref=gen[i],record=await readPrepared(ref.id,ref.revision);ck(record?.id===ref.id&&record.meta.source==='generated','PARCOURS-EMPREINTE');const id='boucle-'+(i+1);const c=await prepareGeneratedRoute(record.trace,{id,explicit:true,signal});result.push({c,name:'Boucle '+(i+1)+' · paquet '+record.id.slice(0,12),recordId:record.id,cacheRevision:record.meta.cacheRevision,record})}await ordinary.databases();return result});
 refs=out.map(x=>x.c);routeInputs=out.map(x=>({id:x.c.id,source:'generated',record:x.record}));names=new Map(out.map(x=>[x.c.id,x.name]));showTerrainChoice()
}
function showGPX(error=''){
 refs=[];gpx=[];routeInputs=[];$('gpxChoices').replaceChildren();$('gpxFiles').multiple=routeMode==='TRAINING-IMPORTED';routeDisplay('GPX-SELECTION','Sélectionner les GPX',error?'GPX refusé : '+error+'. Recommence la sélection.':routeMode==='FREE-GPX'?'Choisis un GPX pour une sortie libre.':'Choisis les GPX à comparer au plan.',['gpxPanel'],'Sélectionner les fichiers',null)
}
$('gpxFiles').onchange=()=>{if(!['GPX-SELECTION','GPX-PRETS'].includes(phase))return;inputCapture($('gpxFiles'),{count:routeMode==='FREE-GPX'?1:limits.gpxCount,each:limits.gpxEach,total:limits.gpxTotal},async(files,signal)=>{
 routeDisplay('GPX-EN-COURS','Lecture des originaux','Contrôle des GPX et des empreintes.',[],'Traitement…');await cacheProof(signal);const result=await inspectGPXBatch(files,{signal});gpx=result.items;const box=$('gpxChoices');box.replaceChildren();
 for(const f of gpx){const div=document.createElement('div'),label=document.createElement('label'),select=document.createElement('select');div.className='choice';label.textContent=f.name+' · SHA-256 '+f.initial.originalSha256.slice(0,12);select.dataset.id=f.id;select.onchange=controls;select.setAttribute('aria-label','Élément du GPX '+f.name);div.append(label,select);
  if(f.initial.status==='PREPARED')select.append(new Option('Élément '+(f.initial.itemIndex+1),'0'));
  else{select.append(new Option('Choisir un élément',''));for(const x of f.initial.choices)select.append(new Option((x.name||'Élément '+(x.index+1))+' · '+x.type+' · '+x.points+' points',String(x.index)))}
  box.append(div)}
 routeDisplay('GPX-PRETS','Originaux relus',gpx.length+' GPX distinct(s). '+(result.duplicates?result.duplicates+' doublon(s) exact(s) ignoré(s). ':'')+'Choisis explicitement chaque élément si nécessaire.',['gpxPanel'],'Analyser les éléments choisis',bindImported,()=>gpx.length>0&&[...box.querySelectorAll('select')].every(e=>e.value!==''),showGPX)
 },showGPX)};
async function bindImported(signal){
 const choices=[...$('gpxChoices').querySelectorAll('select')].map(e=>Number(e.value));routeDisplay('GPX-RELECTURE','Vérifier les éléments','L’original et l’élément choisi restent distincts.',[],'Traitement…');refs=await bindGPXChoices(gpx,choices,{signal});routeInputs=gpx.map((f,i)=>({id:f.id,source:'imported',bytes:f.bytes,itemIndex:choices[i]}));names=new Map(gpx.map(f=>[f.id,f.name]));showTerrainChoice()
}
function showTerrainChoice(error=''){
 terrain=null;terrainToken=null;manifest=null;manifestFile=null;$('manifestFile').value='';$('manifestSha').value='';$('tiles').value='';$('terrainChoice').value='none';
 routeDisplay('MNT-CHOIX','Altitude du parcours',error?'Contrôle non abouti : '+error+'. Choisis de nouveau le complément.':'L’altitude existante reste prioritaire si son profil est complet. Le MNT local est facultatif.',['terrainChoicePanel'],'Continuer',terrainNext,()=>true,showTerrainChoice)
}
async function terrainNext(signal){if($('terrainChoice').value==='none'){terrain=null;await calculate(signal)}else showManifest()}
function showManifest(error=''){
 manifest=null;manifestFile=null;$('manifestSummary').textContent='';$('manifestFile').value='';
 routeDisplay('MNT-MANIFESTE','Sélectionner le manifeste',error?'Manifeste refusé : '+error+'. Sélectionne-le de nouveau.':'Sélectionne le manifeste et sa référence SHA-256 distincte. Fichier R20D sources.json ou manifeste MNT local.',['manifestPanel'],'Vérifier le manifeste',checkManifest,()=>!!manifestFile&&/^[a-f0-9]{64}$/.test($('manifestSha').value.trim().toLowerCase()),showManifest)
}
$('manifestSha').oninput=controls;
$('manifestFile').onchange=()=>{if(phase!=='MNT-MANIFESTE')return;inputCapture($('manifestFile'),{count:1,each:limits.manifest},async(files,signal)=>{
 active(signal);manifestFile=files[0];$('manifestSummary').textContent='Manifeste reçu en mémoire : '+manifestFile.name+'. Empreinte attendue nécessaire.';controls()
 },showManifest)};
async function checkManifest(signal){
 const file=manifestFile,sha=$('manifestSha').value.trim().toLowerCase();routeDisplay('MNT-MANIFESTE-LECTURE','Contrôler le manifeste','Comparaison de l’empreinte attendue.',[],'Traitement…');await cacheProof(signal);manifest=await inspectTerrainManifest(file,sha,{signal});$('manifestSha').value='';showTiles()
}
function showTiles(error=''){
 terrain=null;terrainToken=null;$('tiles').value='';$('tilesSummary').textContent=manifest.tileIds.length+' dalle(s) attendue(s) : '+manifest.tileIds.join(' · ');
 routeDisplay('MNT-DALLES','Sélectionner les dalles',error?'Dalles refusées : '+error+'. Sélectionne le jeu complet.':'Manifeste relu. Sélectionne tous les TIFF référencés, sans fichier supplémentaire.',['tilesPanel'],'Sélectionner les dalles',null)
}
$('tiles').onchange=()=>{if(!['MNT-DALLES','MNT-PRET'].includes(phase)||!manifest)return;inputCapture($('tiles'),{count:limits.tiles,each:limits.tileEach,total:limits.tileTotal},async(files,signal)=>{
 routeDisplay('MNT-DALLES-LECTURE','Vérifier les dalles','Contrôle exact des octets et du format local. Aucune requête externe.',[],'Traitement…');await cacheProof(signal);terrainToken=await prepareTerrainOriginal({explicit:true,manifestBytes:manifestFile.bytes,expectedManifestSha:manifest.originalManifestSha,tiles:files,signal});terrain=terrainToken.terrain;$('tilesSummary').textContent=terrain.tiles+' dalle(s) vérifiée(s) · '+terrain.cells.toLocaleString('fr-FR')+' cellules · '+(terrain.binaryBytes/1048576).toFixed(1)+' Mio. Source et datum vertical déclarés, non attestés.';
 routeDisplay('MNT-PRET','Relief local candidat','Dalles relues en mémoire. La pente de chaussée n’est pas qualifiée.',['tilesPanel'],'Analyser',calculate,()=>!!terrain,showTerrainChoice)
 },showTiles)};
async function calculate(signal){
 routeDisplay('ANALYSE-EN-COURS','Calcul descriptif','Contrôle des sources à l’arrêt.',[],'Traitement…');
 ck(refs.length>0,'PARCOURS');review=await withStopped(signal,()=>reviewFourConfigurations(routeMode,{explicit:true,terrain,explicitTerrain:!!terrain,signal,candidates:refs,workout:plan?.workout??null}));ck(review.activationAuthorized===false&&!review.actualActivityCreated,'ACTIVATION');renderRouteReview($('review'),review,names);
 const message=review.trainingAssessment==='NOT-APPLICABLE'?'Sortie libre : profil descriptif, aucun objectif prescrit.':review.selectedId?'Une correspondance descriptive aux critères déclarés, sans validation sportive.':review.trainingAssessment==='TIE-REVIEW'?'Égalité non départagée : aucun choix imposé.':'Aucun parcours suffisamment conforme aux critères déclarés.';
 routeDisplay('PARCOURS-ANALYSES','Résultats',message,['reviewPanel'],review.selectedId?'Retenir pour contrôle':'Revenir au menu',review.selectedId?confirmChoice:()=>menu(),()=>true,showTerrainChoice)
}
async function confirmChoice(signal){
 ck(review?.selectedId&&refs.some(x=>x.id===review.selectedId)&&review.activationAuthorized===false,'CHOIX-ABSENT');active(signal);
 const token=await withStopped(signal,()=>prepareRouteContext({explicit:true,mode:routeMode,candidates:routeInputs,planBytes,terrain,explicitTerrain:!!terrain,selectedId:review.selectedId,signal}));
 const row=review.rows.find(x=>x.id===review.selectedId),identity=row.routeIdentity;ck(row&&(routeMode==='FREE-GPX'||row.profileConforms===true),'CHOIX-REFUSE');$('chosen').textContent=(names.get(row.id)??row.id)+' · '+(identity.originalSha256??identity.generatedDigest).slice(0,12)+'. Choix préparé, pas encore enregistré. Aucun guidage.';
 const mnt=terrainToken,selected=routeInputs.find(x=>x.id===row.id);ck(selected,'CHOIX-ABSENT');
 const item=selected.source==='imported'?parseGPX(selected.bytes).items[selected.itemIndex]:{type:'trace',segments:selected.record.trace.segments.map(seg=>seg.map(p=>({lat:p.lat,lon:p.lon,ele:null})))};
 // Optional map lookup at rest, before START; the exact context is bound by the recorder.
 let matched=null;await withStopped(signal,async()=>{try{matched=await matchPrepared(item,{signal})}catch(e){active(signal)}});
 const passive=createPassiveObserver({item,source:selected.source,prepared:matched?.prepared??null,contextDigest:token.contextDigest});
 selectedGpxBlob=null;try{selectedGpxBlob=makeSelectedGPX(item)}catch{}$('sameDura').checked=false;$('chosenMap').textContent=matched?'Correspondance exacte avec une carte préparée, non qualifiée.':'Aucune carte préparée exacte attestée ; tracé seul si observable.';$('gpxStatus').textContent=selectedGpxBlob?'Copie de la trace seule : ni instructions ni recalcul.':'Copie simplifiée indisponible : utilise l’original, le même élément et le même sens.';
 routeDisplay('CHOIX-DESCRIPTIF','Parcours retenu','Le tracé original reste inchangé. Vérifie le tracé et son sens ici ; le Dura enregistre sans navigation.',['chosenPanel','reviewPanel'],'Préparer l’enregistrement',s=>beginRide(s,token,mnt,names.get(row.id)??row.id,passive,null),()=>$('sameDura').checked)
}
$('sameDura').onchange=controls;
$('downloadSelected').onclick=()=>{if(busy||document.hidden||phase!=='CHOIX-DESCRIPTIF'||!selectedGpxBlob)return;const u=URL.createObjectURL(selectedGpxBlob),a=document.createElement('a');a.href=u;a.download='CycloCoach-R38V-trace.gpx';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);$('gpxStatus').textContent='Téléchargement demandé. Vérifie le tracé et son sens dans CycloCoach avant de poursuivre. Aucune navigation du Dura nécessaire.'};
function routeDisplay(s,title,info,visible=[],label='Continuer',fn=null,ok=()=>true,onError=null){
 display(s,title,info,visible,label,fn,'Annuler à l’arrêt',()=>menu());routeValid=ok;routeOnError=onError;controls()
}
function clearRoute(){
 selectedGpxBlob=null;$('sameDura').checked=false;routeMode=null;plan=null;planBytes=null;gpx=[];gen=[];refs=[];names=new Map();routeInputs=[];manifestFile=null;manifest=null;terrain=null;terrainToken=null;review=null;
 for(const id of ['planFile','gpxFiles','manifestFile','tiles'])$(id).value='';$('manifestSha').value='';for(const id of ['planSummary','gpxChoices','generatedList','review','chosen'])$(id).replaceChildren()
}
function renderComparison(){
 const box=$('comparison');box.replaceChildren();if(!currentComparison){const p=document.createElement('p');p.textContent='Aucun parcours rattaché à ce journal GPS.';box.append(p);return}
 const c=currentComparison,heading=document.createElement('h3'),p=document.createElement('p');heading.textContent='Parcours préparé et relief observé';p.textContent='Choix relu · '+c.selectedId+' · '+c.terrainStatus+'. Profils indépendants, pas de conformité sportive ni de pente qualifiée.';box.append(heading,p);renderProfile(box,c.planned.profile);
 const table=document.createElement('table'),head=document.createElement('tr');for(const text of ['Pente','Prévu %','Observé %']){const th=document.createElement('th');th.textContent=text;head.append(th)}table.append(head);
 for(const b of c.bands){const tr=document.createElement('tr');for(const text of [b.label,b.plannedFraction===null?'—':(100*b.plannedFraction).toFixed(1),b.observedRollingFraction===null?'—':(100*b.observedRollingFraction).toFixed(1)]){const td=document.createElement('td');td.textContent=text;tr.append(td)}table.append(tr)}
 const h=document.createElement('p');h.textContent='Proximité indicative observée : '+Math.round(c.geometry.groups.matched.metres)+' m. Dénominateurs indépendants ; ni taux d’achèvement ni mêmes portions prouvées. Mesures manquantes : inconnues.';box.append(table,h);const n=document.createElement('p'),fmt=x=>Number.isFinite(x)?Math.round(x)+' m':'—';const pn=c.planned.profile.neutral,on=c.observed.neutral;n.textContent='Plat strict 0 % / quasi-plat positif (0 à +1 % exclu) / quasi-plat négatif (−1 à 0 % exclus), distances prévues : '+[pn?.exactZeroM,pn?.underOnePositiveM,pn?.underOneNegativeM].map(fmt).join(' / ')+' ; observées : '+[on?.exactZeroM,on?.underOnePositiveM,on?.underOneNegativeM].map(fmt).join(' / ')+'. Montée dès +1 %, descente dès −1 %. Altitude ou pente inconnue non assimilée au plat.';box.append(n)
}

run(boot);
