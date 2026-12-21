import {assertBankScope} from '../r32u/bank-scope.mjs';
import {acquireRecorderLease} from '../r32t/browser-observations.mjs';
import {recoveryAwareSourceIdbV5} from '../../startup/recovery-source-v5.mjs';
import {inspectOrigin} from '../../origin-backup/inventory-v5.mjs';
import {listPrepared} from '../../coach-route-forecast/session/r32j/source.mjs';
import {read as readPrepared} from '../../coach-route-forecast/session/storage-r29-multi-v1.mjs';
import {createNativeActivityDeviceBank} from '../r32u/device-store-bank.mjs';
import {createCoachReportDeviceBank} from '../r32x/device-report-bank.mjs';
import {prepareGeneratedRoute,reviewFourConfigurations} from '../../coach-route-forecast/route-use-v4/four-configurations.mjs';
import {captureFiles,inspectPlan,inspectGPXBatch,bindGPXChoices,inspectTerrainManifest,openTerrain,limits} from './intake.mjs';
import {renderProfile,renderRouteReview} from './profile-view.mjs';
import {renderReport} from '../banc-r32y/report-view.mjs';
const $=id=>document.getElementById(id),go=$('go'),stop=$('stop'),scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href,ck=(v,m)=>{if(!v)throw Error(m)};
const panels=['menu','planPanel','generatedPanel','gpxPanel','savedPanel','terrainChoicePanel','manifestPanel','tilesPanel','reviewPanel','nativePanel','chosenPanel'];
let phase='CACHE',prepared=false,busy=false,task=null,action=null,valid=()=>true,recover=null,mode=null,plan=null,gpx=[],gen=[],refs=[],names=new Map(),activityId=null,manifestFile=null,manifest=null,terrain=null,review=null;
const active=s=>ck(!s?.aborted&&!document.hidden,'ACTION-A-L-ARRET');
function display(s,title,info,visible=[],label='Continuer',fn=null,ok=()=>true,onError=null){
 phase=s;$('result').textContent='R32AA · '+s+' · NON-ACTIVE';$('title').textContent=title;$('info').textContent=info;
 for(const id of panels)$(id).hidden=!visible.includes(id);go.textContent=label;action=fn;valid=ok;recover=onError;controls()
}
function controls(){
 let allowed=false;try{allowed=!!action&&valid()}catch{}
 go.disabled=busy||!allowed||document.hidden;stop.disabled=busy?!task:!prepared;
 for(const field of document.querySelectorAll('input,select'))field.disabled=busy
}
const problem=e=>{const s=String(e?.message??'ERREUR');return /^[A-Z0-9-]{1,120}$/.test(s)?s:'FICHIER-OU-TRAITEMENT-INVALIDE'};
async function run(fn,onError=recover){
 if(busy||!fn)return;busy=true;task=new AbortController();controls();
 try{active(task.signal);await fn(task.signal)}
 catch(e){const code=task.signal.aborted?'INTERROMPU':problem(e);if(['CACHE-INTEGRITE','CONTROLEUR','DELAI-CACHE'].includes(code)){prepared=false;clearState();display('CACHE-REVIEW','Ressources non vérifiées','Préparation impossible : '+code+'.',[],'Préparer les ressources',install)}else if(!prepared)display('CACHE-REVIEW','Ressources non vérifiées','Préparation impossible : '+code+'.',[],'Préparer les ressources',install);else if(onError)onError(code);else menu('Opération refusée : '+code+'. Aucune donnée modifiée.')}
 finally{busy=false;task=null;controls()}
}
go.onclick=()=>void run(action);stop.onclick=()=>{if(busy){task?.abort();return}if(prepared)menu('Préparation annulée ; aucune donnée modifiée.')};
function resetInputs(){for(const id of ['planFile','gpxFiles','manifestFile','tiles'])$(id).value='';$('manifestSha').value='';$('planSummary').textContent='';$('gpxChoices').replaceChildren();$('generatedList').replaceChildren();$('activity').replaceChildren();$('review').replaceChildren();$('nativeTerrain').replaceChildren();$('report').replaceChildren();$('chosen').textContent=''}
function clearState(){mode=null;plan=null;gpx=[];gen=[];refs=[];names=new Map();activityId=null;manifestFile=null;manifest=null;terrain=null;review=null;resetInputs()}
function menu(message='Choisis une configuration. Les données restent locales, aucune activation.'){clearState();display('CACHE-OK','Préparer une sortie',message,['menu'],'Continuer',choose)}
async function cacheProof(signal){
 const worker=navigator.serviceWorker?.controller;ck(!signal?.aborted&&worker?.scriptURL===script,'CONTROLEUR');const c=new MessageChannel();let timer,cancel;
 try{const p=await new Promise((ok,no)=>{timer=setTimeout(()=>no(Error('DELAI-CACHE')),30000);cancel=()=>no(Error('INTERROMPU'));signal?.addEventListener('abort',cancel,{once:true});c.port1.onmessage=e=>ok(e.data);if(signal?.aborted)cancel();else worker.postMessage({type:'R32AA-PROOF'},[c.port2])});
 ck(!signal?.aborted&&navigator.serviceWorker?.controller===worker&&p?.status==='OK'&&/^cyclocoach-native-r32aa-v1-[a-f0-9]{16}$/.test(p.cacheName)&&Number.isSafeInteger(p.count)&&p.count>0,'CACHE-INTEGRITE');return p
 }finally{clearTimeout(timer);if(cancel)signal?.removeEventListener('abort',cancel);c.port1.close()}
}
async function boot(signal){
 try{assertBankScope();ck(window.top===window.self&&location.pathname===scope.pathname+'index.html','BANC-LOCAL-UNIQUEMENT')}catch{display('BANC-VERROUILLE','Préparation non activée','Ce banc est réservé aux vérifications locales isolées. Aucune donnée n’est ouverte.',[],'Indisponible');return}
 if(navigator.serviceWorker?.controller?.scriptURL!==script){display('CACHE-A-PREPARER','Préparation hors connexion','Prépare les ressources publiques avant le test local.',[],'Préparer les ressources',install);return}
 const p=await cacheProof(signal);prepared=true;menu(p.count+' ressources locales vérifiées.')
}
async function install(signal){
 assertBankScope();ck(navigator.onLine&&navigator.serviceWorker&&window.top===window.self,'RESEAU-OU-CONTEXTE');
 const previous=await navigator.serviceWorker.getRegistration(scope.href);ck(!previous||previous.scope===scope.href&&[previous.active,previous.installing,previous.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){ck(!signal.aborted&&Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 try{await cacheProof(signal)}catch{const c=new MessageChannel();try{await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('DELAI-CACHE')),60000);c.port1.onmessage=e=>{clearTimeout(timer);e.data?.ok?ok():no(Error('CACHE-REPARATION'))};navigator.serviceWorker.controller.postMessage({type:'R32AA-REPAIR'},[c.port2])})}finally{c.port1.close()}}
 await boot(signal)
}
async function sourceInventory(signal){const idb=await recoveryAwareSourceIdbV5({explicit:true,signal}),inv=await inspectOrigin({explicit:true,idb});ck(inv.unknownDatabases.length===0&&inv.unknownLocalKeys.length===0,'SOURCES-NON-QUALIFIEES');return {idb,inv}}
async function withRead(signal,fn){
 active(signal);const release=await acquireRecorderLease();try{active(signal);await cacheProof(signal);const inventory=await sourceInventory(signal);active(signal);const r=await fn(inventory);active(signal);await sourceInventory(signal);return r}finally{release()}
}
async function choose(signal){
 mode=$('mode').value;display('PREPARATION-EN-COURS','Contrôle préalable','Vérification des ressources.',[],'Traitement…');await cacheProof(signal);
 if(mode==='TRAINING-GENERATED'||mode==='TRAINING-IMPORTED')showPlan();
 else if(mode==='FREE-GPX')showGPX();else if(mode==='FREE-GPS')await showSaved(signal);else throw Error('MODE')
}
function inputCapture(input,options,fn,fail){
 if(busy||document.hidden)return;let reading;
 try{const files=[...input.files];if(!files.length)return;reading=captureFiles(files,options)}catch(e){input.value='';fail(problem(e));return}
 // Reads are already initiated, before run / cache proof / lease.
 input.value='';void run(async signal=>{const result=await reading;active(signal);await fn(result,signal)},fail)
}
function showPlan(error=''){
 plan=null;$('planSummary').textContent='';display('PLAN-SELECTION','Plan d’entraînement déclaré',error?'Plan refusé : '+error+'. Sélectionne à nouveau le plan.':'Sélectionne le fichier du plan déjà préparé. Aucune séance ne sera inventée.',['planPanel'],'Sélectionner le plan',null)
}
$('planFile').onchange=()=>{if(!['PLAN-SELECTION','PLAN-PRET'].includes(phase))return;inputCapture($('planFile'),{count:1,each:limits.plan},async(files,signal)=>{
 display('PLAN-EN-COURS','Lecture du plan','Contrôle des critères et de l’empreinte.',[],'Traitement…');await cacheProof(signal);plan=await inspectPlan(files[0],{signal});$('planSummary').textContent=plan.workout.objective+' · '+plan.workout.criteria.length+' critère(s) · SHA-256 '+plan.digest.slice(0,12)+'. Émission par le coach non attestée.';
 display('PLAN-PRET','Plan déclaré relu','Critères structurés disponibles pour une comparaison descriptive.',['planPanel'],'Choisir les parcours',nextRoutes,()=>!!plan,showPlan)
 },showPlan)};
