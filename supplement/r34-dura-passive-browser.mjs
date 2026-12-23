import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const prefix='/coach-altitude-evidence/r34/',paths=new Map([
 [prefix+'listener/index.html','text/html'],[prefix+'listener/style.css','text/css'],
 [prefix+'listener/ui.mjs','text/javascript'],[prefix+'dura-passive-listener.mjs','text/javascript']
]);
const server=createServer(async(req,res)=>{
 try{const mime=paths.get(req.url);assert.ok(mime);res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store'});res.end(await readFile(resolve('.'+req.url)))}catch{res.writeHead(404);res.end('not found')}
});
let browser;
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 const context=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,serviceWorkers:'block'}),page=await context.newPage();
 const errors=[];const network=[];page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>network.push(r.url()));
 await page.addInitScript(()=>{
  window.trace=[];let connected=false;const device=new EventTarget();
  window.connectDelay=0;window.noPackets=false;
  const tails=['e50e24dcca9e','77656c6f6f70','77757c7f7f70'];
  const services=tails.map(t=>'6e400001-b5a3-f393-e0a9-'+t);
  const gatt={get connected(){return connected},async connect(){window.trace.push('connect');if(window.connectDelay)await new Promise(r=>setTimeout(r,window.connectDelay));connected=true;return this},
   disconnect(){window.trace.push('disconnect');connected=false;device.dispatchEvent(new Event('gattserverdisconnected'))},
   async getPrimaryService(uuid){const i=services.indexOf(uuid);if(i<0)throw Error('wrong service');
    window.trace.push('service'+i);return {uuid,async getCharacteristic(id){
     if(id!=='6e400003-b5a3-f393-e0a9-'+tails[i])throw Error('wrong characteristic');
     const c=new EventTarget();Object.assign(c,{uuid:id,properties:{notify:true},value:new DataView(new ArrayBuffer(i+4)),
      async startNotifications(){window.trace.push('subscribe'+i);if(!window.noPackets)c.dispatchEvent(new Event('characteristicvaluechanged'));return c},
      readValue(){throw Error('read forbidden')},writeValue(){throw Error('write forbidden')}});return c;
    }};
   }};
  Object.assign(device,{name:'COROS DURA',id:'SECRET-DEVICE-ID',gatt});
  Object.defineProperty(navigator,'bluetooth',{value:{async requestDevice(opts){window.trace.push('chooser');if(JSON.stringify(opts.optionalServices)!==JSON.stringify(services))throw Error('wrong services');return device}}});
  window.isConnected=()=>connected;
 });
 await page.clock.install();
 await page.goto(origin+prefix+'listener/index.html');await page.locator('#progress').waitFor();
 assert.equal(await page.locator('#start').isDisabled(),true);
 assert.equal(await page.locator('#stop').isDisabled(),true);
 await context.setOffline(true);
 await page.locator('#confirm').check();await page.locator('#start').click();
 await page.waitForFunction(()=>window.trace.includes('subscribe2'));
 await page.clock.fastForward(46000);
 await page.locator('#results:not([hidden])').waitFor();
 assert.match(await page.locator('#summary').innerText(),/Écoute terminée — 3 notification\(s\) observée\(s\).*Télémétrie non validée/);
 assert.equal(await page.locator('#channels li').count(),3);
 assert.match(await page.locator('#channels').innerText(),/taille : 4 à 4 octets/);
 assert.equal(await page.evaluate(()=>window.isConnected()),false);
 assert.deepEqual(await page.evaluate(()=>window.trace),['chooser','connect','service0','subscribe0','service1','subscribe1','service2','subscribe2','disconnect']);
 assert.deepEqual(await page.evaluate(async()=>({local:localStorage.length,session:sessionStorage.length,db:(await indexedDB.databases()).length,caches:(await caches.keys()).length,offline:!navigator.onLine,overflow:document.documentElement.scrollWidth>innerWidth})),{local:0,session:0,db:0,caches:0,offline:true,overflow:false});
 assert.doesNotMatch(await page.locator('body').innerText(),/SECRET-DEVICE-ID/);
 if(process.env.CYCLOCOACH_DIAGNOSTIC_SCREENSHOT)await page.screenshot({path:process.env.CYCLOCOACH_DIAGNOSTIC_SCREENSHOT,fullPage:true});
 await page.evaluate(()=>{window.trace=[];window.noPackets=true});
 await page.locator('#confirm').check();await page.locator('#start').click();await page.waitForFunction(()=>window.trace.includes('subscribe2'));await page.locator('#stop').click();await page.locator('#results:not([hidden])').waitFor();
 assert.match(await page.locator('#summary').innerText(),/Écoute arrêtée — 0 notification/);assert.equal(await page.evaluate(()=>window.isConnected()),false);
 await page.evaluate(()=>{window.trace=[];window.connectDelay=1000});
 await page.locator('#confirm').check();await page.locator('#start').click();await page.waitForFunction(()=>window.trace.includes('connect'));await page.locator('#stop').click();
 await page.locator('#results:not([hidden])').waitFor();await page.clock.fastForward(2000);await page.waitForFunction(()=>window.trace.includes('disconnect'));assert.equal(await page.evaluate(()=>window.isConnected()),false);
 assert.deepEqual(await page.evaluate(()=>window.trace),['chooser','connect','disconnect']);
 assert.deepEqual(errors,[]);assert.ok(network.every(u=>paths.has(new URL(u).pathname)&&u.startsWith(origin+'/')));assert.equal(new Set(network).size,4);
 await context.close();
 console.log(JSON.stringify({schema:'R34P-DURA-browser-v1',mobileViewport:true,offlineAfterLoad:true,explicitChoice:true,threeSubscriptions:true,zeroLocalStorage:true,stopAndLateDisconnect:true,syntheticBluetooth:true,physicalDuraObserved:false,liveTelemetryEstablished:false,coachActivationAllowed:false}));
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
