// Synthetic declaration form only, no sensor use or personal environment data.
import {createServer} from 'node:http';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),dir=await mkdtemp(resolve(tmpdir(),'ccai-r31f-'));let origin,browser;const server=createServer(async(req,res)=>{try{const u=new URL(req.url,origin),p=resolve(root,'.'+u.pathname);if(u.search||relative(root,p).startsWith('..'))throw Error();const raw=await readFile(p);res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(raw)}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,acceptDownloads:true}),errors=[],external=[];
 await context.route('**/*',r=>{if(r.request().url().startsWith(origin+'/'))return r.continue();external.push(r.request().url());return r.abort()});
 const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/coach-route-forecast/session/r31f/index.html');
 const select=(name,value)=>p.locator('[name="'+name+'"]').selectOption(value);
 await select('mode','SCREEN-VISIBLE-DIMMED-DECLARED');await p.locator('[name=androidVersion]').fill('15');await p.locator('[name=chromeVersion]').fill('143.0.1');
 await p.getByRole('button',{name:'Enregistrer la fiche locale'}).click();await p.getByText('Fiche incomplète — préciser les éléments non confirmés.').waitFor();
 for(const [k,v] of Object.entries({launchMode:'INSTALLED-PWA',batteryOptimization:'DISABLED',locationPermission:'PRECISE',soundTestHeard:'YES',externalTimerReady:'YES',phoneFixed:'YES',airplaneMode:'YES',wifiOff:'YES',bluetoothOn:'YES',gpsOn:'YES',stationary:'YES'}))await select(k,v);
 assert.equal(await p.getByRole('button',{name:'Télécharger la fiche JSON'}).isDisabled(),true);
 await p.getByRole('button',{name:'Enregistrer la fiche locale'}).click();await p.getByText('Fiche complète selon tes déclarations — test réel non effectué.').waitFor();
 const dl=p.waitForEvent('download');await p.getByRole('button',{name:'Télécharger la fiche JSON'}).click();const file=resolve(dir,'context.json');await (await dl).saveAs(file);const doc=JSON.parse(await readFile(file,'utf8'));assert.equal(doc.preflight.status,'DECLARED-CONTEXT-COMPLETE');assert.equal(doc.mode,'SCREEN-VISIBLE-DIMMED-DECLARED');assert.equal(doc.activationAuthorized,false);assert.equal(doc.soundAudibilityProven,false);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log(JSON.stringify({fixtureOnly:true,incompleteFlagged:true,contextDownloaded:true,phoneWidthFits:true,externalRequests:0,activationAuthorized:false}));
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
