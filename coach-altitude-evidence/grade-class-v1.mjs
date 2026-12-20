import {bandOf,bands} from './legacy/terrain-guide-g9/range.mjs';
// Distinguish the eight terrain classes from confidence in the grade measurement.
// This module is deliberately non-prescriptive; it cannot authorize a live target.
export const gradeClasses=Object.freeze(bands.map((label,id)=>Object.freeze({id,label})));
const finite=Number.isFinite;
export function classifyGrade({grade=null,lower=null,upper=null,provenance='unknown'}={}){
 const valid=finite(grade)&&Math.abs(grade)<=25,band=valid?bandOf(grade):null;
 const intervalValid=valid&&finite(lower)&&finite(upper)&&lower<=grade&&grade<=upper&&Math.abs(lower)<=25&&Math.abs(upper)<=25;
 const stable=intervalValid&&bandOf(lower)===band&&bandOf(upper)===band;
 const candidate=band===null?null:gradeClasses[band];
 return {candidate,intervalValid,stableBand:stable?candidate:null,provenance:['unknown','fit','mnt','road-reference'].includes(provenance)?provenance:'unknown',
  // Even a declared reference provenance is not a verified qualification.
  qualified:false,gradeTarget:null,cadenceTarget:null,activationAuthorized:false,voiceAllowed:false,navigationAuthorized:false};
}
// A complete future cadence profile must explicitly cover every class, including
// a separate descent-pedalling range. Missing ranges are NOT supplied by defaults.
export function reviewCadenceProfile({objectiveId=null,phaseId=null,revision=null,entries}={}){
 const byBand=new Map(),errors=[];
 if(typeof objectiveId!=='string'||!/^[A-Z][A-Z0-9_-]{1,63}$/.test(objectiveId)||typeof phaseId!=='string'||!/^[A-Z][A-Z0-9_-]{1,63}$/.test(phaseId)||typeof revision!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(revision))errors.push('OBJECTIF-PHASE-OU-REVISION-ABSENT');
 if(!Array.isArray(entries))entries=[];
 for(const a of entries){if(!Number.isInteger(a?.band)||a.band<0||a.band>=gradeClasses.length||byBand.has(a.band)){errors.push('CLASSE-INVALIDE-OU-DUPLIQUEE');continue}
  const r=a.range;const valid=Array.isArray(r)&&r.length===2&&r.every(x=>Number.isInteger(x)&&x>0&&x<=220)&&r[0]<r[1];byBand.set(a.band,valid?Object.freeze([...r]):null);
 }
 const rows=gradeClasses.map(c=>({...c,rangeCandidate:byBand.get(c.id)??null,pedallingOnly:c.id===0}));
 return {objectiveId,phaseId,revision,rows,missing:rows.filter(r=>!r.rangeCandidate).map(r=>r.id),complete:errors.length===0&&rows.every(r=>r.rangeCandidate!==null),errors,
  qualified:false,cadenceTarget:null,activationAuthorized:false,voiceAllowed:false};
}

// An objective, its revision, and the same slope class must be explicit; never fall back to another profile.
export function selectRangeCandidate(profile,context){
 if(!profile?.complete||profile.objectiveId!==context?.objectiveId||profile.phaseId!==context?.phaseId||profile.revision!==context?.revision||!Number.isInteger(context?.band)||context.band<0||context.band>7)return null;
 const c=profile.rows[context.band];return c?.id===context.band&&Array.isArray(c.rangeCandidate)?[...c.rangeCandidate]:null;
}
