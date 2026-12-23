// R37A — offline research. No target, no provider connection, no product change.
const valid = Number.isFinite;
const mean = a => a.length ? a.reduce((s,x)=>s+x,0)/a.length : null;
const max = a => a.length ? a.reduce((s,x)=>Math.max(s,x),-Infinity) : null;
const sum = a => a.reduce((s,x)=>s+x,0);
const values=(rs,k)=>rs.map(r=>r[k]).filter(valid);
const median=a=>{const b=[...a].sort((x,y)=>x-y);return b.length ? (b[(b.length-1)>>1]+b[b.length>>1])/2:null;};
export const movementThresholds=Object.freeze([0.3,0.5,0.8,1,1.5]); // m/s
export const ascentDeadbands=Object.freeze([0,1,2,3,5,8]); // metres
export function timerIntervals(events){
  if(!Array.isArray(events)||!events.length) return null;
  const intervals=[];let start=null,prev=-Infinity;
  for(const e of events){
    if(!valid(e.time)||e.time<prev) return null;prev=e.time;
    if(e.type===0){if(start!==null)return null;start=e.time;}
    else if(e.type===1||e.type===4||e.type===8||e.type===9){if(start===null)return null;intervals.push([start,e.time]);start=null;}
    else return null;
  }
  return start===null&&intervals.length?intervals:null;
}
function geodesic(a,b){
  if(![a.lat,a.lon,b.lat,b.lon].every(valid)||Math.abs(a.lat)>90||Math.abs(b.lat)>90||Math.abs(a.lon)>180||Math.abs(b.lon)>180)return null;
  const rad=Math.PI/180,dy=(b.lat-a.lat)*rad,dx=(b.lon-a.lon)*rad;
  const h=Math.sin(dy/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dx/2)**2;
  return 6371008.8*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
function deadbandAscent(points,threshold){
  let anchor=null,top=null,direction=0,total=0;
  for(const x of points){
    if(!valid(x)){if(direction===1)total+=top-anchor;anchor=top=null;direction=0;continue;}
    if(anchor===null){anchor=top=x;continue;}
    if(direction===0){if(x>anchor&&x-anchor>=threshold){top=x;direction=1;}else if(x<anchor&&anchor-x>=threshold){top=x;direction=-1;}}
    else if(direction===1){if(x>top)top=x;else if(x<top&&top-x>=threshold){total+=top-anchor;anchor=top;top=x;direction=-1;}}
    else {if(x<top)top=x;else if(x>top&&x-top>=threshold){anchor=top;top=x;direction=1;}}
  }
  if(direction===1)total+=top-anchor;
  return total;
}
// Caller provides validated records and timer events; summary fields are NEVER input.
export function replay(records,events=[]){
  if(!Array.isArray(records)||!records.length)throw Error('no records');
  const rs=records;for(let i=0;i<rs.length;i++)if(!valid(rs[i].time)||(i&&rs[i].time<=rs[i-1].time))throw Error('non-increasing record time');
  const timer=timerIntervals(events), timerTotal=timer?sum(timer.map(([a,b])=>b-a)):null;
  const elapsed=rs.at(-1).time-rs[0].time;
  const dist=values(rs,'distance'),speeds=values(rs,'speed').filter(x=>x>=0),hrs=values(rs,'hr').filter(x=>x>0),cad=values(rs,'cadence').filter(x=>x>=0);
  const completeDistance=dist.length===rs.length&&dist.every((d,i)=>d>=0&&(!i||d>=dist[i-1]));
  const cumulativeDistance=completeDistance?dist.at(-1):null;
  const speedMoving=Object.fromEntries(movementThresholds.map(t=>[t,0]));let gpsDistance=0,integralDistance=0,gpsPairs=0,speedPairs=0,pairs=0,altitudePoints=[],contiguousSeconds=0,intervalIndex=0,hrWeighted=0,hrSeconds=0,cadWeighted=0,cadSeconds=0;
  for(let i=0;i<rs.length;i++){
    const b=rs[i],a=rs[i-1];if(!a){altitudePoints.push(b.alt);continue;}
    const dt=b.time-a.time;
    if(timer)while(intervalIndex<timer.length&&timer[intervalIndex][1]<=a.time)intervalIndex++;
    const active=!timer|| (intervalIndex<timer.length&&a.time>=timer[intervalIndex][0]&&b.time<=timer[intervalIndex][1]);
    if(!active||dt>3){altitudePoints.push(null,b.alt);continue;}
    contiguousSeconds+=dt;pairs++;altitudePoints.push(b.alt);
    const gd=geodesic(a,b);if(valid(gd)){gpsPairs++;gpsDistance+=gd;}
    if(valid(a.speed)&&valid(b.speed)&&a.speed>=0&&b.speed>=0){speedPairs++;integralDistance+=(a.speed+b.speed)/2/3.6*dt;for(const t of movementThresholds)if((a.speed+b.speed)/2/3.6>=t)speedMoving[t]+=dt;}
    if(valid(a.hr)&&a.hr>0){hrWeighted+=a.hr*dt;hrSeconds+=dt;}
    if(valid(a.cadence)&&a.cadence>=0){cadWeighted+=a.cadence*dt;cadSeconds+=dt;}
  }
  // Require high record coverage, not just a single available sample. No bridge across pauses/gaps.
  const altitudeSamples=values(rs,'alt').length, enough=(n)=>n/rs.length>=.95;
  const alt=altitudePoints.map((x,i)=>{if(!valid(x))return null;const nearby=[x];for(const d of [-1,1])for(let n=1;n<=2;n++){const y=altitudePoints[i+d*n];if(!valid(y))break;nearby.push(y);}return median(nearby);});
  const altitudeComplete=enough(altitudeSamples);const ascent=Object.fromEntries(ascentDeadbands.map(t=>[t,altitudeComplete?deadbandAscent(alt,t):null]));
  const timerSpeed=valid(cumulativeDistance)&&timerTotal>0?cumulativeDistance/timerTotal*3.6:null;
  return {elapsed,timerTotal,cumulativeDistance,gpsDistance:pairs>0&&gpsPairs/pairs>=.95?gpsDistance:null,integralDistance:pairs>0&&speedPairs/pairs>=.95?integralDistance:null,meanSpeed:enough(speeds.length)?mean(speeds):null,maxSpeed:enough(speeds.length)?max(speeds):null,timerSpeed,hrMean:enough(hrs.length)?mean(hrs):null,hrTimeMean:contiguousSeconds&&hrSeconds/contiguousSeconds>=.95?hrWeighted/hrSeconds:null,hrMax:enough(hrs.length)?max(hrs):null,cadMean:enough(cad.length)?mean(cad):null,cadPositiveMean:enough(cad.length)?mean(cad.filter(x=>x>0)):null,cadTimeMean:contiguousSeconds&&cadSeconds/contiguousSeconds>=.95?cadWeighted/cadSeconds:null,cadMax:enough(cad.length)?max(cad):null,moving: Object.fromEntries(movementThresholds.map(t=>[t,pairs>0&&speedPairs/pairs>=.95?speedMoving[t]:null])),ascent,coverage:{records:rs.length,gpsPairs,speedPairs,pairs,altitudeSamples,hrs:hrs.length,cad:cad.length,speeds:speeds.length,contiguousSeconds}};
}
