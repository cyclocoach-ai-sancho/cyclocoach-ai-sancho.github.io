import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareBundle} from './legacy/banc-r8f2-stockage/sources.mjs';
import {hash} from './legacy/banc-r8f2-stockage/storage.mjs';
import {crc32} from './legacy/banc-r8b-sources/zip.mjs';
import {qualifiedFixture} from './legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
import {buildCatalog} from './legacy/banc-r9j-collection/collection.mjs';
import {sourceIdentity} from './legacy/banc-r9a-contexte/context.mjs';
import {makeBackup,reviewBackup} from './legacy/banc-r9n-backup/backup.mjs';
import {validateMigration} from './validate.mjs';
function stored(name,raw){
 const n=new TextEncoder().encode(name),b=new Uint8Array(raw),l=30+n.length+b.length,c=46+n.length,out=new Uint8Array(l+c+22),v=new DataView(out.buffer),u16=(p,x)=>v.setUint16(p,x,true),u32=(p,x)=>v.setUint32(p,x,true),crc=crc32(b);
 u32(0,0x04034b50);u16(4,20);u32(14,crc);u32(18,b.length);u32(22,b.length);u16(26,n.length);out.set(n,30);out.set(b,30+n.length);
 u32(l,0x02014b50);u16(l+4,20);u16(l+6,20);u32(l+16,crc);u32(l+20,b.length);u32(l+24,b.length);u16(l+28,n.length);out.set(n,l+46);u32(l+c,0x06054b50);u16(l+c+8,1);u16(l+c+10,1);u32(l+c+12,c);u32(l+c+16,l);return out.buffer;
}
const hex=x=>Array.from(new Uint8Array(x),n=>n.toString(16).padStart(2,'0')).join(''),date='2026-12-18';
async function fixture(){
 const raw=qualifiedFixture({elapsed:100}),id=await hash(raw),doc={format:'CycloCoach',version:1,settings:[{id:'profile',value:{rest:50,threshold:150,max:180}}],rides:[{id,fit:hex(raw)}]};
 const seed=await prepareBundle(new Blob([JSON.stringify(doc)]),new Blob([stored('test.fit',raw)]));
 const files=[new Blob([qualifiedFixture({start:1165402800})])],catalog=await buildCatalog(seed,files),head={schema:'R9K-head-v1',base:[...sourceIdentity(seed)],catalog:[...catalog.source],count:1};
 return makeBackup(seed,{files,catalog,head});
}
test('R22B real fictitious FITs verify against exact historical validator',async()=>{const file=await fixture();const old=await reviewBackup(file,date);const r=await validateMigration(file,date);assert.equal(r.status,'VALIDATED');assert.equal(r.activities,old.report.activities);assert.equal(r.activities,2);assert.equal(r.independentFITs,1);assert.equal(r.restoreAuthorized,false)});
test('R22B altered backup refused and never writes',async()=>{const f=await fixture(),b=new Uint8Array(await f.slice(-1).arrayBuffer());b[0]^=1;assert.equal((await validateMigration(new Blob([f.slice(0,-1),b]),date)).status,'HASH')});
test('R22B valid byte framing but altered catalogue cannot pass full validation',async()=>{const f=await fixture(),prefix=await f.slice(0,12).arrayBuffer(),n=new DataView(prefix).getUint32(8,true),h=JSON.parse(await f.slice(12,12+n).text());h.catalog[0]='0'.repeat(64);const h2=new TextEncoder().encode(JSON.stringify(h));new DataView(prefix).setUint32(8,h2.length,true);assert.equal((await validateMigration(new Blob([prefix,h2,f.slice(12+n)]),date)).status,'REVIEW')});
test('R22B interruption before full catalogue prevents validation',async()=>{const f=await fixture();let active=true;const r=await validateMigration(f,date,{active:()=>active,progress:(phase,n,total)=>{if(phase==='bytes'&&n===total)active=false}});assert.equal(r.status,'INTERRUPTED')});
