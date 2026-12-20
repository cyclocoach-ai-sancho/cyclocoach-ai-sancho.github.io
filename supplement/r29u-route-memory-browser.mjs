// Synthetic desktop Chromium IndexedDB fixture; no real routes, FITs or coordinates.
import http from 'node:http';import path from 'node:path';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';
import {makePackV4} from '../coach-route-choice/policy-v4/pack-v4.mjs';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(path.join(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=path.resolve('.'),dbName='cyclocoach-route-choice-memory-v4-v1-fixture-r29u',box=[48.98,.08,49.03,.13];
const nodes=[[49,.1],[49,.11],[49.01,.11],[49.01,.1],[49,.09],[48.99,.09],[48.99,.1]].map(([lat,lon],i)=>({type:'node',id:i+1,lat,lon,tags:{}})),ways=[[1,2],[2,3],[3,4],[4,1],[1,5],[5,6],[6,7],[7,1]].map((nodes,i)=>({type:'way',id:i+10,nodes,tags:{highway:'tertiary'}}));
const pack=await makePackV4({dataset:'osm-'+'a'.repeat(64),snapshot:'2026-12-01T00:00:00Z',boxes:[box],nodes,ways,relations:[]},box,{id:'zone',source:'synthetic only'});
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>Synthetic memory fixture</title>');return}
 if(u.pathname==='/fixture.json'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(pack);return}
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!file.endsWith('.mjs'))throw Error('not found');
 res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end(await readFile(file))
}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,profile=await mkdtemp(path.join(tmpdir(),'r29u-chromium-'));let context,report;
async function setup(page){await page.goto(origin);await page.evaluate(async({dbName})=>{
 const m=await import('/coach-route-choice/policy-v4/route-choice-memory-v4.mjs'),h=await import('/coach-route-choice/policy-v4/route-history-v4.mjs'),p=await import('/coach-route-choice/policy-v4/pack-v4.mjs'),l=await import('/coach-route-choice/policy-v4/loop-candidates-v4.mjs');
 const raw=await(await fetch('/fixture.json')).text(),{graph}=await p.rebuildV4FromPacks([raw]),history=await h.prepareRouteHistoryV4([raw]),routes=l.generateLoopsV4(graph,{root:1,minKm:2,maxKm:5,targetKm:4}).candidates;
 const a=routes.find(c=>c.edges.some(e=>e.wayId===10)),b=routes.find(c=>c.edges.some(e=>e.wayId===14));if(!a||!b)throw Error('FIXTURE-ROUTES');
 window.fixture={catalog:m.routeChoiceMemoryV4({dbName}),history,a,b,ae:history.evaluateRoute(a),be:history.evaluateRoute(b)}
},{dbName})}
try{
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});let page=context.pages()[0]||await context.newPage();await setup(page);await context.setOffline(true);
 const first=await page.evaluate(async()=>{
  const {catalog,history,a,b,ae,be}=window.fixture,fitDigest='f'.repeat(64),refuse=async(fn,msg)=>{try{await fn();throw Error('unexpected-success')}catch(e){if(e.message!==msg)throw e}};
  const empty=await catalog.snapshot();if(empty.count!==0||empty.eventCount!==0)throw Error('EMPTY');
  await refuse(()=>catalog.presented({proposalId:'p1',evaluation:ae,atMs:100}),'PRESENTATION-REQUIRED');
  const args={proposalId:'p1',evaluation:ae,atMs:100,displayed:true},dupes=await Promise.all([catalog.presented(args),catalog.presented(args)]);if(dupes.filter(x=>x.changed).length!==1)throw Error('CONCURRENT');
  await catalog.presented({proposalId:'p2',evaluation:ae,atMs:101,displayed:true});await catalog.presented({proposalId:'p3',evaluation:be,atMs:102,displayed:true});
  await refuse(()=>catalog.presented({...args,evaluation:be}),'PROPOSAL-CONFLICT');
  await refuse(()=>catalog.choice({proposalId:'p1',kind:'SELECTED',atMs:103}),'EXPLICIT-ORDERED-EVENT');
  await catalog.choice({proposalId:'p1',kind:'SELECTED',atMs:103,explicit:true});await catalog.choice({proposalId:'p2',kind:'DISMISSED',atMs:104,explicit:true});
  await refuse(()=>catalog.associateFit({proposalId:'p1',history,route:a,fitDigest,atMs:105,explicit:true}),'FIT-NO-QUALIFIED-OVERLAP');
  history.addRide({id:fitDigest,activityKind:'road',segments:[Array.from({length:41},(_,i)=>({lat:49,lon:.102+i*.0001,time:100+i}))]});
  await refuse(()=>catalog.associateFit({proposalId:'p3',history,route:a,fitDigest,atMs:105,explicit:true}),'ASSOCIATION-FOOTPRINT-MISMATCH');
  const l=await catalog.associateFit({proposalId:'p1',history,route:a,fitDigest,atMs:105,explicit:true});if(l.actualRideProven||l.state.associations.length!==1||l.state.choice!=='SELECTED')throw Error('LINK');
  const replay=await catalog.associateFit({proposalId:'p1',history,route:a,fitDigest,atMs:106,explicit:true});if(replay.changed)throw Error('REPLAY');
  const snap=await catalog.snapshot(),comp=await catalog.compare(ae.footprint),limit=await catalog.compare(ae.footprint,{maxProposals:1});
  if(snap.count!==3||snap.eventCount!==6||snap.uniqueFootprints!==2||snap.selected!==1||snap.dismissed!==1||snap.associated!==1||comp.groups.presented.exactCoverageRepeats!==2||comp.groups.selected.exactCoverageRepeats!==1||comp.groups.dismissed.exactCoverageRepeats!==1||comp.groups.associated.exactCoverageRepeats!==1||!limit.limited)throw Error('SUMMARY');
  for(const f of snap.footprints.values()){if(JSON.stringify(f).includes('"lat"')||JSON.stringify(f).includes('"lon"'))throw Error('RAW-GPS')}
  return {count:snap.count,events:snap.eventCount,selected:snap.selected,dismissed:snap.dismissed,associated:snap.associated,uniqueFootprints:snap.uniqueFootprints,offline:!navigator.onLine,actualRideProven:l.actualRideProven}
 });
 await context.close();context=null;
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--no-sandbox'],serviceWorkers:'block'});page=context.pages()[0]||await context.newPage();await setup(page);await context.setOffline(true);
 const reopen=await page.evaluate(async()=>{const {catalog,ae}=window.fixture,s=await catalog.snapshot(),p=await catalog.read('p1'),r=await catalog.compare(ae.footprint);if(s.count!==3||s.eventCount!==6||p.state.associations.length!==1||r.groups.presented.exactCoverageRepeats!==2||p.actualRideProven)throw Error('PERSISTENCE');return {count:s.count,events:s.eventCount,associated:s.associated,offline:!navigator.onLine,activationAuthorized:p.activationAuthorized}});
 if(!first.offline||!reopen.offline||reopen.activationAuthorized)throw Error('OFFLINE');
 report={schema:'R29U-synthetic-route-memory-v1',first,reopen,androidValidated:false,offlinePageReloadValidated:false,activationAuthorized:false};
}finally{if(context)await context.close();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true})}
console.log(JSON.stringify({...report,temporaryProfileRemoved:true}));
