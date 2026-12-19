import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTransfer,projectEvolab} from './view.mjs';
const now=Date.parse('2026-12-19T12:00:00Z'),time=s=>(Date.parse(s)-631065600000)/1000;
const load={schema:'R25A-load-v1',activationAuthorized:false,asOf:'2026-12-19',strictComparison35:{direction:'unknown'},conditionalComparison35:{direction:'unknown'},confirmedDays:0};
const context={schema:'R25B-context-v1',activationAuthorized:false,date:load.asOf,caution:'REPORTER-REEXAMINER',observation:null},catalog={manifest:{activities:[{reviewKey:JSON.stringify([time('2026-12-19T08:00:00Z'),3600000])}]}};
const data={schema:'CCAI-EvoLab-transfer-v1',source:'COROS-EvoLab-via-ChatGPT',capturedAt:'2026-12-19T11:00:00.000Z',recovery:{percent:62,level:'Fictitious',estimatedHours:12},load:[{date:'2026-12-18',shortTerm:80,longTerm:60,ratio:1.33,comment:'Maintaining'},{date:'2026-12-19',shortTerm:78,longTerm:60,ratio:1.3,comment:'Maintaining'}]};
const project=(x)=>projectEvolab(load,context,catalog,x===null?null:JSON.stringify(x),now);
test('actual supplier fields projected separately, no fabricated fatigue or overriding personal caution',()=>{
 const v=project(data);assert.equal(v.external.recovery.percent,62);assert.equal(v.external.load[0].date,'2026-12-19');assert.equal(v.external.fresh,true);assert.equal(v.external.loadCurrent,true);assert.equal(v.external.authenticityVerified,false);assert.equal(v.external.providerValueTimestamp,null);assert.equal(v.external.usedForDecision,false);assert.equal(v.local.caution,'REPORTER-REEXAMINER');assert.equal(v.combinedScore,null);assert.equal(v.fatigueEstimated,false);assert.equal(v.directCorosAuthorized,false);
});
test('retrieval prior to more recent activity or aged retrieval is not current',()=>{
 const a=project({...data,capturedAt:'2026-12-19T08:30:00.000Z'});assert.equal(a.external.fresh,false);assert.equal(a.external.afterActivity,true);
 const b=project({...data,capturedAt:'2026-12-19T01:00:00.000Z'});assert.equal(b.external.fresh,false);
 const c=project({...data,capturedAt:'2026-12-18T18:00:00.000Z',load:[data.load[0]]});assert.equal(c.external.fresh,false);assert.equal(c.external.loadCurrent,false);
});
test('missing external state and nullable values remain unavailable, no imputation',()=>{
 assert.equal(project(null).external,null);
 const x=project({...data,recovery:null,load:[{date:'2026-12-19',shortTerm:null,longTerm:0,ratio:null,comment:null}]});assert.equal(x.external.recovery,null);assert.equal(x.external.load[0].shortTerm,null);assert.equal(x.external.load[0].longTerm,0);assert.equal(x.external.load[0].ratio,null);
});
test('refuse future query or day, duplicate date, out of range percent and hidden fields',()=>{
 for(const bad of [{...data,capturedAt:'2026-12-19T12:00:01.000Z'},{...data,load:[{...data.load[0],date:'2026-12-20'}]},{...data,load:[data.load[0],data.load[0]]},{...data,recovery:{...data.recovery,percent:106}},{...data,token:'secret'},{...data,recovery:{...data.recovery,fatigue:15}}])
  assert.throws(()=>parseTransfer(JSON.stringify(bad),now));
 assert.throws(()=>parseTransfer('x'.repeat(8193),now),/TAILLE/);
});