async function nextRoutes(signal){ck(plan,'PLAN-ABSENT');if(mode==='TRAINING-IMPORTED')showGPX();else await listGenerated(signal)}
async function listGenerated(signal){
 display('PARCOURS-LISTE-EN-COURS','Parcours déjà préparés','Inventaire local R29A5 en lecture seule.',[],'Traitement…');
 gen=(await withRead(signal,({idb})=>listPrepared({explicit:true,idb}))).filter(x=>x.source==='generated');const box=$('generatedList');box.replaceChildren();
 for(const [i,r] of gen.entries()){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.dataset.index=String(i);check.onchange=controls;label.className='choice';label.append(check,document.createTextNode(' Boucle '+(i+1)+' · '+(r.distanceM/1000).toFixed(2)+' km · '+r.points+' points'));box.append(label)}
 display('PARCOURS-GENERES','Parcours proposés déjà préparés',gen.length?'Coche les boucles à comparer. Chaque paquet sera relu.':'Aucune boucle générée R29A5 disponible. Prépare d’abord un parcours dans le module existant.',['generatedPanel'],'Contrôler les parcours cochés',bindGenerated,()=>!!box.querySelector('input:checked'),code=>{display('PARCOURS-GENERES','Parcours à revoir','Contrôle refusé : '+code+'. Aucun parcours retenu.',['generatedPanel'],'Contrôler les parcours cochés',bindGenerated,()=>!!box.querySelector('input:checked'))})
}
async function bindGenerated(signal){
 const selected=[...$('generatedList').querySelectorAll('input:checked')].map(e=>Number(e.dataset.index));ck(selected.length>0&&selected.length<=6,'PARCOURS');
 display('PARCOURS-RELECTURE','Relire les paquets','Vérification de leur empreinte et géométrie candidate.',[],'Traitement…');
 const out=await withRead(signal,async()=>{const result=[];for(const i of selected){active(signal);const ref=gen[i],record=await readPrepared(ref.id,ref.revision);ck(record?.id===ref.id&&record.meta.source==='generated','PARCOURS-EMPREINTE');const id='boucle-'+(i+1);const c=await prepareGeneratedRoute(record.trace,{id,explicit:true,signal});result.push({c,name:'Boucle '+(i+1)+' · paquet '+record.id.slice(0,12),recordId:record.id,cacheRevision:record.meta.cacheRevision})}return result});
 refs=out.map(x=>x.c);names=new Map(out.map(x=>[x.c.id,x.name]));showTerrainChoice()
}
function showGPX(error=''){
 refs=[];gpx=[];$('gpxChoices').replaceChildren();$('gpxFiles').multiple=mode==='TRAINING-IMPORTED';display('GPX-SELECTION','Sélectionner les GPX',error?'GPX refusé : '+error+'. Recommence la sélection.':mode==='FREE-GPX'?'Choisis un GPX pour une sortie libre.':'Choisis les GPX à comparer au plan.',['gpxPanel'],'Sélectionner les fichiers',null)
}
$('gpxFiles').onchange=()=>{if(!['GPX-SELECTION','GPX-PRETS'].includes(phase))return;inputCapture($('gpxFiles'),{count:mode==='FREE-GPX'?1:limits.gpxCount,each:limits.gpxEach,total:limits.gpxTotal},async(files,signal)=>{
 display('GPX-EN-COURS','Lecture des originaux','Contrôle des GPX et des empreintes.',[],'Traitement…');await cacheProof(signal);const result=await inspectGPXBatch(files,{signal});gpx=result.items;const box=$('gpxChoices');box.replaceChildren();
 for(const f of gpx){const div=document.createElement('div'),label=document.createElement('label'),select=document.createElement('select');div.className='choice';label.textContent=f.name+' · SHA-256 '+f.initial.originalSha256.slice(0,12);select.dataset.id=f.id;select.onchange=controls;select.setAttribute('aria-label','Élément du GPX '+f.name);div.append(label,select);
  if(f.initial.status==='PREPARED')select.append(new Option('Élément '+(f.initial.itemIndex+1),'0'));
  else{select.append(new Option('Choisir un élément',''));for(const x of f.initial.choices)select.append(new Option((x.name||'Élément '+(x.index+1))+' · '+x.type+' · '+x.points+' points',String(x.index)))}
  box.append(div)}
 display('GPX-PRETS','Originaux relus',gpx.length+' GPX distinct(s). '+(result.duplicates?result.duplicates+' doublon(s) exact(s) ignoré(s). ':'')+'Choisis explicitement chaque élément si nécessaire.',['gpxPanel'],'Analyser les éléments choisis',bindImported,()=>gpx.length>0&&[...box.querySelectorAll('select')].every(e=>e.value!==''),showGPX)
 },showGPX)};
