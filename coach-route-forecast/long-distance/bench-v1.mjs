// R28W synthetic, isolated Android readiness measurement. No GPS/BLE, maps,
// training advice or personal data. Generated routes are geometry only.
import {resumableJourneyStore} from './storage-resume-v1.mjs';
import {importJourney,verifySource} from './import-v1.mjs';
import {exportJourneyVolumes,restoreJourneyVolumesDisk} from './journey-backup-volumes-v1.mjs';
import {orderBackupVolumes} from './backup-volumes-v1.mjs';
import {withVolumeSpool} from './volume-spool-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted;
export const cases=Object.freeze([{name:'150-km-dense',points:60001,stepM:2.5},{name:'1000-km-et-plus',points:120001,stepM:8.5}].map(Object.freeze));
export function syntheticGPX({points,stepM}){
 ck(Number.isSafeInteger(points)&&points>=2&&Number.isFinite(stepM)&&stepM>0&&points*stepM/111195<30,'FIXTURE');
 const parts=['<gpx><trk><trkseg>'];let s='';
 for(let i=0;i<points;i++){s+='<trkpt lat="'+(40+i*stepM/111195).toFixed(8)+'" lon="0"/>';if(i%1000===999){parts.push(s);s=''}}
 parts.push(s,'</trkseg></trk></gpx>');return new Blob(parts,{type:'application/gpx+xml'})
}
const id=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('');
const registryKey='CCAI-R28W-fixture-registry-v1',dbPattern=/^cyclocoach-long-journeys-v1-fixture-r28w-[a-f0-9]{16}-(src|dst)$/;
async function removeFixture(dbName){
 ck(dbPattern.test(dbName),'BASE-FIXTURE');
 return new Promise((ok,no)=>{const r=indexedDB.deleteDatabase(dbName),timer=setTimeout(()=>no(Error('FIXTURE-NETTOYAGE-DELAI')),10000);r.onsuccess=()=>{clearTimeout(timer);ok()};r.onerror=()=>{clearTimeout(timer);no(r.error??Error('FIXTURE-NETTOYAGE'))};r.onblocked=()=>{clearTimeout(timer);no(Error('FIXTURE-NETTOYAGE-OCCUPE'))}})
}
function registry(){const raw=localStorage.getItem(registryKey);if(!raw)return [];const names=JSON.parse(raw);ck(Array.isArray(names)&&names.every(n=>typeof n==='string'&&dbPattern.test(n)),'FIXTURE-REGISTRE');return [...new Set(names)]}
function remember(names){localStorage.setItem(registryKey,JSON.stringify([...new Set([...registry(),...names])]))}
function forget(names){localStorage.setItem(registryKey,JSON.stringify(registry().filter(n=>!names.includes(n))))}
async function cleanupAbandoned(){const names=registry();for(const n of names)await removeFixture(n);forget(names);return names.length}
const now=()=>performance.now(),ms=n=>Math.round(n);
function heap(){const v=globalThis.performance?.memory?.usedJSHeapSize;return Number.isFinite(v)&&v>0?Math.round(v/1024**2):null}
async function capacityEstimate(){try{const e=await navigator.storage?.estimate?.();return Number.isFinite(e?.quota)&&Number.isFinite(e?.usage)?Math.max(0,Math.floor((e.quota-e.usage)/1024**2/10)*10):null}catch{return null}}
const fixturePassword='CycloCoach R28W synthetic fixture only';
async function scenario(c,{signal,progress}){
 const suffix=id(),srcName='cyclocoach-long-journeys-v1-fixture-r28w-'+suffix+'-src',dstName='cyclocoach-long-journeys-v1-fixture-r28w-'+suffix+'-dst';
 remember([srcName,dstName]);const src=resumableJourneyStore({dbName:srcName}),dst=resumableJourneyStore({dbName:dstName}),timings={},heapSamples={},sample=phase=>heapSamples[phase]=heap();
 let result,error=null;
 async function measure(phase,fn){ck(active(signal),'INTERROMPU');progress(c.name+' · '+phase);const t=now();const r=await fn();timings[phase]=ms(now()-t);sample(phase);ck(active(signal),'INTERROMPU');return r}
 try{
  sample('avant');const original=await measure('generation',()=>syntheticGPX(c));
  const {meta,proof}=await measure('import',()=>importJourney(src,original,{selection:'track-0',explicit:true,signal}));
  ck(proof.pointCount===c.points&&Math.abs(meta.distanceM-(c.points-1)*c.stepM)<meta.distanceM*.01,'FIXTURE-DISTANCE');
  const stage=await src.readStage(meta.id,Math.min(1,meta.stageCount-1)),ordinal=stage.body.firstOrdinal;
  const saved=await src.saveProgress(meta.id,stage.body.index,ordinal,{explicit:true,expectedRevision:0});
  await measure('verification',()=>verifySource(src,meta.id,{signal}));
  const parts=await measure('export-chiffre',async()=>{const out=[];for await(const r of exportJourneyVolumes(src,meta.id,fixturePassword,{explicit:true,volumeBytes:1024**2,signal}))out.push(r.file);return out});
  const ordered=await measure('ordre-authentifie',()=>orderBackupVolumes([...parts].reverse(),fixturePassword,{explicit:true,signal}));
  const restored=await measure('restauration-disque',()=>restoreJourneyVolumesDisk(dst,ordered.files,fixturePassword,{explicit:true,signal}));
  ck(restored.temporaryRemoved&&restored.meta.id===meta.id&&restored.meta.tailDigest===meta.tailDigest&&restored.progress?.token.ordinal===saved.token.ordinal&&restored.progress.revision===saved.revision&&!restored.activationAuthorized,'FIXTURE-RESTAURATION');
  const reread=await measure('relecture',()=>verifySource(resumableJourneyStore({dbName:dstName}),meta.id,{signal}));
  ck(reread.sourceDecodingProven&&reread.pointCount===c.points,'FIXTURE-RELECTURE');
  result={name:c.name,points:c.points,distanceKm:Math.round(meta.distanceM/100)/10,originalBytes:meta.originalBytes,stages:meta.stageCount,files:parts.length,timingsMs:timings,heapSamplesMiB:heapSamples,exactRestore:true};
 }catch(e){error=e}
 progress(c.name+' · nettoyage des deux bases fictives');
 const cleanup=await Promise.allSettled([removeFixture(srcName),removeFixture(dstName)]);
 ck(cleanup.every(x=>x.status==='fulfilled'),'FIXTURE-NETTOYAGE');forget([srcName,dstName]);
 if(error)throw error;
 return {...result,fixtureDatabasesRemoved:true};
}
async function stressSpool({signal,progress}){
 const total=264*1024**2,chunk=32*1024**2,t=now();let before=heap();
 const free=await capacityEstimate();
 // An estimate is not a guarantee; refuse a large optional test if unknown or
 // below a conservative headroom. It is not a product distance ceiling.
 ck(free!==null&&free>=500,'ESPACE-ESTIME-INSUFFISANT-OU-INCONNU');
 progress('Stockage temporaire 264 Mio');
 const r=await withVolumeSpool(async spool=>{
  for(let i=0,offset=0;offset<total;i++){ck(active(signal),'INTERROMPU');const n=Math.min(chunk,total-offset);await spool.append(new Blob([new Uint8Array(n).fill(i+1)]),{index:i,totalBytes:total});offset+=n;progress('Stockage temporaire '+Math.round(offset/1024**2)+' / 264 Mio')}
  const f=await spool.finish(total);for(let i=0,offset=0;offset<total;i++,offset+=chunk)ck(new Uint8Array(await f.slice(offset,offset+1).arrayBuffer())[0]===i+1,'FIXTURE-STOCKAGE');return true
 },{explicit:true,signal});
 return {bytes:r.bytes,elapsedMs:ms(now()-t),heapBeforeMiB:before,heapAfterMiB:heap(),temporaryRemoved:r.temporaryRemoved};
}
export async function runLongStaticBench({explicit=false,largeSpool=false,signal,progress=()=>{}}={}){
 ck(explicit===true&&active(signal)&&navigator.onLine===false,'HORS-LIGNE-REQUIS');
 ck(typeof navigator.locks?.request==='function','VERROU-INDISPONIBLE');
 return navigator.locks.request('cyclocoach-r28w-static-bench',{mode:'exclusive',ifAvailable:true},async lock=>{
 ck(lock,'BANC-OCCUPE');const abandonedDatabasesRemoved=await cleanupAbandoned();
 const availableEstimateMiB=await capacityEstimate(),results=[];
 for(const c of cases){ck(navigator.onLine===false&&active(signal),'HORS-LIGNE-REQUIS');results.push(await scenario(c,{signal,progress}))}
 let stress=null;if(largeSpool){ck(navigator.onLine===false&&active(signal),'HORS-LIGNE-REQUIS');stress=await stressSpool({signal,progress})}
 ck(navigator.onLine===false&&active(signal),'HORS-LIGNE-REQUIS');
 return {schema:'R28W-static-report-v1',synthetic:true,offline:true,availableEstimateMiB,abandonedDatabasesRemoved,results,stress,heapLabel:'échantillons du tas JS, pas mémoire totale ni pic RAM',activationAuthorized:false,navigationAuthorized:false};
 });
}
