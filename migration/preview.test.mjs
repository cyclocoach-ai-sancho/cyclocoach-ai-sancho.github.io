import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
import {validateMigration} from './validate.mjs';
import {describe} from './preview.mjs';
const date='2026-12-18';
async function sample(){const r=await validateMigration(await fixture(),date,{includeCoach:true});return {...r,status:'VERIFIED',reopened:true}}
test('R22E uses historical validated context, no activation',async()=>{const r=await sample(),s=describe(r);assert.equal(s.activities,2);assert.equal(s.activationAuthorized,false);assert.ok(s.ageDays>0)});
test('R22E refuses altered permission or mismatched count',async()=>{const r=await sample();r.coach.context.permissions.prescription=true;assert.throws(()=>describe(r));r.coach.context.permissions.prescription=false;r.activities++;assert.throws(()=>describe(r))});
test('R22E default validator does not expose coach context',async()=>{const r=await validateMigration(await fixture(),date);assert.equal(r.status,'VALIDATED');assert.equal('coach' in r,false)});
