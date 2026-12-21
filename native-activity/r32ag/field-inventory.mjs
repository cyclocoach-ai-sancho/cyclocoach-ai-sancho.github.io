// Proposed partition only: no read/write adapter to production, no automatic
// exclusion or admission. Old V6 behavior remains fail closed independently.
import {classifyNames} from '../../origin-backup/inventory-v6.mjs';
import {FIELD_PREFIX} from '../r32af/field-namespace.mjs';
export const FIELD_COPY_DB='ccai-r32ag-field-copy-v1';
export const FIELD_COPY_PREFIX='ccai-r32ag-field-copy-';
const exact=new Set([...['journal','rapports','parcours','copie','recovery-marker'].map(s=>FIELD_PREFIX+s),FIELD_COPY_DB]);
const ck=(b,m)=>{if(!b)throw Error(m)};
export function partitionFieldInventory(databases,keys){
 const unchanged=classifyNames(databases,keys); // validates all names/versions/duplicates
 const field=[],operational=[];
 for(const d of databases){
  if(exact.has(d.name)){ck(d.version===1,'TERRAIN-INVENTAIRE-VERSION');field.push({name:d.name,version:d.version})}
  else {ck(!d.name.startsWith(FIELD_PREFIX)&&!d.name.startsWith(FIELD_COPY_PREFIX),'TERRAIN-INVENTAIRE-NOM-INCONNU');operational.push(d)}
 }
 const proposed=classifyNames(operational,keys);
 return {field:field.sort((a,b)=>a.name.localeCompare(b.name)),fieldDatabaseCount:field.length,fieldBackupSeparateRequired:field.length>0,
  operationalInventory:proposed,unpartitionedInventory:unchanged,fieldRowsIncludedInOperationalBackup:false,
  operationalExportAuthorized:false,operationalAdmissionAuthorized:false,activationAuthorized:false}
}
