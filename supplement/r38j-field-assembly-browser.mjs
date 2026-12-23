// Local-only browser observation on a narrow phone viewport, with simulated
// devices. The actual field assembly/view is used, not a second UI.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const pageSource=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:18px system-ui;margin:16px;background:#fff;color:#161616}*,*::before,*::after{box-sizing:border-box}[hidden]{display:none!important}.measures{display:grid;grid-template-columns:1fr 1fr;gap:12px}.measures b{font-size:2rem}</style><main><h1>Préparation de l’essai</h1><div id="banner" hidden></div><div class="measures"><div>Cadence <b id="cadence">—</b> tr/min</div><div>Cardio <b id="heart">—</b> bpm</div></div><div id="root"></div><p id="result"></p></main><script type="module">
import {mountFieldAssembly} from '/native-activity/r38/field-assembly.mjs';
let state='IDLE',record='IDLE',calls=0;
const source={status:()=>({state}),read:()=>({heart:{status:'OBSERVED',value:105},cadence:{status:'OBSERVED',value:93}}),stop:async()=>state='IDLE'};
const recorder={status:()=>({state:record}),prepare:async()=>{calls++;state='READY';record='READY'}};
const $=id=>document.getElementById(id);
window.assembly=mountFieldAssembly({root:$('root'),heart:$('heart'),cadence:$('cadence'),banner:$('banner'),source,recorder,acquireDiagnosticLease:async()=>()=>{},adapterOptions:{listen:async()=>({cleanupConfirmed:true,observedNotificationCount:22})},onPrepared:r=>$('result').textContent=r.rideStartAuthorized?'ERROR':'Prévol terminé — START non autorisé'});
window.calls=()=>calls;window.refresh=()=>window.assembly.refresh();
</script>`;
const server=createServer(async(req,res)=>{
 try{
 if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(pageSource);return}
 // Only JavaScript modules may load, within the checked study tree.
 const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 assert.match(path,/^\/(?:native-activity|coach-route-forecast|clock)\/[a-zA-Z0-9_./-]+\.mjs$/);assert.ok(!path.split('/').includes('..'));
 res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(await readFile(join(root,path)))
 }catch{res.writeHead(404);res.end('Not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 const page=await browser.newPage({viewport:{width:393,height:873},isMobile:true,hasTouch:true,serviceWorkers:'block'});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.assembly);
 const main=page.locator('#root button').first(),check=()=>page.locator('#root input').first().check();
 assert.equal(await main.isDisabled(),true);await check();await main.click();assert.equal(await main.isDisabled(),true);
 await check();await main.click();await check();await main.click();await page.getByText('Cadence : Mesure reçue',{exact:false}).waitFor();await page.evaluate(()=>window.refresh());
 assert.equal(await page.locator('#heart').innerText(),'105');assert.equal(await page.locator('#cadence').innerText(),'93');
 assert.equal(await main.isDisabled(),true);await check();await main.click();await check();await main.click();await page.getByText('Prévol terminé — START non autorisé').waitFor();
 assert.equal(await page.evaluate(()=>window.calls()),1);assert.equal(await main.isVisible(),false);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log('R38J-BROWSER-OK — 393×873, prévol réel DOM, une acquisition simulée, cardio/cadence visibles, sans débordement horizontal ni START.');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
