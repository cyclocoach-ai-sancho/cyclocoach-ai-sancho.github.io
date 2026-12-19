import {calendar,comparison} from './view.mjs';
import {narrative} from '../history-periods/view.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history-seasons/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}),dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long',timeStyle:'short'}),names={road:'Route',indoor:'Intérieur',virtual:'Virtuel'};
let data=null,selected=[],limit=12,sourceLimit=12,w=null,t=null;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg){clearTimeout(t);w?.terminate();w=null;result.textContent='R26A · '+code+' · NON-ACTIVE';info.textContent=msg;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function value(p,key){return key==='timer'?p.timerMs/3600000:key==='distance'?p.distance.total===null?null:p.distance.total/100000:p.ascent.total}
function renderBars(){
 const metric=$('metric').value,unit={distance:'km',ascent:'m',timer:'h'}[metric],max=Math.max(0,...selected.map(p=>value(p,metric)??0));
 $('bars').replaceChildren(...selected.slice(0,limit).map(p=>{const a=document.createElement('article'),h=document.createElement('div'),v=value(p,metric);h.className='head';h.append(el('span',p.label),el('strong',v===null?'—':n.format(v)+' '+unit));const bar=document.createElement('div'),fill=document.createElement('span');bar.className='bar';fill.style.width=(max>0&&v!==null?v/max*100:0)+'%';bar.append(fill);a.append(h,bar,el('p',p.count+' activité(s)'+(metric!=='timer'?' · '+p[metric].known+'/'+p.count+' renseignée(s)':'')));return a}));
 $('more').hidden=selected.length<=limit;if(!selected.length)$('bars').append(el('p','Aucune période dans cette sélection.'));
}
function detail(){
 const p=selected.find(p=>p.key===$('period').value);$('comparison').replaceChildren();$('referenceDates').replaceChildren();$('comparisonSources').hidden=true;if(!p){$('narrative').textContent='Aucun bilan.';$('source').replaceChildren();$('warning').textContent='';$('types').textContent='';$('moreSources').hidden=true;return}
 $('narrative').textContent=narrative(p,$('kind').value);
 const c=comparison(data,p,$('kind').value,$('unit').value);
 if(c.status!=='OBSERVE')$('comparison').append(el('p',c.reason));
 else {
  $('comparison').append(el('p',c.current.start+' au '+c.current.end+' contre '+c.reference.start+' au '+c.reference.end+' · '+c.days+' jours de chaque côté (aujourd’hui exclu).'));
  const specs=[['count','Activités',1,''],['timerMs','Durée',3600000,'h'],['distance','Distance',100000,'km'],['ascent','D+',1,'m']];
  for(const [k,label,scale,u] of specs){const x=c.changes[k];$('comparison').append(el('p',label+' : '+(x===null?'données incomplètes':(x.difference>0?'+':'')+n.format(x.difference/scale)+' '+u+(x.percent===null?' (ratio indisponible)':' · '+(x.percent>0?'+':'')+n.format(x.percent)+' %'))))}
  $('comparison').append(el('p','Écart des volumes archivés, pas une preuve de progression ou de régression. Complétude inconnue.'));
  $('comparisonSources').hidden=false;
  for(const [label,x] of [['Période retenue',c.current],['Référence antérieure',c.reference]]){$('referenceDates').append(el('h3',label),...x.rows.map(r=>el('p',dt.format(r.startMs)+' · '+names[r.kind]+' · '+n.format(r.timerMs/3600000)+' h · '+(r.distanceCm===null?'distance inconnue':n.format(r.distanceCm/100000)+' km')+' · '+(r.ascentMeters===null?'D+ inconnu':n.format(r.ascentMeters)+' m D+'))))}
 }
 $('warning').textContent=(p.ongoing?'Période en cours. ':'')+(p.edge?'Bord de l’historique disponible. ':'')+'Complétude des archives inconnue. Les valeurs manquantes ne sont pas estimées.';
 $('types').textContent=Object.entries(p.types).map(([k,v])=>names[k]+' : '+v).join(' · ');
 $('source').replaceChildren(...p.rows.slice().reverse().slice(0,sourceLimit).map(r=>{const a=document.createElement('article');a.append(el('strong',dt.format(r.startMs)+' · '+names[r.kind]),el('p',n.format(r.timerMs/3600000)+' h · '+(r.distanceCm===null?'distance inconnue':n.format(r.distanceCm/100000)+' km')+' · '+(r.ascentMeters===null?'D+ inconnu':n.format(r.ascentMeters)+' m D+')));return a}));
 $('moreSources').hidden=p.rows.length<=sourceLimit;
}
function render(){
 limit=sourceLimit=12;selected=calendar(data,{kind:$('kind').value,unit:$('unit').value,year:$('year').value}).reverse();
 $('period').replaceChildren(...selected.map(p=>Object.assign(el('option',p.label),{value:p.key})));renderBars();detail();
}
function show(v){data=v;if(v?.schema!=='R26A-calendar-v1'||v.activationAuthorized!==false)throw Error();const years=[...new Set(['month','season','year'].flatMap(unit=>calendar(v,{unit}).map(p=>String(p.year))))].sort().reverse();for(const y of years)$('year').append(el('option',y));for(const k of ['kind','unit','year'])$(k).onchange=render;$('metric').onchange=renderBars;$('period').onchange=()=>{sourceLimit=12;detail()};$('more').onclick=()=>{limit+=12;renderBars()};$('moreSources').onclick=()=>{sourceLimit+=12;detail()};render();$('view').hidden=false}
function load(){try{action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r.view);finish('SAISONS-OK','Calendrier et bilans concordants, sans inventer de progression.')}catch{$('view').hidden=true;finish('REVIEW-AFFICHAGE','Conserve les copies.')}}else finish('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.reason)?r.reason:'INCONNU'),'Conserve les copies.')};w.onerror=()=>finish('REVIEW-WORKER','Lecture indisponible.');t=setTimeout(()=>finish('TIMEOUT','Conserve les copies.'),300000);w.postMessage('read')}catch{finish('REVIEW-DEMARRAGE','Lecture indisponible.')}}
if(allowed)action('Ouvrir mes bilans saisonniers',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
