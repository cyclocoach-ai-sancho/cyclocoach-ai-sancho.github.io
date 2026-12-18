import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {project} from '../history/view.mjs';
import {openPrimary} from '../history-detail/source.mjs';
import {inspectPrimary} from '../history-detail/detail.mjs';
import {observed} from '../history-analysis/observed.mjs';
import {readVariant,inspectEnergy} from '../history-analysis/energy.mjs';
import {analyzeSlopes} from './slopes.mjs';
let variant=null,candidate=null,activities=null,used=false,busy=false;
async function detail(i){
 if(!candidate||!Number.isSafeInteger(i)||i<0||i>=activities.length)throw Error('INDEX');
 const a=activities[i],raw=await openPrimary(candidate,a);return {detail:await inspectPrimary(raw,a),observed:observed(raw,a.kind),energy:await inspectEnergy(candidate,a,raw,variant),slopes:analyzeSlopes(raw,a.kind)};
}
self.onmessage=async({data})=>{
 if(busy)return;busy=true;
 try{
  if(data?.type==='read'&&!used){
   used=true;self.postMessage({progress:'CATALOGUE'});
   const s=await rebuildCandidate(await readDelta(),localDay(Date.now())),view=project(s.catalog);
   if(s.activationAuthorized!==false||view.rows.length!==s.activities)throw Error('SOURCE');
   activities=s.catalog.manifest.activities.slice().sort((a,b)=>JSON.parse(b.reviewKey)[0]-JSON.parse(a.reviewKey)[0]);candidate=s;
   self.postMessage({progress:'VARIANTE'});variant=await readVariant(s);
   self.postMessage({type:'catalogue',rows:view.rows});
   self.postMessage({progress:'FIT'});
   self.postMessage({type:'detail',index:0,detail:await detail(0)});
  }else if(data?.type==='detail'){
   self.postMessage({progress:'FIT'});self.postMessage({type:'detail',index:data.index,detail:await detail(data.index)});
  }else throw Error('MESSAGE');
 }catch{self.postMessage({type:'error'})}finally{busy=false}
};
