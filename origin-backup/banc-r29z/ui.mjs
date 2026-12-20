import {restoreSelectedOriginVolumes,listAllRecoveryCandidates,discardSelectedIncompleteCandidate} from '../selected-restore-v1.mjs';
import {inspectOrigin} from '../inventory-v3.mjs';
import {exportWithReceipt,verifySavedOriginVolumes} from '../saved-copy-v1.mjs';
import {confirmSecret} from '../../coach-route-forecast/long-distance/verified-seal-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,ck=(b,m)=>{if(!b)throw Error(m)};
let phase='CACHE',prepared=false,busy=false,action=null,taskAbort=null,exportAbort=null,iterator=null,volume=null,receipt=null,url=null,candidates=[],selectedCandidate=null;
const panels=['menu','idle','filesPanel','secret','confirmation','restorePermission','candidatePanel','deletePermission'];
function display(s,title,info,visible=[],label='',fn=null){
 phase=s;$('result').textContent='R29Z · '+s+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;
 for(const id of panels)$(id).hidden=!visible.includes(id);
 action=fn;go.textContent=label||'Continuer';go.disabled=busy||!fn;stop.disabled=!(busy||iterator||prepared&&s!=='CACHE-OK');
}
function progress(n,t,kind){const label={inventaire:'Inventaire',chiffrement:'Chiffrement',dechiffrement:'Déchiffrement',comparaison:'Comparaison exacte',ensemble:'Volumes contrôlés',structure:'Enregistrements vérifiés','ordre-authentifie':'Fichiers authentifiés',identification:'Identification du format',restauration:'Copie isolée',relecture:'Relecture', 'relecture-persistante':'Relecture persistante'}[kind]??'Vérification';$('progress').textContent=label+' : '+n+' / '+t}
function clearSecret(){$('password').value='';$('confirm').value=''}
function clearVolume(){if(url)URL.revokeObjectURL(url);url=null;volume=null}
async function abandon(){exportAbort?.abort();const i=iterator;iterator=null;exportAbort=null;if(i)try{await i.return()}catch{}clearVolume();receipt=null;clearSecret()}
function menu(message='Choisis une opération. Les fichiers restent sur ton appareil.',status='CACHE-OK'){
 $('progress').textContent='';$('idleConfirmed').checked=false;$('isolatedConfirmed').checked=false;$('deleteConfirmed').checked=false;$('files').value='';$('candidateList').replaceChildren();candidates=[];selectedCandidate=null;clearSecret();receipt=null;
 display(status,'Que souhaites-tu faire ?',message,['menu'],'Continuer',choose);
}
async function run(fn){
 if(busy||!fn)return;busy=true;taskAbort=new AbortController();go.disabled=true;stop.disabled=false;
 try{await fn(taskAbort.signal)}catch(e){
  const failedPhase=phase,reason=taskAbort.signal.aborted?'INTERROMPU':String(e.message).slice(0,120);clearSecret();$('progress').textContent='';
  if(failedPhase.startsWith('VERIFICATION')){display('VERIFICATION-REVIEW','Vérification non réussie','Aucune preuve positive. '+reason+'. Sélectionne le jeu complet et ressaisis la phrase secrète.',['filesPanel','secret'],'Réessayer la vérification',checkFiles)}
  else if(failedPhase.startsWith('RESTAURATION')){display('RESTAURATION-REVIEW','Restauration non terminée','Aucune copie validée par cette opération. '+reason+'. Une copie incomplète peut rester dans le catalogue. Réessaie avec le jeu complet.',['filesPanel','secret','restorePermission'],'Réessayer la restauration',restoreFiles)}
  else if(failedPhase.startsWith('CANDIDATS')){display('CANDIDATS-REVIEW','Contrôle des copies non terminé','Aucune suppression confirmée : '+reason+'. Consulte à nouveau le catalogue.',[],'Reconsulter les copies',showCandidates)}
  else if(failedPhase==='EXPORT-PRET'&&!iterator){display('EXPORT-PRET','Sauvegarde chiffrée','Saisie ou confirmation non valide : '+reason+'. Vérifie la phrase et les conditions.',['idle','secret','confirmation'],'Créer le premier volume',startExport)}
  else{await abandon();if(prepared)menu('Opération interrompue ou refusée : '+reason+'. Aucun jeu incomplet ne doit être considéré comme sauvegardé.','REVIEW');else display('CACHE-REVIEW','Ressources non vérifiées','Préparation impossible : '+reason+'. Réessaie en ligne.','','Préparer les ressources hors connexion',install)}
 }finally{busy=false;taskAbort=null;go.disabled=!action;stop.disabled=!(iterator||prepared&&phase!=='CACHE-OK'&&phase!=='REVIEW')}
}
go.onclick=()=>run(action);
stop.onclick=()=>{
 if(busy){taskAbort?.abort();exportAbort?.abort();return}
 run(async()=>{await abandon();menu('Opération interrompue. Aucun fichier incomplet ne constitue une sauvegarde.','REVIEW')})
};
async function cacheProof(signal){
 ck(navigator.serviceWorker?.controller?.scriptURL===script,'CONTROLEUR');
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000),cancel=()=>ctl.abort();signal?.addEventListener('abort',cancel,{once:true});
 try{const response=await fetch(new URL('proof.json',scope),{cache:'no-store',credentials:'omit',redirect:'error',signal:ctl.signal});const p=await response.json();ck(response.ok&&response.headers.get('X-CycloCoach-Local')==='R29Z'&&p.status==='OK'&&/^cyclocoach-origin-r29z-v1-[a-f0-9]{16}$/.test(p.cacheName)&&p.count>0&&navigator.serviceWorker.controller?.scriptURL===script,'CACHE');return p}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
}
async function start(signal){
 prepared=false;if(navigator.serviceWorker?.controller?.scriptURL!==script){display('CACHE-A-PREPARER','Préparation hors connexion','Prépare les ressources une fois en ligne. Aucun fichier personnel n’est lu à cette étape.',[],'Préparer les ressources hors connexion',install);return}
 const p=await cacheProof(signal);prepared=true;menu(p.count+' ressources locales vérifiées. Choisis une opération.');
}
async function repair(signal){
 const worker=navigator.serviceWorker.controller;ck(worker?.scriptURL===script,'CONTROLEUR');
 const channel=new MessageChannel();
 try{await new Promise((ok,no)=>{
  const finish=(fn,value)=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);fn(value)},cancel=()=>finish(no,Error('INTERROMPU')),timer=setTimeout(()=>finish(no,Error('DELAI-CACHE')),60000);
  if(signal.aborted){cancel();return}
  signal.addEventListener('abort',cancel,{once:true});channel.port1.onmessage=e=>e.data?.ok===true?finish(ok):finish(no,Error('CACHE-REPARATION'));
  worker.postMessage({type:'R29Z-REPAIR'},[channel.port2])
 })}finally{channel.port1.close()}
}
async function install(signal){
 ck(navigator.onLine&&navigator.serviceWorker&&isSecureContext&&window.top===window.self,'RESEAU-OU-CONTEXTE');
 const previous=await navigator.serviceWorker.getRegistration(scope.href);ck(!previous||previous.scope===scope.href&&[previous.active,previous.installing,previous.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){ck(!signal.aborted&&Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{ck(!signal.aborted,'INTERROMPU');await repair(signal)}
 await start(signal)
}
async function choose(signal){
 ck(prepared,'CACHE');await cacheProof(signal);
 if($('mode').value==='verify'){receipt=null;showVerify();return}
 if($('mode').value==='restore'){showRestore();return}
 if($('mode').value==='candidates'){await showCandidates(signal);return}
 const inv=await inspectOrigin({explicit:true});ck(inv.unknownDatabases.length===0&&inv.unknownLocalKeys.length===0,'SOURCES-NON-QUALIFIEES');
 const n=inv.databases.filter(d=>d.version!==null).length,k=inv.localKeys.filter(d=>d.present).length;
 ck(n+k>0,'AUCUNE-DONNEE-LOCALE');
 display('EXPORT-PRET','Sauvegarde chiffrée',n+' base(s) et '+k+' clé(s) de réglage présentes sur cette origine. Ferme les autres onglets et saisis deux fois la phrase secrète.',['idle','secret','confirmation'],'Créer le premier volume',startExport)
}
async function startExport(signal){
 const pass=$('password').value,confirm=$('confirm').value;clearSecret();ck($('idleConfirmed').checked,'AUTRES-ONGLETS');confirmSecret(pass,confirm);
 await cacheProof(signal);exportAbort=new AbortController();iterator=exportWithReceipt(pass,confirm,{explicit:true,idleConfirmed:true,signal:exportAbort.signal,progress});await nextVolume(signal)
}
async function nextVolume(signal){
 ck(iterator&&!signal.aborted,'EXPORT-INTERROMPU');clearVolume();display('EXPORT-EN-COURS','Création du volume','Chiffrement local et comparaison de la partie déchiffrée.',[], 'Traitement…',null);
 const s=await iterator.next();ck(!signal.aborted&&!s.done&&s.value.proof?.localReadbackVerified===true,'RELECTURE');
 volume=s.value;receipt=volume.final?volume.receipt:null;$('progress').textContent='';
 if(volume.final)ck(receipt&&receipt.volumeCount===volume.index,'RECU');
 display(volume.final?'CLOTURE-PRETE':'VOLUME-PRET',volume.final?'Clôture prête':'Volume '+(volume.index+1)+' prêt',volume.final?'Tous les volumes générés ont été relus et la clôture authentifiée. Télécharge ce dernier fichier indispensable.':'Volume chiffré et relu exactement. Télécharge-le avant de préparer le suivant.',[],volume.final?'Télécharger la clôture':'Télécharger ce volume',download)
}
// Download is initiated by the user's primary button. Request is not persistence proof.
async function download(){
 ck(volume,'VOLUME-ABSENT');if(!url)url=URL.createObjectURL(volume.file);
 const a=document.createElement('a');a.href=url;a.download=volume.name;document.body.append(a);a.click();a.remove();
 if(volume.final){const it=iterator;iterator=null;exportAbort=null;if(it)await it.return();display('CLOTURE-DEMANDEE','Téléchargement demandé','La sauvegarde n’est pas encore vérifiée sur disque. Sélectionne maintenant tous les fichiers téléchargés, y compris la clôture.',[],'Vérifier les fichiers téléchargés',()=>{clearVolume();showVerify()})}
 else display('VOLUME-DEMANDE','Téléchargement demandé','Vérifie que ce volume est bien présent dans tes téléchargements. Le jeu reste incomplet jusqu’à la clôture.',[],'Préparer le volume suivant',nextVolume)
}
function showVerify(){
 clearSecret();$('files').value='';$('progress').textContent='';
 display('VERIFICATION-PRETE','Vérifier les fichiers',receipt?'Sélectionne les fichiers que tu viens de télécharger et ressaisis ta phrase secrète. Nous comparerons le jeu complet à celui généré.':'Sélectionne tous les fichiers d’un même jeu. Nous vérifierons leur intégrité, sans prétendre qu’il s’agit de ton dernier export.',['filesPanel','secret'],'Vérifier la sauvegarde',checkFiles)
}
async function checkFiles(signal){
 const pass=$('password').value,files=[...$('files').files];clearSecret();
 // Change phase synchronously, before any await. The previous REVIEW must not
 // remain visible or allow typing a new secret while a retry is running.
 display('VERIFICATION-EN-COURS','Contrôle intégral','Authentification et vérification de chaque enregistrement sur stockage temporaire privé.',[],'Traitement…',null);
 ck(files.length>0,'FICHIERS-ABSENTS');ck([...pass].length>=12&&pass.length<=256,'MOT-DE-PASSE');
 await cacheProof(signal);
 const r=await verifySavedOriginVolumes(files,pass,{explicit:true,receipt,signal,progress});
 ck(r.selectedFilesVerified&&r.temporaryRemoved&&(!receipt||r.exactGeneratedSetVerified),'RELECTURE');
 $('progress').textContent='';$('files').value='';receipt=null;
 display(r.exactGeneratedSetVerified?'JEU-EXACT-VERIFIE':'JEU-VALIDE','Sauvegarde vérifiée',r.volumeCount+1+' fichiers, '+r.rows+' enregistrements et '+r.databases+' base(s) vérifiés. '+(r.exactGeneratedSetVerified?'Le jeu sélectionné correspond exactement à celui généré. ':'Jeu authentifié indépendamment ; identité avec le dernier export non établie. ')+'Conserve une copie ailleurs et la phrase séparément. La présence dans Drive ou la résistance à une purge ne sont pas garanties.',[],'Revenir au menu',()=>menu())
}
function showRestore(){
 clearSecret();$('files').value='';$('isolatedConfirmed').checked=false;$('progress').textContent='';
 display('RESTAURATION-PRETE','Restaurer une copie isolée','Sélectionne le jeu complet. Son format V1, V2 ou V3 sera déterminé par la clôture authentifiée. Les données actuelles ne seront pas écrasées.',['filesPanel','secret','restorePermission'],'Vérifier et restaurer la copie',restoreFiles)
}
async function restoreFiles(signal){
 const pass=$('password').value,files=[...$('files').files],isolatedConfirmed=$('isolatedConfirmed').checked;clearSecret();
 display('RESTAURATION-EN-COURS','Restauration isolée','Authentification, copie dans une base séparée et relecture persistante. Aucune activation.',[],'Traitement…',null);
 ck(files.length>0,'FICHIERS-ABSENTS');ck([...pass].length>=12&&pass.length<=256,'MOT-DE-PASSE');ck(isolatedConfirmed,'COPIE-ISOLEE-NON-CONFIRMEE');
 await cacheProof(signal);
 const r=await restoreSelectedOriginVolumes(files,pass,{explicit:true,isolatedConfirmed,signal,progress});
 ck(r.candidateCreated&&r.verifiedAfterTemporaryRemoval&&r.liveRestorePerformed===false,'RESTAURATION-PREUVE');
 $('files').value='';$('progress').textContent='';
 display('RESTAURATION-ISOLEE-OK','Copie isolée vérifiée',r.format.replace('CCAI-origin-snapshot-','').toUpperCase()+' : '+r.rows+' enregistrements et '+r.databases+' base(s) relus après nettoyage. Aucune donnée actuelle n’a été remplacée. La copie n’est pas encore utilisable par le coach.',[],'Consulter les copies isolées',showCandidates)
}
function versionLabel(f){return f.replace('CCAI-origin-snapshot-','').toUpperCase()}
function statusLabel(s){return {VERIFIED:'Vérifiée',INCOMPLETE:'Incomplète',REVIEW:'À contrôler'}[s]??'À contrôler'}
async function showCandidates(signal){
 selectedCandidate=null;$('deleteConfirmed').checked=false;
 display('CANDIDATS-EN-COURS','Copies isolées','Lecture des états et du nombre de lignes uniquement.',[],'Traitement…',null);
 await cacheProof(signal);candidates=await listAllRecoveryCandidates({explicit:true,signal});
 const list=$('candidateList'),select=$('candidateChoice');list.replaceChildren();select.replaceChildren();
 const empty=document.createElement('option');empty.value='';empty.textContent='Revenir au menu sans supprimer';select.append(empty);
 for(const [i,r] of candidates.entries()){
  const entry=document.createElement('p');entry.textContent=versionLabel(r.format)+' · '+statusLabel(r.status)+' · '+r.storedRows+'/'+r.expectedRows+' enregistrements · '+r.id;list.append(entry);
  if(r.status==='INCOMPLETE'){const option=document.createElement('option');option.value=String(i);option.textContent=versionLabel(r.format)+' · '+r.id;select.append(option)}
 }
 display('CANDIDATS-OK','Copies isolées',candidates.length?candidates.length+' copie(s). Les copies vérifiées et celles à contrôler ne peuvent pas être supprimées ici.':'Aucune copie isolée. Aucun stockage existant n’a été créé pour cette consultation.',['candidatePanel'],'Continuer',chooseCandidate)
}
function chooseCandidate(){
 if($('candidateChoice').value===''){menu();return}
 const i=Number($('candidateChoice').value),r=candidates[i];ck(r?.status==='INCOMPLETE','CANDIDAT-INCOMPLET-REQUIS');selectedCandidate=Object.freeze({...r});$('deleteConfirmed').checked=false;
 display('CANDIDATS-SUPPRESSION','Supprimer une copie incomplète','Uniquement '+versionLabel(r.format)+' · '+r.id+' ('+r.storedRows+' ligne(s)). Aucun fichier chiffré, copie vérifiée ni donnée actuelle ne sera supprimé.',['deletePermission'],'Supprimer cette copie incomplète',deleteCandidate)
}
async function deleteCandidate(signal){
 const r=selectedCandidate,confirmed=$('deleteConfirmed').checked;display('CANDIDATS-SUPPRESSION-EN-COURS','Suppression ciblée','Vérification de la copie sous verrou.',[],'Traitement…',null);
 ck(r?.status==='INCOMPLETE'&&confirmed,'CONFIRMATION-SUPPRESSION');await cacheProof(signal);
 const proof=await discardSelectedIncompleteCandidate(r.format,r.id,{explicit:true,confirmation:r.id,signal});
 ck(proof.removed&&proof.id===r.id&&proof.format===r.format,'SUPPRESSION-PREUVE');selectedCandidate=null;
 display('CANDIDATS-SUPPRESSION-OK','Copie incomplète supprimée','Seule cette copie ('+proof.removedRows+' ligne(s)) a été supprimée.',[],'Actualiser les copies isolées',showCandidates)
}

window.addEventListener('pagehide',()=>{taskAbort?.abort();exportAbort?.abort();clearSecret();clearVolume();receipt=null;const it=iterator;iterator=null;if(it)it.return().catch(()=>{})});
run(start);
