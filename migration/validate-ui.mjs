const go=document.getElementById('go'),file=document.getElementById('file'),result=document.getElementById('result'),after=document.getElementById('after');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&isSecureContext&&window.top===window.self;
let worker=null,timer;
function choose(){go.textContent='Choisir une sauvegarde';go.disabled=!allowed;go.onclick=()=>file.click()}
function done(r){
 clearTimeout(timer);worker?.terminate();worker=null;file.value='';
 result.textContent=r.status==='VALIDATED'?'R22B · VALIDATION-OK · AUCUNE-ECRITURE':'R22B · '+r.status+' · AUCUNE-ECRITURE';
 after.textContent=r.status==='VALIDATED'?'Activités vérifiées : '+r.activities+'. FIT indépendants : '+r.independentFITs+'. Aucune restauration réalisée.':'Le contrôle est arrêté. Conserve le fichier d’origine.';
 go.textContent='Copier le résultat';go.disabled=false;go.onclick=async()=>{try{await navigator.clipboard.writeText(result.textContent);go.disabled=true;go.textContent='Résultat copié'}catch{after.textContent='Copie la ligne du résultat par appui long.'}};
}
choose();if(!allowed)result.textContent='Adresse non autorisée.';
file.onchange=()=>{
 const f=file.files?.[0];if(!allowed||!f||worker)return;
 if(f.size>1024**3||f.size<13){done({status:'SIZE'});return}
 try{
  worker=new Worker('./validate-worker.mjs',{type:'module'});
  worker.onmessage=({data})=>{
   if(data.type==='progress')result.textContent=(data.phase==='bytes'?'Vérification des originaux':'Relecture des activités')+' '+data.n+'/'+data.total;
   if(data.type==='result')done(data);
  };
  worker.onerror=()=>done({status:'REVIEW'});
  timer=setTimeout(()=>done({status:'TIMEOUT'}),300000);
  go.textContent='Interrompre';go.onclick=()=>done({status:'INTERRUPTED'});result.textContent='Vérification en cours…';
  worker.postMessage({type:'validate',file:f});
 }catch{done({status:'REVIEW'})}
};
