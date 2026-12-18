import {HOST} from './preflight.mjs';
import {register,KEY} from './register.mjs';
const button=document.getElementById('go'),out=document.getElementById('result'),after=document.getElementById('after');
const allowed=location.origin===HOST&&isSecureContext&&window.top===window.self&&!!navigator.locks;
button.disabled=!allowed;if(!allowed)out.textContent='Adresse ou navigateur non autorisé.';
button.onclick=async()=>{
 button.disabled=true;out.textContent='Attends le résultat, ne ferme pas Chrome.';
 let status;
 try{status=await navigator.locks.request(KEY,{ifAvailable:true},lock=>lock?register(localStorage):'AUTRE-ONGLET')}catch{status='STOCKAGE-A-VERIFIER'}
 out.textContent='R21R · EU · '+status;
 after.textContent='Copie uniquement cette ligne et transmets-la. Ne recommence pas le test.';
 button.textContent='Copier le résultat';button.disabled=false;
 button.onclick=async()=>{try{await navigator.clipboard.writeText(out.textContent);button.textContent='Résultat copié';button.disabled=true}catch{after.textContent='Appui long sur le résultat pour le copier.'}};
};
