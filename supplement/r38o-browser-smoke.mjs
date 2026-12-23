// Targeted real Chromium smoke on isolated loopback, no personal assets or hardware.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {resources} from '../native-activity/banc-r38o/manifest.mjs';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.');let origin,blocked=false,browser,context,served=0,external=[];
const server=createServer(async(req,res)=>{
 if(blocked){res.writeHead(503);res.end('offline');return}
 try{
  const path=new URL(req.url,origin),abs=resolve(root,path.pathname.slice(1));if(path.search||relative(root,abs).startsWith('..'))throw Error('path');
  const bytes=await readFile(abs);
  res.writeHead(200,{'Content-Type':abs.endsWith('.mjs')?'text/javascript; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(bytes);served++;
 }catch{res.writeHead(404);res.end('absent')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const path=origin+'/native-activity/banc-r38o/index.html',checks=[];
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--mute-audio'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 context=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow',geolocation:{latitude:49,longitude:1,accuracy:3},permissions:['geolocation']});
 context.on('request',req=>{if(!req.url().startsWith(origin+'/')&&!req.url().startsWith('blob:'+origin+'/'))external.push(req.url())});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const wait=async s=>p.getByText('R38O · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:60000});
 await p.goto(path);await wait('CACHE-A-PREPARER');
 assert.equal(await p.evaluate(async()=> (await indexedDB.databases()).length),0);
 await p.locator('#go').click();await wait('CONSENTEMENT');
 const size=await p.evaluate(async()=>{const name=(await caches.keys()).find(x=>x.startsWith('cyclocoach-native-r38o-v1-'));return (await(await caches.open(name)).keys()).length});
 assert.equal(size,resources.length);
 checks.push('real-sw-exact-cache-count');
 blocked=true;await context.setOffline(true);await p.reload();await wait('CONSENTEMENT');
 assert.equal(await p.locator('#go').isDisabled(),true);
 assert.equal(await p.evaluate(async()=> (await indexedDB.databases()).length),0);
 checks.push('offline-reload-consent-reset-no-db');
 await p.locator('#consentAtRest').check();await p.locator('#consentField').check();await p.locator('#go').click();await wait('CACHE-OK');
 await p.locator('#mode').selectOption('ride');await p.locator('#go').click();await wait('RIDE-PREPARATION');
 assert.equal(await p.locator('#soundAction').isVisible(),false);assert.equal(await p.locator('#go').isEnabled(),true);
 assert.equal(await p.locator('#heart').textContent(),'—');assert.equal(await p.locator('#cadence').textContent(),'—');
 checks.push('one-primary-action-no-fake-sensors');
 // Browser execution of the same display with explicit synthetic inputs.
 // A generated fixture is used only for the existing hydration UI sink,
 // never admitted as an approved original or as a direction clip.
 await p.evaluate(async()=>{
  const {createFieldRideDisplay}=await import('/native-activity/r38o/ride-display.mjs');
  const panel=document.createElement('section'),button=document.createElement('button'),banner=document.createElement('div'),heart=document.createElement('strong'),cadence=document.createElement('strong');
  button.textContent='Synthetic fixture: Web Audio';button.id='testStart';banner.id='testBanner';heart.id='testHeart';cadence.id='testCadence';
  panel.append(button,banner,heart,cadence);document.body.prepend(panel);
  const source={status:()=>({state:'READY'}),read:()=>({heart:{status:'OBSERVED',value:105},cadence:{status:'OBSERVED',value:94}})};
  const d=createFieldRideDisplay({banner,heart,cadence,source,offline:()=>!navigator.onLine,experienceOptions:{wakeFactory:()=>({arm:async()=>true,riding(){},close(){},summary:()=>({state:'ACQUIRED',losses:0})})}});
  window.fixture={d,ready:false,result:null};
  button.onclick=async()=>{window.fixture.ready=await d.experience.testBip()};
 });
 await p.locator('#testStart').click();await p.waitForFunction(()=>window.fixture.ready&&!window.fixture.d.experience.tonesBusy());
 const result=await p.evaluate(async()=>{
  const {d}=window.fixture,e=d.experience;
  if(!e.confirmBip())throw Error('bip');
  const forged=await d.prepareDirectionPreview({status:'VERIFIED',hash:'498ad7da3189cb8243b2e20dd6358cb8f12a30a1db50864031b9839bae28a693'});
  const b=new ArrayBuffer(44+19200),v=new DataView(b),a=new Uint8Array(b),enc=new TextEncoder(),put=(n,x)=>a.set(enc.encode(x),n);
  put(0,'RIFF');v.setUint32(4,b.byteLength-8,true);put(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,48000,true);v.setUint32(28,96000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,b.byteLength-44,true);
  if(!await e.prepareVoice({status:'VERIFIED',source:'SYNTHETIC-FIXTURE',clip:new Blob([b],{type:'audio/wav'})}))throw Error('fixture decode');
  const end=await e.previewVoice();if(!end)throw Error('technical end');
  const el=document.querySelector('#testBanner'),css=getComputedStyle(el),r=el.getBoundingClientRect();
  const proof={forged,visible:!el.hidden&&r.height>0&&r.width>0,weight:css.fontWeight,text:el.textContent,heart:document.querySelector('#testHeart').textContent,cadence:document.querySelector('#testCadence').textContent};
  e.ready();d.refresh();proof.cleared=el.hidden;d.close();return proof;
 });
 assert.deepEqual(result,{forged:false,visible:true,weight:'800',text:'Hydratation',heart:'105',cadence:'94',cleared:true});
 checks.push('real-web-audio-synthetic-hydration-visible-and-sensors-preserved','forged-direction-refused');
 assert.equal(external.length,0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({checks,resources:size,localRequests:served,externalRequests:external.length,actualChromium:true,syntheticAudio:true,physicalAndroid:false,realDirectionClipPlayed:false,terrainValidated:false}));
}finally{await context?.close();await browser?.close();await new Promise(r=>server.close(r))}
