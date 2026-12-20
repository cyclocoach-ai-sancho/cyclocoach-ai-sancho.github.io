import test from 'node:test';import assert from 'node:assert/strict';
import {checkEncryptedEnvelope,createEncryptedIntake} from './picker-intake-v1.mjs';
function envelope(n=128){const b=new ArrayBuffer(40+n+16),u=new Uint8Array(b),v=new DataView(b);u.set(new TextEncoder().encode('CCAI22Q1'));v.setUint32(32,n,true);v.setUint32(36,4*1024**2,true);return b}
test('outer envelope exact length and magic',()=>{assert.doesNotThrow(()=>checkEncryptedEnvelope(envelope()));assert.throws(()=>checkEncryptedEnvelope(envelope().slice(0,-1)),/FICHIER-ENVELOPPE/);const bad=envelope();new Uint8Array(bad)[0]=0;assert.throws(()=>checkEncryptedEnvelope(bad),/FICHIER-ENVELOPPE/);assert.throws(()=>checkEncryptedEnvelope(new ArrayBuffer(1)),/FICHIER-ENVELOPPE/)});
test('explicit consent and storage required',async()=>{await assert.rejects(createEncryptedIntake({explicit:false}),/ESPACE-PRIVE/);await assert.rejects(createEncryptedIntake({explicit:true,storage:{}}),/ESPACE-PRIVE/)});
class MockDir{
 constructor(){this.children=new Map();this.kind='directory'}
 async getDirectoryHandle(n,{create=false}={}){if(!this.children.has(n)&&create)this.children.set(n,new MockDir());const h=this.children.get(n);if(!h)throw new DOMException('missing','NotFoundError');if(h.kind!=='directory')throw Error('type');return h}
 async getFileHandle(n,{create=false}={}){if(!this.children.has(n)&&create)this.children.set(n,new MockFile());const h=this.children.get(n);if(!h)throw new DOMException('missing','NotFoundError');if(h.kind!=='file')throw Error('type');return h}
 async removeEntry(n){const h=this.children.get(n);if(!h)throw new DOMException('missing','NotFoundError');if(h.kind==='directory'&&h.children.size)throw Error('not empty');this.children.delete(n)}
 async *entries(){yield* this.children.entries()}
}
class MockFile{
 constructor(){this.b=new Blob();this.kind='file'}
 async createWritable(){let b;return {write:async x=>{b=new Blob([x])},close:async()=>{this.b=b},abort:async()=>{}}}
 async getFile(){return this.b}
}
test('each picker reference read once, duplicates ignored, permission failure isolated, cleanup targeted',async()=>{
 const root=new MockDir(),storage={getDirectory:async()=>root};const own=await createEncryptedIntake({explicit:true,storage}),other=await createEncryptedIntake({explicit:true,storage});
 const raw=envelope(),selected=new Blob([raw]);let calls=0;selected.arrayBuffer=async()=>{assert.equal(++calls,1);return raw};
 assert.equal((await own.add(selected)).count,1);assert.equal(calls,1);
 const failure=new Blob([raw]);failure.arrayBuffer=async()=>{throw new DOMException('permission lost','NotReadableError')};
 await assert.rejects(own.add(failure),/FICHIER-SELECTION-ILLISIBLE/);assert.equal(own.summary().count,1);
 assert.equal((await own.add(new Blob([raw]))).duplicate,true);await other.add(new Blob([raw]));
 const stable=await own.files();assert.deepEqual(new Uint8Array(await stable[0].arrayBuffer()),new Uint8Array(raw));assert.equal(calls,1);
 assert.equal((await own.close()).temporaryEncryptedFilesRemoved,true);assert.equal(other.summary().count,1);assert.equal((await other.files()).length,1);await other.close();
 const p=await root.getDirectoryHandle('cyclocoach-r31g-encrypted-intake-v1');assert.equal(p.children.size,0);
});
test('refuse wrong envelope and interruption without accepting a selection',async()=>{
 const root=new MockDir(),intake=await createEncryptedIntake({explicit:true,storage:{getDirectory:async()=>root}});const invalid=envelope();new Uint8Array(invalid)[0]=0;
 await assert.rejects(intake.add(new Blob([invalid])),/FICHIER-ENVELOPPE/);const ac=new AbortController();ac.abort();await assert.rejects(intake.add(new Blob([envelope()]),{signal:ac.signal}),/INTERROMPU/);assert.equal(intake.summary().count,0);await intake.close();
});
