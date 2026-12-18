const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/climb-catalog/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}),coord=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:4}),fmt=(x,u='')=>x===null?'—':n.format(x)+(u?' '+u:''),modes={strict:'Exact', 'provisional-interior':'Provisoire','conditional-candidate':'Conditionnel','declared-only':'Déclaré'};
let data=null,w=null,t=null,visible=[],limit=12;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function metric(label,v){const d=document.createElement('div');d.append(el('strong',v),el('span',label));return d}
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg){clearTimeout(t);w?.terminate();w=null;result.textContent='R24B · '+code+' · NON-ACTIVE';info.textContent=msg;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
const label=(g,i)=>'Montée candidate '+(i+1)+' · '+fmt(g.meters/1000,'km')+' · '+fmt(g.grade,'%')+' · '+g.passageCount+' passage(s)';
function detail(){
 const g=data.groups[Number($('mount').value)];$('detail').replaceChildren();if(!visible.length||!g){$('detail').append(el('p','Aucun groupe correspondant à ces filtres.'));$('more').hidden=true;return}
 $('detail').append(el('p','Départ GPS approximatif : '+g.startGPS.map(x=>coord.format(x)).join(' ; ')+' · '+g.dates+' date(s) UTC distincte(s).'),el('p',Object.entries(g.modes).map(([m,c])=>modes[m]+' : '+c).join(' · ')));
 for(const p of g.passages.slice().reverse().slice(0,limit)){
  const a=document.createElement('article');a.append(el('h3',p.date+' · '+modes[p.mode]),el('p',fmt(p.meters/1000,'km')+' · '+fmt(p.netRise,'m nets')+' · '+fmt(p.grade,'%')+' · '+fmt(p.seconds/60,'min')),el('p','VAM nette '+fmt(p.vam,'m/h')+' · FC '+fmt(p.heart,'bpm')+' · cadence '+fmt(p.cadence,'rpm')),el('p','Couverture FC '+fmt(p.heartSeconds*100/p.seconds,'%')+' · cadence '+fmt(p.cadenceSeconds*100/p.seconds,'%')));$('detail').append(a);
 }
 $('more').hidden=g.passages.length<=limit;
}
function render(){
 limit=12;const slope=$('slope').value;
 visible=data.groups.map((g,i)=>({g,i})).filter(({g})=>($('filter').value==='all'||g.passageCount>=2)&&(slope==='all'||(slope==='low'&&g.grade<5)||(slope==='medium'&&g.grade>=5&&g.grade<8)||(slope==='high'&&g.grade>=8))).sort((a,b)=>b.g.passageCount-a.g.passageCount||a.i-b.i);
 $('matches').textContent=visible.length+' groupe(s) localisé(s)';$('mount').replaceChildren(...visible.map(({g,i})=>{const o=el('option',label(g,i));o.value=String(i);return o}));$('mount').disabled=!visible.length;detail();
}
function show(v){if(v?.schema!=='R24B-catalog-v1'||v.activationAuthorized!==false||v.recordAuthorized!==false)throw Error();data=v;
 $('counts').replaceChildren(metric('Sorties route',fmt(v.roadCount)),metric('Passages candidats',fmt(v.passages)),metric('Groupes localisés',fmt(v.groups.length)),metric('Groupes répétés',fmt(v.repeated)));
 $('quality').textContent=v.withGeometry+' sorties avec géométrie qualifiée · '+v.withPassages+' avec montées candidates · '+v.unlocated+' passages sans trace qualifiable · '+v.ambiguous+' rapprochements ambigus laissés à part.';
 $('filter').onchange=$('slope').onchange=render;$('mount').onchange=()=>{limit=12;detail()};$('more').onclick=()=>{limit+=12;detail()};render();$('view').hidden=false}
function load(){try{action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r.view);finish('CATALOGUE-OK','Rapprochements candidats calculés, sans classement.')}catch{$('view').hidden=true;finish('REVIEW-AFFICHAGE','Conserve les copies.')}}else finish('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.reason)?r.reason:'INCONNU'),'Conserve les copies.')};w.onerror=()=>finish('REVIEW-WORKER','Lecture indisponible.');t=setTimeout(()=>finish('TIMEOUT','Conserve les copies.'),300000);w.postMessage('read')}catch{finish('REVIEW-DEMARRAGE','Lecture indisponible.')}}
if(allowed)action('Ouvrir le catalogue des montées',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
