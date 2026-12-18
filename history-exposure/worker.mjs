import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q-r23f2.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {projectExposure} from './view.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 let stage='DELTA';
 try{
  const delta=await readDelta(),date=localDay(Date.now());stage='LECTEUR';self.postMessage({progress:'Vérification et recalcul des mesures cardiaques…'});
  const s=await rebuildCandidate(delta,date,{includeAnalytics:true});stage='ANALYSES';if(!s.analytics||s.activationAuthorized!==false)throw Error();
  stage='PROJECTION';const view=projectExposure(s.analytics,s.catalog.source,date,s.activities);self.postMessage({status:'OK',view})
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
