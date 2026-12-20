let busy=false;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  if(data?.type!=='read')throw Error('MESSAGE');
  const module=async(label,path)=>{progress('MODULES-'+label,'Chargement : '+label+'…');return import(path)};
  const {mapStore}=await module('CARTE','../coach-map-storage/storage.mjs'),{readDelta}=await module('DELTA','../supplement/read-delta-q.mjs'),{rebuildCandidate}=await module('HISTORIQUE','../supplement/history-reader-q-r25a.mjs'),{localDay}=await module('CALENDRIER','../context-migration/legacy/banc-r10h-local-calendar/local.mjs'),api=await module('PENTE','./view.mjs');
  progress('CARTE','Relecture de la carte locale…');let map;try{map=await mapStore.read(p=>progress('CARTE','Zones vérifiées : '+p.done+' / '+p.total));}catch{map={status:'REVIEW'}}
  if(map.status==='VERIFIED'&&(map.view.activeNodes!==api.terrainAudit.nodes||map.view.directedEdges!==api.terrainAudit.directedEdges||map.view.knownArchive!==true))map={status:'REVIEW'};
  const now=Date.now(),rows=new Map();let n=0;
  progress('HISTORIQUE','Lecture locale des FIT primaires…');
  const s=await rebuildCandidate(await readDelta(),localDay(now),{includeAnalytics:true,onPrimary:r=>{api.capture(rows,r);if(++n%10===0)progress('HISTORIQUE',n+' activités lues…')}});
  progress('PENTE','Comparaison des observations d’altitude…');
  const v=api.project(api.inventory(s,rows,now));
  self.postMessage({status:'OK',map:map.status,terrain:map.status==='VERIFIED'?api.terrainAudit:null,view:v});
 }catch(e){self.postMessage({status:'REVIEW',reason:stage,retryable:stage.startsWith('MODULES-')&&e?.name==='TypeError'})}finally{busy=false}
}
