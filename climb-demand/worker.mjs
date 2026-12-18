let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 let stage='MODULES';const progress=(s,text)=>{stage=s;self.postMessage({progress:text,stage})};
 try{
  progress('MODULES','Initialisation des modules versionnés…');
  const {readDelta}=await import('../supplement/read-delta-q.mjs');
  const {rebuildCandidate}=await import('../supplement/history-reader-q-r24b.mjs');
  const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
  progress('MODULE-CATALOGUE','Chargement du catalogue versionné…');const {capture,buildCatalogView}=await import('../climb-catalog/catalog-evidence-r24d.mjs');
  const {projectDemand}=await import('./view.mjs');
  progress('DELTA','Vérification des copies…');const delta=await readDelta(),date=localDay(Date.now()),rows=new Map();
  progress('LECTEUR','Lecture des passages qualifiés et de la référence cardiaque…');
  let s=await rebuildCandidate(delta,date,{includeAnalytics:true,onPrimary:r=>capture(rows,r)});
  progress('CATALOGUE','Rapprochement des montées…');const catalog=buildCatalogView(s,rows,{includeEvidence:true}),profile=s.analytics?.loadSport?.profile;rows.clear();s=null;
  progress('INDICE','Contrôle de répétabilité et comparaison des sollicitations…');const view=projectDemand(catalog,profile);self.postMessage({status:'OK',view})
 }catch{self.postMessage({status:'REVIEW',reason:stage})}
}
