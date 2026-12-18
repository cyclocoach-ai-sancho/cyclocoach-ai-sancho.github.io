import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewRestored} from './reconcile.mjs';
import {fixture} from './fixture.mjs';
import {fixture as historicalFixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {dayInventory} from './legacy/banc-r10o-local-confirmations/ledger.mjs';
const now=Date.parse('2026-12-18T18:00:00Z');
test('R22H reconciles valid, stale and outside-window declarations separately',async()=>{
 const {collection:{catalog}}=await readBackup(await historicalFixture());const inv=dayInventory(catalog,now),p=fixture(),dates=Object.keys(inv.days).sort().slice(0,2);
 const record=(date,base,tokens)=>({date,confirmedAsOf:'2026-12-18',base,tokens,attestation:'all-cycling-sessions-recorded-in-local-days'});
 p.calendar.value={...p.calendar.value,revision:1,records:[record('2020-01-01',inv.source.slice(0,2),[]),record(dates[0],inv.source.slice(0,2),inv.days[dates[0]]),record(dates[1],['0'.repeat(64),'0'.repeat(64)],inv.days[dates[1]])]};
 const r=reviewRestored(catalog,p,now);assert.equal(r.valid,1);assert.equal(r.stale,1);assert.equal(r.other,1);assert.equal(r.observed7,1);assert.equal(r.available,1);assert.equal(r.confirmedRestInferred,false);assert.equal(r.activationAuthorized,false);assert.ok(r.unknown>0);
});
test('R22H empty heads remain unknown; future observation refused',async()=>{
 const {collection:{catalog}}=await readBackup(await historicalFixture());const p=fixture();p.calendar=p.wellbeing=p.availability={headPresent:false,value:null};const r=reviewRestored(catalog,p,now);assert.equal(r.valid,0);assert.equal(r.observed7,0);assert.equal(r.available,0);assert.ok(r.unknown>0);
 const q=fixture();q.wellbeing.value.records[0].observedAt=now+1000;assert.throws(()=>reviewRestored(catalog,q,now));
});
