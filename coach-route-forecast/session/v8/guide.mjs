// Local, short tones; no audio files, no network. Context can be suspended
// by Android/Chrome. A scheduled tone is NOT proof it was audible.
export const PHASE_MS=40*60*1000;
export function timeLeft(elapsed){return Math.max(0,PHASE_MS-Math.max(0,elapsed))}
export function due(elapsed){return Number.isFinite(elapsed)&&elapsed>=PHASE_MS}
export function createGuide({context=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)(),render=()=>{},status=()=>{}}={}){
 let ctx=null,confirmed=false,last=null,count=0,unavailable=0;
 function tone(urgent=false){
  if(!ctx||ctx.state!=='running'){unavailable++;status('Son non garanti : navigateur suspendu ou audio indisponible.');return false}
  try{
   const t=ctx.currentTime,notes=urgent?[880,680,880]:[700,950];
   notes.forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),a=t+i*.24;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.17,a+.015);g.gain.exponentialRampToValueAtTime(.002,a+.16);g.gain.setValueAtTime(0,a+.18);o.connect(g);g.connect(ctx.destination);o.start(a);o.stop(a+.19)});
   count++;return true
  }catch{unavailable++;status('Son non garanti. Utilise le minuteur indépendant.');return false}
 }
 async function test(){try{ctx??=context();await ctx.resume();const ok=tone(true);confirmed=false;status(ok?'Bip de test demandé. Confirme seulement si tu l’as entendu.':'Son indisponible ; vérifie le volume multimédia.');return ok}catch{unavailable++;confirmed=false;status('Son indisponible ; utilise le minuteur indépendant.');return false}}
 function confirm(){confirmed=ctx?.state==='running';return confirmed}
 function step(key,title,text,{urgent=false,audible=true}={}){
  render(title,text);if(key===last)return false;last=key;if(audible&&confirmed)return tone(urgent);return false
 }
 async function resume(){try{if(ctx&&ctx.state!=='running')await ctx.resume()}catch{}}
 return {test,confirm,step,resume,reset(){last=null},summary:()=>({soundConfirmedByUser:confirmed,tonesRequested:count,tonesUnavailable:unavailable,audibilityProven:false,hiddenDeadlineSoundGuaranteed:false})}
}
