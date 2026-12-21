// R32O: descriptive adaptation of validated R13P thresholds onto the exact
// Lambert-93 progression used by R32N. No fake prescription, MNT, or qualified
// gradient. The selected original trace is not modified.
export const PROFILE_RULES=Object.freeze({portionM:100,maxAltitudeEdgeM:250,minPortionGrade:1,maxGrade:35,minClimbM:300,minGainM:15,minMeanGrade:2,maxPortions:100000,maxClimbs:10000});
const finite=Number.isFinite,eleOK=x=>finite(x)&&x>=-500&&x<=9000,Q=PROFILE_RULES;
export const DISTANCE_BASIS='R32N-Lambert93-projection-v1';
const guards=()=>({distanceBasis:DISTANCE_BASIS,gradeQualified:false,roadElevationProven:false,cadenceTarget:null,voiceAllowed:false,navigationAuthorized:false,activationAuthorized:false});
function empty(status,total=0){return {...guards(),status,source:status==='NO-SOURCE'?'NONE':'GPX-DECLARED',totalM:total,knownM:0,coverage:0,portions:[],climbs:[]}}
export function prepareAltitudeProfile(item,projected,source){
 const total=projected?.total;
 if(!finite(total)||total<=0||!Array.isArray(projected?.segments)||!Array.isArray(item?.segments?.[0]))return empty('REVIEW');
 // R29A5-generated routes have no verified elevation source. Only original
 // imported GPX declared elevations are eligible; no source is inferred.
 if(source!=='imported')return empty('NO-SOURCE',total);
 const pts=item.segments[0],edges=[];let cursor=0;
 for(let i=1;i<pts.length;i++){
  const s=projected.segments[cursor];
  if(s?.i!==i-1){if(pts[i-1].ele!==pts[i].ele)return empty('CONFLICT',total);continue}
  cursor++;const a=pts[i-1].ele,b=pts[i].ele;
  edges.push({start:s.start,end:s.start+s.len,d:s.len,a,b,known:s.len<=Q.maxAltitudeEdgeM&&eleOK(a)&&eleOK(b)});
 }
 if(cursor!==projected.segments.length||!edges.length||Math.abs(edges.at(-1).end-total)>1e-6)return empty('REVIEW',total);
 if(!edges.some(e=>e.known))return empty('NO-ALTITUDE',total);
 if(Math.ceil(total/Q.portionM)>Q.maxPortions)return empty('BUDGET-REVIEW',total);
 const portions=[],climbs=[];let knownM=0,j=0,run=[];
 const flush=()=>{if(!run.length)return;const first=run[0],last=run.at(-1),length=last.end-first.start,gain=last.b-first.a;
  if(length>=Q.minClimbM-1e-6&&gain>=Q.minGainM-1e-6&&100*gain/length>=Q.minMeanGrade-1e-9){
   if(climbs.length>=Q.maxClimbs)return false;
   climbs.push({startM:first.start,endM:last.end,profile:[{m:first.start,ele:first.a},...run.map(s=>({m:s.end,ele:s.b}))]});
  }
  run=[];return true;
 };
 const altitude=(e,m)=>e.a+(e.b-e.a)*Math.max(0,Math.min(1,(m-e.start)/e.d));
 for(let start=0;start<total-1e-6;start+=Q.portionM){
  const end=Math.min(total,start+Q.portionM);
  while(j<edges.length-1&&edges[j].end<=start+1e-8)j++;
  let k=j,known=edges[k].known;
  while(k<edges.length-1&&edges[k].end<end-1e-8){k++;known&&=edges[k].known}
  const a=known?altitude(edges[j],start):null,b=known?altitude(edges[k],end):null;
  const grade=known&&end-start>=30?100*(b-a)/(end-start):null;
  // Drawing and ascent detection are independent: a short final section with
  // both altitudes is drawable, but not a grade. Reject extreme jumps.
  const usable=known&&finite(a)&&finite(b)&&Math.abs(100*(b-a)/(end-start))<=Q.maxGrade&&
    // Also reject implausible individual edges which could cancel across a portion.
    edges.slice(j,k+1).every(e=>Math.abs(100*(e.b-e.a)/e.d)<=Q.maxGrade);
  const s={start,end,a:usable?a:null,b:usable?b:null,grade:usable&&finite(grade)?grade:null};
  portions.push(s);if(usable)knownM+=end-start;
  if(finite(s.grade)&&s.grade>=Q.minPortionGrade)run.push(s);else if(flush()===false)return empty('BUDGET-REVIEW',total);
 }
 if(flush()===false)return empty('BUDGET-REVIEW',total);
 return {...guards(),status:knownM?'PREPARED':'NO-ALTITUDE',source:'GPX-DECLARED',totalM:total,knownM,coverage:knownM/total,portions,climbs};
}
export function altitudeAt(profile,m){
 if(!finite(m)||m<0||m>profile.totalM||!profile.portions.length)return null;
 const i=Math.min(profile.portions.length-1,Math.floor(m/Q.portionM)),p=profile.portions[i];
 if(!p||!finite(p.a)||!finite(p.b)||m<p.start-1e-6||m>p.end+1e-6)return null;
 return p.a+(p.b-p.a)*(m-p.start)/(p.end-p.start);
}
const maxEvents=128,approx=m=>Math.max(0,Math.round(m/10)*10);
export function createAscentObservation(profile,start){
 let last=null,streak=[],active=null,lastNow=start,closed=false,frames=0,losses=0,approachCount=0,entries=0,exits=0,omitted=0;
 const sent=new Set(),encountered=new Set(),events=[];
 function add(kind,now,m,c){if(!finite(now)||now<start)return;const e={kind,elapsedS:Math.round((now-start)/1000),alongM:finite(m)?approx(m):null,climbStartM:c?approx(c.startM):null,climbEndM:c?approx(c.endM):null};if(events.length<maxEvents)events.push(e);else omitted++}
 const fallback=()=>({...guards(),mode:'map',positionM:null,altitudeM:null,climb:null,remainingM:null,approachM:null});
 function loseActive(now){if(active!==null){losses++;add('ASCENT-PROJECTION-PERDUE',now,last?.m,active);active=null}}
 function invalidate(now){if(closed)return fallback();loseActive(now);last=null;streak=[];return fallback()}
 function observe(r,now,accuracy){
  if(closed)return fallback();
  if(!finite(now)||now<=lastNow||!['SUR-TRACE','ARRIVEE-CANDIDATE'].includes(r?.mode)||!finite(r.progressM)||r.progressM<0||r.progressM>profile.totalM+1e-6||!finite(accuracy)||accuracy<=0||accuracy>8)return invalidate(now);
  lastNow=now;const m=Math.min(profile.totalM,r.progressM);
  // Three consistently advancing projected fixes; no credit merely because
  // the old matcher holds a monotonic anchor during a stop/reverse motion.
  if(!last||now-last.t>4000||m-last.m<=1||m-last.m>25*(now-last.t)/1000+15){invalidate(now);last={t:now,m,a:accuracy};streak=[last];return fallback()}
  last={t:now,m,a:accuracy};streak.push(last);if(streak.length>3)streak.shift();
  if(streak.length<3||last.m-streak[0].m<Math.max(8,accuracy+streak[0].a)){loseActive(now);return fallback()}
  const z=altitudeAt(profile,m);
  const c=profile.climbs.find(c=>m>=c.startM&&m<c.endM)??null;
  if(active!==null&&active!==c){exits++;add('ASCENT-FIN-PROJETEE',now,m,active);active=null}
  if(c&&z!==null){if(active!==c){active=c;entries++;encountered.add(c);add('ASCENT-ENTREE-PROJETEE',now,m,c)}frames++;return {...guards(),mode:'ascent',positionM:m,altitudeM:z,climb:c,remainingM:c.endM-m,approachM:null}}
  const next=profile.climbs.find(c=>c.startM>m),d=next?next.startM-m:null;
  // R13N's 20–50 m approach window. Margin avoids crediting ambiguous
  // edge cases. Still only logged, no audio or visual direction instruction.
  if(next&&d-accuracy>=20&&d+accuracy<=50&&!sent.has(next)){sent.add(next);approachCount++;add('ASCENT-APPROCHE-OBSERVEE',now,m,next)}
  return {...fallback(),positionM:z===null?null:m,altitudeM:z,approachM:null};
 }
 function end(){closed=true;last=null;streak=[];active=null}
 function summary(){return {...guards(),status:profile.status,source:profile.source,coverage:profile.coverage,profileDistanceM:Math.round(profile.totalM),knownDistanceM:Math.round(profile.knownM),candidateClimbs:profile.climbs.length,approaches:approachCount,entries,distinctClimbsObserved:encountered.size,projectedExits:exits,ascentFrames:frames,projectionLosses:losses,events:events.map(e=>({...e})),eventsOmitted:omitted,physicalAltitudeVerified:false,terrainValidated:false,rawAltitudeRetained:false,approachVoicePlayed:false}}
 return {observe,invalidate,end,summary};
}
const eventKinds=new Set(['ASCENT-PROJECTION-PERDUE','ASCENT-FIN-PROJETEE','ASCENT-ENTREE-PROJETEE','ASCENT-APPROCHE-OBSERVEE']);
export function safeAltitudeAudit(x){
 const num=v=>Number.isSafeInteger(v)&&v>=0?v:null;
 const ks=['profileDistanceM','knownDistanceM','candidateClimbs','approaches','entries','distinctClimbsObserved','projectedExits','ascentFrames','projectionLosses','eventsOmitted'];
 return {...guards(),status:['NO-SOURCE','NO-ALTITUDE','PREPARED','CONFLICT','REVIEW','BUDGET-REVIEW'].includes(x?.status)?x.status:'NOT-OBSERVED',source:['NONE','GPX-DECLARED'].includes(x?.source)?x.source:null,coverage:finite(x?.coverage)&&x.coverage>=0&&x.coverage<=1?x.coverage:null,...Object.fromEntries(ks.map(k=>[k,num(x?.[k])])),events:Array.isArray(x?.events)?x.events.slice(0,maxEvents).filter(e=>eventKinds.has(e?.kind)&&num(e.elapsedS)!==null).map(e=>({kind:e.kind,elapsedS:num(e.elapsedS),alongM:num(e.alongM),climbStartM:num(e.climbStartM),climbEndM:num(e.climbEndM)})):[],physicalAltitudeVerified:false,terrainValidated:false,rawAltitudeRetained:false,approachVoicePlayed:false};
}
