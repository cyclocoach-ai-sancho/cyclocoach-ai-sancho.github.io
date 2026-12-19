let busy=false,used=false,seed,api,prepared=null,preparedAt=null,previewId=null;
function clear(){prepared=null;preparedAt=null;previewId=null}
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 async function view(){const state=await api.readPilot(seed,Date.now());
  self.postMessage({type:'ready',view:{revision:state.revision,days:state.ledger.days.length,available:state.ledger.days.filter(d=>d.available).length,activationAuthorized:false}})}
 try{
  if(data?.type==='read'&&!used){
   used=true;progress('MODULES','Chargement des moteurs vérifiés…');
   const {readContextForReview}=await import('../context-migration/context-reader-v3.mjs'),{fingerprint}=await import('../context-migration/bundle.mjs'),{baseline}=await import('../coach-availability/state.mjs'),{readPilot}=await import('../coach-availability/storage.mjs'),{seal,unseal,review}=await import('./bundle.mjs'),{restoreEmpty}=await import('./restore.mjs');
   api={readPilot,seal,unseal,review,restoreEmpty};progress('SOURCE','Relecture du contexte migré…');
   const c=await readContextForReview();seed=baseline(c,await fingerprint(c));progress('PILOTE','Contrôle du registre de disponibilités…');await view();
  }else if(data?.type==='export'&&seed){
   clear();progress('CHIFFREMENT','Chiffrement et relecture de contrôle…');const now=Date.now(),state=await api.readPilot(seed,now),blob=await api.seal(state,seed,now,data.pass);
   self.postMessage({type:'export',blob,revision:state.revision});
  }else if(data?.type==='import'&&seed){
   clear();progress('DECHIFFREMENT','Vérification du fichier, sans écriture…');const now=Date.now(),candidate=await api.unseal(data.blob,seed,now,data.pass),current=await api.readPilot(seed,now),v=api.review(current,candidate,seed,now);
   if(v.status==='EMPTY'){prepared=candidate;preparedAt=Date.now();previewId=crypto.randomUUID();v.previewId=previewId}
   self.postMessage({type:'preview',view:v});
  }else if(data?.type==='restore'&&prepared&&data.explicit===true&&data.previewId===previewId&&Date.now()>=preparedAt&&Date.now()-preparedAt<=300000){
   const candidate=prepared;clear();progress('RESTAURATION','Restauration dans le seul pilote vide…');const v=await api.restoreEmpty(seed,candidate,{explicit:true});
   self.postMessage({type:'restored',view:v});await view();
  }else throw Error('MESSAGE');
 }catch{clear();self.postMessage({type:'error',stage})}finally{busy=false}
}
