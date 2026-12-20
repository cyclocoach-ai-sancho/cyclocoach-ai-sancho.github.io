import {parseGPX} from '../coach-route-weather/legacy/gpx.mjs';
import {policy} from '../coach-gpx-choice-r27q/context.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
export async function readBatch(files){
 ck(Array.isArray(files)&&files.length>=1&&files.length<=policy.maxTraces,'LOT');
 ck(files.reduce((s,f)=>s+f.size,0)<=policy.maxBytes,'TAILLE');
 const items=[],refused=[],seen=new Set();let points=0;
 for(let i=0;i<files.length;i++){const f=files[i],name=(f.name??'GPX').slice(0,200);let v,hash;
  try{const bytes=new Uint8Array(await f.arrayBuffer());hash=await digest(bytes);if(seen.has(hash)){refused.push({name,reason:'DOUBLON'});continue}seen.add(hash);v=parseGPX(bytes)}
  catch{refused.push({name,reason:'FICHIER'});continue}
  points+=v.pointCount;ck(points<=policy.maxPoints,'POINTS');ck(items.length+v.items.length<=policy.maxTraces,'TRACES');
  v.items.forEach((item,j)=>items.push({id:'F'+(i+1)+'-T'+(j+1),name,originalDigest:hash,fileIndex:i,traceIndex:j,nameTrace:item.name||'Tracé '+(j+1),item}));
 }
 return {items,refused,points};
}
const xml=(n,step=0)=>'<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Test fictif</name><trkseg>'+Array.from({length:n},(_,i)=>'<trkpt lat="'+(48+i*.001)+'" lon="2"><ele>'+(100+i*step)+'</ele></trkpt>').join('')+'</trkseg></trk></gpx>';
export const fixtureFiles=()=>[new File([xml(50)],'Court-fictif.gpx'),new File([xml(91)],'Adapte-fictif.gpx'),new File([xml(140)],'Long-fictif.gpx')];
