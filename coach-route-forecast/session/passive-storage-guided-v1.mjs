// Isolated reports only, new store. Do not write to the R28C report DB nor delete user data.
const DB='cyclocoach-passive-r29-guided-v1';
function open(){return new Promise((ok,no)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore('reports');q.onsuccess=()=>{const d=q.result;d.onversionchange=()=>d.close();ok(d)};q.onerror=()=>no(Error('BASE'));q.onblocked=()=>no(Error('BASE-OCCUPEE'))})}
export async function saveReport(id,report){
 if(typeof id!=='string'||!/^[0-9]{15}-[a-f0-9-]{36}$/.test(id)||report?.schema!=='CCAI-passive-evidence-v2'||report.rawDataRetained!==false||report.activationAuthorized!==false)throw Error('RAPPORT');
 const db=await open();try{await new Promise((ok,no)=>{const t=db.transaction('reports','readwrite');t.oncomplete=ok;t.onabort=t.onerror=()=>no(Error('ECRITURE'));t.objectStore('reports').put(report,id)});return true}finally{db.close()}
}
export async function lastReports(){
 const d=await open(),rows=[];try{return await new Promise((ok,no)=>{const t=d.transaction('reports','readonly'),q=t.objectStore('reports').openCursor(null,'prev');q.onsuccess=()=>{const r=q.result;if(!r||rows.length===2)return;if(!rows.some(x=>x.mode===r.value.mode))rows.push(r.value);if(rows.length<2)r.continue()};t.oncomplete=()=>ok(rows);t.onabort=t.onerror=()=>no(Error('LECTURE'))})}finally{d.close()}
}
