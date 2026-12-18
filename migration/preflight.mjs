// R22A: read-only envelope and original-byte proof for R9N portable backups.
// This is NOT a full catalogue/context validation or migration.
const dec=new TextDecoder('utf-8',{fatal:true});
const MAX=1024**3,MAX_HEADER=4*1024**2,MAX_INDEX=64*1024**2;
const bounded=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const guard=(x,m)=>{if(!x)throw Error(m)};
const exactKeys=(x,keys)=>x&&Object.keys(x).sort().join()===keys;
const digest=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
export async function inspectEnvelope(blob,{active=()=>true,progress=()=>{}}={}){
 const alive=()=>guard(active(),'INTERRUPTED');
 try{
  alive();guard(blob instanceof Blob&&bounded(blob.size,13,MAX),'SIZE');
  const prefix=await blob.slice(0,12).arrayBuffer();alive();
  guard(dec.decode(new Uint8Array(prefix,0,8))==='CCAI9N1\n','FORMAT');
  const n=new DataView(prefix).getUint32(8,true);guard(bounded(n,1,MAX_HEADER)&&12+n<=blob.size,'HEADER');
  const h=JSON.parse(dec.decode(await blob.slice(12,12+n).arrayBuffer()));alive();
  guard(exactKeys(h,'base,catalog,fits,index,json,schema,zip')&&h.schema==='R9N-private-backup-v1'&&Array.isArray(h.base)&&h.base.length===3&&h.base.every(hex)&&Array.isArray(h.catalog)&&h.catalog.length===3&&h.catalog.every(hex)&&bounded(h.json,1,128*1024**2)&&bounded(h.zip,1,128*1024**2)&&bounded(h.index,1,MAX_INDEX)&&Array.isArray(h.fits)&&bounded(h.fits.length,1,10000)&&h.fits.every(f=>exactKeys(f,'id,size')&&hex(f.id)&&bounded(f.size,14,16*1024**2)),'INVENTORY');
  guard(new Set(h.fits.map(f=>f.id)).size===h.fits.length,'DUPLICATE');
  guard(12+n+h.json+h.zip+h.index+h.fits.reduce((a,f)=>a+f.size,0)===blob.size,'LENGTH');
  let off=12+n,verified=0;const take=k=>{const b=blob.slice(off,off+k);off+=k;return b};
  const parts=[{size:h.json,id:h.base[0]},{size:h.zip,id:h.base[1]},{size:h.index,id:h.base[2]},...h.fits];
  for(const p of parts){alive();guard(await digest(take(p.size))===p.id,'HASH');alive();progress(++verified,parts.length)}
  guard(off===blob.size,'LENGTH');
  // Count and status only; no paths, hashes, personal metadata or raw data.
  return {status:'BYTES_VERIFIED',originals:verified,independentFITs:h.fits.length,fullCatalogVerified:false,restoreAuthorized:false};
 }catch(e){const known=['SIZE','FORMAT','HEADER','INVENTORY','DUPLICATE','LENGTH','HASH','INTERRUPTED'];return {status:known.includes(e?.message)?e.message:'INVALID',fullCatalogVerified:false,restoreAuthorized:false}}
}
