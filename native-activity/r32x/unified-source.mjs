// Read-only connection to the existing validated historical candidate.
// Never import, activate or change the old catalogue. Requires its actual
// local archive + delta and an admitted-or-absent recovery gate.
import {rebuildCandidate} from '../../supplement/history-reader-q.mjs';
import {readDelta} from '../../supplement/read-delta-q.mjs';
import {localDay} from '../../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {recoveryAwareSourceIdbV5} from '../../startup/recovery-source-v5.mjs';
import {classifyNames,readDatabase,ACTIVITY_DB,REPORT_DB} from '../../origin-backup/inventory-v5.mjs';
import {emptyNativeStores,emptyReportStores} from '../../origin-backup/coach-report-validation-v1.mjs';
import {projectUnifiedCatalogue} from './unified-catalogue.mjs';
export async function readUnifiedActivityCandidate({explicit=false,signal,now=Date.now()}={}){
 if(explicit!==true||signal?.aborted)throw Error('CONSENTEMENT');
 const idb=await recoveryAwareSourceIdbV5({explicit:true,signal});
 const listed=await idb.databases(),inv=classifyNames(listed,[]);if(inv.unknownDatabases.length)throw Error('SOURCES-NON-QUALIFIEES');
 const history=await rebuildCandidate(await readDelta(),localDay(now));if(history.activationAuthorized!==false||signal?.aborted)throw Error('HISTORIQUE');
 const n=inv.databases.find(d=>d.name===ACTIVITY_DB),r=inv.databases.find(d=>d.name===REPORT_DB),native=n.version===null?emptyNativeStores():await readDatabase(idb,n,{signal}),reports=r.version===null?emptyReportStores():await readDatabase(idb,r,{signal});
 const projection=await projectUnifiedCatalogue(history.catalog,native,reports,{explicit:true,signal});
 if(signal?.aborted||JSON.stringify(listed)!==JSON.stringify(await idb.databases()))throw Error('INVENTAIRE-MODIFIE');
 // The archived FIT sources were verified by rebuildCandidate; this read-only
 // snapshot is not an atomic inter-database transaction or a complete archive.
 return {...projection,historyRawSourcesReverified:true,atomicAcrossDatabases:false}
}
