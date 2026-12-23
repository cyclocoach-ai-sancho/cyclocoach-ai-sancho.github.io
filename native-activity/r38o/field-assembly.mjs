// R38J — one composition point for the study host. It cannot START a ride,
// create a second source, change the production bank or authorize a direction.
import {mountFieldPreflight} from '../r38/preflight-view.mjs';
import {createFieldAdapters} from '../r38/field-adapters.mjs';
import {createFieldRideDisplay} from './ride-display.mjs';
export function mountFieldAssembly({root,banner,heart,cadence,source,recorder,acquireDiagnosticLease,
 adapterOptions={},displayOptions={},onPrepared=()=>{},onBlocked=()=>{},onPreflightChange=()=>{},
 visible=()=>!globalThis.document?.hidden}={}){
 const adapters=createFieldAdapters({...adapterOptions,source,recorder,acquireDiagnosticLease,visible});
 const display=createFieldRideDisplay({...displayOptions,banner,heart,cadence,source,visible});
 let closed=false,closing=null;
 const preflight=mountFieldPreflight({root,...adapters,onChange:onPreflightChange,onComplete:v=>{
  const state=adapters.status();
  if(!closed&&state.preflightSourcesReady)onPrepared({preflight:v,recorderState:state.recorderState,rideStartAuthorized:false,navigationAuthorized:false});
  else onBlocked('SOURCES-NON-PRETES');
 }});
 const refresh=()=>{if(!closed)display.refresh()};
 const hidden=()=>{if(!visible()&&!closed){try{Promise.resolve(adapters.visibilityLost()).catch(()=>{})}catch{}display.suspend()}};
 root.ownerDocument.addEventListener('visibilitychange',hidden);
 return Object.freeze({experience:display.experience,status:()=>({preflight:preflight.view(),sources:adapters.status(),cue:display.cueEvidence(),directionPreview:display.previewSummary()}),refresh,prepareDirectionPreview:display.prepareDirectionPreview,directionPreview:display.directionPreview,cancelDirectionPreview:display.cancelDirectionPreview,confirmDirectionPreview:display.confirmDirectionPreview,close(){
  if(closing)return closing;closed=true;root.ownerDocument.removeEventListener('visibilitychange',hidden);preflight.dispose();display.close();closing=adapters.close();return closing;
 }});
}
