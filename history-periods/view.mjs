import {project,parisMonth} from '../history/view.mjs';
const types=['road','indoor','virtual'],check=(v,code)=>{if(!v)throw Error(code)},int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b,epoch=631065600000;
const kindNames={road:'sur route',indoor:'en intérieur',virtual:'en virtuel'};
export function capture(rows,r){
 check(r&&/^[a-f0-9]{64}$/.test(r.id)&&['cyclocoach','coros'].includes(r.source)&&types.includes(r.kind)&&int(r.start,0,0x7fffffff)&&int(r.timerMs,1,86400000)&&!rows.has(r.id),'SESSION');
 rows.set(r.id,{source:r.source,kind:r.kind,start:r.start,timerMs:r.timerMs,ascentMeters:int(r.ascent,0,30000)?r.ascent:null});
}
export function normalize(catalog,rows){
 const base=project(catalog);check(rows instanceof Map&&rows.size===base.rows.length,'INVENTAIRE');
 const out=catalog.manifest.activities.map(a=>{
  const r=rows.get(a.primary.id),key=JSON.parse(a.reviewKey);
  check(r&&r.source===a.primary.source&&r.kind===a.kind&&r.start===key[0]&&r.timerMs===key[2],'RAPPROCHEMENT');
  return {startMs:epoch+r.start*1000,kind:r.kind,timerMs:r.timerMs,elapsedMs:key[1],distanceCm:key[3],ascentMeters:r.ascentMeters}
 }).sort((a,b)=>a.startMs-b.startMs);
 return {schema:'R23G-periods-v1',rows:out,archiveCompletenessKnown:false,fitnessChangeInferred:false,activationAuthorized:false};
}
function monthKeys(first,last){
 const a=[];let y=+first.slice(0,4),m=+first.slice(5);
 while(a.length<1500){const k=y+'-'+String(m).padStart(2,'0');a.push(k);if(k===last)return a;if(++m===13){m=1;y++}}
 throw Error('PERIODE');
}
function sum(rows){
 const metric=(key)=>{const a=rows.filter(r=>r[key]!==null);return {known:a.length,total:a.length?a.reduce((s,r)=>s+r[key],0):null}};
 return {count:rows.length,timerMs:rows.reduce((s,r)=>s+r.timerMs,0),elapsedMs:rows.reduce((s,r)=>s+r.elapsedMs,0),distance:metric('distanceCm'),ascent:metric('ascentMeters')};
}
export function periods(view,{kind='road',unit='month',year='all',today}){
 check(view?.schema==='R23G-periods-v1'&&[...types,'all'].includes(kind)&&['month','year'].includes(unit)&&(year==='all'||/^\d{4}$/.test(year))&&/^\d{4}-\d{2}$/.test(today),'FILTRE');
 const rows=view.rows,months=monthKeys(parisMonth(rows[0].startMs),parisMonth(rows.at(-1).startMs)),latest=months.at(-1);
 const keys=[...new Set(months.map(m=>unit==='year'?m.slice(0,4):m))].filter(k=>year==='all'||k.startsWith(year));
 return keys.map(k=>{
  const r=rows.filter(r=>(kind==='all'||r.kind===kind)&&parisMonth(r.startMs).startsWith(k));
  return {key:k,...sum(r),boundary:k===(unit==='year'?months[0].slice(0,4):months[0])||k===(unit==='year'?latest.slice(0,4):latest),ongoing:k===today.slice(0,k.length),types:Object.fromEntries(types.map(t=>[t,sum(r.filter(x=>x.kind===t)).count])),rows:r};
 });
}
export function narrative(p,kind){
 if(!p.count)return 'Aucune activité enregistrée pour cette période et ce filtre. Cela ne prouve pas une absence d’activité.';
 const scope=kind==='all'?'tous types confondus':kindNames[kind],f=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
 return p.count+' activité(s) '+scope+' · '+f.format(p.timerMs/3600000)+' h au chronomètre déclaré. '+(p.distance.known?'Distance connue : '+f.format(p.distance.total/100000)+' km ('+p.distance.known+'/'+p.count+'). ':'Distance indisponible. ')+(p.ascent.known?'Dénivelé positif déclaré : '+f.format(p.ascent.total)+' m ('+p.ascent.known+'/'+p.count+').':'Dénivelé indisponible.')+' Les volumes ne démontrent pas à eux seuls une évolution de la condition physique.';
}
