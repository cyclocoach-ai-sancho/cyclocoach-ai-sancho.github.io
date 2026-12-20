import {cacheName,resources} from './manifest.mjs';
const origin=self.location.origin,scope=new URL('./',self.location.href).href,setup=new URL('../prepare.html',scope).href;
const urls=new Map(resources.map(({path,sha256})=>[new URL('/'+path,origin).href,sha256]));
const sha=async r=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function verify(){
 if(!await caches.has(cacheName))return false;
 const c=await caches.open(cacheName),keys=await c.keys();if(keys.length!==urls.size||keys.some(r=>!urls.has(r.url)))return false;
 for(const [u,h] of urls){const r=await c.match(u);if(!r?.ok||await sha(r)!==h)return false}return true;
}
let preparing=null;
function prepare(){
 if(preparing)return preparing;
 preparing=(async()=>{if(await verify())return;
 const entries=[],list=[...urls];for(let i=0;i<list.length;i+=8)entries.push(...await Promise.all(list.slice(i,i+8).map(async([u,h])=>{const r=await fetch(u,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});if(!r.ok||r.url!==u||await sha(r.clone())!==h)throw Error('INTEGRITE');return [u,r]})));
 // Only this exact version; other caches and previous versions are untouched.
 await caches.delete(cacheName);
 try{const c=await caches.open(cacheName);for(const [u,r] of entries)await c.put(u,r);if(!await verify())throw Error('CACHE')}catch(e){await caches.delete(cacheName);throw e}
 })().finally(()=>preparing=null);return preparing;
}
self.addEventListener('install',e=>e.waitUntil(prepare().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{e.respondWith((async()=>{const r=e.request,vurl=new URL(r.url);if(r.mode==='navigate')vurl.hash='';const u=vurl.href;if(r.method!=='GET'||!urls.has(u)||!await caches.has(cacheName))return new Response('R27W : ressource indisponible',{status:503});const v=await (await caches.open(cacheName)).match(u);return v?.ok&&await sha(v.clone())===urls.get(u)?v:new Response('R27W : ressource non vérifiée',{status:503})})())});
self.addEventListener('message',e=>{const from=e.source?.url;if(!e.ports?.[0]||!(from?.startsWith(scope)||from===setup))return;e.waitUntil((async()=>{try{if(e.data?.type==='repair-r27w'&&from===setup)await prepare();else if(e.data?.type!=='verify-r27w')throw Error('COMMANDE');if(!await verify())throw Error('CACHE');e.ports[0].postMessage({status:'OK',cacheName,count:urls.size})}catch{e.ports[0].postMessage({status:'REVIEW'})}})())});
