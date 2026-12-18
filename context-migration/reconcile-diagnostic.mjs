// R22H2: isolate failures, never relax the historical rules or reveal raw errors.
import {validatePayload} from './bundle.mjs';
import {dayInventory,reconcile,emptyLedger} from './legacy/banc-r10o-local-confirmations/ledger.mjs';
import {summarize,empty} from './legacy/banc-r10s-wellbeing-journal/journal.mjs';
import {availabilityView,emptyAvailability} from './legacy/banc-r11n-disponibilites/availability.mjs';
import {reviewRestored} from './reconcile.mjs';
export const archiveCode=e=>{const codes={
 'ABSENT':'ARCHIVE-ABSENTE','STAGE-STRUCTURE':'ARCHIVE-STRUCTURE','STAGE-INTEGRITE':'ARCHIVE-INTEGRITE','STAGE-PREUVE':'ARCHIVE-PREUVE','BLOCKED':'ARCHIVE-OCCUPEE','INTERRUPTED':'INTERROMPU','DB':'ARCHIVE-LECTURE'
};return Object.hasOwn(codes,e?.message)?codes[e.message]:'ARCHIVE-VALIDATEUR'};
const contextCode=e=>e?.message==='ABSENT'?'CONTEXTE-ABSENT':'CONTEXTE-INTEGRITE';
function intervalCode(catalog,now){
 let short=false,long=false,invalid=false,future=false;
 for(const a of catalog?.manifest?.activities??[]){
  let k;try{k=JSON.parse(a.reviewKey)}catch{invalid=true;continue}
  if(!Array.isArray(k)||k.length!==7||!Number.isSafeInteger(k[0])||k[0]<0||k[0]>0x7fffffff||!Number.isSafeInteger(k[1])||k[1]<=0||k[6]!==a.kind){invalid=true;continue}
  if(k[1]<1000)short=true;if(k[1]>86400000)long=true;if(631065600000+k[0]*1000+k[1]>now)future=true;
 }
 if(invalid)return 'CAL-INTERVALLE-STRUCTURE';
 if(short&&long)return 'CAL-INTERVALLES-BORNES';
 if(short)return 'CAL-INTERVALLE-COURT';
 if(long)return 'CAL-INTERVALLE-LONG';
 if(future)return 'CAL-SEANCE-FUTURE';
 return 'CAL-INTERVALLE';
}
function inventoryCode(e,catalog,now){
 switch(e?.message){
  case 'Catalogue invalide':return 'CAL-CATALOGUE';
  case 'Activité invalide':return 'CAL-ACTIVITE';
  case 'Intervalle invalide':return intervalCode(catalog,now);
  case 'Séance future ou non terminée':return 'CAL-SEANCE-FUTURE';
  case 'Intervalle local invalide':return 'CAL-INTERVALLE-LOCAL';
  case 'Inventaire local divergent':return 'CAL-INVENTAIRE-COMPTE';
  case 'Horodatage invalide':case 'Date locale invalide':return 'CAL-HORLOGE';
  default:return 'CAL-INVENTAIRE';
 }
}
export function diagnoseReview(catalog,p,now){
 let inv;try{validatePayload(p)}catch{return {status:'CONTEXTE-SCHEMA'}}
 try{inv=dayInventory(catalog,now)}catch(e){return {status:inventoryCode(e,catalog,now)}}
 try{reconcile(p.calendar.value??emptyLedger(),inv)}catch{return {status:'CAL-CONFIRMATIONS'}}
 try{summarize(p.wellbeing.value??empty(),now)}catch(e){return {status:e?.message==='Horloge incohérente'?'SENS-HORLOGE':'SENS-VALIDATION'}}
 try{availabilityView(p.availability.value??emptyAvailability(),now)}catch{return {status:'DISPO-VALIDATION'}}
 try{return {status:'VERIFIED',...reviewRestored(catalog,p,now)}}catch{return {status:'RAPPROCHEMENT-PREUVE'}}
}
export async function diagnoseLocal({readCatalogue,readContext,now=()=>Date.now()}){
 let catalog,p;try{catalog=await readCatalogue()}catch(e){return {status:archiveCode(e)}}
 try{p=await readContext()}catch(e){return {status:contextCode(e)}}
 return diagnoseReview(catalog,p,now());
}
