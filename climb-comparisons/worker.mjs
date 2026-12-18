import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q-r24b.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {capture,buildCatalogView} from '../climb-catalog/catalog.mjs?rev=r24c';
import {listGroups,listReferences,compareGroup} from './view.mjs';
let used=false,busy=false,catalog=null;
function group(i){const references=listReferences(catalog,i);self.postMessage({type:'references',index:i,references,view:compareGroup(catalog,i,references[0].index)});}
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 try{
  if(data?.type==='read'&&!used){
   used=true;stage='LECTEUR';self.postMessage({progress:'Vérification des FIT primaires et des passages…'});
   const rows=new Map(),s=await rebuildCandidate(await readDelta(),localDay(Date.now()),{onPrimary:r=>capture(rows,r)});
   stage='CATALOGUE';catalog=buildCatalogView(s,rows,{includeEvidence:true});const groups=listGroups(catalog);self.postMessage({type:'groups',groups,roadCount:catalog.roadCount,passages:catalog.passages,unlocated:catalog.unlocated,ambiguous:catalog.ambiguous});
   if(groups.length){stage='COMPARAISON';group(groups[0].index)}else self.postMessage({type:'empty'});
  }else if(data?.type==='group'){stage='COMPARAISON';group(data.index)}
  else if(data?.type==='reference'){stage='COMPARAISON';self.postMessage({type:'comparison',index:data.index,reference:data.reference,view:compareGroup(catalog,data.index,data.reference)})}
  else throw Error();
 }catch{self.postMessage({type:'error',stage})}finally{busy=false}
}
