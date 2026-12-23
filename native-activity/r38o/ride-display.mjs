// R38O — same ride experience and one audio port; direction preview at rest only.
// No separate timers of sports events, GPS, BLE, voice, or navigation.
import {createRideExperience} from '../r32an/ride-experience.mjs';
import {createStudyCueGuide} from '../r38n/study-audio-guide.mjs';
export function createFieldRideDisplay({banner,heart,cadence,source,guideOptions={},experienceOptions={},onChange=()=>{},offline=()=>globalThis.navigator?.onLine===false,visible=()=>!globalThis.document?.hidden}={}){
 if(!banner||!heart||!cadence||!source)throw Error('ECRAN-TERRAIN-REQUIS');
 const guide=createStudyCueGuide({...guideOptions,visible});
 Object.assign(banner.style,{fontSize:'clamp(1.7rem, 8vw, 2.8rem)',fontWeight:'800',color:'#101820',background:'#ffda58',border:'3px solid #101820',borderRadius:'8px',padding:'12px',textAlign:'center'});
 banner.setAttribute('role','status');banner.setAttribute('aria-live','polite');
 let expiry=null,closed=false,previewReady=false,previewFinished=false,previewDeclared=false,previewRequests=0,previewTimer=null;
 const previewClip='150-gauche';
 const atRest=()=>!closed&&visible()&&offline()&&experience.summary().activityId===null;
 const previewSummary=()=>({ready:previewReady,requests:previewRequests,technicalEnd:previewFinished,understoodAndVisibleDeclared:previewDeclared,physicalAudibilityProven:false,navigationAuthorized:false});
 function clear(){if(expiry!==null){clearTimeout(expiry);expiry=null}banner.textContent='';banner.hidden=true}
 const displayValue=v=>v?.status==='OBSERVED'&&Number.isFinite(v.value)?String(Math.round(v.value)):'—';
 function refresh(){
  clear();
  if(closed||!visible()){heart.textContent=cadence.textContent='—';return}
  let s;try{if(source.status().state==='READY')s=source.read()}catch{}
  heart.textContent=displayValue(s?.heart);cadence.textContent=displayValue(s?.cadence);
  const a=guide.presentation();
  if(a){banner.textContent=(a.kind==='direction'?'↰   ':'')+a.text;banner.hidden=false;const remaining=a.readableUntil-(guideOptions.now??(()=>performance.now()))();if(Number.isFinite(remaining))expiry=setTimeout(refresh,Math.max(1,remaining))}
 }
 const experience=createRideExperience({...experienceOptions,guide,visible,onChange:()=>{refresh();onChange()}});
 async function prepareDirectionPreview(ticket){
  if(!atRest())return false;
  previewReady=false;previewReady=await guide.prepareStudyLibrary(ticket,[previewClip],{explicitReplay:true});
  previewFinished=previewDeclared=false;refresh();return previewReady&&atRest();
 }
 async function directionPreview(){
  if(!atRest()||!previewReady||previewRequests>0)return false;
  previewRequests++;previewFinished=previewDeclared=false;
  const n=Date.now();
  return await new Promise(resolve=>{
   let settled=false;
   const done=outcome=>{if(settled)return;settled=true;clearTimeout(previewTimer);previewTimer=null;previewFinished=outcome==='ended'&&atRest();refresh();resolve(previewFinished)};
   if(!guide.playStudyDirection({kind:'direction',id:'intersection-0-approche',clip:previewClip,text:'Dans 150 mètres, à gauche.',distanceM:150,at:n},n,done,{explicitReplay:true})){done('refused');return}
   refresh();previewTimer=setTimeout(()=>{guide.cancelStudyDirection();done('timeout')},10000);
  });
 }
 function cancelDirectionPreview(){guide.cancelStudyDirection();previewFinished=previewDeclared=false;refresh()}
 function confirmDirectionPreview(){if(!atRest()||!previewFinished)return false;previewDeclared=true;refresh();return true}
 refresh();
 return Object.freeze({experience,refresh,prepareDirectionPreview,directionPreview,cancelDirectionPreview,confirmDirectionPreview,previewSummary,close(){if(closed)return;closed=true;guide.cancelStudyDirection();if(previewTimer!==null)clearTimeout(previewTimer);experience.close();clear();heart.textContent=cadence.textContent='—'},suspend(){experience.suspend();clear()},cueEvidence:guide.cueEvidence});
}
