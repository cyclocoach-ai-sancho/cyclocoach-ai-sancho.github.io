// Fixed-size chunk fingerprint of the original Blob. Not the SHA-256 of the entire file.
// Bounded memory; the original Blob is never transcoded, parsed, or altered here.
export const ORIGINAL_SCHEME='CCAI-BLOB-CHAIN-SHA256-v1';
const chunkSize=1024*1024;
const sha=async data=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(x=>x.toString(16).padStart(2,'0')).join('');
export const hashObject=v=>sha(new TextEncoder().encode(JSON.stringify(v)));
export async function fingerprintOriginal(blob){
 if(!(blob instanceof Blob)||!Number.isSafeInteger(blob.size)||blob.size<1)throw Error('ORIGINAL');
 let chain=await hashObject([ORIGINAL_SCHEME,'start']),chunks=0;
 for(let offset=0;offset<blob.size;offset+=chunkSize){const bytes=await blob.slice(offset,offset+chunkSize).arrayBuffer();const piece=await sha(bytes);chain=await hashObject([ORIGINAL_SCHEME,'chunk',chain,chunks,bytes.byteLength,piece]);chunks++}
 return {scheme:ORIGINAL_SCHEME,digest:await hashObject([ORIGINAL_SCHEME,'end',chain,chunks,blob.size]),bytes:blob.size,chunks};
}
