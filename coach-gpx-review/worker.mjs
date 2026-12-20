let snapshot,used=false,busy=false;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  if(data?.type==='read'&&!used){
   used=true;
   const module=async(label,path,names)=>{progress('MODULES-'+label,'Chargement : '+label+'…');const m=await import(path);if(names.some(k=>typeof m[k]!=='function'))throw Error('EXPORT');return m};
   const {readDelta}=await module('DELTA','../supplement/read-delta-q.mjs',['readDelta']),{rebuildCandidate}=await module('HISTORIQUE','../supplement/history-reader-q-r25a.mjs',['rebuildCandidate']),{localDay}=await module('CALENDRIER','../context-migration/legacy/banc-r10h-local-calendar/local.mjs',['localDay']),api=await module('MEMOIRE','../coach-route-memory/view.mjs',['capture','inventory','list','compare']);
   const gpx=await module('GPX','./view.mjs',['reviewTrace','fixtureTrace']);
   const now=Date.now(),rows=new Map(),budget={samples:0};let n=0;
   progress('CATALOGUE','Lecture locale des FIT primaires et des positions qualifiées…');
   const s=await rebuildCandidate(await readDelta(),localDay(now),{includeAnalytics:true,onPrimary:r=>{api.capture(rows,r,budget);if(++n%10===0)progress('CATALOGUE',n+' activités lues…')}});
   progress('INVENTAIRE','Recoupement des activités primaires…');const v=api.inventory(s,rows,now);snapshot={v,gpx};
   progress('COMPARAISON','Démonstration fictive séparée de l’historique…');
   self.postMessage({status:'OK',list:{roadCount:v.roadCount,qualified:v.qualified,partial:v.partial,absent:v.absent,omitted:v.omitted},view:gpx.reviewTrace(gpx.fixtureTrace(),v,now,{fixture:true})});
  }else if(data?.type==='trace'&&snapshot){
   progress('COMPARAISON','Rapprochement local du GPX avec les sorties précédentes…');
   try{const view=snapshot.gpx.reviewTrace(data.item,snapshot.v,Date.now());self.postMessage({status:'OK',view})}catch(e){self.postMessage({status:'TRACE-REVIEW',reason:['TRACE','COORDONNEES','LACUNE','DISTANCE'].includes(e?.message)?e.message:'AUTRE'})}
  }else if(data?.type==='fixture'&&snapshot){
   self.postMessage({status:'OK',view:snapshot.gpx.reviewTrace(snapshot.gpx.fixtureTrace(),snapshot.v,Date.now(),{fixture:true})});
  }else throw Error('MESSAGE');
 }catch(e){const kind=e?.name==='TypeError'?'TYPE':e?.name==='SyntaxError'?'SYNTAX':e?.message==='EXPORT'?'EXPORT':'AUTRE';self.postMessage({status:'REVIEW',reason:stage+(stage.startsWith('MODULES-')?'-'+kind:''),retryable:stage.startsWith('MODULES-')&&kind==='TYPE'})}finally{busy=false}
}
