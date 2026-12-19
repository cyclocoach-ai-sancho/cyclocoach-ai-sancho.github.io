const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history-climbs/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}),dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'});
const modes={strict:'Strict','provisional-interior':'Intérieur provisoire','conditional-candidate':'Conditionnel','declared-only':'Déclaratif seul'};
const states={grouped:'Groupe géographique candidat',unlocated:'Sans géolocalisation qualifiée',ambiguous:'Rapprochement ambigu'};
const reasons={POSTERIEUR:'Passage postérieur', 'MEME-DATE':'Même date UTC', 'MEME-JOUR-PARIS':'Même date locale',CHRONOMETRE:'Chronomètre non strict',TRACE:'Tracé insuffisamment concordant',LONGUEUR:'Longueur différente',RELIEF:'Relief différent',LIMITES:'Limites géographiques différentes'};
let w,t,current,groupLimit=12,passageLimit=12;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a},fmt=(x,u)=>x===null?'indisponible':n.format(x)+' '+u,delta=(x,u)=>x===null?'indisponible':(x>0?'+':'')+n.format(x)+' '+u;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function end(code,msg){clearTimeout(t);w?.terminate();w=null;$('unit').disabled=$('period').disabled=true;$('details').hidden=true;result.textContent='R26D · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function measure(p){return fmt(p.meters,'m')+' · '+fmt(p.netRise,'m de gain net')+' · '+fmt(p.grade,'%')+' · '+fmt(p.seconds,'s')+' · '+fmt(p.vam,'m/h VAM')}
function sensors(p){return 'FC : '+fmt(p.heart,'bpm')+' (couverture '+n.format(p.heartCoverage)+' %) · cadence : '+fmt(p.cadence,'tr/min')+' (couverture '+n.format(p.cadenceCoverage)+' %).'}
function passage(p){const a=el('article','');a.append(el('h3',dt.format(p.startMs)+' · '+states[p.status]),el('p','Départ de la sortie : '+dt.format(p.activityStartMs)+' · '+modes[p.mode]),el('p',measure(p)),el('p',sensors(p)));return a}
function group(g){const a=el('article','');a.append(el('h3',g.periodPassages+' passage(s) dans la période · '+g.periodDates+' date(s) de passage'),el('p','Dernier passage : '+dt.format(g.current.startMs)+' · sortie '+dt.format(g.current.activityStartMs)),el('p',measure(g.current)),el('p',sensors(g.current)));
 if(g.prior){
  const b=el('div','');b.className='comparison';const x=g.prior.deltas;
  b.append(el('h3','Référence antérieure : '+dt.format(g.prior.startMs)),el('p','Départ de la sortie : '+dt.format(g.prior.activityStartMs)),el('p',measure(g.prior)),el('p',sensors(g.prior)),el('p','Écart dernier − référence : '+delta(x.seconds,'s')+' · VAM '+delta(x.vam,'m/h')+' · FC '+delta(x.heart,'bpm')+' · cadence '+delta(x.cadence,'tr/min')+' · ratio VAM/FC '+delta(x.ratio,'m/h/bpm')),el('p',g.eligibleEarlier+' passage(s) antérieur(s) admissible(s) ; référence la plus récente.'));
  a.append(b);
 }else a.append(el('p','Aucune référence antérieure comparable. '+(g.archivePassages===1?'Un seul passage dans ce groupe de l’archive.':'Les critères de comparaison ne sont pas réunis.')));
 if(Object.keys(g.excluded).length){const d=el('details','');d.append(el('summary','Motifs d’exclusion'),...Object.entries(g.excluded).map(([k,v])=>el('p',(reasons[k]??k)+' : '+v)));a.append(d)}
 return a}
function listGroups(){$('groups').replaceChildren(...current.groups.slice(0,groupLimit).map(group));$('moreGroups').hidden=current.groups.length<=groupLimit}
function listPassages(){$('passages').replaceChildren(...current.passages.slice(0,passageLimit).map(passage));$('morePassages').hidden=current.passages.length<=passageLimit;if(!current.passages.length)$('passages').append(el('p','Aucun passage candidat identifié avec les données disponibles.'))}
function show(m){
 const v=m.view;if(v?.schema!=='R26D-period-v1'||v.activationAuthorized!==false||v.recordAuthorized!==false||v.fitnessChangeInferred!==false||!m.periods.some(p=>p.key===v.period.key))throw Error();
 current=v;groupLimit=passageLimit=12;$('unit').value=m.unit;$('period').replaceChildren(...m.periods.map(p=>Object.assign(el('option',p.label+' · '+p.count+' sortie(s)'),{value:p.key})));$('period').value=v.period.key;
 $('basis').textContent=v.period.start+' à '+v.period.end+' (fin exclue) · '+(v.period.ongoing?'période en cours · ':'')+(v.period.edge?'bord d’archive · ':'')+'complétude inconnue.';
 const x=v.total;$('metrics').replaceChildren(...[[x.road,'Sorties route'],[x.withGeometry,'Avec relief qualifié'],[x.candidates,'Montées candidates'],[v.comparableGroups,'Groupes comparables']].map(([value,label])=>{const b=el('div','');b.append(el('strong',n.format(value)),el('span',label));return b}));
 $('summary').textContent=x.road?x.withPassages+'/'+x.road+' sorties avec montées candidates ; '+x.grouped+' groupées, '+x.unlocated+' sans géolocalisation qualifiée, '+x.ambiguous+' ambiguës.':'Aucune sortie route enregistrée ; absence de pratique non établie.';
 $('comparisonStatus').textContent=v.groups.length?v.comparableGroups+'/'+v.groups.length+' groupes de la période disposent d’une référence antérieure admissible.':'Aucun groupe géographique candidat dans la période. Aucune référence antérieure comparable.';
 listGroups();listPassages();$('view').hidden=$('details').hidden=false;$('unit').disabled=$('period').disabled=false;
 clearTimeout(t);result.textContent='R26D · MONTEES-OK · NON-ACTIVE';info.textContent='Passages, calendrier et références concordants ; aucune écriture.';copy();
}
function request(message){
 if(!w)return;clearTimeout(t);$('unit').disabled=$('period').disabled=true;$('details').hidden=true;result.textContent='';info.textContent='Vérification locale…';action('Interrompre',()=>end('INTERROMPU','Lecture interrompue ; aucune écriture.'));
 t=setTimeout(()=>end('TIMEOUT','Conserve les copies.'),300000);w.postMessage(message)
}
function load(){try{w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r)}catch{end('REVIEW-AFFICHAGE','Conserve les copies.')}}else end('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.reason)?r.reason:'INCONNU'),'Conserve les copies.')};w.onerror=()=>end('REVIEW-WORKER','Lecture indisponible.');w.onmessageerror=()=>end('REVIEW-TRANSFERT','Lecture indisponible.');request({type:'read'})}catch{end('REVIEW-DEMARRAGE','Lecture indisponible.')}}
$('unit').onchange=()=>request({type:'select',unit:$('unit').value});$('period').onchange=()=>request({type:'select',unit:$('unit').value,key:$('period').value});
$('moreGroups').onclick=()=>{groupLimit+=12;listGroups()};$('morePassages').onclick=()=>{passageLimit+=12;listPassages()};
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir mes montées par période',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
