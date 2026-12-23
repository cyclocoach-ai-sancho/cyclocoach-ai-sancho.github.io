// R38N isolated extension of R38D for explicit replay only; non-active.
// One AudioContext, one voice/cue slot, immutable approved direction ticket.
import {approvedStudyClips,directionText} from "./directional-voice.mjs";
// A short neutral preamble and visible label are one cancelable announcement.
export const FIELD_CUE_POLICY=Object.freeze({cueSeconds:0.14,voiceDelaySeconds:0.30,readAfterEndMs:6000});
export function createStudyCueGuide({context=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)(),render=()=>{},status=()=>{},visible=()=>!globalThis.document?.hidden,now=()=>performance.now()}={}){
 let generation=0,ctx=null,confirmed=false,last=null,count=0,unavailable=0,tones=[],until=0,buffer=null,voice=null,fault=false;
 let announcement=null,cueCount=0,cueErrors=0,studyBuffers=new Map(),studyReady=false,preempting=false;
 const spoken=new Set();
 const safeNow=()=>{try{const n=now();return Number.isFinite(n)?n:null}catch{return null}};
 function clearAnnouncement(){announcement=null}
 function presentation(){const n=safeNow();if(!visible()||n===null||!announcement||n>=announcement.until)return null;return {text:announcement.text,kind:announcement.kind,state:announcement.state,readableUntil:announcement.until,physicalAudibilityProven:false,coachActivated:false}}
 function cueEvidence(){return {cueRequests:cueCount,cueErrors,voiceDelayScheduledMs:FIELD_CUE_POLICY.voiceDelaySeconds*1000,physicalAudibilityProven:false,acousticLatencyMeasured:false}}
 function clearTones(){const old=tones;tones=[];until=0;for(const o of old)try{o.stop()}catch{}}
 function stopNode(node){if(!node)return true;let stopped=false,disconnected=false;try{node.stop();stopped=true}catch{}try{node.disconnect();disconnected=true}catch{}return stopped||disconnected}
 function finishVoice(q,outcome){if(voice!==q)return;voice=null;q.source.onended=null;const sourceStopped=stopNode(q.source),cueStopped=stopNode(q.cue);try{q.gain?.disconnect()}catch{}if(!sourceStopped||!cueStopped){fault=true;status('Arrêt audio non confirmé ; aucune nouvelle diffusion.')}
  const n=safeNow();if(outcome==='ended'&&visible()&&n!==null&&!fault)announcement={state:'ended',text:q.text,kind:q.kind,until:n+FIELD_CUE_POLICY.readAfterEndMs};else clearAnnouncement();q.done(outcome)}
 function stopVoice(){if(voice)finishVoice(voice,'cancelled');clearAnnouncement()}
 function tonesBusy(){return !!ctx&&ctx.currentTime<until}
 function tone(urgent=false){stopVoice();clearTones();if(fault||!ctx||ctx.state!=='running'){unavailable++;status('Son non garanti : navigateur suspendu ou audio indisponible.');return false}
  try{const t=ctx.currentTime,notes=urgent?[880,680,880]:[700,950];until=t+(notes.length-1)*.24+.19;
   notes.forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),a=t+i*.24;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.17,a+.015);g.gain.exponentialRampToValueAtTime(.002,a+.16);g.gain.setValueAtTime(0,a+.18);o.connect(g);g.connect(ctx.destination);tones.push(o);o.start(a);o.stop(a+.19);o.onended=()=>{tones=tones.filter(x=>x!==o);try{o.disconnect();g.disconnect()}catch{}}});count++;return true
  }catch{clearTones();unavailable++;status('Son non garanti. Utilise le minuteur indépendant.');return false}}
 async function test(){const g=generation;try{ctx??=context();await ctx.resume();if(g!==generation)return false;const ok=tone(true);confirmed=false;status(ok?'Bip de test demandé. Confirme seulement si tu l’as entendu.':'Son indisponible ; vérifie le volume multimédia.');return ok}catch{unavailable++;confirmed=false;status('Son indisponible ; utilise le minuteur indépendant.');return false}}
 function confirm(){confirmed=ctx?.state==='running';return confirmed}
 async function prepareVoice(clip){const g=++generation;stopVoice();buffer=null;studyReady=false;studyBuffers.clear();spoken.clear();if(!(clip instanceof Blob)||clip.type!=='audio/wav'||clip.size<=44||clip.size>1_000_000||!ctx)return false;try{const b=await ctx.decodeAudioData(await clip.arrayBuffer());if(g!==generation||!Number.isFinite(b.duration)||b.duration<.05||b.duration>8)return false;buffer=b;return true}catch{return false}}
 const voiceUsable=()=>!fault&&!!buffer&&ctx?.state==='running'&&visible();
 function schedule(selected,text,kind,id,done){if(typeof done!=='function'||preempting||fault||!selected||ctx?.state!=='running'||!visible()||voice||tonesBusy()||!confirmed)return false;const n=safeNow();if(n===null)return false;let q;
  try{const source=ctx.createBufferSource();q={source,done,cue:null,gain:null,text,kind,id};voice=q;source.buffer=selected;source.connect(ctx.destination);
   const t=ctx.currentTime,cue=q.cue=ctx.createOscillator(),gain=q.gain=ctx.createGain();cue.type='sine';cue.frequency.value=740;
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.12,t+.012);gain.gain.exponentialRampToValueAtTime(.002,t+FIELD_CUE_POLICY.cueSeconds-.015);gain.gain.setValueAtTime(0,t+FIELD_CUE_POLICY.cueSeconds);cue.connect(gain);gain.connect(ctx.destination);
   source.onended=()=>finishVoice(q,'ended');
   announcement={state:'scheduled',text,kind,until:n+(FIELD_CUE_POLICY.voiceDelaySeconds+selected.duration)*1000+FIELD_CUE_POLICY.readAfterEndMs};
   cue.start(t);cue.stop(t+FIELD_CUE_POLICY.cueSeconds);source.start(t+FIELD_CUE_POLICY.voiceDelaySeconds);cueCount++;return true;
  }catch{cueErrors++;if(q&&voice===q)finishVoice(q,'error');else clearAnnouncement();return false}}
 function playVoice(done){return schedule(buffer,'Hydratation','ordinary','hydratation',done)}
 // Prepare before the replay, using only the verified original library and
 // an exact bounded subset. Nothing caller-supplied is decoded as direction.
 async function prepareStudyLibrary(ticket,ids,{explicitReplay=false}={}){
  if(!explicitReplay||!ctx||ctx.state!=='running'||!confirmed||!visible()||fault||tonesBusy())return false;
  const g=++generation;stopVoice();buffer=null;studyBuffers.clear();studyReady=false;spoken.clear();
  if(!Array.isArray(ids)||!ids.length||ids.some(id=>!directionText(id)))return false;
  const clips=approvedStudyClips(ticket,['hydratation',...new Set(ids)]);
  if(!clips)return false;
  const prepared=new Map();
  try{
   for(const [id,clip] of clips){
    const b=await ctx.decodeAudioData(await clip.arrayBuffer());
    if(g!==generation||!visible()||!Number.isFinite(b.duration)||Math.abs(b.duration-ticket.durations[id])>.02||b.duration<.05||b.duration>8)return false;
    prepared.set(id,b);
   }
   if(g!==generation||!visible())return false;
   buffer=prepared.get('hydratation');prepared.delete('hydratation');studyBuffers=prepared;studyReady=true;return true;
  }catch{return false}
 }
 // No dispatch from a live GPS source in this study. Freshness is checked
 // against explicit replay time; actual field activation remains prohibited.
 function playStudyDirection(intent,replayNow,done,{explicitReplay=false}={}){
  const id=intent?.id,clip=intent?.clip,text=directionText(clip),selected=studyBuffers.get(clip);
  const imminent=typeof id==='string'&&id.endsWith('-imminente');
  const distancePrefix=String(clip??'').match(/^(\d+)-/);
  const distanceMatches=imminent?!distancePrefix:!!distancePrefix&&Number(distancePrefix[1])===Math.max(30,Math.round(intent?.distanceM/10)*10);
  if(!explicitReplay||preempting||!studyReady||!selected||!text||!distanceMatches||intent.kind!=='direction'||intent.text!==text||
   !/^intersection-\d+-(approche|imminente)$/.test(id)||!Number.isFinite(replayNow)||!Number.isFinite(intent.at)||replayNow<intent.at||replayNow-intent.at>1000||
   !Number.isFinite(intent.distanceM)||intent.distanceM<(imminent?8:26)||intent.distanceM>(imminent?25:150)||spoken.has(id)||
   typeof done!=='function'||fault||!confirmed||ctx?.state!=='running'||!visible()||tonesBusy())return false;
  // Priority direction > ordinary. An imminent update may preempt an
  // approach; no overlapping sources, no queue or catch-up after expiry.
  if(voice){
   if(voice.kind==='direction'&&(!imminent||voice.id.endsWith('-imminente')))return false;
   preempting=true;try{stopVoice()}finally{preempting=false}
  }
  if(!schedule(selected,'Simulation — '+text,'direction',id,done))return false;
  spoken.add(id);return true;
 }
 function cancelStudyDirection(){if(voice?.kind==='direction')stopVoice();else if(announcement?.kind==='direction')clearAnnouncement()}
 async function preview(){const g=generation;try{if(ctx?.state!=='running')await ctx?.resume();if(g!==generation)return false;if(tonesBusy())clearTones();return await new Promise(ok=>{let timer;const done=outcome=>{clearTimeout(timer);ok(outcome==='ended')};if(!playVoice(done)){ok(false);return}timer=setTimeout(()=>{stopVoice();ok(false)},10000)})}catch{return false}}
 function step(key,title,text,{urgent=false,audible=true}={}){render(title,text);if(key===last)return false;last=key;if(audible&&confirmed)return tone(urgent);return false}
 function clearVoice(){generation++;stopVoice();buffer=null;studyReady=false;studyBuffers.clear();spoken.clear()}
 function silence(){generation++;stopVoice();clearTones()}
 function dispose(){generation++;silence();buffer=null;studyReady=false;studyBuffers.clear();spoken.clear();confirmed=false;const old=ctx;ctx=null;try{void old?.close?.().catch(()=>{})}catch{}}
 return {navigationAuthorized:false,terrainValidated:false,test,confirm,step,prepareVoice,prepareStudyLibrary,playStudyDirection,cancelStudyDirection,preview,playVoice,stopVoice,clearVoice,silence,dispose,voiceUsable,tonesBusy,presentation,cueEvidence,summary:()=>({soundConfirmedByUser:confirmed,tonesRequested:count,tonesUnavailable:unavailable,audioFault:fault,audibilityProven:false,hiddenDeadlineSoundGuaranteed:false})};
}
