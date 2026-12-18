import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q-r23f2.mjs?rev=r23g';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {capture,normalize} from './view.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 let stage='DELTA';
 try{
  const delta=await readDelta(),rows=new Map();stage='LECTEUR';self.postMessage({progress:'Lecture des sessions FIT principales…'});
  const s=await rebuildCandidate(delta,localDay(Date.now()),{onPrimary:r=>capture(rows,r)});
  stage='INVENTAIRE';if(s.activationAuthorized!==false||rows.size!==s.activities)throw Error();
  stage='PROJECTION';const view=normalize(s.catalog,rows);self.postMessage({status:'OK',view})
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
