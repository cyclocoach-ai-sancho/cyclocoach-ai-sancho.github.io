import {listJourneyPage} from '../journey-list-v1.mjs';
import {resumableJourneyStore} from '../storage-resume-v1.mjs';
import {exportJourneyBackup,restoreJourneyBackup} from '../backup-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),ck=(x,m)=>{if(!x)throw Error(m)},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,store=resumableJourneyStore(),key='CCAI-R28P-current-v1';
let busy=false,abort=null,phase='CACHE',prepared=false,exportId=null,generated=null,url=null,restored=null,priorPointer=null,retry=null,backAllowed=false,cursor=null,restoreNeedsMaps=false;
function code(s){result.textContent='R28S · '+s+' · NON-ACTIVE'}
function show(id,on){$(id).hidden=!on}
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn?()=>run(fn):null}
function inputs(which){for(const id of ['choice','restoreFile','credentials','confirmation','catalogue'])show(id,which.includes(id))}
function clearPassword(){$('password').value='';$('confirm').value=''}
function release(){if(url)URL.revokeObjectURL(url);url=null;generated=null}
function back(on){backAllowed=on;show('back',on&&!busy)}
function pointer(){const text=localStorage.getItem(key);if(!text)return null;const p=JSON.parse(text);ck(p?.schema===key&&hex(p.id)&&(p.mapRevision===null||hex(p.mapRevision)),'SELECTION-LOCALE');return p}
async function run(fn){
 if(busy)return;busy=true;abort=new AbortController();go.disabled=true;show('cancel',true);show('back',false);
 try{await fn(abort.signal)}catch(e){clearPassword();code('REVIEW-'+phase);info.textContent='Opération non terminée : '+String(e.message).slice(0,180)+'. Les données existantes sont conservées.';action(phase==='CACHE'?'Reprendre le contrôle':'Réessayer',retry??start);backAllowed=prepared}
 finally{busy=false;abort=null;show('cancel',false);show('back',backAllowed)}
}
$('cancel').onclick=()=>abort?.abort();$('back').onclick=()=>{if(!busy&&prepared)choose()};
async function cacheProof(){const controller=navigator.serviceWorker?.controller;ck(controller?.scriptURL===script,'CONTROLEUR');const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);try{const r=await fetch(new URL('proof.json',scope),{cache:'no-store',credentials:'omit',redirect:'error',signal:ctl.signal});const p=await r.json();ck(r.ok&&r.headers.get('X-CycloCoach-Local')==='R28S'&&p.status==='OK'&&/^cyclocoach-long-r28s-v1-[a-f0-9]{16}$/.test(p.cacheName)&&p.count>0&&navigator.serviceWorker.controller===controller,'CACHE');return p}finally{clearTimeout(timer)}}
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
 await cacheProof();prepared=true;choose()
}
function choose(){
 ck(prepared,'CACHE');release();clearPassword();$('backupFile').value='';$('resume').checked=false;exportId=null;restored=null;priorPointer=null;phase='CHOIX';retry=selectMode;back(false);show('routeLink',false);inputs(['choice']);$('progress').textContent='';code('CACHE-OK');info.textContent='Choisis une opération. Les fichiers restent locaux.';action('Continuer',selectMode)
}
async function selectMode(){
 ck(prepared,'CACHE');const mode=$('mode').value;back(true);
 if(mode==='catalogue'){cursor=null;await showCatalogue();return}
 if(mode==='restore'){phase='RESTAURATION';retry=doRestore;inputs(['restoreFile','credentials']);code('RESTAURATION-PRETE');info.textContent='Choisis le fichier chiffré et son mot de passe. Une copie complète existante ne sera jamais écrasée.';action('Vérifier et restaurer',doRestore);return}
 phase='SELECTION';retry=selectMode;const p=pointer();ck(p,'AUCUN-PARCOURS-SELECTIONNE');const m=await store.meta(p.id);ck(m?.status==='stored','GPX-LOCAL-ABSENT');exportId=m.id;phase='EXPORT';retry=doExport;inputs(['credentials','confirmation']);code('EXPORT-PRET');info.textContent='Parcours sélectionné : '+(m.distanceM/1000).toFixed(2)+' km ; '+m.stageCount+' portion(s). Le GPX original et la dernière progression confirmée seront sauvegardés.';action('Créer la sauvegarde chiffrée',doExport)
}
async function showCatalogue(){
 phase='CATALOGUE';retry=showCatalogue;inputs(['catalogue']);const page=await listJourneyPage({after:cursor}),sel=$('journeyChoice');sel.replaceChildren();
 for(const m of page.items){const o=document.createElement('option');o.value=m.id;o.textContent=(m.distanceM/1000).toFixed(2)+' km · '+m.pointCount+' points · '+m.id.slice(0,12);sel.append(o)}
 if(page.next){const o=document.createElement('option');o.value='next';o.textContent='Afficher les parcours suivants';sel.append(o)}
 if(cursor){const o=document.createElement('option');o.value='first';o.textContent='Revenir au début de la liste';sel.append(o)}
 code('CATALOGUE-OK');info.textContent=page.items.length?'Sélectionne le parcours à préparer ou à sauvegarder. Aucune copie incomplète n’est proposée.':'Aucun parcours complet sur cette page.';action('Continuer avec ce choix',sel.options.length?async()=>{if(sel.value==='next'){cursor=page.next;await showCatalogue();return}if(sel.value==='first'){cursor=null;await showCatalogue();return}const m=await store.meta(sel.value);ck(m?.status==='stored','GPX-LOCAL-ABSENT');await store.original(m.id);restored=m;restoreNeedsMaps=false;priorPointer=localStorage.getItem(key);await selectRestored()}:null)
}
function password(confirm=false){const p=$('password').value;ck([...p].length>=12&&p.length<=256,'MOT-DE-PASSE');if(confirm)ck(p===$('confirm').value,'CONFIRMATION-MOT-DE-PASSE');return p}
function progress(done,total){$('progress').textContent='Traitement chiffré : '+Math.floor(100*done/total)+' %'}
async function doExport(signal){
 phase='EXPORT';retry=doExport;const pass=password(true);clearPassword();ck(prepared&&pointer()?.id===exportId,'SELECTION-MODIFIEE');
 info.textContent='Contrôle du GPX et chiffrement local…';generated=await exportJourneyBackup(store,exportId,pass,{explicit:true,signal,progress});
 inputs([]);$('progress').textContent='';code('EXPORT-PREPARE');info.textContent='Fichier chiffré prêt. Télécharge-le, puis conserve-le avec tes sauvegardes. CycloCoach AI ne peut pas vérifier sa présence dans ton Drive.';action('Télécharger la sauvegarde chiffrée',download)
}
function download(){
 phase='TELECHARGEMENT';retry=download;ck(generated,'FICHIER-ABSENT');if(!url)url=URL.createObjectURL(generated);
 const a=document.createElement('a');a.href=url;a.download='CycloCoach-voyage-'+exportId.slice(0,12)+'.ccal';document.body.append(a);a.click();a.remove();
 code('TELECHARGEMENT-DEMANDE');info.textContent='Téléchargement demandé au navigateur. Vérifie que le fichier est bien présent dans tes téléchargements, puis sauvegarde-le dans ton Drive.';action('Télécharger de nouveau',download)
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
window.addEventListener('pagehide',()=>{abort?.abort();clearPassword();release()});run(start);
