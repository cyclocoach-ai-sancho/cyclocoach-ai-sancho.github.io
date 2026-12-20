import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmSecret,sealReadback,verifySealed,assertExactBlob} from './verified-seal-v1.mjs';
import {createVerifiedBackupVolumes} from './backup-volumes-verified-v1.mjs';
import {readBackupVolumes,orderBackupVolumes} from './backup-volumes-v1.mjs';
const pass='synthetic only long password',opts={explicit:true,volumeBytes:65536,beforeFinish:async()=>({fixture:true})};
test('double confirmation, immediate authenticated readback, exact bytes and no external-storage promise',async()=>{
 assert.throws(()=>confirmSecret(pass,pass+'!'),/CONFIRMATION/);assert.throws(()=>confirmSecret('short','short'),/MOT-DE-PASSE/);assert.equal(confirmSecret(pass,pass),true);
 const original=new Blob([new Uint8Array(2*1024**2+3).fill(41)]),stages=new Set();
 const {file,proof}=await sealReadback(original,pass,{progress:(_n,_t,kind)=>stages.add(kind)});
 assert.deepEqual(proof,{localReadbackVerified:true,comparedBytes:original.size,downloadVerified:false,externalBackupVerified:false});
 assert.ok(stages.has('chiffrement')&&stages.has('dechiffrement')&&stages.has('comparaison'));
 assert.equal((await verifySealed(original,file,pass)).localReadbackVerified,true);
 await assert.rejects(verifySealed(original,file,'wrong synthetic password'),/AUTH/);
 const corrupted=new Uint8Array(await file.arrayBuffer());corrupted[corrupted.length-1]^=1;await assert.rejects(verifySealed(original,new Blob([corrupted]),pass),/AUTH/);
 const different=new Blob([new Uint8Array(original.size).fill(42)]);await assert.rejects(verifySealed(different,file,pass),/RELECTURE-OCTETS/);await assert.rejects(assertExactBlob(original,original.slice(0,-1)),/RELECTURE-TAILLE/);
});
test('authentication and comparison before releasing each compatible volume; reordered complete set restores exactly',async()=>{
 const b=new Blob([new Uint8Array(150000).map((_,i)=>i%251)]),a=[];
 for await(const v of createVerifiedBackupVolumes(b,pass,pass,opts)){
  assert.equal(v.proof.localReadbackVerified,true);assert.equal(v.proof.downloadVerified,false);assert.equal(v.proof.externalBackupVerified,false);a.push(v)
 }
 assert.equal(a.length,4);assert.equal(a.at(-1).final,true);assert.equal(a.at(-1).proof.allGeneratedVolumesReadbackVerified,true);
 assert.ok(a.slice(0,-1).every(v=>v.final===false&&!v.proof.allGeneratedVolumesReadbackVerified));
 const ordered=await orderBackupVolumes(a.map(v=>v.file).reverse(),pass,{explicit:true}),parts=[];
 const proof=await readBackupVolumes(ordered.files,pass,{explicit:true,onPart:p=>parts.push(p)});
 assert.deepEqual(proof.meta,{fixture:true});assert.equal(await assertExactBlob(b,new Blob(parts)),true);
 await assert.rejects(readBackupVolumes(ordered.files.slice(0,-1),pass,{explicit:true,onPart:()=>{}}),/INCOMPLET/);
});
test('mismatched confirmation, abort during readback or source conflict release no invalid closure',async()=>{
 const b=new Blob([new Uint8Array(150000)]);let n=0;
 await assert.rejects(async()=>{for await(const _ of createVerifiedBackupVolumes(b,pass,pass+'!',opts))n++},/CONFIRMATION/);assert.equal(n,0);
 const c=new AbortController();await assert.rejects(async()=>{for await(const _ of createVerifiedBackupVolumes(b,pass,pass,{...opts,signal:c.signal,progress:(_n,_t,kind)=>{if(kind==='comparaison')c.abort()}}))n++},/INTERROMPU|INTERRUPTED/);assert.equal(n,0);
 await assert.rejects(async()=>{for await(const r of createVerifiedBackupVolumes(b,pass,pass,{...opts,confirmFinish:()=>{throw Error('SOURCE-CHANGED')}})){assert.equal(r.final,false);n++}},/SOURCE-CHANGED/);assert.equal(n,3);
});
