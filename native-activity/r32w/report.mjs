// Complete 12-rubric structure; values only where evidence exists.
// No fictitious objective, training score or physiologic conclusion.
import {verifyJournal} from '../r32r/journal.mjs';
import {analyzeNativeActivity} from '../r32r/analysis.mjs';
import {analyzeNativeAltitude} from '../r32v/altitude-native.mjs';
import {inspectFitOriginal,reviewFitAgainstStore,fitSportProfile} from './fit-reconciliation.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite,flags=()=>({gradeQualified:false,activationAuthorized:false,navigationAuthorized:false,coachPrescriptionActive:false,cadenceTarget:null});
export const RUBRICS=Object.freeze(['resume','note','respect-grille','fc','vitesse-vam-pentes','vam-fc','efficience','palmares','points-positifs','points-a-travailler','conclusion','courbes']);
export const LABELS=Object.freeze(['Résumé','Note de réalisation','Respect de la grille','Fréquence cardiaque','Vitesse et VAM par pente','Ratio VAM/FC','Efficience','Palmarès','Points positifs','Points à travailler','Conclusion du coach','Courbes comparatives']);
const rubric=(i,status,data,reasons=[])=>({id:RUBRICS[i],title:LABELS[i],status,data,reasons});
export const REPORT_RULES=Object.freeze({maxHistory:12,maxHistoryGradeDiff:.5,maxHistoryAltitudeDiffM:150,maxHistoryHeartDiff:5});
const Q=REPORT_RULES,notAvailable='DONNEES-INSUFFISANTES';
async function nativeProfile(journal,signal){
 const v=await verifyJournal(journal.header,journal.rows);ck(v.header.status==='STOPPED','ACTIVITY-NOT-SAVED');ck(!signal?.aborted,'INTERROMPU');
 const base=await analyzeNativeActivity(v.header,v.rows),relief=await analyzeNativeAltitude(v.header,v.rows,{signal});
 const points=new Map(v.rows.filter(r=>r.event.kind==='SAMPLE').map(r=>[r.event.at,r.event.gps.altitudeM]));
 const groups=relief.groups.map(g=>{
  const blocks=relief.windows.filter(w=>w.band===g.id),dist=g.candidateDistanceM;
  return {...g,meanCandidateGrade:dist?blocks.reduce((n,w)=>n+w.rawGrade*w.distanceM,0)/dist:null,
   endpointMeanAltitudeM:dist?blocks.reduce((n,w)=>n+(points.get(w.startAt)+points.get(w.endAt))/2*w.distanceM,0)/dist:null,
   kinds:[...new Set(blocks.map(w=>w.kind))],method:relief.method}
 });
 return {header:v.header,base,relief,groups}
}
function compareNative(current,previous){
 const out=[];
 for(const a of current.groups){
  const b=previous.groups[a.id];if(!a.descriptiveDisplayable||!b.descriptiveDisplayable)continue;
  const compatible=a.kinds.length===1&&b.kinds.length===1&&a.kinds[0]===b.kinds[0]&&finite(a.meanCandidateGrade)&&finite(b.meanCandidateGrade)&&Math.abs(a.meanCandidateGrade-b.meanCandidateGrade)<=Q.maxHistoryGradeDiff&&finite(a.endpointMeanAltitudeM)&&finite(b.endpointMeanAltitudeM)&&Math.abs(a.endpointMeanAltitudeM-b.endpointMeanAltitudeM)<=Q.maxHistoryAltitudeDiffM;
  const heartComparable=finite(a.heart.mean)&&finite(b.heart.mean)&&Math.abs(a.heart.mean-b.heart.mean)<=Q.maxHistoryHeartDiff;
  const delta=(x,y)=>finite(x)&&finite(y)?x-y:null;
  out.push({band:a.id,label:a.label,referenceId:previous.header.id,referenceAt:previous.header.startAt,currentAt:current.header.startAt,source:'GPS-RECORDED-ALTITUDE',status:compatible&&heartComparable?'APPROXIMATIVE':'DESCRIPTIVE-ONLY',identityOfRouteRequired:false,conditionsControlled:false,gradeQualified:false,
   current:{grade:a.meanCandidateGrade,altitudeM:a.endpointMeanAltitudeM,ms:a.candidateMs,speedKmh:a.speedCandidateKmh,heart:a.heart.mean,cadence:a.cadence.mean},
   reference:{grade:b.meanCandidateGrade,altitudeM:b.endpointMeanAltitudeM,ms:b.candidateMs,speedKmh:b.speedCandidateKmh,heart:b.heart.mean,cadence:b.cadence.mean},
   differences:{speedKmh:delta(a.speedCandidateKmh,b.speedCandidateKmh),heart:delta(a.heart.mean,b.heart.mean),cadence:delta(a.cadence.mean,b.cadence.mean)},fitnessChangeInferred:false})
 }return out
}
function compareFitHistory(n,current,history){
 const rows=[];
 for(const h of history)for(let band=0;band<8;band++){
  const ref=h.profile.slopes.groups[band],now=current?.slopes.groups[band]??n.groups[band];
  if(!ref.displayable||!(current?now.displayable:now.descriptiveDisplayable))continue;
  const a={speedKmh:current?now.speed:now.speedCandidateKmh,heart:current?now.heart:now.heart.mean,cadence:current?now.cadence:now.cadence.mean,vam:current?now.vam:null,seconds:current?now.seconds:now.candidateMs/1000};
  const b={speedKmh:ref.speed,heart:ref.heart,cadence:ref.cadence,vam:ref.vam,seconds:ref.seconds};
  const delta=(x,y)=>finite(x)&&finite(y)?x-y:null;
  rows.push({band,label:ref.slope,referenceFitSha:h.fit.sha256,referenceAt:h.fit.startMs,currentAt:n.header.startAt,source:current?'FIT-ORIGINAL':'GPS-NATIVE-VS-FIT',status:'DESCRIPTIVE-ONLY',identityOfRouteRequired:false,methodsEquivalent:!!current,conditionsControlled:false,gradeQualified:false,current:a,reference:b,differences:{speedKmh:delta(a.speedKmh,b.speedKmh),heart:delta(a.heart,b.heart),cadence:delta(a.cadence,b.cadence),vam:current?delta(a.vam,b.vam):null},fitnessChangeInferred:false})
 }return rows
}
function subsetRecords(current,history){
 if(!current)return null;
 const candidates=[{profile:current},...history];
 const metric=key=>{const values=candidates.map(x=>({value:x.profile.declared[key],sha256:x.profile.sha256})).filter(x=>finite(x.value));if(!values.length)return null;const max=values.reduce((a,b)=>Math.max(a,b.value),0);return {max,sourceFits:values.filter(x=>x.value===max).map(x=>x.sha256),observations:values.length}};
 return {declaredDistanceM:metric('distanceM'),declaredAscentM:metric('ascentM'),declaredTimerMs:metric('timerMs'),allTimeRecord:false,sourceSubsetCount:candidates.length}
}
function graphs(native,comparisons,fit){
 // Points have original observed block boundaries; no gap interpolation.
 const trajectory=native.relief.windows.map(w=>({fromMs:w.startAt-native.header.startAt,toMs:w.endAt-native.header.startAt,grade:w.rawGrade,band:w.band,kind:w.kind,stableIndicative:w.indicativeInterval?.stableBand===w.band}));
 const slope=native.groups.map(g=>({id:g.id,label:g.label,seconds:g.candidateMs/1000,speedKmh:g.speedCandidateKmh,heart:g.heart.mean,cadence:g.cadence.mean,vam:null}));
 const fitBands=fit?fit.slopes.groups.map((g,id)=>({id,label:g.slope,seconds:g.seconds,speedKmh:g.speed,heart:g.heart,cadence:g.cadence,vam:g.vam,vamPerHeart:g.ratio})):null;
 return {native:{trajectory,connectGaps:false,slope,source:'GPS-RECORDED-ALTITUDE'},fit:fitBands?{slope:fitBands,source:'FIT-ORIGINAL',method:'R23E-fit-slopes-v2'}:null,comparisons,compareMethodsAsEquivalent:false,fitnessChangeInferred:false}
}
function makeReport(n,refs,fit,association,fitReview,historicalFits){
 const {base:b,relief:r,groups:g}=n,comparison=[...refs.flatMap(p=>compareNative(n,p)),...compareFitHistory(n,fit,historicalFits)],withSlope=g.some(x=>x.descriptiveDisplayable);
 const native={source:'GPS-NATIVE',sourceHead:n.header.head,elapsedMs:b.elapsedMs,recordingMs:b.recordingMs,rollingMs:b.rollingMs,pausedMs:b.pausedMs,interruptedMs:b.interruptedMs,unknownMotionMs:b.unknownMotionMs,observedDistanceM:b.observedDistanceM,totalDistanceM:null,observedSpeedKmh:b.rollingMs?3600*b.observedDistanceM/b.rollingMs:null,observedCoarseAscentM:r.observedCoarseAscentM,observedCoarseDescentM:r.observedCoarseDescentM,totalAscentM:null,totalDescentM:null};
 const issues=[];if(b.unknownMotionMs>0)issues.push('ROULAGE-NON-OBSERVE');if(!b.heart.observedMs)issues.push('FC-ABSENTE');if(!b.cadence.observedMs)issues.push('CADENCE-ABSENTE');if(r.candidateSlopeCoverage!==1)issues.push('PENTE-PARTIELLE-OU-INCONNUE');if(!r.indicativeStableDistanceM)issues.push('PENTE-NON-STABILISEE');if(!comparison.length)issues.push('HISTORIQUE-COMPARABLE-NON-DISPONIBLE');if(fitReview&&!association)issues.push('FIT-NON-ASSOCIE');
 const facts=[];if(b.rollingMs>0)facts.push('DISTANCE-DE-ROULAGE-OBSERVEE');if(b.heart.observedMs)facts.push('FC-OBSERVEE');if(b.cadence.observedMs)facts.push('CADENCE-OBSERVEE');if(r.candidateSlopeDistanceM)facts.push('RELIEF-DESCRIPTIF-DISPONIBLE');
 const fitRatio=fit?.slopes.groups.map((x,id)=>({id,label:x.slope,value:x.ratio,pairedSeconds:x.pairedHeartSeconds,pairedBlocks:x.pairedHeartBlocks}))??null;
 const source=fit?'FIT-ORIGINAL-REFERENCE-NATIVE-COMPLEMENT':'GPS-NATIVE-PARTIEL';
 const rubrics=[
  rubric(0,'OBSERVATIONS-PARTIELLES',{native,fit:fit?.declared??null,sportReference:source,weather:null,sensations:null,fitReview:fitReview?{status:fitReview.status,fitSha256:fitReview.fitSha256}:null},['METEO-ET-RESSENTI-NON-FOURNIS']),
  rubric(1,'NON-APPLICABLE',{scoreOutOf10:null,objective:null},['SORTIE-LIBRE-SANS-OBJECTIF']),
  rubric(2,'NON-APPLICABLE',{plannedCadence:null,actualCadence:b.cadence,positiveCadence:b.positiveCadence,respectPercent:null},['AUCUNE-GRILLE-PRESCRITE']),
  rubric(3,b.heart.observedMs||fit?.observations.heart.seconds?'OBSERVE':'NON-EVALUABLE',{native:b.heart,nativeRecordingMs:b.recordingMs,fit:fit?.observations.heart??null,source},['PAS-DE-CONCLUSION-PHYSIOLOGIQUE']),
  rubric(4,withSlope||fit?.slopes.geometrySeconds?'DESCRIPTIF':'NON-EVALUABLE',{native:g,nativeCoverage:r.candidateSlopeCoverage,neutral:r.neutral,fit:fit?.slopes??null,qualifiedRoadGrade:false},['VAM-NATIVE-NON-QUALIFIEE','RELIEF-DE-CHAUSSEE-NON-QUALIFIE']),
  rubric(5,fitRatio?.some(x=>finite(x.value))?'DESCRIPTIF-FIT':'NON-EVALUABLE',{native:null,fit:fitRatio},['AUCUN-RATIO-NATIF-INVENTE']),
  rubric(6,comparison.length?'COMPARAISONS-DESCRIPTIVES':'NON-EVALUABLE',{comparisons:comparison,optimalCadence:null,physiologicalEfficiency:null},['CONDITIONS-NON-CONTROLEES','AUCUN-WATT-ROUTE-DEDUIT']),
  rubric(7,fit?'PALMARES-SOUS-ENSEMBLE':'NON-EVALUABLE',{absoluteRecord:null,historySubsetCount:refs.length+historicalFits.length,comparisonCandidates:comparison.length,fitSubsetRecords:subsetRecords(fit,historicalFits)},['INVENTAIRE-HISTORIQUE-COMPLET-NON-PROUVE','MESURES-PARTIELLES']),
  rubric(8,facts.length?'FAITS-OBSERVES':'NON-EVALUABLE',{facts},['PAS-DE-JUGEMENT-SANS-OBJECTIF']),
  rubric(9,'QUALITE-DES-DONNEES',{issues,sportWeaknesses:null},['NE-PAS-PENALISER-LACUNES-OU-INTERRUPTIONS']),
  rubric(10,'BILAN-PROVISOIRE',{sportReference:source,objective:null,trainingRecommendation:null,nextPriority:issues.length?'COMPLETER-OU-QUALIFIER-LES-DONNEES':'CONSERVER-OBSERVATIONS',fitnessChangeInferred:false},['PRESCRIPTION-ET-RECUPERATION-NON-EVALUEES']),
  rubric(11,'SERIES-DESCRIPTIVES',graphs(n,comparison,fit),['COURBES-SANS-INTERPOLATION-DES-LACUNES','EVOLUTION-DESCRIPTIVE-SEULEMENT'])
 ];
 ck(rubrics.length===12&&new Set(rubrics.map(x=>x.id)).size===12,'RUBRIQUES');
 return {schema:'CCAI-native-coach-report-v1',id:n.header.id,sourceHead:n.header.head,startMs:n.header.startAt,mode:'FREE-GPS',savedActivity:true,rubricCount:12,structureComplete:true,analysisComplete:false,trainingAssessment:'NOT-APPLICABLE',sportReference:source,logicalActivityCount:1,
  fitAssociation:association,fitReview:fitReview?{status:fitReview.status,fitSha256:fitReview.fitSha256}:null,historyRefs:refs.map(p=>({id:p.header.id,sourceHead:p.header.head})),historicalFitRefs:historicalFits.map(x=>x.fit.sha256),rubrics,...flags()}
}
// Recomputable from verified original sources. Use explicit confirmation of
// the exact FIT digest and the unique full-inventory concordance, not name.
export async function analyzeSavedCoachReport(store,id,{explicit=false,fitBytes=null,confirmFitSha=null,historyIds=[],historicalFitBytes=[],signal}={}){
 ck(explicit===true&&typeof store?.read==='function'&&Array.isArray(historyIds)&&historyIds.length<=Q.maxHistory&&new Set(historyIds).size===historyIds.length&&!historyIds.includes(id)&&Array.isArray(historicalFitBytes)&&historicalFitBytes.length+historyIds.length<=Q.maxHistory,'CONSENTEMENT-OU-HISTORIQUE');
 ck(!signal?.aborted,'INTERROMPU');const j=await store.read(id);ck(j?.header?.id===id,'ACTIVITY-ABSENT');const n=await nativeProfile(j,signal),refs=[];
 for(const ref of historyIds){ck(!signal?.aborted,'INTERROMPU');const p=await store.read(ref);ck(p?.header?.id===ref,'HISTORIQUE-ABSENT');const h=p.header;
  // Do not compare overlapping recordings as different rides.
  ck(h.lastAt<n.header.startAt,'HISTORIQUE-TEMPS-OU-DOUBLON');const profile=await nativeProfile(p,signal);ck(refs.every(x=>x.header.lastAt<profile.header.startAt||profile.header.lastAt<x.header.startAt),'HISTORIQUE-RECOUVREMENT');refs.push(profile)
 }
 refs.sort((a,b)=>a.header.startAt-b.header.startAt);
 let fit=null,review=null,association=null;
 if(fitBytes!==null){const f=await inspectFitOriginal(fitBytes,{explicit:true,signal});review=await reviewFitAgainstStore(store,f,{explicit:true,signal});
  if(confirmFitSha!==null){ck(confirmFitSha===f.sha256&&review.status==='UNIQUE-CANDIDATE'&&review.candidate.nativeId===id&&review.candidate.sourceHead===n.header.head,'FIT-ASSOCIATION-REFUSEE');fit=fitSportProfile(f);association={fitSha256:f.sha256,nativeId:id,sourceHead:n.header.head,explicitlyAssociated:true,evidence:review.candidate,originalsPreserved:true,fitCountedSeparately:false}}
 }else ck(confirmFitSha===null,'FIT-ABSENT');
 const historicalFits=[],seen=new Set();let byteBudget=0;
 for(const raw of historicalFitBytes){ck(raw instanceof Uint8Array,'FIT-HISTORIQUE');byteBudget+=raw.length;ck(byteBudget<=32*1024*1024,'FIT-HISTORIQUE-BUDGET');const f=await inspectFitOriginal(raw,{explicit:true,signal});
  ck(f.kind==='road'&&f.ordered&&f.timingMode==='strict'&&f.endMs<n.header.startAt&&!seen.has(f.sha256)&&historicalFits.every(x=>x.fit.endMs<f.startMs||f.endMs<x.fit.startMs)&&refs.every(x=>x.header.lastAt<f.startMs||f.endMs<x.header.startAt),'FIT-HISTORIQUE-DOUBLON-OU-NON-COMPARABLE');
  // A FIT overlapping any native journal must be reconciled, never treated as another ride.
  const hReview=await reviewFitAgainstStore(store,f,{explicit:true,signal});ck(hReview.status==='DISTINCT-TIME','FIT-HISTORIQUE-A-RAPPROCHER');seen.add(f.sha256);historicalFits.push({fit:f,profile:fitSportProfile(f)})
 }
 historicalFits.sort((a,b)=>a.fit.startMs-b.fit.startMs);
 ck(!signal?.aborted,'INTERROMPU');return makeReport(n,refs,fit,association,review,historicalFits)
}
