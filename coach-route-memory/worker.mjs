let snapshot,used=false,busy=false;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;let stage='MESSAGE';
 const progress=(s,t)=>{stage=s;self.postMessage({progress:t,stage:s})};
 try{
  if(data?.type==='read'&&!used){
   used=true;
   const module=async(label,path,names)=>{progress('MODULES-'+label,'Chargement : '+label+'…');const m=await import(path);if(names.some(k=>typeof m[k]!=='function'))throw Error('EXPORT');return m};
   const {readDelta}=await module('DELTA','../supplement/read-delta-q.mjs',['readDelta']),{rebuildCandidate}=await module('HISTORIQUE','../supplement/history-reader-q-r25a.mjs',['rebuildCandidate']),{localDay}=await module('CALENDRIER','../context-migration/legacy/banc-r10h-local-calendar/local.mjs',['localDay']),api=await module('MEMOIRE','./view.mjs',['capture','inventory','list','compare']);
   const now=Date.now(),rows=new Map(),budget={samples:0};let n=0;
   progress('CATALOGUE','Lecture locale des FIT primaires et des positions qualifiées…');
   const s=await rebuildCandidate(await readDelta(),localDay(now),{includeAnalytics:true,onPrimary:r=>{api.capture(rows,r,budget);if(++n%10===0)progress('CATALOGUE',n+' activités lues…')}});
   progress('INVENTAIRE','Recoupement des activités primaires…');const v=api.inventory(s,rows,now);snapshot={v,api};
   progress('COMPARAISON','Recherche de portions proches dans les sorties antérieures…');
   self.postMessage({status:'OK',list:api.list(v),view:v.roadCount?api.compare(v,0):null});
  }else if(data?.type==='select'&&snapshot){
   progress('COMPARAISON','Comparaison locale des portions…');self.postMessage({status:'OK',view:snapshot.api.compare(snapshot.v,data.index),index:data.index});
  }else throw Error('MESSAGE');
 }catch(e){const kind=e?.name==='TypeError'?'TYPE':e?.name==='SyntaxError'?'SYNTAX':e?.message==='EXPORT'?'EXPORT':'AUTRE';self.postMessage({status:'REVIEW',reason:stage+(stage.startsWith('MODULES-')?'-'+kind:''),retryable:stage.startsWith('MODULES-')&&kind==='TYPE'})}finally{busy=false}
}
