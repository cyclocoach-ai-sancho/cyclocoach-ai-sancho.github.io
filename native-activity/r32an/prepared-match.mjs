import {listPrepared,loadPrepared} from '../../coach-route-forecast/session/r32j/source.mjs';
import {read} from '../../coach-route-forecast/session/storage-r29-multi-v1.mjs';
import {recoveryAwareSourceIdbV6} from '../../startup/recovery-source-v6.mjs';
import {exactTrace} from './passive-observer.mjs';
export async function matchPrepared(item,{signal}={}){
 if(!item)return null;
 const guard=await recoveryAwareSourceIdbV6({explicit:true,signal});await guard.databases();
 const refs=await listPrepared({explicit:true,idb:guard});let found=null;
 for(const ref of refs){
  signal?.throwIfAborted();const row=await read(ref.id,ref.revision);
  if(row&&exactTrace(item,row.trace)){
   // Ambiguous exact matching packages are not substituted.
   if(found)return null;found={id:ref.id,revision:ref.revision};
  }
 }
 await guard.databases();if(!found)return null;
 const prepared=await loadPrepared(found,{explicit:true});await guard.databases();signal?.throwIfAborted();
 return exactTrace(item,prepared.trace)?{ref:found,prepared}:null
}
