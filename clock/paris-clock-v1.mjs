// R32F — injected, explicit civil calendar and monotonic elapsed time.
// No dependence on device time zone. Clock is local, not an authenticated time source.
export const ZONE='Europe/Paris';
const DAY=86400000,HOUR=3600000,fail=(code)=>{throw Error(code)};
const dateFormat=new Intl.DateTimeFormat('fr-FR',{timeZone:ZONE,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'});
const hourFormat=new Intl.DateTimeFormat('fr-FR',{timeZone:ZONE,calendar:'gregory',numberingSystem:'latn',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZoneName:'longOffset'});
const parts=(f,d)=>Object.fromEntries(f.formatToParts(d).map(p=>[p.type,p.value]));
function instant(ms){
 if(!Number.isSafeInteger(ms)||!Number.isFinite(new Date(ms).getTime())||new Date(ms).getUTCFullYear()<1||new Date(ms).getUTCFullYear()>9999)fail('HORLOGE-INSTANT');
 return ms;
}
function civilMs(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith('0000'))fail('HORLOGE-DATE');
 const t=Date.parse(s+'T00:00:00Z');
 if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==s)fail('HORLOGE-DATE');
 return t;
}
export function parisDay(ms){
 const p=parts(dateFormat,new Date(instant(ms))),d=p.year.padStart(4,'0')+'-'+p.month+'-'+p.day;
 civilMs(d);return d;
}
export function addCivilDays(day,n){
 if(!Number.isSafeInteger(n)||Math.abs(n)>366000)fail('HORLOGE-JOURS');
 const t=instant(civilMs(day)+n*DAY),d=new Date(t).toISOString().slice(0,10);civilMs(d);return d;
}
export function parisStamp(ms){
 const day=parisDay(ms),p=parts(hourFormat,new Date(ms));
 return Object.freeze({day,time:p.hour+':'+p.minute+':'+p.second,offset:p.timeZoneName,instantMs:ms,zone:ZONE});
}
export function nextForecastHour(ms){
 const t=instant((Math.floor(instant(ms)/HOUR)+1)*HOUR);parisDay(t);return t;
}
export function createClock({wall=()=>Date.now(),monotonic=()=>globalThis.performance.now(),maxSkewMs=2000}={}){
 if(typeof wall!=='function'||typeof monotonic!=='function'||!Number.isSafeInteger(maxSkewMs)||maxSkewMs<0||maxSkewMs>10000)fail('HORLOGE-SOURCE');
 const issued=new WeakSet();
 function capture(){
  const m=monotonic(),t=instant(wall());
  if(!Number.isFinite(m)||m<0)fail('HORLOGE-MONOTONE');
  const s=Object.freeze({instantMs:t,monotonicMs:m,day:parisDay(t)});
  issued.add(s);return s;
 }
 function check(s,{sameDay=false}={}){
  if(!issued.has(s))fail('HORLOGE-REFERENCE');
  const now=capture(),elapsedMs=now.monotonicMs-s.monotonicMs,wallElapsed=now.instantMs-s.instantMs;
  if(elapsedMs<0||wallElapsed<0||Math.abs(elapsedMs-wallElapsed)>maxSkewMs)fail('HORLOGE-DISCONTINUE');
  if(sameDay&&s.day!==now.day)fail('HORLOGE-JOUR-CHANGE');
  return Object.freeze({...now,elapsedMs});
 }
 return Object.freeze({capture,check,now:()=>capture().instantMs,today:()=>capture().day,tomorrow:()=>addCivilDays(capture().day,1)});
}
