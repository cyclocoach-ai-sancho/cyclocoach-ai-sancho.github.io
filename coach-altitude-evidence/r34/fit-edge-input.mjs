// Local adapter for exact FIT originals. Never derives barometric provenance
// from manufacturer, device model or presence of altitude fields.
import {inspectFitOriginal} from '../../native-activity/r32w/fit-reconciliation.mjs';
import {readFIT,records} from '../../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {localDay} from '../../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
export async function inspectEdgeFit(bytes,{explicit=false,altitudeSource='FIT-ALTITUDE-UNKNOWN',signal}={}){
 if(!['FIT-ALTITUDE-UNKNOWN','FIT-BAROMETRIC-DECLARED','FIT-MNT-CORRECTED'].includes(altitudeSource)||explicit!==true||!(bytes instanceof Uint8Array))throw Error('FIT-CONSENTEMENT');
 const raw=bytes.slice(),f=await inspectFitOriginal(raw,{explicit:true,signal});
 if(f.kind!=='road')return {status:'FIT-NOT-ROAD',kind:f.kind,ride:null,gradeQualified:false};
 if(!f.ordered||f.duplicateTimestamps||f.missingOrInvalidTimestampRecords)return {status:'FIT-ORDER-OR-TIMESTAMP-REVIEW',ride:null,gradeQualified:false};
 const points=records(readFIT(raw.buffer));if(signal?.aborted)throw Error('INTERRUPTED');
 return {status:'FIT-LOCAL-CANDIDATE',ride:{id:f.sha256,day:localDay(f.startMs),activityKind:'road',altitudeSource,segments:[points]},timingMode:f.timingMode,crcVerified:true,provenanceVerified:false,gradeQualified:false,activationAuthorized:false};
}
