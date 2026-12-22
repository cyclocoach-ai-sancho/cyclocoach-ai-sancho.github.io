// Canonical HTTPS host routed to a local TLS server; no real user origin or
// network, synthetic GPS only. In the exact public URL, legacy writer remains
// blocked, and new writer opens strictly field DBs after consent.
import {createServer} from 'node:https';import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const origin='https://cyclocoach-ai-sancho.github.io',host=new URL(origin).hostname,root=resolve('.'),dir=await mkdtemp(resolve(tmpdir(),'ccai-r32al-tls-')),path=origin+'/native-activity/banc-r32al/index.html',outside=[],checks=[];let browser,context,server,served=0,blocked=false;
try{
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-keyout',resolve(dir,'key.pem'),'-out',resolve(dir,'cert.pem'),'-days','1','-nodes','-subj','/CN='+host],{stdio:'ignore'});
 server=createServer({key:await readFile(resolve(dir,'key.pem')),cert:await readFile(resolve(dir,'cert.pem'))},async(req,res)=>{
  served++;if(blocked){res.writeHead(503);res.end('Offline');return}
  try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if(relative(root,absolute).startsWith('..'))throw Error();const bytes=await readFile(absolute);res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end('not found')}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--ignore-certificate-errors','--no-proxy-server','--host-resolver-rules=MAP '+host+' 127.0.0.1:'+port]});
 context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:360,height:740},serviceWorkers:'allow',geolocation:{latitude:49.01,longitude:.02,accuracy:3},permissions:['geolocation']});
 await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 context.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});
 const wait=async(p,s)=>{try{await p.getByText('R32AL · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:25000});console.log('canonical '+s)}catch(e){console.log('canonical state',await p.locator('#result').textContent(),await p.locator('#info').textContent(), 'served',served);throw e}},go=(p,n)=>p.getByRole('button',{name:n,exact:true}).click();
 const p=await context.newPage();p.on('pageerror',e=>console.log('fixture error',e.message));p.on('requestfailed',r=>console.log('fixture request failed',r.url(),r.failure()?.errorText));await p.goto(path+'?unexpected=1');await wait(p,'BANC-VERROUILLE');assert.equal(await p.locator('#go').isDisabled(),true);checks.push('query-denied');
 await p.goto(path);await wait(p,'CACHE-A-PREPARER');assert.ok(served>0);assert.equal(await p.evaluate(async()=>{try{(await import('/native-activity/r32u/device-store-bank.mjs')).createNativeActivityDeviceBank({explicit:true});return false}catch(e){return String(e.message).includes('LOCAL')}}),true);await go(p,'Préparer les ressources');await wait(p,'CONSENTEMENT');assert.equal(await p.locator('#go').isDisabled(),true);
 const denied=await p.evaluate(async()=>{
  const attempt=fn=>{try{fn();return false}catch{return true}};
  const {createFieldNamespace}=await import('/native-activity/r32al/field-namespace.mjs'),{createRouteContextDeviceBank}=await import('/native-activity/r32al/device-context-bank.mjs');
  return {canonical:location.origin==='https://cyclocoach-ai-sancho.github.io',secure:isSecureContext,withoutConsent:attempt(()=>createFieldNamespace({explicit:true})),newRaw:attempt(()=>createRouteContextDeviceBank({explicit:true,idb:indexedDB})),dbs:(await indexedDB.databases()).length}
 });assert.deepEqual(denied,{canonical:true,secure:true,withoutConsent:true,newRaw:true,dbs:0});checks.push('canonical-no-consent-no-write-old-writer-locked');
 await p.locator('#consentAtRest').check();await p.locator('#consentField').check();await go(p,'Entrer dans l’espace d’essai');await wait(p,'CACHE-OK');blocked=true;await context.setOffline(true);
 await go(p,'Continuer');await wait(p,'RIDE-PREPARATION');await go(p,'Préparer GPS et capteurs');await wait(p,'RIDE-READY');await context.setGeolocation({latitude:49.01001,longitude:.02,accuracy:3});await p.getByText('GPS : position disponible',{exact:true}).waitFor();await go(p,'Démarrer la sortie à l’arrêt');await wait(p,'RIDE-RECORDING');await p.waitForTimeout(1400);await go(p,'Arrêter et enregistrer à l’arrêt');await wait(p,'RAPPORT-OK');assert.equal(await p.locator('#reportRubrics details').count(),12);
 const after=await p.evaluate(async()=>{const {createRouteContextDeviceBank}=await import('/native-activity/r32al/device-context-bank.mjs');let rawDenied=false;try{createRouteContextDeviceBank({explicit:true,idb:indexedDB})}catch{rawDenied=true}return {rawDenied,names:(await indexedDB.databases()).map(x=>x.name).sort(),offline:!navigator.onLine}});
 assert.deepEqual(after.names,['ccai-r32af-field-v1-journal','ccai-r32af-field-v1-rapports']);assert.ok(after.rawDenied&&after.offline);checks.push('canonical-offline-real-journal-only-field-dbs');
 await p.reload();await wait(p,'CONSENTEMENT');assert.equal(await p.locator('#go').isDisabled(),true);checks.push('consent-reset-on-reload');assert.equal(outside.length,0);
 console.log(JSON.stringify({schema:'R32AL-HTTPS-local-host-mapping-v1',checks,after,externalRequests:outside.length,serverRequests:served,physicalAndroidValidated:false,physicalSensorsValidated:false,publicOperationalWriterAuthorized:false,activationAuthorized:false}));
}finally{await context?.close();await browser?.close();if(server)await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
