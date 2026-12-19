let busy=false,used=false,seed,api,prepared=null,preparedAt=null;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 async function view(type){const now=Date.now(),state=await api.readPilot(seed,now);self.postMessage({type,view:{revision:state.revision,calendar:state.ledger.records.length,journal:state.journal.records.length,activationAuthorized:false}})}
 try{
  if(data?.type==='read'&&!used){
   used=true;progress('MODULES','Chargement des moteurs vérifiés…');
   const {readDelta}=await import('../supplement/read-delta-q.mjs');
   const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
   const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
   const {dayInventory}=await import('../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs');
   const {readContextForReview}=await import('../context-migration/context-reader-v3.mjs');
   const {fingerprint}=await import('../context-migration/bundle.mjs');
   const {baseline}=await import('../recovery-input/state.mjs');
   const {readPilot}=await import('../recovery-input/storage.mjs');
   const {seal,unseal,review}=await import('./bundle.mjs');
   const {restoreEmpty}=await import('./restore.mjs');
   api={readPilot,seal,unseal,review,restoreEmpty};
   progress('SOURCE','Relecture du catalogue et du contexte migré…');const now=Date.now(),s=await rebuildCandidate(await readDelta(),localDay(now)),c=await readContextForReview();
   seed=baseline(c,dayInventory(s.catalog,now),await fingerprint(c));
   progress('PILOTE','Contrôle du registre pilote…');await view('ready');
  }else if(data?.type==='export'&&seed){
   prepared=null;preparedAt=null;progress('CHIFFREMENT','Chiffrement et relecture de contrôle…');const now=Date.now(),state=await api.readPilot(seed,now);
   const blob=await api.seal(state,seed,now,data.pass);self.postMessage({type:'export',blob,revision:state.revision});
  }else if(data?.type==='import'&&seed){
   prepared=null;preparedAt=null;progress('DECHIFFREMENT','Vérification du fichier, sans écriture…');const now=Date.now(),candidate=await api.unseal(data.blob,seed,now,data.pass),current=await api.readPilot(seed,now),v=api.review(current,candidate,seed,now);
   if(v.status==='EMPTY'){prepared=candidate;preparedAt=now}
   self.postMessage({type:'preview',view:v});
  }else if(data?.type==='restore'&&prepared&&data.explicit===true&&Date.now()-preparedAt<=300000){
   const candidate=prepared;prepared=null;preparedAt=null;progress('RESTAURATION','Restauration dans le seul pilote vide…');const v=await api.restoreEmpty(seed,candidate,{explicit:true});
   self.postMessage({type:'restored',view:v});await view('ready');
  }else throw Error('MESSAGE');
 }catch{prepared=null;preparedAt=null;self.postMessage({type:'error',stage})}finally{busy=false}
}
