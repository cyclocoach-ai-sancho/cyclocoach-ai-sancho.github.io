let used=false;
self.onmessage=async({data})=>{
 if(used)return;used=true;let stage='MODULES';
 try{
  self.postMessage({progress:'Chargement du vérificateur de cartes…'});const {inspect}=await import('./view.mjs'),now=Date.now();
  let raw=data.raw;const fixture=data.type==='fixture';
  if(fixture){const {demoBundle}=await import('./fixture.mjs');raw=await demoBundle(now)}
  stage='LOT';const view=await inspect(raw,now,{fixture,onProgress:p=>self.postMessage({progress:'Vérification des zones '+p.done+' / '+p.total+'…'})});
  self.postMessage({status:'OK',view});
 }catch(e){self.postMessage({status:'REVIEW',reason:stage,retryable:stage==='MODULES'&&e?.name==='TypeError'})}
}
