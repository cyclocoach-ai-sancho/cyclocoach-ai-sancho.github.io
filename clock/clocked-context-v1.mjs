// Versioned integration of the shared clock, preserving R27/R29 sealed modules.
// Read/project/apply and weather use one injected clock per application context.
// No data storage, no network by default outside explicit weather consent.
import {createClock,nextForecastHour} from './paris-clock-v1.mjs';
import {project,applyWeek} from '../coach-availability/state.mjs';
import {prepareBatch,requestBatch,reviewBatchWeather} from '../coach-route-forecast/view-session-v1.mjs';
export function createClockedContext({clock=createClock()}={}){
 const expected=new WeakMap(),availabilityViews=new WeakMap();
 function availability(state,seed,legacy){
  const at=clock.capture(),view=project(state,seed,legacy,at.instantMs);
  availabilityViews.set(view,{at,revision:state.revision,base:seed.base});return view;
 }
 // Run inside the final transaction, passing the freshly read state.
 // A stale date, stale revision, or clock jump throws before a write.
 function applyAvailability(view,state,seed,command){
  const saved=availabilityViews.get(view);if(!saved)throw Error('HORLOGE-REFERENCE');
  const now=clock.check(saved.at,{sameDay:true});
  if(saved.base!==seed.base||command?.expectedRevision!==saved.revision||command?.asOf!==saved.at.day)throw Error('COMMANDE');
  return applyWeek(state,seed,command,now.instantMs);
 }
 async function prepareWeather(items,reference){
  const at=clock.capture(),batch=await prepareBatch(items,reference,at.instantMs);
  const after=clock.check(at,{sameDay:true});
  if(batch.rows.some(row=>row.start!==nextForecastHour(at.instantMs)||after.instantMs>=row.start))throw Error('HORLOGE-CRENEAU');
  expected.set(batch,at);return batch;
 }
 function anchor(batch){const at=expected.get(batch);if(!at)throw Error('HORLOGE-REFERENCE');return at}
 async function fetchWeather(batch,consent,{fetcher,signal}={}){
  const at=anchor(batch);clock.check(at,{sameDay:true});
  const result=await requestBatch(batch,consent,{now:()=>clock.check(at,{sameDay:true}).instantMs,...(fetcher?{fetcher}:{}),signal});
  clock.check(at,{sameDay:true});return result;
 }
 function reviewWeather(batch,results,view){
  const at=anchor(batch),now=clock.check(at,{sameDay:true});return reviewBatchWeather(batch,results,view,now.instantMs);
 }
 return Object.freeze({availability,applyAvailability,prepareWeather,fetchWeather,reviewWeather,activationAuthorized:false,navigationAuthorized:false});
}
