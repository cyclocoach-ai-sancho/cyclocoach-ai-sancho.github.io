let busy=false;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  if(!['read','compare'].includes(data?.type)||!Array.isArray(data.items))throw Error('MESSAGE');
  progress('MODULES','Chargement du socle vérifié…');
  const module=async(label,path,names)=>{
   progress('MODULES-'+label,'Chargement : '+label+'…');
   const m=await import(path);
   if(names.some(k=>typeof m[k]!=='function'))throw Error('EXPORT');
   return m;
  };
  const {mapStore}=await module('CARTE','../coach-map-storage/storage.mjs',[]);
  progress('CARTE','Relecture de la carte locale…');const map=await mapStore.readGraph(p=>progress('CARTE','Zones vérifiées : '+p.done+' / '+p.total));
  if(map.status==='ABSENT'){self.postMessage({status:'ABSENT'});return}if(map.status!=='VERIFIED'||map.view.knownArchive!==true)throw Error('SOURCE');
  const {readDelta}=await module('DELTA','../supplement/read-delta-q.mjs',["readDelta"]);
  const {rebuildCandidate}=await module('HISTORIQUE','../supplement/history-reader-q-r25a.mjs',["rebuildCandidate"]);
  const {localDay}=await module('CALENDRIER','../context-migration/legacy/banc-r10h-local-calendar/local.mjs',["localDay"]);
  const {dayInventory}=await module('JOURS','../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs',["dayInventory"]);
  const {readContextForReview}=await module('CONTEXTE','../context-migration/context-reader-v3.mjs',["readContextForReview"]);
  const {fingerprint}=await module('EMPREINTE','../context-migration/bundle.mjs',["fingerprint"]);
  const {settingStatus}=await module('PARAMETRES','../patch/patch-bundle.mjs',["settingStatus"]);
  const {capture,projectRecovery}=await module('CHARGE','../recovery/view.mjs',["capture", "projectRecovery"]);
  const {projectContext}=await module('RECUPERATION','../recovery-context/view.mjs',["projectContext"]);
  const {baseline:journalSeed,projectInput}=await module('JOURNAL','../recovery-input/state.mjs',["baseline", "projectInput"]);
  const {readPilot:readJournal}=await module('STOCKAGE-JOURNAL','../recovery-input/storage.mjs',["readPilot"]);
  const {baseline:availabilitySeed,project:projectAvailability}=await module('DISPONIBILITES','../coach-availability/state.mjs',["baseline", "project"]);
  const {readPilot:readAvailability}=await module('STOCKAGE-DISPONIBILITES','../coach-availability/storage.mjs',["readPilot"]);
  const {projectPlanning}=await module('PLANIFICATION','../coach-planning-context/view.mjs',["projectPlanning"]);
  const {projectDurations}=await module('DUREES','../coach-duration-evidence/view.mjs',["projectDurations"]);
  const {referenceSpeed}=await module('VITESSE','../coach-route-weather/reference.mjs',['referenceSpeed']);
  const {records}=await module('FIT','../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs',['records']);
  const {geometryBlocks}=await module('PENTES','../climb-catalog/segments-v2.mjs',['geometryBlocks']);
  const terrainApi=await module('TERRAIN','../coach-training-terrain/view.mjs',['capture','inventory','propose','sportFixture']);
  const now=Date.now(),rows=new Map(),terrainRows=new Map();let profile=null;
  progress('CATALOGUE','Vérification locale du catalogue et de la charge…');
  const delta=await readDelta(),snapshot=await rebuildCandidate(delta,localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>{capture(rows,r,profile);terrainApi.capture(terrainRows,r,now,records,geometryBlocks)}});
  progress('REGISTRES','Lecture des disponibilités et du journal…');
  const c=await readContextForReview(),digest=await fingerprint(c),inventory=dayInventory(snapshot.catalog,now),jSeed=journalSeed(c,inventory,digest),aSeed=availabilitySeed(c,digest);
  const j=await readJournal(jSeed,now),a=await readAvailability(aSeed,now),status=settingStatus(delta);
  const legacyAvailability=status[0]==='1'?delta.changes[0].after?.value??null:null,legacyJournal=status[1]==='1'?delta.changes[1].after?.value??null:null;
  progress('PROJECTION','Recoupement des observations et des jours déclarés…');
  const load=projectRecovery(snapshot,rows,profile,j.ledger,now),context=projectContext(load,snapshot.catalog,j.journal,legacyJournal,now),input=projectInput(j,jSeed,inventory,now),availability=projectAvailability(a,aSeed,legacyAvailability,now);
  // A concurrent pilot change or midnight invalidates this snapshot.
  if(localDay(Date.now())!==localDay(now)||JSON.stringify(await readJournal(jSeed,Date.now()))!==JSON.stringify(j)||JSON.stringify(await readAvailability(aSeed,Date.now()))!==JSON.stringify(a))throw Error('REVISION');
  const planning=projectPlanning(availability,load,context,input,now),api=await module('CHOIX-GPX','../coach-gpx-choice-r27q/context.mjs',['derive']);
  const reference=referenceSpeed(snapshot,rows,now);
  const refs=terrainApi.propose(api.derive(projectDurations(planning,snapshot,rows,now),reference),terrainApi.inventory(snapshot,terrainRows,now));
  const {run}=await module('CHOIX-COMMUN','./view-session-v1.mjs',['run']);
  progress('CHOIX','Comparaison commune des boucles et GPX…');
  const {view,weatherItems,weatherOmitted,sessionItems}=run(map.graph,data.items,refs),demo=data.type==='read'?terrainApi.sportFixture():null;
  if(demo&&!demo.passed)throw Error('FICTIF');
  self.postMessage({status:'OK',view,refs,reference,weatherItems,weatherOmitted,sessionItems,fixture:demo,mode:data.type});

 }catch(e){const kind=e?.name==='TypeError'?'TYPE':e?.name==='SyntaxError'?'SYNTAX':e?.message==='EXPORT'?'EXPORT':'AUTRE';self.postMessage({status:'REVIEW',reason:stage+(stage.startsWith('MODULES-')?'-'+kind:''),retryable:stage.startsWith('MODULES-')&&kind==='TYPE'})}finally{busy=false}
}

