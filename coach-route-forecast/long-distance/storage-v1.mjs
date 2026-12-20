// IndexedDB staged journey store. All writes are explicit; no active navigation.
import {fingerprintOriginal,hashObject,ORIGINAL_SCHEME} from './original-v1.mjs';
import {verifyStage,verifyNext,checkpoint,restore} from './stages-v1.mjs';
import {metres} from '../../coach-route-weather/legacy/gpx.mjs';
const DB='cyclocoach-long-journeys-v1',names=['journeys','originals','stages','checkpoints'];
const ck=(b,m)=>{if(!b)throw Error(m)},hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const guard=()=>({activationAuthorized:false,navigationAuthorized:false,voiceAllowed:false,cadenceTarget:null});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const req=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error??Error('LECTURE'))});
function open(name,create){return new Promise((ok,no)=>{const r=indexedDB.open(name,1);let absent=false;r.onupgradeneeded=()=>{if(!create){absent=true;r.transaction.abort();return}for(const n of names)r.result.createObjectStore(n)};r.onerror=()=>absent?ok(null):no(r.error??Error('BASE'));r.onblocked=()=>no(Error('BASE-OCCUPEE'));r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>d.close();if(d.objectStoreNames.length!==names.length||names.some(n=>!d.objectStoreNames.contains(n))){d.close();no(Error('BASE'));return}ok(d)}})}
async function tx(name,stores,mode,fn,{create=false}={}){
 const db=await open(name,create);if(!db)return null;
 try{const t=db.transaction(stores,mode),done=new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=t.onerror=()=>no(t.error??Error('TRANSACTION'))});let result;done.catch(()=>{});
  // Only IndexedDB requests are awaited within a live transaction. All hashing is outside.
  try{result=await fn(t)}catch(e){try{t.abort()}catch{}await done.catch(()=>{});throw e}await done;return result;
 }finally{db.close()}
}
const store=(t,n)=>t.objectStore(n);
const routeKey=(id,i)=>[id,i];
function idCheck(id){ck(hash(id),'IDENTITE')}
function metaCheck(m,id){ck(m?.schema==='CCAI-long-journey-v1'&&m.id===id&&hash(m.originalDigest)&&m.originalScheme===ORIGINAL_SCHEME&&Number.isSafeInteger(m.stageCount)&&m.stageCount>=0&&['building','stored'].includes(m.status)&&Number.isSafeInteger(m.lastOrdinal)&&Number.isFinite(m.distanceM)&&m.distanceM>=0&&(m.stageCount?hash(m.tailDigest):m.tailDigest===null&&m.lastOrdinal===-1),'METADONNEES');return m}
async function checkedStage(stage){
 const b=await verifyStage(stage);ck(b.index===0?b.reason==='DEPART':['CONTINUITE-TECHNIQUE','SEGMENT-EXPLICITE','LACUNE'].includes(b.reason),'RAISON');
 let distance=0,previous=null;
 for(const p of b.points){ck(Number.isFinite(p?.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180&&(p.ele===null||Number.isFinite(p.ele)),'POINT');if(previous){const d=metres(previous,p);ck(d<=250,'LACUNE');distance+=d}previous=p}
 ck(distance===b.distanceM,'DISTANCE');return b;
}
export function journeyStore({dbName=DB}={}){
 ck(typeof dbName==='string'&&/^cyclocoach-long-journeys-v1(?:-[a-zA-Z0-9_-]{1,60})?$/.test(dbName),'BASE');
 async function meta(id){idCheck(id);const m=await tx(dbName,['journeys'],'readonly',t=>req(store(t,'journeys').get(id)));return m?metaCheck(m,id):null}
 async function readStage(id,i){idCheck(id);ck(Number.isSafeInteger(i)&&i>=0,'ETAPE');const s=await tx(dbName,['stages'],'readonly',t=>req(store(t,'stages').get(routeKey(id,i))));if(!s)return null;await checkedStage(s);ck(s.body.index===i,'ETAPE');const m=await meta(id);ck(m&&s.body.originalDigest===m.originalDigest&&i<m.stageCount,'REVISION');return s}
 async function original(id){const m=await meta(id);if(!m)return null;const b=await tx(dbName,['originals'],'readonly',t=>req(store(t,'originals').get(id)));ck(b instanceof Blob,'ORIGINAL-ABSENT');const f=await fingerprintOriginal(b);ck(f.digest===m.originalDigest&&f.bytes===m.originalBytes,'ORIGINAL-EMPREINTE');return b}
 async function begin(blob,{selection,explicit=false,exclusive=false}={}){
  ck(explicit===true&&typeof selection==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(selection),'CONSENTEMENT');const f=await fingerprintOriginal(blob),id=await hashObject(['CCAI-long-journey-v1',f.scheme,f.digest,selection]);
  const m={schema:'CCAI-long-journey-v1',id,originalDigest:f.digest,originalScheme:f.scheme,originalBytes:f.bytes,selection,status:'building',stageCount:0,tailDigest:null,lastOrdinal:-1,distanceM:0,...guard()};
  const created=await tx(dbName,['journeys','originals'],'readwrite',async t=>{const s=store(t,'journeys'),old=await req(s.get(id));if(old){ck(!exclusive,'OCCUPE');metaCheck(old,id);return false}await req(s.add(m,id));await req(store(t,'originals').add(blob,id));return true},{create:true});
  await original(id);return {id,created,meta:await meta(id)};
 }
 async function append(id,stage,{explicit=false}={}){
  ck(explicit===true,'CONSENTEMENT');const b=await checkedStage(stage),before=await meta(id);ck(before&&b.originalDigest===before.originalDigest,'REVISION');
  // Idempotent exact replay, no overwrite.
  if(b.index<before.stageCount){const old=await readStage(id,b.index);ck(old?.sha===stage.sha,'CONFLIT');return before}
  ck(before.status==='building'&&b.index===before.stageCount&&b.previousDigest===before.tailDigest,'ORDRE');
  if(b.index){const prior=await readStage(id,b.index-1);ck(prior,'ETAPE-ABSENTE');await verifyNext(prior,stage)}else ck(b.firstOrdinal===0&&b.reason==='DEPART','DEPART');
  const next={...before,stageCount:before.stageCount+1,tailDigest:stage.sha,lastOrdinal:b.lastOrdinal,distanceM:before.distanceM+b.distanceM};
  await tx(dbName,['journeys','stages'],'readwrite',async t=>{const s=store(t,'journeys'),now=await req(s.get(id));ck(same(now,before),'CONFLIT');await req(store(t,'stages').add(stage,routeKey(id,b.index)));await req(s.put(next,id))});
  const after=await readStage(id,b.index);ck(after?.sha===stage.sha,'RELECTURE');return next;
 }
 async function audit(id){
  const m=await meta(id);ck(m&&m.stageCount>0,'ETAPE-ABSENTE');let previous=null,distanceM=0;
  for(let i=0;i<m.stageCount;i++){const s=await readStage(id,i);ck(s,'ETAPE-ABSENTE');if(previous)await verifyNext(previous,s);else ck(s.body.reason==='DEPART'&&s.body.firstOrdinal===0,'DEPART');distanceM+=s.body.distanceM;previous=s}
  ck(previous.sha===m.tailDigest&&previous.body.lastOrdinal===m.lastOrdinal&&distanceM===m.distanceM&&same(m,await meta(id)),'CHAINE');
  return m;
 }
 async function finish(id,{explicit=false,endOfInput=false}={}){
  ck(explicit===true&&endOfInput===true,'CONSENTEMENT');const before=await audit(id);await original(id);
  if(before.status==='stored')return before;
  const next={...before,status:'stored',sourceExhaustionDeclared:true,sourceDecodingProven:false};
  await tx(dbName,['journeys'],'readwrite',async t=>{const s=store(t,'journeys');ck(same(await req(s.get(id)),before),'CONFLIT');await req(s.put(next,id))});return next;
 }
 async function readProgress(id){
  const m=await meta(id);if(!m)return null;const saved=await tx(dbName,['checkpoints'],'readonly',t=>req(store(t,'checkpoints').get(id)));if(!saved)return null;
  ck(m.status==='stored'&&saved.journey===id&&Number.isSafeInteger(saved.revision)&&saved.revision>=1,'REVISION');const s=await readStage(id,saved.token.stageIndex);ck(s,'ETAPE-ABSENTE');const token=await restore(s,saved.token);return {journey:id,revision:saved.revision,token,...guard()};
 }
 async function saveProgress(id,stageIndex,ordinal,{explicit=false,expectedRevision=0}={}){
  ck(explicit===true&&Number.isSafeInteger(expectedRevision)&&expectedRevision>=0,'CONSENTEMENT');const m=await meta(id);ck(m?.status==='stored','INCOMPLET');const s=await readStage(id,stageIndex);ck(s,'ETAPE-ABSENTE');const token=await checkpoint(s,ordinal),prior=await readProgress(id);
  ck((prior?.revision??0)===expectedRevision&&(!prior||ordinal>=prior.token.ordinal&&stageIndex>=prior.token.stageIndex),'CONFLIT');
  const next={journey:id,revision:expectedRevision+1,token,...guard()};
  await tx(dbName,['journeys','checkpoints'],'readwrite',async t=>{ck(same(await req(store(t,'journeys').get(id)),m),'CONFLIT');const p=store(t,'checkpoints'),old=await req(p.get(id));ck((old?.revision??0)===expectedRevision&&(!old||old.token.ordinal<=ordinal&&old.token.stageIndex<=stageIndex),'CONFLIT');await req(p.put(next,id))});return readProgress(id);
 }
 // Typed local snapshot stream; not yet the user-facing encrypted backup container.
 async function* snapshot(id){const m=await audit(id);ck(m.status==='stored','INCOMPLET');yield {kind:'original',blob:await original(id),selection:m.selection,sourceDigest:m.originalDigest};for(let i=0;i<m.stageCount;i++)yield {kind:'stage',stage:await readStage(id,i)};yield {kind:'end',stageCount:m.stageCount,tailDigest:m.tailDigest,progress:await readProgress(id)}}
 async function restoreSnapshot(stream,{explicit=false}={}){
  ck(explicit===true,'CONSENTEMENT');let id=null,ended=false,tail=null,count=0,progress=null;
  for await(const r of stream){ck(!ended,'ENREGISTREMENT-SUPPLEMENTAIRE');if(!id){ck(r.kind==='original'&&hash(r.sourceDigest),'ORIGINAL');const fp=await fingerprintOriginal(r.blob);ck(fp.digest===r.sourceDigest,'ORIGINAL-EMPREINTE');id=(await begin(r.blob,{selection:r.selection,explicit:true,exclusive:true})).id;continue}
   if(r.kind==='stage'){const m=await append(id,r.stage,{explicit:true});count=m.stageCount;tail=m.tailDigest}
   else{ck(r.kind==='end'&&r.stageCount===count&&r.tailDigest===tail&&count>0,'CHAINE');progress=r.progress;ended=true}
  }
  ck(id&&ended,'SAUVEGARDE-INCOMPLETE');
  // Validate checkpoint before marking the staged copy stored.
  let saved=null;
  if(progress){ck(progress.journey===id&&Number.isSafeInteger(progress.revision)&&progress.revision>=1,'REVISION');const s=await readStage(id,progress.token.stageIndex);ck(s,'ETAPE-ABSENTE');await restore(s,progress.token);saved={journey:id,revision:progress.revision,token:await checkpoint(s,progress.token.ordinal),...guard()}}
  const before=await audit(id);await original(id);ck(before.status==='building','CONFLIT');
  const next={...before,status:'stored',sourceExhaustionDeclared:true,sourceDecodingProven:false};
  await tx(dbName,['journeys','checkpoints'],'readwrite',async t=>{const s=store(t,'journeys');ck(same(await req(s.get(id)),before),'CONFLIT');if(saved)await req(store(t,'checkpoints').add(saved,id));await req(s.put(next,id))});
  if(saved)await readProgress(id);return next;
 }
 return {meta,begin,append,readStage,original,audit,finish,readProgress,saveProgress,snapshot,restoreSnapshot};
}
