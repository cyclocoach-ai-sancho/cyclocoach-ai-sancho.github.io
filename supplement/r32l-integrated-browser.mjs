// Actual browser cache and UI flow; synthetic graph/GPS/GATT only, no hardware or real user data.
// The production origin gate is not weakened: the test explicitly invokes the app factory on localhost.
import {createServer} from 'node:http';import {readFile,mkdtemp,rm} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {tmpdir} from 'node:os';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),dir=await mkdtemp(resolve(tmpdir(),'ccai-r32l-')),errors=[],external=[];let origin,blocked=false,browser,ctx;
const server=createServer(async(req,res)=>{if(blocked){res.writeHead(503);res.end('Offline');return}
 try{const u=new URL(req.url,origin),p=u.pathname.slice(1),absolute=resolve(root,p);if(u.search||relative(root,absolute).startsWith('..'))throw Error();const bytes=await readFile(absolute);res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':'text/javascript','Cache-Control':'no-store'});res.end(bytes)}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const path=origin+'/coach-route-forecast/r32l/index.html';
const wait=(p,s)=>p.getByText('R32L · '+s+' · NON-ACTIVE',{exact:true}).waitFor({timeout:40000});
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'allow',acceptDownloads:true});ctx.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/'))external.push(r.url())});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(path);
 async function inject(seed){
  await p.evaluate(async seed=>{
   const {forward,inverse}=await import('/coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs'),{makePackage}=await import('/coach-route-forecast/session/package-r29-multi-v1.mjs'),{save}=await import('/coach-route-forecast/session/storage-r29-multi-v1.mjs'),{KNOWN_ARCHIVE}=await import('/coach-map-review/view.mjs');
   const {listPrepared,loadPrepared}=await import('/coach-route-forecast/session/r32j/source.mjs'),{createApp}=await import('/coach-route-forecast/r32l/app.mjs');
   const o=forward(48,2),loc=(x,y)=>({...inverse(o[0]+x,o[1]+y),ele:null}),xy=Array.from({length:12},(_,i)=>[i*100,0]),nodes=new Map(xy.map(([x,y],i)=>[i+1,loc(x,y)])),edges=xy.slice(1).map((_,i)=>({from:i+1,to:i+2,wayId:1})),trace={type:'trace',segments:[xy.map(([x,y])=>loc(x,y))]};
   const graph={nodes,edges,routingAuthorized:false,routeGuidanceActive:false},revision='cyclocoach-session-r29-v4-0000000000000000';
   if(seed){const record=await makePackage({item:trace,source:'generated',cacheRevision:revision,mapDigest:KNOWN_ARCHIVE});await save(record,revision,{explicit:true});
    const {saveReport}=await import('/coach-route-forecast/session/passive-storage-multi-v1.mjs');
    for(const [i,mode] of ['SCREEN-VISIBLE-DIMMED-DECLARED','SCREEN-HIDDEN-DECLARED'].entries())await saveReport(String(1234567890123+i).padStart(15,'0')+'-00000000-0000-4000-8000-00000000000'+i,{schema:'CCAI-passive-evidence-v2',mode,rawDataRetained:false,activationAuthorized:false,syntheticLegacy:true});
   }
   // Real AutoChannel, real readers, fake GATT devices and notification characteristics.
   function device(id){
    const d=new EventTarget(),c=new EventTarget();c.startNotifications=async()=>c;d.id=id;
    d.gatt={connected:false,async connect(){this.connected=true;return this},async getPrimaryService(){return {getCharacteristic:async()=>c}},disconnect(){this.connected=false;d.dispatchEvent(new Event('gattserverdisconnected'))}};
    d.feed=v=>{if(d.gatt.connected){c.value=v;c.dispatchEvent(new Event('characteristicvaluechanged'))}};return d
   }
   const heart=device('synthetic-polar'),cad=device('synthetic-wahoo');let x=0,emitGPS=true,emitCadence=true,move=false,nativeCourse=true,gpsCallback=null,rev=10,ticks=1024,watch=0,releaseWake=null;
   const bluetooth={getDevices:async()=>[],requestDevice:async opt=>opt.filters[0].services[0]===0x180d?heart:cad},geolocation={watchPosition(fn){gpsCallback=fn;return ++watch},clearWatch(){gpsCallback=null}};
   const wakeLock={async request(){const w=new EventTarget();w.release=async()=>w.dispatchEvent(new Event('release'));releaseWake=()=>w.release();return w}};
   const nav={get onLine(){return navigator.onLine},bluetooth,geolocation,wakeLock,locks:navigator.locks,storage:navigator.storage};
   window.fixture={move:()=>{move=true},loss:()=>{emitGPS=false;emitCadence=false},recover:()=>{emitGPS=true;emitCadence=true},wakeLoss:()=>releaseWake?.(),useEstimate:()=>{nativeCourse=false},trace};
   setInterval(()=>{heart.feed(new DataView(Uint8Array.from([0,129]).buffer));if(emitCadence){const v=new DataView(new ArrayBuffer(5));v.setUint8(0,2);v.setUint16(1,++rev,true);ticks+=655;v.setUint16(3,ticks%65536,true);cad.feed(v)}},650);
   setInterval(()=>{if(gpsCallback&&emitGPS){if(move)x+=5;const l=loc(x,0);gpsCallback({timestamp:Date.now(),coords:{latitude:l.lat,longitude:l.lon,accuracy:3,altitude:null,altitudeAccuracy:null,speed:move&&nativeCourse?5:null,heading:move&&nativeCourse?90:null}})}},1000);
   createApp({nav,source:{list:listPrepared,load:(ref,opts)=>loadPrepared(ref,{...opts,readMap:async()=>({status:'VERIFIED',view:{knownArchive:true,directedEdges:graph.edges.length},graph})})}});
  },seed)
 }
 await inject(true);await wait(p,'CACHE-A-PREPARER');await p.getByRole('button',{name:'Préparer les ressources',exact:true}).click();await wait(p,'PARCOURS-A-CHOISIR');
 const resources=await p.evaluate(async()=>{const {verifyLocal}=await import('/coach-route-forecast/r32l/cache-control.mjs');return (await verifyLocal()).count});
 // Truly offline reload; fixture injection invokes same factory only on local origin.
 await ctx.setOffline(true);blocked=true;await p.reload();await inject(false);await wait(p,'PARCOURS-A-CHOISIR');
 await p.locator('#route').selectOption('0');await p.getByRole('button',{name:'Vérifier le parcours choisi',exact:true}).click();await wait(p,'PARCOURS-VERIFIE');
 await p.getByRole('button',{name:'Zoom +',exact:true}).click();await p.getByText('Largeur de vue : 300 m',{exact:true}).waitFor();await p.getByRole('button',{name:'Zoom −',exact:true}).click();await p.getByText('Largeur de vue : 600 m',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Vue d’ensemble',exact:true}).click();await p.getByText('Vue d’ensemble du tracé',{exact:true}).waitFor();await p.getByRole('button',{name:'Recentrer',exact:true}).click();await p.getByText('Largeur de vue : 600 m',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Plein écran',exact:true}).click();await p.getByRole('button',{name:'Quitter plein écran',exact:true}).waitFor();assert.equal(await p.evaluate(()=>document.fullscreenElement===document.documentElement),true);await p.getByRole('button',{name:'Quitter plein écran',exact:true}).click();await p.getByRole('button',{name:'Plein écran',exact:true}).waitFor();
 const download=p.waitForEvent('download');await p.locator('#gpx').click();const dl=await download;await dl.saveAs(resolve(dir,'trace.gpx'));
 const exported=await readFile(resolve(dir,'trace.gpx'),'utf8');const exact=await p.evaluate(async text=>{const {parseGPX}=await import('/coach-route-weather/legacy/gpx.mjs'),{normalize}=await import('/coach-route-forecast/session/package-r29-multi-v1.mjs');return JSON.stringify(normalize(parseGPX(new TextEncoder().encode(text)).items[0]))===JSON.stringify(normalize(window.fixture.trace))},exported);assert.equal(exact,true);
 await p.getByRole('button',{name:'Vérifier en mode avion',exact:true}).click();await wait(p,'CONDITIONS');
 await p.locator('#minutes').selectOption('30');await p.locator('#before').fill('87');await p.locator('#sameRoute').check();await p.locator('#alarm').check();await p.getByRole('button',{name:'Tester le bip hors connexion',exact:true}).click();
 await p.getByRole('button',{name:'J’ai entendu le bip',exact:true}).click();await p.getByRole('button',{name:'Autoriser Polar',exact:true}).click();await p.getByRole('button',{name:'Autoriser Wahoo',exact:true}).click();await wait(p,'CAPTEURS-A-CONNECTER');await p.getByRole('button',{name:'Connecter les capteurs',exact:true}).click();
 await p.locator('#dura').waitFor({state:'visible',timeout:20000});await p.locator('#dura').check();await p.getByRole('button',{name:'Démarrer le test',exact:true}).click();await wait(p,'RUNNING');
 await p.evaluate(()=>window.fixture.move());await p.getByText('129 bpm',{exact:true}).waitFor();await p.getByText('94 tr/min',{exact:true}).waitFor();await p.getByText(/Progression [0-9]/).waitFor();await p.getByText('Cap GPS natif — cap en haut',{exact:true}).waitFor();assert.equal(await p.locator('.map-controls').isVisible(),false);await p.evaluate(()=>window.fixture.useEstimate());await p.getByText('Cap GPS estimé par déplacements — cap en haut',{exact:true}).waitFor({timeout:15000});
 const visibleNumbers=()=>p.evaluate(()=>{const a=[...document.querySelectorAll('#screen section[aria-label="Mesures réelles des capteurs"] strong')];return a.length===2&&a.every(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth})});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await visibleNumbers(),true,'portrait live numbers must be in initial viewport');
 await p.setViewportSize({width:740,height:360});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await visibleNumbers(),true,'landscape live numbers must be in initial viewport');await p.setViewportSize({width:360,height:740});
 await p.evaluate(()=>window.fixture.loss());await p.getByText('— tr/min',{exact:true}).waitFor({timeout:12000});await p.getByText('Progression — | Reste —',{exact:true}).waitFor({timeout:12000});await p.getByText('Cap GPS non confirmé — nord de la carte en haut',{exact:true}).waitFor();await p.getByText('129 bpm',{exact:true}).waitFor();
 await p.evaluate(()=>window.fixture.recover());await p.getByText('94 tr/min',{exact:true}).waitFor({timeout:12000});
 await p.evaluate(()=>window.fixture.wakeLoss());await p.getByText('Maintien écran : verrou acquis',{exact:true}).waitFor();
 await p.locator('#stop').click();await wait(p,'BILAN');await p.locator('#after').fill('86');await p.locator('#noCharge').check();await p.locator('#followed').selectOption('yes');await p.locator('#heard').selectOption('yes');const reportDownload=p.waitForEvent('download');await p.getByRole('button',{name:'Exporter le rapport',exact:true}).click();await wait(p,'RAPPORT-ENREGISTRE');const f=await reportDownload;await f.saveAs(resolve(dir,'report.json'));
 const r=JSON.parse(await readFile(resolve(dir,'report.json'),'utf8'));assert.equal(r.integrated.plannedMinutes,30);assert.ok(r.integrated.observations.reasons.includes('DUREE-PARTIELLE'));assert.equal(r.integrated.cadenceMeasurementObserved,true);assert.equal(r.integrated.heartMeasurementObserved,true);assert.ok(r.integrated.firstSimultaneousMs!==null);assert.ok(r.integrated.wakeLosses>=1);assert.equal(r.rawDataRetained,false);assert.equal(r.navigationAuthorized,false);assert.equal(r.cadenceTarget,null);assert.equal(r.integrated.legacyTwoConditionsQualified,false);assert.ok(r.integrated.cartography.nativeFixes>0);assert.ok(r.integrated.cartography.estimatedFixes>0);assert.equal(r.integrated.cartography.zoomChanges,2);assert.equal(r.integrated.cartography.recentres,1);assert.equal(r.integrated.cartography.overviewChanges,1);assert.equal(r.integrated.cartography.fullscreenObserved,true);assert.equal(r.integrated.cartography.rawCourseRetained,false);
 // Reopen offline and verify exact saved report, plus source remains.
 await p.reload();await inject(false);await wait(p,'PARCOURS-A-CHOISIR');const reread=await p.evaluate(async()=>{const {lastIntegrated}=await import('/coach-route-forecast/session/r32l/report-storage.mjs');return lastIntegrated({explicit:true})});assert.deepEqual(reread,r);assert.ok(await p.locator('#recover').isVisible());assert.equal(await p.locator('#route option').count(),2);
 const legacy=await p.evaluate(async()=>{const d=await new Promise((ok,no)=>{const q=indexedDB.open('cyclocoach-passive-r29-multi-v1');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});try{return await new Promise((ok,no)=>{const t=d.transaction('reports','readonly'),q=t.objectStore('reports').openCursor(null,'prev'),a=[];q.onsuccess=()=>{if(q.result&&a.length<2){a.push(q.result.value);q.result.continue()}};t.oncomplete=()=>ok(a);t.onabort=()=>no(t.error)})}finally{d.close()}});
 assert.deepEqual(legacy.map(x=>x.mode),['SCREEN-HIDDEN-DECLARED','SCREEN-VISIBLE-DIMMED-DECLARED']);assert.ok(legacy.every(x=>x.syntheticLegacy));
 
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('R32L_REPORT '+JSON.stringify({synthetic:true,resources,offlineReload:true,exactSelectedGPX:exact,preparedSourcePreserved:true,legacyReportsPreserved:true,simultaneousRealReadersSyntheticFrames:true,gpsAndCadenceStaleCleared:true,heartRemainsVisible:true,wakeLossAndReacquisitionObserved:true,portraitLandscapeFits:true,nativeAndEstimatedCourse:true,courseClearedWithGPS:true,zoomRecenterOverview:true,fullscreenEnterExit:true,controlsHiddenDuringRide:true,liveNumbersInitiallyInViewportBothOrientations:true,compactReportExactAfterReload:true,partialNotQualified:true,externalRequests:0,activationAuthorized:false,navigationAuthorized:false,androidValidated:false,physicalSoundVerified:false}));
}finally{await ctx?.close();await browser?.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
