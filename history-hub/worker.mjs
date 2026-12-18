import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q-r23g.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {capture} from '../history-periods/view.mjs';
import {openPrimary} from '../history-detail/source.mjs';
import {inspectPrimary} from '../history-detail/detail.mjs';
import {observed} from '../history-analysis/observed.mjs';
import {readVariant,inspectEnergy} from '../history-analysis/energy.mjs';
import {analyzeSlopes} from '../history-slopes/slopes.mjs';
import {summarize} from './view.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 let stage='DELTA';
 try{
  const delta=await readDelta(),date=localDay(Date.now()),captured=new Map();stage='LECTEUR';self.postMessage({progress:'Reconstruction unique des vues historiques…'});
  const s=await rebuildCandidate(delta,date,{includeAnalytics:true,onPrimary:r=>capture(captured,r)});stage='ANALYSES';if(!s.analytics||s.activationAuthorized!==false)throw Error();
  self.postMessage({progress:'Contrôle de la variante et de la dernière sortie…'});stage='VARIANTE';const variant=await readVariant(s);
  stage='FIT';const a=s.catalog.manifest.activities.slice().sort((x,y)=>JSON.parse(y.reviewKey)[0]-JSON.parse(x.reviewKey)[0])[0],raw=await openPrimary(s,a);
  const detail={startMs:631065600000+JSON.parse(a.reviewKey)[0]*1000,fit:await inspectPrimary(raw,a),observed:observed(raw,a.kind),energy:await inspectEnergy(s,a,raw,variant),slopes:analyzeSlopes(raw,a.kind)};
  stage='COHERENCE';const view=summarize(s,captured,date,detail);self.postMessage({status:'OK',view})
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
