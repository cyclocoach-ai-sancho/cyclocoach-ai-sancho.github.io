import {reviewWeather,simulation} from './view.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),scenario=$('scenario');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-weather-context/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const caution={SUSPENDRE:'Signal préoccupant — conseil sportif suspendu','REPORTER-REEXAMINER':'Intensité à reporter ou réexaminer',REEXAMINER:'Contexte à revoir', 'CONTEXTE-INSUFFISANT':'Contexte insuffisant','AUCUNE-ALERTE-DECLAREE':'Aucune alerte déclarée — aptitude non évaluée'};
const statuses={alternative:'Facteur défavorable simulé',incomplet:'Prévision incomplète',prudence:'Prudence simulée',aucun_seuil:'Aucun seuil pilote franchi — pas une garantie',INADMISSIBLE:'Parcours inadmissible — exclu'};
let w,t,current,stage='DEMARRAGE';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;$('view').hidden=true;result.textContent='R27E · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
const fmt=x=>x===null?'indisponible':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(x)+' km/h';
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function showSimulation(){
 const now=Date.now(),opt={missing:scenario.value==='missing',stale:scenario.value==='stale',danger:scenario.value==='danger',excludeB:scenario.value==='excluded'},f=simulation(now,opt),v=reviewWeather(current,f.candidates,f.packet,now);
 $('sim').textContent=v.weatherStatus==='SIMULATION-PERIMEE'?'Simulation périmée — aucun résultat de vent utilisé.':'Données exclusivement simulées ; le contexte du cycliste reste inchangé.';
 $('routes').replaceChildren(...v.routes.map(r=>{const a=el('article','');a.append(el('strong','Axe '+r.label),el('p',statuses[r.status]));if(r.weather){const h=r.weather.composanteFaceMoyenne;a.append(el('p',h===null?'Vent relatif indisponible':h>0?'Vent de face : '+fmt(h):h<0?'Vent de dos : '+fmt(-h):'Composante longitudinale nulle'),el('p','Vent latéral : '+fmt(r.weather.composanteLateraleMoyenne)),el('p','Couverture du vent : '+Math.round(r.weather.couvertureVent*100)+' %'))}return a}));
}
function render(v){const base=reviewWeather(v,[],null,Date.now());if(base.activationAuthorized!==false||base.networkUsed!==false||!caution[base.cautionToday])throw Error();current=v;$('today').textContent=caution[base.cautionToday];$('weather').textContent='Météo réelle non consultée.';showSimulation();$('view').hidden=false;clearTimeout(t);w?.terminate();w=null;result.textContent='R27E · METEO-CONTEXTE-OK · NON-ACTIVE';info.textContent='Contexte local vérifié ; exemple fictif séparé.';copy()}
scenario.onchange=()=>{try{showSimulation()}catch{stop('REVIEW-SIMULATION','Simulation indisponible.')}};
function load(){try{action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';w=new Worker('../coach-duration-evidence/worker.mjs',{type:'module'});w.onmessage=({data:r})=>{try{if(r.progress){stage=r.stage;info.textContent=r.progress;return}if(r.status==='OK'){render(r.view);return}stop('REVIEW-'+r.reason,'Conserve les copies.')}catch{stop('REVIEW-AFFICHAGE','Conserve les copies.')}};w.onerror=()=>stop('REVIEW-WORKER-'+stage,'Lecture indisponible.');w.onmessageerror=()=>stop('REVIEW-TRANSFERT','Lecture indisponible.');t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000);w.postMessage('read')}catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir mon contexte météo',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
