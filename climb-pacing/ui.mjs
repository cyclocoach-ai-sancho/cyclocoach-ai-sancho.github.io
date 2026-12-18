const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),select=$('rides'),passage=$('passage');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/climb-pacing/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}),fmt=(x,u='')=>x===null?'—':n.format(x)+(u?' '+u:''),delta=(x,u)=>x===null?'—':(x>0?'+':'')+fmt(x,u),dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long',timeStyle:'short'}),modes={strict:'Exact', 'provisional-interior':'Provisoire','conditional-candidate':'Conditionnel','declared-only':'Déclaré'};
const reasons={CHRONOMETRE:'Chronométrage non strict',DUREE:'Durée ou nombre de blocs insuffisants',PENTE:'Pentes différentes',LONGUEUR:'Longueurs trop différentes'};
let w=null,t=null,data=null,pending=0,lastStage='DEMARRAGE';
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;select.disabled=passage.disabled=true;$('view').hidden=true;result.textContent='R24E · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function busy(){result.textContent='';$('view').hidden=true;select.disabled=passage.disabled=true;action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));clearTimeout(t);t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000)}
function detail(){
 const p=data.passages[Number(passage.value)];$('parts').replaceChildren();$('comparisons').replaceChildren();
 if(!p){$('summary').textContent='Aucune montée candidate répondant aux seuils pilotes.';$('comparisons').append(el('p','Aucune comparaison possible.'));return}
 $('summary').textContent=fmt(p.meters/1000,'km')+' · '+fmt(p.netRise,'m nets')+' · '+fmt(p.grade,'%')+' · '+modes[data.mode];
 const max=Math.max(...p.parts.map(x=>x.speed));
 for(const x of p.parts){const a=document.createElement('article'),bar=document.createElement('div'),fill=document.createElement('span');bar.className='bar';fill.style.width=(max>0?100*x.speed/max:0)+'%';bar.append(fill);a.append(el('h3',x.name),el('p',fmt(x.meters,'m')+' · '+fmt(x.seconds,'s')+' · '+fmt(x.grade,'%')+' · '+fmt(x.netRise,'m nets')),el('strong',fmt(x.speed,'km/h')+' · VAM nette '+fmt(x.vam,'m/h')),bar,el('p','FC '+fmt(x.heart,'bpm')+' ('+fmt(x.heartSeconds*100/x.seconds,'%')+') · cadence '+fmt(x.cadence,'rpm')+' ('+fmt(x.cadenceSeconds*100/x.seconds,'%')+') · VAM/FC '+fmt(x.ratio,'m/h/bpm')));$('parts').append(a)}
 for(const x of p.comparisons){const a=document.createElement('article');a.append(el('h3',x.to+' moins '+x.from),el('p','Écart de pente : '+delta(x.gradeDelta,'point(s)')));a.append(el('p',x.comparable?'Écarts descriptifs : vitesse '+delta(x.speedDelta,'km/h')+' · VAM '+delta(x.vamDelta,'m/h')+' · FC '+delta(x.heartDelta,'bpm')+' · cadence '+delta(x.cadenceDelta,'rpm')+' · VAM/FC '+delta(x.ratioDelta,'m/h/bpm'):reasons[x.reason]+' : pas de comparaison sportive.'));$('comparisons').append(a)}
}
function render(v){if(v?.schema!=='R24E-pacing-v1'||v.activationAuthorized!==false||v.pacingVerdict!==null)throw Error();data=v;passage.replaceChildren(...v.passages.map((p,i)=>{const o=el('option','Passage '+(i+1)+' · km '+n.format(p.from/1000)+' → '+n.format(p.to/1000));o.value=String(i);return o}));detail();$('view').hidden=false;select.disabled=false;passage.disabled=!v.passages.length;clearTimeout(t);result.textContent='R24E · PACING-OK · NON-ACTIVE';info.textContent='Répartition observée, sans jugement automatique.';copy()}
function load(){busy();try{
 w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{try{
 if(r.progress){if(/^[A-Z-]{1,40}$/.test(r.stage))lastStage=r.stage;info.textContent=r.progress;return}
 if(r.type==='catalogue'){select.replaceChildren(...r.rows.map((x,i)=>{const o=el('option',dt.format(x.startMs)+' · '+fmt(x.distanceCm===null?null:x.distanceCm/100000,'km'));o.value=String(i);return o}));$('choose').hidden=!r.rows.length;return}
 if(r.type==='empty'){stop('PACING-OK','Aucune sortie route dans les copies.');return}
 if(r.type==='analysis'&&r.index===pending){render(r.view);return}
 if(r.type==='error'){stop('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.stage)?r.stage:'INCONNU'),'Conserve les copies.');return}throw Error();
 }catch{stop('REVIEW-AFFICHAGE','Conserve les copies.')}};
 w.onerror=()=>stop('REVIEW-WORKER-'+lastStage,'Lecture indisponible.');w.onmessageerror=()=>stop('REVIEW-TRANSFERT','Lecture indisponible.');w.postMessage({type:'read'})
 }catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
select.onchange=()=>{if(!w)return;pending=Number(select.value);busy();w.postMessage({type:'detail',index:pending})};passage.onchange=detail;window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null;select.disabled=passage.disabled=true});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir la répartition de l’effort',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
