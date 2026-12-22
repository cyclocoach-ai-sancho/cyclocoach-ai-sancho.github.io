import test from 'node:test';import assert from 'node:assert/strict';
import {PROPOSED,checkManifestCandidate,describeLaunchObservation,compareCandidateIdentity,reviewReleaseEvidence} from './pwa-release-r33h.mjs';
const m={id:PROPOSED.id,name:'CycloCoach AI',short_name:'CycloCoach AI',lang:'fr',start_url:PROPOSED.start,scope:PROPOSED.scope,display:'standalone',background_color:'#f2f6f5',theme_color:'#09644f',prefer_related_applications:false,icons:[{src:'/app/icons/a192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/app/icons/a512.png',sizes:'512x512',type:'image/png',purpose:'any'}]};
const o={manifest:m,documentUrl:PROPOSED.origin+PROPOSED.start,manifestUrl:PROPOSED.origin+PROPOSED.manifest,workerUrl:PROPOSED.origin+PROPOSED.worker,workerScope:PROPOSED.origin+PROPOSED.scope,decodedIcons:m.icons.map(x=>({url:PROPOSED.origin+x.src,type:'image/png',decoded:true,width:Number(x.sizes.split('x')[0]),height:Number(x.sizes.split('x')[0])}))};
test('compatible candidate explicitly proves neither installation nor data isolation',()=>{
 const r=checkManifestCandidate(o);assert.equal(r.status,'ENVELOPPE-CANDIDATE-COMPATIBLE');assert.equal(r.productionActivationAuthorized,false);assert.equal(r.installationProven,false);assert.equal(r.storageIsolationProven,false);
});
test('reject scope root, bank path, query/hash, alternate origin and wrong worker',()=>{
 for(const patch of [{workerScope:PROPOSED.origin+'/'},{workerScope:PROPOSED.origin+'/native-activity/'},{documentUrl:o.documentUrl+'?id=1'},{manifestUrl:o.manifestUrl+'#x'},{documentUrl:'https://sancho-svg.github.io/app/index.html'},{workerUrl:PROPOSED.origin+'/sw.mjs'}])assert.throws(()=>checkManifestCandidate({...o,...patch}),/ADRESSES/);
});
test('reject unstable id, display browser, store diversion and other application handlers',()=>{
 for(const patch of [{id:'/app/v2/'},{start_url:'/app/index.html?v=2'},{scope:'/'},{display:'browser'},{prefer_related_applications:true},{related_applications:[]},{share_target:{}},{file_handlers:[]}])assert.throws(()=>checkManifestCandidate({...o,manifest:{...m,...patch}}));
});
test('reject missing or duplicate icons, mismatched sizes, remote URLs and path traversal',()=>{
 for(const icons of [[m.icons[0]],[m.icons[0],m.icons[0]],[m.icons[0],{...m.icons[1],sizes:'192x192'}],[m.icons[0],{...m.icons[1],src:'https://else.invalid/a.png'}],[m.icons[0],{...m.icons[1],src:'/app/../a512.png'}],[m.icons[0],{...m.icons[1],purpose:'maskable'}]])assert.throws(()=>checkManifestCandidate({...o,manifest:{...m,icons}}));
 assert.throws(()=>checkManifestCandidate({...o,decodedIcons:[o.decodedIcons[0],{...o.decodedIcons[1],width:256}]}),/DECODEE/);
});
test('standalone observation is not installation or offline proof',()=>{
 const r=describeLaunchObservation({url:o.documentUrl,secure:true,topLevel:true,displayMode:'standalone',online:false,controllerUrl:o.workerUrl,registrationScope:o.workerScope,cacheIntegrityVerified:true});
 assert.equal(r.standaloneReported,true);assert.equal(r.cacheIntegrityReported,true);assert.equal(r.installationProven,false);assert.equal(r.offlineOperationProven,false);
 const b=describeLaunchObservation({url:o.documentUrl,secure:true,topLevel:true,displayMode:'browser',online:true,controllerUrl:null,registrationScope:null,cacheIntegrityVerified:true});assert.equal(b.standaloneReported,false);assert.equal(b.cacheIntegrityReported,false);
});
test('reject noncanonical, framed, insecure or invented launch observation',()=>{
 const base={url:o.documentUrl,secure:true,topLevel:true,displayMode:'browser',online:true,controllerUrl:null,registrationScope:null,cacheIntegrityVerified:false};
 for(const patch of [{url:o.documentUrl+'?x=1'},{secure:false},{topLevel:false},{displayMode:'installed'}])assert.throws(()=>describeLaunchObservation({...base,...patch}));
});
test('release identity stable across candidate update, not proof of safe update',()=>{
 const r=compareCandidateIdentity(m,{...m,theme_color:'#000000'});assert.equal(r.sameId,true);assert.equal(r.updateSafetyProven,false);assert.equal(r.dataPreservationProven,false);
 assert.throws(()=>compareCandidateIdentity(m,{...m,id:'/app/v2/'}));
});
test('checklist refuses missing evidence and never auto activates even when complete',()=>{
 const e=Object.fromEntries(['exactDeploymentVerified','chromeAndroidInstallationObserved','launcherEntryObserved','standaloneLaunchObserved','offlineColdLaunchObserved','preparedOfflineOperationObserved','safeUpdateObserved','sourceHistoryPreserved','backupAndRollbackVerified','separateStorageRiskReviewed','physicalFunctionalChecksComplete'].map(k=>[k,true]));
 assert.throws(()=>reviewReleaseEvidence({}));
 let r=reviewReleaseEvidence({...e,offlineColdLaunchObserved:false});assert.deepEqual(r.missing,['offlineColdLaunchObserved']);assert.equal(r.productionActivationAuthorized,false);
 r=reviewReleaseEvidence(e);assert.equal(r.status,'REVUE-HUMAINE-REQUISE');assert.equal(r.productionActivationAuthorized,false);assert.equal(r.installationIndependentlyProven,false);
});
