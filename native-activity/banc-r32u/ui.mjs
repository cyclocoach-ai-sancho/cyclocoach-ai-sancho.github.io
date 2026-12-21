import {assertBankScope} from '../r32u/bank-scope.mjs';
import {createNativeActivityDeviceBank} from '../r32u/device-store-bank.mjs';
import {createNativeRecorderDeviceBank} from '../r32u/device-recorder-bank.mjs';
import {createBrowserObservations,acquireRecorderLease} from '../r32t/browser-observations.mjs';
import {inspectOrigin} from '../../origin-backup/inventory-v4.mjs';
import {recoveryAwareSourceIdbV4} from '../../startup/recovery-source-v4.mjs';
import {exportWithReceipt,verifySavedOriginVolumes} from '../../origin-backup/saved-copy-v4.mjs';
import {restoreSelectedOriginVolumes} from '../../origin-backup/selected-restore-v4.mjs';
import {confirmSecret} from '../../coach-route-forecast/long-distance/verified-seal-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,ck=(b,m)=>{if(!b)throw Error(m)};
const user={explicit:true,atRest:true},panels=['menu','recoveryPanel','telemetry','summary','idle','filesPanel','secret','confirmation'];
let phase='CACHE',prepared=false,busy=false,action=null,secondary=null,taskAbort=null,exportAbort=null,iterator=null,volume=null,receipt=null,url=null,lease=null,recorder=null,source=null,tick=null,restoreMode=false,selectedRecovery=null;
function display(s,title,info,visible=[],label='',fn=null,stopLabel='Interrompre à l’arrêt',stopFn=null){
 phase=s;$('result').textContent='R32U · '+s+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;
 for(const id of panels)$(id).hidden=!visible.includes(id);
 action=fn;secondary=stopFn;go.textContent=label||'Continuer';go.disabled=busy||!fn;stop.textContent=stopLabel;stop.disabled=!stopFn&&!(busy&&taskAbort)
}
function progress(n,t,kind){$('progress').textContent=({inventaire:'Inventaire',chiffrement:'Chiffrement',dechiffrement:'Déchiffrement',comparaison:'Comparaison',structure:'Enregistrements contrôlés','ordre-authentifie':'Fichiers authentifiés',prevalidation:'Prévalidation',ecriture:'Copie isolée','relecture-persistante':'Relecture persistante'}[kind]??'Contrôle')+' : '+n+' / '+t}
const clearSecret=()=>{$('password').value='';$('confirm').value=''};
function clearVolume(){if(url)URL.revokeObjectURL(url);url=null;volume=null}
async function abandon(){exportAbort?.abort();const i=iterator;iterator=null;exportAbort=null;if(i)try{await i.return()}catch{}clearVolume();receipt=null;clearSecret();lease?.();lease=null}
function menu(message='Choisis une opération. Les données restent locales.'){
 $('progress').textContent='';$('idleConfirmed').checked=false;$('files').value='';clearSecret();receipt=null;display('CACHE-OK','Sortie libre ou sauvegarde',message,['menu'],'Continuer',choose)
}
function errorCode(e){const s=String(e?.message??'ERREUR');return /^[A-Z0-9-]{1,120}$/.test(s)?s:'ERREUR-TECHNIQUE'}
async function run(fn){
 if(busy||!fn)return;busy=true;taskAbort=new AbortController();go.disabled=true;const original=phase;if(original.startsWith('RIDE-')&&original!=='RIDE-PREPARATION')stop.disabled=true;
 try{if(tick)await tick;await fn(taskAbort.signal)}
 catch(e){
  const reason=taskAbort.signal.aborted?'INTERROMPU':errorCode(e);clearSecret();$('progress').textContent='';
  if(original.startsWith('RIDE-')&&recorder){const st=recorder.status();if(st.state==='REVIEW')display('RIDE-REVIEW','Enregistrement à relire','Dernier état durable à vérifier. '+reason+'. Ne rien effacer.',[],'Revenir au menu',cancelReview);else renderRecorder(reason)}
  else if(original.startsWith('VERIFICATION-')||original.startsWith('RESTAURATION-')){
   lease?.();lease=null;display(restoreMode?'RESTAURATION-REVIEW':'VERIFICATION-REVIEW','Contrôle non réussi','Aucune preuve positive. '+reason+'. Ressaisis la phrase secrète et contrôle le jeu complet.',restoreMode?['filesPanel','secret','idle']:['filesPanel','secret'],restoreMode?'Réessayer la restauration isolée':'Réessayer la vérification',checkFiles,'Annuler',()=>menu())
  }else if(original==='EXPORT-PRET'&&!iterator){
   await abandon();display('EXPORT-PRET','Sauvegarde chiffrée V4','Saisie ou conditions non valides. '+reason+'.',['idle','secret','confirmation'],'Créer le premier volume',startExport,'Annuler',()=>menu())
  }else{await abandon();if(prepared)menu('Opération refusée : '+reason+'. Aucun jeu incomplet ne constitue une sauvegarde.');else display('CACHE-REVIEW','Ressources non vérifiées','Préparation impossible : '+reason+'.',[],'Préparer les ressources',install)}
 }finally{busy=false;taskAbort=null;if(phase.startsWith('RIDE-')&&phase!=='RIDE-REVIEW')refreshTelemetry();else go.disabled=!action;stop.disabled=!secondary}
}
go.onclick=()=>run(action);
stop.onclick=()=>{if(busy){taskAbort?.abort();exportAbort?.abort();if(phase==='RIDE-PREPARATION')void source?.stop();return}if(secondary)void run(secondary)};
async function cacheProof(signal){
 ck(navigator.serviceWorker?.controller?.scriptURL===script,'CONTROLEUR');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000),cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();try{const response=await fetch(new URL('proof.json',scope),{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});const p=await response.json();ck(response.ok&&response.headers.get('X-CycloCoach-Local')==='R32U'&&p.status==='OK'&&/^cyclocoach-native-r32u-v1-[a-f0-9]{16}$/.test(p.cacheName)&&p.count>0,'CACHE');return p}finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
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
  const c=new MessageChannel();try{await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('DELAI-CACHE')),60000);c.port1.onmessage=e=>{clearTimeout(timer);e.data?.ok?ok():no(Error('CACHE-REPARATION'))};navigator.serviceWorker.controller.postMessage({type:'R32U-REPAIR'},[c.port2])})}finally{c.port1.close()}
 }
 await boot(signal)
}
async function sourceInventory(signal){
 const idb=await recoveryAwareSourceIdbV4({explicit:true,signal}),inv=await inspectOrigin({explicit:true,idb});ck(inv.unknownDatabases.length===0&&inv.unknownLocalKeys.length===0,'SOURCES-NON-QUALIFIEES');return {idb,inv}
}
function requireSourcesStopped(){ck(!source||source.status().state==='IDLE','ATTENDRE-ARRET-CAPTEURS')}
async function choose(signal){
 ck(prepared,'CACHE');const mode=$('mode').value;
 // Lock the selection and remove any previous menu/refusal synchronously.
 display('OPERATION-EN-COURS','Contrôle préalable','Vérification des ressources et des conditions.',[],'Traitement…',null);
 await cacheProof(signal);requireSourcesStopped();
 if(mode==='ride'){
  await sourceInventory(signal);source=createBrowserObservations();recorder=createNativeRecorderDeviceBank({explicit:true,store:createNativeActivityDeviceBank({explicit:true}),source});
  display('RIDE-PREPARATION','Préparer la sortie libre','Sans parcours ni entraînement. Prépare le GPS et les appareils déjà associés, à l’arrêt.',['telemetry'],'Préparer GPS et capteurs',prepareRide,'Annuler',cancelReview)
 }else if(mode==='export'){await prepareExport(signal)}else{receipt=null;showFiles(mode==='restore')}
}
async function prepareRide(signal){await sourceInventory(signal);await recorder.prepare(user);renderRecorder()}
async function cancelReview(){void source?.stop();recorder=null;menu('Préparation interrompue ; les activités durables existantes ne sont pas effacées.')}
async function cancelRide(){await recorder.cancel(user);cancelReview()}
async function callRide(method,arg=user){if(['start','recover','resume','reconnect'].includes(method))await sourceInventory();await recorder[method](arg);renderRecorder()}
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
  display('RIDE-'+s,'Activité enregistrée',s==='SAVED'?'Analyse initiale enregistrée. Crée ensuite une sauvegarde chiffrée vérifiable.':'Arrêt sauvegardé durablement ; analyse non terminée.',['summary'],s==='SAVED'?'Préparer la sauvegarde V4':'Relancer l’analyse',s==='SAVED'?prepareExport:()=>callRide('retryAnalysis'),'Revenir au menu',()=>{requireSourcesStopped();recorder=null;menu()});
 }else if(s==='REVIEW')display('RIDE-REVIEW','Enregistrement à relire','Dernier état durable conservé ; aucune confirmation d’enregistrement final.',[],'Revenir au menu',cancelReview);
 refreshTelemetry()
}
async function prepareExport(signal){
 requireSourcesStopped();await cacheProof(signal);const {inv}=await sourceInventory(signal);const count=inv.databases.filter(d=>d.version!==null).length;
 ck(count+inv.localKeys.filter(x=>x.present).length>0,'AUCUNE-DONNEE-LOCALE');recorder=null;clearSecret();$('idleConfirmed').checked=false;
 display('EXPORT-PRET','Sauvegarde chiffrée V4',count+' base(s) présente(s). Ferme les autres onglets et saisis deux fois la phrase secrète.',['idle','secret','confirmation'],'Créer le premier volume',startExport,'Annuler',async()=>{await abandon();menu()})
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
 if(volume.final){const it=iterator;iterator=null;exportAbort=null;await it.return();lease?.();lease=null;display('CLOTURE-DEMANDEE','Téléchargement demandé','La sauvegarde n’est pas encore vérifiée sur disque.',[],'Vérifier les fichiers téléchargés',()=>{clearVolume();showFiles(false)})}
 else display('VOLUME-DEMANDE','Téléchargement demandé','Assure-toi que le fichier est présent avant le suivant.',[],'Préparer le volume suivant',nextVolume,'Interrompre',async()=>{await abandon();menu('Export interrompu.')})
}
function showFiles(restore){restoreMode=restore;clearSecret();$('files').value='';$('idleConfirmed').checked=false;
 display(restore?'RESTAURATION-PRETE':'VERIFICATION-PRETE',restore?'Restaurer une copie isolée':'Vérifier les fichiers',restore?'Aucune donnée en service ne sera remplacée.':'Sélectionne le jeu complet et ressaisis la phrase secrète.',restore?['filesPanel','secret','idle']:['filesPanel','secret'],restore?'Contrôler et restaurer la copie':'Vérifier la sauvegarde',checkFiles,'Annuler',()=>menu())
}
async function checkFiles(signal){
 const pass=$('password').value,files=[...$('files').files],idleConfirmed=$('idleConfirmed').checked;clearSecret();
 // Hide the previous review synchronously before any asynchronous proof, so
 // a retry cannot re-use an old state or clear a newly entered passphrase.
 display(restoreMode?'RESTAURATION-EN-COURS':'VERIFICATION-EN-COURS','Contrôle intégral','Authentification et vérification de tous les enregistrements.',[],'Traitement…',null);
 ck(files.length>0&&[...pass].length>=12&&pass.length<=256,'FICHIERS-OU-PHRASE');
 if(restoreMode)ck(idleConfirmed,'AUTRES-ONGLETS');await cacheProof(signal);requireSourcesStopped();lease=await acquireRecorderLease();
 const r=restoreMode?await restoreSelectedOriginVolumes(files,pass,{explicit:true,isolatedConfirmed:true,signal,progress}):await verifySavedOriginVolumes(files,pass,{explicit:true,receipt,signal,progress});
 if(restoreMode)ck(r.status==='VERIFIED'&&r.verifiedAfterTemporaryRemoval&&r.liveRestorePerformed===false,'RESTAURATION-PREUVE');else ck(r.selectedFilesVerified&&r.temporaryRemoved&&(!receipt||r.exactGeneratedSetVerified),'RELECTURE');
 lease?.();lease=null;receipt=null;$('progress').textContent='';$('files').value='';
 display(restoreMode?'COPIE-ISOLEE-OK':r.exactGeneratedSetVerified?'JEU-EXACT-VERIFIE':'JEU-VALIDE',restoreMode?'Copie isolée vérifiée':'Sauvegarde vérifiée',r.rows+' enregistrements · '+r.databases+' base(s). '+(restoreMode?'Données en service inchangées.':r.exactGeneratedSetVerified?'Correspondance exacte au jeu généré.':'Jeu authentifié, identité du dernier export non établie.'),[],'Revenir au menu',()=>menu())
}
function hide(){if(document.hidden&&recorder)void recorder.hidden().then(()=>{if(!busy&&phase.startsWith('RIDE-'))renderRecorder()})}
document.addEventListener('visibilitychange',hide);
window.addEventListener('pagehide',()=>{void recorder?.hidden();taskAbort?.abort();exportAbort?.abort();void abandon()});
setInterval(()=>{
 if(!recorder||busy||tick||!phase.startsWith('RIDE-')||document.hidden)return;
 if(recorder.status().state==='RECORDING'){tick=recorder.tick().then(()=>{if(!busy)renderRecorder()}).catch(()=>{if(!busy)renderRecorder()}).finally(()=>{tick=null})}
 else if(['PAUSED','INTERRUPTED'].includes(recorder.status().state))renderRecorder();
 else refreshTelemetry()
},1000);
run(boot);
