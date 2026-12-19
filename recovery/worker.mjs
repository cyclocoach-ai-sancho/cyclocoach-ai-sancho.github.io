let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 let stage='MODULES';const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  progress('MODULES','Chargement des moteurs historiques vérifiés…');
  const {readDelta}=await import('../supplement/read-delta-q.mjs');
  const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
  const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
  const {readContextForReview}=await import('../context-migration/context-reader-v3.mjs');
  const {capture,projectRecovery}=await import('./view.mjs');
  const now=Date.now(),rows=new Map();let profile=null;
  progress('LECTEUR','Vérification et répartition des efforts par journée locale…');
  const s=await rebuildCandidate(await readDelta(),localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>capture(rows,r,profile)});
  progress('CONTEXTE','Vérification des confirmations de journées…');
  const c=await readContextForReview();
  progress('FENETRES','Recoupement des volumes et des fenêtres de 7 et 42 jours…');
  const view=projectRecovery(s,rows,profile,c.calendar.value,now);self.postMessage({status:'OK',view})
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
