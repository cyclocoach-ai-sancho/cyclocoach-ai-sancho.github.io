import {cacheName,resources} from './manifest.mjs';
export {cacheName,resources};
export const urls=new Map(resources.map(({path,sha256})=>[new URL('/'+path,location.origin).href,sha256]));
export const sha=async r=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function verify(progress=()=>{}){
 if(!await caches.has(cacheName))return false;
 const c=await caches.open(cacheName),keys=await c.keys();if(keys.length!==urls.size||keys.some(r=>!urls.has(r.url)))return false;
 let i=0;for(const [u,h] of urls){const r=await c.match(u);if(!r?.ok||await sha(r)!==h)return false;progress(++i,urls.size)}return true;
}
let preparing=null;
export function prepare(progress=()=>{},signal){
 if(preparing)return preparing;
 preparing=(async()=>{if(await verify())return;
 const entries=[],list=[...urls];for(let i=0;i<list.length;i+=6){entries.push(...await Promise.all(list.slice(i,i+6).map(async([u,h])=>{const r=await fetch(u,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});if(!r.ok||r.url!==u||await sha(r.clone())!==h)throw Error('INTEGRITE');return [u,r]})));progress(entries.length,list.length)}
 // Persist only after the entire exact revision has been authenticated; never clear another cache.
 signal?.throwIfAborted();await caches.delete(cacheName);
 try{const c=await caches.open(cacheName);for(const [u,r] of entries)await c.put(u,r);if(!await verify())throw Error('CACHE')}catch(e){await caches.delete(cacheName);throw e}
 })().finally(()=>preparing=null);return preparing;
}
