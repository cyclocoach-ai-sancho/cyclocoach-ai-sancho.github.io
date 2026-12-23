// R35K — pre-departure descriptive coverage of exact prepared route profiles.
// No route selection, source substitution, navigation, persistence or coaching.
import {prepareRoutePreview,readPreviewGeometry,PREVIEW_STUDY} from '../r34/route-grade-preview.mjs';
import {POSITION_STUDY} from '../r34/bound-route-preview.mjs';
import {previewWithPersonalEvidence} from '../r34/personal-edge-grade.mjs';
import {analysisBand,labels} from '../grade-analysis-policy-v2.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},finite=Number.isFinite;
const flags=()=>({gradeQualified:false,previewQualified:false,physicalCoverageProven:false,referenceIndependentProven:false,routeChanged:false,automaticSourceSwitch:false,activationAuthorized:false,navigationAuthorized:false,coachPrescriptionActive:false,cadenceTarget:null,voiceAllowed:false});
const ratio=(a,b)=>b>0?a/b:null;
const EPS=.001;
function check(opts){ck(opts.explicit===true&&finite(opts.lookaheadM)&&opts.lookaheadM>=0&&opts.lookaheadM<=PREVIEW_STUDY.maxLookaheadM&&finite(opts.positionWidthM)&&opts.positionWidthM>=0&&opts.positionWidthM<=POSITION_STUDY.maxWidthM,'PROFILE-REVIEW-CONSENT-OR-PILOT')}
export function reviewPreparedProfileCoverage(profile,{explicit=false,personalMask=null,lookaheadM=PREVIEW_STUDY.lookaheadM,positionWidthM=POSITION_STUDY.maxWidthM,signal}={}){
 check({explicit,lookaheadM,positionWidthM});ck(!signal?.aborted,'INTERRUPTED');
 // Use the existing issuer's exact prepared-profile identity, never a copied
 // JSON block list, and the same mask validity check used by R34I.
 readPreviewGeometry(profile,{explicit:true});
 if(personalMask!==null)previewWithPersonalEvidence(profile,null,personalMask,{lookaheadM});
 const blocks=profile.blocks,runs=[],unknownByReason={},metresByKind={},metresByBand=Array(labels.length).fill(0);
 let knownM=0,unknownM=0,unmaskedKnownM=0,observedAltitudeM=0,conflictM=0,corroboratedM=0,uncorroboratedM=0,end=0;
 for(let i=0;i<blocks.length;i++){
  ck(!signal?.aborted,'INTERRUPTED');const b=blocks[i],d=b.endM-b.startM;
  ck(finite(d)&&d>0&&Math.abs(b.startM-end)<EPS&&finite(b.observedM)&&b.observedM>=0&&b.observedM<=d+EPS,'PROFILE-AXIS');
  end=b.endM;observedAltitudeM+=Math.min(d,b.observedM);
  const a=analysisBand(b.grade),known=b.band!==null&&a.band===b.band;
  if(known)unmaskedKnownM+=d;
  const mask=personalMask?.blocks[i];if(mask)ck(Math.abs(mask.startM-b.startM)<EPS&&Math.abs(mask.endM-b.endM)<EPS&&mask.originalBand===b.band,'PERSONAL-MASK-AXIS');
  const conflict=mask?.status==='CONFLICT-REVIEW',effective=known&&!conflict?b.band:null;let unknownReason=null;
  if(conflict)conflictM+=d;
  if(effective===null){
   unknownM+=d;
   unknownReason=conflict?'PERSONAL-CONFLICT':b.observedM<d-EPS?'MISSING-OR-REJECTED-ALTITUDE':'MIXED-THRESHOLD-OR-SHORT-BLOCK';
   unknownByReason[unknownReason]=(unknownByReason[unknownReason]??0)+d
  }else{
   knownM+=d;metresByBand[effective]+=d;metresByKind[a.kind]=(metresByKind[a.kind]??0)+d;
   if(mask?.status==='CORROBORATED-DESCRIPTIVE')corroboratedM+=d;else uncorroboratedM+=d
  }
  // Existing R34B anticipation is band-based, while the neutral subtypes
  // are separately counted above. Do not invent extra transitions.
  const prev=runs.at(-1);
  if(prev&&prev.band===effective)prev.endM=b.endM;
  else runs.push({band:effective,startM:b.startM,endM:b.endM,reasons:new Set()});
  if(unknownReason)runs.at(-1).reasons.add(unknownReason);
 }
 ck(Math.abs(end-profile.distanceM)<EPS&&Math.abs(knownM+unknownM-end)<EPS,'COVERAGE-DENOMINATOR');
 const unknownRanges=[],transitions=[],shortUphillClassRuns=[];let longestKnownM=0,longestUnknownM=0,knownChainM=0,gapsWithDifferentBands=0;
 for(let i=0;i<runs.length;i++){
  const r=runs[i],lengthM=r.endM-r.startM,prev=runs[i-1],next=runs[i+1];
  if(r.band===null){
   unknownRanges.push({startM:r.startM,endM:r.endM,lengthM,reasons:[...r.reasons]});longestUnknownM=Math.max(longestUnknownM,lengthM);knownChainM=0;
   // A difference across a gap does NOT establish where a transition lies.
   if(prev&&next&&prev.band!==null&&next.band!==null&&prev.band!==next.band)gapsWithDifferentBands++;
   continue
  }
  knownChainM+=lengthM;longestKnownM=Math.max(longestKnownM,knownChainM);
  let candidate=null;
  if(prev&&prev.band!==null){
   const predecessorM=prev.endM-prev.startM,maxGeometricLeadM=Math.min(lookaheadM,predecessorM);
   // To fit a whole position proxy interval into the known predecessor and
   // inside lookahead, leave room for its width. Not a real position bound.
   const geometricRoomM=Math.max(0,maxGeometricLeadM-positionWidthM);
   candidate={transitionM:r.startM,fromBand:prev.band,toBand:r.band,predecessorM,maxGeometricLeadM,geometricRoomM,hasConservativeRoom:geometricRoomM>EPS};
   transitions.push(candidate)
  }
  if(r.band>=2&&lengthM<100-EPS)shortUphillClassRuns.push({startM:r.startM,endM:r.endM,lengthM,band:r.band,
   entryStatus:!prev?'ROUTE-START':prev.band===null?'UNKNOWN-PREDECESSOR':candidate?.hasConservativeRoom?'GEOMETRIC-ROOM':'INSUFFICIENT-PILOT-ROOM'})
 }
 return {status:knownM<=EPS?'NO-DESCRIPTIVE-BAND':unknownM<=EPS?'FULL-DESCRIPTIVE-PROFILE':'PARTIAL-DESCRIPTIVE-PROFILE',source:profile.source,mode:profile.mode,
  routeDistanceM:end,observedAltitudeM,knownM,unknownM,knownFraction:ratio(knownM,end),unmaskedKnownM,personalMaskApplied:personalMask!==null,conflictM,corroboratedM,uncorroboratedM,unknownByReason,metresByBand,metresByKind,
  longestKnownM,longestUnknownM,unknownRanges,transitions,transitionCount:transitions.length,transitionsWithConservativeRoom:transitions.filter(t=>t.hasConservativeRoom).length,gapsWithDifferentBands,
  shortUphillClassRuns,shortClassRunCount:shortUphillClassRuns.length,pilot:{lookaheadM,positionWidthM,shortUphillClassRunMExclusive:100},...flags()};
}
// Prepare alternatives on the same ORIGINAL selected item. Keep separate
// axes and datums; coverage fractions are descriptive, never auto-select.
export async function reviewRouteProfileAlternatives({explicit=false,mode,routeId,revision,gpxBytes=null,itemIndex=null,generated=null,terrain=null,explicitTerrain=false,lookaheadM=PREVIEW_STUDY.lookaheadM,positionWidthM=POSITION_STUDY.maxWidthM,signal}={}){
 check({explicit,lookaheadM,positionWidthM});ck(!signal?.aborted,'INTERRUPTED');
 if(mode==='FREE-GPS'){
  ck(gpxBytes===null&&generated===null&&terrain===null,'FREE-GPS-NO-BOUND-ROUTE');
  return {status:'NO-BOUND-ROUTE',mode,candidates:[],selectedSource:null,...flags()}
 }
 const opts={explicit:true,mode,routeId,revision,gpxBytes:gpxBytes instanceof Uint8Array?gpxBytes.slice():gpxBytes,itemIndex,generated:generated===null?null:structuredClone(generated),signal};
 const original=await prepareRoutePreview(opts),summary={explicit:true,lookaheadM,positionWidthM,signal},candidates=[reviewPreparedProfileCoverage(original,summary)];
 let terrainStatus='NOT-PROVIDED';
 if(terrain!==null){
  ck(explicitTerrain===true,'MNT-CONSENTEMENT');
  const alternative=await prepareRoutePreview({...opts,terrain,explicitTerrain:true});
  ck(alternative.identity===original.identity&&alternative.itemIndex===original.itemIndex&&alternative.mode===original.mode&&alternative.routeId===original.routeId&&alternative.revision===original.revision,'ROUTE-IDENTITY');
  terrainStatus=alternative.source==='MNT-CANDIDATE'?'SEPARATE-MNT-CANDIDATE':'NO-MNT-OVERLAY';
  if(alternative.source==='MNT-CANDIDATE')candidates.push(reviewPreparedProfileCoverage(alternative,summary))
 }
 return {status:'PRE-DEPARTURE-DESCRIPTIVE-REVIEW',mode,terrainStatus,candidates,
  comparisonScope:'SEPARATE-PROFILE-AXES-NO-SPLICING',selectedSource:null,physicalCoverageProven:false,...flags()};
}
