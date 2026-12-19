import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {readFIT,records} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {selectGate,qualify} from '../migration/legacy/banc-r8h-durees/timing.mjs';
import {geometryBlocks,candidatesFromBlocks} from '../climb-catalog/segments-v2.mjs';
import {projectDemand} from '../climb-demand/view.mjs';
import {listGroups,compareGroup} from '../climb-comparisons/view.mjs';
import {analyzePacing} from '../climb-pacing/view.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)},close=(a,b)=>Math.abs(a-b)<1e-5;
export function overview(catalog,profile){
 const demand=projectDemand(catalog,profile),groups=listGroups(catalog);
 ck(catalog.passages===catalog.evidence.reduce((s,g)=>s+g.passages.length,0)+catalog.unlocated+catalog.ambiguous&&groups.length===catalog.repeated&&demand.groups===catalog.groups.length,'CONCORDANCE');
 const comparable=groups.filter(g=>compareGroup(catalog,g.index,g.count-1).comparisons.length>0).length;
 return {schema:'R24F-hub-v1',roadCount:catalog.roadCount,withGeometry:catalog.withGeometry,withPassages:catalog.withPassages,passages:catalog.passages,groups:catalog.groups.length,repeated:groups.length,comparable,unlocated:catalog.unlocated,ambiguous:catalog.ambiguous,eligibleDemand:demand.eligibleGroups,classified:demand.classified,activationAuthorized:false,roadGradeVerified:false};
}
export function gradeBand(x){return x< -1?'descente':x<2?'faible':x<5?'2–5 %':x<8?'5–8 %':'8 % et +'}
export function rideProfile(raw,a,expected,{active=()=>true}={}){
 const b=raw.slice().buffer;checkEnvelope(b);const m=readFIT(b),gate=selectGate(m),q=qualify(m,a.kind,{gate,active}),rows=records(m),blocks=geometryBlocks(rows,a.kind==='road'&&q.ordered?gate.windows:[],active),passages=candidatesFromBlocks(blocks,a.primary.id,gate.mode),pacing=analyzePacing(raw,a.kind,a.primary.id,{active});
 ck(blocks.reduce((s,x)=>s+x.seconds,0)<=q.result.seconds.roadGeometry,'GEOMETRIE');
 ck(expected.length===passages.length&&pacing.passages.length===passages.length,'PASSAGES');
 passages.forEach((p,i)=>{const e=expected[i],f=pacing.passages[i];ck(p.passageKey===e.passageKey&&p.mode===e.mode&&p.seconds===e.seconds&&close(p.meters,e.meters)&&close(p.netRise,e.netRise)&&close(p.from,f.from)&&close(p.to,f.to),'PASSAGE')});
 const byTime=new Map(rows.map(r=>[r.time,r])),segments=[];let prior=null;
 for(const x of blocks){
  const first=byTime.get(x.start),last=byTime.get(x.end);
  ck(Number.isFinite(first?.alt)&&Number.isFinite(last?.alt)&&close(last.alt-first.alt,x.rise),'ALTITUDE');
  const contiguous=prior&&prior.end===x.start&&prior.window===x.window&&close(prior.to,x.from);
  segments.push({from:x.from,to:x.to,altFrom:first.alt,altTo:last.alt,grade:x.grade,band:gradeBand(x.grade),breakBefore:!contiguous});prior=x;
 }
 // Only show recorded endpoints of complete accepted blocks. Never connect gaps.
 const axisValid=segments.every((s,i)=>i===0||s.from>=segments[i-1].to-1e-5);
 const distanceCm=JSON.parse(a.reviewKey)[3],end=segments.reduce((n,x)=>Math.max(n,x.to),0),extent=Math.max(distanceCm===null?0:distanceCm/100,end);
 return {schema:'R24F-profile-v1',mode:gate.mode,extent,segments:axisValid?segments:[],axisValid,passages:pacing.passages,geometrySeconds:blocks.reduce((s,x)=>s+x.seconds,0),roadGradeVerified:false,activationAuthorized:false,altitudeSource:'FIT — extrémités de blocs qualifiés'};
}
