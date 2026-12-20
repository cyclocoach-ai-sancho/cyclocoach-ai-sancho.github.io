// Manifest of individually sealed V4 packs; a bounded set is not a nationwide limit.
import {verifyPackV4,canonicalV4,digestText,DEFAULT_MAX_PACK_BYTES,rebuildV4FromPacks} from './pack-v4.mjs';
import {revisionKeyV4} from './map-catalog-v4.mjs';
import {validBox} from '../legacy/package.mjs';
const schema='cyclocoach-map-set-v4-v1',enc=new TextEncoder(),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),ck=(b,m)=>{if(!b)throw Error(m)};
const guard=()=>({sourceAuthenticityProven:false,sourceClosureProven:false,networkCompletenessProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
const descriptor=m=>[m.dataset,m.snapshot,m.source,m.profile],same=(a,b)=>canonicalV4(a)===canonicalV4(b);
const keys=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const idOK=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$/.test(x);
function entry(meta,rawSha256){return {id:meta.id,bbox:meta.bbox,bytes:meta.bytes,packSha256:meta.sha256,rawSha256}}
function validate(body){
 ck(keys(body,['schema','descriptor','records','encodedBytes'])&&body.schema===schema&&Array.isArray(body.descriptor)&&body.descriptor.length===4&&body.descriptor.every(x=>typeof x==='string'&&x.length>0)&&body.descriptor[3]==='road-exclusion-v4'&&/^osm-[a-f0-9]{64}$/.test(body.descriptor[0])&&Array.isArray(body.records)&&body.records.length>0,'V4-SET-STRUCTURE');
 let sum=0,last='';for(const e of body.records){ck(keys(e,['id','bbox','bytes','packSha256','rawSha256'])&&idOK(e.id)&&e.id>last&&validBox(e.bbox)&&Number.isSafeInteger(e.bytes)&&e.bytes>0&&e.bytes<=DEFAULT_MAX_PACK_BYTES&&hex(e.packSha256)&&hex(e.rawSha256),'V4-SET-RECORD');sum+=e.bytes;ck(Number.isSafeInteger(sum),'V4-SET-CAPACITY');last=e.id}
 ck(sum===body.encodedBytes,'V4-SET-SIZE')
}
export async function sealMapSetV4(raws){
 ck(Array.isArray(raws)&&raws.length,'V4-SET-EMPTY');const records=[],ids=new Set();let desc=null,encodedBytes=0;
 for(const raw of raws){const {meta}=await verifyPackV4(raw),d=descriptor(meta);if(desc===null)desc=d;ck(same(desc,d)&&!ids.has(meta.id),'V4-SET-MIXED-OR-DUPLICATE');ids.add(meta.id);records.push(entry(meta,await digestText(raw)));encodedBytes+=meta.bytes}
 records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);const body={schema,descriptor:desc,records,encodedBytes};validate(body);const out=canonicalV4({body,sha256:await digestText(canonicalV4(body))});ck(enc.encode(out).length<=DEFAULT_MAX_PACK_BYTES,'V4-SET-SIZE');return out
}
export async function verifyMapSetV4(raw,{expectedManifestSha}={}){
 ck(typeof raw==='string'&&raw.length<=DEFAULT_MAX_PACK_BYTES&&enc.encode(raw).length<=DEFAULT_MAX_PACK_BYTES&&hex(expectedManifestSha),'V4-SET-PARAMETERS');
 ck(await digestText(raw)===expectedManifestSha,'V4-SET-EXTERNAL-DIGEST');const p=JSON.parse(raw);ck(keys(p,['body','sha256'])&&hex(p.sha256),'V4-SET-ENVELOPE');validate(p.body);ck(await digestText(canonicalV4(p.body))===p.sha256,'V4-SET-DIGEST');return {body:p.body,manifestSha:expectedManifestSha,...guard()}
}
async function matchRecord(raw,record,desc){const {meta}=await verifyPackV4(raw);ck(same(descriptor(meta),desc)&&same(entry(meta,await digestText(raw)),record),'V4-SET-PACK-MISMATCH');return meta}
const active=signal=>ck(!signal?.aborted,'V4-SET-INTERRUPTED');
export async function installMapSetV4(catalog,manifest,provider,{expectedManifestSha,explicit=false,signal}={}){
 ck(explicit===true&&typeof provider==='function','V4-SET-CONSENTEMENT');active(signal);
 const {body}=await verifyMapSetV4(manifest,{expectedManifestSha});let revision=null,installed=0,reused=0;
 for(const record of body.records){active(signal);const raw=await provider(record.id);active(signal);const meta=await matchRecord(raw,record,body.descriptor),r=await catalog.install(raw,{expectedSha:meta.sha256,explicit:true});const expected=await revisionKeyV4(meta);ck(r.revision===expected&&r.id===meta.id,'V4-SET-CATALOG-REVISION');if(revision===null)revision=expected;ck(revision===expected,'V4-SET-MIXED-REVISION');if(r.alreadyPresent)reused++;else installed++}
 // Completion means all exact manifest entries were re-read, not all national map data.
 for(const record of body.records){active(signal);const found=await catalog.readPack(revision,record.id);ck(found,'V4-SET-READBACK');await matchRecord(found.raw,record,body.descriptor)}
 active(signal);return {revision,manifestSha:expectedManifestSha,packCount:body.records.length,installed,reused,encodedBytes:body.encodedBytes,manifestInstallationCompleted:true,...guard()}
}
export async function rebuildInstalledSetV4(catalog,manifest,{expectedManifestSha,maxLoadBytes=32*1024*1024,signal}={}){
 const {body}=await verifyMapSetV4(manifest,{expectedManifestSha});ck(Number.isSafeInteger(maxLoadBytes)&&maxLoadBytes>0&&body.encodedBytes<=maxLoadBytes,'V4-SET-WORKING-BUDGET');
 const [dataset,snapshot,source,profile]=body.descriptor,revision=await revisionKeyV4({dataset,snapshot,source,profile}),raws=[];
 for(const record of body.records){active(signal);const found=await catalog.readPack(revision,record.id);ck(found,'V4-SET-INCOMPLETE');await matchRecord(found.raw,record,body.descriptor);raws.push(found.raw)}
 active(signal);const built=await rebuildV4FromPacks(raws);active(signal);return {...built,revision,manifestSha:expectedManifestSha,...guard()}
}
