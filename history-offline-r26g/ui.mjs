import {el,fmt,dt,kinds,modes,metric} from '../history-progress/render.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history-offline-r26g/index.html'&&isSecureContext&&window.top===window.self&&!!navigator.serviceWorker&&!!window.caches;
let w,t;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function disable(flag){$('kind').disabled=$('unit').disabled=$('period').disabled=flag}
function end(code,msg){clearTimeout(t);w?.terminate();w=null;disable(true);$('details').hidden=true;result.textContent='R26G · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function measure(m,scope,count){
 const a=metric(m.metric,scope);a.prepend(el('p','Observation : '+dt.format(m.startMs)+' · '+m.observedCount+'/'+count+' observation(s) renseignée(s) ; '+m.qualifiedCount+' complète(s).'));
 if(m.startMs!==m.latestStartMs)a.prepend(el('p','Dernière sortie de ce groupe sans cette mesure : '+dt.format(m.latestStartMs)+'. Dernière mesure disponible retenue.'));
 if(scope==='slope')a.append(el('p','Contexte de cette mesure : '+fmt(m.grade,'%')+' · altitude '+fmt(m.altitude,'m')+' · '+fmt(m.seconds,'s')+(m.enough?'':' · échantillon court descriptif')));
 return a;
}
function group(g,scope){
 const a=el('details','');a.className='slope';a.append(el('summary',scope==='slope'?g.label+' · '+modes[g.mode]+' · '+g.count+' sortie(s)':kinds[g.kind]+' · '+g.count+' sortie(s)'));
 if(scope==='slope')a.append(el('p',g.days+' date(s) · '+fmt(g.seconds/60,'min de blocs mesurés')));
 a.append(...g.measures.map(m=>measure(m,scope,g.count)));a.open=true;return a;
}
function show(m){
 const v=m.view;if(v?.schema!=='R26F-period-detail-v1'||v.activationAuthorized!==false||v.fitnessChangeInferred!==false||v.archiveCompletenessKnown!==false)throw Error();
 const p=v.period;
 $('period').replaceChildren(...m.periods.map(p=>Object.assign(el('option',p.label+' · '+p.count+' sortie(s)'),{value:p.key})));$('period').value=p.key;
 $('basis').textContent=p.label+' · '+p.start+' à '+p.end+' (fin exclue)'+(p.ongoing?' · en cours':'')+(p.edge?' · bord d’archive':'');
 $('scope').textContent=p.count+' activité(s) dans la période · '+v.archiveCount+' activité(s) primaire(s) vérifiée(s) dans l’historique total. Complétude inconnue.';
 $('volume').textContent=v.volumeText;
 const c=v.calendarComparison;
 $('calendar').replaceChildren(el('p',c.status==='OBSERVE'?'Fenêtres calendaires : '+c.current.start+' au '+c.current.end+' contre '+c.reference.start+' au '+c.reference.end+'.':c.reason+' Les comparaisons d’activités et de pentes ci-dessous restent indépendantes de cette comparaison calendaire.'));
 if(c.status==='OBSERVE')for(const [k,l,s,u] of [['count','Activités',1,'sorties'],['timerMs','Durée',3600000,'h'],['distance','Distance',100000,'km'],['ascent','D+',1,'m']]){const x=c.changes[k];$('calendar').append(el('p',l+' : '+(x===null?'données incomplètes':fmt(x.difference/s,u))))}
 $('journal').textContent='Ressenti : '+v.journal.recorded+'/'+v.journal.elapsedDays+' jour(s) renseigné(s), tous contextes confondus. '+(v.legacy.available?v.legacy.goals+' objectif(s) ancien(s) déclaré(s), atteinte non évaluée.':'Anciennes déclarations indisponibles.');
 $('qualities').replaceChildren(...v.quality.map(g=>el('p',kinds[g.kind]+' · '+modes[g.mode]+' : '+g.count+' activité(s), FC observée '+fmt(g.heartSeconds/60,'min')+', cadence observée '+fmt(g.cadenceSeconds/60,'min')+'.')));
 $('sessions').replaceChildren(...v.sessions.map(g=>group(g,'activity')));if(!v.sessions.length)$('sessions').append(el('p','Aucune activité enregistrée pour cette sélection. Absence d’activité non établie.'));
 $('slopeScope').textContent=v.slopeSessions+'/'+v.road+' sortie(s) route avec blocs de pente · '+v.passages+' montée(s) candidate(s).';
 $('slopes').replaceChildren(...v.slopes.map(g=>group(g,'slope')));if(!v.slopes.length)$('slopes').append(el('p','Pas de blocs de pente disponibles pour cette sélection ; les autres mesures restent exploitables.'));
 $('view').hidden=$('details').hidden=false;disable(false);clearTimeout(t);result.textContent='R26G · '+(navigator.onLine?'BILAN-OK':'HORS-LIGNE-OK')+' · NON-ACTIVE';info.textContent='Ressources locales vérifiées ; bilan et références concordants. '+(navigator.onLine?'Pour le contrôle hors connexion, coupe le réseau puis recharge cette page.':'Navigateur hors connexion ; aucune requête réseau du moteur.');copy();
}
function request(message){if(!w)return;clearTimeout(t);disable(true);$('details').hidden=true;result.textContent='';info.textContent='Vérification locale…';action('Interrompre',()=>end('INTERROMPU','Lecture interrompue ; aucune écriture.'));t=setTimeout(()=>end('TIMEOUT','Conserve les copies.'),300000);w.postMessage(message)}
async function load(){try{action('Vérification des ressources…',null);await verifyController();w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{if(r.progress){info.textContent=r.progress;return}if(r.status==='OK'){try{show(r)}catch{end('REVIEW-AFFICHAGE','Conserve les copies.')}}else end('REVIEW-'+(/^[A-Z-]{1,40}$/.test(r.reason)?r.reason:'INCONNU'),'Conserve les copies.')};w.onerror=()=>end('REVIEW-WORKER','Lecture indisponible.');w.onmessageerror=()=>end('REVIEW-TRANSFERT','Lecture indisponible.');request({type:'read'})}catch{end('REVIEW-DEMARRAGE','Lecture indisponible.')}}
const filters=()=>({unit:$('unit').value,kind:$('kind').value});
$('kind').onchange=$('unit').onchange=()=>request({type:'select',filters:filters()});
$('period').onchange=()=>request({type:'select',filters:{...filters(),key:$('period').value}});
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
const scriptURL=new URL('./sw.mjs',location.href).href,scopeURL=new URL('./',location.href).href;
function ownController(){const c=navigator.serviceWorker.controller;return c?.scriptURL===scriptURL?c:null}
async function verifyController(){
 const c=ownController();if(!c)throw Error('CONTROLEUR');
 const count=await new Promise((ok,no)=>{const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();no(Error('DELAI'))},30000);channel.port1.onmessage=({data})=>{clearTimeout(timer);channel.port1.close();if(data?.status==='OK'&&Number.isSafeInteger(data.count)&&data.count>0)ok(data.count);else no(Error('CACHE'))};c.postMessage({type:'verify-r26g'},[channel.port2])});
 return count;
}
async function ready(){
 action('Vérification des ressources…',null);
 try{const count=await verifyController();result.textContent='R26G · CACHE-OK · NON-ACTIVE';info.textContent=count+' ressources vérifiées. '+(navigator.onLine?'Coupe Internet (mode avion et Wi-Fi coupé), recharge cette même page, puis ouvre ton bilan.':'Navigateur hors connexion. Ouvre ton bilan pour vérifier son calcul réel.');action('Ouvrir mon bilan hors connexion',load)}
 catch{result.textContent='R26G · REVIEW-CACHE · NON-ACTIVE';info.textContent='Cache incomplet ou indisponible. Reconnecte Internet pour réparer uniquement ce cache, sans toucher aux données sportives.';action('Réparer le cache',repair)}
}
async function prepare(){
 action('Préparation du cache…',null);
 try{
  if(!navigator.onLine)throw Error('RESEAU');
  const current=await navigator.serviceWorker.getRegistration(scopeURL);
  if(current&&current.scope!==scopeURL)throw Error('PORTEE');
  if(current&&[current.installing,current.waiting,current.active].some(w=>w&&w.scriptURL!==scriptURL))throw Error('CONTROLEUR');
  const reg=await navigator.serviceWorker.register('./sw.mjs',{scope:'./',type:'module',updateViaCache:'none'});
  if(reg.scope!==scopeURL)throw Error('PORTEE');
  if(!ownController())await new Promise((ok,no)=>{let timer;const change=()=>{if(ownController()){clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',change);ok()}};timer=setTimeout(()=>{navigator.serviceWorker.removeEventListener('controllerchange',change);no(Error('INSTALLATION'))},60000);navigator.serviceWorker.addEventListener('controllerchange',change);change()});
  await ready();
 }catch{result.textContent='R26G · REVIEW-PREPARATION · NON-ACTIVE';info.textContent='Préparation incomplète. Vérifie la connexion et réessaie sans effacer les autres caches.';action('Réessayer la préparation',prepare)}
}
async function repair(){
 if(!navigator.onLine){info.textContent='Reconnecte Internet avant de réparer ce cache.';return}
 // Only the known R26G controller may repair its own public resource cache.
 const c=ownController();if(!c){await prepare();return}
 action('Réparation du cache…',null);
 try{await new Promise((ok,no)=>{const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();no(Error('DELAI'))},60000);ch.port1.onmessage=({data})=>{clearTimeout(timer);ch.port1.close();data?.status==='OK'?ok():no(Error('CACHE'))};c.postMessage({type:'repair-r26g'},[ch.port2])});await ready()}catch{result.textContent='R26G · REVIEW-CACHE · NON-ACTIVE';info.textContent='Réparation incomplète ; aucune donnée sportive modifiée.';action('Réessayer la réparation',repair)}
}
if(allowed){if(ownController())ready();else if(navigator.serviceWorker.controller){info.textContent='Autre contrôleur détecté ; aucun remplacement automatique.';action('Indisponible',null)}else action('Préparer le bilan hors connexion',prepare)}else{info.textContent='Adresse ou environnement non autorisé.';action('Indisponible',null)}
