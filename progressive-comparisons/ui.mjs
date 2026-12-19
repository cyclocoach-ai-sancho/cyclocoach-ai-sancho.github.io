const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/progressive-comparisons/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}),dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'});
const kinds={road:'Route',indoor:'Intérieur',virtual:'Virtuel'},modes={strict:'Strict','provisional-interior':'Intérieur provisoire','conditional-candidate':'Conditionnel','declared-only':'Déclaratif seul'};
const keys={distance:['Distance','km'],ascent:['D+ déclaré','m'],hours:['Durée au chronomètre','h'],speed:['Vitesse moyenne','km/h'],density:['Relief déclaré par km','m/km'],seconds:['Durée du passage','s'],vam:['VAM','m/h'],heart:['Fréquence cardiaque','bpm'],cadence:['Cadence','tr/min'],ratio:['VAM/FC','m/h/bpm'],altitude:['Altitude moyenne enregistrée','m']};
const supplemental={ 'same-day':'Repère descriptif du même jour (pas de progression temporelle)',later:'Contexte rétrospectif de dates ultérieures (pas une référence antérieure)'};
let w,t,archive,detail,activityLimit=50;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a},fmt=(x,u)=>x===null?'indisponible':n.format(x)+' '+u;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function end(code,msg){clearTimeout(t);w?.terminate();w=null;$('kind').disabled=$('activity').disabled=$('passage').disabled=$('moreActivities').disabled=true;$('details').hidden=true;result.textContent='R26E · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function level(l,scope){return l==='exact'?'Même passage géographiquement qualifié':l==='near'?(scope==='slope'?'Pente et altitude proches':scope==='activity'?'Distance et relief proches':'Pente et longueur proches'):l==='slope'?'Pente similaire (contexte différent possible)':'Repère descriptif plus large'}
function refs(summary,u){
 const a=el('details','');a.append(el('summary','Dates et sources ('+summary.days+')'));const list=el('div',''),b=el('button','Plus de références');b.className='secondary';let count=8;
 function fill(){list.replaceChildren(...summary.sources.slice(0,count).map(r=>{const x=el('article','');x.append(el('h3',dt.format(r.startMs)+' · '+fmt(r.value,u)));
  if(r.startMs!==r.activityStartMs)x.append(el('p','Sortie : '+dt.format(r.activityStartMs)));
  const context=[];if(r.mode!==null)context.push(modes[r.mode]);if(r.grade!==null)context.push(fmt(r.grade,'%'));if(r.meters!==null)context.push(fmt(r.meters,'m de blocs'));if(r.altitude!==null)context.push('altitude '+fmt(r.altitude,'m'));if(r.distance!==null)context.push(fmt(r.distance,'km'));if(r.seconds!==null)context.push(fmt(r.seconds,'s'));if(r.enough===false)context.push('échantillon court');if(context.length)x.append(el('p',context.join(' · ')));return x}));
  b.hidden=count>=summary.sources.length;
 }
 b.onclick=()=>{count+=8;fill()};fill();a.append(list,b);return a;
}
function reference(label,summary,u,contextOnly){
 const a=el('div','');a.className='ref'+(contextOnly?' context':'');const h=el('p',label);h.className='tier';
 a.append(h,el('p','Médiane : '+fmt(summary.median,u)+' · étendue observée '+fmt(summary.min,u)+' à '+fmt(summary.max,u)),el('p',summary.days+' date(s) retenue(s) · '+summary.candidates+' observation(s) admissible(s) pour ce niveau.'+(summary.days===1?' Une seule date : repère limité.':'')),refs(summary,u));return a;
}
function metric(m,scope){
 const [name,u]=keys[m.key],a=el('article','');a.append(el('h3',name));const value=el('p',m.current===null?(m.partial?fmt(m.partial.value,u)+' observés':'Indisponible'):fmt(m.current,u));value.className='value';a.append(value);
 if(m.partial)a.append(el('p','Couverture '+fmt(m.partial.coverage,'%')+' : moyenne de la portion réellement renseignée, pas de la totalité.'));
 if(m.reference)a.append(reference(level(m.level,scope)+(m.referenceForContextOnly?' · contexte seulement (mesure actuelle partielle)':m.descriptiveOnly?' · contexte seulement':''),m.reference,u,m.descriptiveOnly));
 else if(m.status==='missing-current')a.append(el('p','Mesure non renseignée ou non qualifiée ; les autres mesures restent exploitables.'));
 else if(m.status==='context-only')a.append(el('p','Pas de référence antérieure distincte à ce niveau ; les repères suivants restent exploitables à titre descriptif.'));
 else if(m.status==='current-only'||m.status==='partial-current')a.append(el('p','Mesure conservée ; pas de référence antérieure admissible pour cette mesure.'));
 for(const x of m.supplementaryContexts??[]){const label=supplemental[x.label]??('Autre qualification du chronomètre : '+modes[x.label.slice(5)]+' (contexte séparé)');a.append(reference(label,x.summary,u,true))}
 return a;
}
function slopeGroup(g){const a=el('div','');a.className='slope';a.append(el('h3',g.label+' · pente moyenne '+fmt(g.grade,'%')),el('p',modes[g.mode]+' · '+g.blocks+' bloc(s) · '+fmt(g.seconds,'s')+' · '+(g.enough?'échantillon de durée qualifiée':'échantillon court, descriptif seulement')),el('p','Altitude enregistrée : '+fmt(g.minAltitude,'m')+' à '+fmt(g.maxAltitude,'m')+' · moyenne '+fmt(g.altitude,'m')+'.'),el('p','Recherche historique : '+g.search.close+' observation(s) de pente et altitude proches · '+g.search.slope+' de pente similaire · '+g.search.band+' repère(s) contextuel(s) (niveaux non additionnables).'),...g.measures.map(m=>metric(m,'slope')));return a}
function activityRows(){return archive.activities.filter(r=>$('kind').value==='all'||r.kind===$('kind').value)}
function options(startMs){
 const rows=activityRows();$('activity').replaceChildren(...rows.slice(0,activityLimit).map(r=>Object.assign(el('option',dt.format(r.startMs)+' · '+kinds[r.kind]+(r.distance!==null?' · '+fmt(r.distance,'km'):'')),{value:String(r.startMs)})));
 if(startMs!==undefined)$('activity').value=String(startMs);$('moreActivities').hidden=rows.length<=activityLimit;$('activity').disabled=!rows.length;return rows;
}
function show(m){
 const v=m.view;if(v?.schema!=='R26E-detail-v1'||v.activationAuthorized!==false||v.recordAuthorized!==false||v.fitnessChangeInferred!==false||v.optimalCadenceInferred!==false)throw Error();
 if(m.inventory){archive=m.inventory;$('scope').textContent=archive.count+' activité(s) primaire(s) vérifiée(s), dont '+archive.road+' route ; '+archive.slopeSessions+' avec blocs de pente et '+archive.candidates+' passages candidats.';options(v.activity.startMs)}
 if(!archive)throw Error();detail=v;
 const a=v.activity;$('activity').value=String(a.startMs);$('activityScope').textContent=dt.format(a.startMs)+' · '+kinds[a.kind]+' · '+a.archiveSameType+' autre(s) activité(s) du même type dans l’archive ; '+a.previous+' antérieure(s) sur dates distinctes, '+a.near+' de distance et relief proches.';
 $('activityMetrics').replaceChildren(...a.measures.map(m=>metric(m,'activity')));
 $('slopeGroups').replaceChildren(...v.slopes.map(slopeGroup));if(!v.slopes.length)$('slopeGroups').append(el('p','Pas de blocs de pente FIT qualifiés pour cette activité ; les données de sortie disponibles restent analysables.'));
 $('passageView').hidden=!v.passage;$('passageEmpty').textContent=v.passage?'':'Aucune montée candidate identifiable ; cela ne prive pas la sortie de comparaison par volume ou par blocs de pente.';
 if(v.passage){const p=v.passage,s=p.search;
  $('passage').replaceChildren(...v.passages.map(r=>Object.assign(el('option',dt.format(r.startMs)+' · '+fmt(r.grade,'%')+' · '+fmt(r.meters,'m')),{value:String(r.startMs)})));$('passage').value=String(p.startMs);
  $('passageTitle').textContent=dt.format(p.startMs)+' · '+modes[p.mode]+' · '+fmt(p.grade,'%')+' · '+fmt(p.meters,'m')+' · '+fmt(p.netRise,'m de hausse nette');
  $('passageSearch').textContent='Recherche parmi '+s.allOther+' autre(s) passage(s) : '+s.exact+' même passage qualifié · '+s.near+' géométrie proche · '+s.slope+' pente similaire · '+s.sameMode+' antérieur(s) de même qualification (niveaux non additionnables).';
  $('passageMetrics').replaceChildren(...p.measures.map(m=>metric(m,'passage')));
 }
 $('view').hidden=$('details').hidden=false;$('kind').disabled=$('activity').disabled=$('passage').disabled=$('moreActivities').disabled=false;
 clearTimeout(t);result.textContent='R26E · COMPARAISONS-OK · NON-ACTIVE';info.textContent='Comparaisons progressives et constats disponibles, sans identité de parcours obligatoire.';copy();
}
function request(message){
 if(!w)return;clearTimeout(t);$('kind').disabled=$('activity').disabled=$('passage').disabled=$('moreActivities').disabled=true;$('details').hidden=true;result.textContent='';info.textContent='Vérification locale…';action('Interrompre',()=>end('INTERROMPU','Lecture interrompue ; aucune écriture.'));
 t=setTimeout(()=>end('TIMEOUT','Conserve les copies.'),300000);w.postMessage(message)
}
function load(){try{w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r)}catch{end('REVIEW-AFFICHAGE','Conserve les copies.')}}else end('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.reason)?r.reason:'INCONNU'),'Conserve les copies.')};w.onerror=()=>end('REVIEW-WORKER','Lecture indisponible.');w.onmessageerror=()=>end('REVIEW-TRANSFERT','Lecture indisponible.');request({type:'read'})}catch{end('REVIEW-DEMARRAGE','Lecture indisponible.')}}
$('kind').onchange=()=>{activityLimit=50;const rows=options();if(rows.length)request({type:'select',startMs:rows[0].startMs});else{$('details').hidden=true;info.textContent='Aucune activité enregistrée pour ce filtre ; les autres pratiques restent disponibles.'}};
$('activity').onchange=()=>request({type:'select',startMs:Number($('activity').value)});$('passage').onchange=()=>request({type:'select',startMs:detail.activity.startMs,passageStartMs:Number($('passage').value)});
$('moreActivities').onclick=()=>{activityLimit+=50;options(detail?.activity.startMs)};
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir mes comparaisons progressives',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
