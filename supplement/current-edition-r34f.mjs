// Extra check for the NEXT full editions. R33B integrity/preflight unchanged.
import {orderedFrontMatter} from './delivery-governance-r33b.mjs';
export const END_CURRENT='FIN DE LA PARTIE COURANTE — la suite est une annexe historique, ne pas en appliquer les statuts';
const marker='## '+END_CURRENT;
export function reviewCurrentPart(markdown,{replacements,expectedActiveIds=[]}={}){
 if(typeof markdown!=='string'||!Array.isArray(replacements)||!Array.isArray(expectedActiveIds))throw Error('DOCUMENT');
 const lines=markdown.split(/\r?\n/),hits=lines.map((l,i)=>l===marker?i:-1).filter(i=>i>=0);
 if(hits.length!==1)return {status:'MARKER-NOT-UNIQUE',semanticEquivalenceProven:false,documentDeliveryAuthorized:false};
 const current=lines.slice(0,hits[0]).join('\n'),historic=lines.slice(hits[0]+1).join('\n'),bytes=new TextEncoder().encode(current).length;
 const issues=[];if(!orderedFrontMatter(current))issues.push('HEADINGS');if(!historic.trim())issues.push('HISTORY-ABSENT');
 const seen=new Set(),ids=new Set(expectedActiveIds);
 for(const r of replacements){
  if(!r||typeof r.oldId!=='string'||!r.oldId||typeof r.newId!=='string'||!r.newId||r.oldId===r.newId||seen.has(r.oldId)||typeof r.reason!=='string'||!r.reason.trim()||!current.includes(r.newId)||!current.includes(r.oldId))issues.push('REPLACEMENT-INVALID');
  else seen.add(r.oldId);
 }
 for(const r of replacements)if(seen.has(r?.newId))issues.push('REPLACEMENT-CHAIN-REQUIRES-DIRECT-CURRENT-TARGET');
 for(const id of ids)if(typeof id!=='string'||!id||!current.includes(id))issues.push('ACTIVE-ID-NOT-IN-CURRENT:'+id);
 return {status:issues.length?'STRUCTURE-REVIEW':'STRUCTURE-VALID-SEMANTIC-REVIEW-REQUIRED',issues,currentBytes:bytes,withinSuggestedSize:bytes>=60*1024&&bytes<=80*1024,overSuggestedSize:bytes>80*1024,neverTruncate:true,semanticEquivalenceProven:false,documentDeliveryAuthorized:false};
}
