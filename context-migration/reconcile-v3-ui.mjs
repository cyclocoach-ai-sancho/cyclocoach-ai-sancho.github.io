const $=id=>document.getElementById(id),go=$('go'),result=$('result'),after=$('after');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/context-migration/reconcile-v3.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let worker,timer,phase='BOOT';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg,r){
 clearTimeout(timer);worker?.terminate();worker=null;result.textContent='R22H3 · '+code;after.textContent=msg;
 if(r){$('facts').hidden=false;for(const k of ['activities','valid','stale','other','observed7'])$(k).textContent=r[k];$('availability').textContent=r.available+' / '+r.unavailable+' / '+r.unknown}
 action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{after.textContent='Copie la ligne du résultat par appui long.'}});
}
if(allowed){try{
 worker=new Worker('./reconcile-v3-worker.js');
 worker.onmessage=({data:r})=>{if(r.type==='progress'){phase=r.phase;result.textContent='Contrôle en cours…';return}if(r.type!=='result')return;if(r.status==='VERIFIED')finish('RAPPROCHEMENT-OK · NON-ACTIVE','Les données sont rapprochées en lecture seule. Les confirmations hors fenêtre ou à revoir ne sont pas utilisées.',r);else finish(r.status+' · NON-ACTIVE','Le diagnostic identifie le contrôle refusé. Les copies restent intactes.')};
 worker.onerror=()=>finish('WORKER-'+phase+' · NON-ACTIVE','Contrôle indisponible. Conserve les copies.');
 action('Interrompre',()=>finish('INTERROMPU · NON-ACTIVE','Aucune écriture demandée.'));
 timer=setTimeout(()=>finish('TIMEOUT · NON-ACTIVE','Contrôle interrompu. Conserve les copies.'),300000);
 worker.postMessage({type:'review'});
}catch{finish('WORKER-'+phase+' · NON-ACTIVE','Contrôle indisponible. Conserve les copies.')}}else{result.textContent='Adresse non autorisée.';action('Indisponible',null)}
