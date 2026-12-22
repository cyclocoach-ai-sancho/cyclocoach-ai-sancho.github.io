import {cacheName,urls,sha,verify,prepare} from './cache.mjs';
const scope=new URL('./',self.location.href).href,proof=new URL('proof.json',scope).href,canonical=new URL('index.html',scope).href;
self.addEventListener('install',e=>e.waitUntil(prepare().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{e.respondWith((async()=>{
 const r=e.request,vurl=new URL(r.url);if(r.mode==='navigate')vurl.hash='';const u=vurl.href;
 if(r.method==='GET'&&u===proof&&r.mode!=='navigate'){
  const ok=await verify().catch(()=>false);return new Response(JSON.stringify(ok?{status:'OK',cacheName,count:urls.size}:{status:'REVIEW'}),{status:ok?200:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-CycloCoach-Local':'R32AM'}})
 }
 if(r.method!=='GET'||!urls.has(u)||!await caches.has(cacheName))return new Response('R32AM : ressource indisponible',{status:503});
 const v=await (await caches.open(cacheName)).match(u);return v?.ok&&await sha(v.clone())===urls.get(u)?v:new Response('R32AM : ressource non vérifiée',{status:503})
 })())});

// Opt-in repair of this exact cache only, from this scope, when the user requests it.
self.addEventListener('message',e=>{
 if(e.data?.type!=='R32AM-REPAIR' || e.source?.url!==canonical || e.ports.length!==1)return;
 const port=e.ports[0];e.waitUntil(prepare().then(()=>verify()).then(ok=>port.postMessage({ok})).catch(()=>port.postMessage({ok:false})).finally(()=>port.close()));
});

// Local proof without a request to the network or a page import of the manifest.
self.addEventListener('message',e=>{
 if(e.data?.type!=='R32AM-PROOF'||e.source?.url!==canonical||e.ports.length!==1)return;
 const port=e.ports[0];e.waitUntil(verify().then(ok=>port.postMessage(ok?{status:'OK',cacheName,count:urls.size}:{status:'REVIEW'})).catch(()=>port.postMessage({status:'REVIEW'})).finally(()=>port.close()))
});
