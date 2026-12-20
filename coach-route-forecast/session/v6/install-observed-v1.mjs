import {cacheName,verify,prepare} from './cache.mjs';
const scope=new URL('./',import.meta.url).href,script=new URL('sw.mjs',scope).href,url=new URL('index.html',scope).href,oldScope=new URL('../',scope).href,oldScript=new URL('sw.mjs',oldScope).href;
const ck=(b,m)=>{if(!b)throw Error(m)};
export {cacheName};
function timed(p,ms,code){let timer;return Promise.race([p,new Promise((_,no)=>{timer=setTimeout(()=>no(Error(code)),ms)})]).finally(()=>clearTimeout(timer))}
export async function install(progress=()=>{},journal=null){
 ck(navigator.onLine&&navigator.serviceWorker&&!navigator.serviceWorker.controller,'RESEAU');
 progress('Vérification des installations existantes…');const old=await timed(navigator.serviceWorker.getRegistration(url),15000,'DELAI-CACHE-RECHERCHE');
 journal?.observe('registration-state',old,navigator.serviceWorker.controller);ck(!old||(old.scope===scope&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===script))||(old.scope===oldScope&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===oldScript)),'PORTEE');
 progress('Enregistrement du service hors ligne…');const reg=await timed(navigator.serviceWorker.register(script,{scope,type:'module',updateViaCache:'none'}),30000,'DELAI-CACHE-INSCRIPTION');ck(reg.scope===scope,'PORTEE');journal?.observe('registration-state',reg,navigator.serviceWorker.controller);
 progress('Téléchargement et vérification des ressources…');const worker=await new Promise((ok,no)=>{let last='';const tick=setInterval(()=>{const state=[reg.active?.state,reg.installing?.state,reg.waiting?.state,!!navigator.serviceWorker.controller].join('|');if(state!==last){last=state;journal?.observe('registration-state',reg,navigator.serviceWorker.controller)}if(reg.active?.state==='activated'&&!reg.installing&&!reg.waiting){clearInterval(tick);clearTimeout(timer);ok(reg.active)}else if(!reg.active&&!reg.installing&&!reg.waiting){clearInterval(tick);clearTimeout(timer);no(Error('INSTALLATION'))}},200),timer=setTimeout(()=>{clearInterval(tick);no(Error('DELAI-CACHE-ACTIVATION'))},60000)});
 ck(worker.scriptURL===script,'CONTROLEUR');journal?.observe('registration-state',reg,navigator.serviceWorker.controller);
 // Verify CacheStorage locally; no message to a worker from an uncontrolled page.
 progress('Contrôle local du cache…');const report=(n,total)=>{journal?.add('cache-progress',{stage:'CACHE',checked:n,total});progress('Ressources vérifiées : '+n+' / '+total)};
 if(!await timed(verify(report),30000,'DELAI-CACHE-LECTURE')){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),60000);
  try{progress('Réparation de cette version uniquement…');await timed(prepare((n,total)=>progress('Ressources téléchargées : '+n+' / '+total),abort.signal),65000,'DELAI-CACHE-REPARATION')}finally{clearTimeout(timer)}
 }
 ck(await timed(verify(report),30000,'DELAI-CACHE-CONTROLE'),'CACHE');return url;
}
