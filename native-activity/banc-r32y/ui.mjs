import {assertBankScope} from '../r32u/bank-scope.mjs';
import {createNativeActivityDeviceBank} from '../r32u/device-store-bank.mjs';
import {createNativeRecorderDeviceBank} from '../r32u/device-recorder-bank.mjs';
import {createBrowserObservations,acquireRecorderLease} from '../r32t/browser-observations.mjs';
import {inspectOrigin,readDatabase,ACTIVITY_DB,REPORT_DB} from '../../origin-backup/inventory-v5.mjs';
import {createCoachReportDeviceBank} from '../r32x/device-report-bank.mjs';
import {validateCoachReportRows,emptyNativeStores,emptyReportStores} from '../../origin-backup/coach-report-validation-v1.mjs';
import {createEncryptedIntake} from '../../origin-backup/picker-intake-v1.mjs';
import {inspectRestoreBudget,restoreBudgetMessage} from '../../origin-backup/backup-budget-v1.mjs';
import {renderReport} from './report-view.mjs';
import {recoveryAwareSourceIdbV5} from '../../startup/recovery-source-v5.mjs';
import {exportWithReceipt,verifySavedOriginVolumes} from '../../origin-backup/saved-copy-v5.mjs';
import {restoreSelectedOriginVolumes} from '../../origin-backup/selected-restore-v5.mjs';
import {confirmSecret} from '../../coach-route-forecast/long-distance/verified-seal-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,ck=(b,m)=>{if(!b)throw Error(m)};
const user={explicit:true,atRest:true},panels=['menu','recoveryPanel','telemetry','summary','savedPanel','reportPanel','fitPanel','pendingPanel','idle','filesPanel','secret','confirmation'];
let phase='CACHE',prepared=false,busy=false,action=null,secondary=null,taskAbort=null,exportAbort=null,iterator=null,volume=null,receipt=null,url=null,lease=null,recorder=null,source=null,tick=null,restoreMode=false,selectedRecovery=null,intake=null,nativeStore=null,reportBank=null,currentId=null,currentReport=null,reviewSha=null;
function display(s,title,info,visible=[],label='',fn=null,stopLabel='Interrompre à l’arrêt',stopFn=null){
 phase=s;$('result').textContent='R32Y · '+s+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;
 for(const id of panels)$(id).hidden=!visible.includes(id);
 action=fn;secondary=stopFn;go.textContent=label||'Continuer';stop.textContent=stopLabel;controls()
}
function controls(){
 let enabled=!!action;
 if(action===checkFiles)enabled=enabled&&!!intake?.summary().count&&!intake.summary().cleanupRequired;
 if(action===openSaved)enabled=enabled&&$('savedActivity').value!=='';
 if(action===reviewSavedFit)enabled=enabled&&$('pendingFit').value!=='';
 go.disabled=busy||!enabled;stop.disabled=busy?!taskAbort:!secondary;
 for(const id of ['mode','savedActivity','reportAction','pendingFit','fitFile','files','password','confirm','idleConfirmed'])$(id).disabled=busy;
}
function progress(n,t,kind){$('progress').textContent=({inventaire:'Inventaire',chiffrement:'Chiffrement',dechiffrement:'Déchiffrement',comparaison:'Comparaison',structure:'Enregistrements contrôlés','ordre-authentifie':'Fichiers authentifiés',prevalidation:'Prévalidation',ecriture:'Copie isolée','relecture-persistante':'Relecture persistante'}[kind]??'Contrôle')+' : '+n+' / '+t}
const clearSecret=()=>{$('password').value='';$('confirm').value=''};
function clearVolume(){if(url)URL.revokeObjectURL(url);url=null;volume=null}
async function abandon(){exportAbort?.abort();const i=iterator;iterator=null;exportAbort=null;if(i)try{await i.return()}catch{}clearVolume();receipt=null;clearSecret();lease?.();lease=null}
function menu(message='Choisis une opération. Les données restent locales.') {
 ck(!intake,'RECEPTION-NETTOYAGE');currentId=null;currentReport=null;reviewSha=null;$('reportRubrics').replaceChildren();
 $('progress').textContent='';$('idleConfirmed').checked=false;$('files').value='';clearSecret();receipt=null;display('CACHE-OK','Sortie libre ou sauvegarde',message,['menu'],'Continuer',choose)
}
function errorCode(e){const s=String(e?.message??'ERREUR');return /^[A-Z0-9-]{1,120}$/.test(s)?s:'ERREUR-TECHNIQUE'}
async function run(fn){
 if(busy||!fn)return;busy=true;taskAbort=new AbortController();controls();const original=phase;if(original.startsWith('RIDE-')&&original!=='RIDE-PREPARATION')stop.disabled=true;
 try{if(tick)await tick;await fn(taskAbort.signal)}
 catch(e){
  const reason=taskAbort.signal.aborted?'INTERROMPU':errorCode(e);clearSecret();$('progress').textContent='';
  if(phase.startsWith('RAPPORT-')||phase.startsWith('FIT-')||original.startsWith('RAPPORT-')||original.startsWith('FIT-')){
   if(currentId){display('RAPPORT-REVIEW','Activité sauvegardée','Le dernier STOP est conservé. L’état durable sera relu ; aucune confirmation affichée. '+reason+'. Relis le rapport.',[],'Relire le rapport',loadReport,'Revenir au menu',()=>menu())}
   else menu('Opération refusée : '+reason+'.')
  }else if(original.startsWith('RIDE-')&&recorder){const st=recorder.status();if(st.state==='REVIEW')display('RIDE-REVIEW','Enregistrement à relire','Dernier état durable à vérifier. '+reason+'. Ne rien effacer.',[],'Revenir au menu',cancelReview);else renderRecorder(reason)}
  else if(original.startsWith('VERIFICATION-')||original.startsWith('RESTAURATION-')||original.startsWith('RECEPTION-')||phase.startsWith('VERIFICATION-')||phase.startsWith('RESTAURATION-')||phase.startsWith('RECEPTION-')||intake){
   lease?.();lease=null;display(restoreMode?'RESTAURATION-REVIEW':'VERIFICATION-REVIEW','Contrôle non réussi','Aucune preuve positive. '+reason+'. Ressaisis la phrase secrète et contrôle le jeu complet.',restoreMode?['filesPanel','secret','idle']:['filesPanel','secret'],!intake?'Repréparer la réception':restoreMode?'Réessayer la restauration isolée':'Réessayer la vérification',intake?checkFiles:()=>showFiles(restoreMode),'Annuler la sélection',leaveFiles)
  }else if(original==='EXPORT-PRET'&&!iterator){
   await abandon();display('EXPORT-PRET','Sauvegarde chiffrée V5','Saisie ou conditions non valides. '+reason+'.',['idle','secret','confirmation'],'Créer le premier volume',startExport,'Annuler',()=>menu())
  }else{await abandon();if(prepared)menu('Opération refusée : '+reason+'. Aucun jeu incomplet ne constitue une sauvegarde.');else display('CACHE-REVIEW','Ressources non vérifiées','Préparation impossible : '+reason+'.',[],'Préparer les ressources',install)}
 }finally{busy=false;taskAbort=null;controls();if(phase.startsWith('RIDE-')&&phase!=='RIDE-REVIEW')refreshTelemetry()}
}
go.onclick=()=>run(action);
stop.onclick=()=>{if(busy){taskAbort?.abort();exportAbort?.abort();if(phase==='RIDE-PREPARATION')void source?.stop();return}if(secondary)void run(secondary)};
async function cacheProof(signal){
 // Exact local CacheStorage verification performed by the controlling SW.
 // MessageChannel avoids synthetic fetch after picker reception and avoids
 // importing the worker's self-excluded manifest into the offline page.
 const worker=navigator.serviceWorker?.controller;ck(!signal?.aborted&&worker?.scriptURL===script,'CONTROLEUR');
 const channel=new MessageChannel();let timer,cancel;
 try{const p=await new Promise((ok,no)=>{
  timer=setTimeout(()=>no(Error('DELAI-CACHE')),30000);cancel=()=>no(Error('INTERROMPU'));signal?.addEventListener('abort',cancel,{once:true});
  channel.port1.onmessage=e=>ok(e.data);if(signal?.aborted)cancel();else worker.postMessage({type:'R32Y-PROOF'},[channel.port2])
 });
 ck(!signal?.aborted&&navigator.serviceWorker?.controller===worker&&p?.status==='OK'&&/^cyclocoach-native-r32y-v1-[a-f0-9]{16}$/.test(p.cacheName)&&Number.isSafeInteger(p.count)&&p.count>0,'CACHE-INTEGRITE');return p
 }finally{clearTimeout(timer);if(cancel)signal?.removeEventListener('abort',cancel);channel.port1.close()}
}
async function boot(signal){
 try{assertBankScope()}catch{display('BANC-VERROUILLE','Enregistrement non activé','Ce banc est réservé aux vérifications locales isolées. Aucune donnée personnelle n’est ouverte.',[],'Enregistrement indisponible');return}
 if(navigator.serviceWorker?.controller?.scriptURL!==script){display('CACHE-A-PREPARER','Préparation hors connexion','Prépare les ressources publiques avant le test local.',[],'Préparer les ressources',install);return}
 const p=await cacheProof(signal);prepared=true;menu(p.count+' ressources locales vérifiées.')
}
async function install(signal){
 assertBankScope();ck(navigator.onLine&&navigator.serviceWorker&&window.top===window.self,'RESEAU-OU-CONTEXTE');
 const previous=await navigator.serviceWorker.getRegistration(scope.href);ck(!previous||previous.scope===scope.href&&[previous.active,previous.installing,previous.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){ck(!signal.aborted&&Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{
  const c=new MessageChannel();try{await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('DELAI-CACHE')),60000);c.port1.onmessage=e=>{clearTimeout(timer);e.data?.ok?ok():no(Error('CACHE-REPARATION'))};navigator.serviceWorker.controller.postMessage({type:'R32Y-REPAIR'},[c.port2])})}finally{c.port1.close()}
 }
 await boot(signal)
}
async function sourceInventory(signal){
 const idb=await recoveryAwareSourceIdbV5({explicit:true,signal}),inv=await inspectOrigin({explicit:true,idb});ck(inv.unknownDatabases.length===0&&inv.unknownLocalKeys.length===0,'SOURCES-NON-QUALIFIEES');return {idb,inv}
}
function requireSourcesStopped(){ck(!source||source.status().state==='IDLE','ATTENDRE-ARRET-CAPTEURS')}
function stores(){nativeStore=createNativeActivityDeviceBank({explicit:true});reportBank=createCoachReportDeviceBank({nativeStore,explicit:true})}
async function withStopped(signal,fn){
 requireSourcesStopped();ck(!document.hidden&&!signal?.aborted,'ACTION-A-L-ARRET');const release=await acquireRecorderLease();try{ck(!signal?.aborted&&!document.hidden,'ACTION-A-L-ARRET');await cacheProof(signal);const inventory=await sourceInventory(signal);ck(!signal?.aborted&&!document.hidden,'ACTION-A-L-ARRET');return await fn(inventory)}finally{release()}
}
async function choose(signal){
 ck(prepared,'CACHE');const mode=$('mode').value;
 // Lock the selection and remove any previous menu/refusal synchronously.
 display('OPERATION-EN-COURS','Contrôle préalable','Vérification des ressources et des conditions.',[],'Traitement…',null);
 await cacheProof(signal);requireSourcesStopped();
 if(mode==='ride'){
  await sourceInventory(signal);stores();source=createBrowserObservations();recorder=createNativeRecorderDeviceBank({explicit:true,store:nativeStore,source});
  display('RIDE-PREPARATION','Préparer la sortie libre','Sans parcours ni entraînement. Prépare le GPS et les appareils déjà associés, à l’arrêt.',['telemetry'],'Préparer GPS et capteurs',prepareRide,'Annuler',cancelReview)
 }else if(mode==='reports'){stores();await listSaved(signal)}else if(mode==='export'){await prepareExport(signal)}else{receipt=null;await showFiles(mode==='restore')}
}
async function prepareRide(signal){await sourceInventory(signal);await recorder.prepare(user);renderRecorder()}
async function cancelReview(){await source?.stop();recorder=null;menu('Préparation interrompue ; les activités durables existantes ne sont pas effacées.')}
async function cancelRide(){await recorder.cancel(user);await cancelReview()}
async function callRide(method,arg=user){
 if(['start','recover','resume','reconnect'].includes(method))await sourceInventory();await recorder[method](arg);
 const st=recorder.status();if(st.state==='SAVED'){currentId=st.activityId;display('RAPPORT-EN-COURS','Activité enregistrée','STOP relu. Arrêt des capteurs puis calcul du rapport ; attends la fin.',[],'Traitement…',null);
  await source.stop();recorder=null;await loadReport(taskAbort?.signal);return}
 renderRecorder()
}
function refreshTelemetry(){
 if(!recorder)return;const st=recorder.status();let sample=null;try{sample=source.read()}catch{}
 const measurement=(x)=>x?.status==='OBSERVED'?String(Math.round(x.value)):'—';
 $('heart').textContent=measurement(sample?.heart);$('cadence').textContent=measurement(sample?.cadence);
 $('gps').textContent=sample?.gps?.status==='OBSERVED'?'GPS : position disponible':'GPS : position indisponible ou non qualifiée';
 $('durable').textContent=st.durableEvents+' événements relus · '+(st.durableStatus??'aucune activité');
 let enabled=!!action;
 if(st.state==='READY'||['PAUSED','INTERRUPTED'].includes(st.state)&&source.status().state==='READY')enabled=enabled&&sample?.gps?.status==='OBSERVED';
 if(['PAUSED','INTERRUPTED'].includes(st.state)&&source.status().state==='STOPPING')enabled=false;
 if(st.state==='RECOVERY-REQUIRED')enabled=enabled&&$('activity').value!=='';
 if(['SAVED','SAVED-ANALYSIS-PENDING'].includes(st.state)&&source.status().state==='STOPPING')enabled=false;
 go.disabled=busy||!enabled
}
$('activity').onchange=refreshTelemetry;
function renderRecorder(error=''){
 const st=recorder.status(),s=st.state,src=source.status().state,pending=error?' '+error+'.':'';
 if(s==='READY')display('RIDE-READY','Prêt à enregistrer','Le GPS doit être disponible. Les mesures des capteurs absentes restent inconnues.'+pending,['telemetry'],'Démarrer la sortie à l’arrêt',()=>callRide('start'),'Annuler',cancelRide);
 else if(s==='RECOVERY-REQUIRED'){
  const old=$('activity').value;$('activity').replaceChildren(new Option('Choisir une activité',''),...st.unclosed.map((a,i)=>new Option('Activité '+(i+1)+' · '+a.status,a.id)));if(st.unclosed.some(a=>a.id===old))$('activity').value=old;
  display('RIDE-RECUPERATION','Sortie à récupérer','Sélectionne le journal durable. Aucune reprise automatique.',['recoveryPanel','telemetry'],'Relire et récupérer',()=>callRide('recover',{...user,id:$('activity').value}),'Annuler',cancelRide)
 }else if(s==='RECORDING')display('RIDE-RECORDING','Enregistrement en cours','Les mesures sont enregistrées localement. Actions à l’arrêt.'+pending,['telemetry'],'Mettre en pause à l’arrêt',()=>callRide('pause'),'Arrêter et enregistrer à l’arrêt',()=>callRide('finish'));
 else if(s==='PAUSED'||s==='INTERRUPTED')display('RIDE-'+s,s==='PAUSED'?'En pause':'Sortie interrompue','Aucune mesure ajoutée tant que la reprise n’est pas demandée.'+pending,['telemetry'],src==='READY'?'Reprendre à l’arrêt':'Reconnecter GPS et capteurs à l’arrêt',()=>callRide(src==='READY'?'resume':'reconnect'),'Arrêter et enregistrer à l’arrêt',()=>callRide('finish'));
 else if(s==='SAVED'||s==='SAVED-ANALYSIS-PENDING'){
  const a=st.analysis;$('metrics').textContent=a?'Durée enregistrée : '+Math.round(a.recordingMs/1000)+' s · Pause : '+Math.round(a.pausedMs/1000)+' s · FC observée : '+(a.heart.mean===null?'—':Math.round(a.heart.mean)+' bpm')+' · Cadence observée : '+(a.cadence.mean===null?'—':Math.round(a.cadence.mean)+' tr/min'):'STOP relu. Analyse initiale à relancer.';
  display('RIDE-'+s,'Activité enregistrée',s==='SAVED'?'Analyse initiale enregistrée. Crée ensuite une sauvegarde chiffrée vérifiable.':'Arrêt sauvegardé durablement ; analyse non terminée.',['summary'],s==='SAVED'?'Calculer le rapport':'Relancer l’analyse',s==='SAVED'?async signal=>{currentId=st.activityId;await source.stop();recorder=null;await loadReport(signal)}:()=>callRide('retryAnalysis'),'Revenir au menu',()=>{requireSourcesStopped();recorder=null;menu()});
 }else if(s==='REVIEW')display('RIDE-REVIEW','Enregistrement à relire','Dernier état durable conservé ; aucune confirmation d’enregistrement final.',[],'Revenir au menu',cancelReview);
 refreshTelemetry()
}
async function listSaved(signal){
 display('RAPPORT-LISTE-EN-COURS','Sorties enregistrées','Lecture des activités durables à l’arrêt.',[],'Traitement…',null);
 const hs=await withStopped(signal,async()=>{try{return await nativeStore.list()}catch(e){if(e.message==='DATABASE-ABSENT')return [];throw e}});
 const stopped=hs.filter(h=>h.status==='STOPPED').sort((a,b)=>b.startAt-a.startAt);
 $('savedActivity').replaceChildren(new Option('Choisir une sortie',''),...stopped.map(h=>new Option(new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(h.startAt),h.id)));
 display('RAPPORT-LISTE','Sorties enregistrées',stopped.length?stopped.length+' sortie(s) arrêtée(s). Sélectionne une activité.':'Aucune activité STOP disponible.',['savedPanel'],'Consulter le rapport',openSaved,'Annuler',()=>menu())
}
$('savedActivity').onchange=controls;$('pendingFit').onchange=controls;
async function openSaved(signal){currentId=$('savedActivity').value;ck(currentId,'ACTIVITY-ABSENT');await loadReport(signal)}
async function loadReport(signal){
 ck(currentId,'ACTIVITY-ABSENT');if(!reportBank)stores();
 display('RAPPORT-EN-COURS','Activité enregistrée','Vérification du journal et calcul des 12 rubriques.',[],'Traitement…',null);
 const result=await withStopped(signal,async()=>{const j=await nativeStore.read(currentId);ck(j.verified&&j.header.status==='STOPPED','ACTIVITY-NOT-SAVED');if(j.analysisPending)await nativeStore.analyzeSaved(currentId);return reportBank.save(currentId,{explicit:true})});
 ck(result?.verified&&!signal?.aborted,'RAPPORT-NON-VERIFIE');currentReport=result;showReport()
}
function showReport(message=''){
 ck(currentReport?.verified&&currentReport.report.id===currentId,'RAPPORT-NON-VERIFIE');const view=renderReport($('reportRubrics'),currentReport.report);
 $('reportStatus').textContent='12 rubriques relues et conservées. '+view.source+'. Analyse sportive partielle ; aucune cible ni note inventée.';
 $('reportAction').value='export';reviewSha=null;
 display('RAPPORT-OK','Rapport de sortie',message||'Activité STOP et rapport sauvegardés localement. Le FIT du Dura est facultatif.',['reportPanel'],'Continuer',reportNext,'Revenir au menu',()=>menu())
}
async function reportNext(signal){
 const next=$('reportAction').value;ck(currentReport?.verified&&currentId,'RAPPORT-NON-VERIFIE');
 if(next==='export')await prepareExport(signal);else if(next==='menu')menu();else if(next==='fit'){
  $('fitFile').value='';display('FIT-SELECTION','Importer le FIT original','Sélectionne le fichier de cette sortie, à l’arrêt. L’original sera conservé même sans rapprochement.',['fitPanel'],'Sélectionner le fichier',null,'Revenir au rapport',()=>showReport())
 }else if(next==='pending')await listPending(signal);else throw Error('OPERATION')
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
async function prepareExport(signal){
 requireSourcesStopped();await cacheProof(signal);const {inv}=await sourceInventory(signal);const count=inv.databases.filter(d=>d.version!==null).length;
 ck(count+inv.localKeys.filter(x=>x.present).length>0,'AUCUNE-DONNEE-LOCALE');recorder=null;clearSecret();$('idleConfirmed').checked=false;
 display('EXPORT-PRET','Sauvegarde chiffrée V5',count+' base(s) présente(s). Ferme les autres onglets et saisis deux fois la phrase secrète.',['idle','secret','confirmation'],'Créer le premier volume',startExport,'Annuler',async()=>{await abandon();menu()})
}
async function startExport(signal){
 const pass=$('password').value,confirm=$('confirm').value;clearSecret();ck($('idleConfirmed').checked,'AUTRES-ONGLETS');confirmSecret(pass,confirm);
 await cacheProof(signal);requireSourcesStopped();lease=await acquireRecorderLease();ck(!signal.aborted,'INTERROMPU');
 exportAbort=new AbortController();const {idb}=await sourceInventory(exportAbort.signal);ck(!signal.aborted,'INTERROMPU');
 iterator=exportWithReceipt(pass,confirm,{explicit:true,idleConfirmed:true,idb,signal:exportAbort.signal,progress});await nextVolume(signal)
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
 restoreMode=restore;clearSecret();$('files').value='';$('idleConfirmed').checked=false;
 display('RECEPTION-PREPARATION','Préparer la réception','Création d’une réception locale temporaire des volumes chiffrés.',[],'Traitement…',null);
 await closeIntake();intake=await createEncryptedIntake({explicit:true});updateFileCount();filesReady()
}
function filesReady(message=''){
 const kind=restoreMode?'RESTAURATION':'VERIFICATION';
 display(kind+'-PRETE',restoreMode?'Restaurer une copie isolée':'Vérifier les fichiers',message||(restoreMode?'Aucune donnée en service ne sera remplacée.':'Sélectionne tous les volumes et la clôture ; copie locale immédiate.'),restoreMode?['filesPanel','secret','idle']:['filesPanel','secret'],restoreMode?'Contrôler et restaurer la copie':'Vérifier la sauvegarde',checkFiles,'Annuler la sélection',leaveFiles)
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
 if(restoreMode)ck(idleConfirmed,'AUTRES-ONGLETS');await cacheProof(signal);requireSourcesStopped();lease=await acquireRecorderLease();
 const files=await intake.files({signal});
 const r=restoreMode?await restoreSelectedOriginVolumes(files,pass,{explicit:true,isolatedConfirmed:true,signal,progress}):await verifySavedOriginVolumes(files,pass,{explicit:true,receipt,signal,progress});
 if(restoreMode)ck(r.status==='VERIFIED'&&r.verifiedAfterTemporaryRemoval&&r.liveRestorePerformed===false,'RESTAURATION-PREUVE');else ck(r.selectedFilesVerified&&r.temporaryRemoved&&(!receipt||r.exactGeneratedSetVerified),'RELECTURE');
 await closeIntake();lease?.();lease=null;receipt=null;$('progress').textContent='';
 display(restoreMode?'COPIE-ISOLEE-OK':r.exactGeneratedSetVerified?'JEU-EXACT-VERIFIE':'JEU-VALIDE',restoreMode?'Copie isolée vérifiée':'Sauvegarde vérifiée',r.rows+' enregistrements · '+r.databases+' base(s). '+(restoreMode?'Données en service inchangées.':r.exactGeneratedSetVerified?'Correspondance exacte au jeu généré.':'Jeu authentifié, identité du dernier export non établie.'),[],'Revenir au menu',()=>menu())
}
function hide(){if(document.hidden&&recorder)void recorder.hidden().then(()=>{if(!busy&&phase.startsWith('RIDE-'))renderRecorder()})}
document.addEventListener('visibilitychange',hide);
window.addEventListener('pagehide',()=>{void recorder?.hidden();taskAbort?.abort();exportAbort?.abort();void abandon();if(!busy&&intake)void closeIntake().catch(()=>{})});
setInterval(()=>{
 if(!recorder||busy||tick||!phase.startsWith('RIDE-')||document.hidden)return;
 if(recorder.status().state==='RECORDING'){tick=recorder.tick().then(()=>{if(!busy)renderRecorder()}).catch(()=>{if(!busy)renderRecorder()}).finally(()=>{tick=null})}
 else if(['PAUSED','INTERRUPTED'].includes(recorder.status().state))renderRecorder();
 else refreshTelemetry()
},1000);
run(boot);
