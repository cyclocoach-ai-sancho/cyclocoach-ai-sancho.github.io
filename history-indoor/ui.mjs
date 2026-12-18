import {select} from './view.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history-indoor/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}),fmt=(x,u)=>x===null?'Indisponible':n.format(x)+' '+u;
let data=null,w=null,t=null;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg){clearTimeout(t);w?.terminate();w=null;result.textContent='R23I · '+code+' · NON-ACTIVE';info.textContent=msg;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function render(){
 const g=select(data,$('mode').value),v=g.drift,max=Math.max(0,...g.power.map(p=>p.watts??0));
 $('coverage').textContent=g.filesWithPower+'/'+g.files+' séances avec puissance admissible · '+fmt(g.seconds/60,'min avec mesures valides')+' · '+fmt(g.longestRun/60,'min continues au maximum.');
 $('curve').replaceChildren(...g.power.map(p=>{const a=document.createElement('article'),h=document.createElement('div'),b=document.createElement('div'),f=document.createElement('span');h.className='head';h.append(el('span',p.seconds/60+' min'),el('strong',fmt(p.watts,'W')));b.className='bar';f.style.width=(max>0&&p.watts!==null?p.watts/max*100:0)+'%';b.append(f);a.append(h,b,el('p',p.files+' séance(s) admissible(s)'));return a}));
 $('counts').textContent=v.comparable+'/'+v.candidates+' fenêtres comparables · '+v.filesWithComparable+' séance(s) · '+v.powerRejected+' refus pour puissance trop variable, '+v.cadenceRejected+' pour cadence trop variable.';
 $('drift').textContent=v.available?'Dérive médiane : '+fmt(v.driftPercent,'%')+' · écart FC : '+fmt(v.hrDelta,'bpm')+' · puissance '+fmt(v.meanPower,'W')+' · cadence '+fmt(v.meanCadence,'rpm')+'.':'Moins de trois séances comparables : médiane indisponible.';
}
function show(v){data=v;$('total').textContent=v.indoorCount+' séances intérieures dans le catalogue. Les sorties virtuelles et routières ne sont pas incluses.';$('mode').onchange=render;render();$('view').hidden=false}
function load(){try{action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r.view);finish('INTERIEUR-OK','Puissance et dérive descriptives ; preuves insuffisantes signalées.')}catch{$('view').hidden=true;finish('REVIEW-AFFICHAGE','Conserve les copies.')}}else finish('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.reason)?r.reason:'INCONNU'),'Conserve les copies.')};w.onerror=()=>finish('REVIEW-WORKER','Lecture indisponible.');t=setTimeout(()=>finish('TIMEOUT','Conserve les copies.'),300000);w.postMessage('read')}catch{finish('REVIEW-DEMARRAGE','Lecture indisponible.')}}
if(allowed)action('Ouvrir les efforts intérieurs',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
