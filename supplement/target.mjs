import {unpack,fingerprint,sha} from './container.mjs';
import {readDelta} from './read-delta-q.mjs';
import {rebuildCandidate} from './history-reader-q.mjs';
import {token} from '../patch/delta-proof.mjs';
import {canonical} from '../patch/proof.mjs';
import {describe} from '../migration/legacy/banc-r8c2-preuves/sources.mjs';
import {referenceDescriptions,evidenceMatch} from './reference.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {parseGPX} from './gpx/gpx.mjs';
import {inspectPack} from './voice/core.mjs';
import {inspectTrace} from './terrain/recorder.mjs';
const ck=(x,m='REVIEW')=>{if(!x)throw Error(m)},same=(a,b)=>canonical(a)===canonical(b);
const NAME='cyclocoach-r22q-supplement-isolated-v1',VOICE='498ad7da3189cb8243b2e20dd6358cb8f12a30a1db50864031b9839bae28a693';
const legacyKeys=['cyclocoach-h6d1-local-v1','cyclocoach-h6d2-tracking-v1','cyclocoach-h6g3a2-tracking-v2'];
const terrainGroups=[1,2,5,6,7];
async function readJSON(e){return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await e.blob.arrayBuffer()))}
export async function review(blob,{active=()=>true,progress=()=>{},expectedExact=151,voiceHash=VOICE}={}){
 const go=p=>{ck(active(),'INTERRUPTED');progress(p)};go('EMPREINTES');const m=await unpack(blob,{active});
 go('HISTORIQUE');const l=await rebuildCandidate(await readDelta(),localDay(Date.now()));ck(same(await token(l.catalog),m.source),'CATALOGUE');
 const known=new Set(l.catalog.manifest.activities.flatMap(a=>[a.primary.id,...(a.alternate?[a.alternate.id]:[])]));
 ck(m.exact.length===expectedExact&&m.exact.every(id=>known.has(id))&&!known.has(m.alternate.id),'CANDIDATE');
 const all=k=>m.entries.filter(e=>e.kind===k),only=k=>{const es=all(k);ck(es.length===1);return es[0]};
 go('FIT');const alt=only('alternate-fit');ck(alt.key===m.alternate.id&&alt.blob.size<=32*1024**2);
 const d=await describe(new Uint8Array(await alt.blob.arrayBuffer()),{active});ck(d.id===alt.key);
 const matches=l.catalog.manifest.activities.filter(a=>a.reviewKey===d.reviewKey);ck(matches.length===1&&matches[0].primary.id===m.alternate.primary);
 const refs=await referenceDescriptions(l,[{description:d}],active);ck([matches[0].primary,matches[0].alternate].filter(Boolean).some(r=>r.id===m.alternate.match&&evidenceMatch(d,refs.get(r.id))),'FIT-PREUVE');
 go('RAPPORTS');const reports=all('candidate-report'),ids=new Set([...m.exact,m.alternate.id]);ck(reports.length===ids.size);
 for(const e of reports){ck(active(),'INTERRUPTED');const r=await readJSON(e);ck(ids.has(e.key)&&r?.id===e.key&&Object.hasOwn(r,'report'));ids.delete(e.key)}ck(ids.size===0);
 const settings=await readJSON(only('candidate-settings'));ck(Array.isArray(settings)&&settings.length>0&&settings.length<100&&settings.every(x=>typeof x?.id==='string')&&new Set(settings.map(x=>x.id)).size===settings.length);
 go('GPX');const gpx=all('gpx');ck(gpx.length>0&&gpx.length<=200);
 for(const e of gpx){ck(active(),'INTERRUPTED');const b=await e.blob.arrayBuffer();ck(await sha(b)===e.key);parseGPX(new Uint8Array(b))}
 go('VOIX');const voice=only('voice');ck(voice.key==='antoine');const v=await inspectPack(await voice.blob.arrayBuffer());ck(v.count===152&&v.hash===voiceHash,'VOIX');
 go('SUIVIS');const ls=all('legacy');ck(ls.length===3&&legacyKeys.every(k=>ls.some(e=>e.key===k)));
 for(const e of ls){const v=await readJSON(e);if(e.key===legacyKeys[0])ck(v?.version===1&&v.days&&v.journal);else ck(v?.version===(e.key===legacyKeys[1]?1:2)&&Array.isArray(v.items))}
 go('TERRAIN');const field=all('terrain-report'),traces=all('terrain-trace'),ids2=new Set(field.map(e=>e.key));
 for(const n of terrainGroups)ck(field.some(e=>e.key.startsWith(n+':')));
 for(const e of field){ck(active(),'INTERRUPTED');const n=Number(e.key.split(':')[0]),v=await readJSON(e);ck(terrainGroups.includes(n)&&v?.id===e.key.slice(e.key.indexOf(':')+1)&&v.version==='Terrain-guide-G'+n)}
 for(const n of [5,6,7])ck(traces.some(e=>e.key.startsWith(n+':')));
 for(const e of traces){ck(active(),'INTERRUPTED');ck(ids2.has(e.key)&&[5,6,7].includes(Number(e.key.split(':')[0])));const v=await readJSON(e);ck(v&&typeof v==='object');inspectTrace(v)}
 return {reports:reports.length,alternate:1,gpx:gpx.length,voice:152,legacy:ls.length,field:field.length,traces:traces.length,activationAuthorized:false};
}
async function open(create=false){return new Promise((ok,no)=>{const r=indexedDB.open(NAME,1);let failed=false;r.onupgradeneeded=()=>{if(create)r.result.createObjectStore('supplement');else{failed=true;r.transaction.abort();no(Error('ABSENT'))}};r.onblocked=()=>{failed=true;no(Error('DB'))};r.onerror=()=>no(Error('DB'));r.onsuccess=()=>{if(failed){r.result.close();return}r.result.onversionchange=()=>r.result.close();ok(r.result)}})}
async function stored(db){
 ck(db.objectStoreNames.length===1&&db.objectStoreNames[0]==='supplement');return new Promise((ok,no)=>{const t=db.transaction('supplement','readonly'),s=t.objectStore('supplement'),r=s.get('candidate'),c=s.count();t.oncomplete=()=>{if(c.result!==(r.result?1:0))no(Error('DB'));else ok(r.result??null)};t.onabort=()=>no(Error('DB'))})
}
export async function inspect(options={}){
 let db;try{db=await open();const r=await stored(db);db.close();db=null;if(!r)return {status:'ABSENT'};ck(r.schema==='R22Q-stage-v1'&&r.blob instanceof Blob&&await fingerprint(r.blob,options.active)===r.digest);return {status:'VERIFIED',...await review(r.blob,options)}}catch(e){return {status:e.message==='ABSENT'?'ABSENT':'REVIEW'}}finally{db?.close()}
}
export async function stage(blob,options={}){
 let db,committed=false;try{
 await review(blob,options);const r={schema:'R22Q-stage-v1',blob,digest:await fingerprint(blob,options.active)};ck(options.active?.()!==false,'INTERRUPTED');db=await open(true);
 await new Promise((ok,no)=>{const t=db.transaction('supplement','readwrite'),s=t.objectStore('supplement'),c=s.count();let reason='DB';c.onsuccess=()=>{if(c.result||options.active?.()===false){reason='OCCUPIED';t.abort()}else s.add(r,'candidate')};t.oncomplete=()=>ok();t.onabort=()=>no(Error(reason))});
 committed=true;db.close();db=null;const a=await inspect(options);return a.status==='VERIFIED'?a:{status:'COMMITTED_REVIEW'};
 }catch(e){return {status:committed?'COMMITTED_REVIEW':e.message==='OCCUPIED'?'OCCUPIED':'REVIEW'}}finally{db?.close()}
}