async function bindImported(signal){
 const choices=[...$('gpxChoices').querySelectorAll('select')].map(e=>Number(e.value));display('GPX-RELECTURE','Vérifier les éléments','L’original et l’élément choisi restent distincts.',[],'Traitement…');refs=await bindGPXChoices(gpx,choices,{signal});names=new Map(gpx.map(f=>[f.id,f.name]));showTerrainChoice()
}
async function showSaved(signal){
 display('ACTIVITES-LECTURE','Sorties GPS arrêtées','Relecture de l’inventaire durable.',[],'Traitement…');
 const rows=await withRead(signal,async()=>{const store=createNativeActivityDeviceBank({explicit:true});try{return (await store.list()).filter(h=>h.status==='STOPPED').sort((a,b)=>b.startAt-a.startAt)}catch(e){if(e.message==='DATABASE-ABSENT')return [];throw e}});
 const select=$('activity');select.replaceChildren(new Option('Choisir une sortie',''),...rows.map(r=>new Option(new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(r.startAt),r.id)));select.onchange=controls;
 if(!rows.length){display('ACTIVITY-RECORDING-REQUIRED','Aucune sortie GPS enregistrée','Enregistre d’abord une sortie dans le banc R32Y. Aucun journal n’est créé ici.',[],'Revenir au menu',()=>menu());return}
 display('ACTIVITES-PRETES','Choisir une sortie GPS',rows.length+' activité(s) STOP. Le rapport d’origine ne sera pas remplacé.',['savedPanel'],'Examiner cette sortie',()=>{activityId=select.value;ck(activityId,'ACTIVITY-ABSENT');showTerrainChoice()},()=>!!select.value)
}
function showTerrainChoice(error=''){
 terrain=null;manifest=null;manifestFile=null;$('manifestFile').value='';$('manifestSha').value='';$('tiles').value='';$('terrainChoice').value='none';
 display('MNT-CHOIX','Altitude du parcours',error?'Contrôle non abouti : '+error+'. Choisis de nouveau le complément.':'L’altitude existante reste prioritaire si son profil est complet. Le MNT local est facultatif.',['terrainChoicePanel'],'Continuer',terrainNext,()=>true,showTerrainChoice)
}
async function terrainNext(signal){if($('terrainChoice').value==='none'){terrain=null;await calculate(signal)}else showManifest()}
function showManifest(error=''){
 manifest=null;manifestFile=null;$('manifestSummary').textContent='';$('manifestFile').value='';
 display('MNT-MANIFESTE','Sélectionner le manifeste',error?'Manifeste refusé : '+error+'. Sélectionne-le de nouveau.':'Sélectionne le manifeste et sa référence SHA-256 distincte. Fichier R20D sources.json ou manifeste MNT local.',['manifestPanel'],'Vérifier le manifeste',checkManifest,()=>!!manifestFile&&/^[a-f0-9]{64}$/.test($('manifestSha').value.trim().toLowerCase()),showManifest)
}
$('manifestSha').oninput=controls;
$('manifestFile').onchange=()=>{if(phase!=='MNT-MANIFESTE')return;inputCapture($('manifestFile'),{count:1,each:limits.manifest},async(files,signal)=>{
 active(signal);manifestFile=files[0];$('manifestSummary').textContent='Manifeste reçu en mémoire : '+manifestFile.name+'. Empreinte attendue nécessaire.';controls()
 },showManifest)};
