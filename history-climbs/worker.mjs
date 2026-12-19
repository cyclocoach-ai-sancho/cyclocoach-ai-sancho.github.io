let used=false,busy=false,view,api;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t})};
 try{
  if(data?.type==='read'&&!used){
   used=true;progress('MODULES','Chargement du catalogue et des moteurs vérifiés…');
   const {readDelta}=await import('../supplement/read-delta-q.mjs');
   const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
   const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
   const {capture,project,periods,describe}=await import('./view.mjs');
   const rows=new Map(),periodRows=new Map(),now=Date.now();
   progress('LECTEUR','Vérification des FIT primaires et des passages…');
   const s=await rebuildCandidate(await readDelta(),localDay(now),{includeAnalytics:true,onPrimary:r=>capture(rows,periodRows,r)});
   progress('CATALOGUE','Rapprochement du catalogue de montées avec les dates de sortie…');
   view=project(s,rows,periodRows,now);api={periods,describe};
  }else if(!view||data?.type!=='select')throw Error();
  const unit=data.type==='read'?'season':data.unit,rows=api.periods(view,unit);
  const key=data.type==='read'?rows[0]?.key:data.key??rows[0]?.key;
  progress('COMPARAISON','Recherche des références antérieures qualifiées…');
  const result=api.describe(view,unit,key);
  self.postMessage({status:'OK',unit,view:result,periods:rows.map(r=>({key:r.key,label:r.label,count:r.count}))});
 }catch{self.postMessage({status:'REVIEW',reason:stage})}finally{busy=false}
}
