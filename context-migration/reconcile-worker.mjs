import {readStageCatalogue} from '../migration/stage.mjs';
import {readContextForReview} from './target.mjs';
import {reviewRestored} from './reconcile.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data?.type!=='review')return;used=true;
 try{
  const catalog=await readStageCatalogue(),p=await readContextForReview(),now=Date.now();
  self.postMessage({type:'result',status:'VERIFIED',...reviewRestored(catalog,p,now)});
 }catch(e){self.postMessage({type:'result',status:e?.message==='ABSENT'?'ABSENT':'REVIEW'})}
};
