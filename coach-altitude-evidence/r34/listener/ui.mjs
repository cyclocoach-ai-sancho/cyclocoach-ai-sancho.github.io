import {listenDuraPassively} from '../dura-passive-listener.mjs';
const $=id=>document.getElementById(id);
const confirm=$('confirm'),start=$('start'),stop=$('stop'),progress=$('progress'),results=$('results'),summary=$('summary'),channels=$('channels');
let controller=null;
const messages={
 'WINDOW-COMPLETE':'Écoute terminée',
 'USER-STOP':'Écoute arrêtée',
 'NO-SUBSCRIPTION':'Aucun abonnement établi',
 'DISCONNECTED':'Connexion interrompue',
 'ACCESS-DENIED':'Accès refusé',
 'CHOOSER-CANCELLED-OR-NO-DEVICE':'Sélection annulée ou appareil introuvable',
 'ALREADY-CONNECTED-STOP':'Connexion préexistante : arrêt de précaution',
 'WRONG-OR-UNIDENTIFIED-DEVICE':'Appareil non identifié comme Dura',
 'TIMEOUT':'Délai dépassé',
 'CONNECTION-ERROR':'Erreur de connexion'
};
const states={'SUBSCRIBED':'Abonnement établi','NOT-FOUND':'Non trouvé ou non exposé','NOT-NOTIFIABLE':'Notification non disponible','NOT-EXAMINED':'Non examiné','ACCESS-DENIED':'Accès refusé'};
function ready(){start.disabled=!!controller||!confirm.checked||!window.isSecureContext||!navigator.bluetooth;
 stop.disabled=!controller||controller.signal.aborted;confirm.disabled=!!controller;}
const fmt=n=>n===null?'—':(n/1000).toFixed(2)+' s';
function render(report){
 results.hidden=false;
 summary.textContent=(messages[report.status]??'Diagnostic incomplet')+' — '+report.observedNotificationCount+' notification(s) observée(s). Fenêtre après abonnements : '+fmt(report.observationWindowMs)+'. Télémétrie non validée.';
 channels.replaceChildren();
 for(const row of report.channels){
  const li=document.createElement('li'),strong=document.createElement('strong'),meta=document.createElement('span');
  strong.textContent=row.label+' : '+row.count+' notification(s)';
  meta.textContent=(states[row.status]??'État non concluant')+' — taille : '+(row.minBytes===null?'—':row.minBytes+' à '+row.maxBytes+' octets')+', total : '+row.totalBytes+' octets ; premier/dernier depuis connexion : '+fmt(row.firstMs)+' / '+fmt(row.lastMs)+' ; intervalle maximal : '+fmt(row.maxGapMs);
  li.append(strong,meta);channels.append(li);
 }
}
confirm.addEventListener('change',ready);
start.addEventListener('click',async()=>{
 if(start.disabled)return;controller=new AbortController();ready();results.hidden=true;
 try{
  const report=await listenDuraPassively({bluetooth:navigator.bluetooth,explicit:true,atRest:true,isolatedTest:true,secureContext:window.isSecureContext,signal:controller.signal,
   onProgress:r=>{if(!controller?.signal.aborted)progress.textContent=({CHOOSER:'Sélectionne le Dura dans Chrome.',CONNECTING:'Connexion…',SUBSCRIBING:'Abonnement temporaire aux canaux…',LISTENING:'Écoute en cours : attends 45 secondes, sans toucher au téléphone.'}[r.phase]??'Diagnostic en cours.')}});
  render(report);progress.textContent='Diagnostic terminé — aucune connexion volontairement maintenue par le banc.';
 }catch{progress.textContent='Erreur inattendue : ferme cette page de diagnostic.'}
 finally{controller=null;confirm.checked=false;ready();}
});
stop.addEventListener('click',()=>{controller?.abort();progress.textContent='Arrêt demandé. Si le sélecteur Chrome est ouvert, annule-le.';ready()});
window.addEventListener('pagehide',()=>controller?.abort());
if(!window.isSecureContext||!navigator.bluetooth)progress.textContent='Web Bluetooth indisponible sur ce navigateur. Utilise Chrome Android en HTTPS.';
ready();
