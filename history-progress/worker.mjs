let used=false,busy=false,view,api;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t})};
 try{
  if(data?.type==='read'&&!used){
   used=true;progress('MODULES','Chargement des moteurs vérifiés…');
   const {readDelta}=await import('../supplement/read-delta-q.mjs');
   const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
   const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
   const {readContextForReview}=await import('../context-migration/context-reader-v3.mjs');
   const {fingerprint}=await import('../context-migration/bundle.mjs');
   const {dayInventory}=await import('../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs');
   const {baseline}=await import('../recovery-input/state.mjs');
   const {readPilot}=await import('../recovery-input/storage.mjs');
   const {settingStatus}=await import('../patch/patch-bundle.mjs');
   const quality=await import('../history-qualities/view.mjs'),narrative=await import('../history-narrative/view.mjs'),comparisons=await import('../progressive-comparisons/view.mjs');
   api=await import('./view.mjs');
   const qr=new Map(),qp=new Map(),cr=new Map(),cp=new Map(),now=Date.now();let profile=null;
   progress('LECTEUR','Une seule lecture vérifiée des FIT primaires…');
   const delta=await readDelta(),s=await rebuildCandidate(delta,localDay(now),{includeAnalytics:true,onProfile:p=>{if(profile)throw Error();profile=p},onPrimary:r=>{quality.capture(qr,qp,r,profile);comparisons.capture(cr,cp,r)}});
   progress('JOURNAL','Lecture du contexte déclaré…');
   const c=await readContextForReview(),seed=baseline(c,dayInventory(s.catalog,now),await fingerprint(c)),state=await readPilot(seed,now);
   const legacy=settingStatus(delta)[1]==='1'?delta.changes[1].after?.value??null:null;
   progress('RAPPROCHEMENT','Concordance des activités, pentes et bilans…');
   view=api.project(narrative.project(quality.project(s,qr,qp,profile,now),state,legacy,now),comparisons.project(s,cr,cp,now));
  }else if(!view||data?.type!=='select')throw Error();
  progress('BILAN','Comparaisons par mesure, dans tout l’historique vérifié…');
  const filters=data.filters??{unit:'season',kind:'all'},periods=api.periods(view,filters).reverse(),key=filters.key??periods[0].key;
  self.postMessage({status:'OK',periods,view:api.describe(view,{...filters,key})});
 }catch{self.postMessage({status:'REVIEW',reason:stage})}finally{busy=false}
}
