// R38I — reusable DOM view of R38E. No acquisition, persistence or auto-pairing.
// The host supplies real adapters and proves completion after cleanup.
import {createFieldPreflight} from './preflight-choice.mjs';
const UNKNOWN='— (indisponible)';
const value=x=>x==='OBSERVED'?'Mesure reçue':UNKNOWN;
export function mountFieldPreflight({root,listenDura,connectDirect,interruptAcquisition,onComplete=()=>{},onChange=()=>{}}={}){
 if(!root?.ownerDocument)throw new TypeError('Conteneur requis');
 const machine=createFieldPreflight(),doc=root.ownerDocument;
 const make=(tag,txt='')=>{const el=doc.createElement(tag);el.textContent=txt;return el};
 const instruction=make('p'),checks=make('div'),result=make('p'),notice=make('p'),primary=make('button'),stop=make('button','Interrompre');
 instruction.setAttribute('aria-live','polite');result.setAttribute('aria-live','polite');notice.setAttribute('role','status');
 primary.type=stop.type='button';
 primary.style.cssText='display:block;width:100%;min-height:56px;font-size:1.15rem;font-weight:700;background:#083b63;color:#fff;border:2px solid #083b63;border-radius:8px';
 stop.style.cssText='display:block;width:100%;min-height:48px;margin-top:12px;background:#fff;color:#8b1a1a;border:2px solid #8b1a1a;border-radius:8px';
 root.replaceChildren(instruction,checks,result,notice,primary,stop);
 let last=null,inputs={},busy=false,interrupted=false,completeSent=false,disposed=false,fault='';
 function add(key,label){
  const line=make('label'),input=make('input');input.type='checkbox';input.addEventListener('change',refreshButton);line.style.cssText='display:flex;align-items:center;gap:12px;min-height:48px';input.style.cssText='width:24px;height:24px;flex-shrink:0';line.append(input,doc.createTextNode(label));checks.append(line);inputs[key]=input;
 }
 const yes=k=>inputs[k]?.checked===true;
 function ready(v){
  if(v.state==='CHOICE')return yes('rest')&&(!yes('try')||(typeof listenDura==='function'&&typeof interruptAcquisition==='function'&&yes('conditions')));
  if(v.state==='DURA_READY')return yes('ready');
  if(v.state==='DURA_CLEANUP')return yes('closed');
  if(v.state==='DIRECT_READY')return yes('ready')&&typeof connectDirect==='function'&&typeof interruptAcquisition==='function';
  if(v.state==='DIRECT_CHECK')return yes('confirmed');
  if(v.state==='DURA_ON')return yes('normal');
  return false;
 }
 function refreshButton(){const v=machine.view();primary.disabled=busy||!v.primary||!ready(v);primary.style.opacity=primary.disabled?'0.45':'1';}
 function render(){
  const v=machine.view();
  if(v.state!==last){
   last=v.state;inputs={};checks.replaceChildren();
   if(last==='CHOICE'){add('rest','Je suis à l’arrêt.');if(typeof listenDura==='function'&&typeof interruptAcquisition==='function'){add('try','Essayer le Dura avec ses deux capteurs (facultatif).');add('conditions','Dura en activité de test, deux capteurs reliés, aucun autre banc actif. Aucun nouveau jumelage.');}}
   if(last==='DURA_READY')add('ready','À l’arrêt, conditions toujours réunies. J’autorise uniquement l’écoute des notifications.');
   if(last==='DURA_CLEANUP')add('closed','À l’arrêt : diagnostic fermé, activité de test terminée si lancée, Dura éteint.');
   if(last==='DIRECT_READY')add('ready','Dura toujours éteint. Je suis à l’arrêt.');
   if(last==='DIRECT_CHECK')add('confirmed',v.direct?.heart==='OBSERVED'&&v.direct?.cadence==='OBSERVED'?'À l’arrêt, j’ai vérifié les deux mesures.':'À l’arrêt, j’ai vérifié les mesures et compris qu’un capteur reste indisponible.');
   if(last==='DURA_ON')add('normal','Dura allumé, enregistrement habituel prêt, à l’arrêt.');
  }
  instruction.textContent=v.instruction;
  result.textContent=(v.duraObservation?'Dura : '+(v.duraObservation.notifications??'nombre inconnu')+' notification(s). Aucune télémétrie qualifiée. ':'')+(v.direct?'Cardio : '+value(v.direct.heart)+' · Cadence : '+value(v.direct.cadence):'');
  notice.textContent=fault||((v.state==='DIRECT_READY'&&typeof connectDirect!=='function')?'Acquisition directe non raccordée.':'');
  primary.textContent=v.primary?.label||'En attente';primary.hidden=!v.primary;stop.hidden=!v.stopAvailable&&v.state!=='DURA_READY';stop.textContent=v.state==='DURA_READY'?'Passer aux capteurs habituels':'Interrompre';stop.disabled=interrupted&&v.stopAvailable;
  refreshButton();
  try{onChange(v)}catch{}
  if(v.state==='COMPLETE'&&!completeSent){completeSent=true;onComplete(v);}
 }
 async function run(kind,token){
  busy=true;interrupted=false;fault='';render();
  try{
   const f=kind==='dura'?listenDura:connectDirect;
   const reply=await f(token);
   if(reply?.settled===true){
    if(kind==='dura')machine.settleDura(token.attempt,reply.result,{settled:true});
    else machine.settleDirect(token.attempt,reply.result,{settled:true});
   }else fault='Fin de connexion non confirmée. Ne poursuivre ni acquisition ni départ.';
  }catch{fault='Fin de connexion non confirmée. Ne poursuivre ni acquisition ni départ.'}
  finally{busy=false;if(!disposed)render();}
 }
 function click(){
  if(disposed||primary.disabled)return;
  const v=machine.view();
  switch(v.state){
   case 'CHOICE':{const tryDura=yes('try');machine.choose({atRest:yes('rest'),tryDura,heartOnDura:yes('conditions'),cadenceOnDura:yes('conditions'),activityRunning:yes('conditions'),noOtherAcquisition:yes('conditions'),noNewPairing:yes('conditions')});break;}
   case 'DURA_READY':{const t=machine.beginDura({atRest:yes('ready'),explicit:true,conditionsStillValid:yes('ready')});if(t)void run('dura',t);return;}
   case 'DURA_CLEANUP':machine.cleanup({atRest:yes('closed'),duraOffDeclared:yes('closed'),diagnosticClosedDeclared:yes('closed')});break;
   case 'DIRECT_READY':{const t=machine.beginDirect({atRest:yes('ready'),explicit:true});if(t)void run('direct',t);return;}
   case 'DIRECT_CHECK':machine.confirmDirect({atRest:true,explicit:yes('confirmed'),missingAcknowledged:yes('confirmed')});break;
   case 'DURA_ON':machine.confirmDuraOn({atRest:yes('normal'),normalUseDeclared:yes('normal')});break;
  }
  render();
 }
 function halt(){
  if(disposed||stop.disabled||stop.hidden)return;
  if(machine.view().state==='DURA_READY'){machine.skipDura({atRest:true,explicit:true});render();return;}
  machine.interrupt();interrupted=true;render();
  // Request interruption, never substitute this for settled proof.
  try{Promise.resolve(interruptAcquisition()).catch(()=>{fault='Arrêt non confirmé. Ne pas poursuivre.';if(!disposed)render();});}catch{fault='Arrêt non confirmé. Ne pas poursuivre.';render();}
 }
 primary.addEventListener('click',click);stop.addEventListener('click',halt);render();
 return Object.freeze({view:machine.view,dispose(){if(disposed)return;if(machine.view().stopAvailable&&!interrupted)halt();disposed=true;root.replaceChildren();}});
}
