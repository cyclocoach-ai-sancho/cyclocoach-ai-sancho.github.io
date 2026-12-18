const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),group=$('group'),reference=$('reference');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/climb-comparisons/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}),fmt=(x,u='')=>x===null?'—':n.format(x)+(u?' '+u:''),delta=(x,u)=>x===null?'—':(x>0?'+':'')+fmt(x,u),dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long',timeStyle:'short'}),modes={strict:'Exact', 'provisional-interior':'Provisoire','conditional-candidate':'Conditionnel','declared-only':'Déclaré'};
const exclusions={'POSTERIEUR':'postérieur','MEME-DATE':'même date UTC','CHRONOMETRE':'chronométrage non strict','TRACE':'tracé trop différent','LONGUEUR':'longueur différente','RELIEF':'gain net différent','LIMITES':'limites trop éloignées'};
let w=null,t=null,data=null,limit=12,pendingGroup=null,pendingReference=null;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;group.disabled=reference.disabled=true;$('comparison').hidden=true;result.textContent='R24C · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function busy(){result.textContent='';$('comparison').hidden=true;group.disabled=reference.disabled=true;action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));clearTimeout(t);t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000)}
function summary(p){return fmt(p.meters/1000,'km')+' · '+fmt(p.netRise,'m nets')+' · '+fmt(p.grade,'%')+' · '+fmt(p.seconds/60,'min')+' · VAM '+fmt(p.vam,'m/h')}
function measures(p){return 'FC '+fmt(p.heart,'bpm')+' · cadence '+fmt(p.cadence,'rpm')+' · VAM/FC '+fmt(p.ratio,'m/h/bpm')+' · couverture '+fmt(p.heartCoverage,'%')+' / '+fmt(p.cadenceCoverage,'%')}
function renderList(){
 $('pairs').replaceChildren(...data.comparisons.slice(0,limit).map(p=>{const a=document.createElement('article'),d=p.deltas;a.append(el('h3',dt.format(p.startMs)),el('p',summary(p)),el('p',measures(p)),el('p','Écarts : temps '+delta(d.seconds,'s')+' · VAM '+delta(d.vam,'m/h')+' · FC '+delta(d.heart,'bpm')+' · cadence '+delta(d.cadence,'rpm')+' · VAM/FC '+delta(d.ratio,'m/h/bpm')));return a}));
 if(!data.comparisons.length)$('pairs').append(el('p','Aucun passage antérieur suffisamment comparable.'));
 $('more').hidden=data.comparisons.length<=limit;
}
function render(v){
 if(v?.schema!=='R24C-comparisons-v1'||v.recordAuthorized!==false||v.activationAuthorized!==false)throw Error();
 data=v;limit=12;$('base').replaceChildren(el('p',dt.format(v.reference.startMs)+' · '+modes[v.reference.mode]),el('p',summary(v.reference)),el('p',measures(v.reference)));
 $('counts').textContent=v.comparisons.length+' passage(s) admissible(s) · '+v.dates+' date(s) distincte(s), référence comprise.';
 renderList();const labels={time:'Temps minimum',vam:'VAM nette maximale',ratio:'VAM/FC maximale'},units={time:'s',vam:'m/h',ratio:'m/h/bpm'};
 $('extrema').replaceChildren(...Object.entries(v.extrema).map(([k,x])=>el('p',labels[k]+' : '+(x?fmt(x.value,units[k])+' · '+x.date+' · '+x.dates+' dates':'indisponible'))));
 $('exclusions').textContent=Object.entries(v.excluded).map(([k,c])=>c+' '+exclusions[k]).join(' · ');
 $('comparison').hidden=false;group.disabled=reference.disabled=false;clearTimeout(t);result.textContent='R24C · COMPARAISONS-OK · NON-ACTIVE';info.textContent='Comparaisons descriptives terminées.';copy();
}
function load(){busy();try{
 w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{try{
 if(r.progress){info.textContent=r.progress;return}
 if(r.type==='groups'){$('view').hidden=false;$('inventory').textContent=r.roadCount+' sorties route · '+r.passages+' passages candidats · '+r.groups.length+' groupes répétés · '+r.unlocated+' non localisés · '+r.ambiguous+' ambigus.';group.replaceChildren(...r.groups.map(g=>{const o=el('option','Montée candidate '+(g.index+1)+' · '+fmt(g.reference.meters/1000,'km')+' · '+fmt(g.reference.grade,'%')+' · '+g.count+' passages');o.value=String(g.index);return o}));pendingGroup=r.groups[0]?.index;$('choose').hidden=!r.groups.length;return}
 if(r.type==='empty'){stop('COMPARAISONS-OK','Aucun groupe répété qualifié. Conserve les copies.');return}
 if(r.type==='references'&&r.index===pendingGroup){reference.replaceChildren(...r.references.map(x=>{const o=el('option',dt.format(x.startMs)+' · '+modes[x.mode]);o.value=String(x.index);return o}));pendingReference=r.references[0].index;render(r.view);return}
 if(r.type==='comparison'&&r.index===pendingGroup&&r.reference===pendingReference){render(r.view);return}
 if(r.type==='error'){stop('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.stage)?r.stage:'INCONNU'),'Conserve les copies.');return}throw Error();
 }catch{stop('REVIEW-AFFICHAGE','Conserve les copies.')}};
 w.onerror=()=>stop('REVIEW-WORKER','Lecture indisponible.');w.postMessage({type:'read'})
 }catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
group.onchange=()=>{if(!w)return;pendingGroup=Number(group.value);busy();w.postMessage({type:'group',index:pendingGroup})};
reference.onchange=()=>{if(!w)return;pendingReference=Number(reference.value);busy();w.postMessage({type:'reference',index:pendingGroup,reference:pendingReference})};$('more').onclick=()=>{limit+=12;renderList()};window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null;group.disabled=reference.disabled=true});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir les efforts comparables',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
