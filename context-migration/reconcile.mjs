// R22H only: reconcile the archived catalogue with restored user declarations.
// The historical three validators and calendar rules remain unchanged.
import {validatePayload} from './bundle.mjs';
import {dayInventory,reconcile,emptyLedger} from './legacy/banc-r10o-local-confirmations/ledger.mjs';
import {summarize,empty} from './legacy/banc-r10s-wellbeing-journal/journal.mjs';
import {availabilityView,emptyAvailability} from './legacy/banc-r11n-disponibilites/availability.mjs';
const check=(x,m='REVIEW')=>{if(!x)throw Error(m)};
export function reviewRestored(catalog,p,now){
 validatePayload(p);
 const inv=dayInventory(catalog,now),l=p.calendar.value??emptyLedger(),r=reconcile(l,inv);
 const stale=r.stale.length,valid=r.valid.length,other=l.records.length-stale-valid;
 check(other>=0&&new Set([...r.valid,...r.stale]).size===valid+stale);
 const journal=summarize(p.wellbeing.value??empty(),now);
 const av=availabilityView(p.availability.value??emptyAvailability(),now),Editable=av.days.filter(x=>x.editable);
 const avail=Editable.filter(x=>x.status==='available').length,unavail=Editable.filter(x=>x.status==='unavailable').length,unknown=Editable.filter(x=>x.status==='unknown').length;
 check(avail+unavail+unknown===Editable.length);
 check(journal.activePrescription===false&&journal.currentStateInferred===false&&av.activePrescription===false&&av.confirmedRestInferred===false);
 return {activities:catalog.manifest.activities.length,valid,stale,other,observed7:journal.periods[0].daysRecorded,available:avail,unavailable:unavail,unknown,activationAuthorized:false,automaticPrescription:false,confirmedRestInferred:false};
}
