import {cacheName,resources} from './manifest.mjs';
const scope=new URL('./',import.meta.url).href,script=new URL('sw.mjs',scope).href,url=new URL('index.html',scope).href;
const ck=(b,m)=>{if(!b)throw Error(m)};
export {cacheName};
export function message(worker,type){
 return new Promise((ok,no)=>{const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();no(Error('DELAI'))},120000);ch.port1.onmessage=({data})=>{clearTimeout(timer);ch.port1.close();if(data?.status==='OK'&&data.cacheName===cacheName&&data.count===resources.length)ok(data);else no(Error('CACHE'))};worker.postMessage({type},[ch.port2])});
}
function timed(p,ms,code){let timer;return Promise.race([p,new Promise((_,no)=>{timer=setTimeout(()=>no(Error(code)),ms)})]).finally(()=>clearTimeout(timer))}
export async function install(progress=()=>{}){
 ck(navigator.onLine&&navigator.serviceWorker&&!navigator.serviceWorker.controller,'RESEAU');
 progress('Vérification du cache existant…');const old=await timed(navigator.serviceWorker.getRegistration(url),15000,'DELAI-CACHE-RECHERCHE');ck(!old||old.scope===scope&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 progress('Enregistrement du service hors ligne…');const reg=await timed(navigator.serviceWorker.register(script,{scope,type:'module',updateViaCache:'none'}),30000,'DELAI-CACHE-INSCRIPTION');ck(reg.scope===scope,'PORTEE');
 progress('Téléchargement et vérification des ressources…');const worker=await new Promise((ok,no)=>{const tick=setInterval(()=>{if(reg.active?.state==='activated'){clearInterval(tick);clearTimeout(timer);ok(reg.active)}else if(!reg.active&&!reg.installing&&!reg.waiting){clearInterval(tick);clearTimeout(timer);no(Error('INSTALLATION'))}},200),timer=setTimeout(()=>{clearInterval(tick);no(Error('DELAI-CACHE-ACTIVATION'))},60000)});
 ck(worker.scriptURL===script,'CONTROLEUR');progress('Contrôle final du cache…');await timed(message(worker,'repair-r27w'),60000,'DELAI-CACHE-CONTROLE');return url;
}
