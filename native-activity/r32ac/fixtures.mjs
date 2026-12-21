// Fabricated terrain plus native DEVICE-formatted test rows, only for tests.
import {prepareTerrainOriginal,terrainOriginalRow,makeDeviceReservation} from './device-context.mjs';
import {prepareRouteContext} from '../r32ab/context.mjs';
import {makePackage} from '../../coach-route-forecast/session/package-r29-multi-v1.mjs';
import {KNOWN_ARCHIVE} from '../../coach-map-review/view.mjs';
import {point,plan,makeTiff,makeManifest} from '../../coach-route-forecast/route-use-v4/fixtures.mjs';
import {fixture,ID,OTHER,THIRD,START} from '../r32x/fixtures.mjs';
export const PENDING='10000000-0000-4000-8000-000000000004';
export async function makeGeneratedContext(){
 const tile=makeTiff({width:301}),m=await makeManifest(new Map([['a.tif',tile]])),terrainToken=await prepareTerrainOriginal({explicit:true,manifestBytes:new TextEncoder().encode(m.manifest),expectedManifestSha:m.sha,tiles:[{name:'a.tif',bytes:tile}]});
 const item={type:'trace',segments:[Array.from({length:13},(_,i)=>point(700000+i*100))]},w={...plan(),criteria:[{metric:'distanceM',min:1190,max:1210},{metric:'estimatedMinutes',min:3.5,max:3.7},{metric:'ascentM',min:17,max:19},{metric:'bandFraction',bands:[2],min:.8,max:1}]};
 const record=await makePackage({item,source:'generated',cacheRevision:'cyclocoach-session-r29-v4-'+'a'.repeat(16),mapDigest:KNOWN_ARCHIVE});
 const token=await prepareRouteContext({explicit:true,mode:'TRAINING-GENERATED',candidates:[{source:'generated',id:'route',record}],selectedId:'route',planBytes:new TextEncoder().encode(JSON.stringify(w)),terrain:terrainToken.terrain,explicitTerrain:true});
 const reserve=(activityId,startAt)=>makeDeviceReservation(token,{explicit:true,activityId,startAt,terrainToken});
 return {token,terrainToken,reserve,terrainRow:terrainOriginalRow(terrainToken)}
}
export async function contextFixture(){
 const x=await fixture(),g=await makeGeneratedContext(),reservations=[];
 for(const [id,at] of [[ID,START],[THIRD,START+172800000],[PENDING,START+259200000]])reservations.push([id,await g.reserve(id,at)]);
 return {...x,g,contexts:[{name:'reservations',rows:reservations},{name:'terrains',rows:[[g.terrainToken.key,g.terrainRow]]}]}
}
export const contextSchemas=()=>['reservations','terrains'].map(name=>({name,keyPath:null,autoIncrement:false,indexes:[]}));
