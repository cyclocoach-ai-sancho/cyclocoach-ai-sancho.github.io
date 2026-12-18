import {validateMigration} from './validate.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data?.type!=='validate'||!(data.file instanceof Blob))return;
 used=true;
 const {file}=data;
 const asOf=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());
 const r=await validateMigration(file,asOf,{progress:(phase,n,total)=>{
  if(n===1||n===total||n%10===0)self.postMessage({type:'progress',phase,n,total});
 }});
 self.postMessage({type:'result',...r});
};
