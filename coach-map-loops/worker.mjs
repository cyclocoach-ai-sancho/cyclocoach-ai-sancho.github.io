let busy=false;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  if(data?.type!=='read')throw Error('MESSAGE');
  progress('MODULES-CARTE','Chargement du lecteur local…');const {mapStore}=await import('../coach-map-storage/storage.mjs');
  progress('MODULES-BOUCLES','Chargement du moteur de boucles…');const {analyze}=await import('./view.mjs');
  progress('CARTE','Relecture du ZIP cartographique…');
  const r=await mapStore.readGraph(p=>progress('CARTE','Zones vérifiées : '+p.done+' / '+p.total));
  if(r.status==='ABSENT'){self.postMessage({status:'ABSENT'});return}
  if(r.status!=='VERIFIED'||r.view.knownArchive!==true)throw Error('SOURCE');
  progress('BOUCLES','Recherche de boucles sans aller-retour…');
  self.postMessage({status:'OK',view:analyze(r.graph),nodes:r.view.activeNodes,arcs:r.view.directedEdges});
 }catch(e){self.postMessage({status:'REVIEW',reason:stage,retryable:stage.startsWith('MODULES-')&&e?.name==='TypeError'})}finally{busy=false}
}
