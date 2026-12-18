const $=id=>document.getElementById(id),go=$('go'),pass=$('pass'),file=$('file'),fields=$('fields'),result=$('result'),after=$('after');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/patch/import.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let w,phase='inspect';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg){w?.terminate();w=null;phase='done';file.value=pass.value='';fields.hidden=true;result.textContent='R22K · '+code;after.textContent=msg;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{after.textContent='Copie la ligne par appui long.'}})}
const done=r=>finish('COPIE-VERIFIEE · NON-ACTIVEE','Activités du catalogue candidat : '+r.activities+'. Un FIT ajouté, deux réglages legacy préservés séparément. Aucune prescription activée.');
function choose(){phase='choose';fields.hidden=false;result.textContent='Choisis le complément et saisis la phrase secrète.';after.textContent='Aucune écriture avant confirmation.';action('Vérifier le complément',verify);enable()}
function enable(){if(phase==='choose')go.disabled=!(file.files?.length&&[...pass.value].length>=12)}
file.onchange=pass.oninput=enable;
function verify(){if(phase!=='choose'||go.disabled)return;phase='verify';const secret=pass.value;pass.value='';result.textContent='Déchiffrement et recalcul du catalogue…';action('Veuillez patienter',null);w.postMessage({type:'verify',file:file.files[0],pass:secret})}
if(allowed){try{w=new Worker('./import-k-worker.mjs',{type:'module'});w.onerror=()=>finish('ETAT-A-RECONTROLER · NON-ACTIVEE','Rouvre la page. Conserve les fichiers.');
 w.onmessage=({data:r})=>{
 if(r.type==='inspect'&&phase==='inspect'){if(r.status==='VERIFIED')done(r);else if(r.status==='ABSENT')choose();else finish('REVIEW · NON-ACTIVEE','Contrôle indisponible. Conserve les fichiers.');return}
 if(r.type==='verify'&&phase==='verify'){if(r.status!=='OK'){if(r.status==='AUTH'){choose();result.textContent='Phrase secrète ou fichier incorrect.'}else finish(r.status+' · NON-ACTIVEE','Aucun enregistrement demandé.');return}
 phase='ready';fields.hidden=true;result.textContent='Complément et catalogue candidat vérifiés.';after.textContent='Un FIT supplémentaire et deux réglages conservés à part. Tu peux enregistrer sans écraser les anciennes données.';action('Enregistrer la copie locale',()=>{phase='stage';result.textContent='Enregistrement et relecture…';action('Veuillez patienter',null);w.postMessage({type:'stage'})});return}
 if(r.type==='stage'&&phase==='stage'){if(r.status==='VERIFIED')done(r);else finish('ETAT-A-RECONTROLER · NON-ACTIVEE','Rouvre la page ; conserve les fichiers.');return}if(r.type==='error')finish('REVIEW · NON-ACTIVEE','Contrôle indisponible. Conserve les fichiers.');
 };w.postMessage({type:'inspect'});
}catch{finish('WORKER · NON-ACTIVEE','Contrôle indisponible.')}}else result.textContent='Adresse non autorisée.';
