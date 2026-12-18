export const expected='https://cyclocoach-ai-sancho.github.io';
export function qualifies(origin,secure){return origin===expected&&secure===true}
const out=document.getElementById('result'),button=document.getElementById('check');
const ok=qualifies(location.origin,isSecureContext)&&window.top===window.self;
out.textContent=ok?'Adresse HTTPS dédiée reconnue.':'Adresse non autorisée.';
button.disabled=!ok;
button.onclick=async()=>{
 button.disabled=true;
 try{
  if(!navigator.locks||!indexedDB)throw Error('NAVIGATEUR');
  const db= 'cc-origin-r21q-'+crypto.randomUUID();
  await navigator.locks.request(db,async()=>{
   try{
    await new Promise((resolve,reject)=>{
     const r=indexedDB.open(db,1);
     r.onupgradeneeded=()=>r.result.createObjectStore('fixture');
     r.onerror=r.onblocked=()=>reject(Error('BASE'));
     r.onsuccess=()=>{const d=r.result;const t=d.transaction('fixture','readwrite');t.objectStore('fixture').put('SIM','proof');t.oncomplete=()=>{d.close();resolve()};t.onabort=t.onerror=()=>{d.close();reject(Error('TRANSACTION'))}};
    });
    await new Promise((resolve,reject)=>{
     const r=indexedDB.open(db,1);
     r.onerror=r.onblocked=()=>reject(Error('BASE'));
     r.onsuccess=()=>{const d=r.result,t=d.transaction('fixture','readonly'),g=t.objectStore('fixture').get('proof');t.oncomplete=()=>{d.close();g.result==='SIM'?resolve():reject(Error('LECTURE'))};t.onabort=t.onerror=()=>{d.close();reject(Error('TRANSACTION'))}};
    });
   }finally{
    await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase(db);r.onsuccess=resolve;r.onerror=r.onblocked=()=>reject(Error('NETTOYAGE'))});
   }
  });
  out.textContent='R21Q · HTTPS-OK · STOCKAGE-OK · EFFACE';
 }catch{out.textContent='R21Q · A-VERIFIER'}
 button.disabled=false;
};
