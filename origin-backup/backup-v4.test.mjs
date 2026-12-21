import test from 'node:test';
import assert from 'node:assert/strict';
import {DATABASES,LOCAL_KEYS,STAGING,ACTIVITY_DB,classifyNames,inspectOrigin,validateExtendedStoreSchemas} from './inventory-v4.mjs';
import {DATABASES as OLD_DATABASES,STAGING as S3} from './inventory-v3.mjs';
import {STAGING as S1} from './inventory-v1.mjs';import {STAGING as S2} from './inventory-v2.mjs';
import {validateManifest,SNAPSHOT_SCHEMA,parseSnapshot} from './snapshot-v4.mjs';
import {validateManifest as oldManifest,SNAPSHOT_SCHEMA as OLD_SCHEMA} from './snapshot-v3.mjs';
import {ACTIVITY_STORES,validateNativeActivityRows} from './native-activity-validation-v1.mjs';
import {beginJournal,appendJournal,normalizeSample} from '../native-activity/r32r/journal.mjs';
import {analyzeNativeActivity} from '../native-activity/r32r/analysis.mjs';
import {encodeRecord} from './record-v3.mjs';
const a='12345678-1234-1234-1234-123456789abc',b='12345678-1234-1234-1234-123456789abd',c='12345678-1234-1234-1234-123456789abe',t=1760000000000;
const opts={schema:SNAPSHOT_SCHEMA,databases:DATABASES.map(d=>({name:d.name,version:null,stores:[]})),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0};
const schema=()=>ACTIVITY_STORES.map(name=>({name,keyPath:null,autoIncrement:false,indexes:[]}));
async function activity(id,stop,provenance='DEVICE'){
 const start=await beginJournal(id,t,{provenance});
 const end=await appendJournal(start.header,[normalizeSample({at:t+1000,position:{timestamp:t+1000,coords:{latitude:49,longitude:0,accuracy:4,altitude:12,speed:5}},cadence:{linked:true,valid:true,timestamp:t+1000,value:90}}),...(stop?[{kind:'STOP',at:t+2000}]:[])]);
 return {header:end.header,rows:[start.row,...end.rows]};
}
async function fixture(){
 const x=await activity(a,true),y=await activity(b,false),z=await activity(c,true),analysis=await analyzeNativeActivity(x.header,x.rows);
 return [{name:'analyses',rows:[[a,analysis]]},{name:'events',rows:[x,y,z].flatMap(v=>v.rows.map(r=>[[r.id,r.seq],r]))},{name:'sessions',rows:[x,y,z].map(v=>[v.header.id,v.header])}]
}
function archive(stores){
 const m=structuredClone(opts);m.databases.at(-1).version=1;m.databases.at(-1).stores=schema().map((s,i)=>({...s,count:stores[i].rows.length}));m.rowCount=stores.reduce((n,s)=>n+s.rows.length,0);
 const frame=x=>{const b=encodeRecord(x),h=new Uint8Array(8);new DataView(h.buffer).setBigUint64(0,BigInt(b.size),true);return [h,b]};
 return new Blob(['CCAISNP4',...frame(m),...stores.flatMap(s=>s.rows.flatMap(frame))])
}
// Node comparator for controlled string/array integer keys only; browser bank uses real IDB.
const cmp=(x,y)=>{if(Array.isArray(x)&&Array.isArray(y)){for(let i=0;i<Math.min(x.length,y.length);i++){const n=cmp(x[i],y[i]);if(n)return n}return Math.sign(x.length-y.length)}if(typeof x!==typeof y||!['string','number'].includes(typeof x))throw Error('key');return x<y?-1:x>y?1:0};
test('V4 adds one exact source, excludes isolated fixtures and all four staging bases, refuses unknown lookalikes',async()=>{
 const names=[S1,S2,S3,STAGING,ACTIVITY_DB,'ccai-native-activities-r32r-test-abc','ccai-native-activities-r32r-test-','cyclocoach-other'].map(name=>({name,version:1}));
 const inv=classifyNames(names,[]);assert.equal(inv.databases.length,32);assert.deepEqual(inv.databases.slice(0,31).map(x=>x.name),OLD_DATABASES.map(x=>x.name));assert.equal(inv.databases.at(-1).version,1);assert.equal(inv.excludedFixtureCount,1);assert.deepEqual(inv.unknownDatabases,['ccai-native-activities-r32r-test-','cyclocoach-other']);assert.throws(()=>classifyNames([...names,names[4]],[]),/INVENTAIRE/);await assert.rejects(inspectOrigin(),/CONSENTEMENT/)
});
test('V4 independent format; old V3 reader cannot silently accept V4 and vice versa',()=>{
 assert.equal(validateManifest(opts).schema,SNAPSHOT_SCHEMA);const old={...opts,schema:OLD_SCHEMA,databases:opts.databases.slice(0,31)};assert.equal(oldManifest(old).schema,OLD_SCHEMA);assert.throws(()=>validateManifest(old),/MANIFESTE/);assert.throws(()=>oldManifest(opts),/MANIFESTE/)
});
test('native exact store schema and version are mandatory',()=>{
 validateExtendedStoreSchemas(ACTIVITY_DB,schema());let bad=schema();bad[1].autoIncrement=true;assert.throws(()=>validateExtendedStoreSchemas(ACTIVITY_DB,bad),/ACTIVITY-STORE/);bad=schema();bad[0].indexes=[{name:'surplus'}];assert.throws(()=>validateExtendedStoreSchemas(ACTIVITY_DB,bad),/ACTIVITY-STORE/);const m=structuredClone(opts);m.databases.at(-1).version=2;assert.throws(()=>validateManifest(m),/MANIFESTE-BASE/)
});
test('preserves stopped, unclosed and stopped pending analysis; no auto-resume or fabricated report',async()=>{
 const r=await validateNativeActivityRows(await fixture());assert.deepEqual(r,{activities:3,stopped:2,pendingAnalysis:1,unclosed:1,events:8,analysisRows:1,activationAuthorized:false})
});
test('refuses fixture provenance, key conflicts and orphan events',async()=>{
 let x=await fixture();x[2].rows[0][1].provenance='FIXTURE';await assert.rejects(validateNativeActivityRows(x),/ACTIVITY-SESSION-KEY/);
 x=await fixture();x[1].rows[0][0]=[a,1];await assert.rejects(validateNativeActivityRows(x),/ACTIVITY-EVENT-KEY/);
 x=await fixture();x[2].rows=x[2].rows.slice(0,2);await assert.rejects(validateNativeActivityRows(x),/ACTIVITY-EVENT-ORPHAN/);
 x=await fixture();x[1].rows.splice(1,1);await assert.rejects(validateNativeActivityRows(x),/ACTIVITY-EVENT-ORPHAN/);
});
test('refuses missing last event, changed journal or falsified analysis and analysis before STOP',async()=>{
 let x=await fixture();x[1].rows.pop();await assert.rejects(validateNativeActivityRows(x),/COUNT/);
 x=await fixture();x[1].rows[1][1].event.gps.altitudeM=13;await assert.rejects(validateNativeActivityRows(x),/JOURNAL-DIGEST/);
 x=await fixture();x[0].rows[0][1].distanceM=15;await assert.rejects(validateNativeActivityRows(x),/ANALYSIS-MISMATCH/);
 x=await fixture();x[0].rows[0][1].distanceM=NaN;await assert.rejects(validateNativeActivityRows(x),/ANALYSIS-MISMATCH/);
 x=await fixture();x[0].rows.push([b,{...x[0].rows[0][1],id:b}]);await assert.rejects(validateNativeActivityRows(x),/BEFORE-STOP/);
});
test('actual V4 binary framing parses entire semantic journal; rejects invalid content and truncation',async()=>{
 const f=await fixture(),raw=archive(f),rows=[];const m=await parseSnapshot(raw,{idb:{cmp},onRecord:r=>rows.push(r)});assert.equal(m.rowCount,12);assert.equal(rows.length,12);assert.equal(rows.at(-1).value.status,'STOPPED');assert.equal(rows[0].value.analysisComplete,false);
 await assert.rejects(parseSnapshot(raw.slice(0,raw.size-1),{idb:{cmp}}));
 f[0].rows[0][1].distanceM=100;await assert.rejects(parseSnapshot(archive(f),{idb:{cmp}}),/ANALYSIS-MISMATCH/);
 await assert.rejects(validateNativeActivityRows(f,{signal:{aborted:true}}),/INTERROMPU/)
});
