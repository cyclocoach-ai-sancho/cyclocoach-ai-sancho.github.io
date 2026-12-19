let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;let stage='MODULES';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t})};
 try{
  progress('MODULES','Chargement des moteurs vérifiés…');
  const {readDelta}=await import('../supplement/read-delta-q.mjs');
  const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
  const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
  const {readContextForReview}=await import('../context-migration/context-reader-v3.mjs');
  const {fingerprint}=await import('../context-migration/bundle.mjs');
  const {dayInventory}=await import('../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs');
  const {baseline}=await import('../recovery-input/state.mjs');
  const {readPilot}=await import('../recovery-input/storage.mjs');
  const {settingStatus}=await import('../patch/patch-bundle.mjs');
  const {capture,project:qualityProject}=await import('../history-qualities/view.mjs');
  const {project}=await import('./view.mjs');
  const rows=new Map(),periodRows=new Map(),now=Date.now();let profile=null;
  progress('LECTEUR','Vérification des séances et des observations sportives…');
  const delta=await readDelta(),s=await rebuildCandidate(delta,localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>capture(rows,periodRows,r,profile)});
  progress('JOURNAL','Vérification des observations déclarées et du registre pilote…');
  const c=await readContextForReview(),seed=baseline(c,dayInventory(s.catalog,now),await fingerprint(c)),state=await readPilot(seed,now);
  const legacy=settingStatus(delta)[1]==='1'?delta.changes[1].after?.value??null:null;
  progress('BILAN','Rapprochement des sources, sans réécriture…');
  self.postMessage({status:'OK',view:project(qualityProject(s,rows,periodRows,profile,now),state,legacy,now)});
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
