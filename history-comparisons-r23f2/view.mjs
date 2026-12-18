// Projection of historical R8I/R8J results, never a new score or cadence rank.
export const modes=Object.freeze(['strict','provisional-interior','conditional-candidate']);
export const slopes=Object.freeze(['0 %','1–2 %','3–4 %','5–6 %','7–8 %','9–10 %','11 % et +']);
const bands=['1–59',...Array.from({length:12},(_,i)=>(60+5*i)+'–'+(64+5*i)),'120+'];
export class ReviewError extends Error {}
const ck=(x,code='CHECK')=>{if(!x)throw new ReviewError(code)},nn=x=>Number.isSafeInteger(x)&&x>=0,finite=x=>Number.isFinite(x);
const statuses=['positive-descriptive','negative-descriptive','within-pilot-margin','unstable-or-small'];
function base(g,fine){
 ck(g&&modes.includes(g.mode)&&slopes.includes(g.slope),'MODE-PENTE');
 if(fine)ck(finite(g.gradeCell)&&g.gradeCell>=-.5&&g.gradeCell<=30&&Number.isInteger(g.gradeCell*2)&&finite(g.heartCell)&&g.heartCell>=35&&g.heartCell<=220&&g.heartCell%5===0,'CELLULE-FINE');
 else ck(g.gradeCell===null&&g.heartCell===null,'CELLULE-GENERALE');
 return {mode:g.mode,slope:g.slope,gradeCell:g.gradeCell,heartCell:g.heartCell};
}
function cohort(g,fine){
 const b=base(g,fine);ck(bands.includes(g.cadence)&&[g.observedDays,g.qualifiedDays,g.qualifiedSeconds].every(nn)&&g.qualifiedDays<=g.observedDays&&g.qualifiedSeconds>=60*g.qualifiedDays&&g.descriptiveAvailable===(g.qualifiedDays>=3),'COHORTE-QUALIFICATION');
 const vars=[g.speedKmh,g.vam,g.heart,g.vamPerHeart];
 if(g.descriptiveAvailable){ck(finite(g.speedKmh)&&g.speedKmh>=0&&finite(g.heart)&&g.heart>=35&&g.heart<=220,'COHORTE-MESURES');if(g.slope==='0 %')ck(g.vam===null&&g.vamPerHeart===null,'COHORTE-PLAT');else ck(finite(g.vam)&&g.vam>=0&&finite(g.vamPerHeart)&&g.vamPerHeart>=0,'COHORTE-MONTEE')}
 else ck(vars.every(x=>x===null),'COHORTE-INSUFFISANTE');
 return {...b,cadence:g.cadence,dates:g.qualifiedDays,seconds:g.qualifiedSeconds,available:g.descriptiveAvailable,speed:g.speedKmh,vam:g.vam,heart:g.heart,ratio:g.vamPerHeart};
}
function sensitivity(s,days,available){
 if(s===null){ck(!available||days<4,'SENSIBILITE-ABSENTE');return null}
 ck(available&&days>=4&&statuses.includes(s.status)&&Array.isArray(s.range)&&s.range.length===2&&s.range.every(finite)&&s.range[0]<=s.range[1],'SENSIBILITE-FORMAT');
 return {status:s.status,range:[...s.range]};
}
function pair(g,fine){
 const b=base(g,fine),i=bands.indexOf(g.lower);ck(i>=1&&i<12&&bands[i+1]===g.higher&&nn(g.days)&&nn(g.rides)&&g.rides>=g.days&&g.displayable===(g.days>=3),'PAIRE-QUALIFICATION');
 const flat=g.slope==='0 %',metrics=[g.speedDelta,g.vamDelta,g.heartDelta,g.ratioDelta];
 if(g.displayable){ck(finite(g.speedDelta)&&finite(g.heartDelta),'PAIRE-MESURES');if(flat)ck(g.vamDelta===null&&g.ratioDelta===null,'PAIRE-PLAT');else ck(finite(g.vamDelta)&&finite(g.ratioDelta),'PAIRE-MONTEE')}
 else ck(metrics.every(x=>x===null),'PAIRE-INSUFFISANTE');
 const speedSensitivity=sensitivity(g.speedSensitivity,g.days,g.displayable);
 const vamSensitivity=sensitivity(g.vamSensitivity,g.days,g.displayable&&!flat);
 if(flat)ck(vamSensitivity===null,'PAIRE-SENS-PLAT');
 return {...b,lower:g.lower,higher:g.higher,dates:g.days,rides:g.rides,available:g.displayable,speedDelta:g.speedDelta,vamDelta:g.vamDelta,heartDelta:g.heartDelta,ratioDelta:g.ratioDelta,speedSensitivity,vamSensitivity};
}
export function projectHistory(raw,roadCount){
 ck(raw?.schema==='R8O-history-drift-v1'&&raw.readOnly===true&&raw.primaryCountedOnce===true&&raw.allFitIntegrityVerified===true&&raw.learningEligible===false&&raw.gridChangeAuthorized===false,'PREUVES');
 const h=raw.cadenceHistory,p=raw.pairHistory;
 ck(nn(roadCount)&&h?.roadFiles===roadCount&&nn(h.filesWithCoarse)&&nn(h.filesWithFine)&&h.filesWithFine<=h.filesWithCoarse&&h.filesWithCoarse<=roadCount&&nn(p?.qualifiedRides)&&p.qualifiedRides<=roadCount,'INVENTAIRE');
 ck(h.minDates===3&&h.minSecondsPerDate===60&&h.minBlocksPerDate===3&&h.optimalCadenceDetermined===false&&p.optimalCadenceDetermined===false&&h.gridChangeAuthorized===false&&p.gridChangeAuthorized===false,'SEUILS');
 ck(p.policy?.minSeconds===60&&p.policy.minBlocks===3&&p.policy.minDays===3&&p.policy.maxHeartDifference===5&&p.policy.sensitivityDays===4,'POLITIQUE');
 const out={};
 for(const detail of ['coarse','fine']){
  const a=raw.sports?.[detail],b=raw.pairSports?.[detail];ck(Array.isArray(a)&&Array.isArray(b)&&a.length<=100000&&b.length<=100000,'TABLEAUX');
  const c=a.map(g=>cohort(g,detail==='fine')),d=b.map(g=>pair(g,detail==='fine'));
  const unique=(rows,key)=>new Set(rows.map(g=>JSON.stringify([g.mode,g.slope,g.gradeCell,g.heartCell,...key(g)]))).size===rows.length;
  ck(unique(c,g=>[g.cadence])&&unique(d,g=>[g.lower,g.higher]),'DOUBLON');
  for(const mode of modes){
   const cg=c.filter(x=>x.mode===mode),pg=d.filter(x=>x.mode===mode);
   ck(h[detail]?.[mode]?.groups===cg.length&&h[detail][mode].displayable===cg.filter(x=>x.available).length,'COMPTE-COHORTE');
   ck(p[detail]?.[mode]?.candidates===pg.length&&p[detail][mode].displayable===pg.filter(x=>x.available).length,'COMPTE-PAIRE');
  }
  out[detail]={cohorts:c,pairs:d};
 }
 return {schema:'R23F-history-comparisons-v1',roadCount,withCoarse:h.filesWithCoarse,withFine:h.filesWithFine,qualifiedRides:p.qualifiedRides,...out,activationAuthorized:false,optimalCadence:null,gridChangeAuthorized:false};
}
export function selection(view,{mode,slope,detail}){
 ck(view?.schema==='R23F-history-comparisons-v1'&&modes.includes(mode)&&slopes.includes(slope)&&['coarse','fine'].includes(detail),'FILTRE');
 const filter=g=>g.mode===mode&&g.slope===slope;
 const cohorts=view[detail].cohorts.filter(filter),pairs=view[detail].pairs.filter(filter);
 return {cohorts:cohorts.filter(x=>x.available),pairs:pairs.filter(x=>x.available),cohortCandidates:cohorts.length,pairCandidates:pairs.length};
}
