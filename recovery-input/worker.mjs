let used=false,busy=false,seed,inventory,snapshot,rows,profile,legacy,api;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 async function show(state,now,type){
  const load=api.projectRecovery(snapshot,rows,profile,state.ledger,now),context=api.projectContext(load,snapshot.catalog,state.journal,legacy,now);
  self.postMessage({type,view:api.projectInput(state,seed,inventory,now),load:{confirmed:load.confirmedDays,strict:load.strictComparison35.direction},context:{caution:context.caution,observation:context.observation,flags:context.flags}})
 }
 try{
  if(data?.type==='read'&&!used){
   used=true;progress('MODULES','Chargement des moteurs…');
   const {readDelta}=await import('../supplement/read-delta-q.mjs');
   const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
   const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
   const {dayInventory}=await import('../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs');
   const {readContextForReview}=await import('../context-migration/context-reader-v3.mjs');
   const {fingerprint}=await import('../context-migration/bundle.mjs');
   const {settingStatus}=await import('../patch/patch-bundle.mjs');
   const {capture,projectRecovery}=await import('../recovery/view.mjs');
   const {projectContext}=await import('../recovery-context/view.mjs');
   const {baseline,projectInput}=await import('./state.mjs');const {readPilot,savePilot}=await import('./storage.mjs');api={projectRecovery,projectContext,projectInput,savePilot,readPilot,localDay};
   const now=Date.now();rows=new Map();profile=null;
   progress('CATALOGUE','Vérification du catalogue et du journal…');
   const delta=await readDelta(),c=await readContextForReview();
   snapshot=await rebuildCandidate(delta,localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>capture(rows,r,profile)});
   legacy=settingStatus(delta)[1]==='1'?delta.changes[1].after?.value??null:null;
   inventory=dayInventory(snapshot.catalog,now);seed=baseline(c,inventory,await fingerprint(c));
   progress('PILOTE','Recherche du journal pilote séparé…');
   await show(await readPilot(seed,now),now,'ready');
  }else if(data?.type==='save'&&api&&seed){
   progress('ECRITURE','Enregistrement explicite dans le registre pilote…');
   const now=Date.now();if(api.localDay(now)!==inventory.asOf)throw Error();
   // Verify proposed projection before committing any change; storage repeats checks atomically.
   const {perform}=await import('./state.mjs');
   const prior=await api.readPilot(seed,now),next=perform(prior,seed,inventory,data.command,now);
   api.projectContext(api.projectRecovery(snapshot,rows,profile,next.ledger,now),snapshot.catalog,next.journal,legacy,now);
   const saved=await api.savePilot(seed,inventory,data.command);
   progress('RELECTURE','Contrôle après enregistrement…');
   const after=Date.now(),verified=await api.readPilot(seed,after);if(JSON.stringify(saved)!==JSON.stringify(verified))throw Error();
   await show(verified,after,'saved');
  }else throw Error();
 }catch{self.postMessage({type:'error',stage})}finally{busy=false}
}
