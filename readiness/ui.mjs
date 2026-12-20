import {checkRecoveryAwareReadiness} from '../startup/guarded-readiness-v1.mjs';
import {reviewAll} from '../patch/review-l.mjs';
import {inspect} from '../supplement/target.mjs';
const go=document.getElementById('go'),info=document.getElementById('info'),result=document.getElementById('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/readiness/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let active=false;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
async function run(){
 active=true;const controller=new AbortController();result.textContent='';action('Interrompre',()=>{active=false;controller.abort();action('Interruption demandée',null)});
 const now=Date.now();const r=await checkRecoveryAwareReadiness({explicit:true,signal:controller.signal,progress:p=>{info.textContent=p==='RECUPERATION'?'Vérification de l’état de restauration…':p==='HISTORIQUE-CONTEXTE'?'Vérification de l’historique et du contexte…':'Vérification des ressources complémentaires…'},history:()=>reviewAll(now),resources:()=>inspect({active:()=>active,progress:p=>{info.textContent='Ressources : '+p}})});
 active=false;result.textContent='R23A · '+r.status+' · NON-ACTIVE';
 info.textContent=r.status==='COPIES-COHERENTES'?'Les quatre copies sont cohérentes selon les validations existantes. Aucune activation.':r.status.startsWith('RECOVERY-')?'Restauration à contrôler : aucun historique ni ressource n’a été ouvert par ce contrôle. Ne rien effacer ni réimporter.':'Contrôle incomplet ou à revoir. Ne rien effacer ni réimporter.';
 action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie le code par appui long.'}});
}
if(allowed)action('Contrôler les copies',run);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
