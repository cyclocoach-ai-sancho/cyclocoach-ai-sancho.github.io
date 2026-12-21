import {inspectRestoreBudget,restoreBudgetMessage} from '../backup-budget-v1.mjs';
import {createEncryptedIntake} from '../picker-intake-v1.mjs';
import {restoreSelectedOriginVolumes} from '../selected-restore-readable-v1.mjs';
import {verify,cacheName,urls} from './cache.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),files=$('files'),reset=$('reset'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href;
const ck=(b,m)=>{if(!b)throw Error(m)};
let ready=false,busy=false,action=null,intake=null,task=null,phase='CACHE',finished=false;
function status(s,title,info){phase=s;$('result').textContent='R31G2 · '+s+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info}
function controls(){
 const selectable=ready&&!finished&&!!intake;
 $('selection').hidden=!selectable;$('secret').hidden=!selectable||!intake?.summary().count;
 files.disabled=busy||!selectable;$('password').disabled=busy;$('confirmed').disabled=busy;reset.hidden=!selectable;reset.disabled=busy;stop.disabled=!busy;
 go.disabled=busy||!action||selectable&&!intake.summary().count;
}
function main(label,fn){go.textContent=label;action=fn;controls()}
function count(){const r=intake?.summary();$('count').textContent=(r?.count??0)+' fichier(s) reçu(s) et relu(s) localement · '+((r?.bytes??0)/1048576).toFixed(1)+' Mio'}
async function refreshBudget(){
 const bytes=intake?.summary().bytes??0,box=$('budget');box.hidden=!bytes;box.textContent='';
 if(bytes){try{box.textContent=restoreBudgetMessage(await inspectRestoreBudget(bytes))}catch{box.textContent='Diagnostic de stockage indisponible. Aucune garantie d’espace.'}}
}
function clearSecret(){$('password').value='';$('confirmed').checked=false}
function code(e){return String(e?.message??'ERREUR').slice(0,100)}
async function run(fn){
 if(busy||!fn)return;busy=true;task=new AbortController();controls();
 try{await fn(task.signal)}catch(e){clearSecret();status('REVIEW','Opération non terminée','Phase '+phase+' : '+(task.signal.aborted?'INTERROMPU':code(e))+'. Aucun remplacement des données en service.');if(!ready)main('Préparer les ressources hors connexion',prepare);else if(!intake){ready=false;main('Réessayer la préparation',prepare)}else main('Vérifier et restaurer la copie',restore)}
 finally{busy=false;task=null;controls()}
}
go.onclick=()=>run(action);stop.onclick=()=>task?.abort();
async function proof(signal){
 // Direct exact local cache verification: no synthetic fetch(proof.json) after Android file selection.
 ck(!signal?.aborted&&navigator.serviceWorker?.controller?.scriptURL===script,'CONTROLEUR');
 let ok;try{ok=await verify()}catch(e){throw Error('CACHE-LECTURE',{cause:e})}
 ck(ok&&/^cyclocoach-origin-r31g2-v1-[a-f0-9]{16}$/.test(cacheName)&&urls.size>0&&!signal?.aborted&&navigator.serviceWorker?.controller?.scriptURL===script,'CACHE-INTEGRITE');
 return {count:urls.size};
}
async function repair(signal){
 const worker=navigator.serviceWorker.controller;ck(worker?.scriptURL===script,'CONTROLEUR');const ch=new MessageChannel();
 try{await new Promise((ok,no)=>{
  const finish=(fn,v)=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);fn(v)},cancel=()=>finish(no,Error('INTERROMPU')),timer=setTimeout(()=>finish(no,Error('DELAI-CACHE')),60000);
  if(signal.aborted){cancel();return}signal.addEventListener('abort',cancel,{once:true});ch.port1.onmessage=e=>e.data?.ok===true?finish(ok):finish(no,Error('CACHE-REPARATION'));
  worker.postMessage({type:'R31G2-REPAIR'},[ch.port2])
 })}finally{ch.port1.close()}
}
async function prepare(signal){
 status('CACHE','Préparation','Vérification des ressources publiques. Ne sélectionne pas encore de fichier.');
 if(navigator.serviceWorker?.controller?.scriptURL!==script){
  ck(navigator.onLine&&navigator.serviceWorker&&isSecureContext&&window.top===window.self,'RESEAU-OU-CONTEXTE');
  const previous=await navigator.serviceWorker.getRegistration(scope.href);ck(!previous||previous.scope===scope.href&&[previous.active,previous.installing,previous.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
  const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
  while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){ck(!signal.aborted&&Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 }
 let p;try{p=await proof(signal)}catch{ck(!signal.aborted,'INTERROMPU');await repair(signal);p=await proof(signal)}
 status('ESPACE-PRIVE','Préparation du stockage','Création d’une réception temporaire de fichiers chiffrés.');
 intake=await createEncryptedIntake({explicit:true});ready=true;selection(p.count+' ressources locales vérifiées. Sélectionne les fichiers téléchargés.');
}
function selection(message){status('SELECTION','Sélectionner les fichiers',message);count();main('Vérifier et restaurer la copie',restore)}
files.onchange=()=>{
 const chosen=[...files.files];if(!chosen.length||!intake||busy)return;
 // The first external arrayBuffer() is invoked synchronously from this file-input callback.
 run(async signal=>{
  clearSecret();status('RECEPTION','Réception des volumes','Copie locale immédiate des fichiers chiffrés.');let refused=[],duplicates=0;
  for(let i=0;i<chosen.length;i++){
   if(signal.aborted)break;$('progress').textContent='Réception '+(i+1)+' / '+chosen.length;
   try{const r=await intake.add(chosen[i],{signal});if(r.duplicate)duplicates++}catch(e){refused.push((i+1)+' : '+code(e));if(intake.summary().cleanupRequired)break}
   count();
  }
  files.value='';$('progress').textContent='';await refreshBudget();selection((signal.aborted?'Réception interrompue. ': '')+(refused.length?'Fichier(s) refusé(s) dans cette sélection : '+refused.join(' ; ')+'. Ajoute les fichiers manquants de nouveau, éventuellement un par un. ':'Réception terminée. ')+(duplicates?duplicates+' doublon(s) identique(s) ignoré(s). ':'')+'Lorsque le jeu est complet, confirme la copie et saisis la phrase secrète.');
 });
};
reset.onclick=()=>run(async()=>{
 clearSecret();status('NETTOYAGE','Effacement ciblé','Supprime seulement les copies chiffrées temporaires de cette sélection.');
 await intake.close();intake=null;intake=await createEncryptedIntake({explicit:true});await refreshBudget();selection('Sélection temporaire effacée. Les fichiers d’origine sont inchangés.');
});
async function restore(signal){
 const password=$('password').value,confirmed=$('confirmed').checked;clearSecret();ck([...password].length>=12&&password.length<=256&&confirmed,'PHRASE-OU-CONFIRMATION');
 status('CACHE-RELECTURE','Vérification locale','Vérification du cache avant le déchiffrement.');await proof(signal);
 status('RECEPTION-RELECTURE','Relecture locale','Relire les fichiers chiffrés temporaires, sans réutiliser les autorisations du sélecteur Android.');const stable=await intake.files({signal});
 status('RESTAURATION','Restauration isolée','Authentification complète, copie isolée et relecture après suppression du stockage clair temporaire.');
 const r=await restoreSelectedOriginVolumes(stable,password,{explicit:true,isolatedConfirmed:true,signal,progress:(n,t,k)=>{$('progress').textContent=(k??'Vérification')+' : '+n+' / '+t}});
 ck(r.candidateCreated&&r.verifiedAfterTemporaryRemoval&&r.liveRestorePerformed===false,'RESTAURATION-PREUVE');
 status('NETTOYAGE','Nettoyage','La copie isolée a été vérifiée. Retrait des volumes chiffrés temporaires.');const clean=await intake.close();ck(clean.temporaryEncryptedFilesRemoved,'NETTOYAGE');
 intake=null;finished=true;$('progress').textContent='';status('RESTAURATION-ISOLEE-OK','Copie isolée vérifiée',r.format.replace('CCAI-origin-snapshot-','').toUpperCase()+' : '+r.rows+' enregistrements et '+r.databases+' base(s) relus après nettoyage. Aucune donnée actuelle n’a été remplacée. Copie non opérationnelle ; en navigation privée elle est temporaire.');main('Terminé',null);
}
window.addEventListener('pagehide',()=>{task?.abort();clearSecret()});
status('CACHE-A-PREPARER','Préparation hors connexion','Prépare les ressources une fois en ligne. Aucun fichier personnel n’est lu à cette étape.');main('Préparer les ressources hors connexion',prepare);
