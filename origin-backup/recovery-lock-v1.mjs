// One origin-local lease for all general candidate writes, finalization and explicit cleanup.
export const RESTORE_LOCK='cyclocoach-origin-restore-v1';
export async function withRestoreLease(work,{locks=globalThis.navigator?.locks,signal}={}){
 if(typeof work!=='function'||typeof locks?.request!=='function')throw Error('RESTAURATION-VERROU-INDISPONIBLE');
 if(signal?.aborted)throw Error('INTERROMPU');
 return locks.request(RESTORE_LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
  if(!lock)throw Error('RESTAURATION-OCCUPEE');
  if(signal?.aborted)throw Error('INTERROMPU');
  return work();
 });
}
