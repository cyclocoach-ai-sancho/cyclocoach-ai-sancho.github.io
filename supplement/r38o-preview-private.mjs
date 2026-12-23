// Private test of the actual R38O display composition with the approved library.
// DOM/audio stand-ins only; not a Chrome or physical screen result.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createFieldRideDisplay} from '../native-activity/r38o/ride-display.mjs';
import {inspectApprovedDirectionFile,approvedStudyClips} from '../native-activity/r38n/directional-voice.mjs';
const lib=await inspectApprovedDirectionFile(new Blob([await readFile(process.argv[2])]),{explicit:true});
const el=()=>({style:{},hidden:false,textContent:'',setAttribute(){}});
const banner=el(),heart=el(),cadence=el();let n=0,visible=true,offline=true,contexts=0;const voices=[],tones=[];
const node=()=>({frequency:{value:0},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(t){this.startAt=t},stop(){this.stopped=true}});
const ctx={currentTime:0,state:'running',destination:{},resume:async()=>{},close:async()=>{},createOscillator(){const v=node();tones.push(v);return v},createGain:node,createBufferSource(){const v=node();voices.push(v);return v},decodeAudioData:async a=>({duration:(a.byteLength-44)/96000})};
const source={status:()=>({state:'READY'}),read:()=>({heart:{status:'OBSERVED',value:105},cadence:{status:'OBSERVED',value:94}})};
const d=createFieldRideDisplay({banner,heart,cadence,source,visible:()=>visible,offline:()=>offline,guideOptions:{context:()=>{contexts++;return ctx},now:()=>n},experienceOptions:{nav:{onLine:false},wakeFactory:()=>({arm:async()=>true,riding(){},close(){},summary:()=>({state:'ACQUIRED',losses:0})})}});
try{
 const e=d.experience;await e.testBip();n=1000;ctx.currentTime=1;assert.ok(e.confirmBip());
 assert.ok(await e.prepareVoice({status:'VERIFIED',source:'FICHIER',clip:approvedStudyClips(lib,['hydratation']).get('hydratation')}));
 assert.ok(await d.prepareDirectionPreview(lib));
 const preview=e.previewVoice();voices.at(-1).onended();assert.ok(await preview);e.confirmVoice();
 assert.equal(banner.textContent,'Hydratation');assert.equal(heart.textContent,'105');assert.equal(cadence.textContent,'94');
 offline=false;assert.equal(await d.directionPreview(),false);offline=true;
 n=3000;ctx.currentTime=3;
 const p=d.directionPreview();
 assert.equal(banner.textContent,'↰   Simulation — Dans 150 mètres, à gauche.');
 assert.equal(banner.style.fontWeight,'800');assert.equal(banner.hidden,false);
 assert.equal(heart.textContent,'105');assert.equal(cadence.textContent,'94');
 assert.ok(Math.abs(voices.at(-1).startAt-tones.at(-1).startAt-.3)<1e-8);
 assert.equal(d.confirmDirectionPreview(),false);
 n=6000;ctx.currentTime=6;voices.at(-1).onended();
 assert.equal(await p,true);assert.ok(d.confirmDirectionPreview());
 assert.equal(d.previewSummary().understoodAndVisibleDeclared,true);
 assert.equal(d.previewSummary().physicalAudibilityProven,false);
 e.ready();d.refresh();assert.equal(banner.hidden,true);
 e.start({id:'simulated',status:'RECORDING',count:1,lastAt:1800000000000});
 const before=voices.length;assert.equal(await d.directionPreview(),false);assert.equal(await d.prepareDirectionPreview(lib),false);assert.equal(voices.length,before);
 assert.equal(contexts,1);
 visible=false;d.suspend();assert.equal(banner.hidden,true);
 console.log(JSON.stringify({directionPreview:true,declared:true,heartPreserved:true,cadencePreserved:true,singleAudioContext:contexts,refusedDuringRide:true,refusedOnline:true,physicalScreen:false,physicalSound:false}));
}finally{d.close()}
