// Integrated observational screen. Uses the exact selected trace and the same index
// as its passive GPS observer. Does not issue a manoeuvre or modify the trace.
import {forward} from '../../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {buildTrace,createObserver} from '../navigation-observation-v1.mjs';
import {attachLiveTelemetry} from './live-telemetry.mjs';
import {createClock} from '../../../clock/paris-clock-v1.mjs';
const ok=Number.isFinite, safeModes=new Set(['SUR-TRACE','ARRIVEE-CANDIDATE']);
const statuses={
 'GPS-INDISPONIBLE':'GPS indisponible', 'GPS-DISCONTINU':'Position discontinue',
 'DEPART-NON-CORROBORE':'Départ non corroboré','POSITION-AMBIGUE':'Position ambiguë',
 'PROXIMITE-INCERTAINE':'Proximité incertaine','ECART-A-CONFIRMER':'Écart à confirmer',
 'HORS-TRACE-SANS-ASSOCIATION':'Hors tracé — route inconnue',
 'HORS-TRACE-SANS-RACCORDEMENT':'Hors tracé — aucun raccordement qualifié',
 'RACCORDEMENT-CANDIDAT':'Raccordement candidat — non guidé',
 'REPRISE-A-CONFIRMER':'Retour sur le tracé à confirmer',
 'SUR-TRACE':'Sur le tracé — observation','ARRIVEE-CANDIDATE':'Fin du tracé candidate'
};
const ck=(b,m)=>{if(!b)throw Error(m)};
export function observationDisplay(r){
 const qualified=safeModes.has(r?.mode)&&ok(r?.progressM)&&ok(r?.remainingM)&&r.progressM>=0&&r.remainingM>=0;
 return {status:statuses[r?.mode]??'GPS indisponible',progressM:qualified?r.progressM:null,remainingM:qualified?r.remainingM:null,navigationAuthorized:false};
}
export function attachRouteScreen(container,{trace,index,document=container?.ownerDocument,clock=createClock().now,follow=false}){
 ck(document&&container&&index?.graph?.routingAuthorized===false&&index.graph.routeGuidanceActive===false&&Array.isArray(index.edges),'ÉCRAN');
 // Clone once so calling code cannot silently replace the route during observation.
 const selected=structuredClone(trace), projected=buildTrace(selected);let observer=createObserver(selected,index);
 const routePoints=[projected.segments[0].a,...projected.segments.map(s=>s.b)];
 const section=document.createElement('section'),canvas=document.createElement('canvas'),status=document.createElement('p'),distance=document.createElement('p'),note=document.createElement('p'),legend=document.createElement('p'), map=document.createElement('div');
 canvas.width=720;canvas.height=440;canvas.style.width='100%';canvas.style.height='auto';
 canvas.setAttribute('aria-label','Tracé retenu, routes du graphe local et position GPS observée');
 note.textContent='Observation expérimentale du tracé — aucune instruction de direction.';
 legend.textContent='Bleu : parcours retenu • gris : routes du graphe local • point bleu : position GPS actuelle. Couverture non certifiée.';
 section.append(note,map,legend,status,distance);map.append(canvas);container.append(section);
 const telemetry=attachLiveTelemetry(section,{document});
 const back=document.createElement('canvas');back.width=canvas.width;back.height=canvas.height;
 const bg=back.getContext('2d'),ctx=canvas.getContext('2d');ck(bg&&ctx,'CANVAS');
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 for(const [x,y] of routePoints){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
 const margin=Math.max(100,Math.max(xmax-xmin,ymax-ymin)*.05);
 const scale=Math.min(canvas.width/(xmax-xmin+2*margin),canvas.height/(ymax-ymin+2*margin));
 const point=([x,y])=>[canvas.width/2+(x-(xmin+xmax)/2)*scale,canvas.height/2-(y-(ymin+ymax)/2)*scale];
 const intersects=e=>Math.max(e.a[0],e.b[0])>=xmin-margin&&Math.min(e.a[0],e.b[0])<=xmax+margin&&Math.max(e.a[1],e.b[1])>=ymin-margin&&Math.min(e.a[1],e.b[1])<=ymax+margin;
 function stroke(context,pts,color,width){context.beginPath();for(let i=0;i<pts.length;i++){const xy=point(pts[i]);i?context.lineTo(...xy):context.moveTo(...xy)}context.strokeStyle=color;context.lineWidth=width;context.stroke()}
 bg.fillStyle='#f0f3f5';bg.fillRect(0,0,back.width,back.height);
 // Static map drawn once, not rebuilt at GPS frequency; no public tiles or network.
 bg.beginPath();const seen=new Set();for(const e of index.edges){if(seen.has(e.physical)||!intersects(e))continue;seen.add(e.physical);bg.moveTo(...point(e.a));bg.lineTo(...point(e.b))}
 bg.strokeStyle='#a2aab3';bg.lineWidth=1;bg.stroke();
 stroke(bg,routePoints,'#1769c2',4);
 for(const [p,color] of [[routePoints[0],'#128246'],[routePoints.at(-1),'#8540a4']]){bg.beginPath();bg.arc(...point(p),5,0,Math.PI*2);bg.fillStyle=color;bg.fill()}
 let latest=null,lastT=null,followMode=follow===true;
 function paint(raw=null){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(back,0,0);
  if(!raw)return false;let [x,y]=point(raw.p),markerScale=scale;
  if(followMode){
   // Local north-up schematic, centred on the actual GPS fix, not snapped to a road.
   // Fixed 600 m view width; fetch no map tiles and draw only nearby indexed arcs.
   markerScale=canvas.width/600;const local=([px,py])=>[canvas.width/2+(px-raw.p[0])*markerScale,canvas.height/2-(py-raw.p[1])*markerScale];
   const halfX=300,halfY=canvas.height/(2*markerScale),boxes=(grid,step,visit)=>{
    for(let i=Math.floor((raw.p[0]-halfX)/step);i<=Math.floor((raw.p[0]+halfX)/step);i++)for(let j=Math.floor((raw.p[1]-halfY)/step);j<=Math.floor((raw.p[1]+halfY)/step);j++)for(const e of grid.get(i+','+j)??[])visit(e)
   };
   ctx.fillStyle='#f0f3f5';ctx.fillRect(0,0,canvas.width,canvas.height);
   const draw=(segments,color,width)=>{ctx.beginPath();for(const e of segments){ctx.moveTo(...local(e.a));ctx.lineTo(...local(e.b))}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()};
   const roads=new Map(),route=new Set();boxes(index.grid,25,e=>roads.set(e.physical,e));boxes(projected.grid,50,e=>route.add(e));draw(roads.values(),'#a2aab3',2);draw(route,'#1769c2',5);
   for(const [p,color] of [[routePoints[0],'#128246'],[routePoints.at(-1),'#8540a4']]){const pt=local(p);if(pt[0]>=0&&pt[0]<=canvas.width&&pt[1]>=0&&pt[1]<=canvas.height){ctx.beginPath();ctx.arc(...pt,5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}}
   [x,y]=local(raw.p);
  }
  if(x<0||x>canvas.width||y<0||y>canvas.height)return false;
  ctx.beginPath();ctx.arc(x,y,Math.max(4,raw.accuracy*markerScale),0,Math.PI*2);ctx.strokeStyle='#1769c2';ctx.stroke();ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle='#1769c2';ctx.fill();return true
 }
 const validClock=(t,now)=>ok(t)&&ok(now)&&t<=now+1000&&now-t<=4000;
 const km=m=>(m/1000).toFixed(2)+' km';
 function render(now=clock()){
  if(!latest||!validClock(latest.t,now)){latest=null;observer.resetFix();paint();status.textContent='GPS indisponible ou périmé';distance.textContent='Progression — | Reste —';return {...observationDisplay(null),mode:'GPS-INDISPONIBLE',positionAvailable:false}}
  const data=observationDisplay(latest.result),plotted=paint(latest.position);
  status.textContent=data.status+(plotted?'':' — position hors cadre');distance.textContent=data.progressM===null?'Progression — | Reste —':'Progression '+km(data.progressM)+' | Reste '+km(data.remainingM);
  return {...data,mode:latest.result.mode,positionAvailable:true}
 }
 function fix(raw,now=clock()){
  let p=null;if(raw&&validClock(raw.timestamp,now)&&ok(raw.accuracy)&&raw.accuracy>0&&raw.accuracy<=12&&(lastT===null||raw.timestamp>lastT)){try{p=forward(raw.lat,raw.lon)}catch{}}
  if(!p){latest=null;observer.resetFix();return render(now)}
  lastT=raw.timestamp;const result=observer.observe(raw,now);
  latest={t:raw.timestamp,result,position:{p,accuracy:raw.accuracy}};
  return render(now)
 }
 function refresh(channels={},now=clock()){telemetry.refresh(channels);return render(now)}
 function clear(){latest=null;lastT=null;observer=createObserver(selected,index);telemetry.clear();return render()}
 refresh();
 return Object.freeze({fix,refresh,clear,setFollow(v){followMode=v===true;return render()},remove(){clear();section.remove()},navigationAuthorized:false})
}
