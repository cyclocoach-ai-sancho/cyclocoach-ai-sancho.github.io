let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;let stage='MODULES';
 try{
  self.postMessage({progress:'Chargement du catalogue vérifié…'});
  const {readDelta}=await import('../supplement/read-delta-q.mjs');
  const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
  const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
  const {capture,normalize}=await import('../history-periods/view.mjs');
  const {prepare}=await import('./view.mjs');
  const rows=new Map(),now=Date.now();stage='LECTEUR';self.postMessage({progress:'Lecture des FIT principaux et regroupement des périodes…'});
  const s=await rebuildCandidate(await readDelta(),localDay(now),{onPrimary:r=>capture(rows,r)});
  stage='INVENTAIRE';if(s.activationAuthorized!==false||rows.size!==s.activities)throw Error();
  stage='CONCORDANCE';const view=prepare(normalize(s.catalog,rows),now);self.postMessage({status:'OK',view});
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
