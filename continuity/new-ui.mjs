const $=id=>document.getElementById(id),go=$('go'),result=$('result'),after=$('after');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/continuity/compare.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const token=location.hash.slice(1),m=/^([a-f0-9]{64})\.([01]{4}|REVIEW|ROOT-INTEGRITE|ROOT-CHANGED)$/.exec(token);
if(location.hash)history.replaceState(null,'',location.pathname);
let w,timer;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code){clearTimeout(timer);w?.terminate();w=null;result.textContent='R22I · '+code+' · NON-ACTIVE';after.textContent='Aucune modification demandée. Conserve les deux espaces.';action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{after.textContent='Copie la ligne par appui long.'}})}
if(allowed&&m){try{
 w=new Worker('./new-worker.mjs',{type:'module'});action('Interrompre',()=>finish('INTERROMPU'));timer=setTimeout(()=>finish('TIMEOUT'),300000);w.onerror=()=>finish('WORKER');
 w.onmessage=({data:r})=>{if(r.type==='result'&&['HIST-OK','HIST-ECART','REVIEW'].includes(r.status))finish(r.status+' · RACINE-'+m[2])};w.postMessage({type:'compare',proof:m[1]});
}catch{finish('WORKER')}}else finish('LIEN-INVALIDE');
