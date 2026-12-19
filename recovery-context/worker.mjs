let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 let stage='MODULES';const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  progress('MODULES','Chargement des moteurs vérifiés…');
  const {readDelta}=await import('../supplement/read-delta-q.mjs');
  const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
  const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
  const {readContextForReview}=await import('../context-migration/context-reader-v3.mjs');
  const {settingStatus}=await import('../patch/patch-bundle.mjs');
  const {capture,projectRecovery}=await import('../recovery/view.mjs');
  const {projectContext}=await import('./view.mjs');
  const now=Date.now(),rows=new Map();let profile=null;
  progress('LECTEUR','Vérification du catalogue et de la charge…');
  const delta=await readDelta(),s=await rebuildCandidate(delta,localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>capture(rows,r,profile)});
  progress('CONTEXTE','Vérification du journal daté et des confirmations…');
  const c=await readContextForReview(),legacy=settingStatus(delta)[1]==='1'?delta.changes[1].after?.value??null:null;
  const load=projectRecovery(s,rows,profile,c.calendar.value,now);
  progress('PRUDENCE','Recoupement avec les observations déclarées…');
  const view=projectContext(load,s.catalog,c.wellbeing.value,legacy,now);self.postMessage({status:'OK',view})
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
