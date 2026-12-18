import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q-r23f2.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {project} from '../history/view.mjs';
import {projectHistory,ReviewError} from './view.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 let stage='DELTA';
 try{
  self.postMessage({progress:'Vérification du catalogue et recalcul des comparaisons…'});
  const delta=await readDelta();stage='LECTEUR';
  const s=await rebuildCandidate(delta,localDay(Date.now()),{includeAnalytics:true});stage='CATALOGUE';const v=project(s.catalog);
  if(s.activationAuthorized!==false||v.rows.length!==s.activities)throw Error('SOURCE');
  stage='ANALYSES-ABSENTES';if(!s.analytics)throw Error();stage='PROJECTION';const view=projectHistory(s.analytics,v.counts.road);stage='TRANSFERT';self.postMessage({status:'OK',view})
 }catch(e){self.postMessage({status:'REVIEW',reason:e instanceof ReviewError?e.message:stage})}
};
