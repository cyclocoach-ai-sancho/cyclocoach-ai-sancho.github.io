import {readHistory} from './reader.mjs';
let used=false;
self.onmessage=async({data})=>{
 if(used||data!=='read')return;used=true;
 try{const view=await readHistory(Date.now(),phase=>self.postMessage({progress:phase}));self.postMessage({status:'OK',view})}
 catch{self.postMessage({status:'REVIEW'})}
};
