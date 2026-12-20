// R31G2 compatibility decoder for the unchanged V3 encoding. V3: large strings use lossless UTF-8 where not larger, exact UTF-16LE otherwise. Loss-refusing structured value codec for independent records. No JSON flattening of FIT bytes.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),MAGIC=enc.encode('CCAIREC3');
const ck=(b,m='ENREGISTREMENT-FORMAT')=>{if(!b)throw Error(m)};
const MAX_META=16*1024**2,MAX_NODES=2000000,MAX_DEPTH=128;
const typed=new Map(['Int8Array','Uint8Array','Uint8ClampedArray','Int16Array','Uint16Array','Int32Array','Uint32Array','Float32Array','Float64Array','BigInt64Array','BigUint64Array','Float16Array','DataView'].filter(n=>typeof globalThis[n]==='function').map(n=>[n,globalThis[n]]));
function number(x){return Number.isNaN(x)?'NaN':x===Infinity?'Infinity':x===-Infinity?'-Infinity':Object.is(x,-0)?'-0':x}
function readNumber(x){ck(typeof x==='number'&&Number.isFinite(x)||['NaN','Infinity','-Infinity','-0'].includes(x));return typeof x==='number'?x:Number(x)}
const plain=x=>Object.getPrototypeOf(x)===Object.prototype;
// Count UTF-8 bytes without replacing lone UTF-16 surrogates or allocating a full encoded string.
function utf8Size(x){
 let n=0;for(let i=0;i<x.length;i++){const c=x.charCodeAt(i);
  if(c<0x80)n++;else if(c<0x800)n+=2;
  else if(c>=0xd800&&c<=0xdbff){const d=x.charCodeAt(++i);if(!(d>=0xdc00&&d<=0xdfff))return Infinity;n+=4}
  else if(c>=0xdc00&&c<=0xdfff)return Infinity;else n+=3;
 }return n;
}
export function encodeRecord(value){
 const seen=new Set(),parts=[];let nodes=0;
 function visit(x,depth){
  ck(++nodes<=MAX_NODES&&depth<=MAX_DEPTH,'ENREGISTREMENT-BUDGET');
  if(x===null)return ['null'];if(x===undefined)return ['undefined'];
  if(typeof x==='string'&&x.length>65536){
   const bytes=utf8Size(x);
   if(bytes<=2*x.length){const chunks=[];for(let off=0;off<x.length;){let end=Math.min(x.length,off+32768);const c=x.charCodeAt(end-1);if(end<x.length&&c>=0xd800&&c<=0xdbff)end--;chunks.push(enc.encode(x.slice(off,end)));off=end}
    const i=parts.length,data=new Blob(chunks);ck(data.size===bytes);parts.push(data);return ['utf8',i,x.length,data.size];
   }
   const chunks=[];for(let off=0;off<x.length;off+=32768){const n=Math.min(32768,x.length-off),b=new Uint8Array(2*n),v=new DataView(b.buffer);for(let i=0;i<n;i++)v.setUint16(2*i,x.charCodeAt(off+i),true);chunks.push(b)}
   const i=parts.length,data=new Blob(chunks);parts.push(data);return ['utf16',i,x.length,data.size];
  }
  if(typeof x==='string'||typeof x==='boolean')return [typeof x,x];
  if(typeof x==='number')return ['number',number(x)];if(typeof x==='bigint')return ['bigint',String(x)];
  ck(typeof x==='object'&&!seen.has(x),'ENREGISTREMENT-REFERENCE-OU-TYPE');seen.add(x);
  const next=v=>visit(v,depth+1);
  function binary(kind,data,extra){const i=parts.length;parts.push(data);return ['binary',kind,i,data.size,extra]}
  if(x instanceof ArrayBuffer)return binary('buffer',new Blob([x]),null);
  if(ArrayBuffer.isView(x)){const name=x.constructor.name;ck(typed.has(name)&&x.buffer instanceof ArrayBuffer,'ENREGISTREMENT-TYPE');return ['view',name,x.byteOffset,x.byteLength,next(x.buffer)]}
  if(typeof File==='function'&&x instanceof File)return binary('file',x,[x.name,x.type,x.lastModified]);
  if(x instanceof Blob)return binary('blob',x,x.type);
  if(x instanceof Date)return ['date',number(x.getTime())];
  if(x instanceof Map)return ['map',[...x].map(([k,v])=>[next(k),next(v)])];
  if(x instanceof Set)return ['set',[...x].map(next)];
  if(Array.isArray(x)){ck(x.length<=MAX_NODES&&Object.keys(x).every(k=>/^(0|[1-9][0-9]*)$/.test(k)&&Number(k)<x.length),'ENREGISTREMENT-TABLEAU');return ['array',x.length,Object.keys(x).map(k=>[Number(k),next(x[k])])]}
  ck(plain(x)&&Object.getOwnPropertySymbols(x).length===0,'ENREGISTREMENT-TYPE');
  return ['object',Object.keys(x).map(k=>[k,next(x[k])])];
 }
 const meta=enc.encode(JSON.stringify(visit(value,0)));ck(meta.length<=MAX_META,'ENREGISTREMENT-META-BUDGET');
 const head=new Uint8Array(12);head.set(MAGIC);new DataView(head.buffer).setUint32(8,meta.length,true);
 return new Blob([head,meta,...parts]);
}
// Do not use Response(stream).blob(): Android private Chrome reported Failed to fetch.
export async function detachBinary(blob,{signal,mode='copy'}={}){
 ck(blob instanceof Blob&&['copy','view'].includes(mode),'BINAIRE-PARAMETRES');
 if(signal?.aborted)throw Error('INTERROMPU');
 if(mode==='view')return blob;
 const parts=[],step=2*1024**2;
 for(let i=0;i<blob.size;i+=step){
  if(signal?.aborted)throw Error('INTERROMPU');const end=Math.min(blob.size,i+step);let b;
  try{b=await blob.slice(i,end).arrayBuffer()}catch(e){throw Error('BINAIRE-BLOC-'+(1+Math.floor(i/step))+'-'+(String(e?.name??'Error').toUpperCase()),{cause:e})}
  ck(b.byteLength===end-i,'BINAIRE-BLOC-TAILLE');parts.push(b);
 }
 if(signal?.aborted)throw Error('INTERROMPU');const out=new Blob(parts);ck(out.size===blob.size,'BINAIRE-TAILLE');return out;
}
export async function decodeRecord(blob,{signal,binaryMode='copy'}={}){
 ck(blob instanceof Blob&&blob.size>=13);const h=new Uint8Array(await blob.slice(0,12).arrayBuffer());ck(MAGIC.every((v,i)=>h[i]===v));const len=new DataView(h.buffer).getUint32(8,true);ck(len>0&&len<=MAX_META&&len+12<=blob.size);
 let offset=12+len,part=0,nodes=0;
 const tree=JSON.parse(dec.decode(await blob.slice(12,offset).arrayBuffer()));
 async function walk(t,depth){
  ck(!signal?.aborted,'INTERROMPU');ck(++nodes<=MAX_NODES&&depth<=MAX_DEPTH&&Array.isArray(t),'ENREGISTREMENT-BUDGET');
  const go=v=>walk(v,depth+1),is=(len)=>ck(t.length===len);
  switch(t[0]){
   case 'null':is(1);return null;
   case 'undefined':is(1);return undefined;
   case 'string':case 'boolean':is(2);ck(typeof t[1]===t[0]);return t[1];
   case 'number':is(2);return readNumber(t[1]);
   case 'bigint':is(2);ck(typeof t[1]==='string'&&/^-?(0|[1-9][0-9]*)$/.test(t[1]));return BigInt(t[1]);
   case 'date':is(2);return new Date(readNumber(t[1]));
   case 'utf8':{
    is(4);const [,i,units,n]=t;ck(i===part++&&Number.isSafeInteger(units)&&units>65536&&Number.isSafeInteger(n)&&n>=units&&n<=2*units&&n<=blob.size-offset);
    const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});let result='';
    for(let off=0;off<n;off+=65536){result+=decoder.decode(await blob.slice(offset+off,offset+Math.min(n,off+65536)).arrayBuffer(),{stream:true})}
    result+=decoder.decode();offset+=n;ck(result.length===units);return result;
   }
   case 'utf16':{
    is(4);const [,i,units,n]=t;ck(i===part++&&Number.isSafeInteger(units)&&units>65536&&Number.isSafeInteger(n)&&n===2*units&&n<=blob.size-offset);
    let result='';for(let off=0;off<n;off+=65536){const b=new DataView(await blob.slice(offset+off,offset+Math.min(n,off+65536)).arrayBuffer()),words=[];for(let j=0;j<b.byteLength;j+=2)words.push(b.getUint16(j,true));result+=String.fromCharCode(...words)}offset+=n;ck(result.length===units);return result;
   }
   case 'binary':{
    is(5);const [,kind,i,n,extra]=t;ck(i===part++&&Number.isSafeInteger(n)&&n>=0&&n<=blob.size-offset);const b=blob.slice(offset,offset+n);offset+=n;
    if(kind==='buffer'){ck(extra===null);return b.arrayBuffer()}
    if(kind==='blob'){ck(typeof extra==='string');const independent=await detachBinary(b,{signal,mode:binaryMode});ck(independent.size===n);return independent.slice(0,n,extra)}
    ck(kind==='file'&&typeof File==='function'&&Array.isArray(extra)&&extra.length===3&&typeof extra[0]==='string'&&typeof extra[1]==='string'&&Number.isFinite(extra[2]));const independent=await detachBinary(b,{signal,mode:binaryMode});ck(independent.size===n);return new File([independent],extra[0],{type:extra[1],lastModified:extra[2]});
   }
   case 'view':{is(5);const C=typed.get(t[1]);ck(C&&Number.isSafeInteger(t[2])&&t[2]>=0&&Number.isSafeInteger(t[3])&&t[3]>=0);const b=await go(t[4]);ck(b instanceof ArrayBuffer&&t[2]+t[3]<=b.byteLength);if(t[1]==='DataView')return new C(b,t[2],t[3]);ck(t[3]%C.BYTES_PER_ELEMENT===0);return new C(b,t[2],t[3]/C.BYTES_PER_ELEMENT)}
   case 'array':case 'object':{
    const arr=t[0]==='array';is(arr?3:2);if(arr)ck(Number.isSafeInteger(t[1])&&t[1]>=0&&t[1]<=MAX_NODES);
    const pairs=t[arr?2:1];ck(Array.isArray(pairs));const v=arr?new Array(t[1]):{},keys=new Set();
    for(const pair of pairs){ck(Array.isArray(pair)&&pair.length===2);const [k,item]=pair;ck((arr?Number.isSafeInteger(k)&&k>=0&&k<v.length:typeof k==='string')&&!keys.has(k));keys.add(k);Object.defineProperty(v,k,{value:await go(item),enumerable:true,writable:true,configurable:true})}return v;
   }
   case 'map':case 'set':{is(2);ck(Array.isArray(t[1]));if(t[0]==='set'){const v=new Set();for(const a of t[1]){const x=await go(a);ck(!v.has(x));v.add(x)}return v}const v=new Map();for(const a of t[1]){ck(Array.isArray(a)&&a.length===2);const k=await go(a[0]);ck(!v.has(k));v.set(k,await go(a[1]))}return v}
   default:throw Error('ENREGISTREMENT-TYPE');
  }
 }
 const value=await walk(tree,0);ck(offset===blob.size,'ENREGISTREMENT-OCTETS-RESIDUELS');return value;
}
