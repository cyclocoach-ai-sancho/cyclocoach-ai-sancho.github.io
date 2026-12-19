import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)},keys=(x,s)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===s,number=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b,nullable=(x,a,b)=>x===null||number(x,a,b);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const txt=x=>x===null||typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=80&&!/[\x00-\x1f\x7f]/.test(x);
export const policy=Object.freeze({version:'R25E-pilot-v1',freshHours:6,maxBytes:8192});
export function parseTransfer(text,now){
 ck(typeof text==='string'&&new TextEncoder().encode(text).length<=policy.maxBytes,'TAILLE');
 let v;try{v=JSON.parse(text)}catch{throw Error('FORMAT')}
 ck(keys(v,'capturedAt|load|recovery|schema|source')&&v.schema==='CCAI-EvoLab-transfer-v1'&&v.source==='COROS-EvoLab-via-ChatGPT','FORMAT');
 const t=Date.parse(v.capturedAt);ck(typeof v.capturedAt==='string'&&Number.isSafeInteger(t)&&t>=0&&t<=now&&new Date(t).toISOString()===v.capturedAt,'DATE');
 const r=v.recovery;
 ck(r===null||keys(r,'estimatedHours|level|percent')&&nullable(r.percent,0,100)&&txt(r.level)&&nullable(r.estimatedHours,0,10000),'RECUPERATION');
 ck(Array.isArray(v.load)&&v.load.length<=7,'CHARGE');
 const anchor=localDay(t),dates=new Set();
 for(const x of v.load){
  ck(keys(x,'comment|date|longTerm|ratio|shortTerm')&&date(x.date)&&x.date<=anchor&&!dates.has(x.date)&&txt(x.comment)&&nullable(x.shortTerm,0,1e6)&&nullable(x.longTerm,0,1e6)&&nullable(x.ratio,0,1e4),'CHARGE');
  // Do not reconstruct or normalize the supplier's displayed ratio or load model.
  dates.add(x.date);
 }
 ck(r!==null||v.load.length>0,'VIDE');
 return {...v,load:v.load.slice().sort((a,b)=>b.date.localeCompare(a.date))};
}
export function projectEvolab(load,context,catalog,transfer,now){
 ck(load?.schema==='R25A-load-v1'&&context?.schema==='R25B-context-v1'&&load.activationAuthorized===false&&context.activationAuthorized===false&&context.date===load.asOf&&load.asOf===localDay(now),'CONTEXTE');
 let recentActivity=null;
 for(const a of catalog.manifest.activities){const key=JSON.parse(a.reviewKey),end=631065600000+key[0]*1000+key[1];ck(Number.isSafeInteger(end)&&end<=now,'HORLOGE');if(recentActivity===null||end>recentActivity)recentActivity=end}
 let external=null;
 if(transfer!==null){
  const v=parseTransfer(transfer,now),at=Date.parse(v.capturedAt),ageHours=(now-at)/3600000,afterActivity=recentActivity!==null&&recentActivity>at;
  const fresh=!afterActivity&&ageHours<=policy.freshHours&&localDay(at)===load.asOf;
  const loadDate=v.load[0]?.date??null,loadCurrent=loadDate===load.asOf;
  external={source:'Relevé COROS EvoLab transmis depuis ChatGPT',capturedAt:v.capturedAt,ageHours,fresh,afterActivity,recovery:v.recovery,load:v.load,loadDate,loadCurrent,authenticityVerified:false,providerValueTimestamp:null,usedForDecision:false};
 }
 return {schema:'R25E-evolab-v1',date:load.asOf,external,local:{strict:load.strictComparison35.direction,conditional:load.conditionalComparison35.direction,confirmedDays:load.confirmedDays,caution:context.caution,observation:context.observation?{state:context.observation.state,observedAt:context.observation.observedAt}:null},directCorosAuthorized:false,automaticPrescription:false,activationAuthorized:false,fitnessEstimated:false,fatigueEstimated:false,recoveryEstimated:false,combinedScore:null};
}
