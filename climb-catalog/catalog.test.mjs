import test from 'node:test';
import assert from 'node:assert/strict';
import {geometryBlocks,candidatesFromBlocks,analyzeClimbs} from './segments-v2.mjs';
import {analyzeClimbs as priorAnalyze} from '../climb-candidates/segments.mjs';
import {groupPassages,sampleTrace,compatible,capture,buildCatalogView} from './catalog.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../supplement/collection-reader-r24b.mjs';
import {qualifiedFixture} from '../migration/legacy/banc-r4p18/historique/a22v3--a09--qualified-fixtures.mjs';
const id='a'.repeat(64),rows=()=>Array.from({length:81},(_,i)=>({time:1000+i,distance:5*i,alt:100+.25*i,hr:130,cadence:90,lat:48+i*5/111195,lon:2}));
function passage(r=rows()){return candidatesFromBlocks(geometryBlocks(r,[[1000,1080]]),id,'strict')[0]}
function shifted(p,i,meters=0){
 const dl=meters/(111195*Math.cos(48*Math.PI/180)),trace=p.trace.map(x=>({...x,gps:[x.gps[0],x.gps[1]+dl]}));
 return {...p,start:p.start+i*86400,end:p.end+i*86400,passageKey:id+'-'+i,trace,startGPS:trace[0].gps,endGPS:trace.at(-1).gps}
}
test('real block segmentation unchanged for FIT without GPS, GPS evidence explicitly unavailable',()=>{
 const raw=new Uint8Array(qualifiedFixture({elapsed:100})),a=priorAnalyze(raw,'road',id),b=analyzeClimbs(raw,'road',id);
 assert.equal(a.geometrySeconds,b.geometrySeconds);assert.equal(a.passages.length,b.passages.length);assert.equal(a.passages[0].meters,b.passages[0].meters);assert.equal(b.passages[0].gpsQualified,false);assert.equal(b.passages[0].trace,null);
});
test('qualifies physically coherent GPS trace, rejects GPS jump and motionless coordinates',()=>{
 const p=passage();assert.equal(p.gpsQualified,true);assert.equal(sampleTrace(p).length,21);
 const r=rows();r[30].lon+=1;assert.equal(passage(r).gpsQualified,false);
 const still=rows().map(x=>({...x,lat:48,lon:2}));assert.equal(passage(still).gpsQualified,false);
});
test('repeated direction accepted, reversed direction, parallel route and different limits not merged',()=>{
 const p=passage(),b=shifted(p,1,6),rev=shifted(p,2);rev.trace=rev.trace.map((x,i)=>({...x,gps:rev.trace.at(-1-i).gps}));rev.startGPS=rev.trace[0].gps;
 const far=shifted(p,3,65),short=shifted(p,4);short.meters*=.7;short.trace=short.trace.map(x=>({...x,distance:x.distance*.7}));
 const r=groupPassages([p,b,rev,far,short]);assert.equal(r.groups[0].passages.length,2);assert.equal(r.groups.length,4);assert.equal(r.ambiguous.length,0);
});
test('similar endpoints with divergent interior path not merged; complete-link prevents chain',()=>{
 const p=passage(),b=shifted(p,1,12),c=shifted(p,2,24);const result=groupPassages([p,b,c]);assert.equal(result.groups.length,1);assert.equal(result.groups[0].passages.length,2);assert.equal(result.ambiguous.length,1);
 const curved=shifted(p,3);curved.trace[4]={...curved.trace[4],gps:[curved.trace[4].gps[0],curved.trace[4].gps[1]+.001]};assert.equal(compatible({...p,samples:sampleTrace(p)},{...curved,samples:sampleTrace(curved)}),false);
});
test('real archive reader visits each primary once; no imaginary groups or duplicated FIT variants',async()=>{
 const {seed,collection}=await readBackup(await fixture()),rows=new Map();
 await inspectCollection(seed,collection.files,{onPrimary:r=>capture(rows,r)});
 const v=buildCatalogView({catalog:collection.catalog,activities:2,added:1,activationAuthorized:false},rows);
 assert.equal(v.roadCount,2);assert.equal(v.passages,2);assert.equal(v.unlocated,2);assert.equal(v.groups.length,0);assert.equal(v.activationAuthorized,false);assert.equal(v.recordAuthorized,false);
 const first=collection.catalog.manifest.activities[0];rows.delete(first.primary.id);assert.throws(()=>buildCatalogView({catalog:collection.catalog,activities:2,added:1,activationAuthorized:false},rows),{message:'INVENTAIRE'});
});
