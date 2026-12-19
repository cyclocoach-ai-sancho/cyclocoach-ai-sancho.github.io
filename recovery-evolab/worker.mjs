let busy=false,used=false,api,load,context,catalog;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  if(data?.type==='read'&&!used){
   used=true;progress('MODULES','Chargement du socle vérifié…');
   const {readDelta}=await import('../supplement/read-delta-q.mjs');
   const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
   const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
   const {dayInventory}=await import('../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs');
   const {readContextForReview}=await import('../context-migration/context-reader-v3.mjs');
   const {fingerprint}=await import('../context-migration/bundle.mjs');
   const {settingStatus}=await import('../patch/patch-bundle.mjs');
   const {capture,projectRecovery}=await import('../recovery/view.mjs');
   const {projectContext}=await import('../recovery-context/view.mjs');
   const {baseline}=await import('../recovery-input/state.mjs');
   const {readPilot}=await import('../recovery-input/storage.mjs');
   const {projectEvolab}=await import('./view.mjs');api={projectEvolab,localDay};
   const now=Date.now(),rows=new Map();let profile=null;
   progress('CATALOGUE','Lecture locale des activités et du contexte…');
   const delta=await readDelta(),s=await rebuildCandidate(delta,localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>capture(rows,r,profile)});
   const c=await readContextForReview(),seed=baseline(c,dayInventory(s.catalog,now),await fingerprint(c)),pilot=await readPilot(seed,now),legacy=settingStatus(delta)[1]==='1'?delta.changes[1].after?.value??null:null;
   catalog=s.catalog;load=projectRecovery(s,rows,profile,pilot.ledger,now);context=projectContext(load,catalog,pilot.journal,legacy,now);
   self.postMessage({type:'ready',view:projectEvolab(load,context,catalog,null,now)});
  }else if(data?.type==='transfer'&&api&&load){
   const now=Date.now();if(api.localDay(now)!==load.asOf)throw Error('DATE');
   progress('RELEVE','Contrôle du relevé importé, aucune écriture…');
   let v;try{v=api.projectEvolab(load,context,catalog,data.text,now)}catch{self.postMessage({type:'invalid'});return}
   self.postMessage({type:'transfer',view:v});
  }else throw Error();
 }catch{self.postMessage({type:'error',stage})}finally{busy=false}
}
