// R27B: authenticated encrypted copy of the R27A availability pilot only.
import {checkState} from '../coach-availability/state.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),MAGIC=enc.encode('CCAI27B1'),HEADER=36,MAX=1024*1024;
const ck=(x,m)=>{if(!x)throw Error(m)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function bytes(state,seed,now){checkState(state,seed,now);ck(state.revision>0,'PILOTE-VIDE');const b=enc.encode(JSON.stringify(state));ck(b.length>0&&b.length<=MAX,'TAILLE');return b}
async function key(pass,salt){
 ck(typeof pass==='string'&&[...pass].length>=12&&pass.length<=256,'PHRASE');
 const material=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function seal(state,seed,now,pass){
 const data=bytes(state,seed,now),h=new Uint8Array(HEADER);h.set(MAGIC);crypto.getRandomValues(h.subarray(8,24));crypto.getRandomValues(h.subarray(24));
 const k=await key(pass,h.subarray(8,24)),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv:h.subarray(24),additionalData:h,tagLength:128},k,data);
 const blob=new Blob([h,cipher],{type:'application/octet-stream'}),verified=await unseal(blob,seed,now,pass);
 ck(same(verified,state),'RELECTURE');return blob;
}
export async function unseal(blob,seed,now,pass){
 ck(blob instanceof Blob&&blob.size>HEADER+16&&blob.size<=MAX+HEADER+16,'TAILLE');
 const h=new Uint8Array(await blob.slice(0,HEADER).arrayBuffer());ck(MAGIC.every((x,i)=>h[i]===x),'FORMAT');
 const k=await key(pass,h.subarray(8,24));let plain;
 try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:h.subarray(24),additionalData:h,tagLength:128},k,await blob.slice(HEADER).arrayBuffer())}catch{throw Error('AUTH')}
 let state;try{state=JSON.parse(dec.decode(plain))}catch{throw Error('FORMAT')}
 bytes(state,seed,now);return state;
}
export function review(current,candidate,seed,now){
 checkState(current,seed,now);bytes(candidate,seed,now);
 return {status:current.revision===0?'EMPTY':same(current,candidate)?'IDENTICAL':'OCCUPIED',revision:candidate.revision,days:candidate.ledger.days.length,available:candidate.ledger.days.filter(d=>d.available).length,activationAuthorized:false};
}
