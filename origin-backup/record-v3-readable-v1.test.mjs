import test from 'node:test';import assert from 'node:assert/strict';
import {encodeRecord as originalEncode,decodeRecord as oldDecode} from './record-v3.mjs';
import {decodeRecord,detachBinary} from './record-v3-readable-v1.mjs';
import {assertExactBlob} from '../coach-route-forecast/long-distance/verified-seal-v1.mjs';
test('V3 byte compatibility for Blob and File even when Response.blob fails',async()=>{
 const raw=originalEncode(['key',{blob:new Blob([new Uint8Array(5*1024**2).fill(17)],{type:'application/octet-stream'}),file:new File([new Uint8Array(1234).fill(3)],'fixture.fit',{lastModified:12345,type:'application/octet-stream'}),text:'abc'.repeat(25000)}]);
 const original=Response.prototype.blob;Response.prototype.blob=async()=>{throw new TypeError('Failed to fetch')};
 try{
  await assert.rejects(oldDecode(raw),/Failed to fetch/);
  for(const binaryMode of ['view','copy']){const r=await decodeRecord(raw,{binaryMode});await assertExactBlob(raw,originalEncode(r));assert.equal(r[1].file.name,'fixture.fit');assert.equal(r[1].file.lastModified,12345);assert.equal(r[1].blob.type,'application/octet-stream')}
 }finally{Response.prototype.blob=original}
});
test('refuse abort and exact chunk failure with diagnostic',async()=>{
 const ac=new AbortController();ac.abort();await assert.rejects(detachBinary(new Blob(['x']),{signal:ac.signal}),/INTERROMPU/);
 const b=new Blob([new Uint8Array(3*1024**2)]);const real=b.slice.bind(b);b.slice=(a,z)=>{const part=real(a,z);if(a>0)part.arrayBuffer=async()=>{throw new DOMException('lost','NotReadableError')};return part};
 await assert.rejects(detachBinary(b),/BINAIRE-BLOC-2-NOTREADABLEERROR/);
});
