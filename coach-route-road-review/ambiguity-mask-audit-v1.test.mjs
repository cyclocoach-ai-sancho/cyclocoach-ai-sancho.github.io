import test from 'node:test';import assert from 'node:assert/strict';
import {createMaskAudit,maskingPolicy} from './ambiguity-mask-audit-v1.mjs';
import {observeAmbiguity} from './ambiguity-continuity-v1.mjs';
import {buildHistoryIndex} from './historical-practicability-v1.mjs';
const arc=(way,from,to,opts={})=>({way,from,to,allowed:true,conflict:false,gap:1,angle:0,heading:0,...opts});
const unique=(...candidates)=>({status:'UNIQUE-CANDIDATE-CHAIN',lengthM:5,candidates,category:null});
const amb=(candidates,category='MULTIWAY-CLOSE-HEADING')=>({status:'AMBIGUOUS',lengthM:5,candidates,category});
const maskSteps=Array.from({length:7},(_,i)=>({a:[i*5,0],b:[(i+1)*5,0]}));
function push(audit,rows,steps=maskSteps){let result=null;for(let i=0;i<rows.length;i++)result=audit.push(steps[i],rows[i]);return result}
test('real masked coordinates reach observer only on five equal chord samples; exact relative agreement',()=>{
 const steps=maskSteps.map((s,i)=>({a:[s.a[0],i===3?2:0],b:[s.b[0],i===2?2:0]})),calls=[];
 const a=createMaskAudit({transition:()=>true,observe:s=>{calls.push(s);return amb([arc(1,'a','b'),arc(2,'x','y')])}});
 const r=push(a,Array.from({length:7},()=>unique(arc(1,'a','b'))),steps);
 assert.equal(r.allAgree,true);assert.equal(calls.length,5);assert.ok(calls.every(s=>s.a[1]===0&&s.b[1]===0));
 const s=a.result();assert.equal(s.maskedSamples,5);assert.equal(s.ambiguousSuggested,5);assert.equal(s.ambiguousAgreed,5);assert.equal(s.ambiguousCoverage,1);assert.equal(s.ambiguousAgreementAmongSuggestions,1);assert.equal(s.ambiguousRunsAgreed,1);assert.equal(s.negativeMissingSuggestions,0);assert.equal(s.referenceIndependentGroundTruth,false);assert.equal(s.navigationAuthorized,false);
});
test('same-way shortcut prediction is counted as a disagreement with a masked real detour reference',()=>{
 const rows=[unique(arc(1,'a','b')),unique(arc(2,'b','c')),unique(arc(2,'b','c')),unique(arc(2,'b','c')),unique(arc(2,'b','c')),unique(arc(2,'b','c')),unique(arc(1,'c','d'))];
 // A plausible same-way chain is supplied by the masked observation, but not the reference.
 let i=0;const a=createMaskAudit({transition:()=>true,observe:()=>amb([arc(1,'b','c'),arc(3,'x','y')])});
 push(a,rows);const s=a.result();assert.equal(s.ambiguousSuggested,5);assert.equal(s.ambiguousDisagreed,5);assert.equal(s.ambiguousAgreed,0);assert.equal(s.ambiguousAgreementAmongSuggestions,0);assert.equal(s.windowsDisagree,1);assert.equal(s.ambiguousRunsDisagreed,1);
});
test('missing anchor / same-way complex masked ambiguity is abstained, not wrong and not successful',()=>{
 const a=createMaskAudit({transition:()=>true,observe:()=>amb([arc(1,'a','b')],'SAME-WAY-COMPLEX')});
 push(a,Array.from({length:7},()=>unique(arc(1,'a','b'))));
 const s=a.result();assert.equal(s.ambiguousSamples,5);assert.equal(s.ambiguousSuggested,0);assert.equal(s.ambiguousAbstained,5);assert.equal(s.ambiguousAgreementAmongSuggestions,null);assert.equal(s.ambiguousRunsAbstained,1);assert.equal(s.byCategory['TOO-MANY'].agreementAmongSuggestions,null);
});
test('masked unique wrong way is measured separately; no false resolution',()=>{
 const a=createMaskAudit({transition:()=>true,observe:()=>unique(arc(2,'x','y'))});
 push(a,Array.from({length:7},()=>unique(arc(1,'a','b'))));const s=a.result();
 assert.equal(s.uniqueMaskedDisagreed,5);assert.equal(s.ambiguousSamples,0);assert.equal(s.windowsDisagree,1);assert.equal(s.ambiguousCoverage,null);
});
test('out-of-coverage masked step is unknown and does not invent a bridge',()=>{
 let n=0;const a=createMaskAudit({transition:()=>true,covers:()=>++n!==3,observe:()=>amb([arc(1,'a','b'),arc(2,'x','y')])});
 push(a,Array.from({length:7},()=>unique(arc(1,'a','b'))));const s=a.result();
 assert.equal(s.unknownMaskedSamples,1);assert.equal(s.ambiguousSamples,4);assert.equal(s.ambiguousSuggested,0);assert.equal(s.ambiguousRunsAbstained,2);assert.equal(s.windowsAbstain,1);
});
test('unqualified reference and partial windows cannot enter qualification denominator',()=>{
 let calls=0;const a=createMaskAudit({transition:()=>false,observe:()=>{calls++;return unique(arc(1,'a','b'))}});
 const rows=Array.from({length:7},(_,i)=>unique(arc(1,'a'+i,'a'+(i+1))));push(a,rows);
 rows[2]=amb([arc(1,'a','b'),arc(2,'z','x')]);push(a,rows);
 push(a,rows.slice(0,3));a.breakSequence();const s=a.result();
 assert.equal(s.windowsConsidered,2);assert.equal(s.windowsQualified,0);assert.equal(s.windowExclusions['REFERENCE-TRANSITION-NON-CORROBOREE'],1);assert.equal(s.windowExclusions['REFERENCE-NON-UNIQUE'],1);assert.equal(s.partialSamples,3);assert.equal(calls,0);
});
test('actual source/graph candidate extraction on synthetic parallel geometry creates genuine masked ambiguity',()=>{
 const dataset='osm-'+'a'.repeat(64),e=(way,y,from,to)=>({key:'e'+way,dataset,wayId:way,a:[0,y],b:[40,y],len:40,reason:'hard-surface-candidate',highway:'residential',surface:'asphalt',allowedDirection:'both',direction:'both',fromId:from,toId:to,v3:0,v4:3});
 const idx=buildHistoryIndex([e(1,0,1,2),e(2,5,3,4)]);
 const r=observeAmbiguity(idx,{a:[5,0],b:[10,0]},{graph:true});
 assert.equal(r.status,'AMBIGUOUS');assert.equal(r.category,'MULTIWAY-CLOSE-HEADING');assert.equal(r.candidates.length,2);
});
