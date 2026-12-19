let busy=false,seed,legacy,api;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 try{
  const now=Date.now();
  if(data?.type==='read'&&!seed){
   stage='MODULES';self.postMessage({progress:'Vérification du contexte local…'});
   const {readContextForReview}=await import('../context-migration/context-reader-v3.mjs'),{fingerprint}=await import('../context-migration/bundle.mjs'),{readDelta}=await import('../supplement/read-delta-q.mjs'),{settingStatus}=await import('../patch/patch-bundle.mjs'),{baseline,project}=await import('./state.mjs'),{readPilot,savePilot}=await import('./storage.mjs');
   api={project,readPilot,savePilot};stage='CONTEXTE';
   const c=await readContextForReview(),d=await readDelta();seed=baseline(c,await fingerprint(c));legacy=settingStatus(d)[0]==='1'?d.changes[0].after?.value??null:null;
  }else if(!seed||data?.type!=='save')throw Error();
  stage='REGISTRE';if(data.type==='save'){self.postMessage({progress:'Enregistrement volontaire de cette semaine…'});await api.savePilot(seed,data.command,now)}
  const state=await api.readPilot(seed,Date.now());
  self.postMessage({status:'OK',saved:data.type==='save',view:api.project(state,seed,legacy,Date.now())});
 }catch{self.postMessage({status:'REVIEW',reason:stage})}finally{busy=false}
}
