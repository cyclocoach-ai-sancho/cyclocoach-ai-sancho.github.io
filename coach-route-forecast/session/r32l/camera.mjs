// R32L: actual course only, adapted from the frozen R12V/W/Z and R13L modules.
// A route bearing or phone compass never substitutes for a GPS course.
import {createCourseFallback} from './legacy/banc-r13l-cap-secours/fallback.mjs';
import {makeCamera} from './legacy/banc-r12z-camera/camera.mjs';
import {normalize} from './legacy/banc-r12v-orientation/orientation.mjs';
export const VIEW_WIDTHS=Object.freeze([300,600,1200]);
export const INITIAL_WIDTH=600;
const finite=Number.isFinite,delta=(a,b)=>normalize(a-b+180)-180;
// Lambert-93 is conformal, with grid convergence N*(longitude-3°).
// Native/estimated true bearings need this correction before rotating projected vectors.
export function gridBearing(trueBearing,lon){
 if(!finite(trueBearing)||trueBearing<0||trueBearing>=360||!finite(lon)||lon< -7||lon>11)return null;
 return normalize(trueBearing-.725607765053267*(lon-3));
}
export function createCourse(){
 let engine=createCourseFallback(),mapBearing=null,last=null,latest=null;
 const stats={nativeFixes:0,estimatedFixes:0,unconfirmedFixes:0};
 function invalidate(){engine=createCourseFallback();mapBearing=null;latest=last=null;return null}
 function update(raw,now){
  if(!raw||!finite(raw.timestamp)||!finite(now)||now<raw.timestamp||now-raw.timestamp>=4000||!finite(raw.accuracy)||raw.accuracy<=0||raw.accuracy>12||!finite(raw.lat)||!finite(raw.lon)||last!==null&&raw.timestamp<=last){stats.unconfirmedFixes++;return invalidate()}
  if(last!==null&&raw.timestamp-last>=4000)invalidate();last=raw.timestamp;
  const r=engine.update({timestamp:raw.timestamp,coords:{latitude:raw.lat,longitude:raw.lon,accuracy:raw.accuracy,speed:raw.speed??null,heading:raw.heading??null}},now);
  const grid=r.current&&(r.source==='native'||r.source==='estimated')?gridBearing(r.cap,raw.lon):null;
  if(grid===null){stats.unconfirmedFixes++;mapBearing=null;latest=null;return null}
  stats[r.source==='native'?'nativeFixes':'estimatedFixes']++;
  // Hysteresis in the map only. Arrow retains the true relative course, not the held map angle.
  if(mapBearing===null||Math.abs(delta(grid,mapBearing))>=6)mapBearing=grid;
  latest={source:r.source,mapBearing,relativeArrow:delta(grid,mapBearing),t:raw.timestamp};return {...latest};
 }
 function current(now){if(!latest||!finite(now)||now<latest.t||now-latest.t>=4000){if(last!==null&&(!finite(now)||now<last||now-last>=4000))invalidate();return null}return {...latest}}
 return {update,current,invalidate,resetStats(){Object.assign(stats,{nativeFixes:0,estimatedFixes:0,unconfirmedFixes:0})},summary:()=>({...stats,rawCourseRetained:false,terrainValidated:false})};
}
export function createViewport({width,height,viewWidth=INITIAL_WIDTH,course=null,center}){
 if(![width,height].every(x=>finite(x)&&x>0&&x<=4096)||!VIEW_WIDTHS.includes(viewWidth)||!Array.isArray(center)||center.length!==2||!center.every(finite))throw Error('VIEWPORT');
 const scale=width/viewWidth;
 const valid=course&&['native','estimated'].includes(course.source)&&finite(course.mapBearing)&&course.mapBearing>=0&&course.mapBearing<360&&finite(course.relativeArrow)&&Math.abs(course.relativeArrow)<=6;
 const camera=valid?makeCamera({cap:course.mapBearing,width,height,pixelsPerMetre:scale}):null;
 const anchor=camera?[camera.anchor.x,camera.anchor.y]:[width/2,height/2];
 const radius=Math.max(...[[0,0],[width,0],[0,height],[width,height]].map(([x,y])=>Math.hypot(x-anchor[0],y-anchor[1])))/scale;
 function project([x,y]){if(!finite(x)||!finite(y))throw Error('POINT');if(camera){const p=camera.project(x-center[0],y-center[1]);return [p.x,p.y]}return [anchor[0]+(x-center[0])*scale,anchor[1]-(y-center[1])*scale]}
 return {project,anchor,radius,scale,courseSource:camera?course.source:null,relativeArrow:camera?course.relativeArrow:null,orientation:camera?'CAP':'NORD-CARTE'};
}
// Limit candidate access even when the map has many edges. No truncated map may look complete.
export function queryGrid(grid,step,center,radius,key,{maxCells=10000,maxItems=20000}={}){
 const loX=Math.floor((center[0]-radius)/step),hiX=Math.floor((center[0]+radius)/step),loY=Math.floor((center[1]-radius)/step),hiY=Math.floor((center[1]+radius)/step);
 if((hiX-loX+1)*(hiY-loY+1)>maxCells)return null;
 const found=new Map();let visited=0;
 for(let x=loX;x<=hiX;x++)for(let y=loY;y<=hiY;y++)for(const item of grid.get(x+','+y)??[]){if(++visited>maxItems)return null;found.set(key(item),item)}
 return [...found.values()];
}
