import test from 'node:test';import assert from 'node:assert/strict';
import {DATABASES,LOCAL_KEYS,STAGING,ACTIVITY_DB,REPORT_DB,ROUTE_DB,classifyNames,validateExtendedStoreSchemas} from './inventory-v6.mjs';
import {DATABASES as OLD_DATABASES,STAGING as S5,classifyNames as oldClassify} from './inventory-v5.mjs';
import {validateManifest,SNAPSHOT_SCHEMA,parseSnapshot} from './snapshot-v6.mjs';
import {parseSnapshot as oldParse} from './snapshot-v5.mjs';
import {validateRouteContextRows} from './route-context-validation-v1.mjs';
import {emptyNativeStores} from './coach-report-validation-v1.mjs';
import {makeReservation} from '../native-activity/r32ab/context.mjs';
import {makeDeviceReservation} from '../native-activity/r32ac/device-context.mjs';
import {contextFixture,contextSchemas,PENDING} from '../native-activity/r32ac/fixtures.mjs';
import {ID,OTHER,THIRD,START,nativeSchemas,reportSchemas} from '../native-activity/r32x/fixtures.mjs';
import {encodeRecord} from './record-v3.mjs';
import {canonicalV4,digestText} from '../coach-route-choice/policy-v4/pack-v4.mjs';
const m0={schema:SNAPSHOT_SCHEMA,databases:DATABASES.map(d=>({name:d.name,version:null,stores:[]})),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0};
const cmp=(x,y)=>{if(Array.isArray(x)&&Array.isArray(y)){for(let i=0;i<Math.min(x.length,y.length);i++){const n=cmp(x[i],y[i]);if(n)return n}return Math.sign(x.length-y.length)}if(typeof x!==typeof y||!['string','number'].includes(typeof x))throw Error('key');return x<y?-1:x>y?1:0};
function archive(n,r,c){
 const m=structuredClone(m0),frames=[];const frame=x=>{const b=encodeRecord(x),h=new Uint8Array(8);new DataView(h.buffer).setBigUint64(0,BigInt(b.size),true);return [h,b]};
 for(const [name,stores,schema] of [[ACTIVITY_DB,n,nativeSchemas()],[REPORT_DB,r,reportSchemas()],[ROUTE_DB,c,contextSchemas()]]){if(!stores)continue;const d=m.databases.find(x=>x.name===name);d.version=1;d.stores=schema.map((s,i)=>({...s,count:stores[i].rows.length}));for(const s of stores)for(const row of s.rows){frames.push(...frame(row));m.rowCount++}}
 return new Blob(['CCAISNP6',...frame(m),...frames])
}
const x=await contextFixture();
test('V6 preserves 33 sources adds 34th; exact exclusions only, V5 refuses new source',()=>{
 const names=[ROUTE_DB,STAGING,S5,'ccai-native-route-r32ab-test-chromium-ab','ccai-native-route-r32ab-test-','ccai-other'].map(name=>({name,version:1})),inv=classifyNames(names,[]);
 assert.equal(DATABASES.length,34);assert.deepEqual(DATABASES.slice(0,33),OLD_DATABASES);assert.equal(inv.excludedFixtureCount,1);assert.deepEqual(inv.unknownDatabases,['ccai-native-route-r32ab-test-','ccai-other']);assert.ok(oldClassify(names,[]).unknownDatabases.includes(ROUTE_DB));assert.equal(validateManifest(m0).schema,SNAPSHOT_SCHEMA);
 const stores=contextSchemas();validateExtendedStoreSchemas(ROUTE_DB,stores);stores[0].autoIncrement=true;assert.throws(()=>validateExtendedStoreSchemas(ROUTE_DB,stores),/ROUTE-CONTEXT-STORE/);
});
test('exact DEVICE START, stopped and unclosed, orphan pending, unbound free GPS, shared terrain',async()=>{
 const v=await validateRouteContextRows(x.native,x.contexts);assert.deepEqual(v.summary,{activities:3,reservations:3,pendingReservations:1,linkedActivities:2,linkedStopped:1,unboundActivities:1,terrainSets:1,referencedTerrainSets:1,allSelectionsReplayed:true,liveRestorePerformed:false,activationAuthorized:false});
 assert.equal(v.pending[0].id,PENDING);assert.equal(v.linked.find(r=>r.id===THIRD).status,'RECORDING');
 const z=await validateRouteContextRows(emptyNativeStores(),x.contexts);assert.equal(z.summary.pendingReservations,3);assert.equal(z.summary.activities,0);
 const unused=await validateRouteContextRows(emptyNativeStores(),[{name:'reservations',rows:[]},x.contexts[1]]);assert.equal(unused.summary.terrainSets,1);assert.equal(unused.summary.referencedTerrainSets,0)
});
test('missing tile, wrong terrain digest, manifest tamper and missing reference refused',async()=>{
 let c=structuredClone(x.contexts);c[1].rows=[];await assert.rejects(validateRouteContextRows(x.native,c),/ROUTE-MNT-ABSENT/);
 c=structuredClone(x.contexts);c[1].rows[0][1].tiles[0].bytes[300]^=1;await assert.rejects(validateRouteContextRows(x.native,c),/TIFF-EMPREINTE/);
 c=structuredClone(x.contexts);c[1].rows[0][1].manifestBytes[1]^=1;await assert.rejects(validateRouteContextRows(x.native,c),/MANIFESTE-EMPREINTE/);
 c=structuredClone(x.contexts);c[1].rows[0][1].tiles=[];await assert.rejects(validateRouteContextRows(x.native,c),/MNT-ROW/);
});
test('no fixture promotion, wrong START even with recomputed context binding, duplicate key',async()=>{
 const f=await makeReservation(x.g.token,{explicit:true,activityId:ID,startAt:START});let c=structuredClone(x.contexts);c[0].rows[0][1]=f;await assert.rejects(validateRouteContextRows(x.native,c),/DEVICE-ROW/);
 await assert.rejects(makeDeviceReservation(f,{explicit:true,activityId:ID,startAt:START,terrainToken:x.g.terrainToken}),/CONSENTEMENT/);
 c=structuredClone(x.contexts);c[0].rows[0][1]=await x.g.reserve(ID,START+1);await assert.rejects(validateRouteContextRows(x.native,c),/ROUTE-START-CONFLICT/);
 c=structuredClone(x.contexts);c[0].rows.push(c[0].rows[0]);await assert.rejects(validateRouteContextRows(x.native,c),/ROUTE-CONTEXT-KEY/);
 c=structuredClone(x.contexts);const r=c[0].rows[0][1];r.binding.expectedStartDigest='0'.repeat(64);r.bindingDigest=await digestText(canonicalV4(r.binding));await assert.rejects(validateRouteContextRows(x.native,c),/DEVICE-START/);
});
test('complete V6 exact binary replay respects V5 report/FIT verification; old parser, tampering and incomplete refused',async()=>{
 const b=archive(x.native,x.reports,x.contexts),m=await parseSnapshot(b,{idb:{cmp}});assert.equal(m.rowCount,[...x.native,...x.reports,...x.contexts].reduce((n,s)=>n+s.rows.length,0));
 await assert.rejects(oldParse(b,{idb:{cmp}}),/ARCHIVE-FORMAT/);await assert.rejects(parseSnapshot(b.slice(0,-1),{idb:{cmp}}));
 let c=structuredClone(x.contexts);c[0].rows[0][1].artifacts[0].record.trace.segments[0][0].lat+=.0001;await assert.rejects(parseSnapshot(archive(x.native,x.reports,c),{idb:{cmp}}),/EMPREINTE/);
 c=structuredClone(x.contexts);c[0].rows[0][1].body.decision.rows[0].profile.ascentM=99;await assert.rejects(parseSnapshot(archive(x.native,x.reports,c),{idb:{cmp}}),/EMPREINTE/);
 await assert.rejects(validateRouteContextRows(x.native,x.contexts,{signal:{aborted:true}}),/INTERROMPU/)
});
test('original R20D manifest bytes retained separately from derived canonical SHA',async()=>{
 const {prepareTerrainOriginal,terrainOriginalRow,inspectTerrainRow}=await import('../native-activity/r32ac/device-context.mjs'),{makeTiff}=await import('../coach-route-forecast/route-use-v4/fixtures.mjs');
 const tile=makeTiff(),tileSha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',tile)),n=>n.toString(16).padStart(2,'0')).join(''),name='LHD_FXX_7000_6600_MNT_O_0M50_LAMB93_IGN69.tif';
 const manifest=JSON.stringify([{url:'https://example.invalid/synthetic.tif',retrieved:'2026-12-21',sha256:tileSha,filename:name,sourcePage:'https://cartes.gouv.fr/telechargement/IGNF_MNT-LIDAR-HD',license:'Licence Ouverte v2.0'}],null,2),bytes=new TextEncoder().encode(manifest),key=await digestText(manifest);
 const t=await prepareTerrainOriginal({explicit:true,manifestBytes:bytes,expectedManifestSha:key,tiles:[{name,bytes:tile}]});const row=terrainOriginalRow(t),v=await inspectTerrainRow(key,row);
 assert.deepEqual(row.manifestBytes,bytes);assert.deepEqual(row.tiles[0].bytes,tile);assert.notEqual(v.terrain.manifestSha,key);assert.equal(v.manifest.format,'ARCHIVE-IGN-DECLAREE');assert.equal(v.manifest.sourceAuthenticityProven,false)
});
