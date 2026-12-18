import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectEnvelope} from './preflight.mjs';
const enc=new TextEncoder(),hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
async function fixture(change=(h,p)=>[h,p]){
 const parts=[enc.encode('dummy archive json'),enc.encode('dummy archive zip'),enc.encode('dummy index'),enc.encode('dummy fit bytes long enough')];
 const ids=await Promise.all(parts.map(hex));
 const h={schema:'R9N-private-backup-v1',base:ids.slice(0,3),catalog:[ids[0],ids[1],ids[2]],json:parts[0].length,zip:parts[1].length,index:parts[2].length,fits:[{id:ids[3],size:parts[3].length}]};
 const [header,data]=change(h,parts);
 const json=enc.encode(JSON.stringify(header)),p=new Uint8Array(12);p.set(enc.encode('CCAI9N1\n'));new DataView(p.buffer).setUint32(8,json.length,true);
 return new Blob([p,json,...data]);
}
test('R22A exact bytes prove originals but not full catalogue',async()=>{const r=await inspectEnvelope(await fixture());assert.deepEqual(r,{status:'BYTES_VERIFIED',originals:4,independentFITs:1,fullCatalogVerified:false,restoreAuthorized:false})});
test('R22A altered archive or FIT rejected',async()=>{for(const i of [0,1,2,3]){const r=await inspectEnvelope(await fixture((h,p)=>{p[i][0]^=1;return [h,p]}));assert.equal(r.status,'HASH')}});
test('R22A truncated and trailing bytes refused',async()=>{const b=await fixture();assert.equal((await inspectEnvelope(b.slice(0,-1))).status,'LENGTH');assert.equal((await inspectEnvelope(new Blob([b,'x']))).status,'LENGTH')});
test('R22A duplicate original IDs rejected',async()=>{const b=await fixture((h,p)=>{h.fits.push({...h.fits[0]});p.push(p[3]);return [h,p]});assert.equal((await inspectEnvelope(b)).status,'DUPLICATE')});
test('R22A cancellation halts before claiming integrity',async()=>{let on=true;const r=await inspectEnvelope(await fixture(),{active:()=>on,progress:()=>{on=false}});assert.equal(r.status,'INTERRUPTED')});
test('R22A incorrect header schema/length rejected',async()=>{assert.equal((await inspectEnvelope(await fixture((h,p)=>[{...h,schema:'other'},p]))).status,'INVENTORY');assert.equal((await inspectEnvelope(await fixture((h,p)=>[{...h,json:0},p]))).status,'INVENTORY')});
