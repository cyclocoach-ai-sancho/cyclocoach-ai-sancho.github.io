const dbName='cyclocoach-passive-evidence-v1';
let opening;
function open(){return opening??=new Promise((ok,no)=>{const q=indexedDB.open(dbName,1);q.onupgradeneeded=()=>q.result.createObjectStore('reports');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);q.onblocked=()=>no(Error('BASE-OCCUPEE'))}).catch(e=>{opening=null;throw e})}
export async function saveReport(id,report){const db=await open();await new Promise((ok,no)=>{const t=db.transaction('reports','readwrite');t.oncomplete=ok;t.onabort=t.onerror=()=>no(t.error??Error('ECRITURE'));t.objectStore('reports').put(report,id)});return true}
export async function lastReport(){const db=await open();return new Promise((ok,no)=>{const q=db.transaction('reports','readonly').objectStore('reports').openCursor(null,'prev');q.onsuccess=()=>ok(q.result?.value??null);q.onerror=()=>no(q.error)})}
