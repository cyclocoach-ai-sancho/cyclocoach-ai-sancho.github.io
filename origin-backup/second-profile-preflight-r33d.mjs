// R33D — preflight READ-ONLY, not a proof of separate Chrome profile and not a restore.
const ck=(b,m)=>{if(!b)throw Error(m)};
const active=s=>!s?.aborted;
async function inventory(idb,local,signal){
 ck(active(signal),'INTERROMPU');
 ck(typeof idb?.databases==='function'&&local,'INVENTAIRE-CIBLE-INDISPONIBLE');
 const dbs=await idb.databases(),keys=local.length;
 ck(Array.isArray(dbs)&&dbs.every(d=>typeof d?.name==='string'&&d.name.length&&Number.isSafeInteger(d.version)&&d.version>0)&&new Set(dbs.map(d=>d.name)).size===dbs.length&&Number.isSafeInteger(keys)&&keys>=0,'INVENTAIRE-CIBLE');
 ck(active(signal),'INTERROMPU');
 return {dbs:dbs.map(d=>[d.name,d.version]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),keys};
}
export async function inspectSecondProfileTarget({explicit=false,atRest=false,separateProfileDeclared=false,idleConfirmed=false,idb=globalThis.indexedDB,local=globalThis.localStorage,signal}={}){
 ck(explicit===true&&atRest===true&&separateProfileDeclared===true&&idleConfirmed===true&&active(signal),'CONFIRMATION-CIBLE-SEPAREE-A-L-ARRET');
 const a=await inventory(idb,local,signal),b=await inventory(idb,local,signal);
 ck(JSON.stringify(a)===JSON.stringify(b),'INVENTAIRE-CIBLE-MODIFIE');
 const empty=b.dbs.length===0&&b.keys===0;
 // Refuse even a staging DB, fixture, unrelated DB or key. Read neither values nor records.
 return Object.freeze({status:empty?'EMPTY-TARGET-OBSERVED':'TARGET-NOT-EMPTY',empty,
  databaseCount:b.dbs.length,localKeyCount:b.keys,separateProfileDeclared:true,
  separateProfileIndependentlyProven:false,persistentProfileProven:false,targetIsolationAuthorized:false,
  liveRestoreAuthorized:false,liveRestorePerformed:false,activationAuthorized:false,navigationAuthorized:false});
}
