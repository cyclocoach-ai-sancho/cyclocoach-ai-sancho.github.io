import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {relative,resolve} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.');let browser,origin;
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,origin),abs=resolve(root,u.pathname.slice(1));assert.ok(!u.search&&!relative(root,abs).startsWith('..'));
 if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>R34N synthetic backup test</title>');return}
 assert.ok(abs.endsWith('.mjs'));res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(await readFile(abs));
 }catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{
  window.v6=await import('/origin-backup/snapshot-v6.mjs');window.exporter=await import('/origin-backup/saved-copy-v6.mjs');window.freshness=await import('/origin-backup/backup-freshness-bound-r34n.mjs');
 });
 await context.setOffline(true);
 const report=await page.evaluate(async()=>{
  const ck=(v,m)=>{if(!v)throw Error(m)},pass='synthetic R34N browser phrase';
  const open=()=>new Promise((ok,no)=>{const r=indexedDB.open('CycloCoach',1);r.onupgradeneeded=()=>{r.result.createObjectStore('rides');r.result.createObjectStore('settings')};r.onsuccess=()=>ok(r.result);r.onerror=no});
  const write=async(entries)=>{const db=await open();try{await new Promise((ok,no)=>{const tx=db.transaction(['rides','settings'],'readwrite');for(const [store,key,value] of entries)tx.objectStore(store).put(value,key);tx.oncomplete=ok;tx.onabort=no})}finally{db.close()}};
  await write([['rides','one',{test:1}],['settings','settings',{test:1}]]);
  const files=[];let receipt;
  for await(const v of window.exporter.exportWithReceipt(pass,pass,{explicit:true,idleConfirmed:true,volumeBytes:262144})){
   files.push(v.file);if(v.final)receipt=v.receipt;
  }
  const opts={explicit:true,atRest:true,idleConfirmed:true,originalExportReceipt:receipt,exportedAtMs:Date.now()};
  const same=await window.freshness.reviewCurrentOriginFreshness(files,pass,opts);
  ck(same.allSnapshotBytesIdentical&&same.currentSource==='TWO-READONLY-CAPTURES','identical real capture');
  await write([['rides','one',{test:2}],['rides','two',{test:3}],['settings','settings',{test:2}]]);
  const capture=async()=>{const {blob}=await window.v6.captureSnapshot({explicit:true,idleConfirmed:true});return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')};
  const before=await capture(),different=await window.freshness.reviewCurrentOriginFreshness([...files].reverse(),pass,opts),after=await capture();
  ck(before===after&&!different.allSnapshotBytesIdentical&&different.legacyRideRows.added===1&&different.legacyRideRows.changed===1&&!different.restorationPerformed,'read-only real capture');
  const root=await navigator.storage.getDirectory(),spool=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');let remnants=0;for await(const _ of spool.entries())remnants++;
  ck(remnants===0&&(await indexedDB.databases()).map(x=>x.name).join()==='CycloCoach'&&!navigator.onLine,'no restore / cleanup / offline');
  return {sourceReadOnly:true,originalReceiptMatched:same.exactOriginalReceiptMatched,offline:true,legacyNew:1,legacyChanged:1,temporaryRemoved:true,physicalPhone:false,activationAuthorized:false};
 });
 console.log(JSON.stringify(report));await context.close();
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
