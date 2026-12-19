let busy=false,used=false,api,seed,snapshot,rows,profile,legacy,inventory;
async function project(transfer,now){const state=await api.readPilot(seed,now),load=api.projectRecovery(snapshot,rows,profile,state.ledger,now),context=api.projectContext(load,snapshot.catalog,state.journal,legacy,now),input=api.projectInput(state,seed,inventory,now);return api.projectHub(load,context,input,snapshot.catalog,transfer,now)}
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
   const {baseline,projectInput}=await import('../recovery-input/state.mjs');
   const {readPilot}=await import('../recovery-input/storage.mjs');
   const {parseTransfer}=await import('../recovery-evolab/view.mjs');const {projectHub}=await import('./view.mjs');api={parseTransfer,projectHub,localDay,readPilot,projectRecovery,projectContext,projectInput};
   const now=Date.now();rows=new Map();profile=null;
   progress('CATALOGUE','Lecture locale des activités et du contexte…');
   const delta=await readDelta();snapshot=await rebuildCandidate(delta,localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>capture(rows,r,profile)});
   const c=await readContextForReview();inventory=dayInventory(snapshot.catalog,now);seed=baseline(c,inventory,await fingerprint(c));legacy=settingStatus(delta)[1]==='1'?delta.changes[1].after?.value??null:null;
   self.postMessage({type:'ready',view:await project(null,now)});
  }else if(data?.type==='transfer'&&api&&seed){
   const now=Date.now();if(api.localDay(now)!==inventory.asOf)throw Error('DATE');
   progress('RELEVE','Contrôle du relevé importé, aucune écriture…');
   try{api.parseTransfer(data.text,now)}catch{self.postMessage({type:'invalid'});return}
   self.postMessage({type:'transfer',view:await project(data.text,now)});
  }else throw Error();
 }catch{self.postMessage({type:'error',stage})}finally{busy=false}
}
