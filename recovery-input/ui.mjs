const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),mode=$('mode');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/recovery-input/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const options={fatigue:['unknown','low','moderate','high'],legs:['unknown','fresh','heavy','pain'],sleep:['unknown','good','average','poor'],stress:['unknown','low','moderate','high'],health:['unknown','usual','unwell','warning']};
const names={fatigue:'Fatigue',legs:'Jambes',sleep:'Sommeil',stress:'Stress',health:'Santé déclarée'},labels={unknown:'Non renseigné',low:'Faible',moderate:'Modérée',high:'Élevé(e)',fresh:'Fraîches',heavy:'Lourdes',pain:'Douloureuses',good:'Bon',average:'Moyen',poor:'Mauvais',usual:'Habituel',unwell:'Mal-être déclaré',warning:'Symptôme préoccupant déclaré'};
const caution={SUSPENDRE:'Signal préoccupant — conseil sportif suspendu', 'REPORTER-REEXAMINER':'Intensité à reporter ou à réexaminer',REEXAMINER:'Contexte à revoir avant toute intensité','CONTEXTE-INSUFFISANT':'Évaluation de récupération indisponible','AUCUNE-ALERTE-DECLAREE':'Aucune alerte déclarée — aptitude non évaluée'};
const direction={higher:'hausse',lower:'baisse',equal:'bornes identiques',overlap:'indéterminée (bornes chevauchantes)',unknown:'indéterminée'};
let w,t,current,lastStage='DEMARRAGE',busy=false;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;busy=false;$('control').append(go);$('view').hidden=true;result.textContent='R25C · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function start(label){busy=true;mode.disabled=true;for(const e of $('view').querySelectorAll('input,select'))e.disabled=true;result.textContent='';info.textContent=label;
 // Do not offer interruption after transaction begins: completion may be uncertain.
 action('Traitement en cours…',null);clearTimeout(t);t=setTimeout(()=>stop('TIMEOUT','Issue de stockage à vérifier en rouvrant la page. Ne pas répéter sans contrôler.'),300000)}
function save(command){if(busy||!w)return;start('Enregistrement pilote en cours…');w.postMessage({type:'save',command:{...command,expectedRevision:current.revision,explicit:true}})}
function showMode(){
 if(busy||!current)return;(mode.value==='read'?$('control'):$(mode.value)).append(go);for(const id of ['journal','remove','calendar'])$(id).hidden=mode.value!==id;
 if(mode.value==='journal'){const feel=Object.fromEntries(Object.keys(options).map(k=>[k,$('feel-'+k).value]));action('Enregistrer mon ressenti',Object.values(feel).some(v=>v!=='unknown')?()=>save({type:'journal',action:'save',feel}):null)}
 else if(mode.value==='remove'){action('Retirer du pilote',current.today&&$('removeConfirm').checked?()=>save({type:'journal',action:'remove'}):null)}
 else if(mode.value==='calendar'){const dates=[...$('days').querySelectorAll('input:checked')].map(e=>e.value);action('Enregistrer mes confirmations',$('attest').checked?()=>save({type:'calendar',attestation:'all-cycling-sessions-recorded-in-local-days',dates}):null)}
 else copy();
}
function render(r){
 const v=r.view;if(v?.schema!=='R25C-input-v1'||v.activationAuthorized!==false||v.days.length!==42||r.load.confirmed!==v.confirmed||!caution[r.context.caution])throw Error();
 current=v;busy=false;clearTimeout(t);$('summary').textContent=v.asOf+' · '+v.confirmed+'/42 jours confirmés · '+v.stale+' à revalider. Tendance stricte : '+direction[r.load.strict]+'.';
 $('status').textContent=(v.pilotSaved?'Registre pilote enregistré · révision '+v.revision:'Copie d’origine consultée ; aucun enregistrement pilote.')+' '+(v.today?'Observation du jour présente.':'Pas d’observation du jour.')+' '+caution[r.context.caution]+'.';
 $('fields').replaceChildren(...Object.entries(options).flatMap(([k,opts])=>{const sel=el('select','');sel.id='feel-'+k;const lab=el('label',names[k]);lab.htmlFor=sel.id;sel.replaceChildren(...opts.map(o=>{const a=el('option',labels[o]);a.value=o;return a}));sel.value=v.today?.feel[k]??'unknown';sel.onchange=showMode;return [lab,sel]}));
 $('days').replaceChildren(...v.days.slice().reverse().map(d=>{const lab=el('label','');lab.className='day';const input=el('input','');input.type='checkbox';input.value=d.date;input.checked=d.status==='confirmed';input.onchange=()=>{$('attest').checked=false;showMode()};const s=el('span',d.date+' · '+d.activities+' activité(s)');s.append(el('small',d.status==='confirmed'?'Attesté':d.status==='stale'?'À revalider':'Inconnu'));lab.append(input,s);return lab}));
 $('attest').checked=$('removeConfirm').checked=false;for(const e of $('view').querySelectorAll('input,select'))e.disabled=false;mode.value='read';$('view').hidden=false;
 result.textContent='R25C · SAISIE-OK · NON-ACTIVE';info.textContent=r.type==='saved'?'Registre pilote relu et vérifié. Copies d’origine inchangées.':'Lecture vérifiée. Aucune saisie obligatoire.';showMode();
}
mode.onchange=showMode;$('attest').onchange=showMode;$('removeConfirm').onchange=showMode;
function load(){busy=true;try{action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){lastStage=r.stage;info.textContent=r.progress;return}if(r.type==='ready'||r.type==='saved'){try{render(r)}catch{stop('REVIEW-AFFICHAGE','Conserve les copies.')}}else stop('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.stage)?r.stage:'INCONNU'),'Conserve les copies ; si une écriture avait été demandée, relis avant de réessayer.')};w.onerror=()=>stop('REVIEW-WORKER-'+lastStage,'Lecture indisponible.');w.onmessageerror=()=>stop('REVIEW-TRANSFERT','Lecture indisponible.');t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000);w.postMessage({type:'read'})}catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir mon journal pilote',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
