import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {fixture} from '../migration/fixture.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright/index.mjs')).href);
const old='https://sancho-svg.github.io/cyclocoach-test/',next='https://cyclocoach-ai-sancho.github.io/',root=fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'block'});let outside=0,fragmentRequests=0;
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.hash)fragmentRequests++;
  let path;
  if(u.href.startsWith(old)){const f=u.pathname.slice('/cyclocoach-test/'.length);path=f.startsWith('migration-r22i/')?'continuity/'+f.slice('migration-r22i/'.length):'migration/legacy/'+f}
  else if(u.href.startsWith(next))path=u.pathname.slice(1);
  else{outside++;return r.abort()}
  const p=resolve(root,path);if(relative(root,p).startsWith('..')||u.search||!['.mjs','.html'].some(x=>p.endsWith(x))){outside++;return r.abort()}
  try{const body=path==='continuity/seed.html'?'<html><title>Synthetic seed</title></html>':await readFile(p);await r.fulfill({status:200,body,contentType:p.endsWith('.html')?'text/html':'text/javascript'})}catch{await r.fulfill({status:404})}
 });
 const p=await ctx.newPage(),binary=Array.from(new Uint8Array(await (await fixture()).arrayBuffer()));
 await p.goto(next+'continuity/seed.html');
 await p.evaluate(async binary=>{const {stageBackup}=await import('/migration/stage.mjs');const r=await stageBackup(new Blob([new Uint8Array(binary)]),'2026-12-18');if(r.status!=='STAGED')throw Error(r.status)},binary);
 await p.goto(old+'migration-r22i/seed.html');
 await p.evaluate(async binary=>{
  const {readBackup}=await import('../banc-r9n-backup/backup.mjs');const {seed,collection}=await readBackup(new Blob([new Uint8Array(binary)]));
  const setup=(name,fn)=>new Promise((ok,no)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>fn(r.result);r.onsuccess=()=>{r.result.close();ok()};r.onerror=no});
  await setup('cyclocoach-r8f-archives-isolated-v1',db=>db.createObjectStore('archive').put(seed,'candidate'));
  await setup('cyclocoach-r9k-independent-fits-v1',db=>{const s=db.createObjectStore('fits');collection.files.forEach((f,i)=>s.add(f,i+1));s.put(collection.head,'head')});
  const doc=JSON.parse(await seed.json.text());
  await setup('CycloCoach',db=>{const r=db.createObjectStore('rides',{keyPath:'id'}),s=db.createObjectStore('settings',{keyPath:'id'});for(const x of doc.rides)r.add({id:x.id,buffer:Uint8Array.from(x.fit.match(/../g),h=>parseInt(h,16)).buffer,report:x.report??null});for(const x of doc.settings)s.add(x)});
 },binary);
 await p.goto(old+'migration-r22i/audit.html');await p.getByRole('button',{name:'Lancer le contrôle'}).click();await p.getByRole('button',{name:'Comparer avec la copie migrée'}).waitFor({timeout:20000});
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),3);
 await p.getByRole('button',{name:'Comparer avec la copie migrée'}).click();await p.getByText('R22I · HIST-OK · RACINE-0000 · NON-ACTIVE',{exact:true}).waitFor({timeout:20000});
 assert.equal(await p.evaluate(()=>location.hash),'');assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),1);assert.equal(fragmentRequests,0);assert.equal(outside,0);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('RESULT-UI R22I old source and root verified, local fragment handshake, no file input, proof removed from URL, exact match, no external requests or new database OK');
}finally{await browser.close()}
