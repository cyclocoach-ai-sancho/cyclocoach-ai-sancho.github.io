const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),file=$('file');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-map-storage/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const fmt=x=>new Intl.NumberFormat('fr-FR').format(x);
let w,t,attempt=0,busy=false;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;busy=false;file.disabled=true;$('filebox').hidden=true;$('summary').textContent='';result.textContent='R27M · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function schedule(msg,{interrupt=true}={}){clearTimeout(t);t=setTimeout(()=>stop('TIMEOUT','Conserve le ZIP. Si une sauvegarde était en cours, rouvre cette page pour vérifier son état.'),300000);busy=true;file.disabled=true;info.textContent=msg;result.textContent='';action(interrupt?'Interrompre':'Enregistrement…',interrupt?()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture demandée.'):null)}
function summary(v){if(v?.knownArchive!==true||v.activationAuthorized!==false||v.routingAuthorized!==false)throw Error();$('summary').textContent=fmt(v.packages)+' zones vérifiées · '+fmt(v.directedEdges)+' arêtes orientées · source '+v.snapshot.slice(0,10)+' · altitudes non disponibles.'}
function choose(){clearTimeout(t);busy=false;$('summary').textContent='';$('filebox').hidden=false;file.disabled=false;const f=file.files[0];info.textContent=f?'Fichier sélectionné.':'Aucune carte enregistrée. Sélectionne le même ZIP déjà vérifié.';action('Vérifier le ZIP',f?prepare:null)}
function prepare(){if(busy||!w||!file.files[0])return;schedule('Vérification du ZIP…');w.postMessage({type:'prepare',blob:file.files[0]})}
function save(){if(busy||!w)return;schedule('Enregistrement local et relecture…',{interrupt:false});w.postMessage({type:'save',explicit:true})}
function start(){schedule('Recherche de la copie cartographique locale…');const active=new Worker('./worker.mjs',{type:'module'});w=active;active.onmessage=({data:r})=>{if(w!==active)return;try{
 if(r.progress){info.textContent=r.progress;return}
 clearTimeout(t);busy=false;
 if(r.status==='ABSENT'){choose();return}
 if(r.status==='PREVIEW'){summary(r.view);file.disabled=true;$('filebox').hidden=true;result.textContent='R27M · CARTE-PRETE · NON-ACTIVE';info.textContent='ZIP vérifié, aucune écriture. Enregistre maintenant la copie locale.';action('Enregistrer la carte locale',save);return}
 if(r.status==='VERIFIED'){summary(r.view);file.disabled=true;$('filebox').hidden=true;result.textContent='R27M · CARTE-LOCALE-OK · NON-ACTIVE';info.textContent='Copie locale relue et vérifiée. Le ZIP original est inchangé.';active.terminate();w=null;copy();return}
 if(r.retryable&&attempt===0){attempt++;active.terminate();w=null;start();return}
 if(r.status==='REVIEW'&&['EMPREINTE','FICHIER'].includes(r.reason)){choose();info.textContent='Ce fichier ne correspond pas au ZIP Calvados vérifié. Aucune copie écrite. Choisis le bon ZIP.';return}
 stop('REVIEW-'+r.reason,'Conserve le ZIP ; aucune copie existante n’est remplacée. Rouvre la page si nécessaire.');
 }catch{stop('REVIEW-AFFICHAGE','Conserve le ZIP.')}};active.onerror=()=>{if(w===active)stop('REVIEW-WORKER','Lecture indisponible.')};active.onmessageerror=()=>{if(w===active)stop('REVIEW-TRANSFERT','Lecture indisponible.')};active.postMessage({type:'read'})}
file.onchange=()=>{if(!busy)choose()};
window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed){try{start()}catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}else info.textContent='Adresse non autorisée ou cache actif.';
