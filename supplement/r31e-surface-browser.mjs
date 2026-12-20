// Synthetic-only browser fixture. No access to personal storage or external network.
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.');let origin,browser;const server=createServer(async(req,res)=>{try{const u=new URL(req.url,origin),p=resolve(root,'.'+u.pathname);if(u.search||relative(root,p).startsWith('..'))throw Error();res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(await readFile(p))}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true}),errors=[],external=[];
 await ctx.route('**/*',r=>{if(r.request().url().startsWith(origin+'/'))return r.continue();external.push(r.request().url());return r.abort()});
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/coach-route-choice/policy-v4/surface-preference-fixture.html');
 const wait=s=>page.getByText(s,{exact:true}).waitFor();await wait('Parcours candidat ; revêtement réel non vérifié.');
 await page.locator('input').fill('0');await page.getByRole('button',{name:'Appliquer le plafond'}).click();await wait('Plafond dépassé — parcours non retenu.');
 await page.getByRole('button',{name:'Exclure ce tronçon impropre'}).click();await wait('Tronçon personnellement exclu — parcours non retenu.');
 await page.reload();await wait('Tronçon personnellement exclu — parcours non retenu.');assert.equal(await page.locator('input').inputValue(),'0');
 await page.getByRole('button',{name:'Retirer cette exclusion'}).click();await wait('Plafond dépassé — parcours non retenu.');
 await page.locator('input').fill('100');await page.getByRole('button',{name:'Appliquer le plafond'}).click();await wait('Parcours candidat ; revêtement réel non vérifié.');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log(JSON.stringify({fixtureOnly:true,capRejected:true,exclusionRejected:true,persistenceAfterReload:true,undo:true,capReset:true,mobileNoOverflow:true,externalRequests:0,errors:0,activationAuthorized:false}));
}finally{await browser?.close();await new Promise(r=>server.close(r))}
