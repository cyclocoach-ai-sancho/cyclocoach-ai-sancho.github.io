import {journal} from './session/diagnostic-v1.mjs';
import {cacheName,install} from './session/v7/install-observed-v1.mjs';
import {makePackage} from './session/package-r29-guided-v1.mjs';
import {save} from './session/storage-r29-guided-v1.mjs';
import {KNOWN_ARCHIVE} from '../coach-map-review/view.mjs';
import {diagnostic,prepareBatch,requestBatch,reviewBatchWeather} from './view-session-v1.mjs';
import {readBatch} from './batch-session-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),file=$('file');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-route-forecast/prepare-r29-guided.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let w,t,serial=0,attempt=0,stage='DEMARRAGE',busy=false;
const fmt=(x,n=1)=>x==null?'indisponible':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:n}).format(x),min=x=>x==null?'indisponible':fmt(x,0)+' min',el=(tag,s)=>{const a=document.createElement(tag);a.textContent=s;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function finish(code,msg,show=false){if(!['METEO-PARCOURS-OK','GPX-METEO-PARCOURS-OK'].includes(code))resetWeather();serial++;clearTimeout(t);w?.terminate();w=null;busy=false;file.disabled=!show;result.textContent='R29A3 · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
const status={'CONFORME-PROFIL':'Conforme aux critères comparés','HORS-OBJECTIF':'Hors critères','A-COMPLETER':'Données à compléter','TRACE-REFUSEE':'Trace refusée'};
const objectives={'FLUIDITE':'Fluidité — terrain roulant','ENDURANCE':'Endurance — profil intermédiaire','MONTEES':'Montées — exposition au relief','ENDURANCE-DUREE':'Endurance — durée de référence uniquement'};
const why={'ALTERNER-APRES-RELIEF-ELEVE':'Diversifier après un profil récent plus vallonné.','ALTERNER-APRES-RELIEF-FAIBLE':'Diversifier après un profil récent plus roulant, sans imposer une intensité.','REFERENCE-MEDIANE':'Référence centrale observée.','HISTORIQUE-RELIEF-INSUFFISANT':'Relief récent insuffisamment documenté.','CONTEXTE-OU-DUREE-INDISPONIBLE':'Contexte du jour ou durée insuffisante pour choisir une séance ; comparaison descriptive.'};
const checkName={'PLAT-DOUX':'0–2 %','PENTES-FORTES':'7 % et plus','MONTEES-CIBLES':'3–10 %'};
const depart={'NOEUD-PROCHE':'Nœud cartographique proche','HORS-COUVERTURE':'Départ hors couverture','DEPART-AMBIGU':'Départ cartographique ambigu','DEPART-ABSENT':'Départ absent'};
async function render(r,batch){const v=r.view,ref=r.refs;if(!v||v.activationAuthorized!==false||v.trainingValidated!==false||v.roadValidated!==false||v.navigationAuthorized!==false||v.weatherChecked!==false||ref.activationAuthorized!==false)throw Error('GARDE-FOU');
 const name=id=>{const x=batch?.items.find(a=>a.id===id);return x?x.name+' — '+x.nameTrace:'Boucle générée '+id.slice(1)};
 $('references').textContent='Références : '+min(ref.observedMinutes)+' ; '+(ref.speedKmh===null?'vitesse indisponible':fmt(ref.speedKmh)+' km/h observés')+'. '+(ref.target?(ref.basis==='EXEMPLE-CONTEXTE'?'Exemple contextuel : ':'Durée historique indicative : ')+min(ref.target.minutesMin)+' à '+min(ref.target.minutesMax)+'.':'Pas de cible complète ; profils descriptifs.');
 if(!ref.terrain||!Array.isArray(ref.constraints)||ref.trainingPrescribed!==false)throw Error('GARDE-FOU');
 $('objective').textContent=(ref.objective?objectives[ref.objective]:'Aucun objectif de séance proposé')+' — '+(why[ref.objectiveReason]??'Contexte à revoir');
 const lines=[ref.terrain.covered+' / '+ref.terrain.roadCount+' sorties route récentes avec couverture altimétrique ≥80 % ; '+ref.terrain.distinctDays+' journées distinctes.'];
 if(ref.reference)lines.push('Relief de référence : '+ref.reference.date+' ; couverture '+fmt(ref.reference.coverage*100,0)+' %.');
 for(const a of ref.terrain.types??[])lines.push(objectives[a.id]+' — sortie du '+a.ref.date+' ; 0–2 % : '+fmt(a.ref.gentle*100,0)+' % ; 3–10 % : '+fmt(a.ref.climb*100,0)+' % ; pente inconnue : '+fmt(a.ref.unknown*100,0)+' %.');
 for(const c of ref.constraints)lines.push(checkName[c.name]+' : '+(c.min===undefined?'au plus '+fmt(c.max*100,0):'au moins '+fmt(c.min*100,0))+' % du parcours.');
 const ac=r.altCoverage;if(ac&&ac.rides===ref.terrain.roadCount&&ac.strict===ref.terrain.covered){lines.push('Altitude valide : '+ac.valid+' / '+ac.records+' relevés ; '+ac.descriptive+' / '+ac.rides+' sorties avec géométrie descriptive ≥80 % ; '+ac.strict+' avec chronométrage strict et couverture ≥80 %. Chronométrages : '+Object.entries(ac.modes).map(([k,v])=>k+' '+v).join(' ; ')+'. Pente de chaussée non qualifiée.');}else throw Error('COUVERTURE');
 $('terrain').replaceChildren(...lines.map(s=>el('p',s)));
 $('departure').textContent=(v.departureMode==='PREMIER-GPX'?'Point commun : premier GPX. ':'Point de contrôle de la carte, non personnel. ')+(depart[v.departureReason]??'Départ à confirmer')+(v.departureGap===null?'':' ; '+fmt(v.departureGap)+' m à vol d’oiseau')+'. '+v.generatedCount+' boucle(s) générée(s), '+v.importedCount+' GPX.';
 const names=ids=>ids.map(name).join(' / ');
 $('selection').textContent=(v.profileChoiceIds.length?'Candidat(s) conformes aux critères indicatifs et corroborés par le graphe : '+names(v.profileChoiceIds):v.bestCandidateIds.length?'Meilleur(s) rapprochement(s) cartographique(s) et sportif(s), sans validation : '+names(v.bestCandidateIds):'Aucun choix validé ; profils conservés.')+(v.profileChoiceIds.length>1||v.bestCandidateIds.length>1?' (ex æquo)':'')+(v.limited||v.searchLimited?' Recherche partielle (budget atteint).':'')+(v.sportBestIds.length?' Meilleur profil sportif seul : '+names(v.sportBestIds)+'.':'');
 $('routes').replaceChildren(...v.rows.map(x=>{const a=el('article','');a.append(el('strong',name(x.id)),el('p',x.source==='generated'?'Généré localement':'GPX importé'));
  if(!x.profile?.valid){a.append(el('p','Profil refusé : '+(x.profile?.reason??'indisponible')));return a}
  a.append(el('p',fmt(x.profile.distanceKm,2)+' km ; '+min(x.profile.minutes)+' estimées ; D+ brut '+(x.profile.rawAscentMetres===null?'inconnu':fmt(x.profile.rawAscentMetres,0)+' m')+'.'),el('p',x.sport?status[x.sport.status]??x.sport.status:'Profil descriptif'),el('p',x.sameDeparture?'Départ proche du point commun.':'Départ différent ou inconnu.'),el('p',x.closed?'Boucle fermée à 30 m près.':'Trace non fermée ; hors choix de boucles.'),el('p',x.road?.continuous?'Correspondance continue possible.':x.road?.limited?'Contrôle cartographique partiel.':'Correspondance cartographique non corroborée.'));for(const c of x.sport?.checks??[])if(checkName[c.name])a.append(el('p',checkName[c.name]+' : '+(c.ok===true?'conforme':c.ok===false?'hors cible':'indéterminé')));const selected=r.sessionItems?.find(c=>c.id===x.id);if(selected){const b=el('button','Préparer ce parcours hors connexion');b.type='button';b.onclick=()=>prepareSelected(selected,x,batch);a.append(b)}return a}));
 $('refused').replaceChildren(...(batch?.refused??[]).map(a=>el('p',a.name+' : '+(a.reason==='DOUBLON'?'doublon exact ignoré':'GPX invalide'))));
 $('demo').hidden=!r.fixture;
 if(r.fixture){const d=r.fixture;if(!d.passed||d.picked!=='MONTEE')throw Error('CONTROLE');$('simulation').textContent='Contrôle fictif réussi : à durée identique, la trace en montée est retenue pour le relief demandé ; le plat est hors cible, l’altitude absente reste indéterminée.'}
 const localSerial=serial;if(r.fixture){const diagnosticResult=await diagnostic(Date.now());if(!diagnosticResult.passed)throw Error('CONTROLE-METEO');if(serial!==localSerial)return;$('simulation').append(document.createTextNode(' Préparation météo fictive réussie : traces inversées, même départ temporel, deux plans directionnels distincts, aucun appel réseau.'))}await prepareWeather(r,name);if(serial!==localSerial)return;
 $('view').hidden=false;finish(r.mode==='read'?'METEO-PARCOURS-OK':'GPX-METEO-PARCOURS-OK','Lecture terminée ; aucune écriture ni envoi.',true);
}
function start(batch){try{const active=new Worker('./worker-session-v2.mjs',{type:'module'});w=active;active.onmessage=({data:r})=>{if(w!==active)return;try{if(r.progress){stage=r.stage;info.textContent=r.progress;return}if(r.status==='OK'){const s=serial;render(r,batch).catch(()=>{if(s===serial)finish('REVIEW-AFFICHAGE','Conserve les copies.')});return}if(r.status==='ABSENT'){finish('CARTE-ABSENTE','Carte locale absente ; conserve tes copies.');return}if(r.retryable&&!attempt++){active.terminate();start(batch);return}finish('REVIEW-'+r.reason,'Conserve les copies.')}catch(e){finish('REVIEW-AFFICHAGE-'+(e.message==='GARDE-FOU'?'GARDE-FOU':e.message==='CONTROLE'?'CONTROLE':'AUTRE'),'Conserve les copies.')}};active.onerror=()=>finish('REVIEW-WORKER-'+stage,'Lecture indisponible.');active.onmessageerror=()=>finish('REVIEW-TRANSFERT','Lecture indisponible.');active.postMessage({type:batch?'compare':'read',items:batch?batch.items.map(({id,item})=>({id,item})):[]})}catch{finish('REVIEW-DEMARRAGE','Lecture indisponible.')}}
async function launch(fixture){if(busy)return;resetWeather();busy=true;const id=++serial;attempt=0;file.disabled=true;result.textContent='';$('routes').replaceChildren();$('refused').replaceChildren();$('selection').textContent='';$('departure').textContent='';$('demo').hidden=true;
 t=setTimeout(()=>finish('TIMEOUT','Conserve les copies.',!fixture),300000);action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.',!fixture));
 if(fixture){start(null);return}
 try{info.textContent='Lecture des GPX…';const files=Array.from(file.files),batch=await readBatch(files);batch.files=files;if(serial!==id)return;
 if(!batch.items.length){$('refused').replaceChildren(...batch.refused.map(x=>el('p',x.name+' : GPX invalide')));finish('GPX-REFUSES','Aucun tracé lisible.',true);return}
 start(batch);
 }catch(e){if(serial===id)finish('GPX-REVIEW-'+(['LOT','TAILLE','POINTS','TRACES'].includes(e.message)?e.message:'FICHIER'),'Lot refusé ; conserve les originaux.',true)}
}
file.onchange=()=>{if(!busy&&!preparingSession){resetWeather();result.textContent='';$('routes').replaceChildren();$('refused').replaceChildren();$('selection').textContent='';$('departure').textContent='';$('demo').hidden=true;action('Comparer mes GPX et préparer la météo',file.files.length?()=>launch(false):null);info.textContent=file.files.length+' fichier(s) sélectionné(s).'}};
window.addEventListener('pagehide',()=>{resetWeather();serial++;clearTimeout(t);w?.terminate();w=null;file.value=''});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Comparer et préparer un parcours',()=>launch(true));else info.textContent='Adresse non autorisée ou cache actif.';

let weatherSerial=0,weatherController=null,expiryTimer=null;
const weatherGo=$('weatherGo'),weatherLabel='Consulter les prévisions des mailles affichées';
const date=x=>new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'}).format(x);
function resetWeather(){weatherSerial++;weatherController?.abort();clearTimeout(expiryTimer);weatherGo.disabled=true;weatherGo.textContent=weatherLabel;weatherGo.onclick=null;$('weatherInfo').textContent='Aucune prévision consultée.';$('weatherPlans').replaceChildren();$('weatherResults').replaceChildren();$('cells').textContent=''}
async function prepareWeather(r,name){
 resetWeather();const seq=weatherSerial;
 if(r.weatherOmitted){$('weatherInfo').textContent=r.weatherOmitted+' candidats corroborés : limite de 3 dans ce pilote, aucune comparaison météo partielle imposée.';return}
 const p=await prepareBatch(r.weatherItems,r.reference,Date.now());if(seq!==weatherSerial)return;
 $('weatherInfo').textContent=p.rows.length?p.rows.length+' parcours préparé(s), '+p.requests+' requête(s) au maximum. Aucun appel réseau effectué.':'Aucun parcours avec préparation météo disponible.';
 $('weatherPlans').replaceChildren(...p.rows.map(x=>el('p',name(x.id)+' : '+date(x.start)+' – '+date(x.end)+' · '+x.cells.length+' maille(s).')),...p.refused.map(x=>el('p',name(x.id)+' : préparation météo indisponible.')));
 $('cells').textContent=p.rows.map(x=>name(x.id)+' : '+x.cells.map(c=>c.key).join(' ; ')).join(' | ');
 if(!p.rows.length)return;weatherGo.disabled=false;
 weatherGo.onclick=async()=>{if(seq!==weatherSerial)return;weatherGo.textContent='Interrompre la consultation';weatherController=new AbortController();weatherGo.onclick=()=>weatherController.abort();file.disabled=true;$('weatherInfo').textContent='Consultation consentie…';
 try{const values=await requestBatch(p,{explicit:true,revisions:p.rows.map(x=>[x.id,x.revision])},{signal:weatherController.signal});if(seq!==weatherSerial)return;
 const show=()=>{if(seq!==weatherSerial)return;const v=reviewBatchWeather(p,values,r.view,Date.now());$('weatherResults').replaceChildren(...v.rows.map(({id,result:q},i)=>{const a=el('article',''),w=q?.weather; a.append(el('strong',name(id)),el('p',({DEFAVORABLE:'Prévision défavorable',PRUDENCE:'Prudence',INCONNU:'Prévision inconnue ou incomplète','SANS-SEUIL':'Aucun seuil pilote franchi'})[v.status[i].status]));if(w)a.append(el('p','Vent face '+fmt(w.distancesVentKm.face)+' km / dos '+fmt(w.distancesVentKm.dos)+' km / latéral '+fmt(w.distancesVentKm.lateral)+' km ; rafales max '+fmt(w.rafalesMax)+' km/h ; pluie probable max '+fmt(w.probabilitePrecipMax)+' %.'));return a}));$('weatherInfo').textContent=v.complete?'Prévisions complètes sur les candidats comparés. '+(v.remaining.length?'Candidats déjà conformes au profil, sans seuil météo franchi : '+v.remaining.map(name).join(' / ')+'.':'Aucun candidat supplémentaire validé.'):'Prévisions partielles ou périmées : aucun classement météo complet.';};
 show();const expiry=Math.min(...values.map(x=>x.result.expiresAt??Infinity));if(Number.isFinite(expiry))expiryTimer=setTimeout(show,Math.max(1,expiry-Date.now()));
 }catch{if(seq===weatherSerial)$('weatherInfo').textContent='Consultation indisponible ou créneau périmé ; relance une comparaison locale.'}
 finally{if(seq===weatherSerial){weatherGo.disabled=true;weatherGo.textContent='Consultation terminée';weatherGo.onclick=null;file.disabled=false}}};
}

let preparingSession=false,log=journal();
const diagnosticButton=$('copyDiagnostic');
diagnosticButton.onclick=async()=>{const v=log.exportText();try{await navigator.clipboard.writeText(v);diagnosticButton.textContent='Diagnostic copié'}catch{$('diagnosticText').hidden=false;$('diagnosticText').textContent=v}};
navigator.serviceWorker?.addEventListener('controllerchange',()=>log.observe('controller-change',null,navigator.serviceWorker.controller));

function timed(p,ms,code){let timer;return Promise.race([p,new Promise((_,no)=>{timer=setTimeout(()=>no(Error(code)),ms)})]).finally(()=>clearTimeout(timer))}
function prepareRecord(input,progress){return new Promise((ok,no)=>{const worker=new Worker('./worker-prepare-session-v2.mjs',{type:'module'});let phase='CARTE',closed=false;const finish=(error,record)=>{if(closed)return;closed=true;clearTimeout(timer);worker.terminate();error?no(Error(error)):ok(record)};const timer=setTimeout(()=>finish('DELAI-'+phase),90000);worker.onmessage=({data})=>{if(data.progress){phase=data.stage;progress(data.progress);return}finish(data.status==='OK'?null:'REVIEW-'+data.stage,data.record)};worker.onerror=()=>finish('WORKER-'+phase);worker.onmessageerror=()=>finish('TRANSFERT-'+phase);try{worker.postMessage(input)}catch{finish('TRANSFERT-'+phase)}})}
async function prepareSelected(selected,row,batch){
 if(preparingSession||busy)return;if(!navigator.onLine){info.textContent='Reconnecte Internet avant de préparer ce parcours.';return}preparingSession=true;const buttons=[...$('routes').querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);file.disabled=true;$('weatherGo').disabled=true;go.disabled=true;let phase='TRACE';
 try{
  log=journal();diagnosticButton.disabled=false;diagnosticButton.textContent='Copier le diagnostic local';log.add('prepare-start',{controller:!!navigator.serviceWorker?.controller});log.add('trace-start',{stage:'TRACE'});resetWeather();result.textContent='R29A3 · PREPARATION-EN-COURS · NON-ACTIVE';info.textContent='1/4 — Vérification du tracé…';
  const originalItem=batch?.items.find(i=>i.id===selected.id),original=originalItem?batch.files[originalItem.fileIndex]:null;
  const record=await timed(makePackage({item:selected.item,source:row.source,original,originalDigest:originalItem?.originalDigest??null,traceIndex:originalItem?.traceIndex??null,cacheRevision:cacheName,mapDigest:KNOWN_ARCHIVE}),30000,'DELAI-TRACE');
  log.add('trace-ok',{stage:'TRACE'});phase='CARTE';log.add('map-start',{stage:phase});info.textContent='2/4 — Relecture de la carte locale…';await prepareRecord({trace:record.trace},msg=>{info.textContent=msg});
  log.add('map-ok',{stage:'CARTE'});phase='CACHE';log.add('cache-start',{stage:phase});info.textContent='3/4 — Installation des ressources hors connexion…';
  const url=await install(step=>{info.textContent='3/4 — '+step},log);log.add('cache-ok',{stage:'CACHE'});
  phase='STOCKAGE';log.add('storage-start',{stage:phase});info.textContent='4/4 — Enregistrement et relecture…';
  const id=await timed(save(record,cacheName,{explicit:true}),30000,'DELAI-STOCKAGE');
  log.add('storage-ok',{stage:'STOCKAGE'});info.textContent='Parcours préparé ; ouverture de la session.';location.assign(url+'#'+id);
 }catch(e){const reason=/^(?:DELAI|REVIEW|WORKER|TRANSFERT)-[A-Z-]+$/.test(e.message)?e.message:phase+'-'+(['RESEAU','CACHE','PORTEE','INSTALLATION','CONTROLEUR','ECRITURE','RELECTURE','OCCUPE','BASE','LECTURE','CONSENTEMENT'].includes(e.message)?e.message:'CONTROLE');log.add('failure',{reason,stage:phase});result.textContent='R29A3 · '+(reason.startsWith('REVIEW-')?reason:'REVIEW-'+reason)+' · NON-ACTIVE';info.textContent='Préparation incomplète. Conserve tes fichiers. Recharge la page en ligne pour une nouvelle tentative.';copy()}
 finally{preparingSession=false}
}
