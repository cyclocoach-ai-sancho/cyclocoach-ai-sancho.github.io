// R38J — visual binding to the existing single ride experience.
// No separate timers of sports events, GPS, BLE, voice, or navigation.
import {createRideExperience} from '../r32an/ride-experience.mjs';
import {createFieldCueGuide} from './cued-audio-guide.mjs';
export function createFieldRideDisplay({banner,heart,cadence,source,guideOptions={},experienceOptions={},onChange=()=>{},visible=()=>!globalThis.document?.hidden}={}){
 if(!banner||!heart||!cadence||!source)throw Error('ECRAN-TERRAIN-REQUIS');
 const guide=createFieldCueGuide({...guideOptions,visible});
 Object.assign(banner.style,{fontSize:'clamp(1.7rem, 8vw, 2.8rem)',fontWeight:'800',color:'#101820',background:'#ffda58',border:'3px solid #101820',borderRadius:'8px',padding:'12px',textAlign:'center'});
 banner.setAttribute('role','status');banner.setAttribute('aria-live','polite');
 let expiry=null,closed=false;
 function clear(){if(expiry!==null){clearTimeout(expiry);expiry=null}banner.textContent='';banner.hidden=true}
 const displayValue=v=>v?.status==='OBSERVED'&&Number.isFinite(v.value)?String(Math.round(v.value)):'—';
 function refresh(){
  clear();
  if(closed||!visible()){heart.textContent=cadence.textContent='—';return}
  let s;try{if(source.status().state==='READY')s=source.read()}catch{}
  heart.textContent=displayValue(s?.heart);cadence.textContent=displayValue(s?.cadence);
  const a=guide.presentation();
  if(a){banner.textContent=a.text;banner.hidden=false;const remaining=a.readableUntil-(guideOptions.now??(()=>performance.now()))();if(Number.isFinite(remaining))expiry=setTimeout(refresh,Math.max(1,remaining))}
 }
 const experience=createRideExperience({...experienceOptions,guide,visible,onChange:()=>{refresh();onChange()}});
 refresh();
 return Object.freeze({experience,refresh,close(){if(closed)return;closed=true;experience.close();clear();heart.textContent=cadence.textContent='—'},suspend(){experience.suspend();clear()},cueEvidence:guide.cueEvidence});
}
