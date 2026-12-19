let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;let stage='MODULES';
 try{
  self.postMessage({progress:'Chargement du socle vérifié…'});
  const {readDelta}=await import('../supplement/read-delta-q.mjs');
  const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
  const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
  const {capture,project}=await import('./view.mjs');
  const rows=new Map(),periodRows=new Map(),now=Date.now();let profile=null;
  stage='LECTEUR';self.postMessage({progress:'Vérification des séances et des observations…'});
  const s=await rebuildCandidate(await readDelta(),localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>capture(rows,periodRows,r,profile)});
  stage='CONCORDANCE';self.postMessage({status:'OK',view:project(s,rows,periodRows,profile,now)});
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
