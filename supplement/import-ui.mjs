import {unseal} from './container.mjs';
import {inspect,review,stage} from './target.mjs';
const $=id=>document.getElementById(id),go=$('go'),out=$('result'),info=$('after'),file=$('file'),pass=$('pass'),fields=$('fields');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/supplement/import.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let busy=true,active=true,plain=null;
const opts=()=>({active:()=>active,progress:p=>{info.textContent='Vérification : '+p}});
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function result(code,msg){out.textContent='R22Q · '+code+' · NON-ACTIVE';info.textContent=msg;fields.hidden=true;action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(out.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne du résultat par appui long.'}})}
function verified(){result('COPIE-VERIFIEE','Les ressources et rapports sont conservés dans une copie isolée. Aucun FIT ni réglage ajouté au coach actif.')}
function ready(){if(busy)return;action('Vérifier le complément',file.files.length===1&&[...pass.value].length>=12?prepare:null)}
file.onchange=pass.oninput=ready;
async function prepare(){
 if(busy)return;busy=true;active=true;const f=file.files[0],s=pass.value;pass.value='';fields.hidden=true;action('Interrompre',()=>{active=false;action('Interruption demandée',null)});out.textContent='Déchiffrement local…';
 try{
  const p=await unseal(f,s,{active:()=>active,progress:(a,b)=>{info.textContent='Déchiffrement : '+Math.floor(a/b*100)+' %'}});await review(p,opts());if(!active)throw Error('INTERRUPTED');plain=p;
  out.textContent='Complément vérifié';info.textContent='Confirme la conservation de la copie locale isolée, sans activation.';action('Enregistrer la copie locale',save);
 }catch(e){plain=null;busy=false;fields.hidden=false;out.textContent=e?.message==='AUTH'?'Phrase secrète incorrecte ou fichier altéré.':'R22Q · REVIEW · NON-ACTIVE';info.textContent='Aucune copie enregistrée.';ready()}
}
async function save(){if(!plain)return;active=true;action('Enregistrement en cours…',null);out.textContent='Enregistrement et relecture…';const r=await stage(plain,opts());plain=null;if(r.status==='VERIFIED')verified();else result(r.status,'Vérification à revoir. Conserve le fichier ; recharge avant tout nouvel essai.')}
if(allowed){inspect(opts()).then(r=>{if(r.status==='VERIFIED')verified();else if(r.status==='ABSENT'){busy=false;fields.hidden=false;out.textContent='Sélectionne le fichier complémentaire.';ready()}else result('REVIEW','Une copie nécessite un contrôle. Ne rien écraser.')})}else{out.textContent='Adresse non autorisée ou ancien cache actif.';action('Indisponible',null)}
