import {selectGate,qualify} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {readFIT} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const ck=x=>{if(!x)throw Error('COVERAGE')};
const metric=()=>({sum:0,seconds:0,maximum:null});
function add(m,a,b){m.sum+=(a+b)/2;m.seconds++;m.maximum=Math.max(m.maximum??0,a,b)}
function finish(m,scale=1){return {mean:m.seconds?m.sum/m.seconds*scale:null,max:m.maximum===null?null:m.maximum*scale,seconds:m.seconds}}
export function observed(raw,kind){
 const buffer=raw.slice().buffer;checkEnvelope(buffer);
 const messages=readFIT(buffer),gate=selectGate(messages),q=qualify(messages,kind,{gate}),session=messages.find(x=>x.global===18).fields;
 const [start,elapsed,timer]=[session[2],session[7],session[8]];
 const rows=messages.filter(x=>x.global===20).map(x=>x.fields),counts=new Map();
 for(const r of rows)if(int(r[253],start,start+Math.ceil(elapsed/1000)))counts.set(r[253],(counts.get(r[253])??0)+1);
 const heart=metric(),cadence=metric(),positiveCadence=metric(),speed=metric();let n=0,wi=0;
 if(q.ordered)for(let i=0;i<rows.length-1;i++){
  const a=rows[i],b=rows[i+1],t=a[253],u=b[253];
  if(counts.get(t)!==1||counts.get(u)!==1||u-t!==1)continue;
  while(wi<gate.windows.length&&gate.windows[wi][1]<=t)wi++;
  const w=gate.windows[wi];if(!w||t<w[0]||u>w[1])continue;n++;
  if([a[3],b[3]].every(v=>int(v,35,220)))add(heart,a[3],b[3]);
  if([a[4],b[4]].every(v=>int(v,0,200))){add(cadence,a[4],b[4]);if(a[4]>0&&b[4]>0)add(positiveCadence,a[4],b[4])}
  const x=a[73]??a[6],y=b[73]??b[6];if([x,y].every(v=>int(v,0,30000)))add(speed,x,y);
 }
 const sec=q.result.seconds;
 ck(n===sec.observed&&heart.seconds===sec.heart&&cadence.seconds===sec.cadence&&positiveCadence.seconds===sec.positiveCadence&&speed.seconds===sec.speed);
 return {mode:q.mode,ordered:q.ordered,timerMs:timer,observedSeconds:n,heart:finish(heart),cadence:finish(cadence),positiveCadence:finish(positiveCadence),speed:finish(speed,.0036)};
}
