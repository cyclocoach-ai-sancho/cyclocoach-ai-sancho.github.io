import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {fixture} from '../migration/fixture.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright/index.mjs')).href);
const old='https://sancho-svg.github.io/cyclocoach-test/',next='https://cyclocoach-ai-sancho.github.io/',root=fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'block',acceptDownloads:true});let outside=0,fragmentRequests=0;
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.hash)fragmentRequests++;
  let path;
  if(u.href.startsWith(old)){const f=u.pathname.slice('/cyclocoach-test/'.length);path=f.startsWith('migration-r22k/')?'patch/'+f.slice('migration-r22k/'.length):'migration/legacy/'+f}
  else if(u.href.startsWith(next))path=u.pathname.slice(1);
  else{outside++;return r.abort()}
  const p=resolve(root,path);if(relative(root,p).startsWith('..')||u.search||!['.mjs','.js','.html'].some(x=>p.endsWith(x))){outside++;return r.abort()}
  try{const body=path==='patch/seed.html'?'<html><title>Synthetic seed</title></html>':await readFile(p);await r.fulfill({status:200,body,contentType:p.endsWith('.html')?'text/html':'text/javascript'})}catch{await r.fulfill({status:404})}
 });
 const p=await ctx.newPage(),binary=Array.from(new Uint8Array(await (await fixture()).arrayBuffer()));
 await p.goto(next+'patch/seed.html');
 await p.evaluate(async binary=>{const {stageBackup}=await import('/migration/stage.mjs');const r=await stageBackup(new Blob([new Uint8Array(binary)]),'2026-12-18');if(r.status!=='STAGED')throw Error(r.status)},binary);
 await p.goto(old+'migration-r22k/seed.html');
 await p.evaluate(async binary=>{
  const {readBackup}=await import('../banc-r9n-backup/backup.mjs');const {seed,collection}=await readBackup(new Blob([new Uint8Array(binary)]));
  const {qualifiedFixture}=await import('../banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs'),{hash}=await import('../banc-r8f2-stockage/storage.mjs'),{buildCatalog}=await import('../banc-r9j-collection/collection.mjs');
  const added=qualifiedFixture({start:1165502800});
  collection.files.push(new Blob([added]));collection.catalog=await buildCatalog(seed,collection.files);collection.head={...collection.head,catalog:collection.catalog.source,count:collection.files.length};
  const idAdded=await hash(added);
  const setup=(name,fn)=>new Promise((ok,no)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>fn(r.result);r.onsuccess=()=>{r.result.close();ok()};r.onerror=no});
  await setup('cyclocoach-r8f-archives-isolated-v1',db=>db.createObjectStore('archive').put(seed,'candidate'));
  await setup('cyclocoach-r9k-independent-fits-v1',db=>{const s=db.createObjectStore('fits');collection.files.forEach((f,i)=>s.add(f,i+1));s.put(collection.head,'head')});
  const doc=JSON.parse(await seed.json.text());
  await setup('CycloCoach',db=>{const r=db.createObjectStore('rides',{keyPath:'id'}),s=db.createObjectStore('settings',{keyPath:'id'});for(const x of doc.rides)r.add({id:x.id,buffer:Uint8Array.from(x.fit.match(/../g),h=>parseInt(h,16)).buffer,report:x.report??null});r.add({id:idAdded,buffer:added,report:{example:'fictitious'}});for(const x of doc.settings)s.add(x);s.add({id:'availability',value:{'2026-12-20':90}});s.add({id:'wellness',value:{journal:[],goals:[]}})});
 },binary);
 await p.goto(old+'migration-r22k/export.html');const pass='phrase fictive assez longue';await p.locator('#pass').fill(pass);await p.locator('#repeat').fill(pass);await p.getByRole('button',{name:'Préparer la sauvegarde chiffrée'}).click();
 const download=p.getByRole('button',{name:'Télécharger le complément privé'});await download.waitFor({timeout:30000});const [d]=await Promise.all([p.waitForEvent('download'),download.click()]);const buf=await readFile(await d.path());assert.equal(d.suggestedFilename(),'CycloCoach-complement-PRIVE.ccdelta');assert.ok(!buf.includes(Buffer.from('wellness')));
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),3);
 await p.goto(next+'patch/import.html');await p.locator('#file').setInputFiles({name:'fixture.ccdelta',mimeType:'application/octet-stream',buffer:buf});
 await p.locator('#pass').fill(pass);await p.getByRole('button',{name:'Vérifier le complément'}).click();await p.getByRole('button',{name:'Enregistrer la copie locale'}).waitFor({timeout:30000});
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),1);
 await p.getByRole('button',{name:'Enregistrer la copie locale'}).click();const expected='R22K · COPIE-VERIFIEE · NON-ACTIVEE';await p.getByText(expected,{exact:true}).waitFor({timeout:30000});
 await p.reload();await p.getByText(expected,{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),2);
 assert.equal(await p.evaluate(async()=>{const {readStageCatalogue}=await import('/context-migration/archive-reader-v3.mjs');return (await readStageCatalogue()).manifest.activities.length}),2);
 assert.ok((await p.locator('#after').textContent()).includes('3'));assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // R22L: absence fails closed; then seed fictitious context and compare all copies before/after.
 await p.goto(next+'patch/review.html');await p.getByText('R22L · REVIEW-CONTEXTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),2);
 await p.evaluate(async()=>{const {stageContext}=await import('/context-migration/target.mjs');const x={headPresent:false,value:null};const r=await stageContext({schema:'R22G-private-context-v1',calendar:x,wellbeing:x,availability:x});if(r.status!=='VERIFIED')throw Error(r.status)});
 const snapshot=()=>p.evaluate(async()=>{
  const results=[];for(const {name} of (await indexedDB.databases()).sort((a,b)=>a.name.localeCompare(b.name))){
   const db=await new Promise((ok,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>ok(r.result);r.onerror=no});
   const v=await new Promise((ok,no)=>{const t=db.transaction(db.objectStoreNames[0],'readonly'),a=t.objectStore(db.objectStoreNames[0]).get('candidate');t.oncomplete=()=>ok(a.result);t.onabort=no});db.close();
   if(v.blob){const bytes=await crypto.subtle.digest('SHA-256',await v.blob.arrayBuffer());v.blob=Array.from(new Uint8Array(bytes))}
   results.push([name,v])
  }return JSON.stringify(results)
 });
 const before=await snapshot();await p.reload();
 await p.getByText('R22L · ENSEMBLE-OK · LEGACY-11 · ECART-0 · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#activities').textContent(),'3');assert.equal(await snapshot(),before);assert.equal(outside,0);
 console.log('RESULT-UI R22L all three copies verified, absent context fails closed, no writes, no external requests OK');
 console.log('RESULT-UI R22K encrypted one-FIT delta, two legacy settings, candidate adds one, original unchanged, confirmation before write, persistent isolated copy, no external requests OK');
}finally{await browser.close()}
