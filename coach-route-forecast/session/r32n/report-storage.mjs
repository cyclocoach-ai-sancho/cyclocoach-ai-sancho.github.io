// Reuse an inventoried report store to keep V3 backup compatibility. Disjoint key
// namespace sorts BEFORE legacy timestamp keys; legacy two-condition review cannot
// treat the distinct R32N mode/protocol as a qualified phase.
const DB='cyclocoach-passive-r29-multi-v1',PREFIX='!R32N:',ck=(b,m)=>{if(!b)throw Error(m)};
const keyOK=k=>typeof k==='string'&&/^!R32N:[0-9]{15}:[a-f0-9-]{36}$/.test(k);
export function createReportKey(start){ck(Number.isSafeInteger(start)&&start>=0&&String(start).length<=15,'HORLOGE');return PREFIX+String(start).padStart(15,'0')+':'+crypto.randomUUID()}
function open(idb,create){return new Promise((ok,no)=>{const r=idb.open(DB,1);let absent=false;r.onupgradeneeded=()=>{if(create)r.result.createObjectStore('reports');else{absent=true;r.transaction.abort()}};r.onerror=()=>absent?ok(null):no(Error('BASE'));r.onblocked=()=>no(Error('BASE-OCCUPEE'));r.onsuccess=()=>{const d=r.result;if(d.version!==1||[...d.objectStoreNames].join(',')!=='reports'){d.close();no(Error('BASE-SCHEMA'))}else ok(d)}})}
function validate(r){ck(r?.schema==='CCAI-passive-evidence-v2'&&r.mode==='R32N-SCREEN-ON'&&r.protocolDigest==='R32N-ecran-allume-v1'&&r.integrated?.revision===r.protocolDigest&&r.rawDataRetained===false&&r.activationAuthorized===false&&r.navigationAuthorized===false&&r.pilot?.status==='REVIEW','RAPPORT');return r}
export async function saveIntegrated(key,report,{explicit=false,idb=globalThis.indexedDB}={}){
 ck(explicit===true&&keyOK(key),'CONSENTEMENT');validate(report);const d=await open(idb,true);
 try{await new Promise((ok,no)=>{const t=d.transaction('reports','readwrite',{durability:'strict'}),s=t.objectStore('reports'),q=s.get(key);t.oncomplete=ok;t.onabort=()=>no(Error('ECRITURE'));q.onsuccess=()=>{try{if(q.result)validate(q.result);s.put(report,key)}catch{t.abort()}}});
  const saved=await new Promise((ok,no)=>{const t=d.transaction('reports','readonly'),q=t.objectStore('reports').get(key);t.oncomplete=()=>ok(q.result);t.onabort=()=>no(Error('RELECTURE'))});ck(JSON.stringify(saved)===JSON.stringify(report),'RELECTURE');return true
 }finally{d.close()}
}
export async function lastIntegrated({explicit=false,idb=globalThis.indexedDB}={}){
 ck(explicit===true,'CONSENTEMENT');const d=await open(idb,false);if(!d)return null;
 try{return await new Promise((ok,no)=>{const t=d.transaction('reports','readonly'),q=t.objectStore('reports').openCursor(IDBKeyRange.bound(PREFIX,PREFIX+'\uffff'),'prev');let result=null;q.onsuccess=()=>{try{if(q.result){ck(keyOK(q.result.primaryKey),'CLE');result=validate(q.result.value)}}catch{t.abort()}};t.oncomplete=()=>ok(result);t.onabort=()=>no(Error('RELECTURE'))})}finally{d.close()}
}
