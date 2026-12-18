const $=id=>document.getElementById(id),go=$('go'),result=$('result'),after=$('after');
let worker,timer;
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,message,r){
 clearTimeout(timer);worker?.terminate();worker=null;result.textContent='R22E · '+code;after.textContent=message;
 if(r){$('facts').hidden=false;$('activities').textContent=r.activities;$('fits').textContent=r.independentFITs;$('age').textContent=r.ageDays+' j';$('comparisons').textContent=r.comparisons;$('drift').textContent=r.drift}
 action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{after.textContent='Copie la ligne du résultat par appui long.'}});
}
if(allowed){try{
 worker=new Worker('./preview-worker.mjs',{type:'module'});
 worker.onmessage=({data:r})=>{if(r.type==='progress'){result.textContent='Relecture '+r.n+'/'+r.total;return}if(r.type==='result'){if(r.status==='PREVIEW')finish('CONTEXTE-OK · NON-ACTIVE','Historique relu sans écriture. Les données de forme actuelle et de récupération ne sont pas estimées.',r);else finish(r.status+' · NON-ACTIVE','Aperçu indisponible. Conserve la sauvegarde.')}};
 worker.onerror=()=>finish('REVIEW · NON-ACTIVE','Relecture indisponible. Conserve la sauvegarde.');
 action('Interrompre',()=>finish('INTERROMPU · NON-ACTIVE','Aucune écriture demandée.'));
 timer=setTimeout(()=>finish('TIMEOUT · NON-ACTIVE','Relecture interrompue. Conserve la sauvegarde.'),300000);
 worker.postMessage({type:'preview'});
}catch{finish('REVIEW · NON-ACTIVE','Relecture indisponible. Conserve la sauvegarde.')}}else{result.textContent='Environnement non autorisé.';action('Indisponible',null)}
