import {readStageCatalogue} from '../migration/stage.mjs';
import {readContextForReview} from './target.mjs';
import {diagnoseLocal} from './reconcile-diagnostic.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data?.type!=='review')return;used=true;
 try{const r=await diagnoseLocal({readCatalogue:readStageCatalogue,readContext:readContextForReview});self.postMessage({type:'result',...r})}
 catch{self.postMessage({type:'result',status:'DIAGNOSTIC-INTERNE'})}
};
