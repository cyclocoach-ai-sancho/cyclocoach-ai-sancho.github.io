import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprintOriginal,ORIGINAL_SCHEME} from './original-v1.mjs';
test('exact bytes, stable across Blob boundaries, versioned chunk fingerprint',async()=>{
 const a=new Uint8Array(1024*1024+5);a[10]=42;
 const x=await fingerprintOriginal(new Blob([a])),y=await fingerprintOriginal(new Blob([a.slice(0,77),a.slice(77)]));
 assert.deepEqual(x,y);assert.equal(x.chunks,2);assert.equal(x.bytes,a.length);assert.equal(x.scheme,ORIGINAL_SCHEME);
 a[a.length-1]=1;assert.notEqual((await fingerprintOriginal(new Blob([a]))).digest,x.digest);
});
test('large original: bounded reads, empty and invalid originals refused',async()=>{
 const chunk=new Uint8Array(1024*1024),blob=new Blob(Array(22).fill(chunk));
 const f=await fingerprintOriginal(blob);assert.equal(f.chunks,22);assert.equal(f.bytes,22*1024*1024);
 await assert.rejects(fingerprintOriginal(new Blob([])));await assert.rejects(fingerprintOriginal('GPX'));
});
