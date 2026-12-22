import test from 'node:test';import assert from 'node:assert/strict';
import {reviewArchivedFieldEvidence} from './archive-evidence-review.mjs';
import {DATABASES,LOCAL_KEYS,ACTIVITY_DB,REPORT_DB,ROUTE_DB} from '../../origin-backup/inventory-v6.mjs';
import {SNAPSHOT_SCHEMA} from '../../origin-backup/snapshot-v6.mjs';
import {encodeRecord} from '../../origin-backup/record-v3.mjs';
import {createBackupVolumes} from '../../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {fingerprint} from '../../supplement/container.mjs';
import {FIELD_ARCHIVE_SCHEMA,FIELD_PURPOSE,FIELD_RECEIPT_SCHEMA,makeFieldClosing,wrapFieldPayload} from '../r32ag/field-archive-format.mjs';
import {contextFixture,contextSchemas,PENDING} from '../r32ac/fixtures.mjs';
import {ID,OTHER,THIRD,START,makeDeviceJournal,nativeSchemas,reportSchemas} from '../r32x/fixtures.mjs';
const pass='synthetic only long password',encode=x=>new TextEncoder().encode(JSON.stringify(x));
const cmp=(x,y)=>{if(Array.isArray(x)&&Array.isArray(y)){for(let i=0;i<Math.min(x.length,y.length);i++){const n=cmp(x[i],y[i]);if(n)return n}return Math.sign(x.length-y.length)}if(typeof x!==typeof y||!['string','number'].includes(typeof x))throw Error('key');return x<y?-1:x>y?1:0};
const m0=()=>({schema:SNAPSHOT_SCHEMA,databases:DATABASES.map(d=>({name:d.name,version:null,stores:[]})),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0});
function archive(n,r,c){
 const m=m0(),frames=[],frame=x=>{const b=encodeRecord(x),h=new Uint8Array(8);new DataView(h.buffer).setBigUint64(0,BigInt(b.size),true);return [h,b]};
 for(const [name,stores,schema] of [[ACTIVITY_DB,n,nativeSchemas()],[REPORT_DB,r,reportSchemas()],[ROUTE_DB,c,contextSchemas()]]){if(!stores)continue;const d=m.databases.find(x=>x.name===name);d.version=1;d.stores=schema.map((s,i)=>({...s,count:stores[i].rows.length}));for(const s of stores)for(const row of s.rows){frames.push(...frame(row));m.rowCount++}}
 return {blob:new Blob(['CCAISNP6',...frame(m),...frames]),manifest:m}
}
async function sealArchive(a,{domain='field',wrap=true,volumeBytes=128*1024}={}){
 const meta=domain==='field'?makeFieldClosing(a.manifest):{schema:SNAPSHOT_SCHEMA,rows:a.manifest.rowCount,databases:1,sourceByteComparison:true,atomicAcrossDatabases:false};
 const files=[];for await(const v of createBackupVolumes(wrap?wrapFieldPayload(a.blob):a.blob,pass,{explicit:true,volumeBytes,beforeFinish:async()=>meta}))files.push(v.file);
 return files
}
const big=await contextFixture();
const bigArchive=archive(big.native,big.reports,big.contexts),bigFiles=await sealArchive(bigArchive,{volumeBytes:65536});
const simple=await makeDeviceJournal({id:ID,n:12}),other=await makeDeviceJournal({id:OTHER,start:START+86400000,n:3,stop:false});
const smallNative=[{name:'analyses',rows:[]},{name:'events',rows:[...simple.rows,...other.rows].map(r=>[[r.id,r.seq],r])},{name:'sessions',rows:[[ID,simple.header],[OTHER,other.header]]}],smallArchive=archive(smallNative,null,null),smallFiles=await sealArchive(smallArchive);
function json(header,{bound=false}={}){
 return {schema:'CCAI-R32AN-observations-temporaires-v1',activityId:header.id,sourceHead:header.head,evidence:{activityId:header.id,recovered:false,finished:true,plannedMinutes:null,observedMs:1000,stage:0,stageText:'Aucune étape chronométrée',clockGaps:0,bipTested:false,bipConfirmed:false,bipRequested:0,guide:{soundConfirmedByUser:false,tonesRequested:0,tonesUnavailable:0,audioFault:false,audibilityProven:false,hiddenDeadlineSoundGuaranteed:false},voiceStatus:'NOT-CHECKED',voiceSource:null,voiceTestCompleted:false,voiceConfirmed:false,hydration:{periodMs:600000,rollingMs:0,slots:0,requests:0,ended:0,cancelled:0,errors:0,skippedUnavailable:0,skippedInterrupted:0,skippedExpired:0,rawPositionRetained:false,physicalAudibilityProven:false,coachActivated:false},wake:{state:'STOPPED',requests:0,acquired:0,losses:0,reacquired:0,refused:0,unavailable:0,physicalScreenObserved:false},physicalScreenObserved:false,physicalAudibilityProven:false,navigationAuthorized:false,activationAuthorized:false,cadenceTarget:null},cap:null,routeStatus:bound?'TRACE-SEULE':'SANS-PARCOURS',sameDuraDeclared:bound?true:null,map:{zoomChanges:0,recentres:0,overviewChanges:0,fullscreenAccepted:0,fullscreenRefused:0,fullscreenObserved:false},batteryBefore:80,batteryEnd:79,noChargingDeclared:true,hydrationHeard:'no-slot',stageBipsHeardDeclared:false,physicalAudibilityProven:false,physicalScreenObserved:false}
}
function fake({busy=false,failWrite=false,failCleanup=false,abort=null}={}){
 const stale='stage-'+'a'.repeat(32)+'.tmp',keep='keep.txt',files=new Map([[stale,{kind:'file',blob:new Blob(['stale'])}],[keep,{kind:'file',blob:new Blob(['keep'])}]]),opened=[],held=new Set(),lockNames=[],removed=[];
 const missing=()=>new DOMException('missing','NotFoundError');
 const dir={async *entries(){yield* files},async removeEntry(n){assert.ok(held.has('cyclocoach-terrain-ble-owner-v1'));assert.ok(held.has('ccai-r32ap-evidence-review-v1:cyclocoach-long-volume-spool-v1'));if(!files.has(n))throw missing();if(failCleanup&&n!==stale)throw Error('cleanup');files.delete(n);removed.push(n)},async getFileHandle(n,{create=false}={}){if(!files.has(n)){if(!create)throw missing();files.set(n,{kind:'file',blob:new Blob()})}const row=files.get(n);return {async createWritable(){let parts=[];return {async write(b){if(failWrite)throw new DOMException('quota','QuotaExceededError');parts.push(b);abort?.abort()},async close(){row.blob=new Blob(parts);parts=[]},async abort(){parts=[]}}},async getFile(){return row.blob}}}};
 const storage={async getDirectory(){return {async getDirectoryHandle(name,opts){opened.push(name);assert.equal(name,'ccai-r32ap-evidence-review-v1');assert.equal(opts.create,true);return {async getDirectoryHandle(n,o){opened.push(n);assert.equal(n,'cyclocoach-volume-spool-v1');assert.equal(o.create,true);return dir}}}}}};
 const locks={async request(name,opts,fn){lockNames.push(name);assert.equal(opts.mode,'exclusive');assert.equal(opts.ifAvailable,true);if(busy||held.has(name))return fn(null);held.add(name);try{return await fn({name})}finally{held.delete(name)}}};
 const idb={cmp,open(){throw Error('LIVE-OPEN')},databases(){throw Error('LIVE-INVENTORY')}};
 return {storage,locks,idb,files,opened,held,lockNames,removed,stale,keep}
}
const opts=(p,more={})=>({...p,visible:()=>true,explicit:true,atRest:true,idleConfirmed:true,...more});
const read=(files,p,more={})=>reviewArchivedFieldEvidence(files,pass,opts(p,more));
const clean=p=>{assert.equal(p.files.size,1);assert.ok(p.files.has(p.keep));assert.equal(p.held.size,0)};
test('authenticated multivolume CCFT in arbitrary order: report/FIT, terrain reservation and copied JSON linked without live storage',async()=>{
 assert.ok(bigFiles.length>=3);const p=fake(),h=big.native[2].rows.find(r=>r[0]===ID)[1],receipt={schema:FIELD_RECEIPT_SCHEMA,format:FIELD_ARCHIVE_SCHEMA,purpose:FIELD_PURPOSE,volumeCount:bigFiles.length-1,closingFingerprint:await fingerprint(bigFiles.at(-1))};
 const order=bigFiles.map((b,i)=>new File([b],i+'.wrong')).reverse();
 const r=await read(order,p,{bytes:encode(json(h,{bound:true})),receipt});
 assert.equal(r.archiveAuthenticated,true);assert.equal(r.archiveSemanticsVerified,true);assert.equal(r.archiveStatus,'ARCHIVE-VERIFIEE-RAPPORT-PRESENT');assert.equal(r.fitAssociationPresent,true);assert.equal(r.review.mode,'TRAINING-GENERATED');assert.equal(r.review.reportBindingVerified,true);assert.equal(r.review.contextBindingVerified,true);assert.equal(r.review.temporaryEvidenceAuthenticated,false);assert.equal(r.review.status,'BILAN-COMPATIBLE-NON-AUTHENTIFIE');assert.equal(r.review.physicalAudibilityProven,false);assert.equal(r.review.routeIdentityProven,false);assert.equal(r.receiptMatchesSelectedSet,true);assert.equal(r.receiptAuthenticityProven,false);assert.equal(r.liveDatabaseOpened,false);assert.equal(r.candidateCreated,false);assert.equal(r.liveRestorePerformed,false);assert.equal(r.externalBackupVerified,false);assert.equal(r.temporaryRemoved,true);assert.equal(r.archiveRows,bigArchive.manifest.rowCount);assert.ok(!JSON.stringify(r).includes(ID));assert.ok(!JSON.stringify(r).includes(h.head));clean(p)
});
test('unbound free GPS retained without receipt or copied evidence; missing report is not reconstructed',async()=>{
 for(const [id,mode] of [[OTHER,'FREE-GPS']]){
  const p=fake(),r=await read(bigFiles,p,{activityId:id});assert.equal(r.review.mode,mode);assert.equal(r.review.status,'BILAN-NON-FOURNI');assert.equal(r.review.reportBindingVerified,false);assert.equal(r.archiveStatus,'ARCHIVE-VERIFIEE-RAPPORT-ABSENT');assert.equal(r.fitAssociationPresent,null);assert.equal(r.receiptMatchesSelectedSet,false);clean(p)
 }
});
test('genuine encrypted ordinary V6 closure, false field wrapper, and authenticated inconsistency rejected before any positive result',async()=>{
 for(const arg of [{domain:'ordinary',wrap:false},{domain:'field',wrap:false}]){
  const files=await sealArchive(smallArchive,arg),p=fake();await assert.rejects(read(files,p,{activityId:ID}),/TERRAIN-ARCHIVE-DOMAINE|TERRAIN-ARCHIVE-MAGIC/);clean(p)
 }
 const n=structuredClone(smallNative);n[1].rows.find(r=>r[0][0]===OTHER&&r[0][1]===1)[1].event.gps.lat+=.00001;
 const corrupted=await sealArchive(archive(n,null,null)),p=fake();await assert.rejects(read(corrupted,p,{activityId:ID}),/JOURNAL-DIGEST/);clean(p)
});
test('wrong password, incomplete, duplicate, mixed and wrong receipt are refused; no archive restored',async()=>{
 for(const a of [[smallFiles[0],smallFiles[0]],[smallFiles.at(-1),bigFiles[0]],[bigFiles[0],bigFiles.at(-1)]]){
  const p=fake();await assert.rejects(read(a,p,{activityId:ID}),/VOLUME-/);assert.equal(p.opened.length,0);assert.equal(p.held.size,0)
 }
 const p=fake();await assert.rejects(reviewArchivedFieldEvidence(smallFiles,'wrong synthetic password',opts(p,{activityId:ID})),/AUTH/);assert.equal(p.opened.length,0);assert.equal(p.held.size,0);
 const q=fake(),receipt={schema:FIELD_RECEIPT_SCHEMA,format:FIELD_ARCHIVE_SCHEMA,purpose:FIELD_PURPOSE,volumeCount:smallFiles.length-1,closingFingerprint:'f'.repeat(64)};
 await assert.rejects(read(smallFiles,q,{activityId:ID,receipt}),/TERRAIN-RECU-DIFFERENT/);clean(q)
});
test('selection mismatch, unclosed activity, absent journal and wrong STOP refuse review without exposing others',async()=>{
 const x=json(simple.header);x.sourceHead='b'.repeat(64);
 for(const more of [{bytes:encode(x)},{activityId:OTHER},{activityId:PENDING}]){const p=fake();await assert.rejects(read(smallFiles,p,more),/BILAN-JOURNAL-DIFFERENT|ACTIVITE-ABSENTE-OU-NON-ARRETEE/);clean(p)}
 const p=fake();await assert.rejects(read(smallFiles,p,{activityId:OTHER,bytes:encode(json(simple.header))}),/BILAN-IDENTITE/);assert.equal(p.opened.length,0)
});
test('consent, visibility, common lock and interrupted/quota/cleanup failures cannot produce positive review',async()=>{
 for(const more of [{explicit:false},{atRest:false},{idleConfirmed:false},{visible:()=>false},{signal:AbortSignal.abort()}]){const p=fake();await assert.rejects(read(smallFiles,p,{activityId:ID,...more}),/CONSENTEMENT|ACTION-A-L-ARRET/);assert.equal(p.lockNames.length,0)}
 const busy=fake({busy:true});await assert.rejects(read(smallFiles,busy,{activityId:ID}),/AUTRE-SESSION/);assert.equal(busy.opened.length,0);assert.equal(busy.files.size,2);
 const c=new AbortController(),a=fake({abort:c});await assert.rejects(read(smallFiles,a,{activityId:ID,signal:c.signal}),/INTERROMPU|ACTION-A-L-ARRET/);clean(a);
 const b=fake({failWrite:true});await assert.rejects(read(smallFiles,b,{activityId:ID}),/quota/);clean(b);
 const d=fake({failCleanup:true});await assert.rejects(read(smallFiles,d,{activityId:ID}),/ESPACE-TEMPORAIRE-NETTOYAGE/);assert.equal(d.held.size,0);assert.ok(d.files.size>1)
});
