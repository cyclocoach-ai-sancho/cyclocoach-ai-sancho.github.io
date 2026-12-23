// R38J — one composition point for the study host. It cannot START a ride,
// create a second source, change the production bank or authorize a direction.
import {mountFieldPreflight} from './preflight-view.mjs';
import {createFieldAdapters} from './field-adapters.mjs';
import {createFieldRideDisplay} from './ride-display.mjs';
export function mountFieldAssembly({root,banner,heart,cadence,source,recorder,acquireDiagnosticLease,
 adapterOptions={},displayOptions={},onPrepared=()=>{},onBlocked=()=>{},
 visible=()=>!globalThis.document?.hidden}={}){
 const adapters=createFieldAdapters({...adapterOptions,source,recorder,acquireDiagnosticLease,visible});
 const display=createFieldRideDisplay({...displayOptions,banner,heart,cadence,source,visible});
 let closed=false;
 const preflight=mountFieldPreflight({root,...adapters,onComplete:v=>{
  const state=adapters.status();
  if(!closed&&state.preflightSourcesReady)onPrepared({preflight:v,recorderState:state.recorderState,rideStartAuthorized:false,navigationAuthorized:false});
  else onBlocked('SOURCES-NON-PRETES');
 }});
 const refresh=()=>{if(!closed)display.refresh()};
 const hidden=()=>{if(!visible()&&!closed){void adapters.visibilityLost();display.suspend()}};
 root.ownerDocument.addEventListener('visibilitychange',hidden);
 return Object.freeze({experience:display.experience,status:()=>({preflight:preflight.view(),sources:adapters.status(),cue:display.cueEvidence()}),refresh,async close(){
  if(closed)return;closed=true;root.ownerDocument.removeEventListener('visibilitychange',hidden);preflight.dispose();display.close();return await adapters.close();
 }});
}
