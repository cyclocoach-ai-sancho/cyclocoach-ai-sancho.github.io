import {canonicalLedger} from '../context-migration/legacy/banc-r10p-calendar-backup/backup.mjs';
import {emptyLedger,applySelection,reconcile} from '../context-migration/legacy/banc-r10o-local-confirmations/ledger.mjs';
import {empty,validate,change,summarize} from '../context-migration/legacy/banc-r10s-wellbeing-journal/journal.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export const attestation='all-cycling-sessions-recorded-in-local-days';
export function baseline(context,inventory,digest){
 ck(inventory?.zone==='Europe/Paris'&&inventory.source.length===3&&inventory.source.every(hex)&&hex(digest),'SOURCE');
 const ledger=context.calendar.value??emptyLedger(),journal=context.wellbeing.value??empty();
 canonicalLedger(ledger);validate(journal);
 return {schema:'R25C-pilot-v1',base:[...inventory.source,digest],revision:0,ledger,journal,updatedAt:null};
}
export function checkState(state,seed,now){
 ck(state?.schema==='R25C-pilot-v1'&&Object.keys(state).sort().join('|')==='base|journal|ledger|revision|schema|updatedAt'&&same(state.base,seed.base)&&Number.isSafeInteger(state.revision)&&state.revision>=0,'BASE-OU-REVISION');
 ck(state.revision===0?state.updatedAt===null:safeTime(state.updatedAt)&&state.updatedAt<=now,'HORLOGE');
 canonicalLedger(state.ledger);validate(state.journal);summarize(state.journal,now);
 ck(state.ledger.revision>=seed.ledger.revision&&state.journal.revision>=seed.journal.revision&&state.revision===(state.ledger.revision-seed.ledger.revision)+(state.journal.revision-seed.journal.revision),'REGISTRE');
 if(state.revision===0)ck(same(state,seed),'REGISTRE');
 return state;
}
const safeTime=x=>Number.isSafeInteger(x)&&x>=0;
export function perform(state,seed,inventory,command,now){
 checkState(state,seed,now);
 ck(safeTime(now)&&(state.updatedAt===null||now>=state.updatedAt)&&localDay(now)===inventory.asOf&&command?.expectedRevision===state.revision&&command.explicit===true,'COMMANDE');
 let ledger=state.ledger,journal=state.journal;
 if(command.type==='calendar'){
  ck(command.attestation===attestation,'ATTESTATION');
  ledger=applySelection(ledger,inventory,{expectedRevision:ledger.revision,attestation,asOf:inventory.asOf,source:inventory.source,dates:command.dates});
 }else if(command.type==='journal'){
  journal=change(journal,{expectedRevision:journal.revision,explicit:true,date:inventory.asOf,action:command.action,feel:command.feel},now);
 }else throw Error('COMMANDE');
 if(ledger===state.ledger&&journal===state.journal)return state;
 return checkState({...state,ledger,journal,revision:state.revision+1,updatedAt:now},seed,now);
}
export function projectInput(state,seed,inventory,now){
 checkState(state,seed,now);
 const r=reconcile(state.ledger,inventory),s=summarize(state.journal,now),valid=new Set(r.valid),stale=new Set(r.stale);
 return {schema:'R25C-input-v1',asOf:inventory.asOf,revision:state.revision,pilotSaved:state.revision>0,days:Object.entries(inventory.days).filter(([date])=>date<inventory.asOf).map(([date,tokens])=>({date,activities:tokens.length,status:valid.has(date)?'confirmed':stale.has(date)?'stale':'unknown'})),today:s.today,confirmed:r.valid.length,stale:r.stale.length,activationAuthorized:false};
}
