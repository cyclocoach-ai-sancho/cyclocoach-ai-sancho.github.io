// R32AK lease/read/reread pattern for a separate retrospective comparison.
// Does not write a report, open a database, activate navigation, or supply a
// route to the recorder. Caller must explicitly choose the private reference.
import {reviewStoppedDirections} from './stopped-study.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
export async function reviewRecordedStudy(bank,id,{options,recipe,expectedRecipeSha,explicit=false,atRest=false,idleConfirmed=false,signal,visible=()=>!globalThis.document?.hidden}={}){
 ck(explicit===true&&atRest===true&&idleConfirmed===true&&bank?.deviceBankOnly===true&&typeof bank.acquire==='function'&&typeof bank.store?.read==='function'&&typeof visible==='function','CONSENTEMENT-REVUE-TERRAIN');
 const active=()=>ck(!signal?.aborted&&visible(),'ACTION-A-L-ARRET');active();
 const pinned={...options,item:structuredClone(options?.item),selectedEdges:structuredClone(options?.selectedEdges)},pinnedRecipe=structuredClone(recipe);
 const release=await bank.acquire();try{active();const j=await bank.store.read(id);ck(j.verified===true&&j.header.id===id&&j.header.status==='STOPPED','ACTIVITE-NON-ARRETEE');const originalHead=j.header.head;
  const r=await reviewStoppedDirections({header:j.header,rows:j.rows,options:pinned,recipe:pinnedRecipe,expectedRecipeSha,explicit:true,signal});active();
  const again=await bank.store.read(id);active();ck(again.verified===true&&again.header.id===id&&again.header.status==='STOPPED'&&again.header.head===originalHead,'JOURNAL-MODIFIE');return {...r,sourceRechecked:true,sourceWritten:false,selectedComparisonOnly:true,recordedContextIdentityProven:false};
 }finally{release()}
}
