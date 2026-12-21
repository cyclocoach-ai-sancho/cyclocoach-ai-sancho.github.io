import {assertDryScope} from '../r32ae/dry-scope.mjs';
import {runDryCheck} from '../r32ae/dry-check.mjs';
import {createBrowserObservations} from '../r32t/browser-observations.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,ck=(b,m)=>{if(!b)throw Error(m)};
let phase='BOOT',busy=false,action=null,valid=()=>true,secondary=null,controller=null,cacheCount=0,dry=null,source=null,watchTimer=null,deadline=null,seen=null,stopping=null;
const active=s=>ck(!s?.aborted&&!document.hidden,'ACTION-A-L-ARRET'),offline=()=>navigator.onLine===false;
function display(s,title,info,label='',fn=null,ok=()=>true,backup=null){
 phase=s;$('result').textContent='R32AE · '+s+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;go.textContent=label||'Continuer';action=fn;valid=ok;secondary=backup;
 $('conditions').hidden=s!=='CAPTEURS-PRETS';$('observations').hidden=!['OBSERVATION','ARRET-CAPTEURS'].includes(s);controls()
}
function controls(){go.disabled=busy||!action||!valid()||document.hidden;stop.textContent=phase==='CAPTEURS-PRETS'?'Terminer sans capteurs':'Interrompre à l’arrêt';stop.disabled=busy?!controller:!secondary;$('atRest').disabled=busy}
const code=e=>/^[A-Z0-9-]{1,120}$/.test(String(e?.message??''))?e.message:'ERREUR-TECHNIQUE';
function proofText(text){$('proof').textContent=text;$('proof').hidden=!text}
function baseProof(){return dry?'Contrôle local : '+dry.configurations+'/4 configurations simulées · '+dry.rows+' enregistrements relus · '+dry.volumes+' volumes de test · nettoyage confirmé.':''}
async function run(fn){
 if(busy||!fn||document.hidden)return;busy=true;controller=new AbortController();controls();
 try{await fn(controller.signal)}catch(e){const why=controller.signal.aborted?'INTERROMPU':code(e);if(source){try{await stopObservation();proofText(baseProof());display('CAPTEURS-REVIEW','Observation non terminée','Aucune preuve positive. '+why+'. Les données réelles ne sont pas conservées.','Réessayer à l’arrêt',readySensors)}catch{display('CAPTEURS-ARRET-REVIEW','Arrêt à vérifier','Arrêt des sources non confirmé. Ne relance rien avant leur arrêt.','Réessayer l’arrêt',finishObservation)}}else{proofText('');display('CONTROLE-REVIEW','Contrôle non terminé','Aucune validation. '+why+'. Les éventuels restes de simulation sont isolés.','Relire les ressources',boot)}}
 finally{busy=false;controller=null;controls()}
}
go.onclick=()=>void run(action);stop.onclick=()=>{if(busy){controller?.abort();void source?.stop().catch(()=>{});return}if(secondary)void run(secondary)};
$('atRest').onchange=controls;
async function cacheProof(signal){
 assertDryScope();active(signal);const worker=navigator.serviceWorker?.controller;ck(worker?.scriptURL===script,'CONTROLEUR');const c=new MessageChannel();let timer,cancel;
 try{const p=await new Promise((ok,no)=>{timer=setTimeout(()=>no(Error('DELAI-CACHE')),30000);cancel=()=>no(Error('INTERROMPU'));signal?.addEventListener('abort',cancel,{once:true});c.port1.onmessage=e=>ok(e.data);if(signal?.aborted)cancel();else worker.postMessage({type:'R32AE-PROOF'},[c.port2])});active(signal);ck(navigator.serviceWorker.controller===worker&&p?.status==='OK'&&/^cyclocoach-native-r32ae-v1-[a-f0-9]{16}$/.test(p.cacheName)&&Number.isSafeInteger(p.count)&&p.count>0,'CACHE-INTEGRITE');return p}
 finally{clearTimeout(timer);if(cancel)signal?.removeEventListener('abort',cancel);c.port1.close()}
}
async function boot(signal){
 try{assertDryScope()}catch{display('BANC-VERROUILLE','Contrôle indisponible','Cette page n’est pas le banc R32AE autorisé.');return}
 if(navigator.serviceWorker?.controller?.scriptURL!==script){display('CACHE-A-PREPARER','Préparer le hors connexion','Reste à l’arrêt. Internet est nécessaire uniquement pour télécharger les ressources publiques.','Préparer les ressources',install,()=>navigator.onLine);return}
 const p=await cacheProof(signal);cacheCount=p.count;
 if(!offline())display('COUPER-INTERNET','Préparer le mode hors connexion',cacheCount+' ressources vérifiées. Coupe Wi-Fi et données mobiles ; garde Bluetooth et localisation.','Recharger hors connexion',reloadOffline,offline);
 else display('CACHE-OK','Contrôle local sans données réelles',cacheCount+' ressources locales vérifiées. Le test utilise uniquement des données fabriquées et n’effectue aucun téléchargement de fichier.','Lancer le contrôle local',checkDry,offline)
}
async function reloadOffline(){ck(offline(),'HORS-LIGNE-REQUIS');location.reload()}
async function install(signal){
 assertDryScope();active(signal);ck(navigator.onLine&&navigator.serviceWorker,'RESEAU-OU-CONTEXTE');
 const previous=await navigator.serviceWorker.getRegistration(scope.href);ck(!previous||previous.scope===scope.href&&[previous.active,previous.installing,previous.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){active(signal);ck(Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{const c=new MessageChannel();try{await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('DELAI-CACHE')),60000);c.port1.onmessage=e=>{clearTimeout(timer);e.data?.ok?ok():no(Error('CACHE-REPARATION'))};navigator.serviceWorker.controller.postMessage({type:'R32AE-REPAIR'},[c.port2])})}finally{c.port1.close()}}
 await boot(signal)
}
async function checkDry(signal){
 ck(offline(),'HORS-LIGNE-REQUIS');await cacheProof(signal);active(signal);dry=null;proofText('');
 display('CONTROLE-EN-COURS','Contrôles de simulation','Ne ferme pas cette page. Création et restauration de données fictives dans une banque temporaire distincte.','Traitement…');
 dry=await runDryCheck({explicit:true,signal,progress:(n,t,label)=>{ $('progress').textContent=label+' · '+n+' / '+t }});ck(dry.status==='BANC-OK'&&dry.syntheticDatabasesRemoved&&dry.syntheticTemporaryRemoved&&offline(),'BANQUE-PREUVE');
 $('progress').textContent='';proofText(baseProof());readySensors()
}
function readySensors(){
 ck(dry?.status==='BANC-OK','BANQUE-NON-VERIFIEE');$('atRest').checked=false;proofText(baseProof());
 display('CAPTEURS-PRETS','Observer GPS et capteurs à l’arrêt','Le contrôle logiciel a réussi. Le GPS et les capteurs réels seront seulement observés, sans enregistrement. Autorise la localisation si Chrome la demande.','Observer le GPS et les capteurs',observe,()=>$('atRest').checked&&offline(),()=>finishWithoutSensors())
}
function finishWithoutSensors(){proofText(baseProof()+'\nGPS/capteurs physiques : non testés.');display('BANC-OK','Contrôle logiciel terminé','Observation physique non réalisée. Aucun résultat de terrain.','Revoir le contrôle capteurs',readySensors)}
function update(){
 if(!source||phase!=='OBSERVATION')return;let s;try{s=source.read()}catch{return}
 const show=(m,id)=>{$(id).textContent=m.status==='OBSERVED'?String(Math.round(m.value)):'—';return m.status==='OBSERVED'};
 const gps=s.gps.status==='OBSERVED';$('gps').textContent=gps?'GPS : position disponible':'GPS : position indisponible ou non qualifiée';seen.gps=seen.gps||gps;const h=show(s.heart,'heart'),c=show(s.cadence,'cadence');seen.heart=seen.heart||h;seen.cadence=seen.cadence||c;$('ble').textContent='Capteurs connus uniquement · '+source.status().ble;
}
async function observe(signal){
 ck($('atRest').checked&&offline(),'CONDITIONS-SOURCE');await cacheProof(signal);active(signal);
 // Explicit at-rest read of the one pre-existing sensor-role setting;
 // no enumeration or modification of localStorage, no chooser or pairing.
 const roleStorage=Object.freeze({getItem:key=>{ck(key==='cyclocoach-known-ble-v1','CLE-CAPTEURS');return localStorage.getItem(key)}});
 source=createBrowserObservations({storage:roleStorage});seen={gps:false,heart:false,cadence:false};$('gps').textContent='GPS : en attente';$('heart').textContent=$('cadence').textContent='—';$('ble').textContent='';
 display('OBSERVATION-EN-COURS','Préparer les sources','Reste à l’arrêt. Annule si nécessaire.','Traitement…');await source.start({explicit:true,atRest:true});active(signal);
 display('OBSERVATION','Observation à l’arrêt','Aucune position ou mesure ne sera enregistrée. Termine quand tu souhaites ; arrêt automatique après 30 secondes.','Terminer le contrôle',finishObservation,()=>true,null);
 $('observations').hidden=false;update();watchTimer=setInterval(update,1000);deadline=setTimeout(()=>void run(finishObservation),30000)
}
async function stopObservation(){
 clearInterval(watchTimer);clearTimeout(deadline);watchTimer=deadline=null;if(stopping)return stopping;if(!source)return;
 const s=source;stopping=Promise.resolve(s.stop()).then(()=>{ck(s.status().state==='IDLE','CAPTEURS-ARRET-NON-PROUVE');if(source===s)source=null}).finally(()=>{stopping=null});return stopping
}
async function finishObservation(){
 const proven=seen??{gps:false,heart:false,cadence:false};display('ARRET-CAPTEURS','Arrêt des observations','Attends la libération des sources GPS et Bluetooth.','Traitement…');await stopObservation();
 const status=v=>v?'observé':'non observé (non validé)';
 proofText(baseProof()+'\nGPS : '+status(proven.gps)+'\nFC : '+status(proven.heart)+'\nCadence : '+status(proven.cadence));
 $('heart').textContent=$('cadence').textContent='—';$('gps').textContent='GPS : arrêté';seen=null;
 display('FIN-CONTROLE','Bilan à transmettre','Le contrôle s’est terminé sans créer de sortie réelle. Communique le bilan ci-dessus. L’absence de mesures à l’arrêt n’est pas une preuve de panne.','Revoir le contrôle capteurs',readySensors)
}
function networkChanged(){controls();if(!offline()){if(busy)controller?.abort();else if(phase==='OBSERVATION')void run(finishObservation)}}
window.addEventListener('online',networkChanged);window.addEventListener('offline',networkChanged);
document.addEventListener('visibilitychange',()=>{if(document.hidden){controller?.abort();if(source&&!busy){void stopObservation().then(()=>{proofText(baseProof()+'\nObservation interrompue (écran masqué), rien n’a été enregistré.');display('CAPTEURS-REVIEW','Observation interrompue','Ne reprends pas automatiquement.','Réessayer à l’arrêt',readySensors)}).catch(()=>{})}}controls()});
window.addEventListener('pagehide',()=>{controller?.abort();void stopObservation().catch(()=>{})});
void run(boot)
