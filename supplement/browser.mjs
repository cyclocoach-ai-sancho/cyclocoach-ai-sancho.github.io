import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {fixture} from '../migration/fixture.mjs';
import {fixtureAvailabilityDay} from './fixture-calendar-v1.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright/index.mjs')).href);
const old='https://sancho-svg.github.io/cyclocoach-test/',next='https://cyclocoach-ai-sancho.github.io/',root=fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'block',acceptDownloads:true});let outside=0,fragmentRequests=0,staleReader=false,staleNewReader=false,comparisonFixture=false,climbPeriodFixture=false,blockDemandModule=false,choiceModuleFailures=0,departureFixture=null,roadFixture=false,unifiedFixture=false,terrainFixture=false;
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.hash)fragmentRequests++;
  let path;
  if(u.href.startsWith(old)){const f=u.pathname.slice('/cyclocoach-test/'.length);path=f.startsWith('migration-r22k/')?'patch/'+f.slice('migration-r22k/'.length):'migration/legacy/'+f}
  else if(u.href.startsWith(next))path=u.pathname.slice(1);
  else{outside++;return r.abort()}
  const p=resolve(root,path);if(relative(root,p).startsWith('..')||(u.search&&!(u.search==='?rev=r24c'&&path==='climb-catalog/catalog.mjs'))||!['.mjs','.js','.html'].some(x=>p.endsWith(x))){outside++;return r.abort()}
  if(choiceModuleFailures>0&&path==='coach-duration-evidence/view.mjs'){choiceModuleFailures--;return r.fulfill({status:503,body:'Unavailable'})}
  if(blockDemandModule&&path==='climb-catalog/catalog-evidence-r24d.mjs')return r.fulfill({status:404});
  try{let body=path==='patch/seed.html'?'<html><title>Synthetic seed</title></html>':await readFile(p);if((staleReader&&path==='supplement/history-reader-q.mjs')||(staleNewReader&&path==='supplement/history-reader-q-r23f2.mjs'))body=body.toString().replace('...(includeAnalytics===true?{analytics:raw}:{})','');if(comparisonFixture&&path==='climb-comparisons/worker.mjs')body=`
import {geometryBlocks,candidatesFromBlocks} from '../climb-catalog/segments-v2.mjs';
import {groupPassages} from '../climb-catalog/catalog.mjs';
import {listGroups,listReferences,compareGroup} from './view.mjs';
const id='a'.repeat(64),ps=[];
for(let j=0;j<3;j++){const t=1165399200+j*86400,r=Array.from({length:81},(_,i)=>({time:t+i,distance:5*i,alt:100+.25*i,hr:130+j,cadence:90,lat:48+i*5/111195,lon:2}));ps.push(...candidatesFromBlocks(geometryBlocks(r,[[t,t+80]]),id,'strict'))}
const {groups}=groupPassages(ps),c={schema:'R24B-catalog-v1',activationAuthorized:false,recordAuthorized:false,evidence:groups,groups:groups.map(()=>({}))};
function sendGroup(i){const references=listReferences(c,i);self.postMessage({type:'references',index:i,references,view:compareGroup(c,i,references[0].index)})}
self.onmessage=({data})=>{if(data.type==='read'){self.postMessage({type:'groups',groups:listGroups(c),roadCount:3,passages:3,unlocated:0,ambiguous:0});sendGroup(0)}else if(data.type==='group')sendGroup(data.index);else if(data.type==='reference')self.postMessage({type:'comparison',index:data.index,reference:data.reference,view:compareGroup(c,data.index,data.reference)})};
`;if(climbPeriodFixture&&path==='history-climbs/worker.mjs')body=`
import {groupPassages} from '../climb-catalog/catalog-evidence-r24d.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {reconcile,periods,describe} from './view.mjs';
const epoch=631065600000,now=Date.parse('2026-12-19T12:00:00Z'),rows=new Map(),baseRows=[],ps=[];
for(const [i,date,seconds] of [[1,'2026-11-30T12:00:00Z',70],[2,'2026-12-02T12:00:00Z',90],[3,'2026-12-04T12:00:00Z',80]]){
 const id=String(i).repeat(64),start=(Date.parse(date)-epoch)/1000,vam=72000/seconds,pass={passageKey:id+':'+start+':'+(start+seconds)+':R24B-pilot-v2',start,end:start+seconds,mode:'strict',seconds,meters:400,netRise:20,grade:5,vam,heart:130,heartSeconds:seconds,cadence:90,cadenceSeconds:seconds,ratio:vam/130,gpsQualified:true,trace:[{distance:0,gps:[48,2]},{distance:400,gps:[48+400/111195,2]}]};
 const startMs=epoch+(start-30)*1000;ps.push(pass);rows.set(id,{source:'coros',kind:'road',start:start-30,timerMs:120000,geometrySeconds:seconds,passages:[pass]});baseRows.push({kind:'road',startMs,timerMs:120000,elapsedMs:180000,distanceCm:80000,ascentMeters:20,date:localDay(startMs)});
}
const {groups,unlocated,ambiguous}=groupPassages(ps),c={schema:'R24B-catalog-v1',activationAuthorized:false,recordAuthorized:false,roadGradeVerified:false,roadCount:3,withGeometry:3,withPassages:3,passages:3,unlocated:unlocated.length,ambiguous:ambiguous.length,groups:groups.map(g=>({passageCount:g.passages.length})),evidence:groups};
const base={schema:'R26A-calendar-v1',activationAuthorized:false,archiveCompletenessKnown:false,asOf:localDay(now),first:baseRows[0].date,last:baseRows.at(-1).date,rows:baseRows},view=reconcile(base,c,rows,now);
self.onmessage=({data})=>{const unit=data.type==='read'?'season':data.unit,ps=periods(view,unit),key=data.key??ps[0].key;self.postMessage({status:'OK',unit,view:describe(view,unit,key),periods:ps.map(r=>({key:r.key,label:r.label,count:r.count}))})};
`;if(departureFixture&&path==='coach-map-departure-r27p2/worker.mjs')body=`
import {diagnostic} from './view.mjs';
const graph={nodes:new Map([[1,{lat:48,lon:2}],[2,{lat:48.03,lon:2}],[3,{lat:48.03,lon:2.03}],[4,{lat:48,lon:2.03}]]),edges:[[1,2],[2,3],[3,4],[4,1]].map(([from,to])=>({from,to,wayId:1,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false};
self.onmessage=()=>self.postMessage({status:'OK',diagnostic: ${departureFixture==='empty'?"{control:null,outside:null,passed:false,activationAuthorized:false}":"diagnostic(graph,Date.now())"},personal:null,personalError:null});
`;if(roadFixture&&path==='coach-route-road-review/worker.mjs')body=`
import {diagnostic,reviewLot} from './view.mjs';
const graph={nodes:new Map([[1,{lat:48,lon:2}],[2,{lat:48.03,lon:2}],[3,{lat:48.03,lon:2.03}],[4,{lat:48,lon:2.03}]]),edges:[[1,2],[2,3],[3,4],[4,1]].map(([from,to])=>({from,to,wayId:1,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false};
self.onmessage=({data})=>self.postMessage({status:'OK',mode:data.type,view:data.type==='read'?diagnostic(graph):reviewLot(graph,data.items)});
`;if(unifiedFixture&&path==='coach-route-unified-choice/worker.mjs')body=`
import {run,fixture} from './view.mjs';
const graph={nodes:new Map([[1,{lat:48,lon:2}],[2,{lat:48.03,lon:2}],[3,{lat:48.03,lon:2.03}],[4,{lat:48,lon:2.03}]]),edges:[[1,2],[2,3],[3,4],[4,1]].map(([from,to])=>({from,to,wayId:1,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false};
const refs={basis:'REFERENCE-HISTORIQUE',speedKmh:20,target:{practice:'road',speedKmh:20,minutesMin:27,minutesMax:33},observedMinutes:30,trainingPrescribed:false,activationAuthorized:false};
self.onmessage=({data})=>self.postMessage({status:'OK',mode:data.type,view:run(graph,data.items,refs),refs,fixture:data.type==='read'?fixture():null});
`;if(terrainFixture&&path==='coach-map-storage/storage.mjs')body=`
const graph={nodes:new Map([[1,{lat:48,lon:2}],[2,{lat:48.03,lon:2}],[3,{lat:48.03,lon:2.03}],[4,{lat:48,lon:2.03}]]),edges:[[1,2],[2,3],[3,4],[4,1]].map(([from,to])=>({from,to,wayId:1,elevationGain:null})),routingAuthorized:false,routeGuidanceActive:false};
export const mapStore={readGraph:async()=>({status:'VERIFIED',view:{knownArchive:true},graph})};
`;await r.fulfill({status:200,body,contentType:p.endsWith('.html')?'text/html':'text/javascript'})}catch{await r.fulfill({status:404})}
 });
 const p=await ctx.newPage(),binary=Array.from(new Uint8Array(await (await fixture()).arrayBuffer()));
 await p.goto(next+'patch/seed.html');
 await p.evaluate(async binary=>{const {stageBackup}=await import('/migration/stage.mjs');const r=await stageBackup(new Blob([new Uint8Array(binary)]),'2026-12-18');if(r.status!=='STAGED')throw Error(r.status)},binary);
 await p.goto(old+'migration-r22k/seed.html');
 await p.evaluate(async ({binary,fixtureDay})=>{
  const {readBackup}=await import('../banc-r9n-backup/backup.mjs');const {seed,collection}=await readBackup(new Blob([new Uint8Array(binary)]));
  const {qualifiedFixture}=await import('../banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs'),{hash}=await import('../banc-r8f2-stockage/storage.mjs'),{buildCatalog}=await import('../banc-r9j-collection/collection.mjs');
  const added=qualifiedFixture({start:1165502800});
  collection.files.push(new Blob([added]));collection.catalog=await buildCatalog(seed,collection.files);collection.head={...collection.head,catalog:collection.catalog.source,count:collection.files.length};
  const idAdded=await hash(added);
  const setup=(name,fn)=>new Promise((ok,no)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>fn(r.result);r.onsuccess=()=>{r.result.close();ok()};r.onerror=no});
  await setup('cyclocoach-r8f-archives-isolated-v1',db=>db.createObjectStore('archive').put(seed,'candidate'));
  await setup('cyclocoach-r9k-independent-fits-v1',db=>{const s=db.createObjectStore('fits');collection.files.forEach((f,i)=>s.add(f,i+1));s.put(collection.head,'head')});
  const doc=JSON.parse(await seed.json.text());
  await setup('CycloCoach',db=>{const r=db.createObjectStore('rides',{keyPath:'id'}),s=db.createObjectStore('settings',{keyPath:'id'});for(const x of doc.rides)r.add({id:x.id,buffer:Uint8Array.from(x.fit.match(/../g),h=>parseInt(h,16)).buffer,report:x.report??null});r.add({id:idAdded,buffer:added,report:{example:'fictitious'}});for(const x of doc.settings)s.add(x);s.add({id:'availability',value:{[fixtureDay]:90}});s.add({id:'wellness',value:{journal:[],goals:[]}})});
 },{binary,fixtureDay:fixtureAvailabilityDay()});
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
   const v=await new Promise((ok,no)=>{const t=db.transaction(db.objectStoreNames[0],'readonly'),a=t.objectStore(db.objectStoreNames[0]).get(name==='cyclocoach-r27a-availability-pilot-v1'?'head':'candidate');t.oncomplete=()=>ok(a.result);t.onabort=no});db.close();
   if(!v)throw Error('Missing snapshot record: '+name);
   if(v.blob){const bytes=await crypto.subtle.digest('SHA-256',await v.blob.arrayBuffer());v.blob=Array.from(new Uint8Array(bytes))}
   results.push([name,v])
  }return JSON.stringify(results)
 });
 const before=await snapshot();await p.reload();
 await p.getByText('R22L · ENSEMBLE-OK · LEGACY-11 · ECART-0 · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#activities').textContent(),'3');assert.equal(await snapshot(),before);assert.equal(outside,0);
 // R22Q synthetic source proof and exact raw alternate; test-only voice digest.
 await p.goto(next+'supplement/import.html');await p.getByText('Sélectionne le fichier complémentaire.',{exact:true}).waitFor({timeout:30000});
 const q=await p.evaluate(async()=>{
  const {readDelta}=await import('/supplement/read-delta-q.mjs'),{rebuildCandidate}=await import('/supplement/history-reader-q.mjs'),{token}=await import('/patch/delta-proof.mjs'),{pack,unpack,seal,unseal,sha,json}=await import('/supplement/container.mjs'),{review,stage,inspect}=await import('/supplement/target.mjs');
  const {crc16}=await import('/migration/legacy/banc-r4p18/historique/a22v3--a09--fit-bridge.mjs'),{expected}=await import('/supplement/voice/catalogue.mjs');
  const l=await rebuildCandidate(await readDelta(),'2026-12-18'),primary=l.catalog.manifest.activities[0].primary.id,ref=l.catalog.rows[0].id;
  const raw=await l.files[0].arrayBuffer(),u=new Uint8Array(raw),v=new DataView(raw);v.setUint16(2,2101,true);v.setUint16(12,crc16(u.subarray(0,12)),true);v.setUint16(u.length-2,crc16(u.subarray(0,-2)),true);const alt=await sha(raw);
  const bytes=new Uint8Array(46),dv=new DataView(bytes.buffer),enc=new TextEncoder();bytes.set(enc.encode('RIFF'),0);dv.setUint32(4,38,true);bytes.set(enc.encode('WAVEfmt '),8);dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,48000,true);dv.setUint32(28,96000,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);bytes.set(enc.encode('data'),36);dv.setUint32(40,2,true);
  const h=await sha(bytes),manifest=enc.encode(JSON.stringify({format:'CCVOICE1',profile:'fr-CA-AntoineNeural',sampleRate:48000,encoding:'WAV PCM16 mono',clips:expected.map((x,i)=>({id:x.id,text:x.text,offset:i*bytes.length,bytes:bytes.length,sha256:h}))})),hdr=new Uint8Array(12);hdr.set(enc.encode('CCVOICE1'));new DataView(hdr.buffer).setUint32(8,manifest.length,true);
  const voice=new Blob([hdr,manifest,...expected.map(()=>bytes)]),voiceHash=await sha(await voice.arrayBuffer());
  const gpx=enc.encode('<gpx><trk><trkseg><trkpt lat="48" lon="0"/><trkpt lat="48.001" lon="0"/></trkseg></trk></gpx>');
  const part=(kind,key,value)=>({kind,key,blob:json(value)}),parts=[part('candidate-report',primary,{id:primary,report:null}),part('candidate-report',alt,{id:alt,report:null}),part('candidate-settings','settings',[{id:'profile',value:{}}]),{kind:'alternate-fit',key:alt,blob:new Blob([raw])},{kind:'voice',key:'antoine',blob:voice},{kind:'gpx',key:await sha(gpx),blob:new Blob([gpx]),meta:{name:'synthetic.gpx',created:null}},part('legacy','cyclocoach-h6d1-local-v1',{version:1,days:{},journal:{}}),part('legacy','cyclocoach-h6d2-tracking-v1',{version:1,items:[]}),part('legacy','cyclocoach-h6g3a2-tracking-v2',{version:2,items:[]})];
  for(const n of [1,2,5,6,7]){parts.push(part('terrain-report',n+':sim',{id:'sim',version:'Terrain-guide-G'+n}));if(n>=5)parts.push(part('terrain-trace',n+':sim',{phase:'readying',points:[]}))}
  const plain=await pack({source:await token(l.catalog),alternate:{id:alt,primary:ref,match:ref},exact:[primary]},parts),opened=await unseal(await seal(plain,'phrase fictive assez longue'),'phrase fictive assez longue');
  let refused=false;try{await review(opened,{expectedExact:1})}catch{refused=true}
  const opts={expectedExact:1,voiceHash},r=await review(opened,opts),st=await stage(opened,opts),again=await inspect(opts),second=await stage(opened,opts);
  return {refused,reports:r.reports,voice:r.voice,stage:st.status,persistent:again.status,overwrite:second.status,voiceHash};
 });
 const {voiceHash,...qProof}=q;assert.deepEqual(qProof,{refused:true,reports:2,voice:152,stage:'VERIFIED',persistent:'VERIFIED',overwrite:'OCCUPIED'});assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),4);assert.equal(outside,0);
 const beforeFinal=await snapshot();
 const final=await p.evaluate(async voiceHash=>{
  const {checkReadiness}=await import('/readiness/gate.mjs'),{reviewAll}=await import('/patch/review-l.mjs'),{inspect}=await import('/supplement/target.mjs');
  return checkReadiness({history:()=>reviewAll(),resources:()=>inspect({expectedExact:1,voiceHash})});
 },voiceHash);
 assert.deepEqual(final,{status:'COPIES-COHERENTES',activationAuthorized:false,automaticPrescription:false,corosAuthorized:false});
 await p.goto(next+'readiness/index.html');
 await p.getByRole('button',{name:'Contrôler les copies'}).click();
 await p.getByText('R23A · REVIEW-RESSOURCES · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // R30F: the real readiness UI must gate before touching any history/resource DB.
 await p.evaluate(async()=>{
  const {RECOVERY_JOURNAL_DB,RECOVERY_JOURNAL_SCHEMA}=await import('/startup/recovery-gate-v1.mjs'),{SNAPSHOT_SCHEMA}=await import('/origin-backup/snapshot-v3.mjs');
  const r=indexedDB.open(RECOVERY_JOURNAL_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('state').add({schema:RECOVERY_JOURNAL_SCHEMA,format:SNAPSHOT_SCHEMA,id:crypto.randomUUID(),snapshotDigest:'a'.repeat(64),databases:1,rows:1,localKeys:0,state:'BUILDING',verified:false,admitted:false},'current');
  await new Promise((ok,no)=>{r.onsuccess=()=>{r.result.close();ok()};r.onerror=()=>no(r.error)});
 });
 await p.reload();
 await p.evaluate(()=>{window.openCalls=[];const open=indexedDB.open.bind(indexedDB);indexedDB.open=(...args)=>{openCalls.push(args[0]);return open(...args)}});
 await p.getByRole('button',{name:'Contrôler les copies'}).click();
 await p.getByText('R23A · RECOVERY-BLOCKED · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.match(await p.locator('#info').textContent(),/aucun historique ni ressource/);
 assert.deepEqual(await p.evaluate(()=>openCalls),['cyclocoach-origin-recovery-journal-v1']);
 await p.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.deleteDatabase('cyclocoach-origin-recovery-journal-v1');r.onsuccess=ok;r.onerror=r.onblocked=no}));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);
 console.log('RESULT-UI R30F readiness blocked before any source opening');
 // R23B: the actual reader is invoked from a worker, not a fixture override.
 await p.goto(next+'history/index.html');
 await p.getByRole('button',{name:'Ouvrir mon historique'}).click();
 await p.getByText('R23B · HISTORIQUE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#total').textContent(),'3');
 assert.equal(await p.locator('#list article').count(),3);
 await p.locator('#kind').selectOption('indoor');
 assert.equal(await p.locator('#list article').count(),0);
 await p.locator('#kind').selectOption('all');
 assert.equal(await p.locator('#list article').count(),3);
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const empty=await browser.newContext({serviceWorkers:'block'});await empty.route('**/*',async r=>{
  const u=new URL(r.request().url());if(!u.href.startsWith(next))return r.abort();
  const path=resolve(root,u.pathname.slice(1));if(relative(root,path).startsWith('..'))return r.abort();
  try{await r.fulfill({status:200,body:await readFile(path),contentType:path.endsWith('.html')?'text/html':'text/javascript'})}catch{await r.fulfill({status:404})}
 });
 const ep=await empty.newPage();await ep.goto(next+'history/index.html');await ep.getByRole('button',{name:'Ouvrir mon historique'}).click();
 await ep.getByText('R23B · REVIEW · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await ep.evaluate(async()=>(await indexedDB.databases()).length),0);assert.equal(await ep.locator('#view').isVisible(),false);await empty.close();
 await p.goto(next+'history-detail/index.html');
 await p.getByRole('button',{name:'Ouvrir les fiches'}).click();
 await p.getByText('R23C · FIT-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#rides option').count(),3);
 assert.ok((await p.locator('#summary').textContent()).includes('130 bpm'));assert.ok((await p.locator('#recordCount').textContent()).includes('101'));
 const firstTitle=await p.locator('#title').textContent();
 await p.locator('#rides').selectOption('2');
 await p.getByText('R23C · FIT-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.notEqual(await p.locator('#title').textContent(),firstTitle);
 assert.ok((await p.locator('#source').textContent()).includes('Archive CycloCoach'));
 assert.ok((await p.locator('#clock').textContent()).includes('exactes'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-analysis/index.html');
 await p.getByRole('button',{name:'Ouvrir les analyses'}).click();
 await p.getByText('R23D · ANALYSE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#observed').textContent()).includes('130 bpm'));
 assert.ok((await p.locator('#energyStatus').textContent()).includes('indisponible'));
 await p.locator('#rides').selectOption('1');
 await p.getByText('R23D · ANALYSE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#energySources').textContent()).includes('Variante complémentaire'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-slopes/index.html');
 await p.getByRole('button',{name:'Ouvrir les analyses par pente'}).click();
 await p.getByText('R23E · PENTES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#slopes article').count(),8);
 assert.ok((await p.locator('#slopes').textContent()).includes('5–6 %'));
 assert.ok((await p.locator('#cohorts').textContent()).includes('90–94 rpm'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-comparisons/index.html');
 await p.getByRole('button',{name:'Ouvrir les comparaisons'}).click();
 await p.getByText('R23F · HIST-CAD-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#road').textContent(),'3');
 assert.ok(await p.locator('#view').isVisible());
 await p.locator('#mode').selectOption('provisional-interior');
 assert.ok((await p.locator('#cohorts').textContent()).includes('insuffisantes'));
 await p.locator('#detail').selectOption('fine');await p.locator('#slope').selectOption('3–4 %');
 assert.ok((await p.locator('#pairs').textContent()).includes('Aucune comparaison'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // Reproduce a cached pre-R23F reader. A new named resource avoids that mismatch.
 staleReader=true;
 await p.goto(next+'history-comparisons/index.html');
 await p.getByRole('button',{name:'Ouvrir les comparaisons'}).click();
 await p.getByText('R23F · REVIEW · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 staleNewReader=true;
 await p.goto(next+'history-comparisons-r23f2/index.html');
 await p.getByRole('button',{name:'Ouvrir les comparaisons'}).click();
 await p.getByText('R23F2 · REVIEW-ANALYSES-ABSENTES · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 staleNewReader=false;
 await p.goto(next+'history-comparisons-r23f2/index.html');
 await p.getByRole('button',{name:'Ouvrir les comparaisons'}).click();
 await p.getByText('R23F2 · HIST-CAD-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#road').textContent(),'3');
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-periods/index.html');
 await p.getByRole('button',{name:'Ouvrir les bilans'}).click();
 await p.getByText('R23G · BILANS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#narrative').textContent()).includes('Dénivelé'));
 await p.locator('#unit').selectOption('year');
 assert.ok((await p.locator('#narrative').textContent()).includes('3 activité(s)'));
 await p.locator('#metric').selectOption('ascent');
 assert.ok((await p.locator('#bars').textContent()).includes('3/3'));
 await p.locator('#kind').selectOption('indoor');
 assert.ok((await p.locator('#narrative').textContent()).includes('Aucune activité'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-exposure/index.html');
 await p.getByRole('button',{name:'Ouvrir l’évolution'}).click();
 await p.getByText('R23H · EXPOSITION-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#anchor').textContent()).includes('3 activités'));
 assert.equal(await p.locator('#periods article').count(),3);assert.equal(await p.locator('#windows article').count(),2);
 assert.ok((await p.locator('#windows').textContent()).includes('min équiv.'));
 await p.locator('#mode').selectOption('declared-only');
 assert.ok((await p.locator('#windows').textContent()).includes('Indisponible'));
 await p.locator('#kind').selectOption('indoor');
 assert.ok((await p.locator('#delta').textContent()).includes('non concluante'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-indoor/index.html');
 await p.getByRole('button',{name:'Ouvrir les efforts intérieurs'}).click();
 await p.getByText('R23I · INTERIEUR-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#total').textContent()).includes('0 séances intérieures'));
 assert.equal(await p.locator('#curve article').count(),6);
 assert.ok((await p.locator('#curve').textContent()).includes('Indisponible'));
 await p.locator('#mode').selectOption('declared-only');
 assert.ok((await p.locator('#drift').textContent()).includes('médiane indisponible'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-hub/index.html');
 await p.getByRole('button',{name:'Ouvrir mon espace historique'}).click();
 await p.getByText('R23J · ENSEMBLE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#counts').textContent()).includes('3Activités'));
 assert.ok((await p.locator('#lastData').textContent()).includes('130 bpm'));
 assert.equal(await p.locator('#view a').count(),8);
 assert.equal(await p.locator('a[href="../history-comparisons-r23f2/index.html"]').count(),1);
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'climb-candidates/index.html');
 await p.getByRole('button',{name:'Ouvrir les montées candidates'}).click();
 await p.getByText('R24A · MONTEES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#rides option').count(),3);
 assert.equal(await p.locator('#list article').count(),1);
 assert.ok((await p.locator('#list').textContent()).includes('gain net'));
 assert.ok((await p.locator('#list').textContent()).includes('Trace GPS incomplète'));
 await p.locator('#rides').selectOption('2');
 await p.getByText('R24A · MONTEES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#list article').count(),1);
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'climb-catalog/index.html');
 await p.getByRole('button',{name:'Ouvrir le catalogue des montées'}).click();
 await p.getByText('R24B · CATALOGUE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#counts').textContent()).includes('3Sorties route'));
 assert.ok((await p.locator('#quality').textContent()).includes('3 passages sans trace qualifiable'));
 assert.ok((await p.locator('#detail').textContent()).includes('Aucun groupe'));
 await p.locator('#filter').selectOption('all');await p.locator('#slope').selectOption('high');
 assert.ok(await p.locator('#mount').isDisabled());
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'climb-comparisons/index.html');
 await p.getByRole('button',{name:'Ouvrir les efforts comparables'}).click();
 await p.getByText('R24C · COMPARAISONS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#inventory').textContent()).includes('0 groupes répétés'));
 assert.ok((await p.locator('#info').textContent()).includes('Aucun groupe répété'));
 assert.ok(await p.locator('#comparison').isHidden());
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 comparisonFixture=true;
 await p.goto(next+'climb-comparisons/index.html');
 await p.getByRole('button',{name:'Ouvrir les efforts comparables'}).click();
 await p.getByText('R24C · COMPARAISONS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#pairs article').count(),2);
 assert.ok((await p.locator('#extrema').textContent()).includes('3 dates'));
 await p.locator('#reference').selectOption('0');
 await p.getByText('R24C · COMPARAISONS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#pairs').textContent()).includes('Aucun passage antérieur'));
 comparisonFixture=false;
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 blockDemandModule=true;
 await p.goto(next+'climb-demand/index.html');
 await p.getByRole('button',{name:'Ouvrir la difficulté relative'}).click();
 await p.getByText('R24D · REVIEW-MODULE-CATALOGUE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 blockDemandModule=false;
 await p.goto(next+'climb-demand/index.html');
 await p.getByRole('button',{name:'Ouvrir la difficulté relative'}).click();
 await p.getByText('R24D · SOLLICITATION-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#counts').textContent()).includes('0Classes descriptives'));
 assert.ok((await p.locator('#view').textContent()).includes('difficulté personnelle non évaluée'));
 await p.locator('#filter').selectOption('classified');
 assert.ok(await p.locator('#mount').isDisabled());
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'climb-pacing/index.html');
 await p.getByRole('button',{name:'Ouvrir la répartition de l’effort'}).click();
 await p.getByText('R24E · PACING-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#rides option').count(),3);
 assert.equal(await p.locator('#passage option').count(),1);
 assert.equal(await p.locator('#parts article').count(),3);assert.equal(await p.locator('#comparisons article').count(),2);
 assert.ok((await p.locator('#parts').textContent()).includes('VAM nette'));
 await p.locator('#rides').selectOption('2');
 await p.getByText('R24E · PACING-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#parts article').count(),3);
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'climb-hub/index.html');
 await p.getByRole('button',{name:'Ouvrir mon espace montées'}).click();
 await p.getByText('R24F · MONTAGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#counts').textContent()).includes('3Passages candidats'));
 assert.equal(await p.locator('#view a').count(),6);
 assert.equal(await p.locator('#rides option').count(),3);
 assert.equal(await p.locator('#zoom option').count(),2);
 assert.ok((await p.locator('#coverage').textContent()).includes('FIT'));
 await p.locator('#zoom').selectOption('0');
 assert.ok((await p.locator('#point').textContent()).includes('Bloc ≈'));
 await p.locator('#rides').selectOption('2');
 await p.getByText('R24F · MONTAGNE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#passages article').count(),1);
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.ok((await p.locator('#counts').textContent()).includes('0Comparables au dernier passage'));
 await p.goto(next+'recovery/index.html');
 await p.getByRole('button',{name:'Ouvrir mon suivi des charges'}).click();
 await p.getByText('R25A · CHARGES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#counts').textContent()).includes('3Activités vérifiées'));
 assert.ok((await p.locator('#counts').textContent()).includes('0Jours confirmés / 42'));
 assert.ok((await p.locator('#trend').textContent()).includes('insuffisantes'));
 assert.equal(await p.locator('#calendar article').count(),8);
 await p.locator('#days').selectOption('42');
 assert.equal(await p.locator('#calendar article').count(),43);
 assert.ok((await p.locator('#calendar').textContent()).includes('Aujourd’hui — ouvert'));
 assert.ok((await p.locator('#calendar').textContent()).includes('jour inconnu'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'recovery-context/index.html');
 await p.getByRole('button',{name:'Ouvrir mon contexte de récupération'}).click();
 await p.getByText('R25B · CONTEXTE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#caution').textContent()).includes('indisponible'));
 assert.ok((await p.locator('#observation').textContent()).includes('Aucune observation du jour'));
 assert.equal(await p.locator('#feel > div').count(),5);
 assert.equal(await p.locator('#history article').count(),2);
 assert.ok((await p.locator('#source').textContent()).includes('COROS non activé'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'recovery-input/index.html');
 await p.getByRole('button',{name:'Ouvrir mon journal pilote'}).click();
 await p.getByText('R25C · SAISIE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#status').textContent()).includes('aucun enregistrement pilote'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);
 await p.locator('#mode').selectOption('journal');
 assert.ok(await p.locator('#go').isDisabled());
 await p.locator('#feel-fatigue').selectOption('high');
 await p.getByRole('button',{name:'Enregistrer mon ressenti'}).click();
 await p.getByText('R25C · SAISIE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#status').textContent()).includes('révision 1'));
 assert.ok((await p.locator('#status').textContent()).includes('reporter'));
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).length),5);
 await p.reload();await p.getByRole('button',{name:'Ouvrir mon journal pilote'}).click();
 await p.getByText('R25C · SAISIE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#status').textContent()).includes('révision 1'));
 await p.locator('#mode').selectOption('calendar');
 assert.equal(await p.locator('#days input:checked').count(),0);
 assert.equal(await p.locator('#days input').count(),42);
 await p.locator('#days input').first().check();
 assert.ok(await p.locator('#go').isDisabled());
 await p.locator('#attest').check();
 await p.getByRole('button',{name:'Enregistrer mes confirmations'}).click();
 await p.getByText('R25C · SAISIE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#status').textContent()).includes('révision 2'));
 assert.ok((await p.locator('#summary').textContent()).includes('1/42'));
 await p.locator('#mode').selectOption('remove');
 assert.ok(await p.locator('#go').isDisabled());
 await p.locator('#removeConfirm').check();await p.getByRole('button',{name:'Retirer du pilote'}).click();
 await p.getByText('R25C · SAISIE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#status').textContent()).includes('révision 3'));
 assert.ok((await p.locator('#status').textContent()).includes('Pas d’observation du jour'));
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'recovery-backup/index.html');
 await p.getByRole('button',{name:'Ouvrir mon espace sauvegarde'}).click();
 await p.getByText('R25D · SAUVEGARDE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#state').textContent()).includes('révision 3'));
 await p.locator('#mode').selectOption('export');const pilotPass='phrase fictive du pilote';
 await p.locator('#pass').fill(pilotPass);await p.locator('#repeat').fill(pilotPass);
 await p.getByRole('button',{name:'Préparer la sauvegarde chiffrée'}).click();
 await p.locator('#download').waitFor({timeout:30000});
 const [pilotDownload]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);
 const pilotBlob=await readFile(await pilotDownload.path());assert.equal(pilotDownload.suggestedFilename(),'CycloCoach-journal-pilote-PRIVE.ccpilot');
 assert.equal(pilotBlob.subarray(0,8).toString(),'CCAI25D1');assert.ok(!pilotBlob.includes(Buffer.from('activity-proof')));
 // Fictitious context only: simulate loss of the pilot database, originals preserved.
 await p.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.deleteDatabase('cyclocoach-r25c-context-pilot-v1');r.onsuccess=ok;r.onerror=r.onblocked=no}));
 await p.reload();await p.getByRole('button',{name:'Ouvrir mon espace sauvegarde'}).click();
 await p.getByText('R25D · SAUVEGARDE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#state').textContent()).includes('Aucun registre pilote'));
 await p.locator('#mode').selectOption('import');await p.locator('#file').setInputFiles({name:'fixture.ccpilot',mimeType:'application/octet-stream',buffer:pilotBlob});
 await p.locator('#importPass').fill('phrase incorrecte fictive');
 await p.getByRole('button',{name:'Vérifier le fichier'}).click();
 await p.getByText('Fichier, source ou phrase secrète refusés. Aucun registre modifié.',{exact:true}).waitFor({timeout:30000});
 assert.equal(await snapshot(),beforeFinal);
 await p.locator('#importPass').fill(pilotPass);await p.getByRole('button',{name:'Vérifier le fichier'}).click();
 await p.getByRole('button',{name:'Restaurer dans le registre vide'}).waitFor({timeout:30000});
 assert.equal(await snapshot(),beforeFinal);
 await p.getByRole('button',{name:'Restaurer dans le registre vide'}).click();
 await p.getByText('R25D · SAUVEGARDE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#state').textContent()).includes('révision 3'));
 await p.locator('#mode').selectOption('import');await p.locator('#file').setInputFiles({name:'fixture.ccpilot',mimeType:'application/octet-stream',buffer:pilotBlob});await p.locator('#importPass').fill(pilotPass);
 await p.getByRole('button',{name:'Vérifier le fichier'}).click();
 await p.getByText(/Copie déjà présente, aucune écriture/).waitFor({timeout:30000});
 assert.equal(await p.getByRole('button',{name:'Restaurer dans le registre vide'}).count(),0);
 await p.goto(next+'recovery-input/index.html');await p.getByRole('button',{name:'Ouvrir mon journal pilote'}).click();
 await p.getByText('R25C · SAISIE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#status').textContent()).includes('révision 3'));assert.ok((await p.locator('#summary').textContent()).includes('1/42'));
 await p.locator('#mode').selectOption('journal');await p.locator('#feel-fatigue').selectOption('low');await p.getByRole('button',{name:'Enregistrer mon ressenti'}).click();
 await p.getByText('R25C · SAISIE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#status').textContent()).includes('révision 4'));
 await p.goto(next+'recovery-backup/index.html');await p.getByRole('button',{name:'Ouvrir mon espace sauvegarde'}).click();await p.getByText('R25D · SAUVEGARDE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.locator('#mode').selectOption('import');await p.locator('#file').setInputFiles({name:'fixture.ccpilot',mimeType:'application/octet-stream',buffer:pilotBlob});await p.locator('#importPass').fill(pilotPass);await p.getByRole('button',{name:'Vérifier le fichier'}).click();
 await p.getByText(/Registre différent déjà présent : écrasement refusé/).waitFor({timeout:30000});
 assert.equal(await p.getByRole('button',{name:'Restaurer dans le registre vide'}).count(),0);assert.ok((await p.locator('#state').textContent()).includes('révision 4'));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const pilotHead=()=>p.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.open('cyclocoach-r25c-context-pilot-v1');r.onerror=no;r.onsuccess=()=>{const db=r.result,tx=db.transaction('pilot','readonly'),q=tx.objectStore('pilot').get('head');tx.oncomplete=()=>{db.close();ok(JSON.stringify(q.result))};tx.onabort=no}}));
 const pilotBeforeHub=await pilotHead();
 await p.goto(next+'recovery-hub/index.html');await p.getByRole('button',{name:'Ouvrir mon tableau de récupération'}).click();await p.getByText('R25F · ENSEMBLE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#pilot').textContent()).includes('révision du journal 4'));
 assert.ok((await p.locator('#periods').textContent()).includes('1/42 jours confirmés'));
 assert.ok((await p.locator('#feel').textContent()).includes('Faible'));
 assert.equal(await pilotHead(),pilotBeforeHub);assert.equal(outside,0);
 // R26C: same authenticated pilot journal before removal, not written to by the read-only narrative.
 await p.goto(next+'history-narrative/index.html');await p.getByRole('button',{name:'Ouvrir mon bilan contextualisé'}).click();await p.getByText('R26C · BILAN-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#journalCoverage').textContent()).includes('1 jour(s) de ressenti enregistré(s)'));
 assert.ok((await p.locator('#journal').textContent()).includes('Fatigue : faible'));
 assert.equal(await pilotHead(),pilotBeforeHub);assert.equal(outside,0);
 await p.goto(next+'history-progress/index.html');await p.getByRole('button',{name:'Ouvrir mon bilan progressif'}).click();await p.getByText('R26F · BILAN-PROGRESSIF-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#journal').textContent()).includes('1/'));
 assert.equal(await pilotHead(),pilotBeforeHub);assert.equal(outside,0);
 // Only in this synthetic browser context: verify the original four copies remain unchanged;
 // remove the separate fictitious pilot, never a user's register.
 await p.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.deleteDatabase('cyclocoach-r25c-context-pilot-v1');r.onsuccess=ok;r.onerror=r.onblocked=no}));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);
 await p.goto(next+'recovery-evolab/index.html');
 await p.getByRole('button',{name:'Ouvrir mon suivi EvoLab'}).click();
 await p.getByText('R25E · EVOLAB-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#externalStatus').textContent()).includes('Aucun relevé'));
 assert.equal(await snapshot(),beforeFinal);
 const fakeSnapshot={schema:'CCAI-EvoLab-transfer-v1',source:'COROS-EvoLab-via-ChatGPT',capturedAt:new Date().toISOString(),recovery:{percent:62,level:'Fictitious',estimatedHours:12},load:[{date:new Date(Date.now()-86400000).toISOString().slice(0,10),shortTerm:80,longTerm:60,ratio:1.33,comment:'Maintaining'}]};
 await p.locator('#payload').fill(JSON.stringify(fakeSnapshot));await p.getByRole('button',{name:'Afficher le relevé'}).click();
 await p.getByText('R25E · RELEVE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#recovery').textContent()).includes('62 %'));
 assert.ok((await p.locator('#recovery').textContent()).includes('Non fournie'));
 assert.ok((await p.locator('#load').textContent()).includes('1,33'));
 assert.ok((await p.locator('#loadStatus').textContent()).includes('historique'));
 assert.equal(await p.locator('#history tr').count(),1);
 await p.locator('#payload').fill(JSON.stringify({...fakeSnapshot,recovery:{...fakeSnapshot.recovery,percent:106}}));await p.getByRole('button',{name:'Afficher le relevé'}).click();
 await p.getByText('R25E · RELEVE-REFUSE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#recovery').textContent()).includes('62 %'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.reload();await p.getByRole('button',{name:'Ouvrir mon suivi EvoLab'}).click();
 await p.getByText('R25E · EVOLAB-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#externalStatus').textContent()).includes('Aucun relevé'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);
 await p.goto(next+'recovery-hub/index.html');
 await p.getByRole('button',{name:'Ouvrir mon tableau de récupération'}).click();
 await p.getByText('R25F · ENSEMBLE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#pilot').textContent()).includes('révision du journal 0'));
 assert.ok((await p.locator('#periods').textContent()).includes('0/42 jours confirmés'));
 assert.ok((await p.locator('#periods').textContent()).includes('indisponible'));
 assert.ok((await p.locator('#feel').textContent()).includes('Non renseigné'));
 assert.ok((await p.locator('#externalStatus').textContent()).includes('Aucun relevé'));
 assert.equal(await p.locator('a[href="../recovery-input/index.html"]').count(),1);
 assert.equal(await p.locator('a[href="../recovery-backup/index.html"]').count(),1);
 await p.locator('#payload').fill(JSON.stringify(fakeSnapshot));await p.getByRole('button',{name:'Afficher le relevé'}).click();
 await p.getByText('R25F · RELEVE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#recovery').textContent()).includes('62 %'));
 assert.ok((await p.locator('#periods').textContent()).includes('0/42 jours confirmés'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.reload();await p.getByRole('button',{name:'Ouvrir mon tableau de récupération'}).click();await p.getByText('R25F · ENSEMBLE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#externalStatus').textContent()).includes('Aucun relevé'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);
 await p.goto(next+'history-seasons/index.html');await p.getByRole('button',{name:'Ouvrir mes bilans saisonniers'}).click();await p.getByText('R26A · SAISONS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#period').textContent()).includes('Hiver'));
 assert.ok((await p.locator('#warning').textContent()).includes('Complétude des archives inconnue'));
 await p.locator('#kind').selectOption('all');await p.locator('#unit').selectOption('year');assert.ok(await p.locator('#period option').count()>0);
 await p.locator('#unit').selectOption('month');assert.ok(await p.locator('#period option').count()>0);
 await p.locator('#unit').selectOption('season');await p.locator('#kind').selectOption('virtual');assert.ok((await p.locator('#narrative').textContent()).includes('ne prouve pas'));
 assert.ok((await p.locator('#comparison').textContent()).length>0);
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-qualities/index.html');await p.getByRole('button',{name:'Ouvrir mes observations sportives'}).click();await p.getByText('R26B · QUALITES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.locator('#unit').selectOption('year');await p.locator('#kind').selectOption('road');
 assert.ok((await p.locator('#summary').textContent()).includes('3 activité(s)'));
 assert.ok((await p.locator('#groups').textContent()).includes('Cardio'));
 assert.ok((await p.locator('#groups').textContent()).includes('montées candidates :'));
 assert.equal(await p.locator('#sources article').count(),3);
 await p.locator('#kind').selectOption('indoor');assert.ok((await p.locator('#summary').textContent()).includes('absence d’activité non établie'));assert.equal(await p.locator('#groups article').count(),0);
 await p.locator('#kind').selectOption('all');await p.locator('#unit').selectOption('month');assert.ok(await p.locator('#period option').count()>0);
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-narrative/index.html');await p.getByRole('button',{name:'Ouvrir mon bilan contextualisé'}).click();await p.getByText('R26C · BILAN-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.locator('#unit').selectOption('year');await p.locator('#kind').selectOption('road');
 assert.ok((await p.locator('#volume').textContent()).includes('3 activité(s)'));
 assert.equal(await p.locator('#sources article').count(),3);
 assert.ok((await p.locator('#journalCoverage').textContent()).includes('Aucun ressenti renseigné'));
 assert.ok((await p.locator('#legacyStatus').textContent()).includes('0 objectif(s)'));
 await p.locator('#kind').selectOption('virtual');assert.ok((await p.locator('#volume').textContent()).includes('ne prouve pas une absence d’activité'));
 assert.ok((await p.locator('#limits').textContent()).includes('ne constituent pas une prescription'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

 await p.goto(next+'history-climbs/index.html');await p.getByRole('button',{name:'Ouvrir mes montées par période'}).click();await p.getByText('R26D · MONTEES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.locator('#unit').selectOption('year');await p.getByText('R26D · MONTEES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#summary').textContent()).includes('3/3 sorties'));
 assert.ok((await p.locator('#summary').textContent()).includes('3 sans géolocalisation qualifiée'));
 assert.ok((await p.locator('#comparisonStatus').textContent()).includes('Aucune référence antérieure comparable'));
 assert.equal(await p.locator('#passages article').count(),3);assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // Test-only geolocated catalogue: actual reconciliation and comparison functions, fictitious coordinates/times.
 climbPeriodFixture=true;
 await p.goto(next+'history-climbs/index.html');await p.getByRole('button',{name:'Ouvrir mes montées par période'}).click();await p.getByText('R26D · MONTEES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#comparisonStatus').textContent()).includes('1/1 groupes'));
 assert.ok((await p.locator('#groups').textContent()).includes('Référence antérieure'));
 assert.ok((await p.locator('#groups').textContent()).includes('Écart dernier − référence : -10 s'));
 assert.ok((await p.locator('#groups').textContent()).includes('référence la plus récente'));
 assert.equal(await p.locator('#groups article').count(),1);assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 climbPeriodFixture=false;
 await p.goto(next+'progressive-comparisons/index.html');await p.getByRole('button',{name:'Ouvrir mes comparaisons progressives'}).click();await p.getByText('R26E · COMPARAISONS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#scope').textContent()).includes('3 activité(s) primaire(s) vérifiée(s)'));
 assert.ok((await p.locator('#slopeGroups').textContent()).includes('5–6 %'));
 assert.ok((await p.locator('#slopeGroups').textContent()).includes('Altitude enregistrée'));
 assert.ok((await p.locator('#slopeGroups').textContent()).includes('Fréquence cardiaque'));
 assert.ok((await p.locator('#slopeGroups').textContent()).includes('Pente et altitude proches'));
 assert.ok((await p.locator('#passageMetrics').textContent()).includes('Pente et longueur proches'));
 const oldestR26E=await p.locator('#activity option').last().getAttribute('value');
 await p.locator('#activity').selectOption(oldestR26E);await p.getByText('R26E · COMPARAISONS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#slopeGroups').textContent()).includes('Contexte rétrospectif de dates ultérieures'));
 await p.locator('#kind').selectOption('indoor');assert.ok((await p.locator('#info').textContent()).includes('Aucune activité enregistrée'));
 await p.locator('#kind').selectOption('road');await p.getByText('R26E · COMPARAISONS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'history-progress/index.html');await p.getByRole('button',{name:'Ouvrir mon bilan progressif'}).click();await p.getByText('R26F · BILAN-PROGRESSIF-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.locator('#unit').selectOption('year');await p.getByText('R26F · BILAN-PROGRESSIF-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#scope').textContent()).includes('3 activité(s) primaire(s) vérifiée(s)'));
 assert.ok((await p.locator('#calendar').textContent()).includes('restent indépendantes'));
 assert.ok((await p.locator('#slopes').textContent()).includes('5–6 %'));
 assert.ok((await p.locator('#slopes').textContent()).includes('Pente et altitude proches'));
 assert.ok((await p.locator('#slopes').textContent()).includes('Fréquence cardiaque'));
 assert.ok((await p.locator('#journal').textContent()).includes('0/'));
 await p.locator('#kind').selectOption('indoor');await p.getByText('R26F · BILAN-PROGRESSIF-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#sessions').textContent()).includes('Aucune activité enregistrée'));
 await p.locator('#kind').selectOption('road');await p.getByText('R26F · BILAN-PROGRESSIF-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#sessions').textContent()).includes('Route'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const {exerciseOffline}=await import('./offline-browser.mjs');await exerciseOffline(browser,p,root);
 await p.goto(next+'coach-availability/index.html');await p.getByRole('button',{name:'Ouvrir mon calendrier de disponibilités'}).click();await p.getByText('R27A · DISPONIBILITES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.equal(await p.locator('#weeks article').count(),14);assert.ok((await p.locator('#weeks').textContent()).includes('Ancienne déclaration positive (non utilisée)'));
 assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);
 await p.getByRole('button',{name:'Modifier mes disponibilités'}).click();await p.locator('#week').selectOption('1');await p.locator('#choices input').first().check();await p.getByRole('button',{name:'Enregistrer cette semaine'}).click();
 await p.getByText('R27A · DISPONIBILITES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#basis').textContent()).includes('Révision du pilote : 1'));
 assert.equal(await p.locator('#weeks strong').filter({hasText:/^Disponible$/}).count(),1);assert.equal(await p.locator('#weeks strong').filter({hasText:/^Indisponible$/}).count(),6);
 await p.reload();await p.getByRole('button',{name:'Ouvrir mon calendrier de disponibilités'}).click();await p.getByText('R27A · DISPONIBILITES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#basis').textContent()).includes('Révision du pilote : 1'));
 assert.equal(await p.locator('#weeks strong').filter({hasText:/^Disponible$/}).count(),1);assert.equal(await p.locator('#weeks strong').filter({hasText:/^Non déclaré$/}).count(),7);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(outside,0);

 // R27B: same R27A pilot, exact encrypted copy only, no automatic export/restoration.
 const openAvailBackup=async()=>{await p.goto(next+'availability-backup/index.html');await p.getByRole('button',{name:'Ouvrir la sauvegarde des disponibilités'}).click();await p.getByText('R27B · SAUVEGARDE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000})};
 const getAvailHead=()=>p.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.open('cyclocoach-r27a-availability-pilot-v1',1);r.onupgradeneeded=()=>{r.transaction.abort();no(Error('absent'))};r.onerror=no;r.onsuccess=()=>{const db=r.result,t=db.transaction('pilot','readonly'),a=t.objectStore('pilot').get('head');t.oncomplete=()=>{db.close();ok(a.result)};t.onabort=no}}));
 const deleteSyntheticAvail=()=>p.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.deleteDatabase('cyclocoach-r27a-availability-pilot-v1');r.onsuccess=ok;r.onerror=r.onblocked=no}));
 const availOriginal=await getAvailHead();
 await openAvailBackup();assert.ok((await p.locator('#state').textContent()).includes('révision 1 · 7 jour(s) déclaré(s) · 1 disponible(s)'));
 const availPass='phrase fictive disponibilites';
 await p.locator('#mode').selectOption('export');await p.locator('#pass').fill(availPass);assert.ok(await p.locator('#go').isDisabled());await p.locator('#repeat').fill(availPass);
 await p.getByRole('button',{name:'Préparer la sauvegarde chiffrée'}).click();await p.locator('#download').waitFor({timeout:30000});
 const [availDl]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);const availBlob=await readFile(await availDl.path());
 assert.equal(availDl.suggestedFilename(),'CycloCoach-disponibilites-PRIVE.ccavail');assert.equal(availBlob.subarray(0,8).toString(),'CCAI27B1');assert.deepEqual(await getAvailHead(),availOriginal);
 const availImport=async(secret=availPass)=>{await p.locator('#mode').selectOption('import');await p.locator('#file').setInputFiles({name:'fixture.ccavail',mimeType:'application/octet-stream',buffer:availBlob});await p.locator('#importPass').fill(secret);await p.getByRole('button',{name:'Vérifier le fichier'}).click()};
 await availImport();await p.getByText(/Copie déjà présente, aucune écriture/).waitFor({timeout:30000});assert.equal(await p.getByRole('button',{name:'Restaurer dans le registre vide'}).count(),0);assert.deepEqual(await getAvailHead(),availOriginal);
 // A different existing pilot must not be overwritten, even by an authenticated older backup.
 await p.goto(next+'coach-availability/index.html');await p.getByRole('button',{name:'Ouvrir mon calendrier de disponibilités'}).click();await p.getByText('R27A · DISPONIBILITES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 await p.getByRole('button',{name:'Modifier mes disponibilités'}).click();await p.locator('#week').selectOption('1');await p.locator('#choices input').nth(1).check();await p.getByRole('button',{name:'Enregistrer cette semaine'}).click();await p.getByText('R27A · DISPONIBILITES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});const availChanged=await getAvailHead();assert.equal(availChanged.revision,2);
 await openAvailBackup();await availImport();await p.getByText(/Registre différent déjà présent : écrasement refusé/).waitFor({timeout:30000});assert.equal(await p.getByRole('button',{name:'Restaurer dans le registre vide'}).count(),0);assert.deepEqual(await getAvailHead(),availChanged);
 // Simulate loss only of the disposable pilot; the four original copies are never modified.
 await deleteSyntheticAvail();assert.equal(await snapshot(),beforeFinal);await openAvailBackup();assert.ok((await p.locator('#state').textContent()).includes('Aucun registre pilote'));assert.equal(await snapshot(),beforeFinal);
 await availImport('mauvaise phrase fictive');await p.getByText('Fichier, source ou phrase secrète refusés. Aucun registre modifié.',{exact:true}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);
 await p.locator('#importPass').fill(availPass);await p.getByRole('button',{name:'Vérifier le fichier'}).click();await p.getByRole('button',{name:'Restaurer dans le registre vide'}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);
 await p.getByRole('button',{name:'Restaurer dans le registre vide'}).click();await p.getByText('R27B · SAUVEGARDE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.deepEqual(await getAvailHead(),availOriginal);
 await p.goto(next+'coach-availability/index.html');await p.getByRole('button',{name:'Ouvrir mon calendrier de disponibilités'}).click();await p.getByText('R27A · DISPONIBILITES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await p.locator('#weeks strong').filter({hasText:/^Disponible$/}).count(),1);assert.equal(await p.locator('#weeks strong').filter({hasText:/^Indisponible$/}).count(),6);
 assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('RESULT-UI R27B availability-only encrypted download, identical and occupied protected, wrong phrase refused, no database on read and review, explicit exact restore, reloaded calendar verified, no external requests');
 // R27C: genuine read-only projections, before and after the availability pilot is removed.
 const openPlanning=async()=>{await p.goto(next+'coach-planning-context/index.html');await p.getByRole('button',{name:'Ouvrir mon contexte de planification'}).click();await p.getByText('R27C · CONTEXTE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000})};
 const planningBefore=await snapshot();await openPlanning();assert.equal(await p.locator('#days article').count(),14);assert.equal(await p.locator('#days small').filter({hasText:/^Disponible — à réexaminer ce jour-là$/}).count(),1);assert.equal(await p.locator('#days small').filter({hasText:/^Indisponible déclaré$/}).count(),6);
 assert.ok((await p.locator('#basis').textContent()).includes('calendrier révision 1'));assert.equal(await snapshot(),planningBefore);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // R27D: real verified duration evidence, isolated practice groups and no example without context.
 const openDuration=async()=>{await p.goto(next+'coach-duration-evidence/index.html');await p.getByRole('button',{name:'Ouvrir mes références d’entraînement'}).click();await p.getByText('R27D · REFERENCES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000})};
 await openDuration();assert.equal(await p.locator('#groups article').count(),3);assert.equal(await p.getByText('Aucune durée de séance proposée à ce stade.',{exact:true}).count(),3);assert.ok((await p.locator('#window').textContent()).includes('42 jours'));assert.ok((await p.locator('#groups').textContent()).includes('Route'));assert.equal(await snapshot(),planningBefore);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // Dispose only the new synthetic pilot in this test context.
 await p.goto(next+'patch/seed.html');await p.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.deleteDatabase('cyclocoach-r27a-availability-pilot-v1');r.onsuccess=ok;r.onerror=r.onblocked=no}));assert.equal(await snapshot(),beforeFinal);
 await openPlanning();assert.ok((await p.locator('#basis').textContent()).includes('calendrier révision 0'));assert.equal(await p.locator('#days small').filter({hasText:/^Disponible — à réexaminer ce jour-là$/}).count(),0);assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);
 await openDuration();assert.equal(await p.locator('#groups article').count(),3);assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);
 // R27E: real read-only context and an explicitly separate simulated weather review.
 await p.goto(next+'coach-weather-context/index.html');await p.getByRole('button',{name:'Ouvrir mon contexte météo'}).click();await p.getByText('R27E · METEO-CONTEXTE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 assert.ok((await p.locator('#weather').textContent()).includes('Météo réelle non consultée'));const weatherCaution=await p.locator('#today').textContent();assert.ok((await p.locator('#routes').textContent()).includes('Vent de face'));assert.ok((await p.locator('#routes').textContent()).includes('Vent de dos'));
 await p.locator('#scenario').selectOption('missing');assert.equal(await p.getByText('Vent relatif indisponible',{exact:true}).count(),2);await p.locator('#scenario').selectOption('stale');assert.equal(await p.locator('#routes article').count(),0);
 await p.locator('#scenario').selectOption('danger');assert.equal(await p.getByText('Facteur défavorable simulé',{exact:true}).count(),2);await p.locator('#scenario').selectOption('excluded');assert.equal(await p.getByText('Parcours inadmissible — exclu',{exact:true}).count(),1);
 assert.equal(await p.locator('#today').textContent(),weatherCaution);assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // R27F: explicitly intercepted provider call; never an actual external request in CI.
 const {simulation:weatherFixture}=await import('../coach-weather-context/view.mjs');
 let weatherCalls=0,weatherFail=false;
 await ctx.route(/^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/,async r=>{
  weatherCalls++;const u=new URL(r.request().url());assert.equal(u.searchParams.get('latitude'),'48.00');assert.equal(u.searchParams.get('longitude'),'2.00');assert.equal(r.request().method(),'GET');assert.ok(!r.request().headers().cookie);assert.ok(!r.request().headers().referer);
  if(weatherFail)return r.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'fixture unavailable'});
  const data=weatherFixture(Date.now()).packet.cells[0].raw,t=data.hourly.time[0];data.hourly.time=[t-3600,t,t+3600,t+7200];for(const k of Object.keys(data.hourly).filter(k=>k!=='time'))data.hourly[k]=Array(4).fill(data.hourly[k][0]);
  return r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify(data)});
 });
 const openLiveWeather=async()=>{await p.goto(next+'coach-weather-live/index.html');await p.getByRole('button',{name:'Ouvrir la vérification météo'}).click();await p.getByText('R27F · LOCAL-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000})};
 await openLiveWeather();assert.equal(weatherCalls,0);const liveCaution=await p.locator('#today').textContent();await p.getByRole('button',{name:'Consulter la prévision de test'}).click();await p.getByText('R27F · METEO-REELLE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(weatherCalls,1);assert.ok((await p.locator('#routes').textContent()).includes('Vent de face'));assert.ok((await p.locator('#routes').textContent()).includes('Vent de dos'));assert.equal(await p.locator('#today').textContent(),liveCaution);
 await openLiveWeather();assert.equal(weatherCalls,1);assert.equal(await p.locator('#routes article').count(),0);weatherFail=true;await p.getByRole('button',{name:'Consulter la prévision de test'}).click();await p.getByText('R27F · METEO-INDISPONIBLE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(weatherCalls,2);assert.equal(await p.locator('#routes article').count(),0);assert.equal(await p.locator('#today').textContent(),liveCaution);assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // R27G: local GPX parsing and fixture preparation; separate intercepted consented provider test.
 let routeCalls=0;
 await ctx.route(/^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/,async r=>{
  routeCalls++;const u=new URL(r.request().url()),lat=Number(u.searchParams.get('latitude')),lon=Number(u.searchParams.get('longitude'));assert.equal(lat,48);assert.equal(lon,2);assert.equal(r.request().method(),'GET');assert.ok(!r.request().headers().cookie);assert.ok(!r.request().headers().referer);
  const data=weatherFixture(Date.now()).packet.cells[0].raw,t=data.hourly.time[0];data.hourly.time=[t-3600,t,t+3600,t+7200];for(const k of Object.keys(data.hourly).filter(k=>k!=='time'))data.hourly[k]=Array(4).fill(data.hourly[k][0]);
  return r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify(data)});
 });
 await p.goto(next+'coach-route-weather/index.html');await p.getByRole('button',{name:'Ouvrir la préparation météo du tracé'}).click();await p.getByText('R27G · PARCOURS-METEO-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(routeCalls,0);assert.ok((await p.locator('#plan').textContent()).includes('Fictif'));assert.ok((await p.locator('#cells').textContent()).includes('48.00,2.00'));
 const routeCaution=await p.locator('#context').textContent();await p.locator('#mode').selectOption('gpx');await p.locator('#file').setInputFiles({name:'invalid.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from('<!DOCTYPE gpx><gpx/>')});await p.getByText('GPX refusé ; aucun envoi.',{exact:true}).waitFor({timeout:30000});assert.equal(routeCalls,0);
 const validGpx='<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1"><trk><name>Test local</name><trkseg><trkpt lat="48" lon="2"/><trkpt lat="48.001" lon="2"/></trkseg></trk></gpx>';
 await p.locator('#file').setInputFiles({name:'local.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(validGpx)});await p.locator('#item option').first().waitFor({state:'attached',timeout:30000});assert.ok((await p.locator('#item').textContent()).includes('Test local'));assert.equal(routeCalls,0);
 await p.locator('#mode').selectOption('fixture');await p.getByText('R27G · PARCOURS-METEO-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});await p.getByRole('button',{name:'Consulter la météo des mailles affichées'}).click();await p.getByText('R27G · PREVISION-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(routeCalls,1);assert.equal(await p.locator('#context').textContent(),routeCaution);assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-route-choice/index.html');await p.getByRole('button',{name:'Vérifier le choix des parcours'}).click();await p.getByText('R27H · CHOIX-PARCOURS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await p.locator('#routes article').count(),3);assert.ok((await p.locator('#routes article').last().textContent()).includes('gravel'));assert.ok(!(await p.locator('#routes article').last().textContent()).includes('Rafales'));assert.ok((await p.locator('#sim').textContent()).includes('disponible'));const choiceCaution=await p.locator('#today').textContent();
 for(const mode of ['missing','stale','danger']){await p.locator('#scenario').selectOption(mode);await p.getByText('Comparaison suspendue', {exact:false}).waitFor();assert.equal(await p.locator('#today').textContent(),choiceCaution)}
 assert.equal(routeCalls,1);assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // R27H2: reproduce transient module loss and persistent module loss on separate workers.
 choiceModuleFailures=1;await p.goto(next+'coach-route-choice/r27h2.html');await p.getByRole('button',{name:'Vérifier le choix des parcours'}).click();await p.getByText('R27H2 · CHOIX-PARCOURS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(choiceModuleFailures,0);assert.equal(await snapshot(),beforeFinal);
 choiceModuleFailures=2;await p.reload();await p.getByRole('button',{name:'Vérifier le choix des parcours'}).click();await p.getByText('R27H2 · REVIEW-MODULES-DUREES-TYPE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(choiceModuleFailures,0);assert.ok(await p.locator('#view').isHidden());assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);
 await p.goto(next+'coach-route-fit/index.html');await p.getByRole('button',{name:'Vérifier les parcours et les objectifs'}).click();await p.getByText('R27I · OBJECTIFS-PARCOURS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await p.locator('#routes article').count(),2);assert.ok((await p.locator('#excluded').textContent()).includes('Dénivelé hors exemple'));assert.ok((await p.locator('#excluded').textContent()).includes('gravier exclue'));assert.ok((await p.locator('#references').textContent()).includes('observée'));assert.equal(await snapshot(),beforeFinal);
 await p.locator('#scenario').selectOption('danger');await p.getByText('Comparaison suspendue',{exact:false}).waitFor();assert.equal(await p.locator('#routes article').count(),2);assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-route-memory/index.html');await p.getByRole('button',{name:'Vérifier la mémoire des parcours'}).click();await p.getByText('R27J · MEMOIRE-PARCOURS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#inventory').textContent()).includes('sorties route'));assert.ok((await p.locator('#comparison').textContent()).includes('sorties antérieures'));const options=await p.locator('#ride option').count();assert.ok(options>=2);await p.locator('#ride').selectOption('1');await p.getByText('R27J · MEMOIRE-PARCOURS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-gpx-review/index.html');await p.getByRole('button',{name:'Vérifier le rapprochement GPX'}).click();await p.getByText('R27K · GPX-MEMOIRE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#details').textContent()).includes('Démonstration fictive'));await p.locator('#mode').selectOption('gpx');await p.locator('#file').setInputFiles({name:'invalid.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from('<!DOCTYPE gpx><gpx/>')});await p.getByText('R27K · TRACE-REVIEW · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 const gpxReview='<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>'+Array.from({length:25},(_,i)=>'<trkpt lat="'+(48+i*.0005)+'" lon="2"><ele>'+(100+i*2)+'</ele></trkpt>').join('')+'</trkseg></trk></gpx>';await p.locator('#file').setInputFiles({name:'local.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(gpxReview)});await p.getByText('R27K · GPX-LOCAL-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#details').textContent()).includes('GPX local'));assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-map-review/index.html');assert.ok(await p.getByRole('button',{name:'Vérifier le lot de cartes'}).isDisabled());await p.locator('#mode').selectOption('fixture');await p.getByRole('button',{name:'Vérifier le lot de cartes'}).click();await p.getByText('R27L · SIMULATION-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#summary').textContent()).includes('Lot fictif'));assert.ok((await p.locator('#loops').textContent()).includes('boucle(s) candidate(s)'));
 const {demoBundle}=await import('../coach-map-review/fixture.mjs');const cartFixture=await demoBundle(Date.now()-1000);await p.locator('#mode').selectOption('real');await p.locator('#file').setInputFiles({name:'fixture.zip',mimeType:'application/zip',buffer:Buffer.from(cartFixture)});await p.getByRole('button',{name:'Vérifier le lot de cartes'}).click();await p.getByText('R27L · LOT-INTEGRITE-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#summary').textContent()).includes('provenance non confirmée'));assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // R27M: real production store refuses synthetic ZIP, no DB creation on preview or read;
 // separate test-only database proves explicit save, reload, idempotence and corruption refusal.
 await p.goto(next+'coach-map-storage/index.html');await p.getByText('Aucune carte enregistrée.',{exact:false}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);
 await p.locator('#file').setInputFiles({name:'wrong.zip',mimeType:'application/zip',buffer:Buffer.from(cartFixture)});await p.getByRole('button',{name:'Vérifier le ZIP'}).click();await p.getByText('Ce fichier ne correspond pas',{exact:false}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);
 const storeTest=await p.evaluate(async()=>{
  const {testStore,DB}=await import('/coach-map-storage/storage.mjs'),{demoBundle}=await import('/coach-map-review/fixture.mjs');const now=Date.now(),raw=await demoBundle(now),blob=new Blob([raw]),hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(x=>x.toString(16).padStart(2,'0')).join(''),name='cyclocoach-r27m-test-browser';
  const store=testStore(name,hash,()=>now),exists=async n=>(await indexedDB.databases()).some(x=>x.name===n),refuse=async f=>{try{await f();return false}catch{return true}};
  const absent=(await store.readGraph()).status==='ABSENT'&&(await store.read()).status==='ABSENT'&&!await exists(name)&&!await exists(DB);
  const c=await store.prepare(blob),preview=!await exists(name)&&await refuse(()=>store.save(c))&&await refuse(()=>store.save({...c},{explicit:true}));const saved=await store.save(c,{explicit:true}),reopened=await testStore(name,hash,()=>now).read(),again=await store.save(c,{explicit:true});
  const projected=await store.readGraph(),{analyze}=await import('/coach-map-loops/view.mjs');const loopProof=projected.status==='VERIFIED'&&analyze(projected.graph,{minKm:.1}).directedCycles>0;
  const {diagnostic}=await import('/coach-map-departure/view.mjs');const departureProof=diagnostic(projected.graph,now,{minKm:.1,maxKm:10}).passed===true;
  const {diagnostic:roadDiagnostic}=await import('/coach-route-road-review/view.mjs');const roadProof=roadDiagnostic(projected.graph,{minKm:.1,maxKm:10}).passed===true;
  const {run:unifiedRun}=await import('/coach-route-unified-choice/view.mjs');const uv=unifiedRun(projected.graph,[],{basis:'DESCRIPTION',speedKmh:null,target:null,trainingPrescribed:false,activationAuthorized:false},{minKm:.1,maxKm:10});const unifiedProof=uv.generatedCount>0&&uv.rows.some(x=>x.roadCandidate)&&uv.trainingValidated===false;
  const db=await new Promise((ok,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>ok(r.result);r.onerror=no});
  const original=await new Promise((ok,no)=>{const t=db.transaction('map','readonly'),r=t.objectStore('map').get('candidate');t.oncomplete=()=>ok(r.result);t.onabort=no});
  const originalHash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await original.blob.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
  await new Promise((ok,no)=>{const t=db.transaction('map','readwrite');t.objectStore('map').put({...original,blob:new Blob([new Uint8Array(blob.size)])},'candidate');t.oncomplete=ok;t.onabort=no});db.close();
  const corrupt=await refuse(()=>store.read())&&await refuse(()=>store.readGraph())&&await refuse(()=>store.save(c,{explicit:true}));
  await new Promise((ok,no)=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=ok;r.onerror=no;r.onblocked=no});
  return {absent,preview,loopProof,departureProof,roadProof,unifiedProof,saved:saved.status==='VERIFIED',reopened:reopened.status==='VERIFIED',again:again.alreadyPresent,exact:hash===originalHash,corrupt,productionAbsent:!await exists(DB)}
 });
 assert.ok(Object.values(storeTest).every(Boolean));assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-altitude-evidence/index.html');await p.getByRole('button',{name:'Vérifier les références de pente'}).click();await p.getByText('R27N · ALTITUDES-OK · CARTE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-map-loops/index.html');await p.getByRole('button',{name:'Vérifier les boucles réelles'}).click();await p.getByText('R27O · CARTE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-map-departure/index.html');await p.getByRole('button',{name:'Vérifier le départ cartographique'}).click();await p.getByText('R27P · CARTE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.locator('#mode').selectOption('manual');await p.locator('#lat').fill('incorrect');await p.getByRole('button',{name:'Tester ce départ'}).click();await p.getByText('Saisis des coordonnées décimales valides.',{exact:true}).waitFor();await p.locator('#lat').fill('48,1');await p.locator('#lon').fill('2,1');await p.getByRole('button',{name:'Tester ce départ'}).click();await p.getByText('R27P · CARTE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);
 await p.goto(next+'coach-map-departure-r27p2/index.html');await p.getByRole('button',{name:'Vérifier le départ cartographique'}).click();await p.getByText('R27P2 · CARTE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 departureFixture='positive';await p.reload();await p.getByRole('button',{name:'Vérifier le départ cartographique'}).click();await p.getByText('R27P2 · DEPART-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok(await p.getByText('Point réel de contrôle : boucle fermée',{exact:false}).isVisible());assert.ok(await p.getByText('D+ inconnu',{exact:false}).isVisible());
 departureFixture='empty';await p.reload();await p.getByRole('button',{name:'Vérifier le départ cartographique'}).click();await p.getByText('R27P2 · REVIEW-CONTROLE-ABSENT · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});departureFixture=null;assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-gpx-choice-r27q/index.html');await p.getByRole('button',{name:'Vérifier le choix de GPX'}).click();await p.getByText('R27Q · GPX-CHOIX-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#selection').textContent()).includes('Adapte-fictif.gpx'));assert.equal(await p.locator('#routes article').count(),3);assert.equal(await snapshot(),beforeFinal);
 const makeFile=(name,body)=>({name,mimeType:'application/gpx+xml',buffer:Buffer.from(body)});
 const otherGpx=gpxReview.replace(/lon="2"/g,'lon="2.01"');
 await p.locator('#file').setInputFiles([makeFile('proposition-A.gpx',gpxReview),makeFile('proposition-B.gpx',otherGpx),makeFile('copie.gpx',gpxReview),makeFile('invalide.gpx','<!DOCTYPE gpx><gpx/>')]);await p.getByRole('button',{name:'Comparer mes GPX'}).click();await p.getByText('R27Q · GPX-COMPARAISON-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await p.locator('#routes article').count(),2);assert.ok((await p.locator('#refused').textContent()).includes('doublon exact'));assert.ok((await p.locator('#refused').textContent()).includes('GPX invalide'));assert.ok((await p.locator('#heading').textContent()).includes('Tes GPX'));assert.equal(await snapshot(),beforeFinal);
 await p.locator('#file').setInputFiles(makeFile('invalide-seul.gpx','<bad/>'));await p.getByRole('button',{name:'Comparer mes GPX'}).click();await p.getByText('R27Q · GPX-REFUSES · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-route-road-review/index.html');await p.getByRole('button',{name:'Vérifier les routes des parcours'}).click();await p.getByText('R27R · CARTE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 roadFixture=true;await p.reload();await p.getByRole('button',{name:'Vérifier les routes des parcours'}).click();await p.getByText('R27R · ROUTES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await p.locator('#routes article').count(),2);assert.ok((await p.locator('#routes').textContent()).includes('Correspondance continue possible'));
 await p.locator('#file').setInputFiles([makeFile('proposition-A.gpx',gpxReview),makeFile('proposition-B.gpx',otherGpx)]);await p.getByRole('button',{name:'Vérifier les routes de mes GPX'}).click();await p.getByText('R27R · GPX-ROUTES-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.equal(await p.locator('#routes article').count(),2);assert.ok((await p.locator('#summary').textContent()).includes('1 / 2'));roadFixture=false;assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-route-unified-choice/index.html');await p.getByRole('button',{name:'Vérifier le choix commun'}).click();await p.getByText('R27S · CARTE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 unifiedFixture=true;await p.reload();await p.getByRole('button',{name:'Vérifier le choix commun'}).click();await p.getByText('R27S · CHOIX-COMMUN-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#simulation').textContent()).includes('GPX adapté'));assert.ok((await p.locator('#routes').textContent()).includes('Généré localement'));
 await p.locator('#file').setInputFiles([makeFile('proposition-A.gpx',gpxReview),makeFile('proposition-B.gpx',otherGpx)]);await p.getByRole('button',{name:'Comparer mes GPX aux boucles'}).click();await p.getByText('R27S · GPX-COMMUN-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#departure').textContent()).includes('2 GPX'));assert.ok((await p.locator('#routes').textContent()).includes('GPX importé'));assert.ok((await p.locator('#routes').textContent()).includes('Généré localement'));unifiedFixture=false;assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-training-terrain/index.html');await p.getByRole('button',{name:'Vérifier les objectifs sportifs'}).click();await p.getByText('R27T · CARTE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 terrainFixture=true;await p.reload();await p.getByRole('button',{name:'Vérifier les objectifs sportifs'}).click();await p.getByText('R27T · OBJECTIFS-SPORTIFS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#simulation').textContent()).includes('trace en montée'));assert.ok((await p.locator('#terrain').textContent()).includes('journées distinctes'));assert.ok((await p.locator('#routes').textContent()).includes('Généré localement'));
 await p.locator('#file').setInputFiles(makeFile('proposition-A.gpx',gpxReview));await p.getByRole('button',{name:'Comparer mes GPX à l’objectif'}).click();await p.getByText('R27T · GPX-OBJECTIFS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#routes').textContent()).includes('GPX importé'));terrainFixture=false;assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-route-forecast/index.html');await p.getByRole('button',{name:'Vérifier la préparation météo des parcours'}).click();await p.getByText('R27U · CARTE-ABSENTE · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});
 terrainFixture=true;await p.reload();await p.getByRole('button',{name:'Vérifier la préparation météo des parcours'}).click();await p.getByText('R27U · METEO-PARCOURS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok(await p.locator('#forecast').isVisible());assert.ok((await p.locator('#simulation').textContent()).includes('deux plans directionnels distincts'));assert.ok((await p.locator('#weatherInfo').textContent()).includes('Aucun')||(await p.locator('#weatherInfo').textContent()).includes('préparé'));
 await p.locator('#file').setInputFiles(makeFile('proposition-A.gpx',gpxReview));await p.getByRole('button',{name:'Comparer mes GPX et préparer la météo'}).click();await p.getByText('R27U · GPX-METEO-PARCOURS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok((await p.locator('#routes').textContent()).includes('GPX importé'));terrainFixture=false;assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(next+'coach-route-forecast/prepare.html');terrainFixture=true;await p.reload();await p.getByRole('button',{name:'Comparer et préparer un parcours'}).click();await p.getByText('R28C · METEO-PARCOURS-OK · NON-ACTIVE',{exact:true}).waitFor({timeout:30000});assert.ok(await p.getByRole('button',{name:'Préparer ce parcours hors connexion'}).count()>0);terrainFixture=false;assert.equal(await snapshot(),beforeFinal);assert.equal(outside,0);assert.equal(routeCalls,1);
 const longGpx=await p.evaluate(async()=>{
  const {forward,inverse}=await import('/coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs'),{parseGPX,summary}=await import('/coach-route-weather/legacy/gpx.mjs'),{makePackage,verifyPackage,sha}=await import('/coach-route-forecast/session/package.mjs'),{KNOWN_ARCHIVE}=await import('/coach-map-review/view.mjs'),{buildIndex}=await import('/coach-route-road-review/view.mjs'),{matchLong}=await import('/coach-route-forecast/long-distance/road-match-v2.mjs');
  const centre=forward(48.5,2),radius=150000/(2*Math.PI),n=1500,nodes=new Map(),edges=[],points=[];
  for(let i=0;i<=n;i++){const t=i/n*2*Math.PI,point={...inverse(centre[0]+radius*Math.cos(t),centre[1]+radius*Math.sin(t)),ele:null};nodes.set(i+1,point);if(i)edges.push({from:i,to:i+1,wayId:1});points.push(point)}
  const dense=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];for(let j=0;j<35;j++){const f=j/35;dense.push({lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f,ele:null})}}dense.push(points.at(-1));
  const xml='<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>'+dense.map(x=>'<trkpt lat="'+x.lat+'" lon="'+x.lon+'"/>').join('')+'</trkseg></trk></gpx>',bytes=new TextEncoder().encode(xml),blob=new Blob([bytes],{type:'application/gpx+xml'}),digest=await sha(bytes),trace=parseGPX(bytes).items[0],cacheRevision='cyclocoach-session-r27w-v1-1234567890abcdef';
  const record=await makePackage({item:trace,source:'imported',original:blob,originalDigest:digest,traceIndex:0,cacheRevision,mapDigest:KNOWN_ARCHIVE}),verified=await verifyPackage(record,cacheRevision),road=matchLong(buildIndex({nodes,edges,routingAuthorized:false,routeGuidanceActive:false}),verified.trace);
  return {km:summary(trace).distanceMetres/1000,points:dense.length,originalPreserved:await sha(await verified.original.arrayBuffer())===digest,continuous:road.continuous,activation:road.activationAuthorized};
 });assert.ok(Math.abs(longGpx.km-150)<1&&longGpx.points>50000&&longGpx.originalPreserved&&longGpx.continuous&&longGpx.activation===false);console.log('RESULT-UI R28F dense fictitious 150 km GPX original preserved, local streaming continuity, no activation');
 const journey=await p.evaluate(async()=>{
  const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{partition}=await import('/coach-route-forecast/long-distance/stages-v1.mjs');
  const dbName='cyclocoach-long-journeys-v1-fixture-source',store=journeyStore({dbName}),pts=Array.from({length:12},(_,i)=>({lat:49+i*0.0001,lon:0.1,ele:null,segmentStart:i===0}));
  const xml='<gpx><trk><trkseg>'+pts.map(x=>'<trkpt lat="'+x.lat+'" lon="'+x.lon+'"/>').join('')+'</trkseg></trk></gpx>',blob=new Blob([xml]),{id,meta}=await store.begin(blob,{selection:'track-0',explicit:true}),stages=[];
  for await(const st of partition(pts,{originalDigest:meta.originalDigest,maxPoints:4}))stages.push(st);
  const check=(v)=>{if(!v)throw Error('R28G CHECK')},reject=async fn=>{let failed=false;try{await fn()}catch{failed=true}check(failed)};
  await reject(()=>store.append(id,stages[1],{explicit:true}));await store.append(id,stages[0],{explicit:true});
  const resumed=journeyStore({dbName});check((await resumed.meta(id)).stageCount===1);await reject(()=>resumed.saveProgress(id,0,1,{explicit:true}));
  for(const st of stages.slice(1))await resumed.append(id,st,{explicit:true});await resumed.append(id,stages[0],{explicit:true});
  const complete=await resumed.finish(id,{explicit:true,endOfInput:true});check(complete.stageCount===stages.length&&complete.sourceDecodingProven===false);
  await resumed.saveProgress(id,0,2,{explicit:true});await resumed.saveProgress(id,1,5,{explicit:true,expectedRevision:1});await reject(()=>resumed.saveProgress(id,1,5,{explicit:true,expectedRevision:1}));
  const copy=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-restore'}),restored=await copy.restoreSnapshot(resumed.snapshot(id),{explicit:true});
  check(restored.id===id&&restored.tailDigest===complete.tailDigest&&await (await copy.original(id)).text()===xml);
  const progress=await copy.readProgress(id);check(progress.revision===2&&progress.token.ordinal===5&&progress.token.requiresPositionReconfirmation&&!progress.navigationAuthorized);
  const partial=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-partial'});async function* cut(){let n=0;for await(const r of resumed.snapshot(id)){yield r;if(++n===2)return}}
  await reject(()=>partial.restoreSnapshot(cut(),{explicit:true}));check((await partial.meta(id)).status==='building'&&await partial.readProgress(id)===null);
  return {id,digest:complete.originalDigest};
 });
 await p.reload();
 assert.ok(await p.evaluate(async({id,digest})=>{const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),s=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-source'}),m=await s.audit(id),progress=await s.readProgress(id);return m.originalDigest===digest&&progress.revision===2&&progress.token.ordinal===5&&progress.token.requiresPositionReconfirmation&&!progress.activationAuthorized},journey));
 console.log('RESULT-UI R28G staged original and checkpoint persisted across reload, isolated restore, incomplete snapshot stays inactive');
 const streamed=await p.evaluate(async()=>{
  const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{importJourney,verifySource}=await import('/coach-route-forecast/long-distance/import-v1.mjs'),{partition}=await import('/coach-route-forecast/long-distance/stages-v1.mjs');
  const dbName='cyclocoach-long-journeys-v1-fixture-stream',store=journeyStore({dbName}),check=v=>{if(!v)throw Error('R28H CHECK')},reject=async fn=>{let failed=false;try{await fn()}catch{failed=true}check(failed)};
  const segment='<trkseg><trkpt lat="49" lon="0"/><trkpt lat="49.001" lon="0"/></trkseg>',xml='<gpx><trk>'+segment+segment+'</trk></gpx>',blob=new Blob([xml]);
  const existing=await store.begin(blob,{selection:'track-0',explicit:true});const {readGPXEvents}=await import('/coach-route-forecast/long-distance/gpx-stream-v1.mjs');
  for await(const st of partition(readGPXEvents(blob,{selection:'track-0'}),{originalDigest:existing.meta.originalDigest,maxPoints:20000})){await store.append(existing.id,st,{explicit:true});break}
  check((await store.meta(existing.id)).status==='building'&&(await store.meta(existing.id)).stageCount===1);
  const completed=await importJourney(store,blob,{selection:'track-0',explicit:true});check(completed.meta.status==='stored'&&completed.proof.stageCount===2&&completed.proof.pointCount===4&&completed.proof.sourceDecodingProven&&!completed.navigationAuthorized);
  const copy=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-stream-copy'});await copy.restoreSnapshot(store.snapshot(existing.id),{explicit:true});check((await verifySource(copy,existing.id)).sourceDecodingProven);
  const broken=new Blob([xml.slice(0,-6)+'<']);const partial=await store.begin(broken,{selection:'track-0',explicit:true});await reject(()=>importJourney(store,broken,{selection:'track-0',explicit:true}));check((await store.meta(partial.id)).status==='building'&&(await store.meta(partial.id)).stageCount===1);
  const dishonest=new Blob([xml.replace('49.001','49.002')]);const bad=await store.begin(dishonest,{selection:'track-0',explicit:true});const pts=[{lat:48,lon:0,ele:null,segmentStart:true},{lat:48.001,lon:0,ele:null,segmentStart:false}];for await(const st of partition(pts,{originalDigest:bad.meta.originalDigest,maxPoints:20000}))await store.append(bad.id,st,{explicit:true});
  await reject(()=>importJourney(store,dishonest,{selection:'track-0',explicit:true}));check((await store.meta(bad.id)).status==='building');
  return {id:existing.id,digest:completed.proof.originalDigest}
 });
 await p.reload();assert.ok(await p.evaluate(async({id,digest})=>{const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{verifySource}=await import('/coach-route-forecast/long-distance/import-v1.mjs');const proof=await verifySource(journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-stream'}),id);return proof.originalDigest===digest&&proof.sourceDecodingProven&&!proof.activationAuthorized},streamed));
 console.log('RESULT-UI R28H streaming selected original replay, incomplete malformed tail, divergence refusal, isolated copy and reloaded proof');
 const zoneReview=await p.evaluate(async({id})=>{
  const {journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{windowsFromJourney,reviewWindows}=await import('/coach-route-forecast/long-distance/zone-windows-v1.mjs'),{sealPack}=await import('/coach-route-choice/legacy/package.mjs'),{PROFILE}=await import('/coach-route-choice/legacy/policy.mjs');
  const body={schema:'cyclocoach-map-pack-v1',profile:PROFILE,id:'zone-fixture',dataset:'fixture',snapshot:'2026-12-01T00:00:00Z',source:'fictional',bbox:[48.9,-0.1,49.1,0.1],elements:[{type:'node',id:1,lat:49,lon:0,tags:{}},{type:'node',id:2,lat:49.001,lon:0,tags:{}},{type:'way',id:3,nodes:[1,2],tags:{highway:'residential',surface:'asphalt'}}],elevations:[]},raw=await sealPack(body);
  const out=[],store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-stream'});
  for await(const r of reviewWindows(windowsFromJourney(store,id,{marginM:100}),async function*(w){if(w.index===0)yield raw}))out.push({status:r.status,seam:r.seam.status,ready:r.offlineGuidanceReady});
  return out
 },streamed);
 assert.deepEqual(zoneReview,[{status:'EMPRISE-COUVERTE',seam:'DEPART',ready:false},{status:'CARTE-ABSENTE',seam:'RUPTURE-EXPLICITE',ready:false}]);
 console.log('RESULT-UI R28I reloaded verified journey window review, local pack proof, missing next map and explicit break inactive');
 const catalogReview=await p.evaluate(async({id})=>{
  const {mapCatalog,revisionKey}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{installArchive}=await import('/coach-route-forecast/long-distance/map-archive-v1.mjs'),{fixtureBundle}=await import('/coach-map-review/legacy/banc-r19g-import-catalogue/fixtures.mjs'),{sealPack}=await import('/coach-route-choice/legacy/package.mjs'),{PROFILE}=await import('/coach-route-choice/legacy/policy.mjs');
  const dbName='cyclocoach-map-catalog-v1-fixture-browser',catalog=mapCatalog({dbName}),check=v=>{if(!v)throw Error('R28J CHECK')},reject=async fn=>{let failed=false;try{await fn()}catch{failed=true}check(failed)};
  const body={schema:'cyclocoach-map-pack-v1',profile:PROFILE,id:'a-local',dataset:'fixture',snapshot:'2026-12-01T00:00:00Z',source:'fictional',bbox:[48.9,-0.1,49.1,0.1],elements:[{type:'node',id:1,lat:49,lon:0,tags:{}},{type:'node',id:2,lat:49.001,lon:0,tags:{}},{type:'way',id:3,nodes:[1,2],tags:{highway:'residential',surface:'asphalt'}}],elevations:[]};
  const revision=await revisionKey(body);check(await catalog.state(revision)===null);check(!(await indexedDB.databases()).some(x=>x.name===dbName));
  const install=async b=>{const raw=await sealPack(b);return catalog.install(raw,{explicit:true,expectedSha:JSON.parse(raw).sha256})};
  const a=await install(body);check(a.state.packCount===1&&!a.alreadyPresent);check((await install(body)).alreadyPresent);
  await reject(()=>install({...body,bbox:[48.8,-0.1,49.1,0.1]}));check((await catalog.state(revision)).packCount===1);
  const old=await catalog.provider(revision);await install({...body,id:'b-remote',bbox:[45,1,46,2]});
  await reject(async()=>{for await(const raw of old.forWindow({bbox:body.bbox})){}});
  for(let i=0;i<64;i++)await install({...body,id:'remote-'+String(i).padStart(3,'0'),bbox:[45,1,46,2]});
  check((await catalog.state(revision)).packCount===66);
  const newVersion=await install({...body,snapshot:'2026-12-02T00:00:00Z'});check(newVersion.revision!==revision&&(await catalog.state(revision)).packCount===66);
  const archive=await fixtureBundle(),blob=new Blob([archive]),archiveSha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',archive))].map(x=>x.toString(16).padStart(2,'0')).join('');const archiveResult=await installArchive(catalog,blob,{expectedArchiveSha:archiveSha,explicit:true});check(archiveResult.installed===2&&archiveResult.archiveInstallationCompleted);check((await installArchive(catalog,blob,{expectedArchiveSha:archiveSha,explicit:true})).reused===2);
  return {revision,id,dbName}
 },streamed);
 await p.reload();
 await p.evaluate(async({revision,id,dbName})=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{windowsFromJourney,reviewWindows}=await import('/coach-route-forecast/long-distance/zone-windows-v1.mjs');
  globalThis.r28jOffline=async()=>{const catalog=mapCatalog({dbName}),pinned=await catalog.provider(revision),result=[];for await(const r of reviewWindows(windowsFromJourney(journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-stream'}),id,{marginM:100}),pinned.forWindow))result.push({status:r.status,packs:r.packs.length,ready:r.offlineGuidanceReady});return {count:pinned.state.packCount,result}};
 },catalogReview);
 await ctx.setOffline(true);try{const result=await p.evaluate(()=>globalThis.r28jOffline());assert.equal(result.count,66);assert.deepEqual(result.result,[{status:'EMPRISE-COUVERTE',packs:1,ready:false},{status:'EMPRISE-COUVERTE',packs:1,ready:false}])}finally{await ctx.setOffline(false)}
 await p.evaluate(async({revision,dbName})=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs');
  await new Promise((ok,no)=>{const r=indexedDB.open(dbName,1);r.onerror=no;r.onsuccess=()=>{const d=r.result,t=d.transaction('payloads','readwrite');t.objectStore('payloads').put('corrupt',[revision,'a-local']);t.oncomplete=()=>{d.close();ok()};t.onerror=no}});
  let refused=false;try{await mapCatalog({dbName}).readPack(revision,'a-local')}catch{refused=true}if(!refused)throw Error('R28J CORRUPTION');
 },catalogReview);
 console.log('RESULT-UI R28J isolated durable local catalog, 66 packs paged, exact version pin, replay/conflict, old ZIP, offline reread and corruption refusal');
 const pairFixture=await p.evaluate(async()=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{importJourney}=await import('/coach-route-forecast/long-distance/import-v1.mjs'),{pairFromJourney}=await import('/coach-route-forecast/long-distance/zone-rejoin-v1.mjs'),{sealPack}=await import('/coach-route-choice/legacy/package.mjs'),{PROFILE}=await import('/coach-route-choice/legacy/policy.mjs');
  const points=Array.from({length:11},(_,i)=>({lat:49,lon:.001*(i+1)})),xml='<gpx><trk><trkseg>'+points.map(p=>'<trkpt lat="'+p.lat+'" lon="'+p.lon+'"/>').join('')+'</trkseg></trk></gpx>';
  const journeys=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-rejoin'}),complete=await importJourney(journeys,new Blob([xml]),{selection:'track-0',explicit:true}),id=complete.meta.id,windows=await pairFromJourney(journeys,id,0,{targetM:350,marginM:200});
  const catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-rejoin'}),elements=[...points.map((p,i)=>({type:'node',id:i+1,...p,tags:{}})),{type:'way',id:100,nodes:points.map((_,i)=>i+1),tags:{highway:'residential',surface:'asphalt',oneway:'yes'}}];let revision;
  for(const w of windows){const raw=await sealPack({schema:'cyclocoach-map-pack-v1',profile:PROFILE,id:'rejoin-'+w.index,dataset:'fixture',snapshot:'2026-12-01T00:00:00Z',source:'fictional',bbox:w.bbox,elements,elevations:[]});revision=(await catalog.install(raw,{explicit:true,expectedSha:JSON.parse(raw).sha256})).revision}
  return {id,revision}
 });
 await p.reload();
 await p.evaluate(async({id,revision})=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{pairFromJourney,preparePair,rejoinPair}=await import('/coach-route-forecast/long-distance/zone-rejoin-v1.mjs');
  globalThis.r28kOffline=async()=>{const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-rejoin'}),catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-rejoin'}),pair=await pairFromJourney(store,id,0,{targetM:350,marginM:200}),cap=await preparePair(...pair,await catalog.provider(revision));const r=rejoinPair(cap,{incomingEdge:{from:1,to:2,wayId:100},currentOrdinal:1,targets:[{ordinal:7,outgoingEdge:{from:8,to:9,wayId:100}}]});return {reason:r.reason,transitions:r.route?.edges.filter(e=>e.transition).length,ordinal:r.route?.rejoinOrdinal,active:r.navigationAuthorized,packs:cap.packCount}};
 },pairFixture);
 await ctx.setOffline(true);try{const result=await p.evaluate(()=>globalThis.r28kOffline());assert.deepEqual(result,{reason:'RACCORDEMENT-CANDIDAT',transitions:1,ordinal:7,active:false,packs:2})}finally{await ctx.setOffline(false)}
 console.log('RESULT-UI R28K local original, adjacent windows, immutable two-pack catalog reloaded, offline directed seam candidate with no activation');
 await p.evaluate(async({id,revision})=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{pairFromJourney,preparePair}=await import('/coach-route-forecast/long-distance/zone-rejoin-v1.mjs'),{createPairObserver}=await import('/coach-route-forecast/long-distance/zone-observation-v1.mjs');
  globalThis.r28lOffline=async()=>{const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-rejoin'}),catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-rejoin'}),pair=await pairFromJourney(store,id,0,{targetM:350,marginM:200}),cap=await preparePair(...pair,await catalog.provider(revision)),o=await createPairObserver(cap,store,id,{anchorOrdinal:0});let t=1000,r;
   const feed=(lon,accuracy=3)=>{const x=o.observe({lat:49,lon,accuracy,timestamp:t},t);t+=2000;return x};for(let i=0;i<10;i++)r=feed(.001+i*.0002);
   const loss=feed(.003,50),after=feed(.0032);return {mode:r.mode,ordinal:r.state.confirmedOrdinal,active:r.navigationAuthorized,loss:loss.mode,after:after.mode,proposal:after.candidate??null}
  };
 },pairFixture);
 await ctx.setOffline(true);try{const r=await p.evaluate(()=>globalThis.r28lOffline());assert.equal(r.mode,'SUR-TRACE');assert.ok(r.ordinal>=1);assert.equal(r.active,false);assert.equal(r.loss,'GPS-INDISPONIBLE');assert.equal(r.proposal,null)}finally{await ctx.setOffline(false)}
 console.log('RESULT-UI R28L passive synthetic GPS on reloaded real IndexedDB pair offline, precision loss revokes candidate');
 const sessionFixture=await p.evaluate(async()=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{importJourney}=await import('/coach-route-forecast/long-distance/import-v1.mjs'),{sealPack}=await import('/coach-route-choice/legacy/package.mjs'),{PROFILE}=await import('/coach-route-choice/legacy/policy.mjs');
  const points=Array.from({length:41},(_,i)=>({lat:49,lon:.001*(i+1)})),xml='<gpx><trk><trkseg>'+points.map(p=>'<trkpt lat="'+p.lat+'" lon="'+p.lon+'"/>').join('')+'</trkseg></trk></gpx>';
  const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-session'}),id=(await importJourney(store,new Blob([xml]),{selection:'track-0',explicit:true})).meta.id,catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-session'});
  const raw=await sealPack({schema:'cyclocoach-map-pack-v1',profile:PROFILE,id:'session-map',dataset:'fixture',snapshot:'2026-12-01T00:00:00Z',source:'fictional',bbox:[48.9,-.05,49.1,.1],elements:[...points.map((p,i)=>({type:'node',id:i+1,...p,tags:{}})),{type:'way',id:100,nodes:points.map((_,i)=>i+1),tags:{highway:'residential',surface:'asphalt',oneway:'yes'}}],elevations:[]}),revision=(await catalog.install(raw,{explicit:true,expectedSha:JSON.parse(raw).sha256})).revision;
  return {id,revision,raw}
 });
 await p.evaluate(async({id,revision})=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{sessionBindings}=await import('/coach-route-forecast/long-distance/zone-session-binding-v1.mjs'),{openLongSession}=await import('/coach-route-forecast/long-distance/zone-session-v1.mjs');
  globalThis.r28mRun=async()=>{const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-session'}),catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-session'}),bindings=sessionBindings({dbName:'cyclocoach-long-session-v1-fixture-session'}),o=await openLongSession({store,id,catalog,bindings,mapRevision:revision,targetM:350,marginM:200,explicit:true});let t=1000,transitions=0,review=null;
   for(let i=0;i<100;i++){const r=await o.observe({lat:49,lon:.001+i*.0002,accuracy:3,timestamp:t},t);t+=2000;if(r.mode==='PAIRE-SUIVANTE-A-RECONFIRMER')transitions++;if(r.mode.startsWith('REVIEW')){review=r;break}}
   const pause=await o.pause(t),saved=await store.readProgress(id);return {transitions,review,mode:pause.mode,ordinal:saved?.token.ordinal,revision:saved?.revision,active:pause.navigationAuthorized}
  };
 },sessionFixture);
 await ctx.setOffline(true);try{const r=await p.evaluate(()=>globalThis.r28mRun());assert.equal(r.review,null);assert.ok(r.transitions>=4&&r.ordinal>=18&&r.revision>=4);assert.equal(r.mode,'SESSION-PAUSE');assert.equal(r.active,false)}finally{await ctx.setOffline(false)}
 await p.reload();
 await p.evaluate(async({id,revision})=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{sessionBindings}=await import('/coach-route-forecast/long-distance/zone-session-binding-v1.mjs'),{openLongSession}=await import('/coach-route-forecast/long-distance/zone-session-v1.mjs');
  globalThis.r28mResume=async()=>{const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-session'}),catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-session'}),bindings=sessionBindings({dbName:'cyclocoach-long-session-v1-fixture-session'}),saved=await store.readProgress(id),args={store,id,catalog,bindings,mapRevision:revision,targetM:350,marginM:200,explicit:true},o=await openLongSession(args),initial=o.state;let t=1000,r;
   const lon=.001*(saved.token.ordinal+1);for(let i=0;i<8;i++){r=await o.observe({lat:49,lon:lon+i*.0002,accuracy:3,timestamp:t},t);t+=2000}
   const pause=await o.pause(t),after=await store.readProgress(id);let mismatch=false;try{await openLongSession({...args,targetM:400})}catch{mismatch=true}
   return {initial,mode:r.mode,after:after.token.ordinal,before:saved.token.ordinal,mismatch,active:pause.navigationAuthorized}
  };
 },sessionFixture);
 await ctx.setOffline(true);try{const r=await p.evaluate(()=>globalThis.r28mResume());assert.ok(r.initial.requiresPositionReconfirmation&&r.initial.checkpointOrdinal===r.before&&r.after>r.before&&r.mismatch&&!r.active)}finally{await ctx.setOffline(false)}
 const missingSession=await p.evaluate(async({id,revision})=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{sessionBindings}=await import('/coach-route-forecast/long-distance/zone-session-binding-v1.mjs'),{openLongSession}=await import('/coach-route-forecast/long-distance/zone-session-v1.mjs');
  const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-rejoin'}),catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-rejoin'}),bindings=sessionBindings({dbName:'cyclocoach-long-session-v1-fixture-missing'}),o=await openLongSession({store,id,catalog,bindings,mapRevision:revision,targetM:350,marginM:200,explicit:true});let t=1000,r;
  for(let i=0;i<35;i++){r=await o.observe({lat:49,lon:.001+i*.0002,accuracy:3,timestamp:t},t);t+=2000;if(r.mode==='REVIEW-SESSION')break}
  const saved=await store.readProgress(id);await o.pause(t);return {mode:r.mode,reason:r.reason,ordinal:saved?.token.ordinal,active:r.navigationAuthorized}
 },pairFixture);
 assert.equal(missingSession.mode,'REVIEW-SESSION');assert.equal(missingSession.reason,'ZONE-NON-COUVERTE');assert.ok(missingSession.ordinal>=4&&!missingSession.active);
 console.log('RESULT-UI R28M repeated passive pair handoff, checkpoint before transition, persisted preparation identity, offline reload and reconfirmation, missing next map stops');
 const breakFixture=await p.evaluate(async()=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{importJourney}=await import('/coach-route-forecast/long-distance/import-v1.mjs'),{sealPack}=await import('/coach-route-choice/legacy/package.mjs'),{PROFILE}=await import('/coach-route-choice/legacy/policy.mjs');
  const points=[...Array.from({length:6},(_,i)=>({lat:49,lon:.001*(i+1)})),...Array.from({length:6},(_,i)=>({lat:49,lon:.02+.001*i}))],segment=ps=>'<trkseg>'+ps.map(p=>'<trkpt lat="'+p.lat+'" lon="'+p.lon+'"/>').join('')+'</trkseg>',xml='<gpx><trk>'+segment(points.slice(0,6))+segment(points.slice(6))+'</trk></gpx>';
  const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-break'}),id=(await importJourney(store,new Blob([xml]),{selection:'track-0',explicit:true})).meta.id,catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-break'});
  const raw=await sealPack({schema:'cyclocoach-map-pack-v1',profile:PROFILE,id:'break-map',dataset:'fixture',snapshot:'2026-12-01T00:00:00Z',source:'fictional',bbox:[48.9,-.05,49.1,.1],elements:[...points.map((p,i)=>({type:'node',id:i+1,...p,tags:{}})),{type:'way',id:100,nodes:[1,2,3,4,5,6],tags:{highway:'residential',surface:'asphalt',oneway:'yes'}},{type:'way',id:101,nodes:[7,8,9,10,11,12],tags:{highway:'residential',surface:'asphalt',oneway:'yes'}}],elevations:[]}),revision=(await catalog.install(raw,{explicit:true,expectedSha:JSON.parse(raw).sha256})).revision;
  return {id,revision}
 });
 await p.evaluate(async({id,revision})=>{
  const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{sessionBindings}=await import('/coach-route-forecast/long-distance/zone-session-binding-v1.mjs'),{openLongSession}=await import('/coach-route-forecast/long-distance/zone-session-v1.mjs');
  globalThis.r28nRun=async()=>{const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-break'}),catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-break'}),bindings=sessionBindings({dbName:'cyclocoach-long-session-v1-fixture-break'}),args={store,id,catalog,bindings,mapRevision:revision,targetM:12000,marginM:200,explicit:true},o=await openLongSession(args);let t=1000,r;
   const feed=async(o,lon)=>{const x=await o.observe({lat:49,lon,accuracy:3,timestamp:t},t);t+=2000;return x};
   for(let i=0;i<10;i++)r=await feed(o,.001+i*.0002);let early=false;try{await openLongSession({...args,resumeExplicitBreak:true})}catch{early=true}
   for(let i=10;i<=26;i++)r=await feed(o,.001+i*.0002);const end=r.mode;await o.pause(t);const saved=await store.readProgress(id);
   const ordinary=await openLongSession(args);const ordinaryWindow=ordinary.state.firstWindow;await ordinary.pause(t);
   const next=await openLongSession({...args,resumeExplicitBreak:true}),pending=next.state.pendingExplicitBreak;for(let i=0;i<4;i++)r=await feed(next,.006+i*.0002);const during=await store.readProgress(id);
   // Restart after the deliberately wrong fix sequence, then move inside the actual next segment.
   await next.pause(t);const resume=await openLongSession({...args,resumeExplicitBreak:true});for(let i=0;i<12;i++)r=await feed(resume,.02+i*.0002);const mode=r.mode;await resume.pause(t);const after=await store.readProgress(id);
   return {early,end,ordinaryWindow,pending,before:saved.token.ordinal,during:during.token.ordinal,after:after.token.ordinal,mode,active:r.navigationAuthorized}
  };
 },breakFixture);
 await ctx.setOffline(true);try{const r=await p.evaluate(()=>globalThis.r28nRun());assert.equal(r.early,true);assert.equal(r.end,'RUPTURE-A-CONFIRMER');assert.equal(r.ordinaryWindow,0);assert.equal(r.pending,true);assert.equal(r.before,5);assert.equal(r.during,5);assert.ok(r.after>=7&&r.after<=11);assert.equal(r.mode,'FENETRE-UNIQUE-PASSIVE');assert.equal(r.active,false)}finally{await ctx.setOffline(false)}
 await p.reload();
 assert.ok(await p.evaluate(async({id,revision})=>{const {mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{sessionBindings}=await import('/coach-route-forecast/long-distance/zone-session-binding-v1.mjs'),{openLongSession}=await import('/coach-route-forecast/long-distance/zone-session-v1.mjs');const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-break'}),o=await openLongSession({store,id,catalog:mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-break'}),bindings:sessionBindings({dbName:'cyclocoach-long-session-v1-fixture-break'}),mapRevision:revision,targetM:12000,marginM:200,explicit:true});const ok=o.state.firstWindow===1&&o.state.requiresPositionReconfirmation&&!o.state.pendingExplicitBreak;await o.pause();return ok},breakFixture));
 console.log('RESULT-UI R28N explicit GPX break, single-window passive stages, premature/wrong position refusal, checkpoint remains until reconfirmed, offline and reload');
 const localFixture=await p.evaluate(async()=>{
  const {forward,inverse}=await import('/coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs'),{mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{importJourney}=await import('/coach-route-forecast/long-distance/import-v1.mjs'),{sealPack}=await import('/coach-route-choice/legacy/package.mjs'),{PROFILE}=await import('/coach-route-choice/legacy/policy.mjs');
  const centre=forward(49,.2),loc=(x,y)=>inverse(centre[0]+x,centre[1]+y),points=Array.from({length:9},(_,i)=>loc(i*100,0)),xml='<gpx><trk><trkseg>'+points.map(p=>'<trkpt lat="'+p.lat+'" lon="'+p.lon+'"/>').join('')+'</trkseg></trk></gpx>',coords=points.concat([loc(200,100),loc(350,100),loc(450,100),loc(500,100)]);
  const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-localrejoin'}),id=(await importJourney(store,new Blob([xml]),{selection:'track-0',explicit:true})).meta.id,catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-localrejoin'}),way=(id,nodes)=>({type:'way',id,nodes,tags:{highway:'residential',surface:'asphalt',oneway:'yes'}});
  const raw=await sealPack({schema:'cyclocoach-map-pack-v1',profile:PROFILE,id:'local-map',dataset:'fixture',snapshot:'2026-12-01T00:00:00Z',source:'fictional',bbox:[48.9,.1,49.1,.3],elements:[...coords.map((p,i)=>({type:'node',id:i+1,...p,tags:{}})),way(100,[1,2,3,4,5,6,7,8,9]),way(101,[3,10,11,12,13,7])],elevations:[]}),revision=(await catalog.install(raw,{explicit:true,expectedSha:JSON.parse(raw).sha256})).revision;
  return {id,revision}
 });
 await p.reload();
 await p.evaluate(async({id,revision})=>{
  const {forward,inverse}=await import('/coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs'),{mapCatalog}=await import('/coach-route-forecast/long-distance/map-catalog-v1.mjs'),{journeyStore}=await import('/coach-route-forecast/long-distance/storage-v1.mjs'),{sessionBindings}=await import('/coach-route-forecast/long-distance/zone-session-binding-v1.mjs'),{openLongSession}=await import('/coach-route-forecast/long-distance/zone-session-v1.mjs');
  globalThis.r28oRun=async()=>{const store=journeyStore({dbName:'cyclocoach-long-journeys-v1-fixture-localrejoin'}),catalog=mapCatalog({dbName:'cyclocoach-map-catalog-v1-fixture-localrejoin'}),bindings=sessionBindings({dbName:'cyclocoach-long-session-v1-fixture-localrejoin'}),o=await openLongSession({store,id,catalog,bindings,mapRevision:revision,targetM:12000,marginM:250,explicit:true}),centre=forward(49,.2);let t=1000,r;
   const feed=async(x,y,accuracy=3)=>{const a=await o.observe({...inverse(centre[0]+x,centre[1]+y),accuracy,timestamp:t},t);t+=2000;return a};for(let x=0;x<=200;x+=20)await feed(x,0);for(let y=20;y<=100;y+=20)await feed(200,y);await feed(220,100);r=await feed(240,100);const loss=await feed(260,100,50);await o.pause(t);return {mode:r.mode,ordinal:r.observation?.candidate?.rejoinOrdinal,transition:r.observation?.candidate?.edges.some(e=>e.transition),active:r.navigationAuthorized,loss:loss.mode,stale:!!loss.observation?.candidate}
  };
 },localFixture);
 await ctx.setOffline(true);try{const r=await p.evaluate(()=>globalThis.r28oRun());assert.deepEqual(r,{mode:'RACCORDEMENT-CANDIDAT',ordinal:6,transition:false,active:false,loss:'GPS-INDISPONIBLE',stale:false})}finally{await ctx.setOffline(false)}
 console.log('RESULT-UI R28O passive single-window local rejoin after IndexedDB reload offline, exact downstream target, no stale proposal after GPS loss');
 const {exerciseSession}=await import('./session-browser.mjs');await exerciseSession(browser,root);
 const {exerciseLongUI}=await import('./long-ui-browser.mjs');await exerciseLongUI(browser,root);
 const {exerciseLongBackup}=await import('./long-backup-browser.mjs');await exerciseLongBackup(browser,root);
 const {exerciseLongBackupUI}=await import('./long-backup-ui-browser.mjs');await exerciseLongBackupUI(browser,root);
 const {exerciseLongVolumeUI}=await import('./long-volume-ui-browser.mjs');await exerciseLongVolumeUI(browser,root);
 const {exerciseLongStatic}=await import('./long-static-browser.mjs');await exerciseLongStatic(browser,root);
 console.log('RESULT-UI R27U shared context, route weather preparation without consent no request, optional GPX, unchanged copies');
 console.log('RESULT-UI R27T real archive-context worker with synthetic map, terrain inventory, distinct fictional terrain goal, optional GPX, unchanged copies and no outside calls');
 console.log('RESULT-UI R27S mixed selection fixture separate from real local references, same departure loop generation and multi-import profiles, no activation, copies unchanged');
 console.log('RESULT-UI R27R actual read-only graph projection on test store, positive/negative fixture UI and multiple GPX directional corridor matches, unchanged copies and no outside calls');
 console.log('RESULT-UI R27Q initial fictional selection separate from local references, multiple personal GPX parses, duplicate and invalid file handled independently, no writes or outside calls');
 console.log('RESULT-UI R27P2 immutable module paths; positive diagnostic rendered by real UI, empty control clearly distinguished, absent map, other copies unchanged');
 console.log('RESULT-UI R27P positive exact-node and negative remote departure on test graph, absence and manual validation, unchanged copies and no outside calls');
 console.log('RESULT-UI R27O verified read-only graph projection, candidate cycle analysis, corruption refusal, absent map explicit, unchanged copies and no outside calls');
 console.log('RESULT-UI R27N prior-only historical grade candidate diagnostic, absent local map explicit, unchanged copies and no outside calls');
 console.log('RESULT-UI R27M explicit immutable local map ZIP store, absent read no creation, preview and wrong file no write, verified re-open, idempotence and corruption refusal, other copies unchanged');
 console.log('RESULT-UI R27L verified ZIP and graph loop diagnostic, synthetic and unpinned imported lot distinguished, no writes or outside calls');
 console.log('RESULT-UI R27K fictional and personal GPX modes separate, invalid file refused, slope profile and earlier archive proximity, no writes or outside calls');
 console.log('RESULT-UI R27J local primary FIT route inventory and selected earlier-only comparison, missing GPS explicit, unchanged copies and no outside calls');
 console.log('RESULT-UI R27I real local duration and speed references separate from graph-generated fictional loops, sport and road filters precede weather, no write or outside calls');
 console.log('RESULT-UI R27H2 one retry after transient missing module; persistent failure precisely identified; no changes or outside requests');
 console.log('RESULT-UI R27H historical road graph before weather; gravel excluded; missing stale danger prevent comparison; no outside calls or mutation');
 console.log('RESULT-UI R27G historical GPX parser, local trace preparation and explicit fixed fixture consent, original copies unchanged, no actual outside requests');
 console.log('RESULT-UI R27F local-only before consent, one intercepted fixed-cell query per action, provider success/error, no personal data, no mutation or actual external request');
 console.log('RESULT-UI R27E actual local context preserved, explicit fictional wind directions, missing and stale refused, simulated hazard and route exclusion, no write or outside requests');
 console.log('RESULT-UI R27D real archive duration evidence by practice, unknown context prevents example, pilot present/absent, no mutation or outside requests');
 console.log('RESULT-UI R27C shared verified calendar and readiness context, pilot present and absent, future day review, no database creation or mutation, no external requests');
 console.log('RESULT-UI R27A two-week read without database creation, legacy separated, explicit single-week save and reload, other week unknown, original four copies unchanged and no external requests');
 console.log('RESULT-UI R26F one reconciled primary inventory, independent performance references despite missing calendar reference, period and practice selection, journal present and absent, unchanged copies and zero outside requests');
 console.log('RESULT-UI R26E all primary archive, route-independent slope altitude and metric refs, later context, practice switch, unchanged copies and zero outside requests');
 console.log('RESULT-UI R26D real archive no geographic invention, synthetic dated prior comparison, period switch, unchanged copies and zero outside requests');
 console.log('RESULT-UI R26C dated contextual report, current pilot and missing journal separate, read-only snapshots, practice filters and no outside requests');
 console.log('RESULT-UI R26B dated observed qualities, mode and practice separate, missing evidence explicit, filter, unchanged copies and zero outside requests');
 console.log('RESULT-UI R26A month season year filter, archive limits explicit, dated comparison or abstention, unchanged copies and zero outside requests');
 console.log('RESULT-UI R25F shared pilot projection, separate 7/42 local periods, subjective and COROS readout, explicit links, no imputation or writes, reload clears transfer');
 console.log('RESULT-UI R25E voluntary ephemeral EvoLab sample display, missing and malformed data explicit, provider and local separate, reload clears transfer, no outside requests or writes');
 console.log('RESULT-UI R25D encrypted export/reload/restore, wrong password refusal, preview no write, identical and occupied protected, original copies unchanged');
 console.log('RESULT-UI R25C read without database creation, explicit pilot-only journal save/reload, calendar attestation and removal, original four copies unchanged, no outside requests');
 console.log('RESULT-UI R25B archived wellbeing context, absence explicit, no readiness inference, legacy separation, no activation, no outside requests and unchanged copies');
 console.log('RESULT-UI R25A verified local calendar, no false resting days, 7/42 windows, unknown trends, 43 day view, unchanged copies and no outside requests');
 console.log('RESULT-UI R24F shared catalogue, profile endpoints, zoom and numeric slope, ride switch, comparable group reconciliation, unchanged copies and no outside requests');
 console.log('RESULT-UI R24E three disjoint climb sections, comparisons or abstention, alternate road FIT selection, unchanged copies and no outside requests');
 console.log('RESULT-UI R24D named-module failure diagnostic, retry success, no invented relative class or difficulty, unchanged copies and no outside requests');
 console.log('RESULT-UI R24C positive synthetic geolocated catalogue, two prior passages, reference selection, extrema and no prior explicit');
 console.log('RESULT-UI R24C shared catalogue with versioned evidence, no fabricated comparable passages, empty state explicit, unchanged copies and no outside requests');
 console.log('RESULT-UI R24B whole primary catalogue, unlocated candidates preserved, no invented geographic groups, filters, unchanged copies and no outside requests');
 console.log('RESULT-UI R24A qualified climb candidates, change selected road FIT, missing GPS explicit, no record or activation, unchanged copies and no outside requests');
 console.log('RESULT-UI R23J common history reconstruction, latest FIT and supplementary variant, all projections agree, eight detailed links, unchanged copies and no outside requests');
 console.log('RESULT-UI R23I indoor power periods, missing indoor data explicit, drift and modes, no FTP or road power, unchanged copies and no outside requests');
 console.log('RESULT-UI R23H disjoint and rolling exposure periods, cardiac coverage and unavailable explicit, no recovery estimate, unchanged copies and no outside requests');
 console.log('RESULT-UI R23G calendar volumes and ascent, source dates, year and type selection, no invented missing data, unchanged copies and no outside requests');
 console.log('RESULT-UI R23F2 stale reader refusal reproduced, missing analysis diagnostic, fresh version passes, unchanged copies and no outside requests');
 console.log('RESULT-UI R23F history comparison filters, insufficient evidence explicit, modes separated, unchanged copies and no outside requests');
 console.log('RESULT-UI R23E eight slope groups, FIT VAM and cadence cohorts, no prescription, unchanged copies and no outside requests');
 console.log('RESULT-UI R23D observed averages with coverage, exact supplementary FIT variant considered once, missing energy explicit, copies unchanged and no outside requests');
 console.log('RESULT-UI R23C primary FIT exact verified, change selected activity, coverage and clock shown, no mutation or outside requests');
 console.log('RESULT-UI R23B worker, 3 activities once, filters, absent storage rejected, unchanged copies and no external requests');
 console.log('RESULT-UI R23A combined four staged copies, no mutation or external requests, production guard refuses synthetic voice');
 console.log('RESULT-UI R22Q new supplement proof, voice fixed hash refusal, synthetic 152 clips, verified isolated transaction, no overwrite or external requests OK');
 console.log('RESULT-UI R22L all three copies verified, absent context fails closed, no writes, no external requests OK');
 console.log('RESULT-UI R22K encrypted one-FIT delta, two legacy settings, candidate adds one, original unchanged, confirmation before write, persistent isolated copy, no external requests OK');
}finally{await browser.close()}

