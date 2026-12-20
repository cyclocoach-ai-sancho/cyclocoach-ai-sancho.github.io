// Diagnostic only. Invoking a persistence request requires explicit user intent.
export async function inspectStorage(manager,{requestPersistence=false,threshold=.8,plannedAdditionalBytes=0}={}){
 if(typeof requestPersistence!=='boolean'||!Number.isFinite(threshold)||threshold<=0||threshold>=1||!Number.isSafeInteger(plannedAdditionalBytes)||plannedAdditionalBytes<0)throw Error('PARAMETRES-STOCKAGE');
 let persistedBefore=null,persistedAfter=null,requestStatus='NON-DEMANDE',usageBytes=null,quotaBytes=null;
 const errors=[];
 const readPersisted=async()=>{if(typeof manager?.persisted!=='function')return null;try{const v=await manager.persisted();return typeof v==='boolean'?v:null}catch{errors.push('PERSISTANCE-LECTURE');return null}};
 persistedBefore=await readPersisted();
 if(requestPersistence){
  if(persistedBefore===true)requestStatus='DEJA-PERSISTANT';
  else if(typeof manager?.persist!=='function')requestStatus='INDISPONIBLE';
  else try{const p=await manager.persist();requestStatus=p===true?'ACCORDEE':p===false?'REFUSEE':'INCONNUE'}catch{requestStatus='ERREUR';errors.push('PERSISTANCE-DEMANDE')}
 }
 persistedAfter=requestPersistence?await readPersisted():persistedBefore;
 if(typeof manager?.estimate==='function')try{const e=await manager.estimate();if(Number.isFinite(e?.usage)&&e.usage>=0&&Number.isFinite(e?.quota)&&e.quota>0){usageBytes=e.usage;quotaBytes=e.quota}else errors.push('ESTIMATION-INEXPLOITABLE')}catch{errors.push('ESTIMATION-ERREUR')}
 const usedFraction=quotaBytes===null?null:usageBytes/quotaBytes;
 const freeEstimateBytes=quotaBytes===null?null:Math.max(0,quotaBytes-usageBytes);
 const projectedFraction=quotaBytes===null?null:(usageBytes+plannedAdditionalBytes)/quotaBytes;
 const alert=projectedFraction===null?'QUOTA-INCONNU':projectedFraction>=1?'ESPACE-ESTIME-INSUFFISANT':projectedFraction>=threshold?'SEUIL-ALERTE':'SOUS-SEUIL-ESTIME';
 return {persistedBefore,persistedAfter,requestStatus,usageBytes,quotaBytes,freeEstimateBytes,usedFraction,plannedAdditionalBytes,projectedFraction,threshold,alert,errors,quotaGuaranteed:false,externalBackupVerified:false,activationAuthorized:false};
}
