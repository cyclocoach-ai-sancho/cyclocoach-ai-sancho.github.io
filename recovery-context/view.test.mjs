import test from 'node:test';
import assert from 'node:assert/strict';
import {projectContext} from './view.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../supplement/collection-reader-r25a.mjs';
import {buildCatalog} from '../migration/legacy/banc-r9j-collection/collection.mjs';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {capture,projectRecovery} from '../recovery/view.mjs';
import {dayInventory,applySelection,emptyLedger} from '../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const now=Date.parse('2026-12-19T12:00:00Z'),time=s=>(Date.parse(s)-631065600000)/1000;
const good={fatigue:'low',legs:'fresh',sleep:'good',stress:'low',health:'usual'};
function journal(f=good,when=now-3600000){return {schema:'R10S-wellbeing-v1',zone:'Europe/Paris',revision:1,records:[{date:localDay(when),observedAt:when,feel:f}]}}
async function input(extra=[],confirmed=false){
 const {seed,collection}=await readBackup(await fixture()),files=[...collection.files,...extra.map(o=>new Blob([qualifiedFixture(o)]))],catalog=await buildCatalog(seed,files),rows=new Map();let profile;
 const analytics=await inspectCollection(seed,files,{onProfile:p=>{profile=p},onPrimary:r=>capture(rows,r,profile)});
 const s={catalog,analytics,activities:rows.size,activationAuthorized:false},inv=dayInventory(catalog,now);
 const ledger=confirmed?applySelection(emptyLedger(),inv,{expectedRevision:0,attestation:'all-cycling-sessions-recorded-in-local-days',asOf:inv.asOf,source:inv.source,dates:Object.keys(inv.days).filter(d=>d!==inv.asOf)}):null;
 return {catalog,load:projectRecovery(s,rows,profile,ledger,now)};
}
const project=(i,j=null,l=null)=>projectContext(i.load,i.catalog,j,l,now);
test('missing or previous-day observation never supports favourable inference',async()=>{
 const i=await input(),v=project(i);assert.equal(v.observation,null);assert.equal(v.caution,'CONTEXTE-INSUFFISANT');assert.ok(v.flags.includes('incomplete-feelings'));assert.equal(v.recoveryEstimated,false);assert.equal(v.automaticPrescription,false);
 const y=project(i,journal({...good,fatigue:'high'},now-86400000));assert.equal(y.observation,null);assert.equal(y.latestDate,'2026-12-18');assert.equal(y.decisionFeel.fatigue,'unknown');assert.equal(y.history[0].fields.fatigue.counts.high,1);
});
test('recent declared signals take priority: warning, pain, high fatigue, poor sleep',async()=>{
 const i=await input();
 for(const [feel,c] of [[{...good,health:'warning'},'SUSPENDRE'],[{...good,legs:'pain'},'REPORTER-REEXAMINER'],[{...good,fatigue:'high'},'REPORTER-REEXAMINER'],[{...good,sleep:'poor'},'REEXAMINER']]){
  const v=project(i,journal(feel));assert.equal(v.caution,c);assert.equal(v.observation.state,'DATE-RECENTE');assert.equal(v.recoveryEstimated,false);
 }
});
test('a same-day observation made before cycling or over six hours old cannot reassure',async()=>{
 const i=await input([{start:time('2026-12-19T10:00:00Z'),elapsed:120}]);
 const stale=project(i,journal(good,now-3*3600000));assert.equal(stale.observation.state,'AVANT-ACTIVITE');assert.equal(stale.decisionFeel.health,'unknown');assert.ok(stale.flags.includes('feelings-before-activity'));
 const warning=project(i,journal({...good,health:'warning'},now-8*3600000));assert.equal(warning.caution,'SUSPENDRE');assert.equal(warning.decisionFeel.health,'warning');
 const later=project(i,journal(good));assert.equal(later.observation.state,'DATE-RECENTE');assert.equal(later.caution,'REEXAMINER');
 const age=project(await input(),journal(good,now-7*3600000));assert.equal(age.observation.state,'ANCIEN');assert.equal(age.decisionFeel.fatigue,'unknown');
});
test('confirmed low model load and fresh favourable feelings still no readiness clearance',async()=>{
 const i=await input([],true),v=project(i,journal());assert.ok(['equal','lower'].includes(v.strictDirection));assert.equal(v.caution,'AUCUNE-ALERTE-DECLAREE');assert.equal(v.fitnessEstimated,false);assert.equal(v.fatigueEstimated,false);assert.equal(v.recoveryEstimated,false);assert.equal(v.automaticPrescription,false);
});
test('confirmed rise needs review despite favourable feeling; legacy dates separate and no future modern observations',async()=>{
 const i=await input([{start:time('2026-12-18T10:00:00Z'),elapsed:100}],true);
 const l={journal:[{date:'2026-12-19',fatigue:0,pain:false,sleep:'good',note:'private example'},{date:'2026-12-20',fatigue:1,pain:false,sleep:'good',note:''}],goals:[]};
 const v=project(i,journal(),l);assert.equal(v.strictDirection,'higher');assert.equal(v.caution,'REEXAMINER');assert.equal(v.legacy.todayRecords,1);assert.equal(v.legacy.futureRecords,1);assert.equal(v.legacy.usedForDecision,false);assert.ok(!JSON.stringify(v).includes('private example'));assert.throws(()=>project(i,journal(good,now+1000)),/Horloge/);
});
test('historical R10R exact pinned blob',async()=>{
 const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto'),m=JSON.parse(await readFile(new URL('./legacy-manifest.json',import.meta.url))),b=await readFile(new URL('./legacy/context.mjs',import.meta.url));
 assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),m.sha);
});
