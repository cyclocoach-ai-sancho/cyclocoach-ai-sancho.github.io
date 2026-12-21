// Actual IndexedDB in Chromium, isolated loopback and fabricated inputs.
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.');let origin,browser,ctx;const outside=[];
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if(u.search||relative(root,absolute).startsWith('..'))throw Error();if(p==='fixture.html'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Fixture</title>');return}const data=await readFile(absolute);res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});res.end(data)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const id='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',third='10000000-0000-4000-8000-000000000003',start=1800000000000;
const bootstrap=async p=>{await p.goto(origin+'/fixture.html');await p.evaluate(async()=>{
 const {prepareRouteContext}=await import('/native-activity/r32ab/context.mjs'),{createRouteContextFixture}=await import('/native-activity/r32ab/fixture-store.mjs'),{createNativeActivityFixture}=await import('/native-activity/r32r/store.mjs'),{normalizeSample}=await import('/native-activity/r32r/journal.mjs'),{point,gpx,route,plan}=await import('/coach-route-forecast/route-use-v4/fixtures.mjs');
 window.f={prepareRouteContext,createRouteContextFixture,createNativeActivityFixture,normalizeSample,point,gpx,route,plan};window.store=createRouteContextFixture({explicit:true,suffix:'chromium-ab'});
 })};
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});ctx=await browser.newContext();ctx.on('request',r=>{if(!r.url().startsWith(origin+'/'))outside.push(r.url())});
 const p=await ctx.newPage();await bootstrap(p);await ctx.setOffline(true);
 const initial=await p.evaluate(async({id,other,third,start})=>{
  const {prepareRouteContext,route,gpx,plan,createNativeActivityFixture,normalizeSample,point}=f;
  const raw=gpx([route(),route(700000,700200,100,103)]),c={id:'gpx',source:'imported',bytes:raw,itemIndex:1};
  const token=await prepareRouteContext({explicit:true,mode:'FREE-GPX',candidates:[c],selectedId:'gpx'});
  const pending=await store.reserve(token,{activityId:id,startAt:start});
  const refused=async fn=>{try{await fn();return false}catch{return true}};
  const noResume=await refused(()=>store.startWithContext(token,{activityId:id,startAt:start})),noCompare=await refused(()=>store.compare(id));
  // Existing stopped ride cannot be bound retrospectively even if it matches.
  const native=createNativeActivityFixture({explicit:true,dbName:'ccai-native-activities-r32r-test-chromium-ab'}),old=await native.start({id:third,at:start});
  await native.finish(third,{at:start+1,expectedHead:old.header.head});const noRetro=await refused(()=>store.reserve(token,{activityId:third,startAt:start}));
  const opened=await store.startWithContext(token,{activityId:other,startAt:start+100000});
  const noLive=await refused(()=>store.compare(other));
  let head=opened.saved.header.head;const events=[];
  for(let i=0;i<32;i++){const pos=point(700000+i*6),at=start+100000+(i+1)*1000;events.push(normalizeSample({at,position:{timestamp:at,coords:{latitude:pos.lat,longitude:pos.lon,accuracy:1,altitude:100+i*.09,altitudeAccuracy:1,speed:6}}}))}
  const a=await store.append(other,{expectedHead:head,events});const saved=await store.finish(other,{expectedHead:a.header.head,at:start+134000});
  // Separate imported alternatives: exact raw GPX selected and criteria replay.
  const training=await prepareRouteContext({explicit:true,mode:'TRAINING-IMPORTED',candidates:[c,{source:'imported',id:'wrong',bytes:gpx([route(700000,700200,100,120)]),itemIndex:0}],planBytes:new TextEncoder().encode(JSON.stringify(plan())),selectedId:'gpx'});
  return {pending,noResume,noCompare,noRetro,noLive,training:training.selectedId,head:saved.header.head,rows:saved.rows.length,listed:await store.list()}
 },{id,other,third,start});
 assert.equal(initial.pending.actualActivityCreated,false);for(const k of ['noResume','noCompare','noRetro','noLive'])assert.equal(initial[k],true,k);assert.equal(initial.training,'gpx');assert.equal(initial.listed.filter(r=>r.actualActivityCreated).length,1);assert.equal(initial.rows,34);
 // New page reconstructs modules and opens real persisted fixture DBs,
 // then reads and compares while offline. No SW/network-cache claim.
 await ctx.setOffline(false);await p.close();const q=await ctx.newPage();await bootstrap(q);await ctx.setOffline(true);
 const reopened=await q.evaluate(async({id,other})=>{const before=await store.read(other),comparison=await store.compare(other),after=await store.read(other),pending=await store.read(id);return {head:after.saved.header.head,unchanged:JSON.stringify(before.saved)===JSON.stringify(after.saved),status:after.status,pending:pending.status,comparison,dbs:(await indexedDB.databases()).map(x=>x.name).sort()}},{id,other});
 assert.equal(reopened.head,initial.head);assert.equal(reopened.unchanged,true);assert.equal(reopened.status,'STOPPED');assert.equal(reopened.pending,'RESERVED-NOT-STARTED');assert.equal(reopened.comparison.selectionReplayed,true);assert.equal(reopened.comparison.planned.profile.ascentM,3);assert.ok(reopened.comparison.geometry.groups.matched.metres>150);assert.equal(reopened.comparison.trainingAssessment,'NOT-APPLICABLE');assert.equal(reopened.comparison.activityCountIncrement,0);assert.equal(reopened.comparison.reportReplaced,false);assert.deepEqual(reopened.dbs,['ccai-native-activities-r32r-test-chromium-ab','ccai-native-route-r32ab-test-chromium-ab']);assert.deepEqual(outside,[]);
 console.log(JSON.stringify({status:'R32AB-BROWSER-OK',offlineReserveStartStop:true,reopenedOfflineRead:true,originalJournalUnchanged:true,pendingNotActivity:true,retroactiveBindRefused:true,repeatReservationRefused:true,liveComparisonRefused:true,uniqueImportedSelection:true,productionDatabasesOpened:0,externalRequests:outside.length,matchedObservedM:reopened.comparison.geometry.groups.matched.metres,activationAuthorized:false}));
}finally{await ctx?.close();await browser?.close();await new Promise(r=>server.close(r))}
