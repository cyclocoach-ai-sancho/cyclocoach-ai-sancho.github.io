import {filterRows,parisMonth} from './view.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const fmtDate=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long',timeStyle:'short'});
const fmtKm=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
const names={road:'Route',indoor:'Intérieur',virtual:'Virtuel'},src={cyclocoach:'Archive CycloCoach',coros:'FIT COROS'};
const pad=x=>String(x).padStart(2,'0'),duration=ms=>{const s=Math.floor(ms/1000);return Math.floor(s/3600)+' h '+pad(Math.floor(s/60)%60)+' min '+pad(s%60)+' s'};
let worker=null,timer=null,data=null,page=0;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg){clearTimeout(timer);worker?.terminate();worker=null;result.textContent='R23B · '+code+' · NON-ACTIVE';info.textContent=msg;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne du résultat par appui long.'}})}
function textEl(tag,value){const e=document.createElement(tag);e.textContent=value;return e}
function render(){
 const rows=filterRows(data,{kind:$('kind').value,month:$('month').value}),pages=Math.max(1,Math.ceil(rows.length/12));page=Math.min(page,pages-1);
 $('matches').textContent=rows.length+' activité(s) · page '+(page+1)+'/'+pages;$('list').replaceChildren();
 for(const r of rows.slice(page*12,page*12+12)){
  const a=document.createElement('article');
  a.append(textEl('h3',names[r.kind]+' · '+fmtDate.format(r.startMs)),textEl('p',(r.distanceCm===null?'Distance indisponible':fmtKm.format(r.distanceCm/100000)+' km')+' · Chronomètre '+duration(r.timerMs)));
  const p=textEl('p',src[r.primary]+(r.alternate?' · '+(r.proof==='binary'?'copie COROS identique':'variante COROS rapprochée'):'')+' · écoulé '+duration(r.elapsedMs));p.className='muted';a.append(p);$('list').append(a);
 }
 if(!rows.length)$('list').append(textEl('p','Aucune activité pour ce filtre.'));
 $('prev').disabled=page===0;$('next').disabled=page>=pages-1;
}
function show(v){data=v;$('total').textContent=v.rows.length;for(const k of Object.keys(v.counts))$(k).textContent=v.counts[k];
 const months=[...new Set(v.rows.map(r=>parisMonth(r.startMs)))];for(const m of months){const o=textEl('option',m);o.value=m;$('month').append(o)}
 $('kind').onchange=$('month').onchange=()=>{page=0;render()};$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
 $('view').hidden=false;render();
}
function load(){try{
 action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification et ouverture…';
 worker=new Worker('./worker.mjs',{type:'module'});worker.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress==='CATALOGUE'?'Relecture du catalogue…':'Vérification du complément…';return}
 if(r.status==='OK'){try{show(r.view);finish('HISTORIQUE-OK','Historique vérifié et affiché. Tu peux consulter les activités et filtres.')}catch{ $('view').hidden=true;finish('REVIEW','Affichage interrompu. Ne rien réimporter.')}}else finish('REVIEW','Copies indisponibles ou incohérentes. Ne rien effacer ni réimporter.')};
 worker.onerror=()=>finish('REVIEW','Lecture indisponible. Recharge la page.');timer=setTimeout(()=>finish('TIMEOUT','Lecture interrompue. Conserve les copies.'),300000);worker.postMessage('read')
 }catch{finish('REVIEW','Lecture indisponible.')}}
if(allowed)action('Ouvrir mon historique',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
