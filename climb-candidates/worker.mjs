import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q-r23g.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {project} from '../history/view.mjs';
import {openPrimary} from '../history-detail/source.mjs';
import {analyzeClimbs} from './segments.mjs';
let used=false,busy=false,candidate=null,activities=[];
async function analyze(index){
 if(!candidate||!Number.isSafeInteger(index)||index<0||index>=activities.length)throw Error();
 const a=activities[index],raw=await openPrimary(candidate,a),v=analyzeClimbs(raw,a.kind,a.primary.id);
 const passages=v.passages.map(({passageKey,startGPS,endGPS,...p})=>p); // no IDs or coordinates sent to display
 self.postMessage({type:'analysis',index,view:{...v,passages}});
}
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 try{
  if(data?.type==='read'&&!used){
   used=true;stage='CATALOGUE';self.postMessage({progress:'Vérification du catalogue…'});
   candidate=await rebuildCandidate(await readDelta(),localDay(Date.now()));const v=project(candidate.catalog);
   if(candidate.activationAuthorized!==false||v.rows.length!==candidate.activities)throw Error();
   activities=candidate.catalog.manifest.activities.filter(a=>a.kind==='road').sort((x,y)=>JSON.parse(y.reviewKey)[0]-JSON.parse(x.reviewKey)[0]);
   const rows=v.rows.filter(r=>r.kind==='road');if(rows.length!==activities.length)throw Error();
   self.postMessage({type:'catalogue',rows});if(!rows.length){self.postMessage({type:'empty'});return}
   stage='FIT';self.postMessage({progress:'Détection des montées candidates…'});await analyze(0)
  }else if(data?.type==='detail'){stage='FIT';self.postMessage({progress:'Détection des montées candidates…'});await analyze(data.index)}else throw Error()
 }catch{self.postMessage({type:'error',stage})}finally{busy=false}
}
