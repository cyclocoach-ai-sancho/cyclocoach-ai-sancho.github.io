// R31C: diagnostic only. Field presence is not grade qualification.
import {altitudeEvidence} from './coverage-evidence-v1.mjs';
import {records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {geometryBlocks} from '../climb-catalog/segments-v2.mjs';
import {qualify,selectGate} from '../migration/legacy/banc-r8h-durees/timing.mjs';
const physical=x=>Number.isSafeInteger(x)&&x>=0&&x<=47500;
export function decodeAltitudeField(raw,field){
 if(![2,78].includes(field))throw Error('FIELD');
 if(!Number.isSafeInteger(raw)||raw<0||raw>=(field===2?65535:4294967295))return null;
 return raw/5-500;
}
export function auditRoad(messages){
 const gate=selectGate(messages),q=qualify(messages,'road',{gate}),a=altitudeEvidence(messages,gate,q.ordered,records,geometryBlocks);
 const raw=messages.filter(x=>x.global===20).map(x=>x.fields),decoded=records(messages);
 let legacyDisagreements=0,standardValid=0,enhancedValid=0,standardOnly=0,enhancedOnly=0,neither=0,bothValid=0,conflict=0,standardFallbackPossible=0;
 for(let i=0;i<raw.length;i++){
  const f=raw[i],s=decodeAltitudeField(f[2],2),e=decodeAltitudeField(f[78],78);
  const sv=s!==null&&physical(f[2]),ev=e!==null&&physical(f[78]);
  standardValid+=+sv;enhancedValid+=+ev;bothValid+=+(sv&&ev);standardOnly+=+(sv&&!ev);enhancedOnly+=+(!sv&&ev);neither+=+(!sv&&!ev);conflict+=+(sv&&ev&&Math.abs(f[2]-f[78])>5);
  const expected=decodeAltitudeField(f[78]??f[2],f[78]!=null?78:2);
  if(decoded[i].alt!==expected)legacyDisagreements++;
  if(sv&&!ev&&f[78]!=null)standardFallbackPossible++;
 }
 const reason=!q.ordered?'ORDRE':gate.mode!=='strict'?'CHRONOMETRAGE-NON-STRICT':a.geometryCoverage===null?'GEOMETRIE-INDETERMINEE':a.geometryCoverage<.8?'GEOMETRIE-SOUS-80':'STRICT-COUVERTURE-OK';
 return {...a,standardValid,enhancedValid,bothValid,standardOnly,enhancedOnly,neither,conflict,standardFallbackPossible,legacyDisagreements,reason,gateReason:gate.reason,activationAuthorized:false,roadGradeQualified:false};
}
export function aggregateCoverage(rows){
 const counts=['records','standard','enhanced','both','conflicts','validAltitudeRecords','standardValid','enhancedValid','bothValid','standardOnly','enhancedOnly','neither','conflict','standardFallbackPossible','legacyDisagreements'];
 const sum=Object.fromEntries(counts.map(k=>[k,rows.reduce((n,x)=>n+x[k],0)]));
 const group=k=>rows.reduce((o,x)=>(o[x[k]]=(o[x[k]]??0)+1,o),{});
 return {files:rows.length,...sum,recordCoverage:sum.records?sum.validAltitudeRecords/sum.records:null,completeRecords:rows.filter(x=>x.records>0&&x.validAltitudeRecords===x.records).length,missingRecords:rows.filter(x=>x.validAltitudeRecords===0).length,descriptive80:rows.filter(x=>x.geometryCoverage!==null&&x.geometryCoverage>=.8).length,geometryIndeterminate:rows.filter(x=>x.geometryCoverage===null).length,strictEligible:rows.filter(x=>x.strictEligible).length,modes:group('mode'),reasons:group('reason'),gateReasons:group('gateReason'),activationAuthorized:false,roadGradeQualified:false};
}
