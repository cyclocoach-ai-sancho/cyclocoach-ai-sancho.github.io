import test from 'node:test';import assert from 'node:assert/strict';
import {reviewDedicatedOrigin,originChangePlan} from '../startup/origin-continuity-r34d.mjs';
import {backupFreshness} from '../origin-backup/backup-freshness-r34e.mjs';
import {reviewCurrentPart,END_CURRENT} from './current-edition-r34f.mjs';
import {MIGRATION_SCHEMA} from './migration-v6-r33e.mjs';
import {SNAPSHOT_SCHEMA} from '../origin-backup/snapshot-v6.mjs';
const a='https://test.example.test',b='https://production.example.test',c='https://replaced.example.test';
const end='## '+END_CURRENT;
test('dedicated origin gate rejects shared path and shared origin, no automatic admission',()=>{
 assert.equal(reviewDedicatedOrigin({candidateOrigin:a+'/app/',bankOrigins:[a]}).status,'ORIGIN-NOT-CANONICAL');
 assert.equal(reviewDedicatedOrigin({candidateOrigin:a,bankOrigins:[a]}).status,'SHARED-WITH-BANK');
 assert.equal(reviewDedicatedOrigin({candidateOrigin:b,bankOrigins:[a]}).status,'CANDIDATE-NOT-RESERVED-OR-VERIFIED');
 const r=reviewDedicatedOrigin({candidateOrigin:b,bankOrigins:[a],deploymentEvidence:{origin:b,exactDeploymentVerified:true,controlVerified:true,noUnrelatedSameOriginPagesReviewed:true,stableFreeHostingReviewed:true}});assert.equal(r.status,'DEDICATED-CANDIDATE-REVIEW');assert.equal(r.dataAdmissionAllowed,false);
 assert.equal(reviewDedicatedOrigin({candidateOrigin:c,existingDataOrigin:b,bankOrigins:[a]}).status,'ORIGIN-CHANGE-HOLD');
});
test('origin change is manual and separately approved; preservation, readback and all evidence required',()=>{
 const r=originChangePlan({from:b,to:c,sourcePreserved:true,exportVerified:true});assert.equal(r.status,'MIGRATION-HOLD');assert.ok(r.pending.includes('readbackVerified'));assert.equal(r.sourceDeletionAllowed,false);
 const t=originChangePlan({from:b,to:c,sourcePreserved:true,exportVerified:true,externalCopiesReported:true,secretAvailable:true,exactReceipt:true,isolatedDestinationVerified:true,readbackVerified:true,explicitMigrationApproval:true});
 assert.equal(t.status,'MANUAL-REVIEW-ONLY');assert.equal(t.migrationPerformed,false);assert.equal(t.automaticRedirectAllowed,false);assert.equal(t.requiresD75Review,true)
});
const fp='a'.repeat(64),alt='b'.repeat(64),one={id:'a',revision:fp},two={id:'b',revision:alt},three={id:'c',revision:fp},four={id:'d',revision:fp};
const receipt={schema:MIGRATION_SCHEMA,format:SNAPSHOT_SCHEMA,volumeCount:1,closingFingerprint:fp,rows:1,databases:1,snapshotBytes:200,originalExportReceiptVerified:true};
const copy=id=>({declaredExternal:true,reselectedAuthenticated:true,closingFingerprint:fp,locationId:id});
const now=1800000000000,backup={receipt,exportedAtMs:now-86400000,reselectedAtMs:now,selectedSavedSetVerified:true,inventoryBoundToReceipt:true,inventoryClosingFingerprint:fp,inventory:[one],externalCopies:[copy('one'),copy('two')],secretOutsidePhoneDeclared:true};
test('freshness only counts exact inventory and newly changed revisions; no ride-time prompts',()=>{
 const good=backupFreshness({nowMs:now,current:[one],backup,atRest:true});assert.equal(good.status,'NO-NEW-ACTIVITIES-OBSERVED');assert.equal(good.reminder,false);
 const r=backupFreshness({nowMs:now,current:[{...one,revision:alt},two,three],backup,atRest:true});assert.equal(r.status,'EXPORT-STALE');assert.equal(r.newOrChangedActivities,3);assert.equal(r.reminder,true);
 assert.equal(backupFreshness({nowMs:now,current:[one,two,three,four],backup,atRest:false}).reminder,false);
 assert.equal(backupFreshness({nowMs:now,current:[],backup,atRest:true}).removedActivities,1);
});
test('unbound or selected-only export never counts as fresh; time threshold uses original export not reselect date',()=>{
 const r=backupFreshness({nowMs:now,current:[one],backup:{...backup,inventoryClosingFingerprint:alt},atRest:true});assert.equal(r.status,'EXPORT-IDENTITY-OR-INVENTORY-UNKNOWN');assert.equal(r.newOrChangedActivities,null);assert.equal(r.reminder,true);
 assert.equal(backupFreshness({nowMs:now,current:[one],backup:{...backup,receipt:{...receipt,originalExportReceiptVerified:false}}}).status,'EXPORT-IDENTITY-OR-INVENTORY-UNKNOWN');
 assert.equal(backupFreshness({nowMs:now,current:[one],backup:{...backup,exportedAtMs:now-8*86400000},atRest:true}).status,'EXPORT-STALE');
 assert.equal(backupFreshness({nowMs:now,current:[one],backup:{...backup,externalCopies:[copy('one'),copy('one'),{...copy('two'),closingFingerprint:alt}]},atRest:true}).externalCopiesDeclared,1);
 assert.equal(backupFreshness({nowMs:now,current:[one],backup:{...backup,secretOutsidePhoneDeclared:false},atRest:true}).reminder,true);
 assert.equal(backupFreshness({nowMs:now,current:[one],atRest:true}).status,'NO-VERIFIED-EXPORT');
 assert.throws(()=>backupFreshness({nowMs:now,current:[one,one],backup}),/INVENTORY/);
});
const head='# Document\n\n## Verdict\nD75 remplace calendrier R33D.\n## Registre A27\nA27-01 ouvert.\n## Feuille de réception\nNON-ACTIVE.\n';
const rep=[{oldId:'R33D',newId:'D75',reason:'second profil non requis maintenant'}];
test('current section boundary, direct replacement, active IDs only before marker, historical text not current',()=>{
 const r=reviewCurrentPart(head+end+'\nD69 historique.',{replacements:rep,expectedActiveIds:['D75','A27-01']});assert.equal(r.status,'STRUCTURE-VALID-SEMANTIC-REVIEW-REQUIRED');assert.equal(r.semanticEquivalenceProven,false);assert.equal(r.neverTruncate,true);
 const fail=reviewCurrentPart(head+end+'\nD69 historique.',{replacements:rep,expectedActiveIds:['D69']});assert.ok(fail.issues.includes('ACTIVE-ID-NOT-IN-CURRENT:D69'));
 assert.equal(reviewCurrentPart(head+end+'\n'+end,{replacements:rep}).status,'MARKER-NOT-UNIQUE');
 assert.equal(reviewCurrentPart(head+end+'\nArchive',{replacements:[...rep,{oldId:'D75',newId:'A27-01',reason:'invalide'}]}).status,'STRUCTURE-REVIEW');
});
