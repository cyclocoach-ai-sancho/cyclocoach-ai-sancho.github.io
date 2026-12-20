import {forward,inverse} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {createObserver} from './navigation-observation-v1.mjs';
import {buildIndex} from '../../coach-route-road-review/view.mjs';
// Clearly synthetic fixes and a frozen graph; tests do not activate GPS or navigation.
export function replay(item,index){
 const o=createObserver(item,index),pts=item.segments[0].map(p=>forward(p.lat,p.lon));let t=1000,seen=0,on=0,ambiguous=0,last=null;const step=10;
 const feed=p=>{const f=inverse(...p),r=o.observe({...f,accuracy:3,timestamp:t},t);t+=1000;seen++;if(['SUR-TRACE','ARRIVEE-CANDIDATE'].includes(r.mode))on++;if(r.mode==='POSITION-AMBIGUE')ambiguous++;last=r};
 feed(pts[0]);for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.001)continue;const n=Math.ceil(d/step);for(let j=1;j<=n;j++){const f=j/n;feed([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);if(seen>50000)throw Error('REPLAY-LIMITE')}}
 return {samples:seen,on,ambiguous,progressM:o.state.progressM,distanceM:o.distanceM,lastMode:last?.mode??null,synthetic:true,activationAuthorized:false};
}
export function fixtureReplay(){
 const p=forward(48,2),loc=(x,y)=>({...inverse(p[0]+x,p[1]+y),ele:null}),xy=Array.from({length:12},(_,i)=>[i*100,0]).concat([[200,100],[500,100]]),nodes=new Map(xy.map(([x,y],i)=>[i+1,loc(x,y)])),edges=[];
 for(let i=1;i<12;i++)edges.push({from:i,to:i+1,wayId:1});for(const [from,to] of [[3,13],[13,14],[14,6]])edges.push({from,to,wayId:2});
 const trace={type:'trace',segments:[xy.slice(0,12).map(([x,y])=>loc(x,y))]},index=buildIndex({nodes,edges,routingAuthorized:false,routeGuidanceActive:false}),o=createObserver(trace,index);let t=1000;
 const feed=(x,y,accuracy=3)=>{const r=o.observe({...loc(x,y),accuracy,timestamp:t},t);t+=2000;return r};for(let x=0;x<=200;x+=20)feed(x,0);for(let y=20;y<=100;y+=20)feed(200,y);feed(220,100);const r=feed(240,100);const lost=feed(260,100,50);
 return {passed:r.mode==='RACCORDEMENT-CANDIDAT'&&r.candidate.nodes.join(',')==='14,6'&&lost.mode==='GPS-INDISPONIBLE'&&r.navigationAuthorized===false,detour:r.mode,loss:lost.mode,activationAuthorized:false,synthetic:true};
}
