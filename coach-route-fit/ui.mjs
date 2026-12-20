import {run} from './view.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),scenario=$('scenario');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-route-fit/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const caution={SUSPENDRE:'Signal préoccupant — conseil sportif suspendu','REPORTER-REEXAMINER':'Intensité à reporter ou réexaminer',REEXAMINER:'Contexte à revoir', 'CONTEXTE-INSUFFISANT':'Contexte insuffisant','AUCUNE-ALERTE-DECLAREE':'Aucune alerte déclarée — aptitude non évaluée'};
const statuses={alternative:'Facteur défavorable simulé',incomplet:'Prévision incomplète',prudence:'Prudence simulée',aucun_seuil:'Aucun seuil pilote franchi — pas une garantie',INADMISSIBLE:'Parcours inadmissible — exclu'};
let w,t,current,stage='DEMARRAGE';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){serial++;clearTimeout(t);w?.terminate();w=null;$('view').hidden=true;result.textContent='R27I · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
const fmt=x=>x===null?'indisponible':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(x)+' km/h';
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
let serial=0;
async function showSimulation(){
 const id=++serial,v=await run(current.duration,current.speed,Date.now(),scenario.value);if(id!==serial)return;
 const r=v.refs,minutes=x=>x===null?'indisponible':Math.round(x/60000)+' min';
 $('references').textContent='Durée médiane basse observée : '+minutes(r.referenceDurationMs)+(r.referenceDate?' ('+r.referenceDate+')':'')+' ; vitesse observée : '+fmt(r.referenceSpeed)+(r.speedDate?' ('+r.speedDate+')':'')+'. '+(r.exampleMs===null?'Aucun exemple de durée retenu par le contexte.':'Exemple historique non actif : '+minutes(r.exampleMs)+'.');
 $('sim').textContent=v.comparisonAvailable?'Comparaison météo descriptive disponible entre les boucles fictives.':'Comparaison suspendue : météo incomplète, périmée ou défavorable, ou recherche insuffisante.';
 $('routes').replaceChildren(...v.chosen.map(r=>{const a=el('article','');a.append(el('strong','Boucle '+r.label),el('p',r.distanceKm.toFixed(2)+' km ; '+Math.round(r.durationMinutes)+' min estimées ; '+Math.round(r.elevationGain)+' m D+ fictifs'));if(r.weather)a.append(el('p',statuses[r.weather.statut]),el('p','Vent de face : '+r.weather.distancesVentKm.face.toFixed(2)+' km ; latéral : '+r.weather.distancesVentKm.lateral.toFixed(2)+' km'));return a}));
 $('excluded').textContent='Filtre routier : '+(v.graphExclusions['loose-surface-excluded']??0)+' voie en gravier exclue. Filtre objectif : '+v.rejected.map(r=>r.reason+' ('+(r.elevationGain===null?'inconnu':Math.round(r.elevationGain)+' m D+')+')').join(' ; ')+'.';
}
async function render(v){const active=w;if(v.duration?.activationAuthorized!==false||!caution[v.duration.planning?.cautionToday])throw Error();current=v;$('today').textContent=caution[v.duration.planning.cautionToday];await showSimulation();if(w!==active)return;$('view').hidden=false;clearTimeout(t);w?.terminate();w=null;result.textContent='R27I · OBJECTIFS-PARCOURS-OK · NON-ACTIVE';info.textContent='Références personnelles lues ; recherche et objectifs fictifs séparés.';copy()}
scenario.onchange=()=>showSimulation().catch(()=>stop('REVIEW-SIMULATION','Simulation indisponible.'));
let attempt=0;
function startWorker(){
 stage='DEMARRAGE';
 const active=new Worker('./worker.mjs',{type:'module'});w=active;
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
if(allowed)action('Vérifier les parcours et les objectifs',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
