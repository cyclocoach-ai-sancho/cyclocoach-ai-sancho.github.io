import {assertSourceEntry} from './entry.mjs';
import {makeMigrationReceipt,validateMigrationReceipt} from '../../supplement/migration-v6-r33e.mjs';
import {validateExportReceipt} from '../../origin-backup/saved-copy-v6.mjs';
import {createEncryptedIntake} from '../../origin-backup/picker-intake-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href;
const ck=(b,m)=>{if(!b)throw Error(m)};
let phase='INIT',busy=false,action=null,secondary=null,controller=null,intake=null,receipt=null,leaving=false;
const clearSecret=()=>{$('password').value=''};
const check=signal=>{assertSourceEntry();ck(!signal?.aborted&&!document.hidden&&!leaving,'ACTION-A-L-ARRET')};
function display(state,title,info,panel,label,fn=null,stopLabel='Interrompre à l’arrêt',stopFn=null){
 phase=state;$('result').textContent='R33F · '+state+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;
 for(const id of ['consent','filesPanel','review'])$(id).hidden=id!==panel;
 go.textContent=label;stop.textContent=stopLabel;action=fn;secondary=stopFn;controls();
}
function passwordReady(){const p=$('password').value;return [...p].length>=12&&p.length<=256}
function controls(){
 let enabled=!!action&&!leaving&&!document.hidden;
 if(action===acceptConsent)enabled=enabled&&$('idle').checked&&$('local').checked;
 if(action===verifySelection)enabled=enabled&&intake?.summary().count>=2&&!intake.summary().cleanupRequired&&passwordReady();
 if(action===downloadReceipt)enabled=enabled&&!!receipt;
 go.disabled=busy||!enabled;stop.disabled=leaving||(busy?!controller:!secondary);
 for(const f of document.querySelectorAll('input,textarea'))f.disabled=busy||leaving;
}
const errorCode=e=>{const s=String(e?.message??'ERREUR');return /^[A-Z0-9-]{1,140}$/.test(s)?s:'ERREUR-TECHNIQUE'};
async function run(fn){
 if(!fn||busy||document.hidden||leaving)return;
 busy=true;controller=new AbortController();controls();const original=phase;
 try{await fn(controller.signal)}catch(e){
  clearSecret();receipt=null;$('review').replaceChildren();$('progress').textContent='';
  const reason=controller.signal.aborted?'INTERROMPU':errorCode(e);
  if(!leaving){
   if(intake?.summary().cleanupRequired||original==='NETTOYAGE'||reason==='RECEPTION-NETTOYAGE')display('NETTOYAGE','Nettoyage à reprendre','Contrôle non abouti. Aucun original modifié. '+reason,null,'Réessayer le nettoyage',reset);
   else if(intake)filesScreen('Contrôle non abouti : '+reason+'. Vérifie la sélection puis ressaisis la phrase secrète.');
   else display('CACHE-REVIEW','Préparation non aboutie','Aucune preuve positive. '+reason,null,'Préparer les ressources',install);
  }
 }finally{
  busy=false;controller=null;if(leaving){try{await closeIntake()}catch{}}
  controls();
 }
}
go.onclick=()=>void run(action);stop.onclick=()=>{if(busy){controller?.abort();return}if(secondary)void run(secondary)};
for(const id of ['idle','local'])$(id).onchange=controls;$('password').oninput=controls;
async function askWorker(type,signal,timeout=30000){
 const worker=navigator.serviceWorker?.controller;ck(!signal?.aborted&&worker?.scriptURL===script,'CONTROLEUR');
 const channel=new MessageChannel();let timer,cancel;try{
  const result=await new Promise((ok,no)=>{timer=setTimeout(()=>no(Error('DELAI-CACHE')),timeout);cancel=()=>no(Error('INTERROMPU'));signal?.addEventListener('abort',cancel,{once:true});channel.port1.onmessage=e=>ok(e.data);if(signal?.aborted)cancel();else worker.postMessage({type},[channel.port2])});
  ck(!signal?.aborted&&navigator.serviceWorker.controller===worker,'CONTROLEUR');return result;
 }finally{clearTimeout(timer);if(cancel)signal?.removeEventListener('abort',cancel);channel.port1.close()}
}
async function cacheProof(signal){
 const p=await askWorker('R33F-PROOF',signal);ck(p?.status==='OK'&&/^cyclocoach-migration-source-r33f-v1-[a-f0-9]{16}$/.test(p.cacheName)&&Number.isSafeInteger(p.count)&&p.count>0,'CACHE-INTEGRITE');return p
}
async function boot(signal){
 try{assertSourceEntry()}catch{display('BANC-VERROUILLE','Vérification indisponible','Cette adresse n’est pas le banc autorisé. Aucune donnée ouverte.',null,'Continuer');return}
 if(navigator.serviceWorker?.controller?.scriptURL!==script){display('CACHE-A-PREPARER','Préparation hors connexion','Prépare les ressources publiques avant de sélectionner tes fichiers.',null,'Préparer les ressources',install);return}
 const p=await cacheProof(signal);consentScreen(p.count,signal);
}
function consentScreen(n,signal){
 check(signal);$('idle').checked=$('local').checked=false;
 display('CONSENTEMENT','Vérifier sans restaurer',n+' ressources vérifiées. Confirme les conditions avant de sélectionner ta sauvegarde.','consent','Continuer',acceptConsent);
}
async function install(signal){
 check(signal);ck(navigator.onLine&&navigator.serviceWorker,'RESEAU-OU-CONTEXTE');
 display('CACHE-EN-COURS','Préparation','Vérification et mise en cache des ressources publiques.',null,'Traitement…');
 const old=await navigator.serviceWorker.getRegistration(scope.href);ck(!old||old.scope===scope.href&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){check(signal);ck(Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{check(signal);const r=await askWorker('R33F-REPAIR',signal,60000);ck(r?.ok,'CACHE-REPARATION')}
 await boot(signal);
}
function filesScreen(message=''){
 const s=intake?.summary();$('fileCount').textContent=(s?.count??0)+' fichier(s) chiffré(s) reçu(s) et relu(s) · '+((s?.bytes??0)/1048576).toFixed(1)+' Mio';
 display('SELECTION','Sélectionner la sauvegarde',message||'Sélectionne les volumes chiffrés habituels V6, y compris le fichier de clôture.','filesPanel','Vérifier tous les fichiers',verifySelection,'Annuler et nettoyer',reset);
}
async function closeIntake(){
 if(intake){try{const r=await intake.close();ck(r.temporaryEncryptedFilesRemoved===true,'RECEPTION-NETTOYAGE');intake=null}catch{throw Error('RECEPTION-NETTOYAGE')}}
 $('files').value='';$('original').value='';clearSecret();$('fileCount').textContent='';
}
async function reset(signal){
 receipt=null;clearSecret();$('review').replaceChildren();display('NETTOYAGE','Nettoyage de la sélection','Aucun fichier d’origine ni historique ne sera modifié.',null,'Traitement…');
 await closeIntake();check(signal);const p=await cacheProof(signal);consentScreen(p.count,signal);
}
async function acceptConsent(signal){
 check(signal);ck($('idle').checked&&$('local').checked,'CONSENTEMENT');await cacheProof(signal);check(signal);
 intake=await createEncryptedIntake({explicit:true,storage:{async getDirectory(){check(signal);const root=await navigator.storage.getDirectory();check(signal);return root.getDirectoryHandle('ccai-r33f-encrypted-intake-v1',{create:true})}}});
 check(signal);filesScreen();
}
$('files').onchange=()=>{
 const chosen=[...$('files').files];if(!chosen.length||busy||!intake||phase!=='SELECTION'||document.hidden)return;
 // Immediately read picker files into encrypted temporary storage.
 void run(async signal=>{
  clearSecret();display('RECEPTION-EN-COURS','Réception des volumes','Copie immédiate des fichiers chiffrés et relecture locale.',null,'Traitement…');let refused=0,duplicates=0;
  for(let i=0;i<chosen.length&&!signal.aborted;i++){check(signal);$('progress').textContent='Réception '+(i+1)+' / '+chosen.length;try{const r=await intake.add(chosen[i],{signal});if(r.duplicate)duplicates++}catch{refused++;if(intake.summary().cleanupRequired)throw Error('RECEPTION-NETTOYAGE')}}
  $('files').value='';$('progress').textContent='';filesScreen((signal.aborted?'Réception interrompue. ':'')+(refused?refused+' fichier(s) refusé(s). Resélectionne les volumes manquants. ':'Volumes reçus et relus. ')+(duplicates?duplicates+' doublon(s) exact(s) ignoré(s). ':'')+'Vérifie le jeu complet avant de saisir le secret.');
 });
};
async function verifySelection(signal){
 const pass=$('password').value,original=$('original').value.trim();clearSecret();receipt=null;$('review').replaceChildren();
 display('VERIFICATION-EN-COURS','Vérification intégrale','Authentification et relecture locale, sans restauration.',null,'Traitement…');
 ck([...pass].length>=12&&pass.length<=256&&original.length<=4096,'PHRASE-OU-RECU');
 let exact=null;if(original){try{exact=validateExportReceipt(JSON.parse(original))}catch{throw Error('RECU-ORIGINE-INVALIDE')}}
 check(signal);ck(intake&&!intake.summary().cleanupRequired&&intake.summary().count>=2,'FICHIERS-ABSENTS');
 await cacheProof(signal);check(signal);const files=await intake.files({signal});check(signal);
 const r=await makeMigrationReceipt(files,pass,{explicit:true,atRest:true,idleConfirmed:true,signal,originalExportReceipt:exact,progress:(n,t)=>{$('progress').textContent=Number.isSafeInteger(n)&&Number.isSafeInteger(t)?'Contrôle '+n+' / '+t:'Relecture locale…'}});
 ck(r.selectedSavedSetVerified===true&&r.candidateCreated===false&&r.liveRestorePerformed===false&&r.operationalDataRestored===false&&r.activationAuthorized===false&&r.externalStorageVerified===false,'RELECTURE');
 const p=validateMigrationReceipt(r.receipt);ck(r.originExportIdentityVerified===p.originalExportReceiptVerified,'RECU');
 await closeIntake();check(signal);receipt=p;$('progress').textContent='';
 const dl=document.createElement('dl');for(const [k,v] of [['Volumes (hors clôture)',p.volumeCount],['Enregistrements relus',p.rows],['Bases relues',p.databases],['Identité avec export d’origine',p.originalExportReceiptVerified?'Vérifiée':'Non attestée']]){const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=String(v);dl.append(a,b)}
 $('review').append(dl);
 const msg=document.createElement('p');msg.className='warning';msg.textContent='Conserve ensemble les volumes et ce reçu, et la phrase secrète séparément. Le reçu n’est ni une signature ni une preuve de dépôt externe. Il n’atteste aucune migration ni restauration.';$('review').append(msg);
 display('SAUVEGARDE-RELUE','Sauvegarde V6 relue','Jeu chiffré authentifié et relu intégralement. Copies temporaires nettoyées. Historique en service inchangé.','review','Enregistrer le reçu de migration',downloadReceipt,'Terminer sans téléchargement',reset);
}
async function downloadReceipt(signal){
 check(signal);ck(receipt,'RECU-ABSENT');
 const data=JSON.stringify(receipt,null,2)+'\n';const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='CycloCoach-recu-migration-V6.json';document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
 display('TELECHARGEMENT-DEMANDE','Reçu prêt','Téléchargement demandé. Vérifie sa présence avec les volumes sauvegardés ; son stockage externe n’est pas attesté.','review','Terminer',reset,'Télécharger à nouveau',downloadReceipt);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearSecret();controller?.abort()}controls()});
window.addEventListener('pagehide',()=>{leaving=true;receipt=null;clearSecret();$('original').value='';controller?.abort();if(!busy)void closeIntake().catch(()=>{});controls()});
void run(boot);
