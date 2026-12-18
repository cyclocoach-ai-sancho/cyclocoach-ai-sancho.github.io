import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q-r24b.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {capture,buildCatalogView} from './catalog.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 let stage='DELTA';
 try{
  const delta=await readDelta(),date=localDay(Date.now()),rows=new Map();stage='LECTEUR';self.postMessage({progress:'Lecture et segmentation des FIT primaires…'});
  const s=await rebuildCandidate(delta,date,{onPrimary:r=>capture(rows,r)});stage='INVENTAIRE';if(rows.size!==s.activities)throw Error();
  self.postMessage({progress:'Rapprochement des passages dans le même sens…'});stage='RAPPROCHEMENT';const view=buildCatalogView(s,rows);self.postMessage({status:'OK',view})
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
