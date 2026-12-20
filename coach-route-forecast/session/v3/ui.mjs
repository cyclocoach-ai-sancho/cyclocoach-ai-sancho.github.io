import {read} from '../storage.mjs';
import {verifySession} from '../package.mjs';
import {mapStore} from '../../../coach-map-storage/storage.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),ck=(b,m)=>{if(!b)throw Error(m)};
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-route-forecast/session/v3/index.html'&&isSecureContext&&window.top===window.self;
async function verifyCache(){
 const controller=navigator.serviceWorker.controller,timeout=new AbortController(),timer=setTimeout(()=>timeout.abort(),30000);
 try{
  ck(controller?.scriptURL===new URL('./sw.mjs',location.href).href,'CONTROLEUR');
  const r=await fetch(new URL('./proof.json',location.href),{cache:'no-store',credentials:'omit',redirect:'error',signal:timeout.signal});
  ck(r.ok&&r.headers.get('X-CycloCoach-Local')==='R27W-A3','CACHE');
  const data=await r.json();ck(data?.status==='OK'&&/^cyclocoach-session-r27w-v1-[a-f0-9]{16}$/.test(data.cacheName)&&Number.isSafeInteger(data.count)&&data.count>0&&navigator.serviceWorker.controller===controller,'CACHE');return data;
 }finally{clearTimeout(timer)}
}
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function draw(pts){const c=$('trace'),ctx=c.getContext('2d'),w=c.width,h=c.height,rad=Math.PI/180,mean=pts.reduce((s,p)=>s+p.lat,0)/pts.length,cos=Math.cos(mean*rad);let a=Infinity,b=-Infinity,d=Infinity,e=-Infinity;
 const raw=pts.map(p=>{const x=p.lon*cos,y=p.lat;a=Math.min(a,x);b=Math.max(b,x);d=Math.min(d,y);e=Math.max(e,y);return [x,y]});const f=Math.min((w-30)/Math.max(b-a,1e-8),(h-30)/Math.max(e-d,1e-8)),coords=raw.map(([x,y])=>[w/2+(x-(a+b)/2)*f,h/2-(y-(d+e)/2)*f]);
 ctx.clearRect(0,0,w,h);ctx.beginPath();coords.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle='#09644f';ctx.lineWidth=3;ctx.stroke();for(const [p,color] of [[coords[0],'#07934f'],[coords.at(-1),'#7146a1']]){ctx.beginPath();ctx.arc(...p,5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}}
async function verify(){
 $('view').hidden=true;action('Vérification…',null);result.textContent='';let stage='CACHE';
 try{ck(allowed&&navigator.serviceWorker?.controller?.scriptURL===new URL('./sw.mjs',location.href).href,'CONTROLEUR');const startOffline=!navigator.onLine;const proof=await verifyCache();stage='SESSION';info.textContent='Cache vérifié ; relecture du tracé…';const id=location.hash.slice(1);const record=await read(id,proof.cacheName);ck(record,'SESSION');stage='CARTE';info.textContent='Relecture de la carte locale…';const map=await mapStore.readGraph();const v=await verifySession(record,proof.cacheName,map);ck(v.activationAuthorized===false&&v.cadenceTarget===null,'ACTIVATION');
 draw(v.record.trace.segments[0]);$('summary').textContent=(v.source==='imported'?'GPX original conservé et vérifié':'Boucle générée conservée')+' · '+(v.distanceM/1000).toFixed(2)+' km · '+v.points+' points · '+(v.closed?'boucle':'itinéraire ouvert')+'. Correspondance cartographique continue possible, non certifiée.';$('view').hidden=false;
 const offline=startOffline&&!navigator.onLine;result.textContent='R27W-A3 · '+(offline?'SESSION-HORS-LIGNE-OK':'SESSION-PREPAREE-OK')+' · NON-ACTIVE';info.textContent=proof.count+' ressources vérifiées, carte locale et tracé relus. '+(offline?'Contrôle réalisé sans connexion déclarée.':'Coupe Internet en mode avion, garde Bluetooth et GPS actifs, puis recharge ou vérifie à nouveau.');action(offline?'Copier le résultat':'Vérifier après passage en mode avion',offline?async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent+=' Copie la ligne par appui long.'}}:verify)
 }catch{result.textContent='R27W-A3 · REVIEW-'+stage+' · NON-ACTIVE';info.textContent='Préparation incomplète. Conserve les copies ; reprends la préparation en ligne.';action('Réessayer la vérification',verify)}
}
verify();
