// Read-only projection. Historical FIT entries are never rewritten; a stored
// pending/alternative FIT never creates a second activity by itself.
import {project} from '../../history/view.mjs';
import {validateCoachReportRows} from '../../origin-backup/coach-report-validation-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},epoch=631065600000;
function historical(catalog){
 if(catalog===null)return {rows:[],bySha:new Map()};
 project(catalog); // validate established R23B manifest keys/counts/chronology.
 const bySha=new Map(),rows=catalog.manifest.activities.map(a=>{
  const k=JSON.parse(a.reviewKey),startMs=epoch+k[0]*1000,endMs=startMs+k[1],sha=[...new Set([a.primary.id,...(a.alternate?[a.alternate.id]:[])])];
  for(const s of sha){ck(!bySha.has(s),'CATALOGUE-FIT-AMBIGU');bySha.set(s,a.id)}
  return {logicalId:'FIT:'+a.id,historyId:a.id,nativeId:null,fitHashes:sha,kind:a.kind,startMs,endMs,source:'HISTORICAL-FIT',association:null}
 }).sort((a,b)=>a.startMs-b.startMs);
 return {rows,bySha}
}
function overlaps(sorted,start,end){
 let l=0,r=sorted.length;while(l<r){const m=(l+r)>>1;if(sorted[m].endMs<=start)l=m+1;else r=m}
 const out=[];for(let i=l;i<sorted.length&&sorted[i].startMs<end;i++)out.push(sorted[i]);return out
}
function overlappingNative(headers){
 const x=headers.filter(h=>h.lastAt>h.startAt).slice().sort((a,b)=>a.startAt-b.startAt||a.lastAt-b.lastAt),conflict=new Set();let far=null;
 for(const h of x){if(far&&h.startAt<far.lastAt){conflict.add(h.id);conflict.add(far.id)}if(!far||h.lastAt>far.lastAt)far=h}
 return conflict
}
export async function projectUnifiedCatalogue(catalog,nativeStores,reportStores,{explicit=false,signal}={}){
 ck(explicit===true&&!signal?.aborted,'CONSENTEMENT');const {rows,bySha}=historical(catalog),v=await validateCoachReportRows(nativeStores,reportStores,{signal}),byHistory=new Map(rows.map(x=>[x.historyId,x])),reports=new Map(v.reports.map(x=>[x.id,x])),fits=new Map(v.fitRefs.map(x=>[x.sha256,x])),nativeConflicts=overlappingNative(v.nativeHeaders);
 const historicalCount=rows.length,held=[],additional=[];
 for(const h of v.nativeHeaders){
  ck(!signal?.aborted,'INTERROMPU');const r=reports.get(h.id),fit=r?.fitSha?fits.get(r.fitSha):null,hit=fit?bySha.get(fit.sha256):null,archived=overlaps(rows,h.startAt,h.lastAt);
  const review=(reason)=>held.push({nativeId:h.id,sourceHead:h.head,fitSha:fit?.sha256??null,reason,historyCandidates:archived.map(x=>x.historyId),counted:false});
  if(h.status!=='STOPPED'){review('JOURNAL-NON-CLOS');continue}
  if(nativeConflicts.has(h.id)){review('JOURNAUX-NATIFS-SUPERPOSES');continue}
  if(hit){
   const a=byHistory.get(hit);
   // Exact bytes are already represented by archive primary or alternate. Verify
   // metadata consistency and exclude any other temporal candidate before attach.
   if(a.nativeId||a.kind!==fit.kind||a.startMs!==fit.startMs||a.endMs!==fit.endMs||archived.length!==1||archived[0].historyId!==hit){review('LIEN-HISTORIQUE-A-REVOIR');continue}
   a.nativeId=h.id;a.association={fitSha:fit.sha256,sourceHead:h.head,reportVerified:true};a.source='HISTORICAL-FIT+GPS-NATIVE';
  }else if(archived.length){review('RECOUVREMENT-HISTORIQUE-SANS-FIT-EXACT');continue}
  else additional.push({logicalId:'NATIVE:'+h.id,historyId:null,nativeId:h.id,fitHashes:fit?[fit.sha256]:[],kind:'road',startMs:h.startAt,endMs:h.lastAt,source:fit?'FIT-ORIGINAL+GPS-NATIVE':'GPS-NATIVE',association:fit?{fitSha:fit.sha256,sourceHead:h.head,reportVerified:true}:null,analysisPending:!r})
 }
 const counted=[...rows,...additional].sort((a,b)=>b.startMs-a.startMs);
 const pendingFits=v.fitRefs.filter(f=>!f.associated).map(f=>({sha256:f.sha256,historyId:bySha.get(f.sha256)??null,status:bySha.has(f.sha256)?'ALREADY-REPRESENTED-IN-HISTORY':'ORIGINAL-KEPT-PENDING-REVIEW',countedAsNewActivity:false}));
 ck(new Set(counted.map(x=>x.logicalId)).size===counted.length,'CATALOGUE-DOUBLON');
 return {schema:'CCAI-unified-activity-catalogue-v1',counted,held,pendingFits,summary:{historicalCount,additionalNativeCount:additional.length,linkedHistoricalCount:rows.filter(x=>x.nativeId!==null).length,logicalActivityCount:counted.length,heldNativeCount:held.length,pendingFitCount:pendingFits.length},sourceCataloguePresent:catalog!==null,archiveCompletenessKnown:false,historyRawSourcesReverifiedByThisProjection:false,historySourceMutation:false,aggregateDistance:null,aggregateDuration:null,activationAuthorized:false,navigationAuthorized:false,readOnly:true}
}
