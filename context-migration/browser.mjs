import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright/index.mjs')).href);
const old='https://sancho-svg.github.io/cyclocoach-test/migration-r22g/',next='https://cyclocoach-ai-sancho.github.io/context-migration/',root=fileURLToPath(new URL('./',import.meta.url));
const browser=await chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'block',acceptDownloads:true});let outside=0;
 await ctx.route('**/*',async r=>{
  const u=r.request().url(),prefix=u.startsWith(old)?old:u.startsWith(next)?next:null;
  if(!prefix||u.includes('?')){outside++;return r.abort()}const path=u.slice(prefix.length),p=resolve(root,path);
  if(relative(root,p).startsWith('..')||!['.mjs','.html'].some(x=>p.endsWith(x))){outside++;return r.abort()}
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
}finally{await browser.close()}
