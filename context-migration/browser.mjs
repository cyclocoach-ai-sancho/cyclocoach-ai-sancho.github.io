import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright/index.mjs')).href);
const old='https://sancho-svg.github.io/cyclocoach-test/migration-r22g/',next='https://cyclocoach-ai-sancho.github.io/context-migration/',root=fileURLToPath(new URL('./',import.meta.url));
const migration='https://cyclocoach-ai-sancho.github.io/migration/',historicRoot=fileURLToPath(new URL('../migration/',import.meta.url));
const browser=await chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'block',acceptDownloads:true});let outside=0,emulateStale=false,failLoad=false,oldDependencyRequests=0;
 await ctx.route('**/*',async r=>{
  const u=r.request().url(),prefix=u.startsWith(old)?old:u.startsWith(next)?next:u.startsWith(migration)?migration:null;
  if(!prefix||u.includes('?')){outside++;return r.abort()}const path=u.slice(prefix.length),base=prefix===migration?historicRoot:root,p=resolve(base,path);
  if(relative(base,p).startsWith('..')||!['.mjs','.js','.html'].some(x=>p.endsWith(x))){outside++;return r.abort()}
  if(emulateStale&&((prefix===migration&&path==='stage.mjs')||(prefix===next&&path==='target.mjs'))){
   oldDependencyRequests++;return r.fulfill({status:200,body:'export const obsolete=true;',contentType:'text/javascript'});
  }
  if(failLoad&&prefix===next&&path==='archive-reader-v3.mjs')return r.fulfill({status:404,body:'missing'});
  try{const body=path==='seed.html'?'<html><title>Fixture</title></html>':await readFile(p);await r.fulfill({status:200,body,contentType:p.endsWith('.html')?'text/html':'text/javascript'})}catch{await r.fulfill({status:404})}
 });
 const p=await ctx.newPage();await p.goto(old+'seed.html');
 const sample=fixture();
 await p.evaluate(async sample=>{const {SOURCES}=await import('./bundle.mjs');for(const s of SOURCES){await new Promise((ok,no)=>{const r=indexedDB.open(s.name,1);r.onupgradeneeded=()=>r.result.createObjectStore(s.store).put(sample[s.field].value,'head');r.onsuccess=()=>{r.result.close();ok()};r.onerror=no})}},sample);
 await p.goto(old+'export.html');const pass='test fictif longue phrase';
 await p.locator('#pass').fill(pass);await p.locator('#repeat').fill(pass);await p.getByRole('button',{name:'Préparer la sauvegarde chiffrée'}).click();
 const downloadButton=p.getByRole('button',{name:'Télécharger le fichier privé'});await downloadButton.waitFor({timeout:20000});const [d]=await Promise.all([p.waitForEvent('download'),downloadButton.click()]);const binary=await readFile(await d.path());assert.equal(d.suggestedFilename(),'CycloCoach-contexte-PRIVE.cccontext');assert.ok(!binary.includes(Buffer.from('wellbeing')));
 assert.deepEqual(await p.evaluate(async()=>{const {readContext}=await import('./source.mjs');return readContext()}),sample);assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),3);
 await p.goto(next+'import.html');await p.locator('#file').setInputFiles({name:'fixture.cccontext',mimeType:'application/octet-stream',buffer:binary});
 await p.locator('#pass').fill('incorrect long phrase');await p.getByRole('button',{name:'Vérifier la sauvegarde'}).click();await p.getByText('Vérification refusée.',{exact:false}).waitFor();assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),0);
 await p.locator('#pass').fill(pass);await p.getByRole('button',{name:'Vérifier la sauvegarde'}).click();await p.getByRole('button',{name:'Enregistrer la copie locale'}).waitFor();assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),0);
 await p.getByRole('button',{name:'Enregistrer la copie locale'}).click();const expected='R22G · COPIE-VERIFIEE · NON-ACTIVEE';await p.getByText(expected,{exact:true}).waitFor();
 await p.reload();await p.getByText(expected,{exact:true}).waitFor();assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),1);
 assert.equal(await p.evaluate(async()=>{const {stageContext}=await import('./target.mjs');const db=await new Promise((ok,no)=>{const r=indexedDB.open('cyclocoach-r22g-context-isolated-v1',1);r.onsuccess=()=>ok(r.result);r.onerror=no});try{const p=await new Promise((ok,no)=>{const t=db.transaction('context','readonly'),r=t.objectStore('context').get('candidate');t.oncomplete=()=>ok(r.result.payload);t.onabort=no});return (await stageContext(p)).status}finally{db.close()}}),'OCCUPIED');
 assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('RESULT-UI R22G encrypted export/import, wrong password refusal, no write before confirmation, persistent verified copy, no overwrite, original preserved, no external requests OK');
 await p.goto(next+'reconcile.html');await p.getByText('R22H · ABSENT · NON-ACTIVE',{exact:true}).waitFor();assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),1);
 await p.goto(next+'reconcile-v2.html');await p.getByText('R22H2 · ARCHIVE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor();
 await p.evaluate(async()=>{const {stageBackup}=await import('/migration/stage.mjs'),{fixture}=await import('/migration/fixture.mjs');const r=await stageBackup(await fixture(),'2026-12-18');if(r.status!=='STAGED')throw Error(r.status)});
 const snapshot=()=>p.evaluate(async()=>{
  const {readStageCatalogue}=await import('/migration/stage.mjs'),{readContextForReview}=await import('./target.mjs');
  const catalog=await readStageCatalogue(),context=await readContextForReview();return {source:catalog.source,context,dbs:(await indexedDB.databases()).length};
 });
 const before=await snapshot();
 await p.goto(next+'reconcile.html');await p.getByText('R22H · RAPPROCHEMENT-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:20000});
 assert.equal(await p.locator('#activities').textContent(),'2');assert.equal(await p.locator('#valid').textContent(),'0');assert.deepEqual(await snapshot(),before);assert.equal(outside,0);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('RESULT-UI R22H two local copies reconciled, missing archive refused, no additional input or database, both copies unchanged, no external requests OK');
 await p.goto(next+'reconcile-v2.html');await p.getByText('R22H2 · RAPPROCHEMENT-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:20000});assert.deepEqual(await snapshot(),before);assert.equal(outside,0);
 console.log('RESULT-UI R22H2 diagnostic separates missing archive and valid reconciliation without new writes or network requests OK');
 // Simulate older responses for the two recently extended modules.
 emulateStale=true;await p.goto(next+'reconcile-v2.html');await p.getByText('R22H2 · WORKER · NON-ACTIVE',{exact:true}).waitFor();assert.ok(oldDependencyRequests>0);
 const oldRequests=oldDependencyRequests;
 await p.goto(next+'reconcile-v3.html');await p.getByText('R22H3 · RAPPROCHEMENT-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:20000});assert.equal(oldDependencyRequests,oldRequests);
 failLoad=true;await p.reload();await p.getByText('R22H3 · LOAD-ARCHIVE · NON-ACTIVE',{exact:true}).waitFor();
 failLoad=emulateStale=false;assert.deepEqual(await snapshot(),before);assert.equal(outside,0);
 console.log('RESULT-UI R22H3 stale module failure reproduced; versioned read-only readers recover; explicit dynamic load failure diagnosed; both copies unchanged OK');
}finally{await browser.close()}
