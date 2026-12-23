// R38E — pure gate for a single optional, differentiated DURA observation.
// This state machine does not prompt, pair, connect, decode or start a ride.
// The only admitted sports-data path in this revision is the existing DIRECT provider.
const FLAGS=Object.freeze({duraTelemetryQualified:false,duraMirrorAvailable:false,gradeQualified:false,coachActivated:false,navigationSource:'PHONE-GPS',rideStartAuthorized:false});
const STEPS=Object.freeze({
  CHOICE:{label:'Continuer',instruction:'À l’arrêt uniquement. Contrôle facultatif du Dura avant les capteurs. Si les conditions ne sont pas réunies, passer directement aux capteurs habituels.'},
  DURA_READY:{label:'Écouter le Dura (45 s)',instruction:'Dura en activité de test à l’arrêt, chronomètre actif, Polar et Wahoo reliés au Dura. Aucun enregistreur CycloCoach ni autre banc actif. Annuler si un nouveau jumelage ou une perturbation est proposé.'},
  DURA_PENDING:{label:null,instruction:'Écoute en cours. Attendre la fin. Aucun autre accès Bluetooth. Interrompre si nécessaire.'},
  DURA_CLEANUP:{label:'Dura arrêté et éteint',instruction:'Si une activité de test a été lancée sur le Dura, la terminer sans l’importer. Éteindre ensuite le Dura. Vérifier que le diagnostic n’est plus actif. Les notifications ne sont pas des mesures sportives.'},
  DIRECT_READY:{label:'Connecter les capteurs',instruction:'Dura éteint et diagnostic terminé. Connecter les capteurs connus Polar et Wahoo par la procédure habituelle.'},
  DIRECT_PENDING:{label:null,instruction:'Recherche des capteurs habituels. Attendre le résultat.'},
  DIRECT_CHECK:{label:'Continuer',instruction:'Vérifier les deux mesures affichées. Un capteur absent reste indisponible, jamais zéro inventé. Possibilité de poursuivre sans le capteur manquant, sans nouveau jumelage forcé.'},
  DURA_ON:{label:'Dura allumé',instruction:'Allumer le Dura maintenant. Vérifier son enregistrement habituel; aucune navigation Dura nécessaire.'},
  COMPLETE:{label:null,instruction:'Préparation des sources terminée. Reprendre le contrôle GPS, audio, cache et START normal du banc, uniquement à l’arrêt.'},
  ABORTED:{label:null,instruction:'Contrôle interrompu. Ne pas lancer l’enregistrement expérimental. Vérifier à l’arrêt les connexions habituelles.'}
});
// A positive notification count is never a sporting field, nor evidence of decoding.
const boundedCount=x=>Number.isSafeInteger(x)&&x>=0?x:null;
const measurement=x=>x==='OBSERVED'?'OBSERVED':'UNAVAILABLE';
export function createFieldPreflight(){
 let state='CHOICE',tested=false,observation=null,direct=null,attempt=0,abortRequested=false;
 const view=()=>({state,primary:STEPS[state].label?{label:STEPS[state].label,enabled:true}:null,instruction:STEPS[state].instruction,stopAvailable:['DURA_PENDING','DIRECT_PENDING'].includes(state),sourceMode:'DIRECT',duraTestAttempted:tested,duraObservation:observation,direct:direct?{...direct}:null,...FLAGS});
 function choose({atRest=false,tryDura=false,heartOnDura=false,cadenceOnDura=false,activityRunning=false,noOtherAcquisition=false,noNewPairing=false}={}){
  if(state!=='CHOICE'||atRest!==true)return view();
  // Distinct state from the previous test: both sensors actually connected on Dura.
  state=tryDura===true&&heartOnDura===true&&cadenceOnDura===true&&activityRunning===true&&noOtherAcquisition===true&&noNewPairing===true?'DURA_READY':'DURA_CLEANUP';return view();
 }
 function skipDura({atRest=false,explicit=false}={}){if(state==='DURA_READY'&&atRest===true&&explicit===true)state='DURA_CLEANUP';return view()}
 function beginDura({atRest=false,explicit=false,conditionsStillValid=false}={}){if(state!=='DURA_READY'||tested||atRest!==true||explicit!==true||conditionsStillValid!==true)return null;tested=true;state='DURA_PENDING';return {attempt:++attempt,listenMs:45000,passiveMetadataOnly:true,decodeAllowed:false,retainPayload:false,businessWriteAllowed:false,atRest:true}}
 function settleDura(token,result,{settled=false}={}){if(state!=='DURA_PENDING'||token!==attempt||settled!==true)return view();observation={notifications:boundedCount(result?.observedNotificationCount),status:'TELEMETRIE-NON-QUALIFIEE',interrupted:abortRequested||result?.status==='USER-STOP'};state='DURA_CLEANUP';return view()}
 // An abort request alone is NOT completion (e.g. Android chooser remains open).
 function interrupt(){if(state==='DURA_PENDING'||state==='DIRECT_PENDING')abortRequested=true;else if(state!=='COMPLETE')state='ABORTED';return view()}
 function cleanup({atRest=false,duraOffDeclared=false,diagnosticClosedDeclared=false}={}){if(state!=='DURA_CLEANUP'||atRest!==true||duraOffDeclared!==true||diagnosticClosedDeclared!==true)return view();state='DIRECT_READY';abortRequested=false;return view()}
 function beginDirect({atRest=false,explicit=false}={}){if(state!=='DIRECT_READY'||atRest!==true||explicit!==true)return null;state='DIRECT_PENDING';return {attempt:++attempt,knownSensorsOnly:true,sourceMode:'DIRECT'}}
 function settleDirect(token,result,{settled=false}={}){if(state!=='DIRECT_PENDING'||token!==attempt||settled!==true)return view();if(abortRequested){state='ABORTED';return view()}direct={heart:measurement(result?.heart),cadence:measurement(result?.cadence)};state='DIRECT_CHECK';return view()}
 function confirmDirect({atRest=false,explicit=false,missingAcknowledged=false}={}){if(state!=='DIRECT_CHECK'||atRest!==true||explicit!==true)return view();if((direct.heart!=='OBSERVED'||direct.cadence!=='OBSERVED')&&missingAcknowledged!==true)return view();state='DURA_ON';return view()}
 function confirmDuraOn({atRest=false,normalUseDeclared=false}={}){if(state==='DURA_ON'&&atRest===true&&normalUseDeclared===true)state='COMPLETE';return view()}
 return Object.freeze({view,choose,skipDura,beginDura,settleDura,interrupt,cleanup,beginDirect,settleDirect,confirmDirect,confirmDuraOn});
}
