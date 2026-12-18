// Final read-only checkpoint: no active application, no automatic prescription.
export async function checkReadiness({history,resources,active=()=>true,progress=()=>{}}){
 const out=status=>({status,activationAuthorized:false,automaticPrescription:false,corosAuthorized:false});
 try{
  if(!active())return out('INTERROMPU');
  progress('HISTORIQUE-CONTEXTE');
  const h=await history();
  if(!active())return out('INTERROMPU');
  if(!h||!Number.isSafeInteger(h.activities)||h.activities<1||h.stale!==0||h.activationAuthorized!==false||h.automaticPrescription!==false||h.confirmedRestInferred!==false)return out('REVIEW-CONTEXTE');
 }catch{return out(active()?'REVIEW-CONTEXTE':'INTERROMPU')}
 try{
  progress('RESSOURCES');
  const q=await resources();
  if(!active())return out('INTERROMPU');
  if(q?.status!=='VERIFIED'||q.activationAuthorized!==false||q.alternate!==1||q.voice!==152||q.legacy!==3||!Number.isSafeInteger(q.reports)||q.reports<2||!Number.isSafeInteger(q.gpx)||q.gpx<1)return out('REVIEW-RESSOURCES');
  return out('COPIES-COHERENTES');
 }catch{return out(active()?'REVIEW-RESSOURCES':'INTERROMPU')}
}
