// R32G: advisory threshold independent of the personal admissibility ceiling.
// A mapping omission is not proof of an unsuitable road.
export const advisoryUnreportedPercent=25;
export function surfaceWarning(preview,{threshold=advisoryUnreportedPercent}={}){
 const raw=preview?.unreportedPercent;
 if(!Number.isFinite(raw)||raw<-1e-9||raw>100+1e-9||!Number.isFinite(threshold)||threshold<0||threshold>100)throw Error('SURFACE-WARNING');
 const pct=Math.max(0,Math.min(100,raw));
 const visible=pct>threshold+1e-9;
 const format=x=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(x)+' %';
 return {visible,threshold,unreportedPercent:pct,text:visible?'Vigilance : la part de revêtement non renseigné dépasse le seuil indicatif de '+format(threshold)+'. Vérifier les tronçons avant le départ. Ce n’est pas une preuve de mauvais revêtement.':null,changesAdmission:false,fieldSurfaceProven:false,navigationAuthorized:false,activationAuthorized:false};
}
