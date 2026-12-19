import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../supplement/collection-reader-r25a.mjs';
import {buildCatalog} from '../migration/legacy/banc-r9j-collection/collection.mjs';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {dayInventory,applySelection,emptyLedger} from '../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs';
import {capture,projectRecovery} from './view.mjs';
const now=Date.parse('2026-12-19T12:00:00Z'),time=s=>(Date.parse(s)-631065600000)/1000;
async function input(extra=[]){
 const {seed,collection}=await readBackup(await fixture()),files=[...collection.files,...extra.map(o=>new Blob([qualifiedFixture(o)]))],catalog=await buildCatalog(seed,files),rows=new Map();let profile;
 const analytics=await inspectCollection(seed,files,{onProfile:p=>{profile=p},onPrimary:r=>capture(rows,r,profile)});
 return {s:{catalog,analytics,activities:rows.size,activationAuthorized:false},rows,profile};
}
const project=(i,ledger=null)=>projectRecovery(i.s,i.rows,i.profile,ledger,now);
function confirm(i,dates){const d=dayInventory(i.s.catalog,now);return applySelection(emptyLedger(),d,{expectedRevision:0,attestation:'all-cycling-sessions-recorded-in-local-days',asOf:d.asOf,source:d.source,dates})}
test('real archive projected against current Paris day: unknown remains unknown, no fabricated recovery',async()=>{
 const i=await input(),v=project(i);
 assert.equal(v.rows.length,43);assert.equal(v.asOf,'2026-12-19');assert.equal(v.confirmedDays,0);assert.equal(v.rows.at(-1).status,'today-open');assert.equal(v.rows.at(-2).status,'unknown');assert.equal(v.rows.at(-2).recordedLower,null);
 assert.equal(v.periods.recent.meanLower,null);assert.equal(v.strictComparison35.direction,'unknown');assert.equal(v.recoveryEstimated,false);assert.equal(v.activationAuthorized,false);assert.ok(!JSON.stringify(v).includes(i.s.catalog.source[0]));
});
test('midnight allocation preserves duration and incomplete coverage; latest day separate',async()=>{
 const i=await input([{start:time('2026-12-17T22:59:30Z'),elapsed:90},{start:time('2026-12-19T09:00:00Z'),elapsed:100,edit:r=>({...r,hr:r.i<50?null:130})}]),v=project(i);
 const a=v.rows.find(r=>r.date==='2026-12-17'),b=v.rows.find(r=>r.date==='2026-12-18');
 assert.equal(a.observedStrict,30);assert.equal(b.observedStrict,60);assert.equal(a.recordedSessions,1);assert.equal(b.recordedSessions,1);assert.ok(v.rows.at(-1).recordedStrictUpper>v.rows.at(-1).recordedStrictLower);assert.equal(v.periods.recent.recordedDays,2);
});
test('confirmed no cycling differs from missing date and stale confirmation is not reused',async()=>{
 const i=await input(),ledger=confirm(i,['2026-12-18']),v=project(i,ledger);assert.equal(v.rows.at(-2).status,'confirmed-no-cycling');assert.equal(v.rows.at(-2).strictLower,0);assert.equal(v.confirmedDays,1);assert.equal(v.periods.recent.strictMeanLower,null);
 const tampered=structuredClone(ledger);tampered.records[0].base[0]='0'.repeat(64);const x=project(i,tampered);assert.equal(x.staleDays,1);assert.equal(x.confirmedDays,0);
});
test('all 42 individually confirmed days allow model trend but never readiness or prescription',async()=>{
 const i=await input([{start:time('2026-12-18T10:00:00Z'),elapsed:100}]),dates=dayInventory(i.s.catalog,now).asOf;assert.equal(dates,'2026-12-19');
 const ds=Array.from({length:42},(_,j)=>new Date(now-(j+1)*86400000).toISOString().slice(0,10));
 const v=project(i,confirm(i,ds));assert.equal(v.confirmedDays,42);assert.equal(v.strictComparison35.direction,'higher');assert.equal(v.periods.long.confirmedDays,42);assert.equal(v.fitnessEstimated,false);assert.equal(v.fatigueEstimated,false);
});
test('mismatched integrals rejected before making new estimate',async()=>{const i=await input();i.s.analytics.indexSport.all.road.strict.equivalentMinutes=999;assert.throws(()=>project(i),/INTEGRALE/)});
test('the six restored historical modules retain pinned Git blob hashes',async()=>{
 const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto'),m=JSON.parse(await readFile(new URL('./legacy-manifest.json',import.meta.url)));
 assert.equal(m.files.length,6);
 for(const r of m.files){const b=await readFile(new URL('./legacy/'+r.oldPath,import.meta.url));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),r.sha)}
});
