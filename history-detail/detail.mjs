import {describe} from '../migration/legacy/banc-r8c2-preuves/sources.mjs';
import {readFIT} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {qualify,selectGate} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {coverage} from '../migration/legacy/banc-r9j-collection/reader.mjs';
const ck=x=>{if(!x)throw Error('FIT')},int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const value=(v,a,b)=>int(v,a,b)?v:null;
export async function inspectPrimary(raw,a){
 ck(raw instanceof Uint8Array&&raw.length>=14&&raw.length<=16*1024*1024&&a?.id===a.primary?.id);
 const d=await describe(raw);ck(d.id===a.primary.id&&d.reviewKey===a.reviewKey&&d.kind===a.kind);
 const m=readFIT(raw.slice().buffer),sessions=m.filter(x=>x.global===18),rows=m.filter(x=>x.global===20);ck(sessions.length===1&&rows.length===d.records);
 const s=sessions[0].fields;
 const declared={ascentMeters:value(s[22],0,30000),descentMeters:value(s[23],0,30000),meanHeart:value(s[16],35,220),maxHeart:value(s[17],35,220),meanCadence:value(s[18],0,200),maxCadence:value(s[19],0,200)};
 // A contradictory pair is not patched using a different source.
 if(declared.meanHeart!==null&&declared.maxHeart!==null&&declared.meanHeart>declared.maxHeart)declared.meanHeart=declared.maxHeart=null;
 if(declared.meanCadence!==null&&declared.maxCadence!==null&&declared.meanCadence>declared.maxCadence)declared.meanCadence=declared.maxCadence=null;
 const gates=selectGate(m),q=qualify(m,a.kind,{gate:gates}),c=coverage(rows);
 ck(q.result.declaredTimerMs===s[8]&&q.result.seconds.observed*1000<=s[8]);
 const counts=c.counts,sec=q.result.seconds;
 return {schema:'R23C-primary-detail-v1',declared,records:c.records,recordsWith:{heart:counts.heart,cadence:counts.cadence,speed:counts.speed,altitude:counts.altitude,gps:counts.gps,power:counts.power},
  clock:{mode:q.mode,ordered:q.ordered,timerMs:s[8],observed:sec.observed,heart:sec.heart,cadence:sec.cadence,positiveCadence:sec.positiveCadence,speed:sec.speed,geometry:sec.roadGeometry},
  integrityVerified:true,source:a.primary.source,alternatePresent:a.alternate!==null,activationAuthorized:false,readOnly:true};
}
