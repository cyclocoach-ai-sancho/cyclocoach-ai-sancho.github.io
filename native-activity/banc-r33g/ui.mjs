import {assertTargetEntry} from './entry.mjs';
import {validateMigrationReceipt,verifyMigrationTarget,restoreMigrationCopy,rereadMigrationCopy} from '../../supplement/migration-v6-r33e.mjs';
import {validateTicket,ticketFor} from './ticket.mjs';
import {inspectSecondProfileTarget} from '../../origin-backup/second-profile-preflight-r33d.mjs';
import {STAGING} from '../../origin-backup/inventory-v6.mjs';
import {createEncryptedIntake} from '../../origin-backup/picker-intake-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href;
const ck=(b,m)=>{if(!b)throw Error(m)};
let phase='INIT',busy=false,action=null,secondary=null,controller=null,intake=null,portable=null,ticket=null,mode=null,leaving=false;
const clearSecret=()=>{$('password').value=''};
const check=signal=>{assertTargetEntry();ck(!signal?.aborted&&!document.hidden&&!leaving,'ACTION-A-L-ARRET')};
function display(state,title,info,panels,label,fn=null,stopLabel='Interrompre à l’arrêt',stopFn=null){
 phase=state;$('result').textContent='R33G · '+state+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;
 for(const id of ['consent','filesPanel','confirmPanel','secret','review'])$(id).hidden=!panels.includes(id);
 go.textContent=label;stop.textContent=stopLabel;action=fn;secondary=stopFn;controls();
}
const passwordReady=()=>[...$('password').value].length>=12&&$('password').value.length<=256;
const admitted=()=>$('idle').checked&&$('newPhone').checked&&$('preserved').checked;
function controls(){
 $('restartLabel').hidden=$('mode').value!=='reread';
 let enabled=!!action&&!leaving&&!document.hidden;
 if(action===acceptConsent)enabled=enabled&&admitted()&&['prepare','reread'].includes($('mode').value);
 if(action===verifySelection)enabled=enabled&&!!portable&&intake?.summary().count>=2&&!intake.summary().cleanupRequired&&passwordReady();
 if(action===makeCopy)enabled=enabled&&!!portable&&$('isolated').checked&&passwordReady();
 if(action===downloadTicket)enabled=enabled&&!!ticket;
 go.disabled=busy||!enabled;stop.disabled=leaving||(busy?!controller:!secondary);
 for(const f of document.querySelectorAll('input,textarea,select'))f.disabled=busy||leaving;
}
const errorCode=e=>{const s=String(e?.message??'ERREUR');return /^[A-Z0-9-]{1,140}$/.test(s)?s:'ERREUR-TECHNIQUE'};
async function run(fn){
 if(!fn||busy||document.hidden||leaving)return;
 busy=true;controller=new AbortController();controls();const original=phase;
 try{await fn(controller.signal)}catch(e){
  clearSecret();$('review').replaceChildren();$('progress').textContent='';
  const reason=controller.signal.aborted?'INTERROMPU':errorCode(e);
  if(!leaving){
   if(original==='COPIE-CONFIRMATION'||original==='COPIE-EN-COURS'||ticket&&mode==='prepare'){
    // A copy may have been created before a later rejection. Do not retry
    // or delete it automatically; retain originals and request review.
    display('COPIE-A-EXAMINER','Copie à examiner','Contrôle non abouti : '+reason+'. Une copie isolée peut subsister. Ne supprime aucune donnée ; conserve les originaux. Aucune admission.',[],'Nettoyer la sélection',reset);
   }else if(intake?.summary().cleanupRequired||original==='NETTOYAGE'||reason==='RECEPTION-NETTOYAGE'){
    display('NETTOYAGE','Nettoyage à reprendre','Contrôle non abouti. Aucun original modifié. '+reason,[],'Réessayer le nettoyage',reset);
   }else if(intake)filesScreen('Contrôle non abouti : '+reason+'. Vérifie la sélection puis ressaisis la phrase secrète.');
   else if(original==='CONSENTEMENT'){
    display('CIBLE-REFUSEE','Cible non admissible','Contrôle refusé : '+reason+'. Ne supprime aucune donnée. Aucune copie ni modification.',[],'Retour aux conditions',reset);
   }else display('CACHE-REVIEW','Préparation non aboutie','Aucune preuve positive. '+reason,[],'Préparer les ressources',install);
  }
 }finally{
  busy=false;controller=null;if(leaving){try{await closeIntake()}catch{}}
  controls();
 }
}
go.onclick=()=>void run(action);stop.onclick=()=>{if(busy){controller?.abort();return}if(secondary)void run(secondary)};
for(const id of ['idle','newPhone','preserved','mode','isolated'])$(id).onchange=controls;$('password').oninput=controls;
async function askWorker(type,signal,timeout=30000){
 const worker=navigator.serviceWorker?.controller;ck(!signal?.aborted&&worker?.scriptURL===script,'CONTROLEUR');
 const channel=new MessageChannel();let timer,cancel;try{
  const result=await new Promise((ok,no)=>{timer=setTimeout(()=>no(Error('DELAI-CACHE')),timeout);cancel=()=>no(Error('INTERROMPU'));signal?.addEventListener('abort',cancel,{once:true});channel.port1.onmessage=e=>ok(e.data);if(signal?.aborted)cancel();else worker.postMessage({type},[channel.port2])});
  ck(!signal?.aborted&&navigator.serviceWorker.controller===worker,'CONTROLEUR');return result;
 }finally{clearTimeout(timer);if(cancel)signal?.removeEventListener('abort',cancel);channel.port1.close()}
}
async function cacheProof(signal){
 const p=await askWorker('R33G-PROOF',signal);ck(p?.status==='OK'&&/^cyclocoach-migration-target-r33g-v1-[a-f0-9]{16}$/.test(p.cacheName)&&Number.isSafeInteger(p.count)&&p.count>0,'CACHE-INTEGRITE');return p
}
async function boot(signal){
 try{assertTargetEntry()}catch{display('BANC-VERROUILLE','Vérification indisponible','Cette adresse n’est pas le banc autorisé. Aucune donnée ouverte.',[],'Continuer');return}
 if(navigator.serviceWorker?.controller?.scriptURL!==script){display('CACHE-A-PREPARER','Préparation hors connexion','Prépare les ressources publiques avant de sélectionner tes fichiers.',[],'Préparer les ressources',install);return}
 const p=await cacheProof(signal);consentScreen(p.count,signal);
}
function consentScreen(n,signal){
 check(signal);$('idle').checked=$('newPhone').checked=$('preserved').checked=false;$('mode').value='';$('restart').checked=false;
 display('CONSENTEMENT','Uniquement sur le nouveau téléphone',n+' ressources vérifiées. Confirme les conditions et choisis l’opération.',['consent'],'Continuer',acceptConsent);
}
async function install(signal){
 check(signal);ck(navigator.onLine&&navigator.serviceWorker,'RESEAU-OU-CONTEXTE');
 display('CACHE-EN-COURS','Préparation','Vérification et mise en cache des ressources publiques.',[],'Traitement…');
 const old=await navigator.serviceWorker.getRegistration(scope.href);ck(!old||old.scope===scope.href&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){check(signal);ck(Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{check(signal);const r=await askWorker('R33G-REPAIR',signal,60000);ck(r?.ok,'CACHE-REPARATION')}
 await boot(signal);
}
function filesScreen(message=''){
 const s=intake?.summary();$('fileCount').textContent=(s?.count??0)+' fichier(s) chiffré(s) reçu(s) et relu(s) · '+((s?.bytes??0)/1048576).toFixed(1)+' Mio';
 $('receiptLabel').textContent=mode==='prepare'?'Reçu de migration V6 (JSON)':'Ticket de copie isolée (JSON)';
 $('receiptInfo').textContent=portable?'Document reçu et structure vérifiée.':'Document non sélectionné.';
 display('SELECTION','Sélectionner la sauvegarde',message||'Sélectionne le jeu V6 complet et le document associé.',['filesPanel','secret'],mode==='prepare'?'Vérifier le transfert':'Relire la copie isolée',verifySelection,'Annuler et nettoyer',reset);
}
async function closeIntake(){
 if(intake){try{const r=await intake.close();ck(r.temporaryEncryptedFilesRemoved===true,'RECEPTION-NETTOYAGE');intake=null}catch{throw Error('RECEPTION-NETTOYAGE')}}
 $('files').value='';$('receiptFile').value='';$('receiptInfo').textContent='';clearSecret();$('fileCount').textContent='';
}
async function reset(signal){
 portable=null;ticket=null;mode=null;clearSecret();$('review').replaceChildren();display('NETTOYAGE','Nettoyage de la sélection','Aucun fichier d’origine ni copie isolée ne sera effacé.',[],'Traitement…');
 await closeIntake();check(signal);const p=await cacheProof(signal);consentScreen(p.count,signal);
}
async function preflight(signal){
 check(signal);
 if(mode==='prepare'){
  const r=await inspectSecondProfileTarget({explicit:true,atRest:true,separateProfileDeclared:true,idleConfirmed:true,signal});
  ck(r.empty===true,'CIBLE-NON-VIDE');
 }else{
  ck(typeof indexedDB.databases==='function','INVENTAIRE-CIBLE-INDISPONIBLE');const dbs=await indexedDB.databases();
  ck(dbs.length===1&&dbs[0].name===STAGING&&dbs[0].version===1&&localStorage.length===0,'CIBLE-AVEC-DONNEES-EN-SERVICE-OU-COPIE-ABSENTE');
 }
 check(signal);
}
async function acceptConsent(signal){
 check(signal);ck(admitted()&&['prepare','reread'].includes($('mode').value),'CONSENTEMENT');mode=$('mode').value;await cacheProof(signal);await preflight(signal);
 intake=await createEncryptedIntake({explicit:true,storage:{async getDirectory(){check(signal);const root=await navigator.storage.getDirectory();check(signal);return root.getDirectoryHandle('ccai-r33g-encrypted-intake-v1',{create:true})}}});
 check(signal);filesScreen();
}
$('files').onchange=()=>{
 const chosen=[...$('files').files];if(!chosen.length||busy||!intake||phase!=='SELECTION'||document.hidden)return;
 void run(async signal=>{
  clearSecret();display('RECEPTION-EN-COURS','Réception des volumes','Copie immédiate des fichiers chiffrés et relecture locale.',[],'Traitement…');let refused=0,duplicates=0;
  for(let i=0;i<chosen.length&&!signal.aborted;i++){check(signal);$('progress').textContent='Réception '+(i+1)+' / '+chosen.length;try{const r=await intake.add(chosen[i],{signal});if(r.duplicate)duplicates++}catch{refused++;if(intake.summary().cleanupRequired)throw Error('RECEPTION-NETTOYAGE')}}
  $('files').value='';$('progress').textContent='';filesScreen((signal.aborted?'Réception interrompue. ':'')+(refused?refused+' fichier(s) refusé(s). Resélectionne les volumes manquants. ':'Volumes reçus et relus. ')+(duplicates?duplicates+' doublon(s) exact(s) ignoré(s). ':'')+'Vérifie le jeu complet avant de saisir le secret.');
 });
};
$('receiptFile').onchange=()=>{
 const f=$('receiptFile').files[0];if(!f||busy||!intake||phase!=='SELECTION'||document.hidden)return;
 void run(async signal=>{
  portable=null;ticket=null;clearSecret();ck(f.size>0&&f.size<=4096,'DOCUMENT-TAILLE');
  // One immediate read of the small selected non-secret document.
  const b=await f.text();check(signal);let x;try{x=JSON.parse(b)}catch{throw Error('DOCUMENT-JSON')}
  if(mode==='prepare')portable=validateMigrationReceipt(x);else{ticket=validateTicket(x);portable=ticket.receipt}
  $('receiptFile').value='';filesScreen('Document reçu. Sélectionne les volumes et saisis la phrase secrète.');
 });
};
const options=signal=>({explicit:true,atRest:true,idleConfirmed:true,newPhoneDeclared:true,sourceBackupPreserved:true,signal,progress:(n,t)=>{$('progress').textContent=Number.isSafeInteger(n)&&Number.isSafeInteger(t)?'Contrôle '+n+' / '+t:'Relecture locale…'}});
async function inputs(signal){
 check(signal);ck(admitted()&&portable&&intake&&!intake.summary().cleanupRequired&&intake.summary().count>=2,'FICHIERS-OU-CONSENTEMENT');
 await cacheProof(signal);await preflight(signal);const files=await intake.files({signal});check(signal);return files;
}
const noActivation=r=>r?.liveRestorePerformed===false&&r.operationalDataRestored===false&&r.activationAuthorized===false&&r.navigationAuthorized===false;
async function verifySelection(signal){
 const pass=$('password').value;clearSecret();$('review').replaceChildren();display('VERIFICATION-EN-COURS','Relecture intégrale','Authentification et vérification locale.',[],'Traitement…');
 ck([...pass].length>=12&&pass.length<=256,'PHRASE');const files=await inputs(signal),o=options(signal);
 if(mode==='prepare'){
  const r=await verifyMigrationTarget(files,pass,portable,o);check(signal);ck(r.selectedSetMatchesReceipt===true&&r.targetEmptyObserved===true&&r.candidateCreated===false&&noActivation(r),'RELECTURE');
  $('isolated').checked=false;$('progress').textContent='';
  display('COPIE-CONFIRMATION','Transfert vérifié','Tous les volumes concordent avec le reçu ; cible vide observée. Ressaisis le secret uniquement pour créer la copie isolée.',['confirmPanel','secret'],'Créer la copie isolée',makeCopy,'Annuler et nettoyer',reset);
 }else{
  const r=await rereadMigrationCopy(files,pass,portable,ticket.candidateId,{...o,restartDeclared:$('restart').checked});
  ck(r.allRowsVerified===portable.rows&&r.manifestVerified===true&&r.temporaryRemoved===true&&r.restartIndependentlyProven===false&&noActivation(r),'RELECTURE-COPIE');
  await closeIntake();check(signal);$('progress').textContent='';summary('RELECTURE-OK','Copie isolée relue','Toutes les lignes et le manifeste concordent. '+(r.restartDeclared?'Redémarrage déclaré, non prouvé par le navigateur. ':'Redémarrage non déclaré. ')+'Aucune remise en service.','Terminer',reset);
 }
}
async function makeCopy(signal){
 const pass=$('password').value;clearSecret();check(signal);ck(mode==='prepare'&&$('isolated').checked,'CONFIRMATION-COPIE-ISOLEE');
 display('COPIE-EN-COURS','Création de la copie isolée','Nouvelle vérification puis copie isolée uniquement.',[],'Traitement…');
 ck([...pass].length>=12&&pass.length<=256,'PHRASE');const files=await inputs(signal);
 const r=await restoreMigrationCopy(files,pass,portable,{...options(signal),isolatedCopyConfirmed:true});
 ck(noActivation(r),'COPIE-ISOLEE');const pending=ticketFor(portable,r);
 await closeIntake();check(signal);ticket=pending;$('progress').textContent='';
 summary('COPIE-ISOLEE-OK','Copie isolée vérifiée','Conserve le ticket et les volumes. À la prochaine réouverture, relis la copie avant toute suite. Aucune remise en service.','Télécharger le ticket de relecture',downloadTicket);
}
function summary(state,title,info,label,fn){
 $('review').replaceChildren();const dl=document.createElement('dl');
 for(const [k,v] of [['Enregistrements relus',portable.rows],['Bases relues',portable.databases],['Copies en service','Aucune']]){const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=String(v);dl.append(a,b)}
 $('review').append(dl);const p=document.createElement('p');p.className='warning';p.textContent='Ce contrôle ne prouve pas l’identité physique du nouveau téléphone, ni un redémarrage réel. Conserve les originaux.';$('review').append(p);
 display(state,title,info,['review'],label,fn,...(fn===downloadTicket?['Terminer sans téléchargement',reset]:[]));
}
async function downloadTicket(signal){
 check(signal);ck(ticket,'TICKET-ABSENT');const data=JSON.stringify(ticket,null,2)+'\n';const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='CycloCoach-ticket-copie-isolement-V6.json';document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
 display('TELECHARGEMENT-DEMANDE','Ticket prêt','Téléchargement demandé, stockage non attesté. Conserve ce ticket pour la relecture.',['review'],'Terminer',reset,'Télécharger à nouveau',downloadTicket);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearSecret();controller?.abort()}controls()});
window.addEventListener('pagehide',()=>{leaving=true;portable=null;ticket=null;clearSecret();controller?.abort();if(!busy)void closeIntake().catch(()=>{});controls()});
void run(boot);
