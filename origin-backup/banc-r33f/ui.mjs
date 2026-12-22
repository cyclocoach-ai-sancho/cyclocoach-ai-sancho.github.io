import {assertMigrationEntry} from './entry.mjs';
import {makeMigrationReceipt,validateMigrationReceipt,verifyMigrationTarget,restoreMigrationCopy,rereadMigrationCopy} from '../../supplement/migration-v6-r33e.mjs';
import {inspectSecondProfileTarget} from '../second-profile-preflight-r33d.mjs';
import {createEncryptedIntake} from '../picker-intake-v1.mjs';
import {listRecoveryCandidates} from '../recovery-v6.mjs';
import {STAGING} from '../inventory-v6.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,ck=(b,m)=>{if(!b)throw Error(m)};
const panels=['menu','selection','secret','confirm','restart'];
let phase='INIT',action=null,busy=false,controller=null,intake=null,mode=null,portable=null,candidate=null,outReceipt=null,admitted=false,leaving=false;
const clearSecret=()=>{$('password').value=''};
const check=signal=>{assertMigrationEntry();ck(!signal?.aborted&&!document.hidden&&!leaving,'ACTION-A-L-ARRET')};
const code=e=>/^[A-Z0-9-]{1,140}$/.test(String(e?.message??''))?e.message:'ERREUR-TECHNIQUE';
function controls(){
 let enabled=!!action&&!leaving&&!document.hidden;
 if(action===enter)enabled=enabled&&$('idle').checked&&($('mode').value==='source'||$('newPhone').checked&&$('preserved').checked);
 if(action===verifySelection)enabled=enabled&&admitted&&intake?.summary().count>=2&&!intake.summary().cleanupRequired&&passwordReady()&&(mode==='source'||portable!==null);
 if(action===createCopy)enabled=enabled&&admitted&&mode==='target'&&portable!==null&&$('isolated').checked&&passwordReady();
 if(action===reread)enabled=enabled&&admitted&&mode==='reread'&&portable!==null&&intake?.summary().count>=2&&!intake.summary().cleanupRequired&&$('restarted').checked&&passwordReady();
 go.disabled=busy||!enabled;stop.disabled=leaving||(!action&&!busy);
 for(const x of document.querySelectorAll('input,select'))x.disabled=busy;
}
const passwordReady=()=>[...$('password').value].length>=12&&$('password').value.length<=256;
function show(s,title,info,visible=[],label='Continuer',fn=null){
 phase=s;$('result').textContent='R33F · '+s+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;
 for(const id of panels)$(id).hidden=!visible.includes(id);
 go.textContent=label;action=fn;controls();
}
function updateCount(){const s=intake?.summary();$('fileCount').textContent=(s?.count??0)+' fichier(s) chiffré(s) reçu(s) et relu(s) · '+((s?.bytes??0)/1048576).toFixed(1)+' Mio'}
async function closeIntake(){
 if(intake){const r=await intake.close();ck(r.temporaryEncryptedFilesRemoved===true,'RECEPTION-NETTOYAGE');intake=null}
 $('files').value='';$('receiptFile').value='';$('receiptStatus').textContent='';clearSecret();updateCount();
 portable=null;candidate=null;admitted=false;
}
async function run(fn){
 if(!fn||busy||document.hidden||leaving)return;busy=true;controller=new AbortController();controls();
 try{await fn(controller.signal)}catch(e){
  clearSecret();$('progress').textContent='';const reason=controller.signal.aborted?'INTERROMPU':code(e);
  let cleanup=true;try{await closeIntake()}catch{cleanup=false}
  outReceipt=null;
  if(!leaving)show(cleanup?'CONTROLE-REFUSE':'NETTOYAGE-REVIEW','Contrôle non abouti','Aucun résultat positif. Les fichiers d’origine sont inchangés ; une éventuelle copie reste isolée. '+reason+(cleanup?'':' · Nettoyage à reprendre.'),[],'Revenir au menu',reset)
 }finally{busy=false;controller=null;if(leaving)try{await closeIntake()}catch{}controls()}
}
go.onclick=()=>void run(action);stop.onclick=()=>{if(busy){controller?.abort();return}void run(reset)};
function modeChange(){
 $('future').hidden=$('mode').value==='source';$('newPhone').checked=$('preserved').checked=false;controls()
}
$('mode').onchange=modeChange;for(const id of ['idle','newPhone','preserved','isolated','restarted'])$(id).onchange=controls;$('password').oninput=controls;
async function askWorker(type,signal,timeout=30000){
 const worker=navigator.serviceWorker?.controller;ck(!signal?.aborted&&worker?.scriptURL===script,'CONTROLEUR');
 const channel=new MessageChannel();let timer,cancel;try{
 const r=await new Promise((ok,no)=>{timer=setTimeout(()=>no(Error('DELAI-CACHE')),timeout);cancel=()=>no(Error('INTERROMPU'));signal?.addEventListener('abort',cancel,{once:true});channel.port1.onmessage=e=>ok(e.data);if(signal?.aborted)cancel();else worker.postMessage({type},[channel.port2])});
 ck(!signal?.aborted&&navigator.serviceWorker.controller===worker,'CONTROLEUR');return r
 }finally{clearTimeout(timer);if(cancel)signal?.removeEventListener('abort',cancel);channel.port1.close()}
}
async function cacheProof(signal){
 const p=await askWorker('R33F-PROOF',signal);ck(p?.status==='OK'&&/^cyclocoach-migration-r33f-v1-[a-f0-9]{16}$/.test(p.cacheName)&&Number.isSafeInteger(p.count)&&p.count>0,'CACHE-INTEGRITE');return p
}
async function boot(signal){
 try{assertMigrationEntry()}catch{show('BANC-VERROUILLE','Accès indisponible','Cette adresse n’est pas le banc R33F autorisé. Aucune donnée ouverte.');return}
 if(navigator.serviceWorker?.controller?.scriptURL!==script){show('CACHE-A-PREPARER','Préparation hors connexion','Préparer les ressources publiques avant toute sélection de fichier.',[],'Préparer les ressources',install);return}
 const p=await cacheProof(signal);check(signal);menu(p.count)
}
function menu(n){
 mode=null;outReceipt=null;$('mode').value='source';$('idle').checked=false;modeChange();
 show('MENU','Choisir l’opération',n+' ressources publiques vérifiées. Téléphone actuel : vérification et reçu seulement.',['menu'],'Continuer',enter)
}
async function reset(signal){await closeIntake();outReceipt=null;await boot(signal)}
async function install(signal){
 check(signal);ck(navigator.onLine&&navigator.serviceWorker,'RESEAU-OU-CONTEXTE');show('CACHE-EN-COURS','Préparation','Mise en cache des ressources exactes.',[],'Traitement…');
 const old=await navigator.serviceWorker.getRegistration(scope.href);ck(!old||old.scope===scope.href&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){check(signal);ck(Date.now()-t<75000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{check(signal);const r=await askWorker('R33F-REPAIR',signal,75000);ck(r?.ok,'CACHE-REPARATION')}
 await boot(signal)
}
// Dedicated OPFS parent for this bank; shared locks in existing modules remain.
const isolatedStorage=(name,signal)=>({async getDirectory(){check(signal);const root=await navigator.storage.getDirectory();check(signal);return root.getDirectoryHandle(name,{create:true})}});
const targetConsent={explicit:true,atRest:true,idleConfirmed:true,separateProfileDeclared:true};
async function enter(signal){
 check(signal);const chosen=$('mode').value,confirmed=$('idle').checked,future=$('newPhone').checked&&$('preserved').checked;
 ck(confirmed&&['source','target','reread'].includes(chosen)&&(chosen==='source'||future),'CONFIRMATION-A-L-ARRET');
 await cacheProof(signal);check(signal);
 if(chosen==='target'){const r=await inspectSecondProfileTarget({...targetConsent,signal});ck(r.empty,'CIBLE-NON-VIDE')}
 if(chosen==='reread'){
  const dbs=await indexedDB.databases();ck(Array.isArray(dbs)&&dbs.length===1&&dbs[0].name===STAGING&&dbs[0].version===1&&localStorage.length===0,'CIBLE-AVEC-DONNEES-EN-SERVICE');
  const list=await listRecoveryCandidates({explicit:true});ck(list.length===1&&list[0].status==='VERIFIED','CANDIDAT-NON-UNIQUE-OU-NON-VERIFIE');candidate=list[0].id;
 }
 check(signal);mode=chosen;$('restarted').checked=false;intake=await createEncryptedIntake({explicit:true,storage:isolatedStorage('ccai-r33f-encrypted-intake-v1',signal)});admitted=true;
 selection()
}
function selection(message=''){
 $('receiptPanel').hidden=mode==='source';updateCount();
 show('SELECTION',mode==='source'?'Vérifier la sauvegarde V6':'Sélectionner le jeu de migration',message||'Sélectionne tous les volumes chiffrés et la clôture. '+(mode==='source'?'L’archive reste intacte.':'Sélectionne aussi le reçu préparé avec l’archive.'),mode==='reread'?['selection','secret','restart']:['selection','secret'],mode==='reread'?'Relire toute la copie':'Vérifier le jeu',mode==='reread'?reread:verifySelection)
}
$('files').onchange=()=>{
 const chosen=[...$('files').files];if(!chosen.length||!admitted||!intake||busy||phase!=='SELECTION'||document.hidden)return;
 void run(async signal=>{
  clearSecret();show('RECEPTION','Réception locale','Copie immédiate des volumes chiffrés.',[],'Traitement…');let duplicates=0;
  // First picker read is immediate: no cache/network await before intake.add.
  for(let i=0;i<chosen.length;i++){check(signal);$('progress').textContent='Réception '+(i+1)+' / '+chosen.length;const r=await intake.add(chosen[i],{signal});if(r.duplicate)duplicates++}
  $('files').value='';$('progress').textContent='';selection('Volumes reçus et relus.'+(duplicates?' Doublon(s) exact(s) ignoré(s).':''))
 })
};
$('receiptFile').onchange=()=>{
 const f=$('receiptFile').files[0];if(!f||busy||!admitted||mode==='source'||phase!=='SELECTION'||document.hidden)return;
 void run(async signal=>{
  portable=null;ck(f.size>0&&f.size<=4096,'RECU-TAILLE');const raw=await f.arrayBuffer();check(signal);
  ck(raw.byteLength===f.size,'RECU-TAILLE');portable=validateMigrationReceipt(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)));$('receiptFile').value='';$('receiptStatus').textContent='Reçu lu. Son identité sera testée avec les volumes.';controls()
 })
};
function options(signal){
 check(signal);ck(admitted&&intake&&intake.summary().count>=2&&!intake.summary().cleanupRequired,'FICHIERS-ABSENTS');
 return {explicit:true,atRest:true,idleConfirmed:true,newPhoneDeclared:mode!=='source',sourceBackupPreserved:mode!=='source',signal,
 storage:isolatedStorage('ccai-r33f-clear-spool-v1',signal),progress:(n,t,k)=>{$('progress').textContent=(k??'Vérification')+' : '+n+' / '+t}}
}
function takeSecret(){const p=$('password').value;clearSecret();ck([...p].length>=12&&p.length<=256,'PHRASE-SECRETE');return p}
async function verifySelection(signal){
 const pass=takeSecret(),o=options(signal);show('VERIFICATION','Vérification intégrale','Authentification et contrôle de la structure. Aucun historique modifié.',[],'Traitement…');
 await cacheProof(signal);check(signal);const files=await intake.files({signal});
 if(mode==='source'){
  const r=await makeMigrationReceipt(files,pass,o);check(signal);ck(r.selectedSavedSetVerified&&!r.candidateCreated&&!r.liveRestorePerformed,'RELECTURE');
  const receipt=r.receipt;await closeIntake();check(signal);outReceipt=receipt;$('progress').textContent='';
  show('SOURCE-VERIFIEE','Archive V6 vérifiée',receipt.rows+' enregistrements · '+receipt.databases+' bases · '+(receipt.volumeCount+1)+' fichiers avec clôture. Ce reçu identifie les fichiers relus, pas un ancien export non attesté. Conserve le reçu et les volumes ensemble.',[],'Télécharger le reçu de migration',download)
 }else if(mode==='target'){
  ck(portable,'RECU-MIGRATION');const v=await verifyMigrationTarget(files,pass,portable,o);check(signal);
  ck(v.selectedSetMatchesReceipt&&v.targetEmptyObserved&&!v.candidateCreated,'RELECTURE');
  $('isolated').checked=false;$('progress').textContent='';
  show('CIBLE-VERIFIEE','Nouveau téléphone · archive vérifiée','Cible vide observée. Le jeu correspond au reçu. Aucune copie créée. Confirme seulement si tu es sur le nouveau téléphone.',['confirm','secret'],'Créer la copie isolée',createCopy)
 }else throw Error('MODE-INVALIDE')
}
async function download(signal){
 check(signal);ck(outReceipt,'RECU-MIGRATION');
 const blob=new Blob([JSON.stringify(outReceipt,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='CycloCoach-recu-migration-V6.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 show('RECU-DEMANDE','Téléchargement demandé','Vérifie que le reçu est bien présent avec les volumes chiffrés. Conserve la phrase secrète séparément. La présence d’une copie externe n’est pas certifiée.',[],'Revenir au menu',reset)
}
async function createCopy(signal){
 const pass=takeSecret(),o=options(signal);ck(mode==='target'&&portable&&$('isolated').checked,'CONFIRMATION-COPIE-ISOLEE');
 show('COPIE','Création de la copie isolée','Nouvelle vérification et copie hors des bases en service.',[],'Traitement…');await cacheProof(signal);check(signal);
 const r=await restoreMigrationCopy(await intake.files({signal}),pass,portable,{...o,isolatedCopyConfirmed:true});check(signal);ck(r.isolatedCopyVerified&&r.temporaryRemoved&&!r.liveRestorePerformed,'COPIE-ISOLEE');
 await closeIntake();check(signal);$('progress').textContent='';show('COPIE-ISOLEE-OK','Copie isolée vérifiée',r.rows+' enregistrements · '+r.databases+' bases. Ferme puis rouvre le profil normal du nouveau téléphone et sélectionne « relire la copie ». Aucun historique en service remplacé.',[],'Revenir au menu',reset)
}
async function reread(signal){
 const pass=takeSecret(),o=options(signal);ck(mode==='reread'&&portable&&candidate&&$('restarted').checked,'CONFIRMATION-REOUVERTURE');
 show('RELECTURE','Relire tous les enregistrements','Comparer la copie persistée à l’archive et au reçu.',[],'Traitement…');await cacheProof(signal);check(signal);
 const r=await rereadMigrationCopy(await intake.files({signal}),pass,portable,candidate,{...o,restartDeclared:true});check(signal);ck(r.manifestVerified&&r.temporaryRemoved&&!r.liveRestorePerformed,'RELECTURE');
 await closeIntake();check(signal);$('progress').textContent='';show('RELECTURE-OK','Copie intégralement relue',r.allRowsVerified+' enregistrements et manifeste concordants. Réouverture déclarée, pas de preuve automatique du redémarrage physique. Aucun historique en service restauré.',[],'Revenir au menu',reset)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearSecret();if(busy)controller?.abort()}controls()});
window.addEventListener('pagehide',()=>{leaving=true;controller?.abort();clearSecret();outReceipt=null;if(!busy)void closeIntake().catch(()=>{});controls()});
void run(boot)
