// Synthetic desktop Chromium IndexedDB fixture. No personal data or real maps in CI.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';
import {makePackV4,digestText} from '../coach-route-choice/policy-v4/pack-v4.mjs';
import {sealMapSetV4} from '../coach-route-choice/policy-v4/map-set-v4.mjs';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dbName='cyclocoach-map-catalog-v4-v1-fixture-r29n';
const nodes=Array.from({length:17},(_,i)=>({type:'node',id:i+1,lat:49.001,lon:.001+i*.001,tags:{}}));
const ways=Array.from({length:16},(_,i)=>({type:'way',id:i+1,nodes:[i+1,i+2],tags:{highway:'tertiary'}}));
const boxes=ways.map((w,i)=>[49,nodes[i].lon,49.01,nodes[i+1].lon]);
const relations=[{type:'relation',id:100,tags:{type:'restriction',restriction:'no_right_turn'},members:[{type:'way',ref:8,role:'from'},{type:'node',ref:9,role:'via'},{type:'way',ref:9,role:'to'}]}];
const source={dataset:'osm-'+'a'.repeat(64),snapshot:'2026-12-01T00:00:00Z',nodes,ways,relations,boxes};
const files=new Map(),raws=[];for(const [i,b] of boxes.entries()){const id='zone-v4-'+String(i).padStart(2,'0'),raw=await makePackV4(source,b,{id,source:'synthetic only'});files.set('/fixtures/'+id+'.ccmap.json',raw);raws.push(raw)}
const manifest=await sealMapSetV4(raws),sha=await digestText(manifest);files.set('/fixtures/manifest.json',manifest);
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Synthetic V4 fixture</title>');return}
 if(files.has(u.pathname)){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(files.get(u.pathname));return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');
 res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
 }catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,profile=await mkdtemp(path.join(tmpdir(),'r29n-chromium-'));let context,report;
try{
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});let page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async({dbName,sha})=>{
  const c=await import('/coach-route-choice/policy-v4/map-catalog-v4.mjs'),m=await import('/coach-route-choice/policy-v4/map-set-v4.mjs');
  const manifest=await(await fetch('/fixtures/manifest.json')).text(),verified=await m.verifyMapSetV4(manifest,{expectedManifestSha:sha}),raws=new Map();
  for(const entry of verified.body.records)raws.set(entry.id,await(await fetch('/fixtures/'+entry.id+'.ccmap.json')).text());
  window.fixture={c,m,manifest,raws,verified,sha,catalog:c.mapCatalogV4({dbName})}
 },{dbName,sha});
 await context.setOffline(true);
 const first=await page.evaluate(async()=>{const {m,manifest,raws,sha,catalog,verified,c}=window.fixture,signal={aborted:false};let interrupted=false;
  try{await m.installMapSetV4(catalog,manifest,async id=>{if(id===verified.body.records[1].id)signal.aborted=true;return raws.get(id)},{expectedManifestSha:sha,explicit:true,signal})}catch(e){if(e.message!=='V4-SET-INTERRUPTED')throw e;interrupted=true}
  const [dataset,snapshot,source,profile]=verified.body.descriptor,revision=await c.revisionKeyV4({dataset,snapshot,source,profile}),partial=await catalog.state(revision);if(!interrupted||partial.packCount!==1)throw Error('partial');
  let refused=false;try{await m.rebuildInstalledSetV4(catalog,manifest,{expectedManifestSha:sha})}catch(e){if(e.message!=='V4-SET-INCOMPLETE')throw e;refused=true}
  if(!refused)throw Error('partial rebuild');
  const completed=await m.installMapSetV4(catalog,manifest,async id=>raws.get(id),{expectedManifestSha:sha,explicit:true}),replayed=await m.installMapSetV4(catalog,manifest,async id=>raws.get(id),{expectedManifestSha:sha,explicit:true}),built=await m.rebuildInstalledSetV4(catalog,manifest,{expectedManifestSha:sha});
  if(completed.installed!==15||completed.reused!==1||replayed.installed!==0||replayed.reused!==16||built.graph.edges.length!==32||built.graph.transition({from:8,to:9,wayId:8},{from:9,to:10,wayId:9})||built.navigationAuthorized!==false)throw Error('readback');
  return {interrupted,partialPackCount:partial.packCount,incompleteRebuildRefused:refused,installed:completed.installed,reused:completed.reused,replay:replayed.reused,edges:built.graph.edges.length,offline:!navigator.onLine,revision};
 });
 await context.close();context=null;
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});page=context.pages()[0]||await context.newPage();await page.goto(origin);
 await page.evaluate(async({dbName,sha})=>{const c=await import('/coach-route-choice/policy-v4/map-catalog-v4.mjs'),m=await import('/coach-route-choice/policy-v4/map-set-v4.mjs'),manifest=await(await fetch('/fixtures/manifest.json')).text();window.fixture={m,manifest,sha,catalog:c.mapCatalogV4({dbName})}},{dbName,sha});
 await context.setOffline(true);
 const reopen=await page.evaluate(async()=>{const {m,manifest,sha,catalog}=window.fixture,built=await m.rebuildInstalledSetV4(catalog,manifest,{expectedManifestSha:sha}),state=await catalog.state(built.revision);return {edges:built.graph.edges.length,packCount:state.packCount,offline:!navigator.onLine,activationAuthorized:built.activationAuthorized}});
 if(reopen.edges!==32||reopen.packCount!==16||!first.offline||!reopen.offline||reopen.activationAuthorized)throw Error('PERSISTENCE');
 report={schema:'R29N-synthetic-indexeddb-v4-v1',first,reopen,androidValidated:false,offlinePageReloadValidated:false,activationAuthorized:false};
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true})}
console.log(JSON.stringify({...report,temporaryProfileRemoved:true}));
