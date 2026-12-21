// Fabricated TIFF with the R20D structural shape, no official raster bytes.
// Rows run north -> south; x0/y0 are cell centres, not outer corners.
import {digestText} from '../../coach-route-choice/policy-v4/pack-v4.mjs';
import {inverse} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
export const descriptor={sourceId:'SYNTHETIC',revision:'fixture-1',horizontalCrs:'EPSG:2154',verticalDatum:'SYNTHETIC-DATUM'};
export const point=(x,y=6600000,ele=null)=>({...inverse(x,y),ele}),route=(a=700000,b=700200,eleA=null,eleB=null)=>({type:'trace',segments:[[point(a,6600000,eleA),point(b,6600000,eleB)]]});
export const gpx=items=>new TextEncoder().encode('<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">'+items.map(item=>'<trk>'+item.segments.map(s=>'<trkseg>'+s.map(p=>'<trkpt lat="'+p.lat+'" lon="'+p.lon+'">'+(p.ele===null?'':'<ele>'+p.ele+'</ele>')+'</trkpt>').join('')+'</trkseg>').join('')+'</trk>').join('')+'</gpx>');
export function makeTiff({fn=(x,y)=>100+(x-700000)*.015,width=61,height=21,cell=5,x0=699950,y0=6600050,le=true,patch={},keysPatch=null,params=[49,44,3,46.5,700000,6600000]}={}){
 const gd=[1,1,0,19,1024,0,1,1,1025,0,1,1,1026,34737,10,0,2048,0,1,32767,2050,0,1,32767,2051,0,1,32767,2052,0,1,9001,2054,0,1,9102,2056,0,1,32767,3072,0,1,32767,3074,0,1,32767,3075,0,1,8,3076,0,1,9001,3078,34736,1,0,3079,34736,1,1,3084,34736,1,2,3085,34736,1,3,3086,34736,1,4,3087,34736,1,5,0,0,0,0];
 if(keysPatch)keysPatch(gd);
 const tags=new Map([[256,[4,[width]]],[257,[4,[height]]],[258,[3,[32]]],[259,[3,[1]]],[262,[3,[1]]],[273,[4,[0]]],[277,[3,[1]]],[278,[4,[height]]],[279,[4,[width*height*4]]],[339,[3,[3]]],[33550,[12,[cell,cell,0]]],[33922,[12,[0,0,0,x0-cell/2,y0+cell/2,0]]],[34735,[3,gd]],[34736,[12,params]],[34737,[2,[...new TextEncoder().encode('EPSG:2154|'),0]]],[42113,[2,[...new TextEncoder().encode(' -9999'),0]]]]);
 for(const [k,v] of Object.entries(patch)){if(v===null)tags.delete(Number(k));else tags.set(Number(k),v)}
 const sizes={2:1,3:2,4:4,12:8},entries=[...tags.entries()].sort((a,b)=>a[0]-b[0]),dir=8;let offset=dir+2+entries.length*12+4;
 for(const [, [type,values]] of entries)if(values.length*sizes[type]>4)offset+=values.length*sizes[type];
 const data=offset,bytes=new Uint8Array(data+width*height*4),v=new DataView(bytes.buffer);bytes[0]=bytes[1]=le?73:77;v.setUint16(2,42,le);v.setUint32(4,dir,le);v.setUint16(dir,entries.length,le);offset=dir+2+entries.length*12+4;
 entries.forEach(([tag,[type,arr]],i)=>{const vals=tag===273&&arr[0]===0?[data]:arr,p=dir+2+i*12,n=vals.length*sizes[type];v.setUint16(p,tag,le);v.setUint16(p+2,type,le);v.setUint32(p+4,vals.length,le);const o=n>4?offset:p+8;if(n>4){v.setUint32(p+8,o,le);offset+=n}vals.forEach((value,k)=>{const a=o+k*sizes[type];if(type===2)v.setUint8(a,value);else if(type===3)v.setUint16(a,value,le);else if(type===4)v.setUint32(a,value,le);else v.setFloat64(a,value,le)})});
 for(let j=0;j<height;j++)for(let i=0;i<width;i++)v.setFloat32(data+(j*width+i)*4,fn(x0+i*cell,y0-j*cell),le);return bytes
}
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
export async function makeManifest(raws,overrides={}){const manifest=JSON.stringify({schema:'CCAI-geotiff-terrain-set-v1',...descriptor,...overrides,tiles:await Promise.all([...raws].map(async([id,bytes])=>({id,sha256:await sha(bytes)})))});return {manifest,sha:await digestText(manifest)}}
export function plan(){return {source:'COACH-PLAN',id:'synthetic-plan',revision:'1',objective:'fixture',referenceSpeedKmh:20,criteria:[{metric:'distanceM',min:190,max:210},{metric:'estimatedMinutes',min:.5,max:.7},{metric:'ascentM',min:2,max:4},{metric:'bandFraction',bands:[2],min:.8,max:1}]}}
