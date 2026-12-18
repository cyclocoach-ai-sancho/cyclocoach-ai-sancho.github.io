let used=false;
self.onmessage=async({data})=>{
 if(used||data?.type!=='compare'||!(/^[a-f0-9]{64}$/.test(data.proof)))return;used=true;
 try{const {readStageCatalogue}=await import('../context-migration/archive-reader-v3.mjs'),{catalogueProof}=await import('./proof.mjs');
 const proof=await catalogueProof(await readStageCatalogue());self.postMessage({type:'result',status:proof===data.proof?'HIST-OK':'HIST-ECART'});
 }catch{self.postMessage({type:'result',status:'REVIEW'})}
};
