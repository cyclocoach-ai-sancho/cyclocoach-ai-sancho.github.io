let busy=false;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  if(data?.type!=='read')throw Error('MESSAGE');
  progress('MODULES-CARTE','Chargement du lecteur local…');const {mapStore}=await import('../coach-map-storage/storage.mjs');
  progress('MODULES-DEPART','Chargement du contrôle de départ…');const {diagnostic,review,validatePoint}=await import('./view.mjs');
  if(data.point)validatePoint(data.point,Date.now());
  progress('CARTE','Relecture du ZIP cartographique…');
  const r=await mapStore.readGraph(p=>progress('CARTE','Zones vérifiées : '+p.done+' / '+p.total));
  if(r.status==='ABSENT'){self.postMessage({status:'ABSENT'});return}
  if(r.status!=='VERIFIED'||r.view.knownArchive!==true)throw Error('SOURCE');
  progress('DEPART','Contrôle du départ et des boucles…');const d=diagnostic(r.graph,Date.now());let personal=null,personalError=null;
  if(data.point)try{personal=review(r.graph,data.point,Date.now())}catch(e){if(e.message==='GPS-QUALITE')personalError='GPS-QUALITE';else throw e}
  self.postMessage({status:'OK',diagnostic:d,personal,personalError});
 }catch(e){self.postMessage({status:'REVIEW',reason:e?.message==='GPS-QUALITE'?'GPS-QUALITE':stage,retryable:stage.startsWith('MODULES-')&&e?.name==='TypeError'&&e?.message!=='GPS-QUALITE'})}finally{busy=false}
}
