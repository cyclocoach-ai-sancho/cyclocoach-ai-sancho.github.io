// Device-bank input, memory only. Initiate every selected File read before any
// permission-sensitive asynchronous checks. No request, persistence or upload.
import {prepareImportedRoute} from '../../coach-route-forecast/route-use-v4/four-configurations.mjs';
import {prepareGeoTiffTerrain,TIFF_RULES} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
import {digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {MAX_BYTES} from '../../coach-route-weather/legacy/gpx.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),token=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=100;
export const limits=Object.freeze({plan:32768,gpxCount:12,gpxTotal:40*1024*1024,gpxEach:MAX_BYTES,manifest:TIFF_RULES.maxManifestBytes,tiles:TIFF_RULES.maxTiles,tileEach:TIFF_RULES.maxTileBytes,tileTotal:TIFF_RULES.maxBytes});
const active=s=>ck(!s?.aborted,'INTERROMPU'),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const text=b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);
const cleanName=s=>String(s??'fichier').replace(/[\x00-\x1f\x7f]/g,'').slice(0,200)||'fichier';
export function captureFiles(files,{count=1,each,total=each}={}){
 ck(Array.isArray(files)&&files.length>=1&&files.length<=count,'FICHIERS-NOMBRE');let length=0;
 for(const f of files){ck(f instanceof Blob&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=each,'FICHIER-TAILLE');length+=f.size;ck(length<=total,'FICHIERS-BUDGET')}
 // Promise.all is attached synchronously, including to a synchronous read
 // failure converted to a rejected promise. No File references are retained.
 const reads=files.map(f=>{const name=cleanName(f.name),size=f.size;let p;try{p=Promise.resolve(f.arrayBuffer())}catch(e){p=Promise.reject(e)}
  return p.then(buffer=>{ck(buffer instanceof ArrayBuffer&&buffer.byteLength===size,'FICHIER-LECTURE');return {name,bytes:new Uint8Array(buffer)}})
 });
 const all=Promise.all(reads);all.catch(()=>{});return all
}
export async function inspectPlan(file,{signal}={}){
 active(signal);ck(file?.bytes instanceof Uint8Array&&file.bytes.length>0&&file.bytes.length<=limits.plan,'PLAN-TAILLE');const raw=file.bytes,plan=JSON.parse(text(raw));
 ck(plan?.source==='COACH-PLAN'&&token(plan.id)&&token(plan.revision)&&token(plan.objective)&&finite(plan.referenceSpeedKmh)&&plan.referenceSpeedKmh>0&&Array.isArray(plan.criteria)&&plan.criteria.length>0&&plan.criteria.length<=16,'PLAN-FORMAT');
 const required=new Set(['distanceM','estimatedMinutes','ascentM']),seen=new Set(),allowed=new Set(['distanceM','estimatedMinutes','ascentM','descentM','bandFraction']);
 for(const c of plan.criteria){
  ck(c&&allowed.has(c.metric)&&(c.min!=null||c.max!=null)&&(c.min==null||finite(c.min)&&c.min>=0)&&(c.max==null||finite(c.max)&&c.max>=0)&&(c.min==null||c.max==null||c.min<=c.max),'PLAN-CRITERE');
  const bs=c.metric==='bandFraction'?c.bands:null;
  if(bs!==null)ck(Array.isArray(bs)&&bs.length>0&&new Set(bs).size===bs.length&&bs.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=7)&&(c.min==null||c.min<=1)&&(c.max==null||c.max<=1),'PLAN-PENTES');else ck(c.metric!=='bandFraction','PLAN-PENTES');
  const key=c.metric+':'+(bs?bs.slice().sort((a,b)=>a-b).join(','):'');ck(!seen.has(key),'PLAN-DOUBLON');seen.add(key);if(c.min!=null&&c.max!=null)required.delete(c.metric)
 }
 ck(!required.size,'PLAN-CRITERES-MANQUANTS');const digest=await sha(raw);active(signal);
 // Construct the exact supported projection; reject unknown criterion fields
 // so no hidden constraint is silently dropped.
 ck(Object.keys(plan).every(k=>['source','id','revision','objective','referenceSpeedKmh','criteria'].includes(k))&&plan.criteria.every(c=>Object.keys(c).every(k=>['metric','min','max','bands'].includes(k))&&(c.metric==='bandFraction'||!Object.hasOwn(c,'bands'))),'PLAN-CHAMP-NON-SUPPORTE');
 return {workout:structuredClone(plan),digest,sourceDeclared:true,coachIssuanceVerified:false}
}
export async function inspectGPXBatch(files,{signal}={}){
 ck(Array.isArray(files)&&files.length>0&&files.length<=limits.gpxCount,'GPX-NOMBRE');let total=0;const out=[],seen=new Set();let duplicates=0;
 for(const f of files){active(signal);ck(f?.bytes instanceof Uint8Array&&f.bytes.length>0&&f.bytes.length<=limits.gpxEach,'GPX-TAILLE');total+=f.bytes.length;ck(total<=limits.gpxTotal,'GPX-BUDGET');
  const id='gpx-'+(out.length+1),ref=await prepareImportedRoute(f.bytes,{explicit:true,id,signal});
  if(seen.has(ref.originalSha256)){duplicates++;continue}seen.add(ref.originalSha256);
  out.push({id,name:cleanName(f.name),bytes:f.bytes,initial:ref,choice:ref.status==='PREPARED'?ref.itemIndex:null})
 }
 return {items:out,duplicates}
}
export async function bindGPXChoices(batch,choices,{signal}={}){
 ck(Array.isArray(batch)&&batch.length>0&&Array.isArray(choices)&&choices.length===batch.length,'GPX-CHOIX');const refs=[];
 for(const [i,f] of batch.entries()){active(signal);const ix=choices[i];ck(Number.isSafeInteger(ix)&&ix>=0,'GPX-CHOIX');
  const ref=await prepareImportedRoute(f.bytes,{explicit:true,id:f.id,itemIndex:ix,signal});ck(ref.originalSha256===f.initial.originalSha256&&ref.status==='PREPARED','GPX-EMPREINTE');refs.push(ref)
 }
 return refs
}
// Accept the exact v4 local manifest or the original R20D-style sources.json
// archive. The latter is converted only after its original digest is pinned.
// Declared source, retrieval date and IGN69 are not proof of authenticity,
// acquisition date, physical precision or a road-surface reference.
export async function inspectTerrainManifest(file,expected,{signal}={}){
 active(signal);ck(file?.bytes instanceof Uint8Array&&file.bytes.length>0&&file.bytes.length<=limits.manifest&&hex(expected),'MNT-MANIFESTE');const raw=text(file.bytes);ck(await sha(file.bytes)===expected&&await digestText(raw)===expected,'MNT-MANIFESTE-EMPREINTE');active(signal);
 let parsed=JSON.parse(raw),canonicalRaw=raw,format='MNT-LOCAL';
 if(Array.isArray(parsed)){
  ck(parsed.length>0&&parsed.length<=limits.tiles&&parsed.every(x=>x&&Object.keys(x).length===6&&['url','retrieved','sha256','filename','sourcePage','license'].every(k=>Object.hasOwn(x,k))&&typeof x.url==='string'&&x.url.startsWith('https://')&&x.sourcePage==='https://cartes.gouv.fr/telechargement/IGNF_MNT-LIDAR-HD'&&x.license==='Licence Ouverte v2.0'&&/^\d{4}-\d{2}-\d{2}$/.test(x.retrieved)&&x.retrieved===parsed[0].retrieved&&/^LHD_FXX_\d+_\d+_MNT_O_0M50_LAMB93_IGN69\.tif$/.test(x.filename)&&hex(x.sha256)),'MNT-ARCHIVE-FORMAT');
  parsed={schema:'CCAI-geotiff-terrain-set-v1',sourceId:'IGN-LiDAR-HD-archive-declared',revision:'retrieved-'+parsed[0].retrieved,horizontalCrs:'EPSG:2154',verticalDatum:'IGN69-declared-not-verified',tiles:parsed.map(x=>({id:x.filename,sha256:x.sha256}))};canonicalRaw=JSON.stringify(parsed);format='ARCHIVE-IGN-DECLAREE'
 }
 ck(parsed?.schema==='CCAI-geotiff-terrain-set-v1'&&Array.isArray(parsed.tiles)&&parsed.tiles.length>0&&parsed.tiles.length<=limits.tiles&&new Set(parsed.tiles.map(t=>t?.id)).size===parsed.tiles.length&&parsed.tiles.every(t=>t&&Object.keys(t).length===2&&typeof t.id==='string'&&t.id.length<=160&&/^[A-Za-z0-9_-][A-Za-z0-9._-]*\.tif$/i.test(t.id)&&!t.id.includes('..')&&hex(t.sha256)),'MNT-MANIFESTE');
 const derived=await digestText(canonicalRaw);active(signal);return {canonicalRaw,expectedManifestSha:derived,originalManifestSha:expected,format,tileIds:parsed.tiles.map(x=>x.id),sourceAuthenticityProven:false}
}
export async function openTerrain(manifest,files,{signal}={}){
 active(signal);ck(manifest&&Array.isArray(files)&&files.length===manifest.tileIds.length,'MNT-FICHIERS');const inputs=new Map();
 for(const f of files){ck(f?.bytes instanceof Uint8Array&&manifest.tileIds.includes(f.name)&&!inputs.has(f.name),'MNT-FICHIERS');inputs.set(f.name,f.bytes)}
 const terrain=await prepareGeoTiffTerrain(manifest.canonicalRaw,id=>{const b=inputs.get(id);inputs.delete(id);return b},{explicit:true,expectedManifestSha:manifest.expectedManifestSha,signal});
 ck(!inputs.size,'MNT-FICHIERS');return terrain
}
