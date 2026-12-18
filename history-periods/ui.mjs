import {periods,narrative} from './view.mjs';
import {parisMonth} from '../history/view.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history-periods/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}),dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long',timeStyle:'short'}),names={road:'Route',indoor:'Intérieur',virtual:'Virtuel'};
let data=null,selected=[],limit=12,sourceLimit=12,w=null,t=null;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg){clearTimeout(t);w?.terminate();w=null;result.textContent='R23G · '+code+' · NON-ACTIVE';info.textContent=msg;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function value(p,key){return key==='timer'?p.timerMs/3600000:key==='distance'?p.distance.total===null?null:p.distance.total/100000:p.ascent.total}
function renderBars(){
 const metric=$('metric').value,unit={distance:'km',ascent:'m',timer:'h'}[metric],max=Math.max(0,...selected.map(p=>value(p,metric)??0));
 $('bars').replaceChildren(...selected.slice(0,limit).map(p=>{const a=document.createElement('article'),h=document.createElement('div'),v=value(p,metric);h.className='head';h.append(el('span',p.key),el('strong',v===null?'—':n.format(v)+' '+unit));const bar=document.createElement('div'),fill=document.createElement('span');bar.className='bar';fill.style.width=(max>0&&v!==null?v/max*100:0)+'%';bar.append(fill);a.append(h,bar,el('p',p.count+' activité(s)'+(metric!=='timer'?' · '+p[metric].known+'/'+p.count+' renseignée(s)':'')));return a}));
 $('more').hidden=selected.length<=limit;if(!selected.length)$('bars').append(el('p','Aucune période dans cette sélection.'));
}
function detail(){
 const p=selected.find(p=>p.key===$('period').value);if(!p){$('narrative').textContent='Aucun bilan.';$('source').replaceChildren();$('warning').textContent='';$('types').textContent='';$('moreSources').hidden=true;return}
 $('narrative').textContent=narrative(p,$('kind').value);
 $('warning').textContent=(p.ongoing?'Période en cours. ':'')+(p.boundary?'Bord de l’historique disponible. ':'')+'Complétude des archives inconnue. Les valeurs manquantes ne sont pas estimées.';
 $('types').textContent=Object.entries(p.types).map(([k,v])=>names[k]+' : '+v).join(' · ');
 $('source').replaceChildren(...p.rows.slice().reverse().slice(0,sourceLimit).map(r=>{const a=document.createElement('article');a.append(el('strong',dt.format(r.startMs)+' · '+names[r.kind]),el('p',n.format(r.timerMs/3600000)+' h · '+(r.distanceCm===null?'distance inconnue':n.format(r.distanceCm/100000)+' km')+' · '+(r.ascentMeters===null?'D+ inconnu':n.format(r.ascentMeters)+' m D+')));return a}));
 $('moreSources').hidden=p.rows.length<=sourceLimit;
}
function render(){
 limit=sourceLimit=12;selected=periods(data,{kind:$('kind').value,unit:$('unit').value,year:$('year').value,today:parisMonth(Date.now())}).reverse();
 $('period').replaceChildren(...selected.map(p=>el('option',p.key)));renderBars();detail();
}
function show(v){data=v;const years=[...new Set(v.rows.map(r=>parisMonth(r.startMs).slice(0,4)))].reverse();for(const y of years)$('year').append(el('option',y));for(const k of ['kind','unit','year'])$(k).onchange=render;$('metric').onchange=renderBars;$('period').onchange=()=>{sourceLimit=12;detail()};$('more').onclick=()=>{limit+=12;renderBars()};$('moreSources').onclick=()=>{sourceLimit+=12;detail()};render();$('view').hidden=false}
function load(){try{action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r.view);finish('BILANS-OK','Bilans calculés depuis chaque session FIT principale.')}catch{$('view').hidden=true;finish('REVIEW-AFFICHAGE','Conserve les copies.')}}else finish('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.reason)?r.reason:'INCONNU'),'Conserve les copies.')};w.onerror=()=>finish('REVIEW-WORKER','Lecture indisponible.');t=setTimeout(()=>finish('TIMEOUT','Conserve les copies.'),300000);w.postMessage('read')}catch{finish('REVIEW-DEMARRAGE','Lecture indisponible.')}}
if(allowed)action('Ouvrir les bilans',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
