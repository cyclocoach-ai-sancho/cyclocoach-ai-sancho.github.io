import {select} from './view.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history-exposure/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}),fmt=(x,u)=>x===null?'Indisponible':n.format(x)+' '+u;
let data=null,w=null,t=null;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg){clearTimeout(t);w?.terminate();w=null;result.textContent='R23H · '+code+' · NON-ACTIVE';info.textContent=msg;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function card(key,p,max,weekly){
 const names={recent:'7 derniers jours archivés',prior:'21 jours précédents',older:'14 jours antérieurs',long:'42 jours archivés'},a=document.createElement('article');
 a.append(el('h3',names[key]),el('p',data.periods[key].join(' → ')+' · '+p.files+' activité(s)'));
 if(weekly){const bar=document.createElement('div'),fill=document.createElement('span');bar.className='bar';fill.style.width=(max>0?p.declaredMinutesPerWeek/max*100:0)+'%';bar.append(fill);a.append(el('strong',fmt(p.declaredMinutesPerWeek,'min/semaine déclarées')),bar)}
 a.append(el('p','Chronomètre déclaré : '+fmt(p.declaredMinutes,'min')),el('p','Minutes cardiaques qualifiées : '+fmt(p.qualifiedMinutes,'min')+' · couverture '+fmt(p.coveragePercent,'%')),el('p','Indice descriptif : '+fmt(p.equivalentMinutes,'min équiv.')+' · réserve moyenne '+fmt(p.meanReservePercent,'%')));
 return a;
}
function render(){
 const g=select(data,$('kind').value,$('mode').value),keys=['recent','prior','older'],max=Math.max(...keys.map(k=>g[k].declaredMinutesPerWeek));
 $('periods').replaceChildren(...keys.map(k=>card(k,g[k],max,true)));$('windows').replaceChildren(...['recent','long'].map(k=>card(k,g[k],0,false)));
 $('delta').textContent=(g.recent.files&&g.prior.files?'Écart de volume déclaré : '+(g.volumeDeltaPerWeek>0?'+':'')+fmt(g.volumeDeltaPerWeek,'min/semaine')+(g.relativeVolumePercent===null?'':' ('+(g.relativeVolumePercent>0?'+':'')+fmt(g.relativeVolumePercent,'%')+')')+'. ':'Comparaison de volume non concluante : une des périodes ne contient aucune activité archivée. ')+(g.coverageComparable?'Couvertures cardiaques comparables selon les seuils du banc (≥80 %, écart ≤10 points).':'Couverture cardiaque insuffisante ou différente ; ne pas conclure à une variation de forme.');
}
function show(v){data=v;$('anchor').textContent='Dernière activité : '+v.anchor+' UTC · '+v.activityCount+' activités dans le catalogue.';$('age').textContent='Décalage avec la consultation : '+v.ageDays+' jour(s). '+(v.ageDays?'Ce bilan n’indique pas ton état actuel.':'Même jour calendaire ; état physiologique actuel non estimé.');$('kind').onchange=$('mode').onchange=render;render();$('view').hidden=false}
function load(){try{action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r.view);finish('EXPOSITION-OK','Périodes et couverture comparées sans extrapolation.')}catch{$('view').hidden=true;finish('REVIEW-AFFICHAGE','Conserve les copies.')}}else finish('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.reason)?r.reason:'INCONNU'),'Conserve les copies.')};w.onerror=()=>finish('REVIEW-WORKER','Lecture indisponible.');t=setTimeout(()=>finish('TIMEOUT','Conserve les copies.'),300000);w.postMessage('read')}catch{finish('REVIEW-DEMARRAGE','Lecture indisponible.')}}
if(allowed)action('Ouvrir l’évolution',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
