// Read-only paged catalogue. Never creates or migrates a database and never lists
// a partial import as usable. Page size is a UI working-set bound, not a journey limit.
const DB='cyclocoach-long-journeys-v1',hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export async function listJourneyPage({after=null,dbName=DB}={}){
 if(after!==null&&!hex(after))throw Error('CATALOGUE-CURSEUR');
 if(!/^cyclocoach-long-journeys-v1(?:-[a-zA-Z0-9_-]{1,60})?$/.test(dbName))throw Error('BASE');
 const db=await new Promise((ok,no)=>{const r=indexedDB.open(dbName,1);let absent=false,failed=false;r.onupgradeneeded=()=>{absent=true;r.transaction.abort()};r.onblocked=()=>{failed=true;no(Error('BASE-OCCUPEE'))};r.onerror=()=>absent?ok(null):no(r.error??Error('BASE'));r.onsuccess=()=>{if(failed)r.result.close();else ok(r.result)}});
 if(!db)return {items:[],next:null};
 try{
  db.onversionchange=()=>db.close();return await new Promise((ok,no)=>{
   const t=db.transaction('journeys','readonly'),r=t.objectStore('journeys').openCursor(after===null?null:IDBKeyRange.lowerBound(after,true)),items=[];let scanned=0,next=null;
   t.oncomplete=()=>ok({items,next});t.onerror=t.onabort=()=>no(t.error??Error('CATALOGUE'));
   r.onsuccess=()=>{const c=r.result;if(!c)return;
    const m=c.value;if(!hex(c.key)){try{t.abort()}catch{}return}
    if(m?.schema==='CCAI-long-journey-v1'&&m.id===c.key&&m.status==='stored'&&Number.isFinite(m.distanceM)&&m.distanceM>=0&&Number.isSafeInteger(m.lastOrdinal)&&m.lastOrdinal>=0&&Number.isSafeInteger(m.stageCount)&&m.stageCount>0&&hex(m.tailDigest))items.push({id:m.id,distanceM:m.distanceM,pointCount:m.lastOrdinal+1,stageCount:m.stageCount});
    if(++scanned>=100||items.length>=30){next=c.key;return}c.continue()
   }
  })
 }finally{db.close()}
}
