import {checkReadiness} from './gate.mjs';
import {reviewAll} from '../patch/review-l.mjs';
import {inspect} from '../supplement/target.mjs';
const go=document.getElementById('go'),info=document.getElementById('info'),result=document.getElementById('result');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/readiness/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
let active=false;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
async function run(){
 active=true;result.textContent='';action('Interrompre',()=>{active=false;action('Interruption demandée',null)});
 const now=Date.now();const r=await checkReadiness({active:()=>active,progress:p=>{info.textContent=p==='HISTORIQUE-CONTEXTE'?'Vérification de l’historique et du contexte…':'Vérification des ressources complémentaires…'},history:()=>reviewAll(now),resources:()=>inspect({active:()=>active,progress:p=>{info.textContent='Ressources : '+p}})});
 active=false;result.textContent='R23A · '+r.status+' · NON-ACTIVE';
 info.textContent=r.status==='COPIES-COHERENTES'?'Les quatre copies sont cohérentes selon les validations existantes. Aucune activation.':'Contrôle incomplet ou à revoir. Ne rien effacer ni réimporter.';
 action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie le code par appui long.'}});
}
if(allowed)action('Contrôler les copies',run);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
