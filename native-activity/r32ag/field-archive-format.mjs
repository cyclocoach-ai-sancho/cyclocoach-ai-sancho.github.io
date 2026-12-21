// Domain-separated encrypted field archive: existing authenticated volume
// transport, distinct authenticated closing schema AND distinct inner magic.
// The contained V6 stream is never exposed as an operational archive.
import {SNAPSHOT_SCHEMA,validateManifest} from '../../origin-backup/snapshot-v6.mjs';
import {ACTIVITY_DB,REPORT_DB,ROUTE_DB} from '../../origin-backup/inventory-v6.mjs';
export const FIELD_ARCHIVE_SCHEMA='CCAI-field-snapshot-v1';
export const FIELD_RECEIPT_SCHEMA='CCAI-field-export-receipt-v1';
export const FIELD_PURPOSE='FIELD-TEST-NON-OPERATIONAL';
const MAGIC=new TextEncoder().encode('CCAIFLD1'),dbs=new Set([ACTIVITY_DB,REPORT_DB,ROUTE_DB]),ck=(b,m)=>{if(!b)throw Error(m)};
const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===list.slice().sort().join('|');
const count=n=>Number.isSafeInteger(n)&&n>=0,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function validateFieldManifest(m){
 validateManifest(m);
 const present=m.databases.filter(d=>d.version!==null);
 ck(present.length>0&&m.rowCount>0&&present.every(d=>dbs.has(d.name))&&m.local.every(x=>x.present===false&&x.value===null),'TERRAIN-ARCHIVE-SOURCES');
 return m
}
export function makeFieldClosing(m){
 validateFieldManifest(m);
 return Object.freeze({schema:FIELD_ARCHIVE_SCHEMA,innerSchema:SNAPSHOT_SCHEMA,purpose:FIELD_PURPOSE,rows:m.rowCount,databases:m.databases.filter(d=>d.version!==null).length,sourceByteComparison:true,atomicAcrossDatabases:false})
}
export function validateFieldClosing(c,m=null){
 ck(keys(c,['schema','innerSchema','purpose','rows','databases','sourceByteComparison','atomicAcrossDatabases'])&&c.schema===FIELD_ARCHIVE_SCHEMA&&c.innerSchema===SNAPSHOT_SCHEMA&&c.purpose===FIELD_PURPOSE&&count(c.rows)&&c.rows>0&&count(c.databases)&&c.databases>0&&c.databases<=dbs.size&&c.sourceByteComparison===true&&c.atomicAcrossDatabases===false,'TERRAIN-ARCHIVE-DOMAINE');
 if(m){const e=makeFieldClosing(m);ck(c.rows===e.rows&&c.databases===e.databases,'TERRAIN-ARCHIVE-CLOTURE')}
 return c
}
export function wrapFieldPayload(v6){ck(v6 instanceof Blob&&v6.size>16,'TERRAIN-ARCHIVE-TAILLE');return new Blob([MAGIC,v6])}
export async function unwrapFieldPayload(blob){
 ck(blob instanceof Blob&&blob.size>MAGIC.length+16,'TERRAIN-ARCHIVE-TAILLE');
 const h=new Uint8Array(await blob.slice(0,MAGIC.length).arrayBuffer());ck(MAGIC.every((x,i)=>h[i]===x),'TERRAIN-ARCHIVE-MAGIC');
 return blob.slice(MAGIC.length)
}
export function validateFieldReceipt(r){
 ck(keys(r,['schema','format','purpose','volumeCount','closingFingerprint'])&&r.schema===FIELD_RECEIPT_SCHEMA&&r.format===FIELD_ARCHIVE_SCHEMA&&r.purpose===FIELD_PURPOSE&&Number.isSafeInteger(r.volumeCount)&&r.volumeCount>=1&&hex(r.closingFingerprint),'TERRAIN-RECU');
 return r
}
