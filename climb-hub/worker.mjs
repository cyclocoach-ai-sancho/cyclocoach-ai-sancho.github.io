let snapshot,activities,api,used=false,busy=false;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 async function detail(index){
  if(!Number.isSafeInteger(index)||!activities[index])throw Error();
  progress('PROFIL','Lecture du FIT primaire sélectionné…');
  const a=activities[index],raw=await api.openPrimary(snapshot,a),v=api.rideProfile(raw,a,api.rows.get(a.primary.id).passages);
  self.postMessage({type:'detail',index,view:v});
 }
 try{
  if(data?.type==='read'&&!used){
   used=true;progress('MODULES','Chargement des modules…');
   const {readDelta}=await import('../supplement/read-delta-q.mjs');
   const {rebuildCandidate}=await import('../supplement/history-reader-q-r24b.mjs');
   const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
   const {capture,buildCatalogView}=await import('../climb-catalog/catalog-evidence-r24d.mjs');
   const {project}=await import('../history/view.mjs');
   const {openPrimary}=await import('../history-detail/source.mjs');
   const {overview,rideProfile}=await import('./view.mjs');
   progress('CATALOGUE','Vérification du catalogue commun…');
   const rows=new Map();snapshot=await rebuildCandidate(await readDelta(),localDay(Date.now()),{includeAnalytics:true,onPrimary:r=>capture(rows,r)});
   const catalog=buildCatalogView(snapshot,rows,{includeEvidence:true}),view=overview(catalog,snapshot.analytics?.loadSport?.profile);
   const rides=project(snapshot.catalog).rows.filter(r=>r.kind==='road');
   activities=snapshot.catalog.manifest.activities.filter(a=>a.kind==='road').sort((a,b)=>JSON.parse(b.reviewKey)[0]-JSON.parse(a.reviewKey)[0]);
   if(rides.length!==activities.length||rides.length!==view.roadCount)throw Error();
   for(const [id,r] of rows){rows.set(id,{passages:r.passages.map(p=>({passageKey:p.passageKey,mode:p.mode,seconds:p.seconds,meters:p.meters,netRise:p.netRise}))})}
   api={openPrimary,rideProfile,rows};self.postMessage({type:'overview',view,rides});
   if(rides.length)await detail(0);else self.postMessage({type:'empty'});
  }else if(data?.type==='detail')await detail(data.index);else throw Error();
 }catch{self.postMessage({type:'error',stage})}finally{busy=false}
}
