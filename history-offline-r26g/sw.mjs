import {cacheName,resources} from './manifest.mjs';
const origin=self.location.origin,urls=new Map(resources.map(({path,sha256})=>[new URL('/'+path,origin).href,sha256]));
const scope=new URL('./',self.location.href).href;
const sha=async response=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
async function verify(){
 if(!await caches.has(cacheName))return false;
 const cache=await caches.open(cacheName),keys=await cache.keys();
 if(keys.length!==urls.size||keys.some(r=>!urls.has(r.url)))return false;
 for(const [url,digest] of urls){const r=await cache.match(url);if(!r||!r.ok||await sha(r)!==digest)return false}
 return true;
}
let preparing=null;
function prepare(){
 if(preparing)return preparing;
 preparing=(async()=>{
  if(await verify())return;
  // Download and authenticate all public static files before replacing the isolated cache.
  const entries=[],list=[...urls];
  for(let i=0;i<list.length;i+=8)entries.push(...await Promise.all(list.slice(i,i+8).map(async([url,digest])=>{
   const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
   if(!r.ok||r.url!==url||await sha(r.clone())!==digest)throw Error('INTEGRITE');
   return [url,r];
  })));
  await caches.delete(cacheName);
  try{const c=await caches.open(cacheName);for(const [url,r] of entries)await c.put(url,r);if(!await verify())throw Error('CACHE')}
  catch(e){await caches.delete(cacheName);throw e}
 })().finally(()=>{preparing=null});
 return preparing;
}
self.addEventListener('install',event=>event.waitUntil(prepare().then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const r=event.request,u=r.url;
 event.respondWith((async()=>{
  // The narrowly scoped pilot never forwards a controlled request to the network.
  if(r.method!=='GET'||!urls.has(u)||!await caches.has(cacheName))return new Response('R26G: ressource non disponible',{status:503});
  const c=await caches.open(cacheName),v=await c.match(u);
  return v&&v.ok&&await sha(v.clone())===urls.get(u)?v:new Response('R26G: ressource non vérifiée',{status:503});
 })());
});
self.addEventListener('message',event=>{
 const source=event.source?.url;
 if(!event.ports?.[0]||!(source?.startsWith(scope)||source===new URL('/history-offline-setup/index.html',origin).href))return;
 const port=event.ports[0];
 event.waitUntil((async()=>{
  try{
   if(event.data?.type==='repair-r26g')await prepare();
   else if(event.data?.type!=='verify-r26g')throw Error('COMMANDE');
   if(!await verify())throw Error('CACHE');
   port.postMessage({status:'OK',count:urls.size});
  }catch{port.postMessage({status:'REVIEW'})}
 })());
});
