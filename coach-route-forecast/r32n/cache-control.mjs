import {cacheName,verify,prepare,urls} from './cache.mjs';
const scope=new URL('./',import.meta.url).href,script=new URL('sw.mjs',scope).href,ck=(b,m)=>{if(!b)throw Error(m)};
export async function verifyLocal(){
 const controller=navigator.serviceWorker?.controller;ck(controller?.scriptURL===script,'CONTROLEUR');
 ck(await verify()&&navigator.serviceWorker.controller===controller,'CACHE-INTEGRITE');return {count:urls.size,cacheName};
}
export async function prepareLocal(progress=()=>{}){
 ck(navigator.onLine&&navigator.serviceWorker&&window.top===window.self&&isSecureContext,'RESEAU-OU-CONTEXTE');
 const old=await navigator.serviceWorker.getRegistration(scope);ck(!old||old.scope===scope&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope,type:'module',updateViaCache:'none'});ck(reg.scope===scope,'PORTEE');
 const start=performance.now();while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){
  ck(performance.now()-start<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))
 }
 if(!await verify())await prepare((n,t)=>progress(n+' / '+t+' ressources téléchargées'));
 return verifyLocal();
}
