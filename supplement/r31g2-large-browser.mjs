// 119.75 Mio of synthetic binary data, 9 records in 7 allowlisted fixture databases.
// Test the actual V3 restore UI in an independent browser context, with Response.blob deliberately failing.
import {createServer} from 'node:http';import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
import {DATABASES,LOCAL_KEYS} from '../origin-backup/inventory-v3.mjs';
import {encodeRecord} from '../origin-backup/record-v3.mjs';
import {validateManifest,SNAPSHOT_SCHEMA} from '../origin-backup/snapshot-v3.mjs';
import {createVerifiedBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-verified-v1.mjs';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),dir=await mkdtemp(resolve(tmpdir(),'ccai-r31g2-')),outside=[];let origin,blocked=false,browser,target;
const server=createServer(async(req,res)=>{if(blocked){res.writeHead(503);res.end('Offline');return}
 try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if(u.search||relative(root,absolute).startsWith('..'))throw Error();const bytes=await readFile(absolute);res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const pass='synthetic only long password',path=origin+'/origin-backup/banc-r31g2/index.html',M=1024**2;
const frame=b=>{const h=new Uint8Array(8);new DataView(h.buffer).setBigUint64(0,BigInt(b.size),true);return [h,b]};
const wait=async(p,s)=>{try{await p.getByText('R31G2 · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:180000})}catch(e){console.log('unexpected UI',await p.locator('#result').textContent(),await p.locator('#info').textContent(),await p.locator('#progress').textContent());throw e}};
try{
 const manifest={schema:SNAPSHOT_SCHEMA,databases:[],local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0},frames=[];
 let ordinal=0;
 for(const [i,d] of DATABASES.entries()){
  const version=i<7?1:null,stores=[];manifest.databases.push({name:d.name,version,stores});if(version===null)continue;
  for(const [j,name] of d.stores.entries()){
   const count=j===0?(i===0?3:1):0;stores.push({name,keyPath:null,autoIncrement:false,indexes:[],count});
   for(let k=0;k<count;k++){
    const n=ordinal++,value={synthetic:true,ordinal:n};
    if(n===1)value.archive=new Blob([new Uint8Array(32*M).fill(17)],{type:'application/zip'});
    if(n===3)value.file=new File([new Uint8Array(71.75*M).fill(33)],'fiction.fit',{lastModified:12345,type:'application/octet-stream'});
    if(n===4)value.buffer=new Uint8Array(16*M).fill(9).buffer;
    frames.push(...frame(encodeRecord(['key-'+k,value])));manifest.rowCount++;
   }
  }
 }
 validateManifest(manifest);assert.equal(manifest.rowCount,9);
 let archive=new Blob([new TextEncoder().encode('CCAISNP3'),...frame(encodeRecord(manifest)),...frames]);frames.length=0;const archiveBytes=archive.size,files=[];
 for await(const v of createVerifiedBackupVolumes(archive,pass,pass,{explicit:true,beforeFinish:async()=>({schema:SNAPSHOT_SCHEMA,rows:9,databases:7,sourceByteComparison:true,atomicAcrossDatabases:false})})){
  const f=resolve(dir,'picker-'+String(files.length).padStart(3,'0')+'.ccav');await writeFile(f,new Uint8Array(await v.file.arrayBuffer()));files.push(f);
 }
 archive=null;assert.equal(files.length,16);console.log('synthetic archive bytes',archiveBytes,'files',files.length);
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 target=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow'});target.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))outside.push(r.url())});
 const q=await target.newPage();
 await q.addInitScript(()=>{Response.prototype.blob=async()=>{throw new TypeError('Failed to fetch')}});
 await q.goto(path);await wait(q,'CACHE-A-PREPARER');await q.getByRole('button',{name:'Préparer les ressources hors connexion',exact:true}).click();await wait(q,'SELECTION');
 await target.setOffline(true);blocked=true;await q.locator('#files').setInputFiles(files.slice().reverse());
 await q.getByText(/^16 fichier\(s\) reçu/).waitFor({timeout:180000});await wait(q,'SELECTION');
 for(const f of files)await rm(f);
 await q.locator('#confirmed').check();await q.locator('#password').fill(pass);await q.getByRole('button',{name:'Vérifier et restaurer la copie',exact:true}).click();await wait(q,'RESTAURATION-ISOLEE-OK');
 assert.match(await q.locator('#info').textContent(),/V3 : 9 enregistrements et 7 base/);
 const result=await q.evaluate(async()=>{
  const mod=await import('/origin-backup/selected-restore-readable-v1.mjs'),list=await mod.listAllRecoveryCandidates({explicit:true}),root=await navigator.storage.getDirectory(),intake=await root.getDirectoryHandle('cyclocoach-r31g-encrypted-intake-v1'),spool=await root.getDirectoryHandle('cyclocoach-volume-spool-v1');let ni=0,ns=0;for await(const _ of intake.entries())ni++;for await(const _ of spool.entries())ns++;
  const known=(await import('/origin-backup/inventory-v3.mjs')).DATABASES.map(x=>x.name);
  return {verified:list.length===1&&list[0].status==='VERIFIED'&&list[0].storedRows===9,intakeEmpty:ni===0,spoolEmpty:ns===0,noOperationalDB:!(await indexedDB.databases()).some(x=>known.includes(x.name)),offline:!navigator.onLine,mobileWidth:document.documentElement.scrollWidth<=innerWidth};
 });
 assert.ok(result.verified&&result.intakeEmpty&&result.spoolEmpty&&result.noOperationalDB&&result.offline&&result.mobileWidth);assert.deepEqual(outside,[]);
 console.log(JSON.stringify({schema:'R31G2-synthetic-large-v1',archiveBytes,files:16,rows:9,databases:7,responseBlobForcedFailure:true,...result,androidValidated:false,liveRestorePerformed:false,activationAuthorized:false}));
}finally{await target?.close();await browser?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
