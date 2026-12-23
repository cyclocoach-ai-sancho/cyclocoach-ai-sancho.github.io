// Entirely fabricated fixture for software/CI. No personal routes or assets.
import assert from 'node:assert/strict';
import {forward,inverse} from '../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {makePackV4,digestText,canonicalV4,verifyPackV4,rebuildV4FromPacks} from '../coach-route-choice/policy-v4/pack-v4.mjs';
import {sealMapSetV4} from '../coach-route-choice/policy-v4/map-set-v4.mjs';
import {revisionKeyV4} from '../coach-route-choice/policy-v4/map-catalog-v4.mjs';
import {bindSelectedRouteWithSearchV4,selectedTraceDigestV4} from '../coach-route-forecast/session/r32q/source-binding.mjs';
import {verifyQuarantine,classifyStudyCandidate} from './r38r-quarantine-study-lib.mjs';
import {beginJournal,appendJournal,normalizeSample} from '../native-activity/r32r/journal.mjs';
export async function makeFixture(){
 const base=forward(48,2),node=(id,x,y)=>({type:'node',id,...inverse(base[0]+x,base[1]+y),tags:{}}),ns=Array.from({length:6},(_,i)=>node(i+1,i*100,0));for(let i=1;i<=7;i++)ns.push(node(6+i,500,i*100));ns.push(node(20,600,0),node(21,700,0),node(30,-300,-500),node(31,-200,-500),node(32,-100,-500),node(33,-100,-400));
 const way=(id,nodes,tags={})=>({type:'way',id,nodes,tags:{highway:'residential',surface:'asphalt',...tags}}),ws=[way(101,[1,2,3,4,5,6]),way(102,[6,7,8,9,10,11,12,13]),way(103,[6,20,21]),way(104,[30,31],{highway:'trunk_link',oneway:'yes'}),way(105,[31,32]),way(106,[32,33])];
 const raw={dataset:'osm-'+'a'.repeat(64),snapshot:'2026-12-01T00:00:00Z',nodes:ns,ways:ws,relations:[{type:'relation',id:900,tags:{type:'restriction',restriction:'only_left_turn'},members:[{type:'way',role:'from',ref:104},{type:'way',role:'via',ref:105},{type:'way',role:'to',ref:106}]}]};
 const pack=await makePackV4(raw,[47.98,1.98,48.02,2.02],{id:'synthetic-study',source:'FABRICATED TEST ONLY'}),manifest=await sealMapSetV4([pack]),expectedManifestSha=await digestText(manifest),expectedRevision=await revisionKeyV4((await verifyPackV4(pack)).meta),item={type:'trace',segments:[ns.slice(0,13).map(({lat,lon})=>({lat,lon,ele:null}))]},selectedEdges=item.segments[0].slice(1).map((_,i)=>({from:i+1,to:i+2,wayId:i<5?101:102})),expectedTraceSha=await selectedTraceDigestV4(item);
 const reference={item,selectedEdges,pack,manifest,expectedManifestSha,expectedRevision,expectedTraceSha,source:'generated',navigationAuthorized:false},options={...reference,explicit:true,catalog:{readPack:async(rev,id)=>rev===expectedRevision&&id==='synthetic-study'?{raw:pack}:null}},b=await bindSelectedRouteWithSearchV4(options);assert.equal(b.status,'V4-TRACE-BOUND-CANDIDATE');
 const {source,graph}=await rebuildV4FromPacks([pack],{includeSource:true}),certificate=verifyQuarantine(source,graph,selectedEdges),xy=item.segments[0].map(p=>forward(p.lat,p.lon)),cum=[0];for(let i=1;i<xy.length;i++)cum.push(cum.at(-1)+Math.hypot(xy[i][0]-xy[i-1][0],xy[i][1]-xy[i-1][1]));const c={id:'intersection-0',startM:cum[5],endM:cum[5],type:'intersection',side:'gauche',qualified:false};assert.equal(classifyStudyCandidate({candidate:c,xy,cum,edges:selectedEdges,graph,risk:certificate.risk}),'STUDY-CORROBORATED');
 const recipe={schema:'R38S-study-recipe-v1',expectedTraceSha,expectedManifestSha,expectedRevision,bindingId:b.bindingId,candidates:[{...c,status:'STUDY-CORROBORATED'}],risk:certificate.risk,unresolved:certificate.unresolved,navigationAuthorized:false},expectedRecipeSha=await digestText(canonicalV4(recipe));
 const bundle={schema:'R38T-private-study-bundle-v1',reference,recipe,expectedRecipeSha,navigationAuthorized:false};
 // Synthetic DEVICE provenance only so the actual bank review can be tested.
 // It is never represented as a captured hardware activity.
 const id='10000000-0000-4000-8000-000000000039',start=1800000000000,j=await beginJournal(id,start,{provenance:'DEVICE'});let header=j.header,rows=[j.row],events=[];
 for(let i=0,m=0;m<1190;i++,m+=20/3.6){const point=m<=500?inverse(base[0]+m,base[1]):inverse(base[0]+500,base[1]+m-500),at=start+(i+1)*1000;events.push(normalizeSample({at,position:{timestamp:at,coords:{latitude:point.lat,longitude:point.lon,accuracy:3,speed:20/3.6}}}))}events.push({kind:'STOP',at:events.at(-1).at+1000});for(let i=0;i<events.length;i+=60){const a=await appendJournal(header,events.slice(i,i+60));header=a.header;rows.push(...a.rows)}
 return {bundle,journal:{header,rows},fixtureOnly:true};
}
