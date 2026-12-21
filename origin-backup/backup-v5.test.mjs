import test from 'node:test';import assert from 'node:assert/strict';
import {DATABASES,LOCAL_KEYS,STAGING,ACTIVITY_DB,REPORT_DB,classifyNames,validateExtendedStoreSchemas} from './inventory-v5.mjs';
import {DATABASES as OLD_DATABASES,STAGING as S4,classifyNames as oldClassify} from './inventory-v4.mjs';
import {validateManifest,SNAPSHOT_SCHEMA,parseSnapshot} from './snapshot-v5.mjs';
import {validateManifest as oldManifest,SNAPSHOT_SCHEMA as OLD_SCHEMA,parseSnapshot as oldParse} from './snapshot-v4.mjs';
import {validateCoachReportRows,emptyNativeStores,exactReport} from './coach-report-validation-v1.mjs';
import {encodeRecord} from './record-v3.mjs';
import {fixture,reportSchemas,nativeSchemas,ID,OTHER,THIRD} from '../native-activity/r32x/fixtures.mjs';
const m0={schema:SNAPSHOT_SCHEMA,databases:DATABASES.map(d=>({name:d.name,version:null,stores:[]})),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0};
const cmp=(x,y)=>{if(Array.isArray(x)&&Array.isArray(y)){for(let i=0;i<Math.min(x.length,y.length);i++){const n=cmp(x[i],y[i]);if(n)return n}return Math.sign(x.length-y.length)}if(typeof x!==typeof y||!['string','number'].includes(typeof x))throw Error('key');return x<y?-1:x>y?1:0};
function archive(native,reports){
 const m=structuredClone(m0),frames=[];const frame=x=>{const b=encodeRecord(x),h=new Uint8Array(8);new DataView(h.buffer).setBigUint64(0,BigInt(b.size),true);return [h,b]};
 for(const [name,stores,schema] of [[ACTIVITY_DB,native,nativeSchemas()],[REPORT_DB,reports,reportSchemas()]]){if(!stores)continue;const d=m.databases.find(x=>x.name===name);d.version=1;d.stores=schema.map((s,i)=>({...s,count:stores[i].rows.length}));for(const s of stores)for(const row of s.rows){frames.push(...frame(row));m.rowCount++}}
 return new Blob(['CCAISNP5',...frame(m),...frames])
}
test('V5 inventories one new source, exact fixture/staging exclusions, old V4 refuses enriched source',()=>{
 const names=[STAGING,S4,REPORT_DB,'ccai-native-report-r32w-test-browser','ccai-native-report-r32w-test-','ccai-other'].map(name=>({name,version:1}));
 const inv=classifyNames(names,[]);assert.equal(inv.databases.length,33);assert.deepEqual(inv.databases.slice(0,32).map(x=>x.name),OLD_DATABASES.map(x=>x.name));assert.equal(inv.excludedFixtureCount,1);assert.deepEqual(inv.unknownDatabases,['ccai-native-report-r32w-test-','ccai-other']);assert.ok(oldClassify(names,[]).unknownDatabases.includes(REPORT_DB));
 assert.throws(()=>classifyNames([...names,names[0]],[]),/INVENTAIRE/);
 assert.equal(validateManifest(m0).schema,SNAPSHOT_SCHEMA);
 const m={...m0,schema:OLD_SCHEMA,databases:m0.databases.slice(0,32)};assert.equal(oldManifest(m).schema,OLD_SCHEMA);assert.throws(()=>validateManifest(m),/MANIFESTE/);assert.throws(()=>oldManifest(m0),/MANIFESTE/);
});
test('new report store index and version exact, never skip unknown stores',()=>{
 validateExtendedStoreSchemas(REPORT_DB,reportSchemas());const s=reportSchemas();s[1].indexes[0].unique=false;assert.throws(()=>validateExtendedStoreSchemas(REPORT_DB,s),/COACH-REPORT-INDEX/);
 const m=structuredClone(m0);m.databases.at(-1).version=2;assert.throws(()=>validateManifest(m),/MANIFESTE-BASE/);
 assert.equal(exactReport({a:NaN},{a:null}),false);assert.equal(exactReport([undefined],[null]),false)
});
test('preserve verified report, associated original and pending alternate, missing report and unclosed native',async()=>{
 const x=await fixture(),v=await validateCoachReportRows(x.native,x.reports);
 assert.equal(v.summary.activities,3);assert.equal(v.summary.stopped,2);assert.equal(v.summary.unclosed,1);assert.equal(v.summary.reports,1);assert.equal(v.summary.pendingReports,1);assert.equal(v.summary.fitOriginals,2);assert.equal(v.summary.associatedFits,1);assert.equal(v.summary.pendingFits,1);
 const pending=await validateCoachReportRows(emptyNativeStores(),[x.reports[0],{name:'reports',rows:[]}]);assert.equal(pending.summary.pendingFits,2);assert.equal(pending.summary.activities,0);
});
test('cross-DB orphan, wrong source head, unknown report shape, missing FIT and wrong bytes refused',async()=>{
 const x=await fixture();let q=structuredClone(x.reports);
 await assert.rejects(validateCoachReportRows(emptyNativeStores(),q),/ORPHAN/);
 q[1].rows[0][1].sourceHead=q[1].rows[0][1].report.sourceHead='0'.repeat(64);await assert.rejects(validateCoachReportRows(x.native,q),/ORPHAN-OR-HEAD/);
 q=structuredClone(x.reports);q[1].rows[0][1].extra=true;await assert.rejects(validateCoachReportRows(x.native,q),/COACH-REPORT-ROW/);
 q=structuredClone(x.reports);q[0].rows=q[0].rows.filter(([k])=>k!==x.f.sha256);await assert.rejects(validateCoachReportRows(x.native,q),/FIT-ORPHAN/);
 q=structuredClone(x.reports);q[0].rows[0][1].bytes[20]^=1;await assert.rejects(validateCoachReportRows(x.native,q),/CRC/);
 q=structuredClone(x.reports);q[0].rows[0][1].bytes=q[0].rows[1][1].bytes;await assert.rejects(validateCoachReportRows(x.native,q),/FIT-EMPREINTE/);
});
test('tampered report value, null/NaN, wrong confirmed FIT and pre-STOP refused, complete binary replay',async()=>{
 const x=await fixture();const raw=archive(x.native,x.reports);const m=await parseSnapshot(raw,{idb:{cmp}});assert.equal(m.rowCount,x.native.reduce((n,s)=>n+s.rows.length,0)+3);
 await assert.rejects(oldParse(raw,{idb:{cmp}}),/ARCHIVE-FORMAT/);await assert.rejects(parseSnapshot(raw.slice(0,-1),{idb:{cmp}}));
 let q=structuredClone(x.reports);q[1].rows[0][1].report.rubrics[0].data.native.totalDistanceM=NaN;await assert.rejects(parseSnapshot(archive(x.native,q),{idb:{cmp}}),/RECOMPUTE-MISMATCH/);
 q=structuredClone(x.reports);q[1].rows[0][1].fitSha=x.g.sha256;await assert.rejects(validateCoachReportRows(x.native,q),/RECOMPUTE-MISMATCH/);
 q=structuredClone(x.reports);const row=q[1].rows[0][1],h=x.native[2].rows.find(([id])=>id===THIRD)[1];row.id=row.report.id=THIRD;row.sourceHead=row.report.sourceHead=h.head;q[1].rows[0][0]=THIRD;await assert.rejects(validateCoachReportRows(x.native,q),/ORPHAN-OR-HEAD/);
 await assert.rejects(validateCoachReportRows(x.native,x.reports,{signal:{aborted:true}}),/INTERROMPU/);
});
test('reserved report writer is not available outside secure loopback bank',async()=>{
 const {createCoachReportDeviceBank}=await import('../native-activity/r32x/device-report-bank.mjs');
 assert.throws(()=>createCoachReportDeviceBank({explicit:true,nativeStore:{deviceBankOnly:true},idb:{}}),/BANC-LOCAL-UNIQUEMENT/);
});
