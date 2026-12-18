let used=false;
self.onmessage=async({data})=>{
 if(used||data?.type!=='review')return;used=true;
 let phase='LOAD';
 const progress=p=>{phase=p;self.postMessage({type:'progress',phase:p})};
 try{const {reviewAll}=await import('./review-l.mjs');const r=await reviewAll(Date.now(),progress);self.postMessage({type:'result',status:'VERIFIED',...r})}
 catch{self.postMessage({type:'result',status:'REVIEW-'+phase})}
};
