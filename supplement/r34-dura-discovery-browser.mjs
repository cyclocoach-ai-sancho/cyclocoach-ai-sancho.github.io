import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const prefix='/coach-altitude-evidence/r34/',paths=new Map([
 [prefix+'discovery/index.html','text/html'],[prefix+'discovery/style.css','text/css'],
 [prefix+'discovery/ui.mjs','text/javascript'],[prefix+'dura-standard-discovery.mjs','text/javascript']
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
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{
  window.trace=[];window.delay=0;let connected=false;
  const gatt={get connected(){return connected},async connect(){window.trace.push('connect');if(window.delay)await new Promise(r=>setTimeout(r,window.delay));connected=true;return this},
   disconnect(){window.trace.push('disconnect');connected=false},
   async getPrimaryService(id){window.trace.push(id);if(id!==0x180d)throw new DOMException('absent','NotFoundError');
    return {uuid:'0000180d-0000-1000-8000-00805f9b34fb',async getCharacteristics(){return [{uuid:'00002a37-0000-1000-8000-00805f9b34fb',properties:{notify:true}}]}}
   }};
  Object.defineProperty(navigator,'bluetooth',{value:{async requestDevice(opts){window.trace.push('chooser');return {name:'COROS DURA',gatt}}}});
  window.isConnected=()=>connected;
 });
 await page.goto(origin+prefix+'discovery/index.html');await page.locator('#progress').waitFor();
 assert.equal(await page.locator('#start').isDisabled(),true);
 assert.equal(await page.locator('#stop').isDisabled(),true);
 assert.deepEqual(await page.evaluate(()=>window.trace),[]);
 await context.setOffline(true);
 await page.locator('#confirm').check();assert.equal(await page.locator('#start').isEnabled(),true);
 await page.locator('#start').click();await page.locator('#results:not([hidden])').waitFor();
 assert.match(await page.locator('#summary').innerText(),/1 service\(s\) visible\(s\), 7 examiné\(s\).*Télémétrie non validée/);
 assert.equal(await page.locator('#services li').count(),7);
 assert.equal(await page.locator('#start').isDisabled(),true);
 assert.equal(await page.locator('#stop').isDisabled(),true);
 assert.equal(await page.evaluate(()=>window.isConnected()),false);
 assert.deepEqual(await page.evaluate(()=>window.trace),['chooser','connect',0x180d,0x1816,0x1818,0x1819,0x181a,0x1826,0x180f,'disconnect']);
 assert.deepEqual(await page.evaluate(async()=>({local:localStorage.length,session:sessionStorage.length,db:(await indexedDB.databases()).length,caches:(await caches.keys()).length,offline:!navigator.onLine,overflow:document.documentElement.scrollWidth>innerWidth})),{local:0,session:0,db:0,caches:0,offline:true,overflow:false});
 if(process.env.CYCLOCOACH_DIAGNOSTIC_SCREENSHOT)await page.screenshot({path:process.env.CYCLOCOACH_DIAGNOSTIC_SCREENSHOT,fullPage:true});
 await page.evaluate(()=>{window.delay=1000;window.trace=[]});
 await page.locator('#confirm').check();await page.locator('#start').click();await page.waitForFunction(()=>window.trace.includes('connect'));await page.locator('#stop').click();await page.locator('#results:not([hidden])').waitFor();
 assert.match(await page.locator('#summary').innerText(),/Diagnostic arrêté/);
 await page.waitForFunction(()=>window.trace.includes('disconnect'));assert.equal(await page.evaluate(()=>window.isConnected()),false);
 assert.deepEqual(await page.evaluate(()=>window.trace),['chooser','connect','disconnect']);
 assert.deepEqual(errors,[]);
 await context.close();
 console.log(JSON.stringify({schema:'R34M-DURA-browser-v1',mobileViewport:true,offlineAfterLoad:true,explicitChoice:true,stopAndLateDisconnect:true,zeroLocalStorage:true,syntheticBluetooth:true,physicalDuraObserved:false,liveTelemetryEstablished:false,coachActivationAllowed:false}));
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
