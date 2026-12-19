const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),payload=$('payload');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/recovery-hub/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}),dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'}),fmt=(x,u='')=>x==null?'—':n.format(x)+(u?' '+u:'');
const labels={unknown:'Non renseigné',low:'Faible',moderate:'Modérée',high:'Élevé(e)',fresh:'Fraîches',heavy:'Lourdes',pain:'Douloureuses',good:'Bon',average:'Moyen',poor:'Mauvais',usual:'Habituel',unwell:'Mal-être déclaré',warning:'Symptôme préoccupant déclaré'};
const fields={fatigue:'Fatigue ressentie',legs:'Jambes',sleep:'Sommeil',stress:'Stress',health:'Santé déclarée'};
const bound=(a,b)=>a===null?'indisponible':b===null?fmt(a)+' à indéterminé':fmt(a)+' à '+fmt(b);
const direction={higher:'hausse',lower:'baisse',equal:'bornes identiques',overlap:'indéterminée (bornes chevauchantes)',unknown:'indéterminée'};
const caution={SUSPENDRE:'Signal préoccupant — suspendre le conseil sportif et rechercher une aide médicale adaptée','REPORTER-REEXAMINER':'Intensité à reporter ou à réexaminer',REEXAMINER:'Contexte à revoir avant toute intensité','CONTEXTE-INSUFFISANT':'Évaluation de récupération indisponible','AUCUNE-ALERTE-DECLAREE':'Aucune alerte déclarée — aptitude non évaluée'};
let w,t,current,lastStage='DEMARRAGE',busy=false;
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a},metric=(label,v)=>{const d=el('div','');d.append(el('strong',v),el('span',label));return d};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function chooseAction(){if(busy||!current)return;if(payload.value.trim()){$('transfer').append(go);action('Afficher le relevé',submit)}else{$('control').append(go);copy()}}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;busy=false;$('control').append(go);$('view').hidden=true;payload.value='';result.textContent='R25F · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function submit(){busy=true;const text=payload.value.trim();payload.value='';payload.disabled=true;result.textContent='';action('Vérification…',null);clearTimeout(t);t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000);w.postMessage({type:'transfer',text})}
function render(v,type){
 if(v?.schema!=='R25F-hub-v1'||v.activationAuthorized!==false||v.directCorosAuthorized!==false||v.automaticPrescription!==false||v.combinedScore!==null||v.backupReadOnly!==true||v.periods?.length!==2||!caution[v.local.caution])throw Error();
 current=v;busy=false;
 $('pilot').textContent=v.date+' · '+v.activities+' activités vérifiées · révision du journal '+v.revision+(v.pilotSaved?' (pilote enregistré)':' (base, aucun pilote modifié)')+' · '+v.staleDays+' confirmation(s) périmée(s).';
 $('feel').replaceChildren(...Object.entries(fields).map(([k,label])=>metric(label,labels[v.feel?.[k]??'unknown'])));
 $('periods').replaceChildren(...v.periods.map(p=>{const a=el('article','');a.append(el('h3',p.days+' derniers jours clôturables'),el('p',p.confirmedDays+'/'+p.days+' jours confirmés · '+p.recordedDays+' jours avec activité(s)'),el('p','Charge des activités enregistrées (conditionnelle) : '+bound(p.recordedLower,p.recordedUpper)+' min équiv.'),el('p','Moyenne quotidienne stricte : '+bound(p.strictMeanLower,p.strictMeanUpper)+' min équiv.'),el('p','Moyenne quotidienne conditionnelle : '+bound(p.meanLower,p.meanUpper)+' min équiv.'));return a}));clearTimeout(t);payload.disabled=false;const e=v.external,r=e?.recovery;
 $('externalStatus').textContent=e?e.source:'Aucun relevé externe transmis.';
 $('recovery').replaceChildren(metric('Récupération estimée',fmt(r?.percent,'%')),metric('Niveau COROS',r?.level??'—'),metric('Temps estimé restant',fmt(r?.estimatedHours,'h')),metric('Fatigue distincte','Non fournie'));
 $('recoveryBar').hidden=r?.percent==null;if(r?.percent!=null)$('recoveryBar').firstElementChild.style.width=r.percent+'%';
 $('freshness').textContent=e?'Consultation : '+dt.format(Date.parse(e.capturedAt))+' · '+fmt(e.ageHours,'h au contrôle')+' · '+(e.afterActivity?'une activité plus récente est enregistrée, actualiser le relevé':e.fresh?'relevé récent selon seuil pilote de 6 h':'relevé ancien, actualiser avant utilisation')+'.':'Connexion autonome en attente ; aucun chiffre inventé.';
 $('loadCard').hidden=!e?.load.length;
 if(e?.load.length){const latest=e.load[0];$('loadStatus').textContent=latest.date+' · '+(latest.comment??'Commentaire indisponible')+' · '+(e.loadCurrent?'date du jour':'historique, non actuel');$('load').replaceChildren(metric('Charge courte',fmt(latest.shortTerm)),metric('Charge longue',fmt(latest.longTerm)),metric('Ratio',fmt(latest.ratio)));$('history').replaceChildren(...e.load.map(x=>{const tr=el('tr','');tr.append(el('td',x.date.slice(5)),el('td',fmt(x.shortTerm)),el('td',fmt(x.longTerm)),el('td',fmt(x.ratio)));return tr}))}
 $('local').textContent=v.local.confirmedDays+'/42 jours confirmés · tendance stricte '+direction[v.local.strict]+' · conditionnelle '+direction[v.local.conditional]+'.';$('caution').textContent=caution[v.local.caution];$('obs').textContent=v.local.observation?'Observation du jour : '+dt.format(v.local.observation.observedAt)+' · '+({'DATE-RECENTE':'récente selon le seuil pilote','ANCIEN':'ancienne — actualiser','AVANT-ACTIVITE':'antérieure à une activité — actualiser'}[v.observationState]??'état inconnu')+'.':'Ressenti du jour non renseigné.';
 $('view').hidden=false;result.textContent='R25F · '+(type==='transfer'?'RELEVE-OK':'ENSEMBLE-OK')+' · NON-ACTIVE';info.textContent=e?'Relevé affiché sans écriture ni fusion de scores.':'Lecture locale vérifiée. Le transfert est facultatif.';$('transferInfo').textContent='';chooseAction();
}
payload.oninput=chooseAction;
function load(){busy=true;try{action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{try{
 if(r.progress){lastStage=r.stage;info.textContent=r.progress;return}
 if(r.type==='ready'||r.type==='transfer'){render(r.view,r.type);return}
 if(r.type==='invalid'){busy=false;clearTimeout(t);payload.disabled=false;$('transferInfo').textContent='Relevé refusé : vérifier le format, la date et les valeurs. Aucun changement appliqué.';result.textContent='R25F · RELEVE-REFUSE · NON-ACTIVE';info.textContent='Le dernier affichage reste inchangé.';chooseAction();return}
 stop('REVIEW-'+r.stage,'Conserve les copies.');
 }catch{stop('REVIEW-AFFICHAGE','Conserve les copies.')}};w.onerror=()=>stop('REVIEW-WORKER-'+lastStage,'Lecture indisponible.');w.onmessageerror=()=>stop('REVIEW-TRANSFERT','Lecture indisponible.');t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000);w.postMessage({type:'read'})}catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
window.addEventListener('pagehide',()=>{clearTimeout(t);payload.value='';w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir mon tableau de récupération',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
