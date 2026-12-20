import {orderBackupVolumes,DEFAULT_VOLUME_BYTES} from '../backup-volumes-v1.mjs';
import {restoreJourneyVolumesDisk} from '../journey-backup-volumes-v1.mjs';
import {exportVerifiedJourneyBackup,exportVerifiedJourneyVolumes} from '../journey-backup-verified-v1.mjs';
import {listJourneyPage} from '../journey-list-v1.mjs';
import {resumableJourneyStore} from '../storage-resume-v1.mjs';
import {restoreJourneyBackup} from '../backup-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),ck=(x,m)=>{if(!x)throw Error(m)},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,store=resumableJourneyStore(),key='CCAI-R28P-current-v1';
let busy=false,abort=null,phase='CACHE',prepared=false,exportId=null,generated=null,url=null,restored=null,priorPointer=null,retry=null,backAllowed=false,cursor=null,restoreNeedsMaps=false,volumeIterator=null,volumeAbort=null,volumeCurrent=null,volumeCount=0;
function code(s){result.textContent='R29B1 · '+s+' · NON-ACTIVE'}
function show(id,on){$(id).hidden=!on}
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn?()=>run(fn):null}
function inputs(which){for(const id of ['choice','restoreFile','credentials','confirmation','catalogue','volumeFiles'])show(id,which.includes(id))}
function clearPassword(){$('password').value='';$('confirm').value=''}
function release(){if(url)URL.revokeObjectURL(url);url=null;generated=null;volumeCurrent=null;show('repeat',false)}
async function stopVolume(){volumeAbort?.abort();const it=volumeIterator;volumeIterator=null;volumeAbort=null;if(it)try{await it.return()}catch{}}
function back(on){backAllowed=on;show('back',on&&!busy)}
function pointer(){const text=localStorage.getItem(key);if(!text)return null;const p=JSON.parse(text);ck(p?.schema===key&&hex(p.id)&&(p.mapRevision===null||hex(p.mapRevision)),'SELECTION-LOCALE');return p}
async function run(fn){
 if(busy)return;busy=true;abort=new AbortController();go.disabled=true;$('repeat').disabled=true;show('cancel',true);show('back',false);
 try{await fn(abort.signal)}catch(e){if(phase.startsWith('VOLUME-EXPORT')){await stopVolume();release();retry=selectMode;inputs([])}clearPassword();code('REVIEW-'+phase);info.textContent='Opération non terminée : '+String(e.message).slice(0,180)+'. Les données existantes sont conservées.';action(phase==='CACHE'?'Reprendre le contrôle':'Réessayer',retry??start);backAllowed=prepared}
 finally{busy=false;abort=null;$('repeat').disabled=false;show('cancel',false);show('back',backAllowed)}
}
$('cancel').onclick=()=>{abort?.abort();volumeAbort?.abort()};$('back').onclick=()=>{if(!busy&&prepared)run(choose)};$('repeat').onclick=()=>{if(!busy&&volumeCurrent)run(downloadVolume)};
async function cacheProof(){const controller=navigator.serviceWorker?.controller;ck(controller?.scriptURL===script,'CONTROLEUR');const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);try{const r=await fetch(new URL('proof.json',scope),{cache:'no-store',credentials:'omit',redirect:'error',signal:ctl.signal});const p=await r.json();ck(r.ok&&r.headers.get('X-CycloCoach-Local')==='R29B1'&&p.status==='OK'&&/^cyclocoach-long-r29b1-v1-[a-f0-9]{16}$/.test(p.cacheName)&&p.count>0&&navigator.serviceWorker.controller===controller,'CACHE');return p}finally{clearTimeout(timer)}}
async function installCache(signal){
 phase='CACHE';retry=installCache;ck(navigator.onLine&&navigator.serviceWorker&&isSecureContext&&window.top===window.self,'RESEAU-OU-CONTEXTE');
 const existing=await navigator.serviceWorker.getRegistration(scope.href);ck(!existing||existing.scope===scope.href&&[existing.active,existing.installing,existing.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){ck(!signal.aborted&&Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 await start(signal)
}
async function start(){
 phase='CACHE';retry=start;prepared=false;back(false);inputs([]);show('routeLink',false);
 if(navigator.serviceWorker?.controller?.scriptURL!==script){code('CACHE-A-PREPARER');info.textContent='Prépare une fois les ressources en ligne. Ensuite, export et restauration fonctionnent hors connexion.';action('Préparer les ressources hors connexion',installCache);return}
 await cacheProof();prepared=true;await choose()
}
async function choose(){
 ck(prepared,'CACHE');const abandoned=!!volumeIterator;await stopVolume();release();clearPassword();$('backupFile').value='';$('resume').checked=false;$('volumes').value='';$('volumeResume').checked=false;exportId=null;restored=null;priorPointer=null;phase='CHOIX';retry=selectMode;back(false);show('routeLink',false);inputs(['choice']);$('progress').textContent='';code('CACHE-OK');info.textContent=abandoned?'Export interrompu : sans fichier de clôture, les volumes déjà téléchargés ne permettent pas une restauration. Recommence le jeu complet.':'Choisis une opération. Les fichiers restent locaux.';action('Continuer',selectMode)
}
async function selectMode(){
 ck(prepared,'CACHE');const mode=$('mode').value;back(true);
 if(mode==='catalogue'){cursor=null;await showCatalogue();return}
 if(mode==='volumeRestore'){phase='VOLUME-RESTAURATION';retry=doVolumeRestore;inputs(['volumeFiles','credentials']);code('VOLUMES-RESTAURATION-PRETE');info.textContent='Choisis tous les fichiers du même jeu. Un fichier manquant, un doublon ou un mot de passe faux bloque la restauration.';action('Vérifier et restaurer les volumes',doVolumeRestore);return}
 if(mode==='restore'){phase='RESTAURATION';retry=doRestore;inputs(['restoreFile','credentials']);code('RESTAURATION-PRETE');info.textContent='Choisis le fichier chiffré et son mot de passe. Une copie complète existante ne sera jamais écrasée.';action('Vérifier et restaurer',doRestore);return}
 phase='SELECTION';retry=selectMode;const p=pointer();ck(p,'AUCUN-PARCOURS-SELECTIONNE');const m=await store.meta(p.id);ck(m?.status==='stored','GPX-LOCAL-ABSENT');exportId=m.id;if(mode==='volumeExport'){phase='VOLUME-EXPORT';retry=doVolumeExport;volumeCount=Math.ceil(m.originalBytes/DEFAULT_VOLUME_BYTES);inputs(['credentials','confirmation']);code('VOLUMES-EXPORT-PRET');info.textContent='Parcours sélectionné : '+(m.distanceM/1000).toFixed(2)+' km ; '+volumeCount+' volume(s) de données et un fichier de clôture. Télécharge-les tous.';action('Préparer le premier volume',doVolumeExport);return}phase='EXPORT';retry=doExport;inputs(['credentials','confirmation']);code('EXPORT-PRET');info.textContent='Parcours sélectionné : '+(m.distanceM/1000).toFixed(2)+' km ; '+m.stageCount+' portion(s). Le GPX original et la dernière progression confirmée seront sauvegardés.';action('Créer la sauvegarde chiffrée',doExport)
}
async function showCatalogue(){
 phase='CATALOGUE';retry=showCatalogue;inputs(['catalogue']);const page=await listJourneyPage({after:cursor}),sel=$('journeyChoice');sel.replaceChildren();
 for(const m of page.items){const o=document.createElement('option');o.value=m.id;o.textContent=(m.distanceM/1000).toFixed(2)+' km · '+m.pointCount+' points · '+m.id.slice(0,12);sel.append(o)}
 if(page.next){const o=document.createElement('option');o.value='next';o.textContent='Afficher les parcours suivants';sel.append(o)}
 if(cursor){const o=document.createElement('option');o.value='first';o.textContent='Revenir au début de la liste';sel.append(o)}
 code('CATALOGUE-OK');info.textContent=page.items.length?'Sélectionne le parcours à préparer ou à sauvegarder. Aucune copie incomplète n’est proposée.':'Aucun parcours complet sur cette page.';action('Continuer avec ce choix',sel.options.length?async()=>{if(sel.value==='next'){cursor=page.next;await showCatalogue();return}if(sel.value==='first'){cursor=null;await showCatalogue();return}const m=await store.meta(sel.value);ck(m?.status==='stored','GPX-LOCAL-ABSENT');await store.original(m.id);restored=m;restoreNeedsMaps=false;priorPointer=localStorage.getItem(key);await selectRestored()}:null)
}
function password(confirm=false){const p=$('password').value;ck([...p].length>=12&&p.length<=256,'MOT-DE-PASSE');if(confirm)ck(p===$('confirm').value,'CONFIRMATION-MOT-DE-PASSE');return p}
function progress(done,total,kind){const label={chiffrement:'Chiffrement',dechiffrement:'Déchiffrement de contrôle',comparaison:'Comparaison exacte',ensemble:'Volumes contrôlés'}[kind]??'Traitement chiffré';$('progress').textContent=label+' : '+Math.floor(100*done/total)+' %'}
async function doExport(signal){
 phase='EXPORT';retry=doExport;const pass=password(true),confirmation=$('confirm').value;clearPassword();ck(prepared&&pointer()?.id===exportId,'SELECTION-MODIFIEE');
 info.textContent='Contrôle du GPX et chiffrement local…';const checked=await exportVerifiedJourneyBackup(store,exportId,pass,confirmation,{explicit:true,signal,progress});ck(checked.proof.localReadbackVerified,'RELECTURE');generated=checked.file;
 inputs([]);$('progress').textContent='';code('EXPORT-PREPARE');info.textContent='Fichier chiffré déchiffré et comparé à l’original, octet pour octet. Télécharge-le et vérifie sa présence réelle dans tes sauvegardes. La relecture du fichier téléchargé reste distincte.';action('Télécharger la sauvegarde chiffrée',download)
}
function download(){
 phase='TELECHARGEMENT';retry=download;ck(generated,'FICHIER-ABSENT');if(!url)url=URL.createObjectURL(generated);
 const a=document.createElement('a');a.href=url;a.download='CycloCoach-voyage-'+exportId.slice(0,12)+'.ccal';document.body.append(a);a.click();a.remove();
 code('TELECHARGEMENT-DEMANDE');info.textContent='Téléchargement demandé au navigateur. Vérifie que le fichier est bien présent dans tes téléchargements, puis sauvegarde-le dans ton Drive.';action('Télécharger de nouveau',download)
}
async function doVolumeExport(){
 phase='VOLUME-EXPORT';retry=doVolumeExport;const pass=password(true),confirmation=$('confirm').value;clearPassword();ck(prepared&&pointer()?.id===exportId,'SELECTION-MODIFIEE');
 volumeAbort=new AbortController();volumeIterator=exportVerifiedJourneyVolumes(store,exportId,pass,confirmation,{explicit:true,signal:volumeAbort.signal,progress});await nextVolume()
}
async function nextVolume(){
 phase='VOLUME-EXPORT';retry=nextVolume;ck(volumeIterator&&pointer()?.id===exportId,'SELECTION-MODIFIEE');release();inputs([]);info.textContent='Préparation du prochain fichier chiffré…';
 const step=await volumeIterator.next();ck(!step.done&&step.value?.proof.localReadbackVerified,'RELECTURE-VOLUME');volumeCurrent=step.value;
 code(volumeCurrent.final?'CLOTURE-PRETE':'VOLUME-PRET');info.textContent=volumeCurrent.final?'Clôture déchiffrée et vérifiée. Tous les volumes générés ont été relus localement. Vérifie leur téléchargement ; la clôture est indispensable pour restaurer le jeu.':'Volume '+(volumeCurrent.index+1)+' sur '+volumeCount+' déchiffré et comparé octet pour octet.';
 action(volumeCurrent.final?'Télécharger la clôture':'Télécharger ce volume',downloadVolume)
}
async function downloadVolume(){
 phase='VOLUME-EXPORT';retry=downloadVolume;ck(volumeCurrent,'VOLUME-ABSENT');if(!url)url=URL.createObjectURL(volumeCurrent.file);
 const a=document.createElement('a');a.href=url;a.download=volumeCurrent.name;document.body.append(a);a.click();a.remove();show('repeat',true);
 if(volumeCurrent.final){const it=volumeIterator;volumeIterator=null;volumeAbort=null;if(it)await it.return();code('CLOTURE-DEMANDEE');info.textContent='Téléchargement de la clôture demandé. Vérifie la présence de tous les volumes dans tes téléchargements et garde-les ensemble. CycloCoach AI ne confirme pas leur présence dans ton Drive.';action('Revenir au menu des sauvegardes',choose)}
 else{code('VOLUME-DEMANDE');info.textContent='Téléchargement du volume '+(volumeCurrent.index+1)+' demandé. Vérifie-le avant de préparer le suivant.';action('Préparer le volume suivant',nextVolume)}
}
async function doVolumeRestore(signal){
 phase='VOLUME-RESTAURATION';retry=doVolumeRestore;const files=[...$('volumes').files],pass=password(),resumeIncomplete=$('volumeResume').checked;
 ck(prepared&&files.length>0,'FICHIERS-ABSENTS');clearPassword();info.textContent='Authentification et classement local des fichiers…';
 const ordered=await orderBackupVolumes(files,pass,{explicit:true,signal,progress:(done,total)=>{$('progress').textContent='Fichiers contrôlés : '+done+' / '+total}});
 info.textContent='Jeu complet identifié. Déchiffrement sur stockage temporaire privé et contrôle du GPX…';
 const r=await restoreJourneyVolumesDisk(store,ordered.files,pass,{explicit:true,resumeIncomplete,signal,progress});$('volumes').value='';showRestored(r,'VOLUMES-RESTAURATION-OK')
}
function showRestored(r,status){
 restored=r.meta;restoreNeedsMaps=true;priorPointer=localStorage.getItem(key);inputs([]);$('progress').textContent='';code(status);
 info.textContent='GPX restauré : '+(r.meta.distanceM/1000).toFixed(2)+' km. '+(r.progress?'Dernier point confirmé : '+(r.progress.token.ordinal+1)+'. ':'Aucune progression sauvegardée. ')+'Position à reconfirmer et cartes à préparer. Aucun parcours n’est encore sélectionné automatiquement.';action('Sélectionner le parcours restauré dans R28P',selectRestored)
}
async function doRestore(signal){
 phase='RESTAURATION';retry=doRestore;const f=$('backupFile').files[0],pass=password(),resumeIncomplete=$('resume').checked;ck(prepared&&f,'FICHIER-ABSENT');clearPassword();info.textContent='Authentification et contrôle intégral avant restauration…';
 const r=await restoreJourneyBackup(store,f,pass,{explicit:true,resumeIncomplete,signal,progress});restored=r.meta;restoreNeedsMaps=true;priorPointer=localStorage.getItem(key);$('backupFile').value='';inputs([]);$('progress').textContent='';code('RESTAURATION-OK');
 info.textContent='GPX restauré : '+(r.meta.distanceM/1000).toFixed(2)+' km. '+(r.progress?'Dernier point confirmé : '+(r.progress.token.ordinal+1)+'. ':'Aucune progression sauvegardée. ')+'Position à reconfirmer et cartes à préparer. Aucun parcours n’est encore sélectionné automatiquement.';action('Sélectionner le parcours restauré dans R28P',selectRestored)
}
async function selectRestored(){
 phase='SELECTION';retry=selectRestored;ck(restored&&localStorage.getItem(key)===priorPointer,'SELECTION-MODIFIEE');const m=await store.meta(restored.id);ck(m?.status==='stored'&&m.tailDigest===restored.tailDigest,'RESTAURATION-ABSENTE');
 const existing=pointer();if(restoreNeedsMaps||existing?.id!==m.id)localStorage.setItem(key,JSON.stringify({schema:key,id:m.id,mapRevision:null}));inputs([]);code('SELECTION-OK');info.textContent='Parcours sélectionné sans suppression des autres. Ouvre R28P pour vérifier les cartes et préparer la session passive.';show('routeLink',true);action('Revenir au menu des sauvegardes',choose)
}
window.addEventListener('pagehide',()=>{abort?.abort();stopVolume();clearPassword();release()});run(start);
