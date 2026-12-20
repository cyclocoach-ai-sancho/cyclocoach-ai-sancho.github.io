import test from 'node:test';
import assert from 'node:assert/strict';
import {withVolumeSpool,cleanupVolumeSpool} from './volume-spool-v1.mjs';
function fake({failWrite=false,busy=false}={}){
 const files=new Map([['stage-'+'a'.repeat(32)+'.tmp',{kind:'file',blob:new Blob(['stale'])}],['keep.txt',{kind:'file',blob:new Blob(['keep'])}],['stage-'+'b'.repeat(32)+'.tmp',{kind:'directory'}]]);
 const missing=()=>new DOMException('missing','NotFoundError');
 const dir={async *entries(){yield* files},async removeEntry(n){if(!files.has(n))throw missing();files.delete(n)},async getFileHandle(n,{create=false}={}){if(!files.has(n)){if(!create)throw missing();files.set(n,{kind:'file',blob:new Blob()})}const row=files.get(n);return {async createWritable(){let pieces=[];return {async write(b){if(failWrite)throw new DOMException('quota','QuotaExceededError');pieces.push(b)},async close(){row.blob=new Blob(pieces);pieces=[]},async abort(){pieces=[]}}},async getFile(){return row.blob}}}};
 const storage={async getDirectory(){return {async getDirectoryHandle(){return dir}}}},locks={async request(_name,_opts,fn){return fn(busy?null:{})}};
 return {files,storage,locks};
}
test('private spool closes exact bytes, removes abandoned and current files only',async()=>{
 const {files,storage,locks}=fake(),r=await withVolumeSpool(async s=>{await s.append(new Blob(['ab']),{index:0,totalBytes:4});await s.append(new Blob(['cd']),{index:1,totalBytes:4});return (await s.finish(4)).text()},{explicit:true,storage,locks});
 assert.deepEqual(r,{result:'abcd',temporaryRemoved:true,abandonedRemoved:1,bytes:4});assert.equal(files.size,2);assert.ok(files.has('keep.txt'));assert.ok(files.has('stage-'+'b'.repeat(32)+'.tmp'));
});
test('wrong order, quota, cancellation and work failure clean temporary file; lock conflict does not delete',async()=>{
 for(const mode of ['order','quota','abort','failure']){
  const {files,storage,locks}=fake({failWrite:mode==='quota'}),c=new AbortController();
  await assert.rejects(withVolumeSpool(async s=>{await s.append(new Blob(['ab']),{index:mode==='order'?1:0,totalBytes:4});if(mode==='abort')c.abort();if(mode==='failure')throw Error('AUTH');await s.append(new Blob(['cd']),{index:1,totalBytes:4});return s.finish(4)},{explicit:true,storage,locks,signal:c.signal}));
  assert.equal(files.size,2,mode)
 }
 const {files,storage,locks}=fake({busy:true});await assert.rejects(cleanupVolumeSpool({explicit:true,storage,locks}),/OCCUPE/);assert.equal(files.size,3);
 await assert.rejects(withVolumeSpool(()=>{}, {explicit:true,storage:{},locks}),/INDISPONIBLE/);
});
