let used=false;
self.onmessage=async({data})=>{
 if(used||data?.type!=='start')return;used=true;
 try{const {readStageCatalogue}=await import('../context-migration/archive-reader-v3.mjs'),{token}=await import('./delta-proof.mjs');self.postMessage({type:'result',status:'OK',...await token(await readStageCatalogue())})}
 catch{self.postMessage({type:'result',status:'REVIEW'})}
};
