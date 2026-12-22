import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.');let origin,browser;const requests=[];
const server=createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,origin),abs=resolve(root,u.pathname.slice(1));
  assert.ok(!u.search&&!relative(root,abs).startsWith('..'));
  const b=await readFile(abs);
  res.writeHead(200,{'Content-Type':abs.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(b);
 }catch{res.writeHead(404);res.end('not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pre=origin+'/native-activity/prevol-r33c.html',bank=origin+'/native-activity/banc-r32an/index.html';
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 const context=await browser.newContext({viewport:{width:360,height:640},serviceWorkers:'allow',isMobile:true,hasTouch:true,deviceScaleFactor:1});
 context.on('request',req=>requests.push(req.url()));
 await context.addInitScript(()=>{
  window.audit={geo:0,bluetooth:0,idb:0,cache:0,sw:0};
  const wrap=(obj,n,key)=>{if(obj&&typeof obj[n]==='function'){const old=obj[n].bind(obj);obj[n]=(...args)=>{window.audit[key]++;return old(...args)}}};
  wrap(navigator.geolocation,'getCurrentPosition','geo');wrap(navigator.geolocation,'watchPosition','geo');
  wrap(navigator.bluetooth,'requestDevice','bluetooth');wrap(indexedDB,'open','idb');wrap(caches,'open','cache');wrap(navigator.serviceWorker,'register','sw');
 });
 const page=await context.newPage();await page.goto(pre);await page.waitForLoadState('load');
 const tested=[];
 for(const [width,height] of [[320,568],[360,640],[393,740],[640,360]]){
  await page.setViewportSize({width,height});
  const m=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,vw:innerWidth,vh:innerHeight,
   actionBottom:document.querySelector('a').getBoundingClientRect().bottom,actionHeight:document.querySelector('a').getBoundingClientRect().height,
   textSize:parseFloat(getComputedStyle(document.querySelector('li')).fontSize)}));
  assert.ok(m.w<=m.vw+1,'horizontal overflow');
  assert.ok(m.actionHeight>=44&&m.textSize>=16);
  if(width!==640)assert.ok(m.actionBottom<=m.vh+1,`not one screen ${width}x${height}: ${JSON.stringify(m)}`);
  tested.push({width,height,...m});
 }
 await page.setViewportSize({width:360,height:640});
 assert.equal(await page.getByRole('link').count(),1);
 assert.deepEqual(await page.evaluate(()=>window.audit),{geo:0,bluetooth:0,idb:0,cache:0,sw:0});
 assert.deepEqual(requests.filter(u=>!u.endsWith('/favicon.ico')),[pre]);
 if(process.env.CYCLOCOACH_PREFLIGHT_SCREENSHOT)await page.screenshot({path:process.env.CYCLOCOACH_PREFLIGHT_SCREENSHOT});
 const [popup]=await Promise.all([context.waitForEvent('page'),page.getByRole('link',{name:'Ouvrir R32AN à l’arrêt'}).click()]);
 await popup.waitForURL(bank);
 await popup.getByText('R32AN · CACHE-A-PREPARER · NON-ACTIVE',{exact:true}).waitFor();
 assert.equal(await popup.locator('#consentAtRest').isChecked(),false);
 const a=await popup.evaluate(()=>window.audit);assert.equal(a.geo,0);assert.equal(a.bluetooth,0);
 assert.equal(await popup.locator('#mode option').first().getAttribute('value'),'ride');
 assert.equal(await popup.locator('#mode option').first().textContent(),'Sortie libre · GPS sans parcours');
 console.log(JSON.stringify({checks:'mobile dimensions, one action, no preflight storage, no GPS/BLE, no network before click beyond page, exact frozen bank, cache preparation, no consent or automatic start, default FREE-GPS',viewports:tested},null,2));
 await context.close();
}finally{await browser?.close();await new Promise(r=>server.close(r))}
