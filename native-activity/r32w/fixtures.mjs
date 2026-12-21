// Synthetic coordinates/times only. Not a real route or user's data.
import {crc16} from '../../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {beginJournal,appendJournal,normalizeSample} from '../r32r/journal.mjs';
import {FIT_EPOCH_MS} from './fit-reconciliation.mjs';
export const START=1800000000000,ID='10000000-0000-4000-8000-000000000001',OTHER='10000000-0000-4000-8000-000000000002',THIRD='10000000-0000-4000-8000-000000000003';
const lat=49,lon=0.25,dx=6,step=dx*180/(Math.PI*6371000*Math.cos(lat*Math.PI/180)),coordinate=(i,offset=0)=>({lat,lon:lon+i*step+offset});
export function fitFixture({start=START,n=180,offset=0,reverse=false,grade=3,hr=130,cadence=90,sub=7,events=true,edit=p=>p}={}){
 const b=[],put=(n,v)=>{for(let k=0;k<n;k++)b.push(v>>>(8*k)&255)},def=(id,g,fs)=>{b.push(64|id,0,0);put(2,g);b.push(fs.length);for(const f of fs)b.push(...f)};
 const t=(start-FIT_EPOCH_MS)/1000,rawCoord=x=>Math.round(x/180*2147483648);
 def(0,20,[[253,4,0x86],[0,4,0x85],[1,4,0x85],[3,1,2],[4,1,2],[5,4,0x86],[2,2,0x84],[6,2,0x84]]);
 for(let i=0;i<=n;i++){const p=edit({i,t:t+i,...coordinate(reverse?n-i:i,offset),hr,cadence,alt:100+i*dx*grade/100,distance:i*dx});if(!p)continue;b.push(0);put(4,p.t??0xffffffff);put(4,p.lat===null?0x7fffffff:rawCoord(p.lat));put(4,p.lon===null?0x7fffffff:rawCoord(p.lon));put(1,p.hr??255);put(1,p.cadence??255);put(4,p.distance===null?0xffffffff:Math.round(p.distance*100));put(2,p.alt===null?65535:Math.round((p.alt+500)*5));put(2,6000)}
 if(events){def(2,21,[[253,4,0x86],[0,1,0],[1,1,0]]);for(const [time,event] of [[t,0],[t+n,4]]){b.push(2);put(4,time);put(1,0);put(1,event)}}
 def(1,18,[[2,4,0x86],[5,1,0],[6,1,0],[7,4,0x86],[8,4,0x86],[9,4,0x86],[22,2,0x84]]);
 b.push(1);put(4,t);put(1,2);put(1,sub);put(4,n*1000);put(4,n*1000);put(4,n*dx*100);put(2,Math.max(0,Math.round(n*dx*grade/100)));
 const raw=new Uint8Array(14+b.length+2),v=new DataView(raw.buffer);raw[0]=14;raw[1]=0x20;v.setUint16(2,2100,true);v.setUint32(4,b.length,true);raw.set([46,70,73,84],8);v.setUint16(12,crc16(raw.subarray(0,12)),true);raw.set(b,14);v.setUint16(raw.length-2,crc16(raw.subarray(0,-2)),true);return raw
}
export function sampleEvents({start=START,n=180,offset=0,grade=3,hr=130,cadence=90,missingAltitude=false,missingGps=false}={}){
 return Array.from({length:n},(_,k)=>{const i=k+1,at=start+i*1000,p=coordinate(i,offset);return normalizeSample({at,position:missingGps?null:{timestamp:at,coords:{latitude:p.lat,longitude:p.lon,accuracy:2,altitude:missingAltitude?null:100+i*dx*grade/100,altitudeAccuracy:1,speed:6}},heart:hr===null?null:{linked:true,valid:true,timestamp:at,value:hr},cadence:cadence===null?null:{linked:true,valid:true,timestamp:at,value:cadence}})})
}
export async function makeJournal({id=ID,start=START,n=180,stop=true,...rest}={}){
 const x=await beginJournal(id,start,{provenance:'FIXTURE'});let header=x.header;const rows=[x.row],events=[...sampleEvents({start,n,...rest}),...(stop?[{kind:'STOP',at:start+(n+1)*1000}]:[])];
 for(let i=0;i<events.length;i+=60){const y=await appendJournal(header,events.slice(i,i+60));header=y.header;rows.push(...y.rows)}return {header,rows}
}
export const memoryStore=(...j)=>({list:async()=>j.map(x=>structuredClone(x.header)),read:async id=>{const x=j.find(z=>z.header.id===id);if(!x)throw Error('ABSENT');return structuredClone(x)}})
