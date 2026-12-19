const go=document.getElementById('go'),info=document.getElementById('info'),result=document.getElementById('result');
const scope=new URL('../history-offline-r26g/',location.href).href,script=new URL('sw.mjs',scope).href,url=new URL('index.html',scope).href;
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/history-offline-setup/index.html'&&isSecureContext&&window.top===window.self&&!!navigator.serviceWorker&&!navigator.serviceWorker.controller;
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function activated(reg){
 if(reg.active?.state==='activated')return Promise.resolve(reg.active);
 return new Promise((ok,no)=>{const timeout=setTimeout(()=>{clearInterval(tick);no(Error('DELAI'))},120000);const tick=setInterval(()=>{if(reg.active?.state==='activated'){clearInterval(tick);clearTimeout(timeout);ok(reg.active)}else if(!reg.active&&!reg.installing&&!reg.waiting){clearInterval(tick);clearTimeout(timeout);no(Error('INSTALLATION'))}},200)})
}
async function prepare(){
 action('Préparation et vérification…',null);
 try{
  if(!navigator.onLine)throw Error('RESEAU');
  const existing=await navigator.serviceWorker.getRegistration(url);
  if(existing&&(existing.scope!==scope||[existing.active,existing.installing,existing.waiting].some(w=>w&&w.scriptURL!==script)))throw Error('PORTEE');
  const reg=await navigator.serviceWorker.register(script,{scope,type:'module',updateViaCache:'none'});if(reg.scope!==scope)throw Error('PORTEE');
  const worker=await activated(reg);if(worker.scriptURL!==script)throw Error('CONTROLEUR');
  const count=await new Promise((ok,no)=>{const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();no(Error('DELAI'))},120000);ch.port1.onmessage=({data})=>{clearTimeout(timer);ch.port1.close();data?.status==='OK'&&Number.isSafeInteger(data.count)?ok(data.count):no(Error('CACHE'))};worker.postMessage({type:'repair-r26g'},[ch.port2])});
  result.textContent='R26G · CACHE-OK · NON-ACTIVE';info.textContent=count+' ressources vérifiées. Ouvre la page du bilan, puis coupe Internet et recharge cette page.';action('Ouvrir la page du bilan',()=>location.assign(url));
 }catch{result.textContent='R26G · REVIEW-PREPARATION · NON-ACTIVE';info.textContent='Préparation incomplète. Vérifie Internet puis réessaie sans effacer les caches ou les archives.';action('Réessayer la préparation',prepare)}
}
if(allowed)action('Préparer le bilan hors connexion',prepare);else{info.textContent='Adresse ou environnement non autorisé.';action('Indisponible',null)}
