// SVG-free local canvas chart; gaps are never joined. All displayed values
// describe the GPX, not independently measured live road elevation.
const finite=Number.isFinite;
export function attachAltitudePanel(container,profile,document=container.ownerDocument){
 const panel=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p'),canvas=document.createElement('canvas'),info=document.createElement('p');
 panel.className='altitude-panel';panel.dataset.mode='map';panel.setAttribute('aria-label','Profil altimétrique descriptif');
 title.textContent='Profil du parcours';detail.className='altitude-detail';canvas.width=640;canvas.height=144;canvas.setAttribute('aria-label','Profil déclaré du GPX, lacunes et position projetée');canvas.hidden=profile.status!=='PREPARED';info.className='altitude-info';info.textContent='Pente qualifiée : — · Cible : —';
 const reason=profile.status==='NO-SOURCE'?'Aucune altitude dans cette source de parcours.':profile.status==='NO-ALTITUDE'?'Altitudes exploitables absentes du GPX.':profile.status==='CONFLICT'?'Altitudes contradictoires : profil non utilisé.':'Profil non disponible : données ou budget insuffisants.';
 panel.append(title,detail,canvas,info);container.append(panel);
 const back=document.createElement('canvas');back.width=canvas.width;back.height=canvas.height;const bg=back.getContext('2d'),ctx=canvas.getContext('2d');let activeClimb=undefined,scale=null;
 const km=m=>(m/1000).toFixed(2).replace('.',',')+' km';
 function prepare(climb){
  activeClimb=climb;scale=null;if(!bg||!ctx||profile.status!=='PREPARED')return;
  const segments=climb?climb.profile.slice(1).map((b,i)=>({start:climb.profile[i].m,end:b.m,a:climb.profile[i].ele,b:b.ele})):profile.portions;
  const start=climb?.startM??0,end=climb?.endM??profile.totalM;
  let lo=Infinity,hi=-Infinity;for(const s of segments){if(finite(s.a)&&finite(s.b)){lo=Math.min(lo,s.a,s.b);hi=Math.max(hi,s.a,s.b)}}
  bg.clearRect(0,0,640,144);bg.fillStyle='#f0f7f3';bg.fillRect(0,0,640,144);if(!finite(lo)||!(end>start))return;
  const x=m=>12+616*(m-start)/(end-start),y=e=>119-96*(e-lo)/Math.max(10,hi-lo);scale={x,y,start,end};
  // Separate subpaths: do not visually bridge unknown segments.
  bg.beginPath();for(const s of segments){if(!finite(s.a)||!finite(s.b))continue;bg.moveTo(x(s.start),y(s.a));bg.lineTo(x(s.end),y(s.b))}
  bg.strokeStyle='#087951';bg.lineWidth=2.8;bg.stroke();
  bg.fillStyle='#386053';bg.font='19px system-ui';bg.fillText(Math.round(lo)+'–'+Math.round(hi)+' m · GPX',12,20);
 }
 function update(state=null){
  const c=state?.mode==='ascent'&&state.climb?state.climb:null;
  panel.dataset.mode=c?'ascent':'map';title.textContent=c?'Ascension · observation':'Profil du parcours';
  if(profile.status!=='PREPARED'){detail.textContent=reason;canvas.hidden=true;return}
  canvas.hidden=false;detail.textContent=c?'Reste projeté : '+km(state.remainingM):'Altitude GPX : '+Math.round(profile.coverage*100)+' % · '+profile.climbs.length+' montée(s) candidate(s)';
  if(activeClimb!==c)prepare(c);
  if(!ctx||!scale)return;ctx.clearRect(0,0,640,144);ctx.drawImage(back,0,0);
  if(finite(state?.positionM)&&finite(state?.altitudeM)&&state.positionM>=scale.start&&state.positionM<=scale.end){ctx.beginPath();ctx.arc(scale.x(state.positionM),scale.y(state.altitudeM),6,0,Math.PI*2);ctx.fillStyle='#1769c2';ctx.fill();canvas.dataset.marker='visible'}else canvas.dataset.marker='hidden';
 }
 update();return {update,remove(){panel.remove()}};
}
