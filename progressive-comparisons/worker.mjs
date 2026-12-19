let used=false,busy=false,view,api;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t})};
 try{
  if(data?.type==='read'&&!used){
   used=true;progress('MODULES','Chargement du catalogue vérifié…');
   const {readDelta}=await import('../supplement/read-delta-q.mjs');
   const {rebuildCandidate}=await import('../supplement/history-reader-q-r25a.mjs');
   const {localDay}=await import('../context-migration/legacy/banc-r10h-local-calendar/local.mjs');
   const {capture,project,inventory,describe}=await import('./view.mjs');
   const rows=new Map(),periodRows=new Map(),now=Date.now();
   progress('LECTEUR','Vérification de toutes les activités primaires…');
   const s=await rebuildCandidate(await readDelta(),localDay(now),{includeAnalytics:true,onPrimary:r=>capture(rows,periodRows,r)});
   progress('REFERENCES','Rapprochement des montées et des activités…');
   view=project(s,rows,periodRows,now);api={inventory,describe};
   const inv=inventory(view);self.postMessage({status:'OK',inventory:inv,view:describe(view,inv.activities[0].startMs)});
  }else if(view&&data?.type==='select'){
   progress('COMPARAISON','Recherche progressive dans tout l’historique vérifié…');
   self.postMessage({status:'OK',view:api.describe(view,data.startMs,data.passageStartMs??null)});
  }else throw Error();
 }catch{self.postMessage({status:'REVIEW',reason:stage})}finally{busy=false}
}
