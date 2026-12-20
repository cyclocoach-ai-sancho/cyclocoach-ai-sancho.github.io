const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),mode=$('mode');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-map-departure-r27p2/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let w,t,attempt=0,stage='DEMARRAGE',generation=0;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){generation++;clearTimeout(t);w?.terminate();w=null;result.textContent='R27P2 · '+code+' · NON-ACTIVE';info.textContent=msg;mode.disabled=false;copy()}
const fmt=x=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(x),km=x=>fmt(x)+' km',el=s=>{const p=document.createElement('p');p.textContent=s;return p};
function list(v){return [v.inRange+' boucle(s) candidate(s) au même nœud de départ et d’arrivée.',...v.examples.map((e,i)=>'Exemple '+(i+1)+' : '+km(e.distanceKm)+' ; D+ '+(e.elevationGain===null?'inconnu':e.elevationGain+' m')+'.'),v.limited?'Budget atteint ; recherche partielle.':'Recherche non exhaustive.']}
function render(r){const d=r.diagnostic;if(!d||d.activationAuthorized!==false)throw Error('PROJECTION');
 if(!d.control){$('inventory').textContent='Aucun point de contrôle cartographique disponible.';$('history').textContent='Le diagnostic n’a pas validé de boucle.';$('view').hidden=false;stop('REVIEW-CONTROLE-ABSENT','Aucune écriture ; contrôle non validé.');return}
 if(d.control.routeAuthorized!==false||d.control.connectionProven!==false||!Array.isArray(d.control.examples))throw Error('GARDE-FOU');
 $('inventory').textContent=d.passed?'Point réel de contrôle : boucle fermée, sans liaison ajoutée ; point hors carte : refusé.':'Contrôle de départ à vérifier.';
 $('history').replaceChildren(...list(d.control).map(el));
 const personal=r.personal;
 if(personal){if(personal.routeAuthorized!==false||personal.connectionProven!==false)throw Error();const why={'HORS-COUVERTURE':'Aucun nœud retenu à 30 m ou moins.','PROXIMITE-AMBIGUE':'Plusieurs nœuds proches sans liaison non ambiguë.','AUCUNE-BOUCLE-TROUVEE':'Nœud proche, mais aucune boucle trouvée.','BOUCLES':'Nœud cartographique proche ; raccordement réel non prouvé.'}[personal.reason]??'Point à vérifier.';
 $('personal').replaceChildren(el('Départ personnel — '+why),...(personal.gapMetres===null?[]:[el('Distance à vol d’oiseau du nœud : '+fmt(personal.gapMetres)+' m.')]),...list(personal).map(el));}
 else $('personal').textContent=r.personalError?'Position GPS trop ancienne ou imprécise ; essaie une saisie manuelle.':'Aucune position personnelle demandée.';
 $('view').hidden=false;stop(d.passed?'DEPART-OK':'REVIEW-CONTROLE','Diagnostic terminé ; aucune écriture.');
}
function start(point){try{const active=new Worker('./worker.mjs',{type:'module'});w=active;active.onmessage=({data:r})=>{if(w!==active)return;try{if(r.progress){stage=r.stage;info.textContent=r.progress;return}if(r.status==='OK'){render(r);return}if(r.status==='ABSENT'){stop('CARTE-ABSENTE','Carte locale absente ; conserve tes copies.');return}if(r.retryable&&!attempt++){active.terminate();start(point);return}stop('REVIEW-'+r.reason,'Conserve les copies.')}catch(e){const name=['PROJECTION','GARDE-FOU'].includes(e?.message)?e.message:e?.name==='TypeError'?'TYPE':'AUTRE';stop('REVIEW-AFFICHAGE-'+name,'Conserve les copies.')}};active.onerror=()=>stop('REVIEW-WORKER-'+stage,'Lecture indisponible.');active.onmessageerror=()=>stop('REVIEW-TRANSFERT','Lecture indisponible.');active.postMessage({type:'read',point})}catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
const number=s=>/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s.trim())?Number(s.trim().replace(',','.')):NaN;
function launch(){let point=null;if(mode.value==='manual'){point={lat:number($('lat').value),lon:number($('lon').value),mode:'manual'};if(!Number.isFinite(point.lat)||!Number.isFinite(point.lon)||Math.abs(point.lat)>90||Math.abs(point.lon)>180){info.textContent='Saisis des coordonnées décimales valides.';return}}
 const id=++generation;attempt=0;mode.disabled=true;result.textContent='';$('view').hidden=true;t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000);action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));
 if(mode.value==='gps'){info.textContent='Acquisition GPS ponctuelle…';if(!navigator.geolocation){stop('GPS-INDISPONIBLE','Choisis les coordonnées manuelles ou le contrôle carte.');return}
 navigator.geolocation.getCurrentPosition(p=>{if(id===generation)start({mode:'gps',lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,timestamp:p.timestamp})},()=>{if(id===generation)stop('GPS-INDISPONIBLE','Choisis les coordonnées manuelles ou le contrôle carte.')},{enableHighAccuracy:true,maximumAge:0,timeout:15000});
 }else start(point);
}
function choose(){result.textContent='';$('view').hidden=true;$('manual').hidden=mode.value!=='manual';action(mode.value==='gps'?'Tester mon départ GPS':mode.value==='manual'?'Tester ce départ':'Vérifier le départ cartographique',launch)}
mode.onchange=()=>{if(allowed&&!w)choose()};
window.addEventListener('pagehide',()=>{generation++;clearTimeout(t);w?.terminate();w=null;$('lat').value='';$('lon').value=''});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)choose();else{mode.disabled=true;info.textContent='Adresse non autorisée ou cache actif.'}
