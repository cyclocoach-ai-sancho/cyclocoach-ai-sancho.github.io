import {previewStage} from './preview.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data?.type!=='preview')return;used=true;
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());
 const r=await previewStage(day,{progress:(phase,n,total)=>{if(n===1||n===total||n%10===0)self.postMessage({type:'progress',phase,n,total})}});
 self.postMessage({type:'result',...r});
};
