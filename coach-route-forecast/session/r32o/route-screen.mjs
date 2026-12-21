// Integrated observational screen. Uses the exact selected trace and the same index
// as its passive GPS observer. Does not issue a manoeuvre or modify the trace.
import {forward} from '../../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {buildTrace,createObserver} from '../r32n/navigation-observation.mjs';
import {attachLiveTelemetry} from '../r32/live-telemetry.mjs';
import {createCourse,createViewport,queryGrid,VIEW_WIDTHS,INITIAL_WIDTH} from '../r32l/camera.mjs';
import {createClock} from '../../../clock/paris-clock-v1.mjs';
import {prepareJunctions,createNavigationAudit} from '../r32n/junction-audit.mjs';
import {prepareAltitudeProfile,createAscentObservation} from './altitude-profile.mjs';
import {attachAltitudePanel} from './altitude-panel.mjs';
const ok=Number.isFinite, safeModes=new Set(['SUR-TRACE','ARRIVEE-CANDIDATE']);
const statuses={
 'GPS-INDISPONIBLE':'GPS indisponible', 'GPS-DISCONTINU':'Position discontinue',
 'DEPART-NON-CORROBORE':'Départ non corroboré','POSITION-AMBIGUE':'Position ambiguë',
 'PROXIMITE-INCERTAINE':'Proximité incertaine','ECART-A-CONFIRMER':'Écart à confirmer',
 'HORS-TRACE-SANS-ASSOCIATION':'Hors tracé — route inconnue',
 'HORS-TRACE-SANS-RACCORDEMENT':'Hors tracé — aucun raccordement qualifié',
 'RACCORDEMENT-CANDIDAT':'Raccordement géométrique — non qualifié',
 'REPRISE-A-CONFIRMER':'Retour sur le tracé à confirmer',
 'SUR-TRACE':'Sur le tracé — observation','ARRIVEE-CANDIDATE':'Fin du tracé candidate'
};
const ck=(b,m)=>{if(!b)throw Error(m)};
export function observationDisplay(r){
 const qualified=safeModes.has(r?.mode)&&ok(r?.progressM)&&ok(r?.remainingM)&&r.progressM>=0&&r.remainingM>=0;
 return {status:statuses[r?.mode]??'GPS indisponible',progressM:qualified?r.progressM:null,remainingM:qualified?r.remainingM:null,navigationAuthorized:false};
}
export function attachRouteScreen(container,{trace,index,source='unknown',document=container?.ownerDocument,clock=createClock().now,follow=false}){
 ck(document&&container&&index?.graph?.routingAuthorized===false&&index.graph.routeGuidanceActive===false&&Array.isArray(index.edges),'ÉCRAN');
 // Clone once so calling code cannot silently replace the route during observation.
 const selected=structuredClone(trace), projected=buildTrace(selected);let observer=createObserver(selected,index);
 const junctionPlan=prepareJunctions(projected,index);let audit=null,auditing=false;const altitudeProfile=prepareAltitudeProfile(selected,projected,source);let altitudeAudit=null,altitudeState=null;
 const routePoints=[projected.segments[0].a,...projected.segments.map(s=>s.b)];
 const section=document.createElement('section'),canvas=document.createElement('canvas'),status=document.createElement('p'),distance=document.createElement('p'),note=document.createElement('p'),legend=document.createElement('p'), map=document.createElement('div');
 canvas.width=720;canvas.height=440;canvas.style.width='100%';canvas.style.height='auto';
 canvas.setAttribute('aria-label','Tracé retenu, routes du graphe local et position GPS observée');
 note.textContent='Observation expérimentale du tracé — aucune instruction de direction.';
 legend.textContent='Bleu : parcours • gris : routes locales • flèche : cap GPS actuel, point : cap inconnu. Couverture non certifiée.';
 const courseText=document.createElement('p'),controls=document.createElement('div'),viewText=document.createElement('p'),controlStatus=document.createElement('p');
 courseText.className='map-course';controls.className='map-controls';controls.setAttribute('aria-label','Commandes cartographiques à l’arrêt');viewText.className='map-view';controlStatus.className='map-control-status';controlStatus.setAttribute('role','status');controlStatus.hidden=true;
 const button=label=>{const b=document.createElement('button');b.type='button';b.textContent=label;controls.append(b);return b};
 const zoomIn=button('Zoom +'),zoomOut=button('Zoom −'),recenter=button('Recentrer'),overview=button('Vue d’ensemble'),fullscreen=button('Plein écran');
 const altitudePanel=attachAltitudePanel(map,altitudeProfile,document);map.append(canvas,courseText,viewText,controls,controlStatus);section.append(note,map,legend,status,distance);container.append(section);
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
 const course=createCourse();let latest=null,lastT=null,followMode=follow===true,viewWidth=INITIAL_WIDTH,locked=false,removed=false,mapBudget=false,zoomChanges=0,recentres=0,overviewChanges=0,fullscreenAccepted=0,fullscreenRefused=0,fullscreenObserved=false,viewBudgetFixes=0;
 function controlsState(){viewText.textContent=followMode?'Largeur de vue : '+viewWidth+' m':'Vue d’ensemble du tracé';zoomIn.disabled=locked||!followMode||viewWidth===VIEW_WIDTHS[0];zoomOut.disabled=locked||!followMode||viewWidth===VIEW_WIDTHS.at(-1);recenter.disabled=locked;overview.disabled=locked;fullscreen.disabled=locked||typeof document.documentElement?.requestFullscreen!=='function';fullscreen.textContent=document.fullscreenElement===document.documentElement?'Quitter plein écran':'Plein écran';controls.hidden=locked;if(locked)controlStatus.hidden=true;else if(typeof document.documentElement?.requestFullscreen!=='function'){controlStatus.hidden=false;controlStatus.textContent='Plein écran indisponible sur ce navigateur.'}}
 function zoom(step){if(locked||!followMode)return;const next=VIEW_WIDTHS[VIEW_WIDTHS.indexOf(viewWidth)+step];if(next){viewWidth=next;zoomChanges++;render()}}
 zoomIn.onclick=()=>zoom(-1);zoomOut.onclick=()=>zoom(1);recenter.onclick=()=>{if(!locked){followMode=true;recentres++;render()}};overview.onclick=()=>{if(!locked){followMode=false;overviewChanges++;render()}};
 const onFullscreen=()=>{if(document.fullscreenElement===document.documentElement)fullscreenObserved=true;controlsState()};document.addEventListener?.('fullscreenchange',onFullscreen);
 fullscreen.onclick=async()=>{if(locked||removed)return;try{if(document.fullscreenElement===document.documentElement){await document.exitFullscreen();}else{await document.documentElement.requestFullscreen();if(document.fullscreenElement!==document.documentElement)throw Error('FULLSCREEN');fullscreenAccepted++;}controlStatus.hidden=true;}catch{fullscreenRefused++;controlStatus.textContent='Plein écran refusé ; la carte reste disponible.';controlStatus.hidden=false}onFullscreen()};
 function paint(raw=null,heading=null){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(back,0,0);mapBudget=false;controlsState();
  courseText.textContent='Cap GPS non confirmé — nord de la carte en haut';
  if(!raw)return false;let [x,y]=point(raw.p),markerScale=scale,relativeArrow=null;
  if(followMode){
   const viewport=createViewport({width:canvas.width,height:canvas.height,viewWidth,course:heading,center:raw.p});markerScale=viewport.scale;relativeArrow=viewport.relativeArrow;
   const local=viewport.project;const roads=queryGrid(index.grid,25,raw.p,viewport.radius,e=>e.physical),route=queryGrid(projected.grid,50,raw.p,viewport.radius,e=>e);
   ctx.fillStyle='#f0f3f5';ctx.fillRect(0,0,canvas.width,canvas.height);
   if(roads===null||route===null){mapBudget=true;courseText.textContent='Fond local indisponible — limite d’affichage';return false}
   const draw=(segments,color,width)=>{ctx.beginPath();for(const e of segments){ctx.moveTo(...local(e.a));ctx.lineTo(...local(e.b))}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()};
   draw(roads,'#a2aab3',2);draw(route,'#1769c2',5);
   for(const [p,color] of [[routePoints[0],'#128246'],[routePoints.at(-1),'#8540a4']]){const pt=local(p);if(pt[0]>=0&&pt[0]<=canvas.width&&pt[1]>=0&&pt[1]<=canvas.height){ctx.beginPath();ctx.arc(...pt,5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}}
   [x,y]=viewport.anchor;
   if(viewport.courseSource)courseText.textContent=viewport.courseSource==='native'?'Cap GPS natif — cap en haut':'Cap GPS estimé par déplacements — cap en haut';
  }else if(heading){relativeArrow=heading.mapBearing+heading.relativeArrow;courseText.textContent='Vue d’ensemble — nord carte, '+(heading.source==='native'?'cap natif':'cap estimé')+' du GPS'}
  if(x<0||x>canvas.width||y<0||y>canvas.height)return false;
  ctx.beginPath();ctx.arc(x,y,Math.max(4,raw.accuracy*markerScale),0,Math.PI*2);ctx.strokeStyle='#1769c2';ctx.stroke();
  if(relativeArrow===null){ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle='#1769c2';ctx.fill()}
  else{const a=relativeArrow*Math.PI/180,pt=(dx,dy)=>[x+dx*Math.cos(a)-dy*Math.sin(a),y+dx*Math.sin(a)+dy*Math.cos(a)];ctx.beginPath();ctx.moveTo(...pt(0,-17));ctx.lineTo(...pt(11,12));ctx.lineTo(...pt(0,7));ctx.lineTo(...pt(-11,12));ctx.lineTo(...pt(0,-17));ctx.fillStyle='#1769c2';ctx.fill()}
  return true
 }
 const validClock=(t,now)=>ok(t)&&ok(now)&&t<=now+1000&&now-t<=4000;
 const km=m=>(m/1000).toFixed(2)+' km';
 function render(now=clock()){
  if(!latest||!validClock(latest.t,now)){latest=null;course.invalidate();observer.resetFix();if(auditing){audit?.invalidate(now);altitudeState=altitudeAudit?.invalidate(now)}else altitudeState=null;altitudePanel.update(altitudeState);paint();status.textContent='GPS indisponible ou périmé';distance.textContent='Progression — | Reste —';return {...observationDisplay(null),mode:'GPS-INDISPONIBLE',positionAvailable:false}}
  const data=observationDisplay(latest.result),plotted=paint(latest.position,course.current(now));
  status.textContent=data.status+(plotted?'':mapBudget?' — fond indisponible':' — position hors cadre');distance.textContent=data.progressM===null?'Progression — | Reste —':'Progression '+km(data.progressM)+' | Reste '+km(data.remainingM);
  return {...data,mode:latest.result.mode,positionAvailable:true}
 }
 function fix(raw,now=clock()){
  let p=null;if(raw&&validClock(raw.timestamp,now)&&ok(raw.accuracy)&&raw.accuracy>0&&raw.accuracy<=12&&(lastT===null||raw.timestamp>lastT)){try{p=forward(raw.lat,raw.lon)}catch{}}
  if(!p){latest=null;course.invalidate();observer.resetFix();return render(now)}
  lastT=raw.timestamp;const result=observer.observe(raw,now);course.update(raw,now);if(auditing){audit.observe(result,now,raw.accuracy);altitudeState=altitudeAudit.observe(result,now,raw.accuracy);altitudePanel.update(altitudeState)}
  latest={t:raw.timestamp,result,position:{p,accuracy:raw.accuracy}};
  const displayed=render(now);if(mapBudget)viewBudgetFixes++;return displayed
 }
 function refresh(channels={},now=clock()){telemetry.refresh(channels);return render(now)}
 function clear(){if(auditing){audit?.invalidate(clock());altitudeState=altitudeAudit?.invalidate(clock())}else altitudeState=null;altitudePanel.update(altitudeState);latest=null;lastT=null;course.invalidate();observer=createObserver(selected,index);telemetry.clear();return render()}
 refresh();
 return Object.freeze({fix,refresh,clear,beginObservation(start=clock()){audit=createNavigationAudit(junctionPlan,start);altitudeAudit=createAscentObservation(altitudeProfile,start);altitudeState=null;altitudePanel.update();auditing=true;course.resetStats();viewBudgetFixes=0;followMode=true;locked=true;controlsState();return render()},endObservation(){auditing=false;audit?.end();altitudeAudit?.end();altitudeState=null;altitudePanel.update();locked=false;controlsState()},navigationDiagnostic(){return audit?.summary()??null},altitudeDiagnostic(){return altitudeAudit?.summary()??null},navigationPlan(){return {status:junctionPlan.status,candidates:junctionPlan.candidates.length}},diagnostic(){return {...course.summary(),zoomChanges,recentres,overviewChanges,fullscreenAccepted,fullscreenRefused,fullscreenObserved,viewBudgetFixes,viewWidth}},setFollow(v){if(!locked)followMode=v===true;return render()},remove(){removed=true;document.removeEventListener?.('fullscreenchange',onFullscreen);clear();section.remove()},navigationAuthorized:false})
}
