import test from 'node:test';import assert from 'node:assert/strict';
import {captureFiles,inspectPlan,inspectTerrainManifest,openTerrain,limits} from './intake.mjs';
import {makeTiff,makeManifest,plan} from '../../coach-route-forecast/route-use-v4/fixtures.mjs';
import {sampleGeoTiffXY} from '../../coach-route-forecast/route-use-v4/geotiff.mjs';
import {digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {profilePresentation} from './profile-view.mjs';
const enc=s=>new TextEncoder().encode(s),file=(name,raw)=>({name,bytes:typeof raw==='string'?enc(raw):raw});
test('all external reads initiated synchronously, one read per file, bounded before read',async()=>{
 let started=0;const resolvers=[],files=['a','b'].map(n=>{const f=new Blob([n]);Object.defineProperty(f,'name',{value:n});f.arrayBuffer=()=>{started++;return new Promise(ok=>resolvers.push(()=>ok(enc(n).buffer)))};return f});
 const pending=captureFiles(files,{count:2,each:4,total:4});assert.equal(started,2);resolvers.forEach(f=>f());const rows=await pending;assert.deepEqual(rows.map(x=>[x.name,new TextDecoder().decode(x.bytes)]),[['a','a'],['b','b']]);
 assert.throws(()=>captureFiles(files,{count:1,each:4,total:4}),/NOMBRE/);assert.throws(()=>captureFiles(files,{count:2,each:4,total:1}),/BUDGET/);assert.equal(started,2);
});
test('plan explicit declared criteria and exact SHA; no proof of issuance, refuse missing and hidden constraints',async()=>{
 const p=plan(),raw=JSON.stringify(p),v=await inspectPlan(file('plan.json',raw));assert.equal(v.digest,await digestText(raw));assert.deepEqual(v.workout,p);assert.equal(v.coachIssuanceVerified,false);
 await assert.rejects(inspectPlan(file('plan.json',JSON.stringify({...p,criteria:p.criteria.slice(1)}))),/CRITERES-MANQUANTS/);
 await assert.rejects(inspectPlan(file('plan.json',JSON.stringify({...p,secretConstraint:4}))),/CHAMP-NON-SUPPORTE/);
 await assert.rejects(inspectPlan(file('plan.json',JSON.stringify({...p,criteria:[...p.criteria,{metric:'bandFraction',min:0,max:1}]}))),/PLAN-PENTES/);
});
test('manifest exact independent digest and files exact set; refuse extra tiles and wrong bytes',async()=>{
 const raw=makeTiff(),f=await makeManifest(new Map([['a.tif',raw]])),m=await inspectTerrainManifest(file('terrain.json',f.manifest),f.sha);
 assert.equal(m.format,'MNT-LOCAL');assert.equal(m.originalManifestSha,f.sha);assert.equal(m.sourceAuthenticityProven,false);
 await assert.rejects(inspectTerrainManifest(file('terrain.json',f.manifest),'0'.repeat(64)),/EMPREINTE/);
 await assert.rejects(openTerrain(m,[file('wrong.tif',raw)]),/FICHIERS/);await assert.rejects(openTerrain(m,[file('a.tif',makeTiff({fn:()=>200}))]),/EMPREINTE/);
 const terrain=await openTerrain(m,[file('a.tif',raw)]);assert.equal(sampleGeoTiffXY(terrain,700000,6600000).altitudeM,100)
});
test('R20D-style archive manifest exact bytes, convert only checked declared source; no fetch',async()=>{
 const raw=makeTiff(),id='LHD_FXX_0000_0000_MNT_O_0M50_LAMB93_IGN69.tif',f=await makeManifest(new Map([[id,raw]])),tile=JSON.parse(f.manifest).tiles[0],entry={url:'https://example.invalid/synthetic.tif',retrieved:'2026-01-01',sha256:tile.sha256,filename:id,sourcePage:'https://cartes.gouv.fr/telechargement/IGNF_MNT-LIDAR-HD',license:'Licence Ouverte v2.0'},manifest=JSON.stringify([entry]),hash=await digestText(manifest);
 const v=await inspectTerrainManifest(file('sources.json',manifest),hash);assert.equal(v.format,'ARCHIVE-IGN-DECLAREE');assert.equal(v.originalManifestSha,hash);assert.notEqual(v.expectedManifestSha,hash);
 const terrain=await openTerrain(v,[file(id,raw)]);assert.equal(terrain.sourceAuthenticityProven,false);assert.equal(terrain.verticalDatumVerified,false);
 const wrong=JSON.stringify([{...entry,filename:'../fake.tif'}]);await assert.rejects(inspectTerrainManifest(file('sources.json',wrong),await digestText(wrong)),/ARCHIVE-FORMAT/);
});
test('presentation does not show unknown D+ as zero or declared altitude as measured',()=>{
 const p=profilePresentation({status:'PROFILE-ABSENT',source:'GPX-ORIGINAL',distanceM:200,altitudeCoverage:0,slopeCoverage:0,ascentM:null,descentM:null,observedAscentM:null,observedDescentM:null,bands:[{label:'Inconnue',metres:200,fraction:1}],neutral:{exactZeroM:0,underOnePositiveM:0,underOneNegativeM:0}});
 assert.equal(p.pairs.find(x=>x[0]==='D+ total descriptif')[1],'—');assert.match(p.pairs[0][1],/Aucune altitude exploitable/);assert.match(p.note,/inconnu ≠ plat/);assert.match(p.note,/\+1 %.*0 %.*−1 %/)
});
