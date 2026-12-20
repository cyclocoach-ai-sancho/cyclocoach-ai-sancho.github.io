let busy=false,store,cap;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MODULES';
 const progress=p=>self.postMessage({progress:'Vérification des zones '+p.done+' / '+p.total+'…'});
 try{
  if(!store){self.postMessage({progress:'Chargement du stockage cartographique…'});store=(await import('./storage.mjs')).mapStore;}
  stage=data.type==='read'?'LECTURE':data.type==='prepare'?'PREPARATION':'SAUVEGARDE';
  if(data.type==='read'){const v=await store.read(progress);self.postMessage(v)}
  else if(data.type==='prepare'){cap=undefined;cap=await store.prepare(data.blob,progress);self.postMessage({status:'PREVIEW',view:cap.view})}
  else if(data.type==='save'){if(data.explicit!==true||!cap)throw Error('CONSENTEMENT');const r=await store.save(cap,{explicit:true,progress});self.postMessage(r)}
  else throw Error('MESSAGE');
 }catch(e){self.postMessage({status:'REVIEW',reason:e?.message==='COMMITTED-REVIEW'?'COMMITTED-REVIEW':['EMPREINTE','FICHIER','OCCUPE','COPIE'].includes(e?.message)?e.message:stage,retryable:stage==='MODULES'&&e?.name==='TypeError'})}finally{busy=false}
}
