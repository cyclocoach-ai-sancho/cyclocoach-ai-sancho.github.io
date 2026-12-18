import test from 'node:test';
import assert from 'node:assert/strict';
import {projectDemand} from './view.mjs';
import {geometryBlocks,candidatesFromBlocks} from '../climb-catalog/segments-v2.mjs';
import {groupPassages,capture,buildCatalogView} from '../climb-catalog/catalog-evidence-r24d.mjs';
import {fixture} from '../migration/fixture.mjs';
import {readBackup} from '../migration/legacy/banc-r9n-backup/backup.mjs';
import {inspectCollection} from '../supplement/collection-reader-r24b.mjs';
const profile={rest:55,threshold:158,max:172},id='f'.repeat(64),start=1165399200;
function passage(g,d,duration=80,hr=130,cadence=90){
 const t=start+d*86400+g*1000,r=Array.from({length:duration+1},(_,i)=>({time:t+i,distance:400*i/duration,alt:100+20*i/duration,hr,cadence,lat:48+400*i/duration/111195,lon:2+g*.01}));
 const p=candidatesFromBlocks(geometryBlocks(r,[[t,t+duration]]),id,'strict')[0];assert.ok(p);return p;
}
function catalog(ps){const {groups}=groupPassages(ps);return {schema:'R24B-catalog-v1',activationAuthorized:false,recordAuthorized:false,evidence:groups,groups:groups.map(()=>({})),roadCount:ps.length}}
function set(groups,dates=3){return groups.flatMap(([duration,hr],g)=>Array.from({length:dates},(_,d)=>passage(g,d,duration,hr)))}
test('four stable personal groups produce descriptive quartiles, never a difficulty verdict',()=>{
 const v=projectDemand(catalog(set([[80,105],[120,120],[180,145],[240,160]])),profile);
 assert.equal(v.eligibleGroups,4);assert.equal(v.classified,4);assert.deepEqual(v.entries.map(x=>x.observedClass),['faible','moyenne','élevée','très élevée']);assert.ok(v.entries.every(x=>x.difficulty==='NON-EVALUEE'&&x.qualifiedDates===3));assert.equal(v.difficultyEstimated,false);assert.equal(v.activationAuthorized,false);assert.ok(!JSON.stringify(v).includes(id));
});
test('ties or near separation do not invent classes; too few groups or dates withheld',()=>{
 const tied=projectDemand(catalog(set([[80,130],[80,130],[80,130],[80,130]])),profile);assert.equal(tied.classified,0);assert.ok(tied.entries.every(x=>x.status==='ECART-INSUFFISANT'));
 const small=projectDemand(catalog(set([[80,130],[120,140]])),profile);assert.equal(small.classified,0);assert.ok(small.entries.every(x=>x.status==='BASE-INSUFFISANTE'));
 const dates=projectDemand(catalog(set([[80,130]],2)),profile);assert.equal(dates.entries[0].status,'DATES-INSUFFISANTES');assert.equal(dates.entries[0].burden,null);
});
test('variable observations, incomplete sensors, same-day repeats or provisional mode refused',()=>{
 const varied=projectDemand(catalog([passage(0,0,80,110),passage(0,1,80,130),passage(0,2,80,145)]),profile);assert.equal(varied.entries[0].status,'OBSERVATIONS-VARIABLES');
 const a=passage(0,0),b=passage(0,1),c=passage(0,2);c.heartSeconds=30;assert.equal(projectDemand(catalog([a,b,c]),profile).entries[0].qualifiedDates,2);
 c.heartSeconds=c.seconds;c.mode='provisional-interior';assert.equal(projectDemand(catalog([a,b,c]),profile).entries[0].qualifiedDates,2);
 const same={...b,start:b.start+500,end:b.end+500,passageKey:id+'-same'};assert.equal(projectDemand(catalog([a,b,same]),profile).entries[0].qualifiedDates,2);
});
test('actual archive no geolocated group: abstention and profile guard',async()=>{
 const {seed,collection}=await readBackup(await fixture()),rows=new Map();
 const raw=await inspectCollection(seed,collection.files,{onPrimary:r=>capture(rows,r)});
 const v=buildCatalogView({catalog:collection.catalog,activities:2,added:1,activationAuthorized:false},rows,{includeEvidence:true});
 const d=projectDemand(v,raw.loadSport.profile);assert.equal(d.groups,0);assert.equal(d.classified,0);assert.throws(()=>projectDemand(v,{rest:100,threshold:90,max:180}),{message:'PROFIL'});
});
