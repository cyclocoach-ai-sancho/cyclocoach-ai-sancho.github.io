let phase='idle',candidate=null;
self.onmessage=async({data})=>{
 try{
 if(data?.type==='inspect'&&phase==='idle'){phase='inspect';const {inspectPatch}=await import('./patch-target.mjs');const r=await inspectPatch();phase=r.status==='ABSENT'?'idle':'done';self.postMessage({type:'inspect',...r});return}
 if(data?.type==='verify'&&phase==='idle'){phase='verify';try{const {unseal}=await import('./patch-bundle.mjs'),{reviewPatch}=await import('./history-reader-k.mjs');const p=await unseal(data.file,data.pass),r=await reviewPatch(p,new Date().toISOString().slice(0,10));candidate=p;phase='ready';self.postMessage({type:'verify',status:'OK',...r})}catch(e){phase='idle';candidate=null;self.postMessage({type:'verify',status:['AUTH','PREFIXE','TARGET','SETTINGS-BASE'].includes(e?.message)?e.message:'REVIEW'})}return}
 if(data?.type==='stage'&&phase==='ready'&&candidate){phase='stage';const {stagePatch}=await import('./patch-target.mjs');const r=await stagePatch(candidate);candidate=null;phase='done';self.postMessage({type:'stage',...r})}
 }catch{self.postMessage({type:'error',status:'REVIEW'})}
};
