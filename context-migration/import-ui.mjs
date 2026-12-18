import {unseal,counts} from './bundle.mjs';
import {inspectContext,stageContext} from './target.mjs';
const $=id=>document.getElementById(id),go=$('go'),pass=$('pass'),file=$('file'),fields=$('fields'),result=$('result'),after=$('after');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/context-migration/import.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let busy=false,p=null;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function finish(code,msg){p=null;file.value=pass.value='';fields.hidden=true;result.textContent='R22G · '+code;after.textContent=msg;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{after.textContent='Copie la ligne du résultat par appui long.'}})}
const done=r=>finish('COPIE-VERIFIEE · NON-ACTIVEE','Confirmations : '+r.calendar+' · Sensations : '+r.wellbeing+' · Disponibilités : '+r.availability+'. Aucune prescription activée.');
function choose(){fields.hidden=false;result.textContent='Choisis le fichier privé puis saisis la phrase secrète.';after.textContent='Aucune écriture avant ta confirmation.';action('Vérifier la sauvegarde',verify);enable()}
function enable(){if(!busy)go.disabled=!(file.files?.length&&[...pass.value].length>=12)}
file.onchange=pass.oninput=enable;
async function verify(){if(busy||go.disabled)return;busy=true;const secret=pass.value;pass.value='';go.disabled=true;result.textContent='Déchiffrement et vérification…';try{
 p=await unseal(file.files[0],secret);const n=counts(p);fields.hidden=true;result.textContent='Sauvegarde valide.';after.textContent='Confirmations : '+n.calendar+' · Sensations : '+n.wellbeing+' · Disponibilités : '+n.availability+'. Enregistrer la copie isolée ?';action('Enregistrer la copie locale',commit);
 }catch{busy=false;p=null;result.textContent='Vérification refusée. Vérifie la phrase secrète et le fichier.';enable()}}
async function commit(){if(!p)return;action('Enregistrement…',null);const r=await stageContext(p);p=null;if(r.status==='VERIFIED')done(r);else finish('ETAT-A-RECONTROLER','Rouvre cette page pour contrôler la copie ; conserve les originaux.')}
if(allowed){inspectContext().then(r=>{if(r.status==='VERIFIED')done(r);else if(r.status==='ABSENT')choose();else finish('ETAT-A-RECONTROLER','Copie à contrôler. Conserve les originaux.')})}else result.textContent='Adresse non autorisée.';
