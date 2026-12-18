let used=false,busy=false,candidate=null,activities=[],api=null;
function progress(stage,text){self.postMessage({progress:text,stage})}
async function analyze(index){
 if(!candidate||!Number.isSafeInteger(index)||index<0||index>=activities.length)throw Error();
 const a=activities[index],raw=await api.openPrimary(candidate,a),view=api.analyzePacing(raw,a.kind,a.primary.id);self.postMessage({type:'analysis',index,view})
}
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 try{
  if(data?.type==='read'&&!used){
   used=true;stage='MODULES';progress(stage,'Chargement des modules…');
   const {readDelta}=await import('../supplement/read-delta-q.mjs');
   const {rebuildCandidate}=await import('../supplement/history-reader-q-r24b.mjs');
   const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
   const {project}=await import('../history/view.mjs');
   const {openPrimary}=await import('../history-detail/source.mjs');
   const {analyzePacing}=await import('./view.mjs');api={openPrimary,analyzePacing};
   stage='CATALOGUE';progress(stage,'Vérification du catalogue…');
   candidate=await rebuildCandidate(await readDelta(),localDay(Date.now()));const v=project(candidate.catalog);
   if(candidate.activationAuthorized!==false||v.rows.length!==candidate.activities)throw Error();
   activities=candidate.catalog.manifest.activities.filter(a=>a.kind==='road').sort((x,y)=>JSON.parse(y.reviewKey)[0]-JSON.parse(x.reviewKey)[0]);const rows=v.rows.filter(r=>r.kind==='road');
   if(rows.length!==activities.length)throw Error();self.postMessage({type:'catalogue',rows});if(!rows.length){self.postMessage({type:'empty'});return}
   stage='FIT';progress(stage,'Analyse des tiers de montée…');await analyze(0)
  }else if(data?.type==='detail'){stage='FIT';progress(stage,'Analyse des tiers de montée…');await analyze(data.index)}else throw Error()
 }catch{self.postMessage({type:'error',stage})}finally{busy=false}
}