async function checkManifest(signal){
 const file=manifestFile,sha=$('manifestSha').value.trim().toLowerCase();display('MNT-MANIFESTE-LECTURE','Contrôler le manifeste','Comparaison de l’empreinte attendue.',[],'Traitement…');await cacheProof(signal);manifest=await inspectTerrainManifest(file,sha,{signal});manifestFile=null;$('manifestSha').value='';showTiles()
}
function showTiles(error=''){
 terrain=null;$('tiles').value='';$('tilesSummary').textContent=manifest.tileIds.length+' dalle(s) attendue(s) : '+manifest.tileIds.join(' · ');
 display('MNT-DALLES','Sélectionner les dalles',error?'Dalles refusées : '+error+'. Sélectionne le jeu complet.':'Manifeste relu. Sélectionne tous les TIFF référencés, sans fichier supplémentaire.',['tilesPanel'],'Sélectionner les dalles',null)
}
$('tiles').onchange=()=>{if(!['MNT-DALLES','MNT-PRET'].includes(phase)||!manifest)return;inputCapture($('tiles'),{count:limits.tiles,each:limits.tileEach,total:limits.tileTotal},async(files,signal)=>{
 display('MNT-DALLES-LECTURE','Vérifier les dalles','Contrôle exact des octets et du format local. Aucune requête externe.',[],'Traitement…');await cacheProof(signal);terrain=await openTerrain(manifest,files,{signal});$('tilesSummary').textContent=terrain.tiles+' dalle(s) vérifiée(s) · '+terrain.cells.toLocaleString('fr-FR')+' cellules · '+(terrain.binaryBytes/1048576).toFixed(1)+' Mio. Source et datum vertical déclarés, non attestés.';
 display('MNT-PRET','Relief local candidat','Dalles relues en mémoire. La pente de chaussée n’est pas qualifiée.',['tilesPanel'],'Analyser',calculate,()=>!!terrain,showTerrainChoice)
 },showTiles)};
