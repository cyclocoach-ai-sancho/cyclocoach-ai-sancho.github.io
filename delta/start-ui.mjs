const $=id=>document.getElementById(id),go=$('go'),result=$('result'),after=$('after');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/delta/start.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let w,timer;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code){clearTimeout(timer);w?.terminate();w=null;result.textContent='R22J · '+code+' · NON-ACTIVE';after.textContent='Aucune modification.';action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{after.textContent='Copie la ligne par appui long.'}})}
if(allowed){try{w=new Worker('./delta-start-worker.mjs',{type:'module'});action('Interrompre',()=>finish('INTERROMPU'));timer=setTimeout(()=>finish('TIMEOUT'),300000);w.onerror=()=>finish('WORKER');
 w.onmessage=({data:r})=>{if(r.type!=='result')return;if(r.status!=='OK'||!Number.isSafeInteger(r.count)||r.count<1||r.count>10000||!(/^[a-f0-9]{64}$/.test(r.proof))||!(/^[a-f0-9]{64}$/.test(r.base)))return finish('COPIE-REVIEW');
  clearTimeout(timer);w.terminate();w=null;result.textContent='Copie vérifiée.';after.textContent='Le diagnostic continue dans l’ancien espace.';
  action('Identifier les écarts dans l’ancien espace',()=>{location.href='https://sancho-svg.github.io/cyclocoach-test/migration-r22j/audit.html#'+r.count+'.'+r.proof+'.'+r.base});
 };w.postMessage({type:'start'})
}catch{finish('WORKER')}}else finish('LIEN-INVALIDE');
