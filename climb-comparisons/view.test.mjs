import test from 'node:test';
import assert from 'node:assert/strict';
import {geometryBlocks,candidatesFromBlocks} from '../climb-catalog/segments-v2.mjs';
import {groupPassages,sampleTrace,capture,buildCatalogView} from '../climb-catalog/catalog.mjs';
import {reason,listGroups,listReferences,compareGroup} from './view.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../supplement/collection-reader-r24b.mjs';
const id='a'.repeat(64),start=1165399200;
function p(day,shift=0,mode='strict',duration=80){
 const r=Array.from({length:duration+1},(_,i)=>({time:start+day*86400+i,distance:400*i/duration,alt:100+20*i/duration,hr:130,cadence:90,lat:48+400*i/duration/111195,lon:2+shift/(111195*Math.cos(48*Math.PI/180))}));
 const x=candidatesFromBlocks(geometryBlocks(r,[[r[0].time,r.at(-1).time]]),id,mode)[0];return {...x,samples:sampleTrace(x)};
}
function catalog(passages){
 const {groups}=groupPassages(passages);return {schema:'R24B-catalog-v1',activationAuthorized:false,recordAuthorized:false,evidence:groups,groups:groups.map(()=>({}))};
}
test('same group, stricter prior-date comparison, distinct extrema and no record',()=>{
 const a=p(0),b=p(1),c=p(2);b.seconds=82;b.end=b.start+82;b.vam=b.netRise/b.seconds*3600;b.heartSeconds=82;b.cadenceSeconds=82;b.ratio=b.vam/b.heart;
 const v=catalog([a,b,c]),g=listGroups(v);assert.equal(g.length,1);assert.equal(g[0].dates,3);
 const refs=listReferences(v,0),x=compareGroup(v,0,refs[0].index);assert.equal(x.comparisons.length,2);assert.equal(x.dates,3);assert.equal(x.comparisons[0].deltas.seconds,-2);assert.equal(x.extrema.time.value,80);assert.equal(x.recordAuthorized,false);assert.equal(x.fitnessChangeInferred,false);assert.ok(!JSON.stringify(x).includes(id));assert.ok(!JSON.stringify(x).includes('GPS'));
});
test('provisional, same date, later passage and shifted boundaries refused',()=>{
 const a=p(0),b=p(1,0,'provisional-interior'),c=p(2,16),d=p(3),e={...d,start:d.start-100,end:d.end-100,passageKey:id+'-same-day'};
 assert.equal(reason(d,b),'CHRONOMETRE');assert.equal(reason(d,c),'LIMITES');assert.equal(reason(d,e),'MEME-DATE');assert.equal(reason(a,d),'POSTERIEUR');
 const v=catalog([a,b,c,d,e]),ref=listReferences(v,0)[0];const x=compareGroup(v,0,ref.index);assert.equal(x.comparisons.length,1);assert.equal(x.excluded.CHRONOMETRE,1);assert.equal(x.excluded.LIMITES,1);assert.equal(x.excluded['MEME-DATE'],1);
});
test('partial FC/cadence prevents comparison or extreme for those measures',()=>{
 const a=p(0),b=p(1);a.heartSeconds=30;a.ratio=null;a.cadenceSeconds=0;a.cadence=null;
 const v=catalog([a,b]),x=compareGroup(v,0,1);assert.equal(x.comparisons[0].deltas.heart,null);assert.equal(x.comparisons[0].deltas.cadence,null);assert.equal(x.comparisons[0].deltas.ratio,null);assert.equal(x.extrema.ratio,null);assert.equal(x.extrema.time.value,80);
});
test('real archive: shared catalog projection opt-in evidence stays internal, no fabricated groups',async()=>{
 const {seed,collection}=await readBackup(await fixture()),rows=new Map();
 await inspectCollection(seed,collection.files,{onPrimary:r=>capture(rows,r)});
 const s={catalog:collection.catalog,activities:2,added:1,activationAuthorized:false};
 assert.equal(buildCatalogView(s,rows).evidence,undefined);
 const v=buildCatalogView(s,rows,{includeEvidence:true});assert.deepEqual(listGroups(v),[]);assert.equal(v.unlocated,2);
});
