// Private per-origin preference record. No network, no trace, no account.
import {newExclusionLedger,validateExclusionLedger,updateExclusion,defaultMaxUnreportedPercent} from './surface-preference-v1.mjs';
const schema='R31E-local-surface-preferences-v1',key='cyclocoach.surface-preferences.r31e.v1';
const ck=(b,m)=>{if(!b)throw Error(m)},capOK=x=>Number.isFinite(x)&&x>=0&&x<=100;
export function createLocalSurfacePreferences(graph,storage){
 ck(storage&&typeof storage.getItem==='function'&&typeof storage.setItem==='function','LOCAL-STORAGE');
 const validate=x=>{ck(x?.schema===schema&&Number.isSafeInteger(x.revision)&&x.revision>=0&&capOK(x.maxUnreportedPercent),'PREFERENCE');return {schema,revision:x.revision,maxUnreportedPercent:x.maxUnreportedPercent,ledger:validateExclusionLedger(graph,x.ledger)}};
 function read(){const raw=storage.getItem(key);if(raw===null)return {schema,revision:0,maxUnreportedPercent:defaultMaxUnreportedPercent,ledger:newExclusionLedger(graph)};return validate(JSON.parse(raw))}
 function write(next,expectedRevision){
  const before=read();ck(before.revision===expectedRevision,'STALE-PREFERENCE-REVISION');
  const doc=validate({...next,revision:before.revision+1}),raw=JSON.stringify(doc);
  storage.setItem(key,raw);ck(storage.getItem(key)===raw,'PERSISTENCE-READBACK');return doc
 }
 function setCap(value,{expectedRevision,userConfirmed}={}){
  ck(capOK(value)&&userConfirmed===true,'CAP-CONFIRMATION');const before=read();return write({...before,maxUnreportedPercent:value},expectedRevision);
 }
 function reportSegment({edge,reason,action='EXCLUDE',userConfirmed,expectedRevision}={}){
  const before=read(),ledger=updateExclusion(graph,before.ledger,{edge,reason,action,userConfirmed,expectedRevision:before.ledger.revision});return write({...before,ledger},expectedRevision);
 }
 return {read,setCap,reportSegment};
}
export function surfacePreviewText(p){
 ck(p&&Number.isFinite(p.declaredHardPercent)&&Number.isFinite(p.unreportedPercent)&&Number.isFinite(p.ordinaryUnreportedPercent)&&Number.isFinite(p.looseCyclewayExceptionPercent)&&capOK(p.maxUnreportedPercent),'PREVIEW');
 const f=x=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(x)+' %';
 return ['Revêtement dur déclaré sur la carte : '+f(p.declaredHardPercent),'Revêtement non renseigné : '+f(p.unreportedPercent)+' (dont routes ordinaires : '+f(p.ordinaryUnreportedPercent)+')','Exception piste cyclable à revêtement meuble déclaré : '+f(p.looseCyclewayExceptionPercent),'Plafond choisi de revêtement non renseigné : '+f(p.maxUnreportedPercent),p.status==='PERSONAL-EXCLUSION'?'Tronçon personnellement exclu — parcours non retenu.':p.status==='UNREPORTED-LIMIT-EXCEEDED'?'Plafond dépassé — parcours non retenu.':'Parcours candidat ; revêtement réel non vérifié.'];
}
