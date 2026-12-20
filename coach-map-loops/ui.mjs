const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-map-loops/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let w,t,attempt=0,stage='DEMARRAGE';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;result.textContent='R27O · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
const km=x=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(x)+' km';
function render(r){const v=r.view;if(v.activationAuthorized!==false||v.routingAuthorized!==false||v.actualDepartureKnown!==false)throw Error();
 $('inventory').textContent=r.nodes+' nœuds, '+r.arcs+' arcs orientés. '+v.coreNodes+' nœuds après retrait des branches sans boucle ; '+v.components+' groupes.';
 const lines=[v.checked+' cycles topologiques examinés, '+v.directedCycles+' compatibles avec les sens de circulation ; '+v.inRange+' de 5 à 100 km.',v.longest?'Plus longue boucle trouvée : '+km(v.longest.distanceKm)+'.':'Aucune boucle trouvée.',...v.examples.map((e,i)=>'Exemple '+(i+1)+' : '+km(e.distanceKm)+' ; '+e.edges+' arcs ; D+ '+(e.elevationGain===null?'inconnu':e.elevationGain+' m')+'.'),v.limited?'Budget atteint ; résultats partiels.':'Budget respecté ; recherche non exhaustive.'];
 $('history').replaceChildren(...lines.map(s=>{const p=document.createElement('p');p.textContent=s;return p}));$('view').hidden=false;
 stop('BOUCLES-OK','Diagnostic terminé ; aucune écriture.');
}
function start(){try{const active=new Worker('./worker.mjs',{type:'module'});w=active;active.onmessage=({data:r})=>{if(w!==active)return;try{if(r.progress){stage=r.stage;info.textContent=r.progress;return}if(r.status==='OK'){render(r);return}if(r.status==='ABSENT'){stop('CARTE-ABSENTE','Carte locale absente ; conserve tes copies.');return}if(r.retryable&&!attempt++){active.terminate();start();return}stop('REVIEW-'+r.reason,'Conserve les copies.')}catch{stop('REVIEW-AFFICHAGE','Conserve les copies.')}};active.onerror=()=>stop('REVIEW-WORKER-'+stage,'Lecture indisponible.');active.onmessageerror=()=>stop('REVIEW-TRANSFERT','Lecture indisponible.');active.postMessage({type:'read'})}catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Vérifier les boucles réelles',()=>{t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000);action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));start()});else info.textContent='Adresse non autorisée ou cache actif.';
