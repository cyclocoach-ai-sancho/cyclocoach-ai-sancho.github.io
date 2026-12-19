import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {periods as previousPeriods} from '../history-periods/view.mjs';
const types=['road','indoor','virtual'],units=['month','season','year'],ck=(v,m)=>{if(!v)throw Error(m)};
const dayMs=86400000,day=s=>Date.parse(s+'T00:00:00Z')/dayMs,iso=d=>new Date(d*dayMs).toISOString().slice(0,10),valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(day(s))&&iso(day(s))===s;
const startOf=(y,m)=>new Date(Date.UTC(y,m-1,1)).toISOString().slice(0,10);
export function periodFor(date,unit){
 ck(valid(date)&&units.includes(unit),'DATE');const y=+date.slice(0,4),m=+date.slice(5,7);
 if(unit==='month')return {key:date.slice(0,7),year:y,start:startOf(y,m),end:startOf(y,m+1),label:date.slice(0,7)};
 if(unit==='year')return {key:String(y),year:y,start:startOf(y,1),end:startOf(y+1,1),label:String(y)};
 const idx=m===12||m<=2?0:m<=5?1:m<=8?2:3,sy=m===12?y+1:y;
 const a=[startOf(sy-1,12),startOf(sy,3),startOf(sy,6),startOf(sy,9)],b=[startOf(sy,3),startOf(sy,6),startOf(sy,9),startOf(sy,12)],names=['Hiver','Printemps','Été','Automne'];
 return {key:sy+'-S'+idx,year:sy,start:a[idx],end:b[idx],label:names[idx]+' '+sy};
}
const metric=(rows,k)=>{const a=rows.filter(r=>r[k]!==null);return {known:a.length,total:a.length?a.reduce((s,r)=>s+r[k],0):null}};
function sum(rows){return {count:rows.length,timerMs:rows.reduce((s,r)=>s+r.timerMs,0),elapsedMs:rows.reduce((s,r)=>s+r.elapsedMs,0),distance:metric(rows,'distanceCm'),ascent:metric(rows,'ascentMeters'),types:Object.fromEntries(types.map(t=>[t,rows.filter(r=>r.kind===t).length]))}}
export function prepare(base,now){
 ck(base?.schema==='R23G-periods-v1'&&base.activationAuthorized===false&&base.archiveCompletenessKnown===false&&Array.isArray(base.rows)&&base.rows.length>0&&base.rows.length<=10000,'SOURCE');
 const asOf=localDay(now),rows=base.rows.map(r=>{ck(Number.isSafeInteger(r.startMs)&&r.startMs<=now&&types.includes(r.kind)&&Number.isSafeInteger(r.timerMs)&&r.timerMs>0&&Number.isSafeInteger(r.elapsedMs)&&r.elapsedMs>=r.timerMs&&[r.distanceCm,r.ascentMeters].every(x=>x===null||Number.isSafeInteger(x)&&x>=0),'SESSION');return {...r,date:localDay(r.startMs)}}).sort((a,b)=>a.startMs-b.startMs);
 // Reconcile the new calendar with the previous month/year engine over the existing archive.
 for(const unit of ['month','year']){
  const old=previousPeriods(base,{kind:'all',unit,today:asOf.slice(0,7)});
  for(const p of old){
   const q=sum(rows.filter(r=>periodFor(r.date,unit).key===p.key));
   ck(['count','timerMs','elapsedMs','distance','ascent','types'].every(k=>JSON.stringify(q[k])===JSON.stringify(p[k])),'CONCORDANCE');
  }
  ck(old.reduce((s,p)=>s+p.count,0)===rows.length,'INVENTAIRE');
 }
 return {schema:'R26A-calendar-v1',asOf,first:rows[0].date,last:rows.at(-1).date,rows,activationAuthorized:false,fitnessChangeInferred:false,archiveCompletenessKnown:false};
}
export function calendar(v,{unit='season',kind='all',year='all'}={}){
 ck(v?.schema==='R26A-calendar-v1'&&v.activationAuthorized===false&&units.includes(unit)&&[...types,'all'].includes(kind)&&(year==='all'||/^\d{4}$/.test(year)),'FILTRE');
 const out=[],matches=v.rows.filter(r=>kind==='all'||r.kind===kind);
 let x=periodFor(v.first,unit);
 for(let i=0;i<1500&&x.start<=v.asOf;i++){
  const rows=matches.filter(r=>r.date>=x.start&&r.date<x.end);
  out.push({...x,...sum(rows),rows,ongoing:v.asOf<x.end,edge:x.start<v.first||x.end>v.last,archiveCompletenessKnown:false});
  x=periodFor(x.end,unit);
 }
 ck(x.start>v.asOf&&out.reduce((s,p)=>s+p.count,0)===matches.length,'INVENTAIRE');
 return out.filter(p=>year==='all'||String(p.year)===year);
}
export function comparison(v,p,kind,unit){
 ck(v?.schema==='R26A-calendar-v1'&&units.includes(unit)&&[...types,'all'].includes(kind),'FILTRE');
 const prior=periodFor(startOf(+p.start.slice(0,4)-1,+p.start.slice(5,7)),unit);
 // Equal calendar-day prefixes, excluding today; no comparison before known archive starts.
 const n=Math.min(day(p.end)-day(p.start),day(prior.end)-day(prior.start),day(v.asOf)-day(p.start));
 if(n<=0||prior.start<v.first)return {status:'INSUFFISANT',reason:'Période de référence absente ou début d’archive incomplet.'};
 const currentEnd=iso(day(p.start)+n),priorEnd=iso(day(prior.start)+n);
 const select=(a,b)=>v.rows.filter(r=>r.date>=a&&r.date<b&&(kind==='all'||r.kind===kind));
 const currentRows=select(p.start,currentEnd),referenceRows=select(prior.start,priorEnd);
 const a=sum(currentRows),b=sum(referenceRows);
 if(!a.count||!b.count)return {status:'INSUFFISANT',reason:'Aucune activité enregistrée dans l’une des fenêtres ; absence d’activité non établie.'};
 const compare=(x,y)=>x===null||y===null?null:{difference:x-y,percent:y>0?100*(x-y)/y:null};
 return {status:'OBSERVE',days:n,current:{start:p.start,end:iso(day(currentEnd)-1),...a,rows:currentRows},reference:{start:prior.start,end:iso(day(priorEnd)-1),...b,rows:referenceRows},changes:{count:compare(a.count,b.count),timerMs:compare(a.timerMs,b.timerMs),distance:compare(a.distance.known===a.count?a.distance.total:null,b.distance.known===b.count?b.distance.total:null),ascent:compare(a.ascent.known===a.count?a.ascent.total:null,b.ascent.known===b.count?b.ascent.total:null)},archiveCompletenessKnown:false,fitnessChangeInferred:false};
}
