import {validateV4DatabaseRows} from './v4-backup-validation.mjs';
import {DATABASES,LOCAL_KEYS,inspectOrigin,readDatabase,validateExtendedStoreSchemas,EXTENDED,ACTIVITY_DB,REPORT_DB,ROUTE_DB} from './inventory-v6.mjs';
import {encodeRecord} from './record-v3.mjs';
import {decodeRecord} from './record-v3-readable-v1.mjs';
import {validateNativeActivityRows} from './native-activity-validation-v1.mjs';
import {validateRouteContextRows} from './route-context-validation-v1.mjs';
import {validateCoachReportRows,emptyNativeStores} from './coach-report-validation-v1.mjs';
import {assertExactBlob,confirmSecret} from '../coach-route-forecast/long-distance/verified-seal-v1.mjs';
import {createVerifiedBackupVolumes} from '../coach-route-forecast/long-distance/backup-volumes-verified-v1.mjs';
const schema='CCAI-origin-snapshot-v6',MAGIC=new TextEncoder().encode('CCAISNP6'),ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted;
const noUnknown=i=>i.unknownDatabases.length===0&&i.unknownLocalKeys.length===0;
const sizeFrame=blob=>{const head=new Uint8Array(8);new DataView(head.buffer).setBigUint64(0,BigInt(blob.size),true);return [head,blob]};
const safeSize=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const path=p=>p===null||typeof p==='string'||Array.isArray(p)&&p.every(k=>typeof k==='string');
const sameKeys=(o,keys)=>o&&typeof o==='object'&&Object.keys(o).sort().join('|')===keys.slice().sort().join('|');
export function validateManifest(m){
 ck(sameKeys(m,['schema','databases','local','rowCount'])&&m.schema===schema&&Array.isArray(m.databases)&&m.databases.length===DATABASES.length&&Array.isArray(m.local)&&m.local.length===LOCAL_KEYS.length&&safeSize(m.rowCount),'MANIFESTE');
 let count=0;
 for(let i=0;i<DATABASES.length;i++){
  const d=m.databases[i],expected=DATABASES[i];ck(sameKeys(d,['name','version','stores'])&&d.name===expected.name&&(d.version===null||d.version===1)&&Array.isArray(d.stores),'MANIFESTE-BASE');
  if(d.version===null){ck(d.stores.length===0,'MANIFESTE-ABSENCE');continue}
  ck(exact(d.stores.map(s=>s.name),expected.stores),'MANIFESTE-STORES');
  validateExtendedStoreSchemas(d.name,d.stores);
  for(const s of d.stores){ck(sameKeys(s,['name','keyPath','autoIncrement','indexes','count'])&&path(s.keyPath)&&typeof s.autoIncrement==='boolean'&&Array.isArray(s.indexes)&&safeSize(s.count),'MANIFESTE-STORE');
   const seen=new Set();for(const x of s.indexes){ck(sameKeys(x,['name','keyPath','unique','multiEntry'])&&typeof x.name==='string'&&!seen.has(x.name)&&path(x.keyPath)&&x.keyPath!==null&&typeof x.unique==='boolean'&&typeof x.multiEntry==='boolean','MANIFESTE-INDEX');seen.add(x.name)}
   count+=s.count;ck(safeSize(count),'MANIFESTE-NOMBRE');
  }
 }
 for(let i=0;i<LOCAL_KEYS.length;i++){const x=m.local[i];ck(sameKeys(x,['key','present','value'])&&x.key===LOCAL_KEYS[i]&&typeof x.present==='boolean'&&(x.present?typeof x.value==='string':x.value===null),'MANIFESTE-LOCAL')}
 ck(count===m.rowCount,'MANIFESTE-NOMBRE');return m;
}
// Materializes record Blobs, not a proven bounded-RAM export. A failure never emits a closing volume.
// Each source database is read in a single readonly transaction; cross-database atomicity is not claimed.
export async function captureSnapshot({explicit=false,idleConfirmed=false,idb=globalThis.indexedDB,storage=globalThis.localStorage,signal,progress=()=>{}}={}){
 ck(explicit===true&&idleConfirmed===true&&active(signal),'CONSENTEMENT-ARRET-AUTRES-ONGLETS');
 const before=await inspectOrigin({explicit:true,idb,storage});ck(noUnknown(before),'SOURCES-NON-QUALIFIEES');
 const manifest={schema,databases:[],local:[],rowCount:0},frames=[];let nativeStores=null,reportStores=null,routeStores=null;
 for(const a of before.databases){ck(active(signal),'INTERROMPU');const d={name:a.name,version:a.version,stores:[]};manifest.databases.push(d);
  if(a.version!==null){
   const stores=await readDatabase(idb,a,{signal});if(a.name===ACTIVITY_DB)nativeStores=stores;if(a.name===REPORT_DB)reportStores=stores;if(a.name===ROUTE_DB)routeStores=stores;
   for(const {rows,...s} of stores){d.stores.push({...s,count:rows.length});for(const row of rows){ck(active(signal),'INTERROMPU');frames.push(...sizeFrame(encodeRecord(row)));manifest.rowCount++}}
  }
  progress(manifest.databases.length,before.databases.length,'inventaire');
 }
 if(reportStores)await validateCoachReportRows(nativeStores??emptyNativeStores(),reportStores,{signal});
 if(routeStores)await validateRouteContextRows(nativeStores??emptyNativeStores(),routeStores,{signal});
 for(const x of before.localKeys){const value=storage.getItem(x.key);ck(x.present===(value!==null),'LOCAL-MODIFIE');manifest.local.push({...x,value})}
 const after=await inspectOrigin({explicit:true,idb,storage});ck(noUnknown(after)&&exact(before,after),'INVENTAIRE-MODIFIE');
 validateManifest(manifest);ck(active(signal),'INTERROMPU');return {blob:new Blob([MAGIC,...sizeFrame(encodeRecord(manifest)),...frames]),manifest,atomicAcrossDatabases:false,activationAuthorized:false};
}
// Read exact bytes of every independent frame; no acceptance of truncation or trailing bytes.
export function tagged(e,phase,row){
 const msg=String(e?.message??''),safe=/^[A-Z0-9-]{1,90}$/.test(msg)?msg:(e?.name==='TypeError'?'TYPE-ERROR':e?.name==='NotReadableError'?'NOT-READABLE':e?.name==='QuotaExceededError'?'QUOTA':e?.name==='DataCloneError'?'DATA-CLONE':'ERREUR');
 return Error(phase+'-LIGNE-'+row+'-'+safe,{cause:e});
}
export async function parseSnapshot(blob,{signal,onManifest=()=>{},onRecord=()=>{},idb=globalThis.indexedDB,binaryMode='copy'}={}){
 ck(blob instanceof Blob&&blob.size>16,'ARCHIVE-TAILLE');const h=new Uint8Array(await blob.slice(0,8).arrayBuffer());ck(MAGIC.every((v,i)=>h[i]===v),'ARCHIVE-FORMAT');let offset=8,ordinal=0;
 async function frame(){ck(active(signal)&&offset+8<=blob.size,'INTERROMPU-OU-TRONQUE');const n=Number(new DataView(await blob.slice(offset,offset+8).arrayBuffer()).getBigUint64(0,true));offset+=8;ck(safeSize(n)&&n>0&&n<=blob.size-offset,'ARCHIVE-TRONQUE');const b=blob.slice(offset,offset+n);offset+=n;return b}
 const mf=await frame(),manifest=validateManifest(await decodeRecord(mf,{signal,binaryMode}));await assertExactBlob(mf,encodeRecord(manifest),{active:()=>active(signal)});await onManifest(manifest,mf);
 let nativeStores=null;
 for(const d of manifest.databases){const extended=EXTENDED.some(x=>x.name===d.name)&&d.version!==null,native=d.name===ACTIVITY_DB&&d.version!==null,coach=d.name===REPORT_DB&&d.version!==null,route=d.name===ROUTE_DB&&d.version!==null,v4=[];for(const s of d.stores){let prev,hasPrev=false;const rows=[];
  for(let i=0;i<s.count;i++){let raw,row;try{raw=await frame();row=await decodeRecord(raw,{signal,binaryMode})}catch(e){throw tagged(e,'LECTURE',ordinal+1)};ck(Array.isArray(row)&&row.length===2&&0 in row&&1 in row,'ARCHIVE-LIGNE');
   try{ck(idb.cmp(row[0],row[0])===0&&(!hasPrev||idb.cmp(prev,row[0])<0),'ARCHIVE-CLE')}catch{throw Error('ARCHIVE-CLE')}
   prev=row[0];hasPrev=true;try{await assertExactBlob(raw,encodeRecord(row),{active:()=>active(signal)})}catch(e){throw tagged(e,'COMPARAISON',ordinal+1)};
   if(extended||native||coach||route)rows.push(row);try{await onRecord({ordinal,database:d.name,store:s.name,key:row[0],value:row[1]},raw)}catch(e){throw tagged(e,'ENREGISTREMENT',ordinal+1)}ordinal++;
  }
  if(extended||native||coach||route)v4.push({name:s.name,rows});
 }if(extended)await validateV4DatabaseRows(d.name,v4);if(native){await validateNativeActivityRows(v4,{signal});nativeStores=v4}if(coach)await validateCoachReportRows(nativeStores??emptyNativeStores(),v4,{signal});if(route)await validateRouteContextRows(nativeStores??emptyNativeStores(),v4,{signal})}
 ck(active(signal)&&offset===blob.size&&ordinal===manifest.rowCount,'ARCHIVE-INCOMPLETE-OU-SUPPLEMENTAIRE');return manifest;
}

export async function* exportOriginSnapshot(password,confirmation,options={}){
 confirmSecret(password,confirmation);const first=await captureSnapshot(options);
 const verifySource=async()=>{const later=await captureSnapshot(options);await assertExactBlob(first.blob,later.blob,{active:()=>active(options.signal)});};
 // Before closing, check a second complete capture; again after encrypt/decrypt closing record.
 yield* createVerifiedBackupVolumes(first.blob,password,confirmation,{explicit:options.explicit===true,signal:options.signal,volumeBytes:options.volumeBytes,
  progress:options.progress,beforeFinish:async()=>{await verifySource();return {schema,rows:first.manifest.rowCount,databases:first.manifest.databases.filter(d=>d.version!==null).length,sourceByteComparison:true,atomicAcrossDatabases:false}},
  confirmFinish:verifySource});
}
export const SNAPSHOT_SCHEMA=schema;
