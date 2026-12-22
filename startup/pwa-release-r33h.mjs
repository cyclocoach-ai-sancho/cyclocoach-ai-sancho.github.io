// R33H: proposed release envelope only. No DOM access, installation, network,
// cache mutation, storage migration or activation. A compatible manifest is
// not proof that Chrome created a WebAPK or that Android works offline.
export const PROPOSED=Object.freeze({
 origin:'https://cyclocoach-ai-sancho.github.io',
 scope:'/app/',
 start:'/app/index.html',
 id:'/app/',
 manifest:'/app/manifest.webmanifest',
 worker:'/app/sw.mjs'
});
const ck=(b,m)=>{if(!b)throw Error(m)};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(value,path)=>value===PROPOSED.origin+path;
const pathOk=path=>typeof path==='string'&&/^\/app\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.png$/.test(path);
const safeName=s=>typeof s==='string'&&s.length>0&&s.length<=100;
const flags=()=>({productionActivationAuthorized:false,installationProven:false,offlineOperationProven:false,physicalAndroidProven:false});
const allowed=new Set(['id','name','short_name','lang','start_url','scope','display','background_color','theme_color','icons','prefer_related_applications','description']);
const allowedIcon=new Set(['src','sizes','type','purpose']);
const color=s=>typeof s==='string'&&/^#[a-fA-F0-9]{6}$/.test(s);

// A deliberately narrow candidate profile, not a general-purpose manifest
// parser. The proposed stable path must first pass final origin/identity review.
export function checkManifestCandidate({manifest:m,documentUrl,manifestUrl,workerUrl,workerScope,decodedIcons}={}){
 ck(plain(m)&&Object.keys(m).every(k=>allowed.has(k)),'MANIFEST-CHAMPS');
 ck(exact(documentUrl,PROPOSED.start)&&exact(manifestUrl,PROPOSED.manifest)&&exact(workerUrl,PROPOSED.worker)&&exact(workerScope,PROPOSED.scope),'ADRESSES-CANDIDAT');
 ck(m.id===PROPOSED.id&&m.scope===PROPOSED.scope&&m.start_url===PROPOSED.start,'IDENTITE-PWA');
 ck(m.name==='CycloCoach AI'&&m.short_name==='CycloCoach AI'&&m.lang==='fr'&&m.display==='standalone'&&m.prefer_related_applications===false,'INSTALLATION-PWA');
 ck(color(m.background_color)&&color(m.theme_color)&&(!Object.hasOwn(m,'description')||safeName(m.description)),'PRESENTATION');
 ck(Array.isArray(m.icons)&&m.icons.length>=2&&m.icons.length<=4&&Array.isArray(decodedIcons)&&decodedIcons.length===m.icons.length,'ICONES');
 const paths=new Set(),sizes=new Set();
 for(const icon of m.icons){
  ck(plain(icon)&&Object.keys(icon).every(k=>allowedIcon.has(k))&&pathOk(icon.src)&&icon.type==='image/png'&&['192x192','512x512'].includes(icon.sizes)&&['any','maskable'].includes(icon.purpose),'ICONE-MANIFESTE');
  ck(!paths.has(icon.src),'ICONE-DUPLIQUEE');paths.add(icon.src);
  const n=Number(icon.sizes.split('x')[0]),matches=decodedIcons.filter(d=>d?.url===PROPOSED.origin+icon.src);
  ck(matches.length===1&&matches[0].decoded===true&&matches[0].type==='image/png'&&matches[0].width===n&&matches[0].height===n,'ICONE-DECODEE-DIFFERENTE');
  if(icon.purpose==='any')sizes.add(n);
 }
 ck(sizes.has(192)&&sizes.has(512),'ICONES-ANY-REQUIS');
 return Object.freeze({status:'ENVELOPPE-CANDIDATE-COMPATIBLE',manifestShapeCompatible:true,declaredIconDecodeMatches:true,proposedScope:PROPOSED.scope,originIsolationProven:false,storageIsolationProven:false,...flags()});
}

// Browser observations are evidence only about this launch, not direct proof
// of Android launcher integration, installability or a fully offline activity.
const modes=new Set(['browser','standalone','minimal-ui','fullscreen','window-controls-overlay','unknown']);
export function describeLaunchObservation(o){
 ck(plain(o)&&exact(o.url,PROPOSED.start)&&o.secure===true&&o.topLevel===true&&modes.has(o.displayMode),'OBSERVATION-ADRESSE');
 ck(typeof o.online==='boolean'&&typeof o.cacheIntegrityVerified==='boolean','OBSERVATION-CHAMPS');
 const expectedController=exact(o.controllerUrl,PROPOSED.worker)&&exact(o.registrationScope,PROPOSED.scope);
 const mode=o.displayMode==='standalone'?'MODE-AUTONOME-OBSERVE':o.displayMode==='browser'?'MODE-NAVIGATEUR-OBSERVE':'MODE-AUTRE-OU-INCONNU';
 return Object.freeze({status:mode,standaloneReported:o.displayMode==='standalone',candidateControllerReported:expectedController,cacheIntegrityReported:expectedController&&o.cacheIntegrityVerified,networkReported:o.online?'EN-LIGNE':'HORS-LIGNE',...flags()});
}

// Compatibility of identity between candidate releases, not proof of safe
// update/migration. Never require reinstallation or clear previous caches.
export function compareCandidateIdentity(oldM,newM){
 for(const m of [oldM,newM])ck(plain(m)&&m.id===PROPOSED.id&&m.scope===PROPOSED.scope&&m.start_url===PROPOSED.start,'IDENTITE-PWA-MODIFIEE');
 return Object.freeze({status:'IDENTITE-CANDIDAT-CONSERVEE',sameId:true,sameScope:true,sameStart:true,updateSafetyProven:false,dataPreservationProven:false,...flags()});
}

// Checklists report readiness to REVIEW, never admission. The device receipt
// may be declared by the cyclist and is not an authenticated operating-system fact.
const required=['exactDeploymentVerified','chromeAndroidInstallationObserved','launcherEntryObserved','standaloneLaunchObserved','offlineColdLaunchObserved','preparedOfflineOperationObserved','safeUpdateObserved','sourceHistoryPreserved','backupAndRollbackVerified','separateStorageRiskReviewed','physicalFunctionalChecksComplete'];
export function reviewReleaseEvidence(e){
 ck(plain(e)&&Object.keys(e).sort().join('|')===[...required].sort().join('|')&&required.every(k=>typeof e[k]==='boolean'),'PREUVES-LISTE');
 const missing=required.filter(k=>!e[k]);return Object.freeze({status:missing.length?'REVUE-INCOMPLETE':'REVUE-HUMAINE-REQUISE',missing:Object.freeze(missing),allChecklistItemsReported:missing.length===0,productionActivationAuthorized:false,installationIndependentlyProven:false,physicalAndroidIndependentlyProven:false});
}
