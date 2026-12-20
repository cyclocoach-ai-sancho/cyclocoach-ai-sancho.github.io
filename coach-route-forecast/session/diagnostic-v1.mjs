// Memory-only, bounded journal: no URL, route, position, FIT, device ID, user fields, or absolute times.
const states=new Set(['parsed','installing','installed','activating','activated','redundant']);
const labels=new Set(['prepare-start','trace-start','trace-ok','map-start','map-ok','cache-start','cache-progress','cache-ok','storage-start','storage-ok','failure','controller-change','registration-state']);
const stages=new Set(['TRACE','CARTE','CACHE','STOCKAGE']);
const state=w=>w&&states.has(w.state)?w.state:null;
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000?n:null;
export function journal(clock=()=>performance.now()){
 const start=clock(),entries=[];let dropped=0;
 function add(code,{stage=null,controller=null,active=null,installing=null,waiting=null,checked=null,total=null,reason=null}={}){
  if(!labels.has(code))throw Error('EVENEMENT');
  const row={code,ms:Math.max(0,Math.round(clock()-start)),stage:stages.has(stage)?stage:null,controller:typeof controller==='boolean'?controller:null,active:state(active),installing:state(installing),waiting:state(waiting),checked:count(checked),total:count(total),reason:typeof reason==='string'&&/^(?:REVIEW-)?(?:DELAI|REVIEW|WORKER|TRANSFERT|TRACE|CARTE|CACHE|STOCKAGE)(?:-[A-Z]{2,20}){0,6}$/.test(reason)?reason:null};
  if(entries.length>=160){entries.shift();dropped++}entries.push(row);
 }
 const observe=(code,reg,controller)=>add(code,{controller:!!controller,active:reg?.active,installing:reg?.installing,waiting:reg?.waiting});
 return {add,observe,exportText:()=>JSON.stringify({schema:'CCAI-R28-diagnostic-v1',dropped,events:entries},null,2)};
}
