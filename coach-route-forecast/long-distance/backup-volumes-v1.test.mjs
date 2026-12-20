import test from 'node:test';
import assert from 'node:assert/strict';
import {createBackupVolumes,readBackupVolumes,orderBackupVolumes,MAX_VOLUME_BYTES} from './backup-volumes-v1.mjs';
import {fingerprint} from '../../supplement/container.mjs';
const pass='synthetic only long password',opts={explicit:true,volumeBytes:65536,beforeFinish:async()=>({kind:'fixture'})};
const gather=async(blob,options=opts)=>{const a=[];for await(const r of createBackupVolumes(blob,pass,options))a.push(r.file);return a};
const read=(files,password=pass,options={})=>readBackupVolumes(files,password,{explicit:true,onPart:()=>{},...options});
test('independent encrypted volumes authenticate exact order, finish and set identity',async()=>{
 const b=new Blob([new Uint8Array(100000).fill(42)]),a=await gather(b),other=await gather(b),parts=[];
 assert.equal(a.length,3);const r=await read(a,pass,{onPart:x=>parts.push(x)});assert.equal(r.volumeCount,2);assert.equal(r.totalBytes,b.size);assert.deepEqual(r.meta,{kind:'fixture'});assert.equal(await fingerprint(new Blob(parts)),await fingerprint(b));
 for(const files of [[a[1],a[0],a[2]],[a[0],a[2]],[a[0],a[1]],[a[0],other[1],a[2]],[a[0],a[0],a[2]],[...a,a[2]]])await assert.rejects(read(files),/VOLUME-/);
 const bad=new Uint8Array(await a[1].arrayBuffer());bad[bad.length-1]^=1;await assert.rejects(read([a[0],new Blob([bad]),a[2]]),/AUTH/);await assert.rejects(read(a,'wrong synthetic password'),/AUTH/);
});
test('interruption or source conflict produces no closing volume',async()=>{
 const b=new Blob([new Uint8Array(100000)]),c=new AbortController();let n=0;
 await assert.rejects(async()=>{for await(const v of createBackupVolumes(b,pass,{...opts,signal:c.signal})){assert.equal(v.final,false);n++;c.abort()}},/INTERROMPU/);assert.equal(n,1);
 n=0;await assert.rejects(async()=>{for await(const v of createBackupVolumes(b,pass,{...opts,beforeFinish:()=>{throw Error('SOURCE-CHANGED')}})){assert.equal(v.final,false);n++}},/SOURCE-CHANGED/);assert.equal(n,2);
 n=0;await assert.rejects(async()=>{for await(const v of createBackupVolumes(b,pass,{...opts,confirmFinish:()=>{throw Error('SOURCE-CHANGED-LATE')}})){assert.equal(v.final,false);n++}},/SOURCE-CHANGED-LATE/);assert.equal(n,2)
});
test('actual authenticated transport of 264 MiB, no whole-file read or aggregate output retention',async()=>{
 const block=new Uint8Array(8*1024**2).fill(93),b=new Blob(Array.from({length:33},()=>block));assert.ok(b.size>256*1024**2);
 b.arrayBuffer=b.text=()=>{throw Error('whole file read')};let count=0,total=0;
 async function* input(){for await(const v of createBackupVolumes(b,pass,{...opts,volumeBytes:MAX_VOLUME_BYTES}))yield v.file}
 const r=await read(input(),pass,{onPart:async(piece,{index})=>{assert.equal(index,count++);assert.ok(piece.size<=MAX_VOLUME_BYTES);assert.equal(await fingerprint(piece),await fingerprint(b.slice(total,total+piece.size)));total+=piece.size}});
 assert.equal(r.totalBytes,b.size);assert.equal(total,b.size);assert.equal(r.volumeCount,9);
});

test('authenticated ordering ignores names and refuses mixed, duplicate or incomplete selection',async()=>{
 const b=new Blob([new Uint8Array(100000).fill(17)]),a=await gather(b),other=await gather(b);
 const files=[new File([a[2]],'some-other-name'),new File([a[0]],'3.txt'),new File([a[1]],'1.ccav')];
 const r=await orderBackupVolumes(files,pass,{explicit:true});assert.equal(r.volumeCount,2);assert.equal(r.totalBytes,b.size);assert.equal(r.files[0],files[1]);assert.equal(r.files[2],files[0]);assert.equal((await read(r.files)).complete,true);
 for(const selected of [[a[0],a[2]],[a[0],a[0],a[2]],[a[0],other[1],a[2]]])await assert.rejects(orderBackupVolumes(selected,pass,{explicit:true}),/VOLUME-/);
 await assert.rejects(orderBackupVolumes(files,'wrong synthetic password',{explicit:true}),/AUTH/);
});
