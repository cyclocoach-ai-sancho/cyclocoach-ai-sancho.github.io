// Runs in fresh CI browser, fictitious backup only. Never uses the production DB.
import {stageBackup,inspectStage,FIXTURE_PREFIX,DB_NAME} from './stage.mjs';
import {fixture} from './fixture.mjs';
const date='2026-12-18',assert=(v,m)=>{if(!v)throw Error(m)};
export async function run(){
 const f=await fixture(),base=FIXTURE_PREFIX+crypto.randomUUID(),bad=base+'-bad',abort=base+'-abort',race=base+'-race';
 const valid=await stageBackup(f,date,{name:base});
 assert(valid.status==='STAGED'&&valid.committed&&valid.reopened&&valid.activities===2&&valid.activationAuthorized===false,'stage/reopen');
 const again=await inspectStage(date,{name:base});assert(again.status==='VERIFIED'&&again.independentFITs===1,'persistent read');
 assert((await stageBackup(f,date,{name:base})).status==='OCCUPIED','no overwrite');
 assert((await inspectStage(date,{name:base})).status==='VERIFIED','original preserved');
 assert((await stageBackup(f.slice(0,-1),date,{name:bad})).status==='LENGTH','bad bytes');
 assert(!(await indexedDB.databases()).some(x=>x.name===bad),'invalid data created database');
 const cancelled=await stageBackup(f,date,{name:abort,abortForTest:true});
 assert(cancelled.status==='INTERRUPTED'&&!cancelled.committed,'rollback');
 assert((await inspectStage(date,{name:abort})).status==='ABSENT','no partial record');
 const pair=await Promise.all([stageBackup(f,date,{name:race}),stageBackup(f,date,{name:race})]);
 assert(pair.filter(x=>x.status==='STAGED').length===1&&pair.filter(x=>x.status==='OCCUPIED').length===1,'concurrent restore');
 assert((await inspectStage(date,{name:race})).status==='VERIFIED','race persisted');
 const tamper=await new Promise((ok,no)=>{const r=indexedDB.open(race,1);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 try{await new Promise((ok,no)=>{const tx=tamper.transaction('backup','readwrite'),s=tx.objectStore('backup'),r=s.get('candidate');r.onsuccess=()=>{const v=r.result;v.fingerprint='0'.repeat(64);s.put(v,'candidate')};tx.oncomplete=ok;tx.onabort=no})}finally{tamper.close()}
 assert((await inspectStage(date,{name:race})).status==='REVIEW','tampered persistent record refused');
 assert(!(await indexedDB.databases()).some(x=>x.name===DB_NAME||!x.name.startsWith(FIXTURE_PREFIX)),'production/legacy DB accessed');
 return 'RESULT-UI R22C atomic staging, reread, invalid refusal, rollback, concurrent conflict, tamper detection and legacy DB isolation OK';
}
