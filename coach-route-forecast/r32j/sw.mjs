import {cacheName,resources,urls,sha,verify,prepare} from './cache.mjs';
const scope=new URL('./',self.location.href).href,proof=new URL('proof.json',scope).href,manifestURL=new URL('manifest.mjs',scope).href;
self.addEventListener('install',e=>e.waitUntil(prepare().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{e.respondWith((async()=>{
 const r=e.request,vurl=new URL(r.url);if(r.mode==='navigate')vurl.hash='';const u=vurl.href;
 // The manifest cannot recursively hash itself. Reproduce the exact module from
 // the installed worker's static imports, never a network response during offline reload.
 if(r.method==='GET'&&u===manifestURL&&r.mode!=='navigate'){
  const source='// Generated exact public resources. Manifest itself is a static module imported by the service worker and UI.\nexport const cacheName='+JSON.stringify(cacheName)+';\nexport const resources=Object.freeze('+JSON.stringify(resources,null,2)+');\n';
  return new Response(source,{headers:{'Content-Type':'text/javascript','Cache-Control':'no-store','X-CycloCoach-Local':'R32J'}})
 }
 if(r.method==='GET'&&u===proof&&r.mode!=='navigate'){
  const ok=await verify().catch(()=>false);return new Response(JSON.stringify(ok?{status:'OK',cacheName,count:urls.size}:{status:'REVIEW'}),{status:ok?200:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-CycloCoach-Local':'R32J'}})
 }
 if(r.method!=='GET'||!urls.has(u)||!await caches.has(cacheName))return new Response('R32J : ressource indisponible',{status:503});
 const v=await (await caches.open(cacheName)).match(u);return v?.ok&&await sha(v.clone())===urls.get(u)?v:new Response('R32J : ressource non vérifiée',{status:503})
 })())});
