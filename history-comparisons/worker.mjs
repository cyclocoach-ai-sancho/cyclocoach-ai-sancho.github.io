import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {project} from '../history/view.mjs';
import {projectHistory} from './view.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 try{
  self.postMessage({progress:'Vérification du catalogue et recalcul des comparaisons…'});
  const s=await rebuildCandidate(await readDelta(),localDay(Date.now()),{includeAnalytics:true}),v=project(s.catalog);
  if(s.activationAuthorized!==false||v.rows.length!==s.activities)throw Error('SOURCE');
  const view=projectHistory(s.analytics,v.counts.road);self.postMessage({status:'OK',view})
 }catch{self.postMessage({status:'REVIEW'})}
};
