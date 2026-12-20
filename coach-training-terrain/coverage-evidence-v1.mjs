// Separate sensor record availability, descriptive geometry and strict eligibility.
import {summarizeBlocks,policy} from './view.mjs';
const valid=x=>Number.isFinite(x)&&x>=-500&&x<=9000;
const ck=(b,m)=>{if(!b)throw Error(m)};
export function altitudeEvidence(messages,gate,ordered,records,geometryBlocks){
 const raw=messages.filter(m=>m.global===20).map(m=>m.fields),rows=records(messages),declared=messages.find(m=>m.global===18)?.fields?.[9];
 ck(raw.length===rows.length&&Array.isArray(gate?.windows),'DONNEES');
 let standard=0,enhanced=0,validAlt=0,both=0,conflicts=0;
 for(let i=0;i<raw.length;i++){const f=raw[i];if(f[2]!=null)standard++;if(f[78]!=null)enhanced++;if(valid(rows[i].alt))validAlt++;if(f[2]!=null&&f[78]!=null){both++;if(Math.abs(f[2]-f[78])>5)conflicts++}}
 const descriptive=ordered&&gate.windows.length?summarizeBlocks(geometryBlocks(rows,gate.windows),Number.isFinite(declared)?declared/100:null):null;
 const coverage=descriptive?.coverage??null,strictEligible=gate.mode==='strict'&&ordered&&coverage!==null&&coverage>=policy.minCoverage;
 return {records:raw.length,standard,enhanced,both,conflicts,validAltitudeRecords:validAlt,recordCoverage:raw.length?validAlt/raw.length:null,geometryCoverage:coverage,mode:gate.mode,reason:strictEligible?'STRICT-COUVERTURE-OK':!ordered?'ORDRE':gate.mode!=='strict'?'CHRONOMETRAGE-NON-STRICT':'GEOMETRIE-INSUFFISANTE',strictEligible,roadGradeQualified:false,activationAuthorized:false};
}
