const $=id=>document.getElementById(id),go=$('go'),info=$('info'),result=$('result'),rides=$('rides'),zoom=$('zoom'),cursor=$('cursor'),chart=$('chart');
const allowed=location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/climb-hub/index.html'&&isSecureContext&&window.top===window.self&&!navigator.serviceWorker?.controller;
const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}),fmt=(x,u='')=>x==null?'—':n.format(x)+(u?' '+u:''),dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'long',timeStyle:'short'});
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a},metric=(label,v)=>{const d=el('div','');d.append(el('strong',fmt(v)),el('span',label));return d};
let w=null,t=null,data=null,pending=0,lastStage='DEMARRAGE';
function action(label,fn){go.textContent=label;go.disabled=!fn;go.onclick=fn??null}
function copy(){action('Copier le résultat',async()=>{try{await navigator.clipboard.writeText(result.textContent);action('Résultat copié',null)}catch{info.textContent='Copie la ligne par appui long.'}})}
function stop(code,msg){clearTimeout(t);w?.terminate();w=null;$('view').hidden=true;rides.disabled=zoom.disabled=cursor.disabled=true;result.textContent='R24F · '+code+' · NON-ACTIVE';info.textContent=msg;copy()}
function busy(){result.textContent='';rides.disabled=zoom.disabled=cursor.disabled=true;$('choose').hidden=true;action('Interrompre',()=>stop('INTERROMPU','Lecture interrompue ; aucune écriture.'));clearTimeout(t);t=setTimeout(()=>stop('TIMEOUT','Conserve les copies.'),300000)}
function success(){clearTimeout(t);result.textContent='R24F · MONTAGNE-OK · NON-ACTIVE';info.textContent='Catalogue, profil et passages concordants.';copy()}
function summary(v){if(v?.schema!=='R24F-hub-v1'||v.activationAuthorized!==false||v.roadGradeVerified!==false)throw Error();$('counts').replaceChildren(metric('Sorties route',v.roadCount),metric('Passages candidats',v.passages),metric('Groupes géographiques',v.groups),metric('Groupes répétés',v.repeated),metric('Comparables au dernier passage',v.comparable),metric('Classes descriptives',v.classified));$('quality').textContent=v.unlocated+' sans trace qualifiable · '+v.ambiguous+' ambigus · '+v.eligibleDemand+' groupes admissibles à l’indice expérimental. La difficulté personnelle reste non évaluée.';$('view').hidden=false}
const colors={'descente':'#3077aa','faible':'#64748b','2–5 %':'#16815e','5–8 %':'#b96b09','8 % et +':'#b52e35'};
function extent(){const p=zoom.value==='all'?null:data.passages[Number(zoom.value)];return p?[p.from,p.to]:[0,data.extent]}
function draw(){
 if(!data||$('choose').hidden)return;
 const [lo,hi]=extent(),ds=data.segments.filter(s=>s.to>lo&&s.from<hi),width=chart.clientWidth||300,height=230,dpr=Math.min(devicePixelRatio||1,2);
 chart.width=Math.round(width*dpr);chart.height=Math.round(height*dpr);const c=chart.getContext('2d');c.scale(dpr,dpr);c.font='11px system-ui';c.fillStyle='#405f56';
 if(!ds.length||hi<=lo){c.fillText('Profil indisponible sur cette sortie.',12,26);$('point').textContent='Altitude indisponible.';return}
 let min=Infinity,max=-Infinity;for(const s of ds){min=Math.min(min,s.altFrom,s.altTo);max=Math.max(max,s.altFrom,s.altTo)}const low=Math.floor(min/10)*10,high=Math.max(low+10,Math.ceil(max/10)*10),L=48,R=width-12,T=16,B=height-32;
 const x=d=>L+(d-lo)/(hi-lo)*(R-L),y=h=>B-(h-low)/(high-low)*(B-T);
 for(let i=0;i<4;i++){const a=low+(high-low)*i/3;c.strokeStyle='#d5e1df';c.beginPath();c.moveTo(L,y(a));c.lineTo(R,y(a));c.stroke();c.fillStyle='#405f56';c.fillText(fmt(Math.round(a),'m'),2,y(a)+4)}
 for(let i=0;i<3;i++){const d=lo+(hi-lo)*i/2;c.textAlign=i===2?'right':i===1?'center':'left';c.fillText(fmt(d/1000,'km'),x(d),B+20)}c.textAlign='left';
 c.save();c.beginPath();c.rect(L,T,R-L,B-T);c.clip();c.lineWidth=2.5;
 for(const s of ds){c.strokeStyle=colors[s.band];c.beginPath();c.moveTo(x(s.from),y(s.altFrom));c.lineTo(x(s.to),y(s.altTo));c.stroke()}
 const d=Number(cursor.value),at=ds.find(s=>d>=s.from&&d<=s.to);c.strokeStyle='#18362e';c.lineWidth=1;c.beginPath();c.moveTo(x(d),T);c.lineTo(x(d),B);c.stroke();c.restore();
 $('point').textContent='km '+fmt(d/1000)+' · '+(at?'Bloc ≈ '+fmt(at.grade,'%')+' · altitudes aux limites '+fmt(at.altFrom,'m')+' → '+fmt(at.altTo,'m'):'Pas de bloc qualifié à cette distance.');
}
function setZoom(){const [lo,hi]=extent();cursor.min=String(lo);cursor.max=String(hi);cursor.step='any';cursor.value=String(lo);cursor.disabled=hi<=lo;draw()}
function render(v){
 if(v?.schema!=='R24F-profile-v1'||v.activationAuthorized!==false||v.roadGradeVerified!==false)throw Error();data=v;
 $('coverage').textContent=(v.axisValid?v.altitudeSource:'Axe distance incohérent — profil indisponible')+' · '+v.mode+' · '+fmt(v.geometrySeconds/60,'min de géométrie acceptée');
 zoom.replaceChildren(el('option','Vue d’ensemble'),...v.passages.map((p,i)=>{const o=el('option','Montée '+(i+1)+' · km '+fmt(p.from/1000)+'–'+fmt(p.to/1000));o.value=String(i);return o}));zoom.options[0].value='all';
 $('passages').replaceChildren(...v.passages.map((p,i)=>{const a=el('article','');a.append(el('h3','Montée '+(i+1)),el('p',fmt(p.meters,'m')+' · '+fmt(p.netRise,'m nets')+' · ≈ '+fmt(p.grade,'%')),el('p',p.parts.map(s=>s.name+' : '+fmt(s.vam,'m/h')).join(' · ')));return a}));if(!v.passages.length)$('passages').append(el('p','Aucune montée candidate.'));
 $('choose').hidden=false;rides.disabled=false;zoom.disabled=!v.passages.length;setZoom();success();
}
function load(){busy();try{w=new Worker('./worker.mjs',{type:'module'});w.onmessage=({data:r})=>{try{
 if(r.progress){lastStage=r.stage;info.textContent=r.progress;return}
 if(r.type==='overview'){summary(r.view);rides.replaceChildren(...r.rides.map((x,i)=>{const o=el('option',dt.format(x.startMs)+' · '+fmt(x.distanceCm===null?null:x.distanceCm/100000,'km'));o.value=String(i);return o}));return}
 if(r.type==='detail'&&r.index===pending){render(r.view);return}
 if(r.type==='empty'){success();info.textContent='Aucune sortie route dans les copies.';return}
 if(r.type==='error'){stop('REVIEW-'+r.stage,'Conserve les copies.');return}throw Error();
 }catch{stop('REVIEW-AFFICHAGE','Conserve les copies.')}};w.onerror=()=>stop('REVIEW-WORKER-'+lastStage,'Lecture indisponible.');w.onmessageerror=()=>stop('REVIEW-TRANSFERT','Lecture indisponible.');w.postMessage({type:'read'})}catch{stop('REVIEW-DEMARRAGE','Lecture indisponible.')}}
rides.onchange=()=>{if(!w)return;pending=Number(rides.value);busy();w.postMessage({type:'detail',index:pending})};zoom.onchange=setZoom;cursor.oninput=draw;window.addEventListener('resize',draw);window.addEventListener('pagehide',()=>{clearTimeout(t);w?.terminate();w=null});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(allowed)action('Ouvrir mon espace montées',load);else{info.textContent='Adresse non autorisée ou cache actif.';action('Indisponible',null)}