async function calculate(signal){
 display('ANALYSE-EN-COURS','Calcul descriptif','Contrôle des sources et comparaison locale, à l’arrêt.',[],'Traitement…');
 const common={explicit:true,terrain,explicitTerrain:!!terrain,signal};
 if(mode==='FREE-GPS'){
  const result=await withRead(signal,async()=>{const store=createNativeActivityDeviceBank({explicit:true}),bank=createCoachReportDeviceBank({nativeStore:store,explicit:true}),r=await reviewFourConfigurations(mode,{...common,store,activityId});const current=await bank.read(activityId);ck(!current||current.verified&&current.report.sourceHead===r.sourceHead,'RAPPORT-EMPREINTE');return {r,current}});
  const r=result.r;review=r;$('nativeTerrain').replaceChildren();if(r.localTerrainProfile){const h=document.createElement('p');h.textContent='MNT sur la géométrie de roulage observée uniquement ; ni fusion avec le GPS ni D+ total imputé.';$('nativeTerrain').append(h);renderProfile($('nativeTerrain'),r.localTerrainProfile.profile)}
  $('nativeStatus').textContent=result.current?'Rapport existant vérifié, conservé sans modification.':'Aperçu du rapport natif en 12 rubriques, sans FIT/historique, non sauvegardé.';renderReport($('report'),result.current?.report??r.report);
  display('ACTIVITE-ANALYSEE','Analyse de la sortie libre','Journal STOP relu, aucune nouvelle activité ni remplacement du rapport.',['nativePanel'],'Revenir au menu',()=>menu());return
 }
 ck(refs.length>0,'PARCOURS');review=await withRead(signal,()=>reviewFourConfigurations(mode,{...common,candidates:refs,workout:plan?.workout??null}));ck(review.activationAuthorized===false&&!review.actualActivityCreated,'ACTIVATION');
 renderRouteReview($('review'),review,names);
 const message=review.trainingAssessment==='NOT-APPLICABLE'?'Sortie libre : profil descriptif, aucun objectif prescrit.':review.selectedId?'Une correspondance descriptive aux critères déclarés, sans validation sportive.':review.trainingAssessment==='TIE-REVIEW'?'Égalité non départagée : aucun choix imposé.':'Aucun parcours suffisamment conforme aux critères déclarés.';
 display('PARCOURS-ANALYSES','Résultats',message,['reviewPanel'],review.selectedId?'Retenir pour contrôle':'Revenir au menu',review.selectedId?confirmChoice:()=>menu(),()=>true,showTerrainChoice)
}
async function confirmChoice(signal){
 ck(review?.selectedId&&refs.some(x=>x.id===review.selectedId)&&review.activationAuthorized===false,'CHOIX-ABSENT');active(signal);await cacheProof(signal);const row=review.rows.find(x=>x.id===review.selectedId),identity=row.routeIdentity;
 ck(row&&(mode==='FREE-GPX'||row.profileConforms===true),'CHOIX-REFUSE');$('chosen').textContent=(names.get(row.id)??row.id)+' · '+(identity.originalSha256??identity.generatedDigest).slice(0,12)+'. Choix descriptif en mémoire uniquement, non enregistré, non navigable ; vérifier la route réelle.';
 display('CHOIX-DESCRIPTIF','Parcours retenu pour contrôle','Le tracé original reste inchangé. Aucune validation sportive ou routière.',['chosenPanel','reviewPanel'],'Revenir au menu',()=>menu())
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)task?.abort();controls()});window.addEventListener('pagehide',()=>{task?.abort();clearState()});
run(boot);
