import {selection} from './view.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history-comparisons-r23f2/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const nf=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});let w=null,t=null,data=null,limitC=12,limitP=12;
const fmt=(v,u,delta=false)=>v===null?'—':(delta&&v>0?'+':'')+nf.format(v)+' '+u;
function node(tag,text){const e=document.createElement(tag);e.textContent=text;return e}
function line(label,value){const d=document.createElement('div');d.className='line';d.append(node('span',label),node('span',value));return d}
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg){clearTimeout(t);w?.terminate();w=null;result.textContent='R23F2 · '+code+' · NON-ACTIVE';info.textContent=msg;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
const status={'positive-descriptive':'Écart positif répétable au retrait d’une date','negative-descriptive':'Écart négatif répétable au retrait d’une date','within-pilot-margin':'Dans la marge du banc','unstable-or-small':'Faible ou instable'};
function cell(g){return g.gradeCell===null?'':' · '+nf.format(g.gradeCell)+'–<'+nf.format(g.gradeCell+.5)+' % / '+g.heartCell+'–<'+(g.heartCell+5)+' bpm'}
function render(){
 const r=selection(data,{mode:$('mode').value,slope:$('slope').value,detail:$('detail').value});
 $('cohortCount').textContent=r.cohorts.length+' groupe(s) affichable(s) sur '+r.cohortCandidates+' observé(s)';
 $('pairCount').textContent=r.pairs.length+' comparaison(s) répétée(s) sur '+r.pairCandidates+' candidate(s)';
 $('cohorts').replaceChildren(...r.cohorts.slice(0,limitC).map(g=>{const a=document.createElement('article');a.append(node('h3',g.cadence+' rpm'+cell(g)),node('p',g.dates+' dates · '+nf.format(g.seconds)+' s qualifiées'),line('Vitesse',fmt(g.speed,'km/h')),line('VAM',fmt(g.vam,'m/h')),line('FC',fmt(g.heart,'bpm')),line('VAM/FC',fmt(g.ratio,'m/h/bpm')));return a}));
 $('pairs').replaceChildren(...r.pairs.slice(0,limitP).map(g=>{const a=document.createElement('article');a.append(node('h3',g.lower+' → '+g.higher+' rpm'+cell(g)),node('p',g.dates+' dates · '+g.rides+' passages de comparaison'),line('Écart vitesse',fmt(g.speedDelta,'km/h',true)),line('Écart VAM',fmt(g.vamDelta,'m/h',true)),line('Écart FC',fmt(g.heartDelta,'bpm',true)),line('Écart VAM/FC',fmt(g.ratioDelta,'m/h/bpm',true)),node('p','Sensibilité vitesse : '+(g.speedSensitivity?status[g.speedSensitivity.status]:'insuffisante')+(g.vamSensitivity?' · VAM : '+status[g.vamSensitivity.status]:'')));return a}));
 if(!r.cohorts.length)$('cohorts').append(node('p','Données répétées insuffisantes pour cette sélection.'));
 if(!r.pairs.length)$('pairs').append(node('p','Aucune comparaison répétée admissible pour cette sélection.'));
 $('moreC').hidden=limitC>=r.cohorts.length;$('moreP').hidden=limitP>=r.pairs.length;
}
function show(v){data=v;$('road').textContent=v.roadCount;$('coarse').textContent=v.withCoarse;$('fine').textContent=v.withFine;$('eligible').textContent=v.qualifiedRides;for(const k of ['mode','slope','detail'])$(k).onchange=()=>{limitC=limitP=12;render()};$('moreC').onclick=()=>{limitC+=12;render()};$('moreP').onclick=()=>{limitP+=12;render()};render();$('view').hidden=false}
function load(){try{action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Relecture locale…';w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r.view);finish('HIST-CAD-OK','Historique comparatif recalculé. Aucun résultat optimal présumé.')}catch{ $('view').hidden=true;finish('REVIEW-AFFICHAGE','Affichage indisponible. Ne rien réimporter.')}}else finish('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.reason)?r.reason:'INCONNU'),'Vérification incomplète. Conserve les copies.')};w.onerror=()=>finish('REVIEW-WORKER','Lecture indisponible.');t=setTimeout(()=>finish('TIMEOUT','Relecture interrompue. Conserve les copies.'),300000);w.postMessage('read')}catch{finish('REVIEW-DEMARRAGE','Lecture indisponible.')}}
if(allowed)action('Ouvrir les comparaisons',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
