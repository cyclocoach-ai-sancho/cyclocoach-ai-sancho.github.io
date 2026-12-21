// R32AC: device reservation format for the future recorder, no writer here.
// R32AB's historical fixture reservation is never promoted to an activity.
// Reuse its exact route selection replay, then validate the distinct DEVICE START.
import {makeReservation,verifyReservation} from '../r32ab/context.mjs';
import {beginJournal,validId,validDigest} from '../r32r/journal.mjs';
import {canonicalV4,digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {inspectTerrainManifest,openTerrain,limits} from '../banc-r32aa/intake.mjs';
const schema='CCAI-route-device-reservation-v1',terrainSchema='CCAI-route-terrain-original-v1';
const ck=(b,m)=>{if(!b)throw Error(m)},keys=(x,a)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===a.length&&a.every(k=>Object.hasOwn(x,k)),hash=x=>digestText(canonicalV4(x)),active=s=>ck(!s?.aborted,'INTERROMPU');
const raw=b=>b instanceof Uint8Array&&b.buffer instanceof ArrayBuffer&&b.byteOffset===0&&b.byteLength===b.buffer.byteLength;
// Detach legitimate in-memory aliases from descriptive profiles without
// losing typed originals. The snapshot codec deliberately refuses aliases.
function tree(x,depth=0){
 ck(depth<=128,'ROUTE-DEPTH');if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return x;
 if(x instanceof Uint8Array)return x.slice();if(Array.isArray(x))return x.map(v=>tree(v,depth+1));
 ck(x&&Object.getPrototypeOf(x)===Object.prototype,'ROUTE-TYPE');return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,tree(v,depth+1)]))
}
const terrainTokens=new WeakMap();
export async function inspectTerrainRow(key,row,{signal}={}){
 active(signal);ck(validDigest(key)&&keys(row,['schema','originalManifestSha','manifestBytes','tiles'])&&row.schema===terrainSchema&&row.originalManifestSha===key&&raw(row.manifestBytes)&&row.manifestBytes.length>0&&row.manifestBytes.length<=limits.manifest&&Array.isArray(row.tiles)&&row.tiles.length>0&&row.tiles.length<=limits.tiles,'ROUTE-MNT-ROW');
 let total=0;for(const f of row.tiles){ck(keys(f,['name','bytes'])&&typeof f.name==='string'&&raw(f.bytes)&&f.bytes.length>0&&f.bytes.length<=limits.tileEach,'ROUTE-MNT-TILE');total+=f.bytes.length;ck(total<=limits.tileTotal,'ROUTE-MNT-BUDGET')}
 const manifest=await inspectTerrainManifest({bytes:row.manifestBytes},key,{signal}),terrain=await openTerrain(manifest,row.tiles,{signal});active(signal);return {terrain,manifest}
}
export async function prepareTerrainOriginal({explicit=false,manifestBytes,expectedManifestSha,tiles,signal}={}){
 ck(explicit===true&&manifestBytes instanceof Uint8Array&&manifestBytes.length>0&&manifestBytes.length<=limits.manifest&&Array.isArray(tiles)&&tiles.length>0&&tiles.length<=limits.tiles,'ROUTE-MNT-CONSENTEMENT');
 let total=0;for(const f of tiles){ck(keys(f,['name','bytes'])&&f.bytes instanceof Uint8Array&&f.bytes.length>0&&f.bytes.length<=limits.tileEach,'ROUTE-MNT-TILE');total+=f.bytes.length;ck(total<=limits.tileTotal,'ROUTE-MNT-BUDGET')}
 const row=tree({schema:terrainSchema,originalManifestSha:expectedManifestSha,manifestBytes,tiles});
 const v=await inspectTerrainRow(expectedManifestSha,row,{signal}),token=Object.freeze({key:expectedManifestSha,terrain:v.terrain,activationAuthorized:false});terrainTokens.set(token,row);return token
}
export function terrainOriginalRow(token){ck(terrainTokens.has(token),'ROUTE-MNT-TOKEN');return tree(terrainTokens.get(token))}
export function validateDeviceReservationShape(r){
 ck(keys(r,['schema','binding','bindingDigest','body','artifacts','planBytes'])&&r.schema===schema&&keys(r.binding,['activityId','startAt','expectedStartDigest','contextDigest','terrainKey'])&&validId(r.binding.activityId)&&validDigest(r.binding.expectedStartDigest)&&validDigest(r.binding.contextDigest)&&validDigest(r.bindingDigest)&&(r.binding.terrainKey===null||validDigest(r.binding.terrainKey)),'ROUTE-DEVICE-ROW');
 ck((r.body?.terrain===null)===(r.binding.terrainKey===null),'ROUTE-MNT-LINK');
}
export async function makeDeviceReservation(token,{explicit=false,activityId,startAt,terrainToken=null,signal}={}){
 ck(explicit===true&&(!terrainToken||terrainTokens.has(terrainToken)),'ROUTE-DEVICE-CONSENTEMENT');
 // A fresh prepared route token is required; a persisted fixture record is not accepted.
 const fixture=await makeReservation(token,{explicit:true,activityId,startAt}),start=await beginJournal(activityId,startAt,{provenance:'DEVICE'});
 const binding={activityId,startAt,expectedStartDigest:start.row.digest,contextDigest:fixture.binding.contextDigest,terrainKey:terrainToken?.key??null};
 const r=tree({schema,binding,bindingDigest:await hash(binding),body:fixture.body,artifacts:fixture.artifacts,planBytes:fixture.planBytes});
 await verifyDeviceReservation(r,{explicit:true,terrainSource:terrainToken?{key:terrainToken.key,terrain:terrainToken.terrain}:null,signal});return r
}
export async function verifyDeviceReservation(r,{explicit=false,terrainSource=null,signal}={}){
 ck(explicit===true,'ROUTE-DEVICE-CONSENTEMENT');active(signal);validateDeviceReservationShape(r);const b=r.binding;
 ck(await hash(b)===r.bindingDigest,'ROUTE-DEVICE-EMPREINTE');const start=await beginJournal(b.activityId,b.startAt,{provenance:'DEVICE'});ck(start.row.digest===b.expectedStartDigest,'ROUTE-DEVICE-START');
 ck(b.terrainKey===null?terrainSource===null:terrainSource?.key===b.terrainKey&&terrainSource.terrain,'ROUTE-MNT-ABSENT');
 // Fresh fixture-shaped view solely for the shared replay algorithm. No
 // fixture START or fixture reservation is stored in the DEVICE database.
 const fstart=await beginJournal(b.activityId,b.startAt,{provenance:'FIXTURE'});
 const binding={schema:'CCAI-route-reservation-r32ab-v1',activityId:b.activityId,startAt:b.startAt,expectedStartDigest:fstart.row.digest,contextDigest:b.contextDigest};
 const v=await verifyReservation({body:r.body,artifacts:r.artifacts,planBytes:r.planBytes,binding,bindingDigest:await hash(binding)},{explicit:true,terrain:terrainSource?.terrain??null,explicitTerrain:!!terrainSource,signal});
 ck(v.selectionReplayed===true,'ROUTE-DEVICE-REPLAY');active(signal);
 return {binding:structuredClone(b),mode:v.mode,selectedId:v.selectedId,selectionReplayed:true,terrainStatus:v.terrainStatus,planIssuanceVerified:false,originalProfile:v.originalProfile,plannedProfile:v.plannedProfile,activationAuthorized:false,navigationAuthorized:false,gradeQualified:false}
}
