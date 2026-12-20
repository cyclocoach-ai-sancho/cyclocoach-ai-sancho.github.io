import {simulation} from './view.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),scenario=$('scenario');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-route-choice/r27h2.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const caution={SUSPENDRE:'Signal préoccupant — conseil sportif suspendu','REPORTER-REEXAMINER':'Intensité à reporter ou réexaminer',REEXAMINER:'Contexte à revoir', 'CONTEXTE-INSUFFISANT':'Contexte insuffisant','AUCUNE-ALERTE-DECLAREE':'Aucune alerte déclarée — aptitude non évaluée'};
const statuses={alternative:'Facteur défavorable simulé',incomplet:'Prévision incomplète',prudence:'Prudence simulée',aucun_seuil:'Aucun seuil pilote franchi — pas une garantie',INADMISSIBLE:'Parcours inadmissible — exclu'};
let w,t,current,stage='DEMARRAGE';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){serial++;clearTimeout(t);w?.terminate();w=null;$('view').hidden=true;result.textContent='R27H2 · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
const fmt=x=>x===null?'indisponible':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(x)+' km/h';
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
let serial=0;
async function showSimulation(){
 const id=++serial,v=await simulation(current,Date.now(),scenario.value);if(id!==serial)return;
 $('sim').textContent=v.comparisonAvailable?'Comparaison météo descriptive disponible entre les deux boucles candidates. Aucun choix automatique.':'Comparaison suspendue : météo incomplète, périmée ou défavorable, ou nombre insuffisant de boucles.';
 $('routes').replaceChildren(...v.routes.map(r=>{const a=el('article','');a.append(el('strong','Boucle '+r.label),el('p',r.eligible?'Candidate cartographique fictive — non autorisée en navigation':r.reason));if(r.eligible){a.append(el('p',r.distanceKm.toFixed(2)+' km fictifs ; dénivelé '+(r.elevationGain===null?'inconnu':r.elevationGain+' m')));if(r.weather){a.append(el('p',statuses[r.weather.statut]),el('p','Vent de face : '+r.weather.distancesVentKm.face.toFixed(2)+' km ; latéral : '+r.weather.distancesVentKm.lateral.toFixed(2)+' km'),el('p','Rafales : '+fmt(r.weather.rafalesMax)))}}return a}));
}
async function render(v){const active=w;if(v.activationAuthorized!==false||!caution[v.planning?.cautionToday])throw Error();current=v;$('today').textContent=caution[v.planning.cautionToday];await showSimulation();if(w!==active)return;$('view').hidden=false;clearTimeout(t);w?.terminate();w=null;result.textContent='R27H2 · CHOIX-PARCOURS-OK · NON-ACTIVE';info.textContent='Filtrage cartographique local vérifié ; météo fictive uniquement.';copy()}
scenario.onchange=()=>showSimulation().catch(()=>stop('REVIEW-SIMULATION','Simulation indisponible.'));
let attempt=0;
function startWorker(){
 stage='DEMARRAGE';
 const active=new Worker('./worker-r27h2.mjs',{type:'module'});w=active;
 active.onmessage=({data:r})=>{if(w!==active)return;try{
  if(r.progress){stage=r.stage;info.textContent=(attempt?'Deuxième tentative — ':'')+r.progress;return}
  if(r.status==='OK'){render(r.view).catch(()=>stop('REVIEW-AFFICHAGE','Conserve les copies.'));return}
  if(r.retryable===true&&attempt===0){attempt++;active.terminate();w=null;info.textContent='Module indisponible : nouvelle tentative automatique…';startWorker();return}
  stop('REVIEW-'+r.reason,'Vérification arrêtée ; aucune écriture. Transmets uniquement le résultat.');
 }catch{stop('REVIEW-AFFICHAGE','Conserve les copies.')}};
 active.onerror=()=>{if(w===active)stop('REVIEW-WORKER-'+stage,'Lecture indisponible.')};
 active.onmessageerror=()=>{if(w===active)stop('REVIEW-TRANSFERT','Lecture indisponible.')};
 active.postMessage('read');
}
function load(){try{attempt=0;action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000);startWorker()}catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Vérifier le choix des parcours',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
