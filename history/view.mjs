// R23B: projection of the validated catalogue, not a new activity database.
const ck=(x)=>{if(!x)throw Error('CATALOGUE')},int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const kinds=['road','indoor','virtual'],sources=['cyclocoach','coros'],epoch=631065600000;
const proofs=['binary','records','indoor-no-distance','legacy-only','coros-only'];
export function project(catalog){
 const m=catalog?.manifest;ck(m?.schema==='R8F-private-manifest-v1'&&Array.isArray(m.activities)&&m.activities.length>0&&m.activities.length<=20000);
 ck(m.plan?.plannedActivityEntries===m.activities.length);
 const counts={road:0,indoor:0,virtual:0},ids=new Set(),rawIds=new Map();
 let paired=0,represented=0;
 function addRaw(r,activity,role){
  ck(r&&sources.includes(r.source)&&hex(r.id));const key=r.source+':'+r.id;
  ck(!rawIds.has(key));rawIds.set(key,{activity,role});represented++;
 }
 const rows=m.activities.map(a=>{
  ck(a&&hex(a.id)&&!ids.has(a.id)&&kinds.includes(a.kind)&&a.primary?.id===a.id&&proofs.includes(a.proof));ids.add(a.id);counts[a.kind]++;
  let k;try{k=JSON.parse(a.reviewKey)}catch{throw Error('CATALOGUE')}
  ck(Array.isArray(k)&&k.length===7&&int(k[0],0,0x7fffffff)&&int(k[1],1000,86400000)&&int(k[2],1,k[1])&&k[4]===2&&int(k[5],0,254)&&k[6]===a.kind);
  ck(int(k[3],0,300000000)||(k[3]===null&&a.kind==='indoor'&&[5,6].includes(k[5])));
  addRaw(a.primary,a.id,'primary');
  if(a.alternate!==null){
   ck(a.primary.source==='cyclocoach'&&a.alternate?.source==='coros'&&['binary','records','indoor-no-distance'].includes(a.proof));
   ck(a.proof==='binary'?a.primary.id===a.alternate.id:a.primary.id!==a.alternate.id);
   ck(a.proof!=='indoor-no-distance'||k[3]===null);addRaw(a.alternate,a.id,'alternate');paired++;
  }else ck(a.proof===(a.primary.source==='cyclocoach'?'legacy-only':'coros-only'));
  return {startMs:epoch+k[0]*1000,elapsedMs:k[1],timerMs:k[2],distanceCm:k[3],kind:a.kind,primary:a.primary.source,alternate:a.alternate===null?null:a.alternate.source,proof:a.proof};
 });
 ck(kinds.every(k=>m.plan.typeCounts?.[k]===counts[k])&&m.plan.paired===paired&&m.plan.originalFilesRepresented===represented);
 rows.sort((a,b)=>a.startMs-b.startMs);
 for(let i=1;i<rows.length;i++)ck(rows[i].startMs>=rows[i-1].startMs+rows[i-1].elapsedMs);
 return {schema:'R23B-history-view-v1',rows:rows.reverse(),counts,paired,represented,activationAuthorized:false,readOnly:true};
}
export function filterRows(view,{kind='all',month='all'}={}){
 ck(view?.schema==='R23B-history-view-v1'&&(kind==='all'||kinds.includes(kind))&&(month==='all'||/^\d{4}-\d{2}$/.test(month)));
 return view.rows.filter(r=>(kind==='all'||r.kind===kind)&&(month==='all'||parisMonth(r.startMs)===month));
}
const monthFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit'});
export const parisMonth=x=>monthFmt.format(x);
