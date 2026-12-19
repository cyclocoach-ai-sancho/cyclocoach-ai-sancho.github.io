const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-availability/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const dt=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'}),date=d=>dt.format(new Date(d+'T00:00:00Z')),labels={unknown:'Non déclaré',available:'Disponible',unavailable:'Indisponible'};
let w,t,v;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function action(l,fn){go.textContent=l;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function end(code,msg){clearTimeout(t);w?.terminate();w=null;$('editor').hidden=true;$('edit').disabled=true;result.textContent='R27A · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function choices(){
 const week=Number($('week').value);$('choices').replaceChildren(...v.days.filter(d=>d.editable&&d.week===week).map(d=>{const a=el('label',''),c=document.createElement('input');c.type='checkbox';c.value=d.date;c.checked=d.status==='available';a.append(c,el('span',date(d.date)+' · '+labels[d.status]));return a}));
}
function closeEditor(){$('editor').hidden=true;$('edit').disabled=false;copy()}
function show(m){
 const x=m.view;if(x?.schema!=='R27A-availability-view-v1'||x.activationAuthorized!==false||x.automaticPrescription!==false||x.activePrescription!==false||x.legacyUsedForDecision!==false||x.days.length!==14)throw Error();
 v=x;const rows=[];
 for(const wk of [0,1]){
  const a=el('div','');a.append(el('h2',wk===0?'Cette semaine':'Semaine prochaine'));
  for(const d of v.days.filter(r=>r.week===wk)){
   const r=el('article',''),left=el('div','');left.append(el('p',date(d.date)+(d.today?' · aujourd’hui':'')),el('p',d.editable?'': 'Date passée · lecture seule'));
   if(d.legacy)left.append(el('p','Ancienne déclaration '+(d.legacy==='positive'?'positive':'nulle')+' (non utilisée)'));
   r.append(left,el('strong',labels[d.status]));a.append(r);
  }rows.push(a)
 }
 $('weeks').replaceChildren(...rows);$('basis').textContent='Révision du pilote : '+v.revision+' · '+(v.pilotSaved?'déclarations enregistrées dans le pilote.':'aucune nouvelle déclaration enregistrée dans le pilote.');
 $('view').hidden=false;closeEditor();clearTimeout(t);result.textContent='R27A · DISPONIBILITES-OK · NON-ACTIVE';info.textContent=m.saved?'Semaine enregistrée volontairement ; aucune séance ni durée fixée.':'Calendrier vérifié ; aucune écriture à l’ouverture.';copy();
}
function request(m){clearTimeout(t);$('editor').hidden=true;$('edit').disabled=true;result.textContent='';info.textContent='Vérification locale…';action('Interrompre',()=>end('INTERROMPU','Lecture interrompue ; vérifie le registre avant toute nouvelle sélection.'));t=setTimeout(()=>end('TIMEOUT','Registre à vérifier.'),300000);w.postMessage(m)}
function load(){try{w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r)}catch{end('REVIEW-AFFICHAGE','Conserve les copies.')}}else end('REVIEW-'+(/^[A-Z-]+$/.test(r.reason)?r.reason:'INCONNU'),'Registre à vérifier sans effacement.');};w.onerror=()=>end('REVIEW-WORKER','Lecture indisponible.');w.onmessageerror=()=>end('REVIEW-TRANSFERT','Lecture indisponible.');request({type:'read'})}catch{end('REVIEW-DEMARRAGE','Lecture indisponible.')}}
$('edit').onclick=()=>{$('editor').hidden=false;$('edit').disabled=true;action('Déclaration en cours',null);choices()};$('week').onchange=choices;$('cancel').onclick=closeEditor;$('save').onclick=()=>{if(!w||!v)return;const selected=[...$('choices').querySelectorAll('input:checked')].map(c=>c.value);request({type:'save',command:{explicit:true,expectedRevision:v.revision,asOf:v.asOf,week:Number($('week').value),selected}})};
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});
if(allowed)action('Ouvrir mon calendrier de disponibilités',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
