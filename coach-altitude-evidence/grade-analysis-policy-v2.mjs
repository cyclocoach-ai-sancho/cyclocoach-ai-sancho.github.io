// R32O1 (21/12/2026): the user's explicit signed slope threshold for descriptive
// analysis, applied BEFORE display rounding. Not D63 road-grade qualification.
// Keep the original eight labels/band IDs for the upper ranges; near-zero is
// the neutral group with an explicit subcategory, never falsely labelled 0%.
export const policyId='SLOPE-SIGNED-1-V2';
export const labels=Object.freeze(['Descente','0 % / quasi-plat','1–2 %','3–4 %','5–6 %','7–8 %','9–10 %','11 % et +']);
const finite=Number.isFinite;
export function analysisBand(raw,{maxAbs=30}={}){
 if(!finite(raw)||!finite(maxAbs)||maxAbs<=0||Math.abs(raw)>maxAbs)return {raw:null,band:null,kind:'INCONNUE',qualified:false,cadenceTarget:null};
 // Only cancel floating point artefacts below 1e-9 percentage point; no
 // integer/decimal rounding that could promote a real 0.6% to a climb.
 const g=Math.round(raw*1e9)/1e9;
 const band=g<=-1?0:g<1?1:g<2.5?2:g<4.5?3:g<6.5?4:g<8.5?5:g<10.5?6:7;
 const kind=band===0?'DESCENTE':band>=2?'MONTEE':g===0?'PLAT-0':g>0?'QUASI-PLAT-POSITIF':'QUASI-PLAT-NEGATIF';
 return {raw,band,kind,qualified:false,cadenceTarget:null};
}
export function analysisInterval({grade,lower,upper,maxAbs=30}={}){
 const x=analysisBand(grade,{maxAbs}),l=analysisBand(lower,{maxAbs}),u=analysisBand(upper,{maxAbs});
 return {...x,stableBand:x.band!==null&&l.band===x.band&&u.band===x.band&&lower<=grade&&grade<=upper?x.band:null,
  policyId,qualified:false,cadenceTarget:null,activationAuthorized:false,voiceAllowed:false,navigationAuthorized:false};
}
