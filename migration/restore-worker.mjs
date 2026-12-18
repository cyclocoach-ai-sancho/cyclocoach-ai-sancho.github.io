import {validateMigration} from './validate.mjs';
import {stageBackup,inspectStage} from './stage.mjs';
let file=null,phase='idle',cancelled=false;
const asOf=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());
const active=()=>!cancelled;
self.onmessage=async({data})=>{
 if(data?.type==='cancel'){cancelled=true;return}
 if(data?.type==='inspect'&&phase==='idle'){
  phase='inspect';const r=await inspectStage(asOf(),{active});phase=r.status==='ABSENT'?'idle':'done';self.postMessage({type:'inspect',...r});return;
 }
 if(data?.type==='validate'&&phase==='idle'&&data.file instanceof Blob){
  phase='validate';cancelled=false;file=data.file;
  const r=await validateMigration(file,asOf(),{active,progress:(phase,n,total)=>{if(n===1||n===total||n%10===0)self.postMessage({type:'progress',phase,n,total})}});
  if(r.status==='VALIDATED'&&active())phase='ready';else{phase='done';file=null}
  self.postMessage({type:'validated',...r,status:active()?r.status:'INTERRUPTED'});return;
 }
 if(data?.type==='stage'&&phase==='ready'&&file){
  phase='stage';cancelled=false;const r=await stageBackup(file,asOf(),{active});file=null;phase='done';self.postMessage({type:'staged',...r});
 }
};
