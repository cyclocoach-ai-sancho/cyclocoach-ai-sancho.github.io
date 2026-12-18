import {HOST,inspectPublic} from './preflight.mjs';
const button=document.getElementById('go'),out=document.getElementById('result');
const allowed=location.origin===HOST&&isSecureContext&&window.top===window.self;
button.disabled=!allowed;
if(!allowed)out.textContent='Adresse non autorisée.';
button.onclick=async()=>{
 button.disabled=true;out.textContent='Lecture publique en cours…';
 const r=await inspectPublic();
 const bits=r.flags?Object.values(r.flags).map(x=>x?'1':'0').join(''):'-------';
 out.textContent='R21R · EU · '+r.status+' · '+bits+' · '+(r.refreshDeclared?'RENOUVELLEMENT-DECLARE':'RENOUVELLEMENT-NON-CONFIRME')+' · DROITS-NON-VERIFIES';
 button.disabled=false;
};
