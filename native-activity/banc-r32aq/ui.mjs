import {assertReviewEntry} from '../r32aq/entry.mjs';
import {listArchivedActivities} from '../r32aq/archive-inventory.mjs';
import {reviewArchivedFieldEvidence} from '../r32ap/archive-evidence-review.mjs';
import {createEncryptedIntake} from '../../origin-backup/picker-intake-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,ck=(b,m)=>{if(!b)throw Error(m)};
const panels=['consent','filesPanel','choices','secret','review'],modeNames={'FREE-GPS':'Sortie libre · GPS sans parcours','FREE-GPX':'Sortie libre · GPX importé','TRAINING-IMPORTED':'Entraînement · GPX soumis','TRAINING-GENERATED':'Entraînement · parcours proposé'};
let phase='INIT',busy=false,action=null,secondary=null,controller=null,intake=null,selection=null,admitted=false,leaving=false;
const clearSecret=()=>{$('password').value=''};
const check=signal=>{assertReviewEntry();ck(!signal?.aborted&&!document.hidden&&!leaving,'ACTION-A-L-ARRET')};
function display(state,title,info,visible=[],label='Continuer',fn=null,stopLabel='Interrompre à l’arrêt',stopFn=null){
 phase=state;$('result').textContent='R32AQ · '+state+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;for(const id of panels)$(id).hidden=!visible.includes(id);go.textContent=label;stop.textContent=stopLabel;action=fn;secondary=stopFn;controls()
}
function passwordReady(){const p=$('password').value;return [...p].length>=12&&p.length<=256}
function controls(){
 let enabled=!!action&&!document.hidden&&!leaving;
 if(action===acceptConsent)enabled=enabled&&$('idle').checked&&$('local').checked;
 if(action===reviewSelection)enabled=enabled&&admitted&&intake?.summary().count>=2&&!intake.summary().cleanupRequired&&passwordReady();
 if(action===reviewChosen)enabled=enabled&&admitted&&selection?.stopped.length>0&&$('activity').value!==''&&passwordReady();
 go.disabled=busy||!enabled;stop.disabled=leaving||(busy?!controller:!secondary);
 for(const f of document.querySelectorAll('input,textarea,select'))f.disabled=busy||(f.id==='activity'&&phase==='ARCHIVE-SANS-STOP')
}
function errorCode(e){const s=String(e?.message??'ERREUR');return /^[A-Z0-9-]{1,140}$/.test(s)?s:'ERREUR-TECHNIQUE'}
async function run(fn){
 if(!fn||busy||document.hidden||leaving)return;busy=true;controller=new AbortController();controls();const original=phase;
 try{await fn(controller.signal)}catch(e){
  clearSecret();$('progress').textContent='';$('review').replaceChildren();const reason=controller.signal.aborted?'INTERROMPU':errorCode(e);
  if(leaving){/* cleanup in finally */}
  else if(intake?.summary().cleanupRequired||original==='NETTOYAGE-REVIEW'||reason==='RECEPTION-NETTOYAGE'){display('NETTOYAGE-REVIEW','Nettoyage à reprendre','Aucune preuve positive. Les fichiers d’origine sont inchangés. '+reason,[],'Réessayer le nettoyage',reset)}
  else if(selection&&original==='CHOIX-ACTIVITE'){chosenScreen('Contrôle refusé : '+reason+'. Ressaisis le secret.')}
  else if(admitted&&intake){selection=null;filesScreen('Contrôle non abouti : '+reason+'. Vérifie la sélection ou le bilan, puis ressaisis la phrase secrète.')}
  else display('CACHE-REVIEW','Préparation non aboutie','Aucune ressource certifiée pour cette opération : '+reason+'.',[],'Préparer les ressources',install)
 }finally{
  busy=false;controller=null;if(leaving){try{await closeIntake()}catch{}}
  controls()
 }
}
go.onclick=()=>void run(action);stop.onclick=()=>{if(busy){controller?.abort();return}if(secondary)void run(secondary)};
for(const id of ['idle','local','activity'])$(id).onchange=controls;$('password').oninput=controls;
async function askWorker(type,signal,timeout=30000){
 const worker=navigator.serviceWorker?.controller;ck(!signal?.aborted&&worker?.scriptURL===script,'CONTROLEUR');
 const channel=new MessageChannel();let timer,cancel;try{
  const result=await new Promise((ok,no)=>{timer=setTimeout(()=>no(Error('DELAI-CACHE')),timeout);cancel=()=>no(Error('INTERROMPU'));signal?.addEventListener('abort',cancel,{once:true});channel.port1.onmessage=e=>ok(e.data);if(signal?.aborted)cancel();else worker.postMessage({type},[channel.port2])});
  ck(!signal?.aborted&&navigator.serviceWorker.controller===worker,'CONTROLEUR');return result
 }finally{clearTimeout(timer);if(cancel)signal?.removeEventListener('abort',cancel);channel.port1.close()}
}
async function cacheProof(signal){
 const p=await askWorker('R32AQ-PROOF',signal);ck(p?.status==='OK'&&/^cyclocoach-review-r32aq-v1-[a-f0-9]{16}$/.test(p.cacheName)&&Number.isSafeInteger(p.count)&&p.count>0,'CACHE-INTEGRITE');return p
}
async function boot(signal){
 try{assertReviewEntry()}catch(e){display('BANC-VERROUILLE','Revue indisponible','Cette adresse n’est pas le banc de revue autorisé. Aucune donnée ouverte.');return}
 if(navigator.serviceWorker?.controller?.scriptURL!==script){display('CACHE-A-PREPARER','Préparation hors connexion','Prépare les ressources publiques avant de sélectionner tes fichiers.',[],'Préparer les ressources',install);return}
 const p=await cacheProof(signal);await consentScreen(p.count,signal)
}
async function consentScreen(n,signal){
 check(signal);await closeIntake();selection=null;admitted=false;$('idle').checked=$('local').checked=false;
 display('CONSENTEMENT','Contrôle local à l’arrêt',n+' ressources vérifiées. Confirme les conditions avant de sélectionner les archives.',['consent'],'Entrer dans l’espace de revue',acceptConsent,'Interrompre',reset)
}
async function install(signal){
 check(signal);ck(navigator.onLine&&navigator.serviceWorker,'RESEAU-OU-CONTEXTE');
 display('CACHE-EN-COURS','Préparation','Vérification et mise en cache des ressources de revue.',[],'Traitement…',null);
 const old=await navigator.serviceWorker.getRegistration(scope.href);ck(!old||old.scope===scope.href&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){check(signal);ck(Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{check(signal);const r=await askWorker('R32AQ-REPAIR',signal,60000);ck(r?.ok,'CACHE-REPARATION')}
 await boot(signal)
}
function updateCount(){const s=intake?.summary();$('fileCount').textContent=(s?.count??0)+' fichier(s) chiffré(s) reçu(s) et relu(s) · '+((s?.bytes??0)/1048576).toFixed(1)+' Mio'}
function filesScreen(message=''){
 selection=null;updateCount();display('SELECTION','Sélectionner l’archive terrain',message||'Sélectionne les volumes chiffrés et colle le bilan si disponible.',['filesPanel','secret'],'Vérifier l’archive et le bilan',reviewSelection,'Annuler et nettoyer',reset)
}
async function closeIntake(){
 if(intake){try{const r=await intake.close();ck(r.temporaryEncryptedFilesRemoved===true,'RECEPTION-NETTOYAGE');intake=null}catch{throw Error('RECEPTION-NETTOYAGE')}}
 $('files').value='';$('evidence').value='';clearSecret();$('fileCount').textContent='';$('activity').replaceChildren();selection=null
}
async function reset(signal){clearSecret();$('review').replaceChildren();selection=null;admitted=false;display('NETTOYAGE-REVIEW','Effacer la sélection temporaire','Aucun fichier d’origine ni historique ne sera modifié.',[],'Traitement…');await closeIntake();check(signal);const p=await cacheProof(signal);await consentScreen(p.count,signal)}
async function acceptConsent(signal){
 check(signal);ck($('idle').checked&&$('local').checked,'CONSENTEMENT-REVUE');await cacheProof(signal);check(signal);
 // Dedicated encrypted intake; no access to ordinary/field namespaces.
 intake=await createEncryptedIntake({explicit:true,storage:{async getDirectory(){check(signal);const root=await navigator.storage.getDirectory();check(signal);return root.getDirectoryHandle('ccai-r32aq-encrypted-intake-v1',{create:true})}}});
 check(signal);admitted=true;filesScreen()
}
$('files').onchange=()=>{
 const chosen=[...$('files').files];if(!chosen.length||busy||!admitted||!intake||phase!=='SELECTION'||document.hidden)return;
 // No cache proof or other asynchronous work before the first picker read.
 void run(async signal=>{
  clearSecret();display('RECEPTION-EN-COURS','Réception des volumes','Copie immédiate des fichiers chiffrés et relecture locale.',[],'Traitement…');let refused=0,duplicates=0;
  for(let i=0;i<chosen.length&&!signal.aborted;i++){check(signal);$('progress').textContent='Réception '+(i+1)+' / '+chosen.length;try{const r=await intake.add(chosen[i],{signal});if(r.duplicate)duplicates++}catch{refused++;if(intake.summary().cleanupRequired)throw Error('RECEPTION-NETTOYAGE')}}
  $('files').value='';$('progress').textContent='';filesScreen((signal.aborted?'Réception interrompue. ':'')+(refused?refused+' fichier(s) refusé(s). Resélectionne les volumes manquants. ':'Volumes reçus et relus. ')+(duplicates?duplicates+' doublon(s) exact(s) ignoré(s). ':'')+'Vérifie le jeu complet avant de saisir le secret.')
 })
};
const inputs=signal=>{ck(admitted&&intake&&!intake.summary().cleanupRequired&&intake.summary().count>=2,'FICHIERS-ABSENTS');check(signal);return {explicit:true,atRest:true,idleConfirmed:true,signal}};
async function reviewSelection(signal){
 const pass=$('password').value,text=$('evidence').value.trim(),bytes=text?new TextEncoder().encode(text):null;clearSecret();$('evidence').value='';
 $('review').replaceChildren();display('VERIFICATION-EN-COURS','Vérifier tous les volumes','Authentification, relecture complète et nettoyage temporaire. Aucune restauration.',[],'Traitement…');
 ck([...pass].length>=12&&pass.length<=256&&(!bytes||bytes.length<=65536),'FICHIERS-OU-BILAN');
 const o=inputs(signal);await cacheProof(signal);check(signal);const files=await intake.files({signal});check(signal);
 if(bytes){const r=await reviewArchivedFieldEvidence(files,pass,{...o,bytes});await finishReview(r,signal)}
 else{
  const v=await listArchivedActivities(files,pass,o);check(signal);ck(v.archiveAuthenticated&&v.archiveSemanticsVerified&&v.temporaryRemoved&&!v.liveRestorePerformed,'RELECTURE');
  selection=v;chosenScreen()
 }
}
const dateLabel=n=>{try{return new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'medium',timeZone:'Europe/Paris'}).format(n)}catch{return 'Date indisponible'}};
function chosenScreen(message=''){
 const v=selection;ck(v?.archiveAuthenticated,'ARCHIVE-NON-VERIFIEE');
 $('activity').replaceChildren(new Option('Choisir une sortie',''),...v.stopped.map((s,i)=>new Option(dateLabel(s.startAt)+' · '+modeNames[s.mode]+(s.reportPresent?' · rapport présent':' · rapport absent'),String(i))));
 $('inventory').textContent=v.stopped.length+' sortie(s) STOP éligible(s) · '+v.unclosed+' non arrêtée(s) · '+v.pending+' réserve(s) sans sortie · '+v.unsupported+' configuration(s) hors périmètre.';
 if(!v.stopped.length){display('ARCHIVE-SANS-STOP','Archive terrain vérifiée','Aucune sortie STOP éligible. Termine pour nettoyer la copie chiffrée temporaire.',['choices'],'Terminer et nettoyer',reset);$('activity').disabled=true;return}
 display('CHOIX-ACTIVITE','Archive terrain vérifiée',message||'Choisis une activité arrêtée. Aucune activité en cours ni réservation ne sera analysée.',['choices','secret'],'Relire la sortie choisie',reviewChosen,'Terminer et nettoyer',reset)
}
async function reviewChosen(signal){
 const pass=$('password').value,i=Number($('activity').value),v=selection;ck($('activity').value!==''&&Number.isInteger(i)&&v?.stopped[i],'ACTIVITE-CHOIX-REQUIS');const id=v.stopped[i].id,receipt=v.receipt;clearSecret();
 display('VERIFICATION-EN-COURS','Relire la même archive','Contrôle de tous les volumes puis du journal choisi. Bilan temporaire absent.',[],'Traitement…');
 const o=inputs(signal);await cacheProof(signal);check(signal);const files=await intake.files({signal});check(signal);
 const r=await reviewArchivedFieldEvidence(files,pass,{...o,activityId:id,receipt});ck(r.receiptMatchesSelectedSet,'ARCHIVE-SELECTION-DIFFERENTE');await finishReview(r,signal)
}
function group(box,title,pairs){const h=document.createElement('h3'),dl=document.createElement('dl');h.textContent=title;for(const [k,v] of pairs){const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=String(v??'Non renseigné');dl.append(a,b)}box.append(h,dl)}
const yes=x=>x?'Oui':'Non attesté',seconds=x=>Math.round(x/1000)+' s',signalLabel=x=>x==='MESURE-ENREGISTREE'?'Mesure enregistrée':'Non observée';
const alerts={'BILAN-SESSION-INCOMPLET':'Bilan de session incomplet.','REPRISE-BILAN-PARTIEL':'Reprise : bilan partiel.','MAINTIEN-ECRAN-A-EXAMINER':'Maintien écran à examiner.','SON-A-EXAMINER':'Son à examiner.','DECLARATION-HYDRATATION-A-REVOIR':'Déclaration d’hydratation à revoir.','BATTERIE-DECLARATION-A-REVOIR':'Déclaration de batterie à revoir.','BILAN-TEMPORAIRE-ABSENT':'Bilan temporaire absent : aucune preuve écran/son/cap natif.','CONTEXTE-VUE-A-REVOIR':'Contexte de la vue à revoir.'};
async function finishReview(r,signal){
 check(signal);ck(r?.archiveAuthenticated&&r.archiveSemanticsVerified&&r.temporaryRemoved&&!r.liveRestorePerformed&&!r.liveDatabaseOpened&&!r.candidateCreated&&r.review.journalIntegrityVerified===true&&r.review.sourceWritten===false&&!r.review.activationAuthorized,'RELECTURE');await closeIntake();check(signal);
 const box=$('review'),j=r.review.journal,o=r.review.observations,s=r.review.signals;box.replaceChildren();
 group(box,'Archive vérifiée',[['Configuration',modeNames[r.review.mode]],['Volumes (hors clôture)',r.volumeCount],['Enregistrements relus',r.archiveRows],['Rapport sauvegardé',r.review.reportBindingVerified?'Relu':'Absent de l’archive'],['FIT associé',r.fitAssociationPresent===null?'Non renseigné':r.fitAssociationPresent?'Oui':'Non']]);
 group(box,'Journal STOP',[['GPS',signalLabel(s.gps)+' · '+j.gpsDistinct],['FC',signalLabel(s.heart)+' · '+j.heartDistinct],['Cadence',signalLabel(s.cadence)+' · '+j.cadenceDistinct],['Durée enregistrée',seconds(j.elapsedMs)],['Interruptions',j.interruptions],['Pauses',j.pauses]]);
 if(o){
  group(box,'Bilan copié · non authentifié',[['Durée observée déclarée',seconds(o.session.observedMs)],['Étapes observées',o.session.stage],['Bips demandés',o.session.bipRequested],['Bips entendus',o.session.stageBipsHeard==='DECLARE-ENTENDU'?'Déclarés entendus':'Non déclaré'],['Verrous écran acquis',o.wake.acquired],['Pertes du verrou',o.wake.losses],['Cap natif / estimé / non confirmé',o.cap?[o.cap.nativeFixes,o.cap.estimatedFixes,o.cap.unconfirmedFixes].join(' / '):'Non observé'],['Tracé Dura déclaré identique',yes(o.sameDuraDeclared)],['Créneaux hydratation',o.hydration.slots],['Demandes sonores',o.hydration.requests],['Fins techniques',o.hydration.ended],['Hydratation entendue',({all:'Tous (déclaré)',some:'Certains (déclaré)',none:'Aucun (déclaré)','no-slot':'Aucun créneau déclaré'})[o.hydration.heard]??'Non déclaré'],['Baisse batterie déclarée',o.battery.declaredDropPercentagePoints===null?'Non calculée':o.battery.declaredDropPercentagePoints+' points de %']]);
 }else{const p=document.createElement('p');p.textContent='Bilan temporaire absent. Affichage, son, cap natif et autonomie non établis.';box.append(p)}
 for(const a of r.review.alerts){const p=document.createElement('p');p.className='warning';p.textContent=alerts[a]??'Observation à examiner.';box.append(p)}
 const p=document.createElement('p');p.className='warning';p.textContent='Intégrité de l’archive vérifiée, mais aucune preuve de capteurs physiques, d’audibilité, d’écran, de mode réseau, de concordance réelle du Dura, de guidage ou de pente qualifiée. Aucune autonomie extrapolée. Le bilan copié n’est pas signé.';box.append(p);
 display(r.review.status==='BILAN-A-EXAMINER'?'BILAN-REVIEW':r.review.status==='BILAN-NON-FOURNI'?'JOURNAL-OK':'BILAN-COMPATIBLE','Revue descriptive terminée','Données en service inchangées ; copies temporaires reçues et déchiffrées nettoyées.',['review'],'Terminer',reset)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearSecret();controller?.abort()}controls()});
window.addEventListener('pagehide',()=>{leaving=true;clearSecret();$('evidence').value='';controller?.abort();if(!busy)void closeIntake().catch(()=>{});controls()});
void run(boot);
