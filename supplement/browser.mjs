import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {fixture} from '../migration/fixture.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright/index.mjs')).href);
const old='https://sancho-svg.github.io/cyclocoach-test/',next='https://cyclocoach-ai-sancho.github.io/',root=fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({viewport:{width:360,height:740},serviceWorkers:'block',acceptDownloads:true});let outside=0,fragmentRequests=0,staleReader=false,staleNewReader=false,comparisonFixture=false;
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.hash)fragmentRequests++;
  let path;
  if(u.href.startsWith(old)){const f=u.pathname.slice('/cyclocoach-test/'.length);path=f.startsWith('migration-r22k/')?'patch/'+f.slice('migration-r22k/'.length):'migration/legacy/'+f}
  else if(u.href.startsWith(next))path=u.pathname.slice(1);
  else{outside++;return r.abort()}
  const p=resolve(root,path);if(relative(root,p).startsWith('..')||(u.search&&!(u.search==='?rev=r24c'&&path==='climb-catalog/catalog.mjs'))||!['.mjs','.js','.html'].some(x=>p.endsWith(x))){outside++;return r.abort()}
  try{let body=path==='patch/seed.html'?'<html><title>Synthetic seed</title></html>':await readFile(p);if((staleReader&&path==='supplement/history-reader-q.mjs')||(staleNewReader&&path==='supplement/history-reader-q-r23f2.mjs'))body=body.toString().replace('...(includeAnalytics===true?{analytics:raw}:{})','');if(comparisonFixture&&path==='climb-comparisons/worker.mjs')body=`
import {geometryBlocks,candidatesFromBlocks} from '../climb-catalog/segments-v2.mjs';
import {groupPassages} from '../climb-catalog/catalog.mjs';
import {listGroups,listReferences,compareGroup} from './view.mjs';
const id='a'.repeat(64),ps=[];
for(let j=0;j<3;j++){const t=1165399200+j*86400,r=Array.from({length:81},(_,i)=>({time:t+i,distance:5*i,alt:100+.25*i,hr:130+j,cadence:90,lat:48+i*5/111195,lon:2}));ps.push(...candidatesFromBlocks(geometryBlocks(r,[[t,t+80]]),id,'strict'))}
const {groups}=groupPassages(ps),c={schema:'R24B-catalog-v1',activationAuthorized:false,recordAuthorized:false,evidence:groups,groups:groups.map(()=>({}))};
function sendGroup(i){const references=listReferences(c,i);self.postMessage({type:'references',index:i,references,view:compareGroup(c,i,references[0].index)})}
self.onmessage=({data})=>{if(data.type==='read'){self.postMessage({type:'groups',groups:listGroups(c),roadCount:3,passages:3,unlocated:0,ambiguous:0});sendGroup(0)}else if(data.type==='group')sendGroup(data.index);else if(data.type==='reference')self.postMessage({type:'comparison',index:data.index,reference:data.reference,view:compareGroup(c,data.index,data.reference)})};
`;await r.fulfill({status:200,body,contentType:p.endsWith('.html')?'text/html':'text/javascript'})}catch{await r.fulfill({status:404})}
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
