const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),mode=$('mode'),pass=$('pass'),repeat=$('repeat'),file=$('file'),importPass=$('importPass'),download=$('download');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/availability-backup/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let w,t,current,lastStage='DEMARRAGE',busy=false,url=null,preview=null;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function clearDownload(){if(url)URL.revokeObjectURL(url);url=null;download.hidden=true;download.removeAttribute('href')}
function clearInputs(){pass.value=repeat.value=importPass.value='';file.value='';preview=null;$('preview').textContent='';clearDownload()}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;busy=false;clearInputs();$('control').append(go);$('view').hidden=true;result.textContent='R27B · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function begin(label){busy=true;mode.disabled=true;result.textContent='';info.textContent=label;action('Traitement en cours…',null);for(const e of $('view').querySelectorAll('input'))e.disabled=true;clearTimeout(t);t=setTimeout(()=>stop('TIMEOUT','Issue à contrôler en rouvrant la page. Conserve les originaux.'),300000)}
function ready(){busy=false;clearTimeout(t);mode.disabled=false;for(const e of $('view').querySelectorAll('input'))e.disabled=false}
function showState(v){if(v?.activationAuthorized!==false||!Number.isSafeInteger(v.revision)||v.revision<0||!Number.isSafeInteger(v.days)||!Number.isSafeInteger(v.available)||v.available<0||v.available>v.days)throw Error();current=v;ready();clearInputs();$('state').textContent=v.revision?'Registre pilote · révision '+v.revision+' · '+v.days+' jour(s) déclaré(s) · '+v.available+' disponible(s).':'Aucun registre pilote enregistré ; aucune sauvegarde nécessaire.';$('view').hidden=false;mode.value='read';result.textContent='R27B · SAUVEGARDE-OK · NON-ACTIVE';info.textContent='Espace de sauvegarde vérifié. Aucun téléchargement obligatoire.';showMode()}
function showMode(){
 if(busy||!current)return;(mode.value==='read'?$('control'):$(mode.value)).append(go);
 $('export').hidden=mode.value!=='export';$('import').hidden=mode.value!=='import';
 if(mode.value==='export'){
  if(!current.revision){$('exportInfo').textContent='Aucun registre pilote enregistré à sauvegarder.';action('Préparer la sauvegarde chiffrée',null);return}
  $('exportInfo').textContent='Le fichier sera vérifié avant téléchargement.';
  action('Préparer la sauvegarde chiffrée',[...pass.value].length>=12&&pass.value===repeat.value?()=>{const secret=pass.value;pass.value=repeat.value='';clearDownload();begin('Préparation…');w.postMessage({type:'export',pass:secret})}:null);
 }else if(mode.value==='import'){
  if(preview?.status==='EMPTY'){action('Restaurer dans le registre vide',()=>{begin('Restauration explicite…');w.postMessage({type:'restore',explicit:true,previewId:preview.previewId})});return}
  action('Vérifier le fichier',file.files?.length===1&&[...importPass.value].length>=12?()=>{const secret=importPass.value,blob=file.files[0];importPass.value='';begin('Vérification…');w.postMessage({type:'import',blob,pass:secret})}:null)
 }else copy();
}
mode.onchange=()=>{clearInputs();showMode()};pass.oninput=repeat.oninput=()=>{clearDownload();showMode()};file.onchange=importPass.oninput=()=>{preview=null;$('preview').textContent='';showMode()};
function load(){busy=true;try{action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));info.textContent='Vérification locale…';w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{try{
 if(r.progress){lastStage=r.stage;info.textContent=r.progress;return}
 if(r.type==='ready'){showState(r.view);return}
 if(r.type==='export'){if(!(r.blob instanceof Blob))throw Error();ready();clearDownload();url=URL.createObjectURL(r.blob);download.href=url;download.hidden=false;$('exportInfo').textContent='Fichier chiffré et relu · révision '+r.revision+'.';info.textContent='Télécharge uniquement si tu souhaites une sauvegarde.';action('Fichier prêt',null);return}
 if(r.type==='preview'){if(!['EMPTY','IDENTICAL','OCCUPIED'].includes(r.view.status)||r.view.activationAuthorized!==false||!Number.isSafeInteger(r.view.days)||!Number.isSafeInteger(r.view.available)||r.view.available<0||r.view.available>r.view.days||(r.view.status==='EMPTY'&&typeof r.view.previewId!=='string'))throw Error();ready();preview=r.view;file.value='';$('preview').textContent='Révision '+preview.revision+' · '+preview.days+' jour(s) déclaré(s) · '+preview.available+' disponible(s). '+(preview.status==='EMPTY'?'Pilote vide : restauration possible après confirmation.':preview.status==='IDENTICAL'?'Copie déjà présente, aucune écriture.':'Registre différent déjà présent : écrasement refusé.');info.textContent='Fichier vérifié, aucune écriture.';showMode();return}
 if(r.type==='restored'){info.textContent='Restauration relue et vérifiée.';return}
 if(r.type==='error'){if(['DECHIFFREMENT','CHIFFREMENT'].includes(r.stage)){ready();preview=null;info.textContent='Fichier, source ou phrase secrète refusés. Aucun registre modifié.';showMode();return}stop('REVIEW-'+r.stage,'Conserve les originaux et relis avant toute nouvelle tentative.');return}throw Error();
 }catch{stop('REVIEW-AFFICHAGE','Conserve les originaux.')}};w.onerror=()=>stop('REVIEW-WORKER-'+lastStage,'Lecture indisponible.');w.onmessageerror=()=>stop('REVIEW-TRANSFERT','Lecture indisponible.');t=setTimeout(()=>stop('TIMEOUT','Conserve les originaux.'),300000);w.postMessage({type:'read'})}catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
window.addEventListener('pagehide',()=>{clearTimeout(t);clearDownload();w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir la sauvegarde des disponibilités',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
