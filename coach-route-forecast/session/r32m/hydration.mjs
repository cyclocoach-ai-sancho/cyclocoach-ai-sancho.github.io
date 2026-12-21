// R32M: 600 s of corroborated rolling, using the original R6 and R13V engines.
// This diagnostic produces only the approved 'Hydratation' clip. No sporting or
// routing instructions. One attempt per slot, no delayed burst/catch-up after loss.
import {RollingHydration,PERIOD,MAX_GAP} from './legacy/banc-r6-hydratation/clock.mjs';
import {createRollingEvidence} from './legacy/banc-r13v-hydratation-degradee/rolling-evidence.mjs';
export const MAX_DEFER_MS=30000; // pilot, wall/monotonic consistency checked by session clock
export function createHydration({play,stop}={}){
 if(typeof play!=='function'||typeof stop!=='function')throw Error('AUDIO-PORT');
 const motion=createRollingEvidence(),rolling=new RollingHydration();let dueAt=null,handled=0,active=null,closed=false;
 const stats={requests:0,ended:0,cancelled:0,errors:0,skippedUnavailable:0,skippedInterrupted:0,skippedExpired:0};
 const fresh=now=>Number.isSafeInteger(now)&&rolling.last?.kind==='moving'&&now>=rolling.last.t&&now-rolling.last.t<MAX_GAP;
 function discard(reason){if(rolling.pending!==null&&rolling.pending>handled){handled=rolling.pending;stats[reason]++;dueAt=null}}
 function terminal(job,outcome){if(active!==job)return false;active=null;const ended=outcome==='ended'&&!job.cancelling;rolling.finish(job.id,ended);stats[ended?'ended':outcome==='error'&&!job.cancelling?'errors':'cancelled']++;return true}
 function cancel(){if(!active)return;const job=active;job.cancelling=true;try{stop()}catch{}terminal(job,'cancelled')}
 function gap(){motion.gap();rolling.gap();discard('skippedInterrupted');cancel()}
 function observe(f,now){if(closed)return null;const e=motion.update(f,now),slot=rolling.slot;
  if(!rolling.observe(e.timeMs,e.kind)){gap();return e}
  if(rolling.slot>slot)dueAt=now;
  if(e.kind!=='moving'){discard('skippedInterrupted');cancel()}
  return e;
 }
 function pump(now,{voiceReady=false,priorityBusy=true,visible=false}={}){
  if(closed)return false;
  if(!visible||!Number.isSafeInteger(now)||!rolling.last||now<rolling.last.t||now-rolling.last.t>=MAX_GAP){gap();return false}
  if(!fresh(now)){cancel();return false}
  if(active){if(priorityBusy||!voiceReady||now-active.requestedAt>10000)cancel();else return false}
  if(rolling.pending===null||rolling.pending<=handled)return false;
  if(dueAt===null||now<dueAt||now-dueAt>MAX_DEFER_MS){discard('skippedExpired');return false}
  if(!voiceReady){discard('skippedUnavailable');return false}
  if(priorityBusy)return false;
  const job=rolling.request({nowMs:now,navigationBusy:false,audioBusy:false});if(!job)return false;handled=job.slot;dueAt=null;job.requestedAt=now;active=job;stats.requests++;
  try{const accepted=play(outcome=>terminal(job,outcome));if(!accepted)terminal(job,'error')}catch{terminal(job,'error')}
  return true;
 }
 function end(){if(closed)return;gap();closed=true;rolling.end()}
 return {observe,gap,pump,end,summary:()=>({periodMs:PERIOD,rollingMs:Math.round(rolling.rollingMs),slots:rolling.slot,...stats,rawPositionRetained:false,physicalAudibilityProven:false,coachActivated:false})};
}
