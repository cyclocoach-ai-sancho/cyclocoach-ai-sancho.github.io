import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewSelectedSnapshotFreshness,reviewCurrentOriginFreshness} from './backup-freshness-bound-r34n.mjs';
import {DATABASES,LOCAL_KEYS,ACTIVITY_DB,REPORT_DB} from './inventory-v6.mjs';
import {SNAPSHOT_SCHEMA} from './snapshot-v6.mjs';
import {encodeRecord} from './record-v3.mjs';
import {createBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-v1.mjs';
import {fingerprint} from '../supplement/container.mjs';
import {contextFixture} from '../native-activity/r32ac/fixtures.mjs';
import {nativeSchemas,reportSchemas} from '../native-activity/r32x/fixtures.mjs';
const schema='CCAI-origin-export-receipt-v2',secret='synthetic R34N test phrase';
const m0={schema:SNAPSHOT_SCHEMA,databases:DATABASES.map(d=>({name:d.name,version:null,stores:[]})),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0};
const cmp=(x,y)=>{if(Array.isArray(x)&&Array.isArray(y)){for(let i=0;i<Math.min(x.length,y.length);i++){const n=cmp(x[i],y[i]);if(n)return n}return Math.sign(x.length-y.length)}if(typeof x!==typeof y||!['string','number'].includes(typeof x))throw Error('key');return x<y?-1:x>y?1:0};
const fixture=await contextFixture();
const schemaOf=name=>({name,keyPath:null,autoIncrement:false,indexes:[]});
function snapshot({rides=[['one',{summary:1}],['two',{summary:2}]],settings=1,native=true}={}){
 const m=structuredClone(m0),frames=[];const frame=x=>{const b=encodeRecord(x),h=new Uint8Array(8);new DataView(h.buffer).setBigUint64(0,BigInt(b.size),true);return [h,b]};
 const defs=[['CycloCoach',[{name:'rides',rows:rides},{name:'settings',rows:[['setting',{value:settings}]]}],['rides','settings'].map(schemaOf)]];
 if(native)defs.push([ACTIVITY_DB,fixture.native,nativeSchemas()],[REPORT_DB,fixture.reports,reportSchemas()]);
 for(const [name,stores,ss] of defs){const d=m.databases.find(x=>x.name===name);d.version=1;d.stores=ss.map((s,i)=>({...s,count:stores[i].rows.length}));for(const s of stores)for(const row of s.rows){frames.push(...frame(row));m.rowCount++}}
 return {blob:new Blob(['CCAISNP6',...frame(m),...frames]),m};
}
function fakeSpool(){
 const files=new Map(),missing=()=>new DOMException('missing','NotFoundError');
 const dir={async *entries(){yield* files},async removeEntry(n){if(!files.has(n))throw missing();files.delete(n)},async getFileHandle(n,{create=false}={}){if(!files.has(n)){if(!create)throw missing();files.set(n,{kind:'file',blob:new Blob()})}const row=files.get(n);return {async createWritable(){let pieces=[];return {async write(b){pieces.push(b)},async close(){row.blob=new Blob(pieces);pieces=[]},async abort(){pieces=[]}}},async getFile(){return row.blob}}}};
 return {files,spoolStorage:{async getDirectory(){return {async getDirectoryHandle(){return dir}}}},locks:{async request(_n,_o,f){return f({})}}};
}
const original=snapshot(),files=[];let receipt;
for await(const v of createBackupVolumes(original.blob,secret,{explicit:true,volumeBytes:262144,beforeFinish:()=>({schema:SNAPSHOT_SCHEMA,rows:original.m.rowCount,databases:original.m.databases.filter(d=>d.version!==null).length,sourceByteComparison:true,atomicAcrossDatabases:false})})){
 files.push(v.file);if(v.final)receipt={schema,format:SNAPSHOT_SCHEMA,volumeCount:files.length-1,closingFingerprint:await fingerprint(v.file)};
}
const now=1800000000000;
const opts={explicit:true,atRest:true,idleConfirmed:true,originalExportReceipt:receipt,idb:{cmp},nowMs:now,exportedAtMs:now-86400000};
async function review(current,extra={}){
 const spool=fakeSpool(),r=await reviewSelectedSnapshotFreshness([...files].reverse(),secret,current,{...opts,...spool,...extra});
 assert.equal(spool.files.size,0);return r;
}
test('consent and original receipt are required before access to sources',async()=>{
 for(const key of ['explicit','atRest','idleConfirmed'])await assert.rejects(reviewCurrentOriginFreshness([],secret,{...opts,[key]:false}),/CONFIRMATION/);
 const r=await reviewCurrentOriginFreshness([],secret,{...opts,originalExportReceipt:null});
 assert.equal(r.status,'ORIGINAL-EXPORT-IDENTITY-UNKNOWN');assert.equal(r.nativeActivities,null);assert.equal(r.freshnessReminder,true);
});
test('exact encrypted saved set and complete identical snapshot, no inferred unique total',async()=>{
 const r=await review(original.blob);
 assert.equal(r.status,'NO-DATA-DIFFERENCE-OBSERVED');assert.equal(r.allSnapshotBytesIdentical,true);
 assert.equal(r.nativeActivities.current,3);assert.equal(r.legacyRideRows.current,2);
 assert.equal(r.uniqueTotalActivities,null);assert.equal(r.currentSource,'SUPPLIED-SNAPSHOT');
 assert.equal(r.exportDateEvidence,'DECLARED-NOT-AUTHENTICATED');assert.equal(r.externalCopiesIndependentlyVerified,false);
 assert.equal(r.restorationPerformed,false);assert.equal(r.temporaryRemoved,true);
});
test('legacy new, changed and removed separately; native deletion is not concealed',async()=>{
 const c=snapshot({rides:[['one',{summary:9}],['three',{summary:3}]],native:false});
 const r=await review(c.blob);
 assert.deepEqual(r.legacyRideRows,{added:1,changed:1,removed:1,newOrChanged:2,before:2,current:2});
 assert.equal(r.nativeActivities.removed,3);assert.equal(r.status,'EXPORT-STALE');assert.equal(r.freshnessReminder,true);
});
test('settings-only difference cannot be reported identical even with zero new activities',async()=>{
 const r=await review(snapshot({settings:2}).blob);
 assert.equal(r.nativeActivities.newOrChanged,0);assert.equal(r.legacyRideRows.newOrChanged,0);
 assert.equal(r.allSnapshotBytesIdentical,false);assert.equal(r.status,'DATA-DIFFERENT-FROM-EXPORT');
});
test('missing export date is unknown, never reselect time; past threshold distinct',async()=>{
 const r=await review(original.blob,{exportedAtMs:null});assert.equal(r.status,'EXPORT-DATE-UNKNOWN');assert.equal(r.ageDays,null);
 const old=await review(original.blob,{exportedAtMs:now-8*86400000});assert.equal(old.status,'EXPORT-STALE');assert.equal(old.ageDays,8);
});
test('incorrect closing fingerprint, truncated current snapshot, and future date fail closed',async()=>{
 const spool=fakeSpool(),run=(current,extra)=>reviewSelectedSnapshotFreshness(files,secret,current,{...opts,...spool,...extra});
 await assert.rejects(run(original.blob,{originalExportReceipt:{...receipt,closingFingerprint:'0'.repeat(64)}}),/RECU-EXPORT-DIFFERENT/);
 await assert.rejects(run(original.blob.slice(0,-1),{}));assert.equal(spool.files.size,0);
 await assert.rejects(run(original.blob,{exportedAtMs:now+1}),/CLOCK/);
});
