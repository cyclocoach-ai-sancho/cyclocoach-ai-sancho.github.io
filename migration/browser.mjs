// Synthetic FIT backup only, all HTTP(S) intercepted from this fresh context.
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
const lib=resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright/index.mjs');
const {chromium}=await import(pathToFileURL(lib).href);
const origin='https://cyclocoach-ai-sancho.github.io',root=fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'block'});let outside=0;
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url()),p=resolve(root,'.'+u.pathname);
  if(u.origin!==origin||!u.pathname.startsWith('/migration/')||relative(root,p).startsWith('..')||u.search){outside++;return r.abort()}
  try{const body=await readFile(p);await r.fulfill({status:200,body,contentType:p.endsWith('.html')?'text/html':'text/javascript'})}catch{await r.fulfill({status:404})}
 });
 const p=await ctx.newPage();await p.goto(origin+'/migration/index.html');
 const binary=Buffer.from(await (await fixture()).arrayBuffer());
 await p.locator('#file').setInputFiles({name:'fixture.ccbackup',mimeType:'application/octet-stream',buffer:binary});
 await p.getByText('R22B · VALIDATION-OK · AUCUNE-ECRITURE',{exact:true}).waitFor({timeout:20000});
 assert.ok((await p.locator('#after').textContent()).includes('Activités vérifiées : 2'));
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),0);
 await p.reload();
 await p.locator('#file').setInputFiles({name:'broken.ccbackup',mimeType:'application/octet-stream',buffer:binary.subarray(0,-1)});
 await p.getByText('R22B · LENGTH · AUCUNE-ECRITURE',{exact:true}).waitFor({timeout:20000});
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),0);
 assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('RESULT-UI R22B fixture selected in worker; valid and corrupted backup; no storage or external requests OK');
 const staged=await p.evaluate(async()=>{const {run}=await import('/migration/stage-browser.mjs');return run()});
 assert.equal(outside,0);console.log(staged);
 const restoreCtx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'block'});
 // Reuse the same bounded request routing in a separate clean browser context.
 await restoreCtx.route('**/*',async r=>{
  const u=new URL(r.request().url()),p=resolve(root,'.'+u.pathname);
  if(u.origin!==origin||!u.pathname.startsWith('/migration/')||relative(root,p).startsWith('..')||u.search){outside++;return r.abort()}
  try{const body=await readFile(p);await r.fulfill({status:200,body,contentType:p.endsWith('.html')?'text/html':'text/javascript'})}catch{await r.fulfill({status:404})}
 });
 const restore=await restoreCtx.newPage();await restore.goto(origin+'/migration/restore.html');
 await restore.getByRole('button',{name:'Choisir une sauvegarde'}).waitFor();
 await restore.locator('#file').setInputFiles({name:'fixture.ccbackup',mimeType:'application/octet-stream',buffer:binary});
 await restore.getByRole('button',{name:'Enregistrer la copie locale'}).waitFor({timeout:20000});
 assert.equal(await restore.evaluate(async()=>(await indexedDB.databases()).length),0);
 await restore.getByRole('button',{name:'Enregistrer la copie locale'}).click();
 const expected='R22D · COPIE-VERIFIEE · NON-ACTIVEE';
 await restore.getByText(expected,{exact:true}).waitFor({timeout:20000});
 await restore.reload();await restore.getByText(expected,{exact:true}).waitFor({timeout:20000});
 assert.equal(await restore.evaluate(async()=>(await indexedDB.databases()).length),1);
 assert.ok(await restore.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(outside,0);
 console.log('RESULT-UI R22D explicit confirmation, no write before confirmation, persistent verified copy on reload, no external requests OK');
 await restoreCtx.close();
}finally{await browser.close()}
