import {selectRangeCandidate} from './grade-class-v1.mjs';
// Physical ceiling, shadow diagnostic only. No assumed engaged cog; no historical gearing inference.
const finite=Number.isFinite;
export const pilotLimits=Object.freeze({seconds:10,marginRpm:5,toleranceRpm:5,maxSpeedSpreadMps:0.6});
const guard=()=>({activationAuthorized:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,gearKnown:false});
export function wheelCalibration(rows){
 // Explicit measured distance and independently counted wheel turns; no inferred gear ratio.
 if(!Array.isArray(rows)||rows.length<3||rows.length>30)return null;
 const x=rows.map(r=>{if(r?.referenceDistanceVerified!==true||r?.wheelTurnsCounted!==true||!finite(r.distanceM)||!Number.isInteger(r.turns)||r.turns<10||!finite(r.distanceBoundM)||r.distanceBoundM<0||r.distanceBoundM>=r.distanceM)return null;return {m:r.distanceM/r.turns,lo:(r.distanceM-r.distanceBoundM)/r.turns,hi:(r.distanceM+r.distanceBoundM)/r.turns}});
 if(x.some(r=>!r||r.lo<1.5||r.hi>2.6))return null;
 const lowerM=Math.min(...x.map(r=>r.lo)),upperM=Math.max(...x.map(r=>r.hi));
 if((upperM-lowerM)/lowerM>.025)return null;
 return {lowerM,upperM,meanM:x.reduce((s,r)=>s+r.m,0)/x.length,segments:x.length,referenceDeclared:true,qualificationProven:false};
}
export function ceiling({samples,calibration,bike,context,profile,actualCadence}={}){
 const fail=reason=>({reason,physicalMaxRpm:null,rangeCandidate:null,shadowAction:null,...guard()});
 if(!calibration||!finite(calibration.lowerM)||!finite(calibration.upperM)||calibration.lowerM<1.5||calibration.upperM>2.6||calibration.lowerM>calibration.upperM||(calibration.upperM-calibration.lowerM)/calibration.lowerM>.025||calibration.referenceDeclared!==true)return fail('CIRCONFERENCE-NON-ETALONNEE');
 if(!Number.isInteger(bike?.smallestChainring)||!Number.isInteger(bike?.largestCog)||bike.smallestChainring<15||bike.smallestChainring>70||bike.largestCog<10||bike.largestCog>80||bike.configurationDeclared!==true)return fail('BRAQUET-NON-DECLARE');
 if(context?.pedalling!==true||context?.descent!==false||context?.strongWind!==false||context?.speedReliable!==true||context?.slopeClassCorroborated!==true||context?.stable!==true)return fail('CONTEXTE-NON-CORROBORE');
 if(!Array.isArray(samples)||samples.length!==11||samples.some((s,i)=>!finite(s?.speedMps)||s.speedMps<=0||s.speedMps>25||!finite(s.t)||(i>0&&s.t-samples[i-1].t!==1000)))return fail('VITESSE-NON-CONTINUE');
 const speeds=samples.map(s=>s.speedMps);if(Math.max(...speeds)-Math.min(...speeds)>pilotLimits.maxSpeedSpreadMps)return fail('VITESSE-INSTABLE');
 const rangeCandidate=selectRangeCandidate(profile,context);if(!rangeCandidate)return fail('OBJECTIF-OU-PROFIL-NON-CORROBORE');
 const average=speeds.slice(1).reduce((a,b)=>a+b,0)/10,ratio=bike.smallestChainring/bike.largestCog;
 const physicalMaxRpm=60*average/(calibration.upperM*ratio),limit=Math.floor(physicalMaxRpm-pilotLimits.marginRpm);
 if(!Array.isArray(rangeCandidate)||rangeCandidate.length!==2||!rangeCandidate.every(x=>Number.isInteger(x)&&x>0&&x<=220)||rangeCandidate[0]>=rangeCandidate[1]||limit<15)return {...fail('PLAGE-NON-DISPONIBLE'),physicalMaxRpm};
 // If the original range is physically unattainable, lower the shadow interval; never increase it.
 const upper=Math.min(rangeCandidate[1],limit),lower=Math.max(15,Math.min(rangeCandidate[0],upper-2));
 if(upper<=lower)return {...fail('PLAFOND-TROP-BAS'),physicalMaxRpm};
 const valid=finite(actualCadence)&&actualCadence>=15&&actualCadence<=220;
 const shadowAction=valid&&actualCadence<lower-pilotLimits.toleranceRpm&&actualCadence<physicalMaxRpm-pilotLimits.marginRpm*2?'EVALUER-BRAQUET-PLUS-FACILE':null;
 return {reason:'ESTIMATION-PHYSIQUE-PILOTE',physicalMaxRpm,rangeCandidate:[lower,upper],shadowAction,smoothedSpeedMps:average,...guard()};
}
