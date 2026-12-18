const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),select=$('rides');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history-slopes/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const dates=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long',timeStyle:'short'}),nf=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
const names={road:'Route',indoor:'Intérieur',virtual:'Virtuel'},types={cyclocoach:'Archive CycloCoach',coros:'FIT COROS'};
const modes={strict:'Fenêtres exactes vérifiées','provisional-interior':'Fenêtres intérieures provisoires','conditional-candidate':'Fenêtres candidates conditionnelles','declared-only':'Chronomètre déclaré uniquement'};
const labels={heart:'Fréquence cardiaque',cadence:'Cadence',speed:'Vitesse',altitude:'Altitude',gps:'Position GPS',power:'Puissance',positiveCadence:'Cadence positive',geometry:'Géométrie routière admissible',observed:'Intervalles observables'};
let w=null,t=null,rows=null,pending=0;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;select.disabled=true;$('view').hidden=true;result.textContent='R23E · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function timer(){clearTimeout(t);t=setTimeout(()=>stop('TIMEOUT','Lecture interrompue ; conserve les copies.'),300000)}
function busy(){result.textContent='';$('view').hidden=true;select.disabled=true;action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue. Aucune écriture.'));timer()}
function node(tag,text){const e=document.createElement(tag);e.textContent=text;return e}
function metric(label,v,unit){const d=document.createElement('div');d.append(node('strong',v===null?'—':nf.format(v)+' '+unit),node('span',label));return d}
function line(label,value){const d=document.createElement('div');d.className='line';d.append(node('span',label),node('span',value));return d}
function render(i,report){const {detail:d,observed:o,energy:e,slopes:g}=report;const r=rows[i];if(d.activationAuthorized!==false||d.integrityVerified!==true||d.source!==r.primary)throw Error('FIT');
 $('title').textContent=names[r.kind]+' · '+dates.format(r.startMs);$('source').textContent=types[d.source]+(d.alternatePresent?' · Source alternative conservée séparément':'')+' · Empreinte et CRC contrôlés';
 const s=d.declared;$('summary').replaceChildren(metric('Distance',r.distanceCm===null?null:r.distanceCm/100000,'km'),metric('Chronomètre',r.timerMs/60000,'min'),metric('Dénivelé +',s.ascentMeters,'m'),metric('Dénivelé −',s.descentMeters,'m'),metric('FC moyenne',s.meanHeart,'bpm'),metric('FC max.',s.maxHeart,'bpm'),metric('Cadence moyenne',s.meanCadence,'rpm'),metric('Cadence max.',s.maxCadence,'rpm'));
 $('recordCount').textContent=nf.format(d.records)+' relevés enregistrés';$('records').replaceChildren(...Object.entries(d.recordsWith).map(([k,n])=>line(labels[k],nf.format(n)+' / '+nf.format(d.records))));
 const c=d.clock;$('clock').textContent=modes[c.mode]+(c.ordered?'':' · Chronologie non ordonnée : observation refusée');
 $('seconds').replaceChildren(...['observed','heart','cadence','positiveCadence','speed','geometry'].filter(k=>k!=='geometry'||r.kind==='road').map(k=>line(labels[k],c[k]===0?'—':nf.format(c[k])+' s · '+nf.format(c[k]*100000/c.timerMs)+' %')));
 $('obsMode').textContent=modes[o.mode]+(o.ordered?'':' · Chronologie non ordonnée');
 $('observed').replaceChildren(...['heart','cadence','positiveCadence','speed'].map(k=>line(labels[k],o[k].mean===null?'—':nf.format(o[k].mean)+' '+({heart:'bpm',cadence:'rpm',positiveCadence:'rpm',speed:'km/h'}[k])+' · '+nf.format(o[k].seconds)+' s')));
 $('energy').replaceChildren(metric('Énergie estimée',e.kcal,'kcal'),metric('Par heure active',e.perHour,'kcal/h'));
 $('energyStatus').textContent=e.status==='conflict'?'Estimations divergentes : total et taux suspendus.':e.status==='unavailable'?'Dépense primaire indisponible : aucune substitution automatique.':'Estimation de session du FIT principal.';
 const es={primary:'FIT principal','catalogue-alternate':'Variante du catalogue','supplement-alternate':'Variante complémentaire'};
 $('energySources').replaceChildren(...e.sources.map(x=>line(es[x.role],x.kcal===null?'—':nf.format(x.kcal)+' kcal')));
 $('slopeStatus').textContent=!g.eligible?'Analyse du relief extérieur non applicable à cette discipline.':modes[g.mode]+' · '+nf.format(g.geometrySeconds)+' s de blocs géométriques / '+nf.format(g.timerSeconds)+' s déclarées';
 const val=(v,unit)=>v===null?'—':nf.format(v)+' '+unit;
 const slopeRows=[];
 if(g.eligible)for(const x of g.groups){
  const card=document.createElement('article');card.style.cssText='padding:10px 0;border-bottom:1px solid #d5e1df';
  card.append(node('h3',x.slope),node('p',nf.format(x.seconds)+' s · '+x.blocks+' bloc(s)'+(x.displayable?'':' · données insuffisantes')));
  if(x.displayable){card.append(line('Vitesse',val(x.speed,'km/h')),line('VAM',val(x.vam,'m/h')),line('FC moyenne',val(x.heart,'bpm')+' · '+x.heartSeconds+' s'),line('Cadence',val(x.cadence,'rpm')+' · '+x.cadenceSeconds+' s'),line('Cadence positive',val(x.positiveCadence,'rpm')+' · '+x.positiveSeconds+' s'),line('VAM/FC',val(x.ratio,'m/h/bpm')+' · '+x.pairedHeartSeconds+' s appariées'))}
  slopeRows.push(card)
 }
 $('slopes').replaceChildren(...slopeRows);
 $('cohorts').replaceChildren(...g.cohorts.map(x=>{const a=document.createElement('article');a.style.cssText='padding:8px 0;border-bottom:1px solid #d5e1df';a.append(node('h3',x.slope+' · '+x.cadence+' rpm'),node('p',x.seconds+' s · '+x.blocks+' blocs'),line('Vitesse',val(x.speed,'km/h')),line('VAM',val(x.vam,'m/h')),line('FC',val(x.heart,'bpm')),line('VAM/FC',val(x.ratio,'m/h/bpm')));return a}));
 if(!g.cohorts.length)$('cohorts').append(node('p','Données insuffisantes pour une classe de cadence sur cette sortie.'));
 $('view').hidden=false;select.disabled=false;select.value=String(i);clearTimeout(t);result.textContent='R23E · PENTES-OK · NON-ACTIVE';info.textContent='Calculs descriptifs terminés. Sélectionne une autre sortie si nécessaire.';copy();
}
function load(){busy();try{
 w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{try{
 if(r.progress){info.textContent=r.progress==='CATALOGUE'?'Vérification du catalogue…':r.progress==='VARIANTE'?'Vérification des variantes…':'Calcul sur le FIT…';return}
 if(r.type==='catalogue'){rows=r.rows;select.replaceChildren(...rows.map((x,i)=>{const o=node('option',names[x.kind]+' · '+dates.format(x.startMs));o.value=String(i);return o}));$('choose').hidden=false;return}
 if(r.type==='detail'&&r.index===pending){render(r.index,r.detail);return}
 throw Error('LECTURE')
 }catch{stop('REVIEW','Fiche indisponible. Ne rien modifier ni réimporter.')}};
 w.onerror=()=>stop('REVIEW','Lecture indisponible. Recharge la page.');w.postMessage({type:'read'})
 }catch{stop('REVIEW','Lecture indisponible.')}}
select.onchange=()=>{if(!w)return;pending=Number(select.value);busy();w.postMessage({type:'detail',index:pending})};
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null;select.disabled=true});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir les analyses par pente',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
