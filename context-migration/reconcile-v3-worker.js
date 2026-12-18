let used=false;
self.onmessage=async({data})=>{
 if(used||data?.type!=='review')return;used=true;
 const send=status=>self.postMessage({type:'result',status});
 self.postMessage({type:'progress',phase:'BOOT'});
 let a,b,d;
 try{a=await import('./archive-reader-v3.mjs');if(typeof a.readStageCatalogue!=='function')throw Error('missing')}catch{return send('LOAD-ARCHIVE')}
 self.postMessage({type:'progress',phase:'ARCHIVE'});
 try{b=await import('./context-reader-v3.mjs');if(typeof b.readContextForReview!=='function')throw Error('missing')}catch{return send('LOAD-CONTEXTE')}
 try{d=await import('./reconcile-diagnostic.mjs');if(typeof d.diagnoseLocal!=='function')throw Error('missing')}catch{return send('LOAD-DIAGNOSTIC')}
 self.postMessage({type:'progress',phase:'REVIEW'});
 try{const r=await d.diagnoseLocal({readCatalogue:a.readStageCatalogue,readContext:b.readContextForReview});self.postMessage({type:'result',...r})}
 catch{return send('DIAGNOSTIC-INTERNE')}
};
