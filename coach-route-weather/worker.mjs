let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;let stage='MODULES';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  progress('MODULES','Chargement du socle vérifié…');
  const {readDelta}=await import('../supplement/read-delta-q.mjs'),{rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs'),{localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs'),{dayInventory}=await import('../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs'),{readContextForReview}=await import('../context-migration/context-reader-v3.mjs'),{fingerprint}=await import('../context-migration/bundle.mjs'),{settingStatus}=await import('../patch/patch-bundle.mjs');
  const {capture,projectRecovery}=await import('../recovery/view.mjs'),{projectContext}=await import('../recovery-context/view.mjs'),{baseline:journalSeed,projectInput}=await import('../recovery-input/state.mjs'),{readPilot:readJournal}=await import('../recovery-input/storage.mjs'),{baseline:availabilitySeed,project:projectAvailability}=await import('../coach-availability/state.mjs'),{readPilot:readAvailability}=await import('../coach-availability/storage.mjs'),{projectPlanning}=await import('../coach-planning-context/view.mjs'),{projectDurations}=await import('../coach-duration-evidence/view.mjs'),{referenceSpeed}=await import('./reference.mjs');
  const now=Date.now(),rows=new Map();let profile=null;
  progress('CATALOGUE','Vérification locale du catalogue et de la charge…');
  const delta=await readDelta(),snapshot=await rebuildCandidate(delta,localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>capture(rows,r,profile)});
  progress('REGISTRES','Lecture des disponibilités et du journal…');
  const c=await readContextForReview(),digest=await fingerprint(c),inventory=dayInventory(snapshot.catalog,now),jSeed=journalSeed(c,inventory,digest),aSeed=availabilitySeed(c,digest);
  const j=await readJournal(jSeed,now),a=await readAvailability(aSeed,now),status=settingStatus(delta);
  const legacyAvailability=status[0]==='1'?delta.changes[0].after?.value??null:null,legacyJournal=status[1]==='1'?delta.changes[1].after?.value??null:null;
  progress('PROJECTION','Recoupement des observations et des jours déclarés…');
  const load=projectRecovery(snapshot,rows,profile,j.ledger,now),context=projectContext(load,snapshot.catalog,j.journal,legacyJournal,now),input=projectInput(j,jSeed,inventory,now),availability=projectAvailability(a,aSeed,legacyAvailability,now);
  // A concurrent pilot change or midnight invalidates this snapshot.
  if(localDay(Date.now())!==localDay(now)||JSON.stringify(await readJournal(jSeed,Date.now()))!==JSON.stringify(j)||JSON.stringify(await readAvailability(aSeed,Date.now()))!==JSON.stringify(a))throw Error('REVISION');
  const planning=projectPlanning(availability,load,context,input,now);self.postMessage({status:'OK',view:{duration:projectDurations(planning,snapshot,rows,now),reference:referenceSpeed(snapshot,rows,now)}});
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
