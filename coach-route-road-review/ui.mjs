import {readBatch} from '../coach-gpx-choice-r27q/batch.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),file=$('file');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-route-road-review/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let w,t,serial=0,attempt=0,stage='DEMARRAGE',busy=false;
const fmt=x=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(x),el=(tag,s)=>{const a=document.createElement(tag);a.textContent=s;return a};
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function finish(code,msg,show=false){serial++;clearTimeout(t);w?.terminate();w=null;busy=false;file.disabled=!show;result.textContent='R27R · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
const reason={'TRACE':'Trace continue requise','COORDONNEES':'Coordonnées invalides','LACUNE':'Lacune de plus de 250 m','DISTANCE':'Trace trop courte','SAMPLES-LIMITE':'Budget de points atteint','CALCUL-LIMITE':'Budget de calcul atteint','AMBIGUITE-LIMITE':'Trop de correspondances locales','HORS-PROJECTION':'Hors projection métropolitaine','CORRESPONDANCE-INCOMPLETE':'Correspondance incomplète','CORRESPONDANCE-CONTINUE':'Correspondance continue possible'};
function details(name,r){if(r.activationAuthorized!==false||r.roadValidated!==false||r.navigationAuthorized!==false)throw Error('GARDE-FOU');const a=el('article','');a.append(el('strong',name),el('p',reason[r.reason]??'Contrôle à revoir'),el('p',r.nearby+' / '+r.samples+' points proches d’arcs orientés retenus ; '+r.ambiguous+' points à plusieurs correspondances locales.'));if(r.distanceKm!=null)a.append(el('p',fmt(r.distanceKm)+' km dans la projection de contrôle.'));return a}
function render(r,batch){const v=r.view;if(v.activationAuthorized!==false)throw Error('GARDE-FOU');
 if(r.mode==='read'){
  $('heading').textContent='Contrôle positif et négatif sur la carte';
  $('summary').textContent=v.indexEdges+' arcs orientés indexés.';
  $('routes').replaceChildren(...(v.generated?[details('Boucle du graphe réel — '+fmt(v.generated.graphKm)+' km',v.generated)]:[el('p','Aucune boucle de contrôle disponible.')]),...(v.outside?[details('Trace de contrôle extérieure au lot',v.outside)]:[]));
  $('view').hidden=false;finish(v.passed?'ROUTES-OK':'REVIEW-CONTROLE','Diagnostic terminé ; aucune écriture.',v.passed);return;
 }
 if(v.roadValidated!==false||v.navigationAuthorized!==false)throw Error('GARDE-FOU');
 $('heading').textContent='Tes GPX importés';
 $('summary').textContent=v.continuous+' / '+v.rows.length+' tracés avec une correspondance continue possible dans le lot cartographique actuel.';
 $('routes').replaceChildren(...v.rows.map(x=>{const e=batch.items.find(a=>a.id===x.id);return details(e?e.name+' — '+e.nameTrace:x.id,x)}));
 $('refused').replaceChildren(...batch.refused.map(a=>el('p',a.name+' : '+(a.reason==='DOUBLON'?'doublon exact ignoré':'GPX invalide'))));
 $('view').hidden=false;finish('GPX-ROUTES-OK','Lecture terminée ; aucun enregistrement ni envoi.',true);
}
function start(batch){try{const active=new Worker('./worker.mjs',{type:'module'});w=active;active.onmessage=({data:r})=>{if(w!==active)return;try{if(r.progress){stage=r.stage;info.textContent=r.progress;return}if(r.status==='OK'){render(r,batch);return}if(r.status==='ABSENT'){finish('CARTE-ABSENTE','Carte locale absente ; conserve tes copies.');return}if(r.retryable&&!attempt++){active.terminate();start(batch);return}finish('REVIEW-'+r.reason,'Conserve les copies.')}catch(e){finish('REVIEW-AFFICHAGE-'+(e.message==='GARDE-FOU'?'GARDE-FOU':'AUTRE'),'Conserve les copies.')}};active.onerror=()=>finish('REVIEW-WORKER-'+stage,'Lecture indisponible.');active.onmessageerror=()=>finish('REVIEW-TRANSFERT','Lecture indisponible.');active.postMessage(batch?{type:'compare',items:batch.items.map(({id,item})=>({id,item}))}:{type:'read'})}catch{finish('REVIEW-DEMARRAGE','Lecture indisponible.')}}
async function launch(fixture){if(busy)return;busy=true;const id=++serial;attempt=0;file.disabled=true;result.textContent='';$('routes').replaceChildren();$('refused').replaceChildren();$('summary').textContent='';
 t=setTimeout(()=>finish('TIMEOUT','Conserve les copies.',!fixture),300000);action('Interrompre',()=>finish('INTERROMPU','Lecture interrompue ; aucune écriture.',!fixture));
 if(fixture){start(null);return}
 try{info.textContent='Lecture des GPX…';const batch=await readBatch(Array.from(file.files));if(serial!==id)return;
 if(!batch.items.length){$('refused').replaceChildren(...batch.refused.map(x=>el('p',x.name+' : GPX invalide')));finish('GPX-REFUSES','Aucun tracé lisible.',true);return}
 start(batch);
 }catch(e){if(serial===id)finish('GPX-REVIEW-'+(['LOT','TAILLE','POINTS','TRACES'].includes(e.message)?e.message:'FICHIER'),'Lot refusé ; conserve les originaux.',true)}
}
file.onchange=()=>{if(!busy){result.textContent='';$('routes').replaceChildren();$('refused').replaceChildren();$('heading').textContent='Tes GPX à vérifier';$('summary').textContent='';action('Vérifier les routes de mes GPX',file.files.length?()=>launch(false):null);info.textContent=file.files.length+' fichier(s) sélectionné(s).'}};
window.addEventListener('pagehide',()=>{serial++;clearTimeout(t);w?.terminate();w=null;file.value=''});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Vérifier les routes des parcours',()=>launch(true));else info.textContent='Adresse non autorisée ou cache actif.';
