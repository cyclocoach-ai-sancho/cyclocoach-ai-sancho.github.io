import test from 'node:test';import assert from 'node:assert/strict';
import {DATABASES,LOCAL_KEYS,ACTIVITY_DB,REPORT_DB,ROUTE_DB,classifyNames} from '../../origin-backup/inventory-v6.mjs';
import {SNAPSHOT_SCHEMA,parseSnapshot} from '../../origin-backup/snapshot-v6.mjs';
import {FIELD_PREFIX} from '../r32af/field-namespace.mjs';
import {FIELD_COPY_DB,partitionFieldInventory} from './field-inventory.mjs';
import {FIELD_ARCHIVE_SCHEMA,FIELD_PURPOSE,FIELD_RECEIPT_SCHEMA,makeFieldClosing,validateFieldClosing,validateFieldManifest,validateFieldReceipt,wrapFieldPayload,unwrapFieldPayload} from './field-archive-format.mjs';
import {createFieldArchiveBank} from './field-archive.mjs';
import {nativeSchemas} from '../r32x/fixtures.mjs';
const m0=()=>({schema:SNAPSHOT_SCHEMA,databases:DATABASES.map(d=>({name:d.name,version:null,stores:[]})),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0});
function manifest(){const m=m0(),d=m.databases.find(x=>x.name===ACTIVITY_DB);d.version=1;d.stores=nativeSchemas().map((s,i)=>({...s,count:i===2?1:0}));m.rowCount=1;return m}
test('distinct authenticated closing and payload domain; ordinary V6 closing cannot pass',async()=>{
 const m=manifest(),c=makeFieldClosing(m);assert.equal(c.schema,FIELD_ARCHIVE_SCHEMA);assert.equal(c.purpose,FIELD_PURPOSE);assert.equal(validateFieldClosing(c,m),c);
 for(const wrong of [{...c,schema:SNAPSHOT_SCHEMA},{...c,purpose:'OPERATIONAL'},{...c,rows:2},{...c,extra:true}])assert.throws(()=>validateFieldClosing(wrong,m),/TERRAIN-ARCHIVE/);
 const plain=new Blob(['CCAISNP6','00000000000000000000000000000000']),f=wrapFieldPayload(plain);assert.equal(await (await unwrapFieldPayload(f)).text(),await plain.text());
 await assert.rejects(unwrapFieldPayload(plain),/MAGIC/);await assert.rejects(parseSnapshot(f),/ARCHIVE-FORMAT/);
 const r={schema:FIELD_RECEIPT_SCHEMA,format:FIELD_ARCHIVE_SCHEMA,purpose:FIELD_PURPOSE,volumeCount:1,closingFingerprint:'a'.repeat(64)};assert.equal(validateFieldReceipt(r),r);assert.throws(()=>validateFieldReceipt({...r,schema:'CCAI-origin-export-receipt-v2'}),/RECU/);
});
test('field manifest allows only three field sources; rejects operational keys and sources, empty archive',()=>{
 assert.equal(validateFieldManifest(manifest()).rowCount,1);assert.throws(()=>validateFieldManifest(m0()),/SOURCES/);
 let m=manifest();m.local[0]={key:LOCAL_KEYS[0],present:true,value:'private'};assert.throws(()=>validateFieldManifest(m),/SOURCES/);
 m=manifest();const d=m.databases.find(x=>![ACTIVITY_DB,REPORT_DB,ROUTE_DB].includes(x.name));d.version=1;d.stores=DATABASES.find(x=>x.name===d.name).stores.map(name=>({name,keyPath:null,autoIncrement:false,indexes:[],count:0}));assert.throws(()=>validateFieldManifest(m),/SOURCES|MANIFESTE|STORE/);
});
test('proposed inventory classifies exact field names separately and never enables operational export',()=>{
 const input=[ACTIVITY_DB,REPORT_DB,FIELD_PREFIX+'journal',FIELD_COPY_DB,'ccai-unknown'].map(name=>({name,version:1}));
 const v=partitionFieldInventory(input,[]);assert.equal(v.fieldDatabaseCount,2);assert.equal(v.fieldBackupSeparateRequired,true);assert.equal(v.operationalExportAuthorized,false);assert.equal(v.operationalAdmissionAuthorized,false);assert.deepEqual(v.operationalInventory.unknownDatabases,['ccai-unknown']);assert.equal(v.unpartitionedInventory.excludedFixtureCount,0);assert.ok(classifyNames(input,[]).unknownDatabases.includes(FIELD_COPY_DB));
 assert.throws(()=>partitionFieldInventory([...input,{name:FIELD_PREFIX+'other',version:1}],[]),/NOM-INCONNU/);assert.throws(()=>partitionFieldInventory([{name:FIELD_COPY_DB,version:2}],[]),/VERSION/);assert.throws(()=>partitionFieldInventory([...input,input[0]],[]),/INVENTAIRE/);
 assert.throws(()=>createFieldArchiveBank({explicit:true}),/LOCAL-UNIQUEMENT/);
});
