import test from 'node:test';
import assert from 'node:assert/strict';
import {cadenceState,guardedCeiling,reviewMatrix} from './guards-v1.mjs';
import {reviewCadenceProfile} from '../grade-class-v1.mjs';
const p=(objectiveId,phaseId,entries)=>({objectiveId,phaseId,revision:'pilot',entries});
const full=Array.from({length:8},(_,band)=>({band,range:[89,91]}));
test('exact requested gearing example: 6.2 km/h, 28/36, 2.170m; no action from max minus 5',()=>{
 const args={samples:Array.from({length:11},(_,i)=>({t:i*1000,speedMps:6.2/3.6})),calibration:{lowerM:2.17,upperM:2.17,referenceDeclared:true},bike:{smallestChainring:28,largestCog:36,configurationDeclared:true},context:{objectiveId:'FLUIDITE',phaseId:'TRAVAIL',revision:'pilot',band:4,pedalling:true,descent:false,strongWind:false,speedReliable:true,slopeClassCorroborated:true,stable:true},profile:reviewCadenceProfile(p('FLUIDITE','TRAVAIL',full))};
 const read=rpm=>guardedCeiling(args,{linked:true,fresh:true,rpm});
 const r=read(55);assert.ok(Math.abs(r.physicalMaxRpm-61.2244897959)<.001);assert.ok(!r.gearKnown);assert.equal(r.rangeCandidate[1],56);
 for(const rpm of [r.physicalMaxRpm-5,r.physicalMaxRpm-4,r.physicalMaxRpm,70]){const x=read(rpm);assert.equal(x.shadowAction,null);assert.equal(x.voiceAllowed,false);assert.equal(x.cadenceTarget,null)}
 for(const x of [{linked:false,fresh:true,rpm:0,zeroCorroborated:true},{linked:true,fresh:false,rpm:90},{linked:true,fresh:true,rpm:0,zeroCorroborated:true}])assert.equal(guardedCeiling(args,x).shadowAction,null)
});
test('zero measured is not unknown; missing or stale, even numerical 0 or nonzero, always unknown',()=>{
 for(const r of [{},{linked:false,fresh:true,rpm:0,zeroCorroborated:true},{linked:true,fresh:false,rpm:80},{linked:true,fresh:true,rpm:0},{linked:true,fresh:true,rpm:null}])assert.equal(cadenceState(r).kind,'UNKNOWN');
 assert.equal(cadenceState({linked:true,fresh:true,rpm:0,zeroCorroborated:true,moving:true}).kind,'COASTING-MEASURED');
 assert.equal(cadenceState({linked:true,fresh:true,rpm:0,zeroCorroborated:true}).kind,'ZERO-MEASURED');
 assert.equal(cadenceState({linked:true,fresh:true,rpm:90}).kind,'PEDALLING-MEASURED');
});
test('exhaustive objective x phase x 8, missing never borrows; incomplete profile stays blocked',()=>{
 const objectives=['FORCE','FLUIDITE'],phases=['ECHAUFFEMENT','TRAVAIL','RETOUR'],profiles=[p('FORCE','TRAVAIL',full.map(r=>({...r,range:[55,60]}))),p('FLUIDITE','TRAVAIL',full),p('FLUIDITE','RETOUR',full.slice(0,7))];
 const m=reviewMatrix({objectives,phases,revision:'pilot',profiles});assert.equal(m.rows.length,48);assert.equal(m.missing,25);assert.equal(m.blocked,32);
 for(const r of m.rows){assert.equal(r.cadenceTarget,null);if(r.objectiveId==='FORCE'&&r.phaseId==='TRAVAIL')assert.deepEqual(r.rangeCandidate,[55,60]);else if(r.objectiveId==='FLUIDITE'&&r.phaseId==='TRAVAIL')assert.deepEqual(r.rangeCandidate,[89,91]);else assert.equal(r.rangeCandidate,null)}
 for(const extra of [p('FORCE','TRAVAIL',full),p('BOGUS','TRAVAIL',full),{...p('FORCE','RETOUR',full),revision:'wrong'}])assert.throws(()=>reviewMatrix({objectives,phases,revision:'pilot',profiles:[...profiles,extra]}));
});
