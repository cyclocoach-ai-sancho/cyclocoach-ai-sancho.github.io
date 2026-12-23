// R38D isolated copy of the R32AN single audio port. Only the approved local
// Hydratation clip may be supplied by the existing verifier. No navigation or coach.
// A short neutral preamble and visible label are one cancelable announcement.
export const FIELD_CUE_POLICY=Object.freeze({cueSeconds:0.14,voiceDelaySeconds:0.30,readAfterEndMs:6000});
export function createFieldCueGuide({context=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)(),render=()=>{},status=()=>{},visible=()=>!globalThis.document?.hidden,now=()=>performance.now()}={}){
 let generation=0,ctx=null,confirmed=false,last=null,count=0,unavailable=0,tones=[],until=0,buffer=null,voice=null,fault=false;
 let announcement=null,cueCount=0,cueErrors=0;
 const safeNow=()=>{try{const n=now();return Number.isFinite(n)?n:null}catch{return null}};
 function clearAnnouncement(){announcement=null}
 function presentation(){const n=safeNow();if(!visible()||n===null||!announcement||n>=announcement.until)return null;return {text:"Hydratation",kind:"ordinary",state:announcement.state,readableUntil:announcement.until,physicalAudibilityProven:false,coachActivated:false}}
 function cueEvidence(){return {cueRequests:cueCount,cueErrors,voiceDelayScheduledMs:FIELD_CUE_POLICY.voiceDelaySeconds*1000,physicalAudibilityProven:false,acousticLatencyMeasured:false}}
 function clearTones(){const old=tones;tones=[];until=0;for(const o of old)try{o.stop()}catch{}}
 function stopNode(node){if(!node)return true;let stopped=false,disconnected=false;try{node.stop();stopped=true}catch{}try{node.disconnect();disconnected=true}catch{}return stopped||disconnected}
 function finishVoice(q,outcome){if(voice!==q)return;voice=null;q.source.onended=null;const sourceStopped=stopNode(q.source),cueStopped=stopNode(q.cue);try{q.gain?.disconnect()}catch{}if(!sourceStopped||!cueStopped){fault=true;status('Arrêt audio non confirmé ; aucune nouvelle diffusion.')}
  const n=safeNow();if(outcome==='ended'&&visible()&&n!==null&&!fault)announcement={state:'ended',until:n+FIELD_CUE_POLICY.readAfterEndMs};else clearAnnouncement();q.done(outcome)}
 function stopVoice(){if(voice)finishVoice(voice,'cancelled');clearAnnouncement()}
 function tonesBusy(){return !!ctx&&ctx.currentTime<until}
 function tone(urgent=false){stopVoice();clearTones();if(fault||!ctx||ctx.state!=='running'){unavailable++;status('Son non garanti : navigateur suspendu ou audio indisponible.');return false}
  try{const t=ctx.currentTime,notes=urgent?[880,680,880]:[700,950];until=t+(notes.length-1)*.24+.19;
   notes.forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),a=t+i*.24;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.17,a+.015);g.gain.exponentialRampToValueAtTime(.002,a+.16);g.gain.setValueAtTime(0,a+.18);o.connect(g);g.connect(ctx.destination);tones.push(o);o.start(a);o.stop(a+.19);o.onended=()=>{tones=tones.filter(x=>x!==o);try{o.disconnect();g.disconnect()}catch{}}});count++;return true
  }catch{clearTones();unavailable++;status('Son non garanti. Utilise le minuteur indépendant.');return false}}
 async function test(){const g=generation;try{ctx??=context();await ctx.resume();if(g!==generation)return false;const ok=tone(true);confirmed=false;status(ok?'Bip de test demandé. Confirme seulement si tu l’as entendu.':'Son indisponible ; vérifie le volume multimédia.');return ok}catch{unavailable++;confirmed=false;status('Son indisponible ; utilise le minuteur indépendant.');return false}}
 function confirm(){confirmed=ctx?.state==='running';return confirmed}
 async function prepareVoice(clip){const g=generation;stopVoice();buffer=null;if(!(clip instanceof Blob)||clip.type!=='audio/wav'||clip.size<=44||clip.size>1_000_000||!ctx)return false;try{const b=await ctx.decodeAudioData(await clip.arrayBuffer());if(g!==generation||!Number.isFinite(b.duration)||b.duration<.05||b.duration>8)return false;buffer=b;return true}catch{return false}}
 const voiceUsable=()=>!fault&&!!buffer&&ctx?.state==='running'&&visible();
 function playVoice(done){if(typeof done!=='function'||!voiceUsable()||voice||tonesBusy()||!confirmed)return false;const n=safeNow();if(n===null)return false;let q;
  try{const source=ctx.createBufferSource();q={source,done,cue:null,gain:null};voice=q;source.buffer=buffer;source.connect(ctx.destination);
   const t=ctx.currentTime,cue=q.cue=ctx.createOscillator(),gain=q.gain=ctx.createGain();cue.type='sine';cue.frequency.value=740;
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.12,t+.012);gain.gain.exponentialRampToValueAtTime(.002,t+FIELD_CUE_POLICY.cueSeconds-.015);gain.gain.setValueAtTime(0,t+FIELD_CUE_POLICY.cueSeconds);cue.connect(gain);gain.connect(ctx.destination);
   source.onended=()=>finishVoice(q,'ended');
   announcement={state:'scheduled',until:n+(FIELD_CUE_POLICY.voiceDelaySeconds+buffer.duration)*1000+FIELD_CUE_POLICY.readAfterEndMs};
   cue.start(t);cue.stop(t+FIELD_CUE_POLICY.cueSeconds);source.start(t+FIELD_CUE_POLICY.voiceDelaySeconds);cueCount++;return true;
  }catch{cueErrors++;if(q&&voice===q)finishVoice(q,'error');else clearAnnouncement();return false}}
 async function preview(){const g=generation;try{if(ctx?.state!=='running')await ctx?.resume();if(g!==generation)return false;if(tonesBusy())clearTones();return await new Promise(ok=>{let timer;const done=outcome=>{clearTimeout(timer);ok(outcome==='ended')};if(!playVoice(done)){ok(false);return}timer=setTimeout(()=>{stopVoice();ok(false)},10000)})}catch{return false}}
 function step(key,title,text,{urgent=false,audible=true}={}){render(title,text);if(key===last)return false;last=key;if(audible&&confirmed)return tone(urgent);return false}
 function clearVoice(){stopVoice();buffer=null}
 function silence(){generation++;stopVoice();clearTones()}
 function dispose(){generation++;silence();buffer=null;confirmed=false;const old=ctx;ctx=null;try{void old?.close?.().catch(()=>{})}catch{}}
 return {test,confirm,step,prepareVoice,preview,playVoice,stopVoice,clearVoice,silence,dispose,voiceUsable,tonesBusy,presentation,cueEvidence,summary:()=>({soundConfirmedByUser:confirmed,tonesRequested:count,tonesUnavailable:unavailable,audioFault:fault,audibilityProven:false,hiddenDeadlineSoundGuaranteed:false})};
}
