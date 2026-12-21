import test from 'node:test';import assert from 'node:assert/strict';
import {presentReport} from './report-view.mjs';
import {analyzeSavedCoachReport,LABELS} from '../r32w/report.mjs';
import {inspectFitOriginal} from '../r32w/fit-reconciliation.mjs';
import {makeJournal,memoryStore,fitFixture,ID} from '../r32w/fixtures.mjs';
test('unmeasured altitude and sensors, free activity: 12 headings, no invented score or measurements',async()=>{
 const j=await makeJournal({missingAltitude:true,hr:null,cadence:null}),r=await analyzeSavedCoachReport(memoryStore(j),ID,{explicit:true}),v=presentReport(r);
 assert.deepEqual(v.rubrics.map(x=>x.title),LABELS);assert.equal(v.analysisComplete,false);assert.equal(v.fitAssociated,false);
 const text=JSON.stringify(v);assert.match(text,/aucune note sur 10/i);assert.match(text,/aucune grille prescrite/i);assert.match(text,/FC moyenne GPS","—"/);assert.match(text,/D\+ descriptif GPS","—"/);assert.match(text,/Plat exactement 0 %/);assert.match(text,/Montée dès \+1 %, descente dès −1 %/);
 const groups=v.rubrics[4].blocks.find(b=>b.rows);assert.equal(groups.rows.length,8);assert.ok(groups.rows.every(x=>x[2]==='—'&&x[3]==='—'&&x[4]==='—'&&x[5]==='—'));
 assert.throws(()=>presentReport({...r,gradeQualified:true}),/RAPPORT-FORMAT/);
});
test('associated verified FIT and native are separated, no invented native VAM',async()=>{
 const j=await makeJournal({}),raw=fitFixture(),f=await inspectFitOriginal(raw,{explicit:true}),r=await analyzeSavedCoachReport(memoryStore(j),ID,{explicit:true,fitBytes:raw,confirmFitSha:f.sha256}),v=presentReport(r);
 assert.equal(v.fitAssociated,true);assert.equal(v.rubrics.length,12);assert.match(JSON.stringify(v.rubrics[0]),/jamais additionnées/);
 const tables=v.rubrics[4].blocks.filter(b=>b.rows);assert.equal(tables.length,2);assert.ok(tables[0].rows.every(x=>x[5]==='—'));assert.equal(tables[1].rows.length,8);
 assert.equal(v.rubrics[11].blocks.filter(b=>b.bars).length,2);
});
