import {readBatch,fixtureFiles} from './batch.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),file=$('file');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-gpx-choice-r27q/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let w,t,serial=0,attempt=0,stage='DEMARRAGE',busy=false;
const fmt=(x,n=1)=>x===null?'indisponible':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:n}).format(x),el=(tag,s)=>{const a=document.createElement(tag);a.textContent=s;return a},min=x=>x===null?'indisponible':fmt(x,0)+' min';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function finish(code,msg,show=false){serial++;clearTimeout(t);w?.terminate();w=null;busy=false;file.disabled=!show;result.textContent='R27Q · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
const status={'CONFORME-PROFIL':'Conforme aux critères comparés','HORS-OBJECTIF':'Hors critères','A-COMPLETER':'Données à compléter','TRACE-REFUSEE':'Trace refusée'};
const checkName={'DUREE-ESTIMEE':'Durée estimée','DPLUS-BRUT-GPX':'D+ brut du GPX','PENTES-CIBLES':'Distance dans les pentes cibles','PENTES-7%-ET-PLUS':'Distance en pente ≥7 %'};
function render(r,batch){
 const v=r.view,ref=r.refs;if(!v||v.activationAuthorized!==false||v.trainingValidated!==false||v.roadValidated!==false||v.navigationAuthorized!==false||ref.activationAuthorized!==false)throw Error('GARDE-FOU');
 if(r.fixture&&(v.refs.basis!=='FICTIF'||v.profileSelectedId!=='F2-T1'))throw Error('CONTROLE-FICTIF');
 $('references').textContent='Durée historique : '+min(ref.observedMinutes)+(ref.observedDate?' ('+ref.observedDate+')':'')+' ; vitesse : '+(ref.speedKmh===null?'indisponible':fmt(ref.speedKmh)+' km/h')+(ref.speedDate?' ('+ref.speedDate+')':'')+' ; exemple contextuel : '+min(ref.exampleMinutes)+'.';
 $('heading').textContent=r.fixture?'Contrôle — GPX fictifs':'Tes GPX importés';
 const p=v.refs,tar=p.target;
 $('target').textContent=tar?(r.fixture?'Objectif fictif : ':p.basis==='EXEMPLE-CONTEXTE'?'Exemple contextuel de durée : ':'Comparaison avec une durée observée, sans prescription : ')+min(tar.minutesMin)+' à '+min(tar.minutesMax)+' ; '+fmt(tar.speedKmh)+' km/h'+(tar.maxAscent==null?'': ' ; plafond D+ '+fmt(tar.maxAscent,0)+' m')+'.':'Pas de cible et vitesse qualifiées ensemble : profils descriptifs disponibles.';
 const name=id=>{const x=batch.items.find(a=>a.id===id);return x?x.name+' — '+x.nameTrace:id};
 $('selection').textContent=v.profileSelectedId?(r.fixture?'GPX fictif retenu : ':'Conforme à la durée indicative : ')+name(v.profileSelectedId)+'.':v.closestId?'Meilleur rapprochement non validé : '+name(v.closestId)+'.':'Aucun choix validé ; les profils restent visibles.';
 const ranked=v.comparison?.rankedIds??[],order=[...ranked,...v.profiles.map(x=>x.id).filter(x=>!ranked.includes(x))];
 $('routes').replaceChildren(...order.map(id=>{const x=v.profiles.find(a=>a.id===id),c=v.comparison?.results.find(a=>a.id===id),a=el('article','');a.append(el('strong',name(id)));
  if(!x.valid){a.append(el('p','Trace refusée : '+x.reason));return a}
  a.append(el('p',fmt(x.distanceKm,2)+' km ; '+min(x.minutes)+' estimées ; D+ brut '+(x.rawAscentMetres===null?'indisponible':fmt(x.rawAscentMetres,0)+' m')+' ; altitude '+fmt(x.altitudeCoverage*100,0)+' %.'));
  if(c){a.append(el('p',status[c.status]??c.status));for(const q of c.checks??[])a.append(el('p',checkName[q.name]+' : '+(q.ok===true?'conforme':q.ok===false?'hors cible':'inconnu')))}
  a.append(el('p',x.bands.filter(b=>b.km>.01).map(b=>b.label+' : '+fmt(b.km,2)+' km').join(' ; ')));return a;
 }));
 $('refused').replaceChildren(...batch.refused.map(a=>el('p',a.name+' : '+(a.reason==='DOUBLON'?'doublon exact ignoré':'GPX invalide'))));
 $('view').hidden=false;
 finish(r.fixture?'GPX-CHOIX-OK':'GPX-COMPARAISON-OK','Lecture terminée ; aucun enregistrement ni envoi.',true);
}
function start(batch,fixture){try{const active=new Worker('./worker.mjs',{type:'module'});w=active;active.onmessage=({data:r})=>{if(w!==active)return;try{if(r.progress){stage=r.stage;info.textContent=r.progress;return}if(r.status==='OK'){render(r,batch);return}if(r.retryable&&!attempt++){active.terminate();start(batch,fixture);return}finish('REVIEW-'+r.reason,'Conserve les copies.')}catch(e){finish('REVIEW-AFFICHAGE-'+(e.message==='CONTROLE-FICTIF'?'CONTROLE':e.message==='GARDE-FOU'?'GARDE-FOU':'AUTRE'),'Conserve les copies.')}};active.onerror=()=>finish('REVIEW-WORKER-'+stage,'Lecture indisponible.');active.onmessageerror=()=>finish('REVIEW-TRANSFERT','Lecture indisponible.');active.postMessage({type:fixture?'fixture':'compare',items:batch.items.map(({id,item})=>({id,item}))})}catch{finish('REVIEW-DEMARRAGE','Lecture indisponible.')}}
async function launch(fixture){if(busy)return;busy=true;const id=++serial;attempt=0;file.disabled=true;result.textContent='';$('routes').replaceChildren();$('selection').textContent='';$('refused').replaceChildren();$('heading').textContent='Lecture des parcours…';$('target').textContent='';$('references').textContent='';
 t=setTimeout(()=>finish('TIMEOUT','Conserve les copies.',true),300000);action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.',true));
 try{info.textContent='Lecture des GPX…';const batch=await readBatch(fixture?fixtureFiles():Array.from(file.files));if(serial!==id)return;
 if(!batch.items.length){$('view').hidden=false;$('refused').replaceChildren(...batch.refused.map(x=>el('p',x.name+' : GPX invalide')));finish('GPX-REFUSES','Aucun tracé lisible.',true);return}
 start(batch,fixture);
 }catch(e){if(serial===id){$('view').hidden=false;finish('GPX-REVIEW-'+(['LOT','TAILLE','POINTS','TRACES'].includes(e.message)?e.message:'FICHIER'),'Lot refusé ; sélectionne des fichiers dans les limites indiquées.',true)}}
}
file.onchange=()=>{if(!busy){result.textContent='';$('routes').replaceChildren();$('selection').textContent='';$('refused').replaceChildren();$('heading').textContent='Tes GPX à comparer';$('target').textContent='';action('Comparer mes GPX',file.files.length?()=>launch(false):null);info.textContent=file.files.length+' fichier(s) sélectionné(s).'}};
window.addEventListener('pagehide',()=>{serial++;clearTimeout(t);w?.terminate();w=null;file.value=''});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Vérifier le choix de GPX',()=>launch(true));else info.textContent='Adresse non autorisée ou cache actif.';
