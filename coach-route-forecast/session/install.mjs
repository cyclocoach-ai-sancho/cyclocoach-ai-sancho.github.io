import {cacheName,resources} from './manifest.mjs';
const scope=new URL('./',import.meta.url).href,script=new URL('sw.mjs',scope).href,url=new URL('index.html',scope).href;
const ck=(b,m)=>{if(!b)throw Error(m)};
export {cacheName};
export function message(worker,type){
 return new Promise((ok,no)=>{const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();no(Error('DELAI'))},120000);ch.port1.onmessage=({data})=>{clearTimeout(timer);ch.port1.close();if(data?.status==='OK'&&data.cacheName===cacheName&&data.count===resources.length)ok(data);else no(Error('CACHE'))};worker.postMessage({type},[ch.port2])});
}
export async function install(){
 ck(navigator.onLine&&navigator.serviceWorker&&!navigator.serviceWorker.controller,'RESEAU');
 const old=await navigator.serviceWorker.getRegistration(url);ck(!old||old.scope===scope&&[old.active,old.installing,old.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope,type:'module',updateViaCache:'none'});ck(reg.scope===scope,'PORTEE');
 const worker=await new Promise((ok,no)=>{const tick=setInterval(()=>{if(reg.active?.state==='activated'){clearInterval(tick);clearTimeout(timer);ok(reg.active)}else if(!reg.active&&!reg.installing&&!reg.waiting){clearInterval(tick);clearTimeout(timer);no(Error('INSTALLATION'))}},200),timer=setTimeout(()=>{clearInterval(tick);no(Error('DELAI'))},120000)});
 ck(worker.scriptURL===script,'CONTROLEUR');await message(worker,'repair-r27w');return url;
}
