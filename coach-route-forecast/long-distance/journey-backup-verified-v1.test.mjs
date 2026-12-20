import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreJourneyBackup} from './backup-v1.mjs';
import {exportVerifiedJourneyBackup,exportVerifiedJourneyVolumes} from './journey-backup-verified-v1.mjs';
import {restoreJourneyVolumes} from './journey-backup-volumes-v1.mjs';
import {fingerprintOriginal,hashObject} from './original-v1.mjs';
import {partition,checkpoint} from './stages-v1.mjs';
import {readGPXEvents} from './gpx-stream-v1.mjs';
import {seal,unseal} from '../../supplement/container.mjs';
const pass='test only 12345678';
async function exportJourneyBackup(s,id,p,opts){const r=await exportVerifiedJourneyBackup(s,id,p,p,opts);assert.equal(r.proof.localReadbackVerified,true);assert.equal(r.proof.downloadVerified,false);return r.file}
const xml='<gpx><trk><trkseg><trkpt lat="49" lon="0"/><trkpt lat="49.001" lon="0"/></trkseg><trkseg><trkpt lat="49.002" lon="0"/></trkseg></trk></gpx>';
function memory(){let meta=null,blob=null,rows=[],progress=null,writes=0;return {
 meta:async id=>meta?.id===id?meta:null,audit:async()=>meta,original:async()=>blob,readStage:async(_id,i)=>rows[i],readProgress:async()=>progress,
 async restoreSnapshot(stream){writes++;for await(const r of stream){if(r.kind==='original'){blob=r.blob;const f=await fingerprintOriginal(blob);meta={id:await hashObject(['CCAI-long-journey-v1',f.scheme,f.digest,r.selection]),originalDigest:f.digest,originalBytes:f.bytes,originalScheme:f.scheme,selection:r.selection,status:'stored'}}else if(r.kind==='stage')rows.push(r.stage);else{meta={...meta,stageCount:r.stageCount,tailDigest:r.tailDigest,lastOrdinal:rows.at(-1).body.lastOrdinal,distanceM:rows.reduce((n,x)=>n+x.body.distanceM,0)};progress=r.progress?{...r.progress,token:{...r.progress.token,restored:true}}:null}}return meta},
 get writes(){return writes}
}}
async function source(withProgress=true){const s=memory(),blob=new Blob([xml]),f=await fingerprintOriginal(blob),id=await hashObject(['CCAI-long-journey-v1',f.scheme,f.digest,'track-0']);const stages=[];for await(const stage of partition(readGPXEvents(blob,{selection:'track-0'}),{originalDigest:f.digest}))stages.push(stage);
 async function* records(){yield {kind:'original',blob,selection:'track-0'};for(const stage of stages)yield {kind:'stage',stage};yield {kind:'end',stageCount:stages.length,tailDigest:stages.at(-1).sha,progress:withProgress?{journey:id,revision:2,token:await checkpoint(stages[1],2),activationAuthorized:false,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null}:null}}
 await s.restoreSnapshot(records());return {s,id}
}
test('encrypted backup exact GPX and progress, flags and duplicate rejected',async()=>{const {s,id}=await source(),b=await exportJourneyBackup(s,id,pass,{explicit:true}),t=memory();assert.equal((await b.text()).includes(xml),false);const r=await restoreJourneyBackup(t,b,pass,{explicit:true});assert.equal(await (await t.original(id)).text(),xml);assert.equal(r.progress.token.ordinal,2);assert.equal(r.progress.revision,2);assert.equal(r.mapsRequirePreparation,true);assert.equal(r.navigationAuthorized,false);assert.equal(r.positionRequiresReconfirmation,true);await assert.rejects(restoreJourneyBackup(t,b,pass,{explicit:true}),/EXISTANTE/);assert.equal(t.writes,1)});
test('wrong password, truncation, no consent and cancellation leave destination untouched',async()=>{const {s,id}=await source(false),b=await exportJourneyBackup(s,id,pass,{explicit:true}),t=memory();await assert.rejects(restoreJourneyBackup(t,b,pass),/CONSENTEMENT/);await assert.rejects(restoreJourneyBackup(t,b,'wrong synthetic password',{explicit:true}),/AUTH/);await assert.rejects(restoreJourneyBackup(t,b.slice(0,-1),pass,{explicit:true}));const c=new AbortController();c.abort();await assert.rejects(restoreJourneyBackup(t,b,pass,{explicit:true,signal:c.signal}),/CONSENTEMENT/);assert.equal(t.writes,0);const r=await restoreJourneyBackup(t,b,pass,{explicit:true});assert.equal(r.progress,null)});
test('authenticated but inconsistent metadata rejected before staging',async()=>{const {s,id}=await source(),b=await exportJourneyBackup(s,id,pass,{explicit:true}),raw=await unseal(b,pass),h=new Uint8Array(await raw.slice(0,12).arrayBuffer()),n=new DataView(h.buffer).getUint32(8,true),m=JSON.parse(await raw.slice(12,12+n).text());m.tailDigest='a'.repeat(64);const j=new TextEncoder().encode(JSON.stringify(m));new DataView(h.buffer).setUint32(8,j.length,true);const bad=await seal(new Blob([h,j,raw.slice(12+n)]),pass),t=memory();await assert.rejects(restoreJourneyBackup(t,bad,pass,{explicit:true}),/SOURCE/);assert.equal(t.writes,0)});
test('explicit resume verifies existing prefix before passing any records to staging',async()=>{
 const {s,id}=await source(),b=await exportJourneyBackup(s,id,pass,{explicit:true}),complete=await s.meta(id),first=await s.readStage(id,0);
 const prior={...complete,status:'building',stageCount:1,tailDigest:first.sha,lastOrdinal:first.body.lastOrdinal,distanceM:first.body.distanceM};
 const target=memory();let writes=0,done=false;
 const prefix={supportsExactResume:true,meta:async x=>done?target.meta(x):prior,readStage:async(x,i)=>done?target.readStage(x,i):first,original:async()=>s.original(id),audit:async x=>done?target.audit(x):prior,readProgress:async x=>done?target.readProgress(x):null,restoreSnapshot:async(stream,opts)=>{assert.equal(opts.resumeIncomplete,true);writes++;await target.restoreSnapshot(stream);done=true;return target.meta(id)}};
 await assert.rejects(restoreJourneyBackup(prefix,b,pass,{explicit:true}),/EXISTANTE/);
 const divergent={...prefix,readStage:async()=>({...first,sha:'a'.repeat(64)})};
 await assert.rejects(restoreJourneyBackup(divergent,b,pass,{explicit:true,resumeIncomplete:true}),/PREFIXE-DIVERGENT/);assert.equal(writes,0);
 const result=await restoreJourneyBackup(prefix,b,pass,{explicit:true,resumeIncomplete:true});assert.equal(writes,1);assert.equal(result.progress.token.ordinal,2);
});

test('verified journey volumes restore exact original and progression without modifying a source',async()=>{
 const {s,id}=await source(),before=await s.meta(id),a=[];for await(const r of exportVerifiedJourneyVolumes(s,id,pass,pass,{explicit:true,volumeBytes:65536})){assert.equal(r.proof.localReadbackVerified,true);a.push(r.file)}const t=memory(),r=await restoreJourneyVolumes(t,a,pass,{explicit:true});assert.equal(await (await t.original(id)).text(),xml);assert.equal(r.progress.token.ordinal,2);assert.equal(r.activationAuthorized,false);assert.deepEqual(await s.meta(id),before);
});
