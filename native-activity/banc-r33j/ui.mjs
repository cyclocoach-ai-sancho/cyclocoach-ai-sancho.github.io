import {assertTargetEntry} from './entry.mjs';
import {validateMigrationReceipt} from '../../supplement/migration-v6-r33e.mjs';
import {relinkMigrationCopy} from '../../supplement/migration-relink-r33i.mjs';
import {STAGING} from '../../origin-backup/inventory-v6.mjs';
import {createEncryptedIntake} from '../../origin-backup/picker-intake-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href;
const ck=(b,m)=>{if(!b)throw Error(m)};
let phase='INIT',busy=false,action=null,secondary=null,controller=null,intake=null,portable=null,leaving=false;
const admitted=()=>$('idle').checked&&$('newPhone').checked&&$('preserved').checked;
const clearSecret=()=>{$('password').value=''};
const check=signal=>{assertTargetEntry();ck(!signal?.aborted&&!document.hidden&&!leaving,'ACTION-A-L-ARRET')};
function display(state,title,info,panel,label,fn=null,stopLabel='Interrompre à l’arrêt',stopFn=null){
 phase=state;$('result').textContent='R33J · '+state+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;
 for(const id of ['consent','filesPanel','review'])$(id).hidden=id!==panel;
 go.textContent=label;stop.textContent=stopLabel;action=fn;secondary=stopFn;controls();
}
function passwordReady(){const p=$('password').value;return [...p].length>=12&&p.length<=256}
function controls(){
 let enabled=!!action&&!leaving&&!document.hidden;
 if(action===acceptConsent)enabled=enabled&&admitted();
 if(action===verifySelection)enabled=enabled&&!!portable&&intake?.summary().count>=2&&!intake.summary().cleanupRequired&&passwordReady();
 go.disabled=busy||!enabled;stop.disabled=leaving||(busy?!controller:!secondary);
 for(const f of document.querySelectorAll('input,textarea'))f.disabled=busy||leaving;
}
const errorCode=e=>{const s=String(e?.message??'ERREUR');return /^[A-Z0-9-]{1,140}$/.test(s)?s:'ERREUR-TECHNIQUE'};
async function run(fn){
 if(!fn||busy||document.hidden||leaving)return;
 busy=true;controller=new AbortController();controls();const original=phase;
 try{await fn(controller.signal)}catch(e){
  clearSecret();$('review').replaceChildren();$('progress').textContent='';
  const reason=controller.signal.aborted?'INTERROMPU':errorCode(e);
  if(!leaving){
   if(intake?.summary().cleanupRequired||original==='NETTOYAGE'||reason==='RECEPTION-NETTOYAGE')display('NETTOYAGE','Nettoyage à reprendre','Contrôle non abouti. Aucun original modifié. '+reason,null,'Réessayer le nettoyage',reset);
   else if(intake)filesScreen('Contrôle non abouti : '+reason+'. Vérifie la sélection puis ressaisis la phrase secrète.');
   else if(original==='CONSENTEMENT')display('CIBLE-REFUSEE','Cible non admissible','Contrôle refusé : '+reason+'. Ne supprime aucune donnée. Aucune copie ni modification.',null,'Retour aux conditions',reset);
   else display('CACHE-REVIEW','Préparation non aboutie','Aucune preuve positive. '+reason,null,'Préparer les ressources',install);
  }
 }finally{
  busy=false;controller=null;if(leaving){try{await closeIntake()}catch{}}
  controls();
 }
}
go.onclick=()=>void run(action);stop.onclick=()=>{if(busy){controller?.abort();return}if(secondary)void run(secondary)};
for(const id of ['idle','newPhone','preserved','restart'])$(id).onchange=controls;$('password').oninput=controls;
async function askWorker(type,signal,timeout=30000){
 const worker=navigator.serviceWorker?.controller;ck(!signal?.aborted&&worker?.scriptURL===script,'CONTROLEUR');
 const channel=new MessageChannel();let timer,cancel;try{
  const result=await new Promise((ok,no)=>{timer=setTimeout(()=>no(Error('DELAI-CACHE')),timeout);cancel=()=>no(Error('INTERROMPU'));signal?.addEventListener('abort',cancel,{once:true});channel.port1.onmessage=e=>ok(e.data);if(signal?.aborted)cancel();else worker.postMessage({type},[channel.port2])});
  ck(!signal?.aborted&&navigator.serviceWorker.controller===worker,'CONTROLEUR');return result;
 }finally{clearTimeout(timer);if(cancel)signal?.removeEventListener('abort',cancel);channel.port1.close()}
}
async function cacheProof(signal){
 const p=await askWorker('R33J-PROOF',signal);ck(p?.status==='OK'&&/^cyclocoach-migration-relink-r33j-v1-[a-f0-9]{16}$/.test(p.cacheName)&&Number.isSafeInteger(p.count)&&p.count>0,'CACHE-INTEGRITE');return p
}
async function boot(signal){
 try{assertTargetEntry()}catch{display('BANC-VERROUILLE','Vérification indisponible','Cette adresse n’est pas le banc autorisé. Aucune donnée ouverte.',null,'Continuer');return}
 if(navigator.serviceWorker?.controller?.scriptURL!==script){display('CACHE-A-PREPARER','Préparation hors connexion','Prépare les ressources publiques avant de sélectionner tes fichiers.',null,'Préparer les ressources',install);return}
 const p=await cacheProof(signal);consentScreen(p.count,signal);
}
function consentScreen(n,signal){
 check(signal);$('idle').checked=$('newPhone').checked=$('preserved').checked=$('restart').checked=false;
 display('CONSENTEMENT','Relire sans ticket',n+' ressources vérifiées. Confirme les conditions avant de sélectionner ta sauvegarde.','consent','Continuer',acceptConsent);
}
async function install(signal){
 check(signal);ck(navigator.onLine&&navigator.serviceWorker,'RESEAU-OU-CONTEXTE');
 display('CACHE-EN-COURS','Préparation','Vérification et mise en cache des ressources publiques.',null,'Traitement…');
 const old=await navigator.serviceWorker.getRegistration(scope.href);ck(!old||old.scope===scope.href&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){check(signal);ck(Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{check(signal);const r=await askWorker('R33J-REPAIR',signal,60000);ck(r?.ok,'CACHE-REPARATION')}
 await boot(signal);
}
function filesScreen(message=''){
 const s=intake?.summary();$('fileCount').textContent=(s?.count??0)+' fichier(s) chiffré(s) reçu(s) et relu(s) · '+((s?.bytes??0)/1048576).toFixed(1)+' Mio';
 $('receiptInfo').textContent=portable?'Reçu lu et structure vérifiée.':'Reçu non sélectionné.';
 display('SELECTION','Sélectionner la sauvegarde',message||'Sélectionne le reçu V6 et les volumes originaux, y compris la clôture.','filesPanel','Relire la copie isolée',verifySelection,'Annuler et nettoyer',reset);
}
async function closeIntake(){
 if(intake){try{const r=await intake.close();ck(r.temporaryEncryptedFilesRemoved===true,'RECEPTION-NETTOYAGE');intake=null}catch{throw Error('RECEPTION-NETTOYAGE')}}
 $('files').value='';$('receiptFile').value='';$('receiptInfo').textContent='';clearSecret();$('fileCount').textContent='';
}
async function reset(signal){
 portable=null;clearSecret();$('review').replaceChildren();display('NETTOYAGE','Nettoyage de la sélection','Aucun fichier d’origine ni historique ne sera modifié.',null,'Traitement…');
 await closeIntake();check(signal);const p=await cacheProof(signal);consentScreen(p.count,signal);
}
async function preflight(signal){
 check(signal);ck(typeof indexedDB.databases==='function','INVENTAIRE-CIBLE-INDISPONIBLE');const dbs=await indexedDB.databases();
 ck(dbs.length===1&&dbs[0].name===STAGING&&dbs[0].version===1&&localStorage.length===0,'CIBLE-AVEC-DONNEES-EN-SERVICE-OU-COPIE-ABSENTE');check(signal);
}
async function acceptConsent(signal){
 check(signal);ck(admitted(),'CONSENTEMENT');await cacheProof(signal);await preflight(signal);
 intake=await createEncryptedIntake({explicit:true,storage:{async getDirectory(){check(signal);const root=await navigator.storage.getDirectory();check(signal);return root.getDirectoryHandle('ccai-r33j-encrypted-intake-v1',{create:true})}}});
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
$('receiptFile').onchange=()=>{
 const f=$('receiptFile').files[0];if(!f||busy||!intake||phase!=='SELECTION'||document.hidden)return;
 void run(async signal=>{
  portable=null;clearSecret();ck(f.size>0&&f.size<=4096,'DOCUMENT-TAILLE');const s=await f.text();check(signal);let x;try{x=JSON.parse(s)}catch{throw Error('DOCUMENT-JSON')}
  portable=validateMigrationReceipt(x);$('receiptFile').value='';filesScreen('Reçu lu. Sélectionne les volumes et saisis la phrase secrète.');
 });
};
async function verifySelection(signal){
 const pass=$('password').value;clearSecret();$('review').replaceChildren();
 display('VERIFICATION-EN-COURS','Relecture intégrale sans ticket','Recherche stricte de la copie isolée puis authentification de tous les volumes et relecture des lignes.',null,'Traitement…');
 ck(admitted()&&portable&&[...pass].length>=12&&pass.length<=256,'CONSENTEMENT-PHRASE-RECU');
 check(signal);ck(intake&&!intake.summary().cleanupRequired&&intake.summary().count>=2,'FICHIERS-ABSENTS');
 await cacheProof(signal);await preflight(signal);const files=await intake.files({signal});check(signal);
 const r=await relinkMigrationCopy(files,pass,portable,{explicit:true,atRest:true,idleConfirmed:true,newPhoneDeclared:true,sourceBackupPreserved:true,restartDeclared:$('restart').checked,signal,progress:(n,t)=>{$('progress').textContent=Number.isSafeInteger(n)&&Number.isSafeInteger(t)?'Contrôle '+n+' / '+t:'Relecture locale…'}});
 ck(r.status==='COPIE-RELIEE-ET-RELUE'&&r.ticketRequired===false&&r.allRowsVerified===portable.rows&&r.manifestVerified&&r.temporaryRemoved&&r.candidateCreated===false&&r.liveRestorePerformed===false&&r.operationalDataRestored===false&&r.activationAuthorized===false,'RELECTURE');
 await closeIntake();check(signal);$('progress').textContent='';
 const dl=document.createElement('dl');for(const [k,v] of [['Enregistrements relus',r.allRowsVerified],['Manifeste','Relu'],['Nouvelle copie','Aucune'],['Données en service','Aucune']]){const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=String(v);dl.append(a,b)}
 $('review').append(dl);const p=document.createElement('p');p.className='warning';p.textContent=(r.restartDeclared?'Redémarrage déclaré, non prouvé par le navigateur. ':'Redémarrage non déclaré. ')+'Le reçu et les volumes originaux restent nécessaires. Aucune admission ni preuve de changement physique.';$('review').append(p);
 display('RELECTURE-OK','Copie isolée relue','Toutes les lignes et le manifeste concordent. Les réceptions temporaires ont été nettoyées.','review','Terminer',reset);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearSecret();controller?.abort()}controls()});
window.addEventListener('pagehide',()=>{leaving=true;portable=null;clearSecret();controller?.abort();if(!busy)void closeIntake().catch(()=>{});controls()});
void run(boot);
