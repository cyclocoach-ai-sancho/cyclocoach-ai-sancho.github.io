// Comparative kernel only. Target must be supplied by a verified training plan;
// no prescription, road certification, GPX mutation or navigation authorization.
import {analyze} from '../coach-gpx-review/view.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
const bands=['0 %','1–2 %','3–4 %','5–6 %','7–8 %','9–10 %','11 % et +'];
const bound=(x,min,max)=>finite(x)&&x>=min&&x<=max;
export function compareProposals(items,target){
 ck(Array.isArray(items)&&items.length>=1&&items.length<=12,'LOT');
 ck(target?.practice==='road'&&bound(target.speedKmh,3,70)&&bound(target.minutesMin,1,720)&&bound(target.minutesMax,target.minutesMin,720),'OBJECTIF');
 ck(target.maxAscent==null||bound(target.maxAscent,0,15000),'OBJECTIF-DPLUS');
 ck(target.climb==null||Array.isArray(target.climb.bands)&&target.climb.bands.length>0&&new Set(target.climb.bands).size===target.climb.bands.length&&target.climb.bands.every(x=>bands.slice(1).includes(x))&&bound(target.climb.minKm,0,300),'OBJECTIF-PENTE');
 ck(target.steepMaxKm==null||bound(target.steepMaxKm,0,300),'OBJECTIF-PENTE-MAX');
 const results=[],seen=new Set();let points=0;
 for(const entry of items){
  ck(typeof entry?.id==='string'&&entry.id.length>0&&entry.id.length<=250&&!seen.has(entry.id),'IDENTITE');seen.add(entry.id);
  let profile;try{points+=(entry.item?.segments??[]).reduce((s,a)=>s+(Array.isArray(a)?a.length:0),0);ck(points<=200000,'BUDGET');profile=analyze(entry.item)}catch(e){if(e.message==='BUDGET')throw e;results.push({id:entry.id,status:'TRACE-REFUSEE',reason:['TRACE','COORDONNEES','LACUNE','DISTANCE'].includes(e.message)?e.message:'TRACE',sportsValidated:false,roadValidated:false});continue}
  const minutes=profile.distanceKm/target.speedKmh*60,mid=(target.minutesMin+target.minutesMax)/2,unknownGrade=profile.bands.at(-1).km,checks=[];
  const add=(name,observed,ok,penalty)=>checks.push({name,observed,ok,penalty});
  add('DUREE-ESTIMEE',minutes,minutes>=target.minutesMin&&minutes<=target.minutesMax,Math.abs(minutes-mid)/Math.max(mid,1));
  if(target.maxAscent!=null){const x=profile.rawAscentMetres;add('DPLUS-BRUT-GPX',x,x===null?null:x<=target.maxAscent,x===null?null:Math.max(0,x-target.maxAscent)/Math.max(1,target.maxAscent))}
  if(target.climb){const x=profile.bands.filter(b=>target.climb.bands.includes(b.label)).reduce((s,b)=>s+b.km,0);const ok=x>=target.climb.minKm?true:x+unknownGrade<target.climb.minKm?false:null;add('PENTES-CIBLES',unknownGrade>1e-8?{min:x,max:x+unknownGrade}:x,ok,ok===null?null:Math.max(0,target.climb.minKm-x-unknownGrade)/Math.max(1,target.climb.minKm))}
  if(target.steepMaxKm!=null){const x=profile.bands.filter(b=>bands.slice(4).includes(b.label)).reduce((s,b)=>s+b.km,0);const ok=x>target.steepMaxKm?false:x+unknownGrade<=target.steepMaxKm+1e-8?true:null;add('PENTES-7%-ET-PLUS',unknownGrade>1e-8?{min:x,max:x+unknownGrade}:x,ok,ok===null?null:Math.max(0,x-target.steepMaxKm)/Math.max(1,target.steepMaxKm))}
  const failed=checks.filter(c=>c.ok===false).length,unknown=checks.filter(c=>c.ok===null).length,score=checks.reduce((s,c)=>s+(c.penalty??0),0);
  results.push({id:entry.id,status:failed?'HORS-OBJECTIF':unknown?'A-COMPLETER':'CONFORME-PROFIL',distanceKm:profile.distanceKm,minutes,rawAscentMetres:profile.rawAscentMetres,altitudeCoverage:profile.altitudeCoverage,checks,failed,unknown,score,sportsValidated:failed===0&&unknown===0,roadValidated:false});
 }
 const valid=results.filter(r=>r.status!=='TRACE-REFUSEE').sort((a,b)=>a.failed-b.failed||a.unknown-b.unknown||a.score-b.score||a.id.localeCompare(b.id));
 const best=valid[0]??null;
 return {results,rankedIds:valid.map(r=>r.id),bestId:best?.id??null,selectedId:best?.sportsValidated?best.id:null,sportsProfileValidated:best?.sportsValidated===true,roadValidated:false,weatherChecked:false,navigationAuthorized:false,activationAuthorized:false};
}
