// R22H3: only the two immutable local staging databases can be opened.
const permitted=new Map([
 ['cyclocoach-r22c-migration-staging-v1','backup'],
 ['cyclocoach-r22g-context-isolated-v1','context']
]);
export async function readLocalCandidate(name){
 const store=permitted.get(name);if(!store)throw Error('DB');let db;
 try{
  db=await new Promise((ok,no)=>{const r=indexedDB.open(name,1);let failed=false;
   r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('ABSENT'))};
   r.onblocked=()=>{failed=true;no(Error('BLOCKED'))};r.onerror=()=>no(Error('DB'));
   r.onsuccess=()=>{if(failed){r.result.close();return}r.result.onversionchange=()=>r.result.close();ok(r.result)}
  });
  if(db.objectStoreNames.length!==1||db.objectStoreNames[0]!==store)throw Error('DB');
  const record=await new Promise((ok,no)=>{const tx=db.transaction(store,'readonly'),s=tx.objectStore(store),r=s.get('candidate'),c=s.count();tx.oncomplete=()=>{if(c.result!==(r.result?1:0))no(Error('DB'));else ok(r.result??null)};tx.onabort=()=>no(Error('DB'))});
  if(!record)throw Error('ABSENT');return record;
 }finally{db?.close()}
}
