const $=id=>document.getElementById(id),go=$('go'),result=$('result'),after=$('after');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/patch/review.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let worker,timer,phase='LOAD';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg,r){
 clearTimeout(timer);worker?.terminate();worker=null;result.textContent='R22L · '+code+' · NON-ACTIVE';after.textContent=msg;
 if(r){$('facts').hidden=false;for(const k of ['activities','valid','stale','other','observed7'])$(k).textContent=r[k];$('availability').textContent=r.available+' / '+r.unavailable+' / '+r.unknown;
 const a=r.legacy.availability,w=r.legacy.wellbeing;
 $('legacyAv').textContent=a? a.shared+' / '+a.legacyOnly+' / '+a.positiveVsUnavailable : 'Format à revoir';
 $('legacyWell').textContent=w? w.shared+' / '+w.legacyOnly+' / '+w.goals : 'Format à revoir';}
 action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{after.textContent='Copie la ligne du résultat par appui long.'}});
}
if(allowed){try{
 worker=new Worker('./review-l-worker.js');
 worker.onmessage=({data:r})=>{if(r.type==='progress'){phase=r.phase;return}if(r.type==='result'){if(r.status==='VERIFIED')finish('ENSEMBLE-OK · LEGACY-'+r.legacySettings+' · ECART-'+(r.legacy.availability?Number(r.legacy.availability.positiveVsUnavailable>0):'X'),'Contrôles réussis. Les déclarations modernes restent séparées des anciens réglages.',r);else finish(r.status,'Contrôle refusé. Ne rien réimporter ni supprimer.')}};
 worker.onerror=()=>finish('WORKER-'+phase,'Contrôle indisponible. Conserve les copies.');
 action('Interrompre',()=>finish('INTERROMPU','Aucune écriture demandée.'));
 timer=setTimeout(()=>finish('TIMEOUT','Contrôle interrompu. Conserve les copies.'),300000);
 worker.postMessage({type:'review'});
}catch{finish('WORKER-'+phase,'Contrôle indisponible. Conserve les copies.')}}else{result.textContent='Adresse non autorisée ou page contrôlée par un ancien cache.';action('Indisponible',null)}
