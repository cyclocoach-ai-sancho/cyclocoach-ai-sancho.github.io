import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudyCueGuide} from './study-audio-guide.mjs';
import {directionIds,directionText,approvedStudyClips,inspectApprovedDirectionFile,loadApprovedDirections} from './directional-voice.mjs';
import {APPROVED_HASH} from '../../coach-route-forecast/session/r32m/private-voice.mjs';
function fixture(){
 let time=0,count=0,visible=true;const created=[];
 const make=kind=>{const x={kind,started:[],stops:0,frequency:{value:0},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(t){x.started.push(t)},stop(){x.stops++}};created.push(x);return x};
 const c={currentTime:0,state:'running',destination:{},resume:async()=>{},close:async()=>{},createOscillator:()=>make('tone'),createGain:()=>make('gain'),createBufferSource:()=>make('voice'),decodeAudioData:async()=>{count++;return {duration:1}}};
 const g=createStudyCueGuide({context:()=>c,visible:()=>visible,now:()=>time});
 return {g,c,created,count:()=>count,advance(ms){time=ms;c.currentTime=ms/1000},hide(){visible=false;g.silence()}};
}
test('only approved directional catalogue subset, never cadence, hydration or arbitrary text as direction',()=>{
 assert.equal(directionIds.length,56);
 assert.equal(directionText('150-gauche'),'Dans 150 mètres, à gauche.');
 assert.equal(directionText('droite'),'Tournez à droite.');
 for(const id of ['hydratation','cadence-basse','30-rond-point-1','arbitrary'])assert.equal(directionText(id),null);
 assert.equal(approvedStudyClips({hash:APPROVED_HASH,status:'VERIFIED'},['gauche']),null);
});
test('refuse private store without explicit action and malformed original file',async()=>{
 let opened=false;assert.equal(await loadApprovedDirections({idb:{open(){opened=true}}}),null);assert.equal(opened,false);
 await assert.rejects(inspectApprovedDirectionFile(new Blob(['bad']),{explicit:true}));
});
test('unverified directions do not decode or announce, including a copied approval hash',async()=>{
 const f=fixture(),g=f.g;await g.test();f.advance(1000);assert.ok(g.confirm());
 assert.equal(await g.prepareStudyLibrary({hash:APPROVED_HASH,status:'VERIFIED'},['gauche'],{explicitReplay:true}),false);
 assert.equal(await g.prepareStudyLibrary({},undefined,{explicitReplay:true}),false);
 assert.equal(f.count(),0);
 assert.equal(g.playStudyDirection({kind:'direction',id:'intersection-1-imminente',clip:'gauche',text:'Tournez à gauche.',distanceM:20,at:1},1,()=>{},{explicitReplay:true}),false);
 assert.equal(g.presentation(),null);assert.equal(g.navigationAuthorized,false);
});
test('hydration single-port compatibility, direction cannot fabricate a clip, and silence stops current slot',async()=>{
 const f=fixture(),g=f.g;await g.test();f.advance(1000);g.confirm();
 assert.ok(await g.prepareVoice(new Blob([new Uint8Array(100)],{type:'audio/wav'})));
 let outcome;assert.ok(g.playVoice(x=>outcome=x));
 assert.equal(g.presentation().text,'Hydratation');
 assert.equal(g.playStudyDirection({kind:'direction',clip:'gauche'},1,()=>{},{explicitReplay:true}),false);
 assert.equal(g.playVoice(()=>{}),false);
 f.hide();assert.equal(outcome,'cancelled');assert.equal(g.presentation(),null);
});
