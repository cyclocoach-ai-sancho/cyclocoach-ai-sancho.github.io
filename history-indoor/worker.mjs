import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q-r23f2.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {project} from '../history/view.mjs';
import {projectIndoor} from './view.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 let stage='DELTA';
 try{
  const delta=await readDelta();stage='LECTEUR';self.postMessage({progress:'Vérification des séances intérieures et des fenêtres continues…'});
  const s=await rebuildCandidate(delta,localDay(Date.now()),{includeAnalytics:true});stage='ANALYSES';if(!s.analytics||s.activationAuthorized!==false)throw Error();
  stage='CATALOGUE';const cat=project(s.catalog);if(cat.rows.length!==s.activities)throw Error();
  stage='PROJECTION';const view=projectIndoor(s.analytics,cat.counts.indoor);self.postMessage({status:'OK',view})
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
