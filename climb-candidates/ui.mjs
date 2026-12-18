const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),select=$('rides');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/climb-candidates/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}),fmt=(x,u)=>x===null?'—':n.format(x)+' '+u,dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long',timeStyle:'short'}),modes={strict:'Fenêtres exactes', 'provisional-interior':'Provisoire intérieur','conditional-candidate':'Conditionnel expérimental','declared-only':'Déclaré seulement'};
let w=null,t=null,data=null,pending=0,limit=12;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;select.disabled=true;$('view').hidden=true;result.textContent='R24A · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function busy(){result.textContent='';$('view').hidden=true;select.disabled=true;action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));clearTimeout(t);t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000)}
function renderList(){
 $('list').replaceChildren(...data.passages.slice(0,limit).map((p,i)=>{const a=document.createElement('article');a.append(el('h3','Passage '+(i+1)+' · km '+n.format(p.from/1000)+' → '+n.format(p.to/1000)),el('p',fmt(p.meters/1000,'km')+' · '+fmt(p.netRise,'m de gain net')+' · '+fmt(p.grade,'%')),el('p',fmt(p.seconds/60,'min')+' · VAM nette '+fmt(p.vam,'m/h')),el('p','FC '+fmt(p.heart,'bpm')+' ('+fmt(p.heartSeconds*100/p.seconds,'%')+') · cadence '+fmt(p.cadence,'rpm')+' ('+fmt(p.cadenceSeconds*100/p.seconds,'%')+')'),el('p','VAM/FC '+fmt(p.ratio,'m/h/bpm')+' · '+(p.gpsPresent?'Coordonnées présentes, rapprochement à faire':'Trace GPS incomplète ou absente')));return a}));
 if(!data.passages.length)$('list').append(el('p','Aucun passage répondant aux seuils pilotes dans les fenêtres disponibles.'));
 $('more').hidden=data.passages.length<=limit;
}
function render(v){if(v?.schema!=='R24A-climb-candidates-v1'||v.activationAuthorized!==false||v.geographicGrouping!==false)throw Error();data=v;limit=12;$('summary').textContent=v.passages.length+' passage(s) candidat(s) · '+modes[v.mode]+' · '+fmt(v.geometrySeconds/60,'min de géométrie qualifiée');renderList();$('view').hidden=false;select.disabled=false;clearTimeout(t);result.textContent='R24A · MONTEES-OK · NON-ACTIVE';info.textContent='Détection locale terminée. Aucun classement personnel.';copy()}
function load(){busy();try{
 w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{try{
 if(r.progress){info.textContent=r.progress;return}
 if(r.type==='catalogue'){select.replaceChildren(...r.rows.map((x,i)=>{const o=el('option',dt.format(x.startMs)+' · '+fmt(x.distanceCm===null?null:x.distanceCm/100000,'km'));o.value=String(i);return o}));$('choose').hidden=!r.rows.length;return}
 if(r.type==='empty'){stop('MONTEES-OK','Aucune sortie route dans les copies.');return}
 if(r.type==='analysis'&&r.index===pending){render(r.view);return}
 if(r.type==='error'){stop('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.stage)?r.stage:'INCONNU'),'Conserve les copies.');return}throw Error();
 }catch{stop('REVIEW-AFFICHAGE','Conserve les copies.')}};
 w.onerror=()=>stop('REVIEW-WORKER','Lecture indisponible.');w.postMessage({type:'read'})
 }catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
select.onchange=()=>{if(!w)return;pending=Number(select.value);busy();w.postMessage({type:'detail',index:pending})};$('more').onclick=()=>{limit+=12;renderList()};window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null;select.disabled=true});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir les montées candidates',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
