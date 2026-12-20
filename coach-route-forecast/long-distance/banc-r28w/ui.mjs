import {runLongStaticBench} from '../bench-v1.mjs';
const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),ck=(x,m)=>{if(!x)throw Error(m)};
const scope=new URL('./',import.meta.url),script=new URL('sw.mjs',scope).href;
let busy=false,abort=null,phase='CACHE',prepared=false;
function code(s){result.textContent='R28W · '+s+' · NON-ACTIVE'}
function show(id,on){$(id).hidden=!on}
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn?()=>run(fn):null}
async function run(fn){
 if(busy)return;busy=true;abort=new AbortController();go.disabled=true;show('cancel',true);$('stress').disabled=true;
 try{await fn(abort.signal)}catch(e){code('REVIEW-'+phase);info.textContent='Contrôle non terminé. '+String(e.message).slice(0,200)+'. Aucune navigation activée.';action(phase==='CACHE'?'Reprendre le contrôle':'Recommencer le contrôle hors connexion',phase==='CACHE'?start:bench);if(phase==='BENCH')show('options',true);report({status:'REVIEW',phase,error:String(e.message).slice(0,200),lastStep:$('progress').textContent,synthetic:true,activationAuthorized:false})}
 finally{busy=false;abort=null;show('cancel',false);$('stress').disabled=false}
}
$('cancel').onclick=()=>abort?.abort();window.addEventListener('online',()=>{if(phase==='BENCH')abort?.abort()});window.addEventListener('pagehide',()=>abort?.abort());
async function cacheProof(){const controller=navigator.serviceWorker?.controller;ck(controller?.scriptURL===script,'CONTROLEUR');const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);try{const r=await fetch(new URL('proof.json',scope),{cache:'no-store',credentials:'omit',redirect:'error',signal:ctl.signal});const p=await r.json();ck(r.ok&&r.headers.get('X-CycloCoach-Local')==='R28W'&&p.status==='OK'&&/^cyclocoach-long-r28w-v1-[a-f0-9]{16}$/.test(p.cacheName)&&p.count>0&&navigator.serviceWorker.controller===controller,'CACHE');return p}finally{clearTimeout(timer)}}
async function installCache(signal){
 phase='CACHE';ck(navigator.onLine&&navigator.serviceWorker&&isSecureContext&&window.top===window.self,'RESEAU-OU-CONTEXTE');
 const existing=await navigator.serviceWorker.getRegistration(scope.href);ck(!existing||existing.scope===scope.href&&[existing.active,existing.installing,existing.waiting].every(w=>!w||w.scriptURL===script),'PORTEE');
 const reg=await navigator.serviceWorker.register(script,{scope:scope.href,type:'module',updateViaCache:'none'}),t=Date.now();
 while(navigator.serviceWorker.controller?.scriptURL!==script||reg.active?.state!=='activated'){ck(!signal.aborted&&Date.now()-t<60000,'DELAI-CACHE');await new Promise(r=>setTimeout(r,200))}
 await start()
}
async function start(){
 phase='CACHE';prepared=false;show('options',false);
 if(navigator.serviceWorker?.controller?.scriptURL!==script){code('CACHE-A-PREPARER');info.textContent='Prépare les ressources hors connexion en ligne, une seule fois.';action('Préparer les ressources hors connexion',installCache);return}
 const p=await cacheProof();prepared=true;code('RESSOURCES-OK');info.textContent=p.count+' ressources vérifiées. Active le mode avion, coupe le Wi-Fi et conserve cette page. Lance ensuite le contrôle.';show('options',true);action('Lancer le contrôle hors connexion',bench)
}
function report(value){$('reportText').value=result.textContent+'\n'+JSON.stringify(value,null,2);show('report',true)}
async function bench(signal){
 phase='BENCH';show('report',false);$('progress').textContent='';ck(prepared&&navigator.onLine===false,'ACTIVE-LE-MODE-AVION');await cacheProof();
 code('TEST-EN-COURS');info.textContent='Contrôle des GPX fictifs, sauvegardes et restaurations. Laisse la page ouverte ; ne ferme pas le navigateur.';show('options',false);
 const r=await runLongStaticBench({explicit:true,largeSpool:$('stress').checked,signal,progress:t=>{$('progress').textContent=t}});
 code('LONGUE-DISTANCE-OK');info.textContent='Contrôles fictifs terminés. Les timings sont ceux de ce navigateur, pas une preuve de navigation ou d’autonomie terrain.';$('progress').textContent='';report(r);show('options',true);action('Relancer le contrôle hors connexion',bench)
}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('reportText').value);$('copyStatus').textContent='Résultat copié.'}catch{$('reportText').focus();$('reportText').select();$('copyStatus').textContent='Sélection manuelle : copie le texte affiché.'}};
run(start);
