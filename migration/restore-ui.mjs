const go=document.getElementById('go'),file=document.getElementById('file'),result=document.getElementById('result'),after=document.getElementById('after');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let worker=null,timer,phase='inspect';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function line(code){result.textContent='R22D · '+code}
function finish(code,instruction){
 clearTimeout(timer);worker?.terminate();worker=null;file.value='';phase='done';line(code);after.textContent=instruction;
 action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{after.textContent='Copie la ligne du résultat par appui long.'}});
}
function unknown(){finish('ETAT-A-RECONTROLER','Rouvre cette page pour contrôler la copie. Ne supprime rien.')}
function cancel(){worker?.postMessage({type:'cancel'});action('Interruption demandée',null);after.textContent='Attends le résultat avant de fermer la page.'}
function limit(){clearTimeout(timer);timer=setTimeout(()=>{if(phase==='stage'){action('Attendre la vérification',null);after.textContent='Le contrôle prend plus de temps. Ne ferme pas la page. Si elle se ferme, rouvre-la pour vérifier l’état.'}else if(phase==='validate')finish('CONTROLE-INTERROMPU','Aucune écriture demandée. Conserve le fichier.');else unknown()},300000)}
function choose(){phase='choose';result.textContent='Prêt à contrôler une sauvegarde.';after.textContent='Choisis le fichier .ccbackup le plus récent, et conserve l’original.';action('Choisir une sauvegarde',()=>file.click())}
function reply({data:r}){
 if(r.type==='progress'&&phase==='validate'){result.textContent=(r.phase==='bytes'?'Vérification des originaux':'Relecture des activités')+' '+r.n+'/'+r.total;return}
 if(r.type==='inspect'&&phase==='inspect'){
  clearTimeout(timer);
  if(r.status==='ABSENT')choose();
  else if(r.status==='VERIFIED')finish('COPIE-VERIFIEE · NON-ACTIVEE','Activités vérifiées : '+r.activities+'. FIT indépendants : '+r.independentFITs+'. Conserve l’original.');
  else unknown();return;
 }
 if(r.type==='validated'&&phase==='validate'){
  clearTimeout(timer);if(r.status!=='VALIDATED'){finish(r.status+' · NON-ENREGISTREE','Aucune écriture demandée. Conserve l’original.');return}
  phase='ready';result.textContent='Sauvegarde valide.';after.textContent='Activités vérifiées : '+r.activities+'. FIT indépendants : '+r.independentFITs+'. Tu peux enregistrer la copie isolée sans modifier l’ancienne application.';
  action('Enregistrer la copie locale',()=>{phase='stage';result.textContent='Enregistrement et relecture…';after.textContent='Ne ferme pas cette page.';action('Interrompre',cancel);limit();worker.postMessage({type:'stage'})});return;
 }
 if(r.type==='staged'&&phase==='stage'){
  if(r.status==='STAGED'&&r.committed&&r.reopened)finish('COPIE-VERIFIEE · NON-ACTIVEE','Activités vérifiées : '+r.activities+'. FIT indépendants : '+r.independentFITs+'. Conserve l’original.');
  else if(r.status==='INTERRUPTED'&&!r.committed)finish('INTERROMPU · NON-ENREGISTREE','Aucune nouvelle copie enregistrée. Conserve l’original.');
  else unknown();
 }
}
file.onchange=()=>{const f=file.files?.[0];if(phase!=='choose'||!f)return;phase='validate';result.textContent='Contrôle en cours…';action('Interrompre',cancel);limit();worker.postMessage({type:'validate',file:f})};
if(allowed){try{worker=new Worker('./restore-worker.mjs',{type:'module'});worker.onmessage=reply;worker.onerror=unknown;limit();worker.postMessage({type:'inspect'})}catch{unknown()}}else{result.textContent='Adresse ou environnement non autorisé.';action('Indisponible',null)}
