import {emptyAvailability,validateAvailability,availabilityView} from '../context-migration/legacy/banc-r11n-disponibilites/availability.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const schema='R27A-availability-pilot-v1',ck=(b,m)=>{if(!b)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function baseline(context,digest){
 ck(context?.schema==='R22G-private-context-v1'&&/^[a-f0-9]{64}$/.test(digest),'SOURCE');
 const ledger=validateAvailability(context.availability.value??emptyAvailability());
 return {schema,base:digest,revision:0,ledger,updatedAt:null};
}
export function checkState(s,seed,now){
 ck(s?.schema===schema&&Object.keys(s).sort().join('|')==='base|ledger|revision|schema|updatedAt'&&s.base===seed.base&&Number.isSafeInteger(s.revision)&&s.revision>=0,'BASE');
 validateAvailability(s.ledger);
 ck(s.ledger.revision===seed.ledger.revision+s.revision&&(s.revision===0?s.updatedAt===null&&same(s,seed):Number.isSafeInteger(s.updatedAt)&&s.updatedAt<=now),'REVISION');
 return s;
}
export function project(s,seed,legacy,now){
 checkState(s,seed,now);const v=availabilityView(s.ledger,now);
 // Legacy durations are never promoted to availability or a proposed sport duration.
 if(legacy!==null)ck(legacy&&typeof legacy==='object'&&!Array.isArray(legacy)&&Object.entries(legacy).every(([d,n])=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isInteger(n)&&n>=0&&n<=600),'LEGACY');
 return {...v,schema:'R27A-availability-view-v1',revision:s.revision,sourceRevision:seed.ledger.revision,pilotSaved:s.revision>0,legacyAvailable:legacy!==null,days:v.days.map(d=>({...d,legacy:legacy&&Object.hasOwn(legacy,d.date)?(legacy[d.date]>0?'positive':'zero'):null})),activationAuthorized:false,automaticPrescription:false,legacyUsedForDecision:false};
}
export function applyWeek(s,seed,c,now){
 checkState(s,seed,now);
 ck(c?.explicit===true&&c.asOf===localDay(now)&&c.expectedRevision===s.revision&&[0,1].includes(c.week)&&Array.isArray(c.selected)&&new Set(c.selected).size===c.selected.length&&(s.updatedAt===null||now>=s.updatedAt),'COMMANDE');
 const v=availabilityView(s.ledger,now),editable=v.days.filter(d=>d.editable&&d.week===c.week),allowed=new Set(editable.map(d=>d.date)),selected=new Set(c.selected);
 ck(editable.length>0&&c.selected.every(d=>allowed.has(d)),'JOUR');
 const days=[...s.ledger.days.filter(d=>!allowed.has(d.date)),...editable.map(d=>({date:d.date,available:selected.has(d.date)}))].sort((a,b)=>a.date.localeCompare(b.date));
 if(same(days,s.ledger.days))return s;
 ck(s.revision<Number.MAX_SAFE_INTEGER&&s.ledger.revision<Number.MAX_SAFE_INTEGER,'REVISION');
 return checkState({...s,revision:s.revision+1,ledger:validateAvailability({...s.ledger,revision:s.ledger.revision+1,days}),updatedAt:now},seed,now);
}
