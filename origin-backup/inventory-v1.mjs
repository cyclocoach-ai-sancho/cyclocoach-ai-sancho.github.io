// A27-09: enumerated, origin-local, read-only scope. No generic sweep of arbitrary data.
const entry=(name,group,stores)=>Object.freeze({name,group,stores:Object.freeze(stores)});
export const DATABASES=Object.freeze([
 entry('CycloCoach','historique et profil',['rides','settings']),
 entry('cyclocoach-r8f-archives-isolated-v1','archives FIT et contexte',['archive']),
 entry('cyclocoach-r9f-generation-isolated-v1','génération historique',['generations']),
 entry('cyclocoach-r9i-history-journal-v1','journal historique',['journal']),
 entry('cyclocoach-r9k-independent-fits-v1','FIT indépendants',['fits']),
 entry('cyclocoach-r10o-local-calendar-pilot-v1','calendrier',['ledger']),
 entry('cyclocoach-r10s-wellbeing-pilot-v1','ressenti',['journal']),
 entry('cyclocoach-r11n-availability-v1','disponibilités',['availability']),
 entry('cyclocoach-r22c-migration-staging-v1','archive historique migrée',['backup']),
 entry('cyclocoach-r22g-context-isolated-v1','contexte migré',['context']),
 entry('cyclocoach-r22k-delta-isolated-v1','ajouts historiques',['delta']),
 entry('cyclocoach-r22q-supplement-isolated-v1','compléments FIT, GPX, voix, réglages',['supplement']),
 entry('cyclocoach-r25c-context-pilot-v1','récupération et contexte',['pilot']),
 entry('cyclocoach-r27a-availability-pilot-v1','disponibilités',['pilot']),
 entry('cyclocoach-r27m-map-pilot-v1','cartes locales',['map']),
 entry('CycloCoach-GPX-C41-parcours','GPX originaux',['gpx']),
 entry('cyclocoach-long-journeys-v1','parcours, étapes et progression',['journeys','originals','stages','checkpoints']),
 entry('cyclocoach-map-catalog-v1','catalogue et paquets cartographiques',['revisions','metadata','payloads']),
 entry('cyclocoach-long-session-v1','liaisons de session',['bindings']),
 ...['cyclocoach-session-r27w-v1','cyclocoach-session-r29-v1','cyclocoach-session-r29-v2','cyclocoach-session-r29-v3','cyclocoach-session-r29-v4'].map(n=>entry(n,'sessions',['sessions'])),
 ...['cyclocoach-passive-evidence-v1','cyclocoach-passive-evidence-v2','cyclocoach-passive-r29-guided-v1','cyclocoach-passive-r29-short-v1','cyclocoach-passive-r29-multi-v1'].map(n=>entry(n,'diagnostics terrain',['reports'])),
]);
export const LOCAL_KEYS=Object.freeze(['CCAI-R28P-current-v1','cyclocoach-known-ble-v1','cyclocoach-h6d1-local-v1','cyclocoach-h6d2-tracking-v1','cyclocoach-h6g3a2-tracking-v2']);
export const STAGING='cyclocoach-r29c-restore-isolated-v1';
const known=new Set(DATABASES.map(x=>x.name)),localKnown=new Set(LOCAL_KEYS);
const skipLocal=new Set(['cyclocoach-terrain-ble-owner-v1','CCAI-R28W-fixture-registry-v1','cyclocoach.coros.eu.registration.v1']);
const related=n=>typeof n==='string'&&/^(cyclocoach|ccai|cc-origin-)/i.test(n);
const fixture=n=>/^(?:cyclocoach-(?:r9i-history-journal-v1|r9k-independent-fits-v1|r22c-migration-staging-v1|long-journeys-v1|map-catalog-v1|long-session-v1)-fixture-|CycloCoach-GPX-C41-test-|cyclocoach-r10[os]-fixture-|cc-origin-r21q-)/.test(n);
const ck=(b,m)=>{if(!b)throw Error(m)};
export function classifyNames(databases,keys){
 ck(Array.isArray(databases)&&Array.isArray(keys)&&databases.every(d=>typeof d?.name==='string'&&Number.isSafeInteger(d.version)&&d.version>0)&&keys.every(k=>typeof k==='string'),'INVENTAIRE');
 ck(new Set(databases.map(d=>d.name)).size===databases.length&&new Set(keys).size===keys.length,'INVENTAIRE-DOUBLON');
 const existing=new Map(databases.map(d=>[d.name,d.version]));
 return {databases:DATABASES.map(d=>({...d,version:existing.get(d.name)??null})),localKeys:LOCAL_KEYS.map(key=>({key,present:keys.includes(key)})),
  unknownDatabases:databases.filter(d=>related(d.name)&&!known.has(d.name)&&d.name!==STAGING&&!fixture(d.name)).map(d=>d.name).sort(),
  unknownLocalKeys:keys.filter(k=>related(k)&&!localKnown.has(k)&&!skipLocal.has(k)).sort(),
  excludedFixtureCount:databases.filter(d=>fixture(d.name)).length,otherOriginDataRead:false,activationAuthorized:false};
}
export async function inspectOrigin({explicit=false,idb=globalThis.indexedDB,storage=globalThis.localStorage}={}){
 ck(explicit===true,'CONSENTEMENT');ck(typeof idb?.databases==='function'&&storage&&typeof storage.key==='function','INVENTAIRE-INDISPONIBLE');
 const dbs=await idb.databases(),keys=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);ck(typeof k==='string','INVENTAIRE-MODIFIE');keys.push(k)}
 return classifyNames(dbs,keys);
}
// Open only an already enumerated allowed database. An absent database is never created.
export function openExisting(idb,name,version){
 ck(known.has(name)&&version===1,'BASE-VERSION-NON-QUALIFIEE');
 return new Promise((ok,no)=>{const r=idb.open(name);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('BASE-DISPARUE'))};r.onblocked=()=>{failed=true;no(Error('BASE-OCCUPEE'))};r.onerror=()=>no(Error('BASE-LECTURE'));r.onsuccess=()=>{const db=r.result;if(failed||db.version!==version){db.close();no(Error('BASE-MODIFIEE'));return}db.onversionchange=()=>db.close();ok(db)}});
}
export async function readDatabase(idb,entry){
 ck(entry&&known.has(entry.name)&&entry.version===1,'BASE-VERSION-NON-QUALIFIEE');
 const expected=DATABASES.find(d=>d.name===entry.name),db=await openExisting(idb,entry.name,entry.version);
 try{
  ck(JSON.stringify([...db.objectStoreNames].sort())===JSON.stringify([...expected.stores].sort()),'BASE-SCHEMA-INCONNU');
  return await new Promise((ok,no)=>{
   const tx=db.transaction(expected.stores,'readonly'),result=[];tx.onabort=()=>no(Error('BASE-TRANSACTION'));tx.oncomplete=()=>ok(result);
   for(const name of expected.stores){const s=tx.objectStore(name),rows=[],indexes=[...s.indexNames].map(i=>{const x=s.index(i);return {name:i,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}});result.push({name,keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes,rows});const cursor=s.openCursor();
    cursor.onsuccess=()=>{const c=cursor.result;if(c){rows.push([c.primaryKey,c.value]);c.continue()}};
   }
  });
 }finally{db.close()}
}
