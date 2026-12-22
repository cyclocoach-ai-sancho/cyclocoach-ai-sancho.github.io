import {inspectStandardDuraServices} from '../dura-standard-discovery.mjs';
const $=id=>document.getElementById(id);
const confirm=$('confirm'),start=$('start'),stop=$('stop'),progress=$('progress'),results=$('results'),summary=$('summary'),services=$('services');
let controller=null;
const statusText={
 'STANDARD-INVENTORY-COMPLETE':'Inventaire terminé',
 'BLOCKED-NO-EXPLICIT-ISOLATED-TEST':'Test non autorisé',
 'WEB-BLUETOOTH-UNAVAILABLE':'Web Bluetooth indisponible sur ce navigateur',
 'WRONG-OR-UNIDENTIFIED-DEVICE':'Appareil non identifié comme Dura',
 'ALREADY-CONNECTED-STOP':'Connexion déjà ouverte : arrêt par précaution',
 'GATT-UNAVAILABLE':'Interface GATT indisponible',
 'ACCESS-DENIED':'Accès refusé',
 'CHOOSER-CANCELLED-OR-NO-DEVICE':'Sélection annulée ou appareil non trouvé',
 'CONNECTION-ERROR':'Erreur de connexion',
 'DISCONNECTED-DURING-INSPECTION':'Connexion interrompue',
 'INCOMPLETE-STOP':'Inventaire incomplet',
 'TIMEOUT':'Délai dépassé',
 'USER-STOP':'Diagnostic arrêté',
 'ERROR':'Erreur : aucun résultat concluant'
};
const names={'STANDARD-SERVICE-VISIBLE':'Service visible (métadonnées uniquement)','NOT-FOUND-OR-NOT-EXPOSED':'Non trouvé ou non exposé','UNEXPECTED-SERVICE-IDENTITY':'Identité du service inattendue','TIMEOUT':'Délai dépassé','ACCESS-DENIED':'Accès refusé','CONNECTION-ERROR':'Erreur de connexion','USER-STOP':'Arrêt demandé','ERROR':'Erreur'};
function ready(){
 start.disabled=!!controller||!confirm.checked||!window.isSecureContext||!navigator.bluetooth;
 stop.disabled=!controller||controller.signal.aborted;confirm.disabled=!!controller;
}
function render(report){
 results.hidden=false;
 const visible=report.services.filter(s=>s.status==='STANDARD-SERVICE-VISIBLE').length;
 summary.textContent=(statusText[report.status]??'Résultat non concluant')+' — '+visible+' service(s) visible(s), '+report.services.length+' examiné(s). Télémétrie non validée.';
 services.replaceChildren();
 for(const row of report.services){
  const li=document.createElement('li'),strong=document.createElement('strong'),span=document.createElement('span');
  strong.textContent=row.label;span.textContent=(names[row.status]??'État indéterminé')+(row.characteristicMetadata?' — '+row.characteristicMetadata.length+' caractéristique(s)':'');
  li.append(strong,span);services.append(li);
 }
}
confirm.addEventListener('change',ready);
start.addEventListener('click',async()=>{
 if(start.disabled||controller)return;
 controller=new AbortController();ready();results.hidden=true;
 progress.textContent='Sélectionne le Dura. Pour interrompre la sélection, annule le sélecteur Bluetooth.';
 try{
  const report=await inspectStandardDuraServices({bluetooth:navigator.bluetooth,explicit:confirm.checked,
   atRest:confirm.checked,isolatedTest:true,secureContext:window.isSecureContext,selectionConfirmed:confirm.checked,signal:controller.signal});
  render(report);
  progress.textContent='Diagnostic terminé. Aucune connexion volontairement maintenue par le banc.';
 }catch{progress.textContent='Diagnostic interrompu. Aucun résultat exploitable.'}
 finally{controller=null;confirm.checked=false;ready()}
});
stop.addEventListener('click',()=>{
 if(!controller)return;controller.abort();ready();
 progress.textContent='Arrêt demandé. Annule également le sélecteur système s’il est ouvert.';
});
window.addEventListener('pagehide',()=>controller?.abort());
if(!window.isSecureContext||!navigator.bluetooth)progress.textContent='Web Bluetooth indisponible. Aucun test possible dans ce contexte.';
ready();
