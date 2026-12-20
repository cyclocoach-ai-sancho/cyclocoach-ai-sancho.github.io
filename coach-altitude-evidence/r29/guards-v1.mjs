import {gradeClasses,reviewCadenceProfile,selectRangeCandidate} from '../grade-class-v1.mjs';
import {ceiling} from '../cadence-feasibility-v1.mjs';
const safe=()=>({cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false});
const finite=Number.isFinite, id=x=>typeof x==='string'&&/^[A-Z][A-Z0-9_-]{1,63}$/.test(x);
export function cadenceState({linked=false,fresh=false,rpm=null,zeroCorroborated=false,moving=null}={}){
 if(linked!==true||fresh!==true||!finite(rpm)||rpm<0||rpm>220)return {kind:'UNKNOWN',rpm:null,...safe()};
 if(rpm===0){if(zeroCorroborated!==true)return {kind:'UNKNOWN',rpm:null,...safe()};return {kind:moving===true?'COASTING-MEASURED':'ZERO-MEASURED',rpm:0,...safe()}}
 return {kind:'PEDALLING-MEASURED',rpm,...safe()};
}
export function guardedCeiling(args,reading){
 const state=cadenceState(reading);
 if(state.kind!=='PEDALLING-MEASURED')return {reason:state.kind,physicalMaxRpm:null,rangeCandidate:null,shadowAction:null,...safe()};
 return ceiling({...args,actualCadence:state.rpm});
}
// Registry is explicit; no invented objectives, phases, cadence ranges or fallback.
// Existing R28D strict completeness policy retained for each named objective/phase.
export function reviewMatrix({objectives,phases,revision,profiles}={}){
 if(!Array.isArray(objectives)||!Array.isArray(phases)||!objectives.length||!phases.length||objectives.length>100||phases.length>100||objectives.some(x=>!id(x))||phases.some(x=>!id(x))||new Set(objectives).size!==objectives.length||new Set(phases).size!==phases.length||typeof revision!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(revision)||!Array.isArray(profiles))throw Error('REGISTRE');
 const map=new Map();
 for(const p of profiles){if(!objectives.includes(p?.objectiveId)||!phases.includes(p?.phaseId)||p.revision!==revision)throw Error('PROFIL-HORS-REGISTRE');const k=p.objectiveId+'|'+p.phaseId;if(map.has(k))throw Error('PROFIL-DUPLIQUE');map.set(k,reviewCadenceProfile(p))}
 const rows=[];
 for(const objectiveId of objectives)for(const phaseId of phases)for(const {id:band,label} of gradeClasses){
  const ctx={objectiveId,phaseId,revision,band},p=map.get(objectiveId+'|'+phaseId);
  rows.push({...ctx,label,rangeDeclared:p?.rows[band]?.rangeCandidate??null,rangeCandidate:selectRangeCandidate(p,ctx),...safe()});
 }
 return {rows,missing:rows.filter(r=>r.rangeDeclared===null).length,blocked:rows.filter(r=>r.rangeCandidate===null).length,...safe()};
}
