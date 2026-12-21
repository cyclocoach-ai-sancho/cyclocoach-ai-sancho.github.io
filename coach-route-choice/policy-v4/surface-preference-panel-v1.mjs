// Reusable non-active preview panel. Selected segment must be independently identified by
// the caller in an explicit post-ride review; never infer it from GPS proximity.
import {previewRouteSurfaceV4} from './surface-preference-v1.mjs';
import {createLocalSurfacePreferences,surfacePreviewText} from './surface-preference-local-v1.mjs';
import {surfaceWarning} from './surface-warning-v1.mjs';
export function mountSurfacePreferencePanel(host,{graph,route,storage,postRide=false,selectedSegment=null,onChange=()=>{}}={}){
 if(!host?.ownerDocument)throw Error('HOST');
 const d=host.ownerDocument,store=createLocalSurfacePreferences(graph,storage);
 function el(tag,text){const x=d.createElement(tag);if(text!=null)x.textContent=text;return x}
 function render(){
  host.replaceChildren();const title=el('h2','Revêtement du parcours'),status=el('p');status.setAttribute('role','status');host.append(title,status);
  try{
   const p=store.read(),v=previewRouteSurfaceV4(graph,route,{ledger:p.ledger,maxUnreportedPercent:p.maxUnreportedPercent});
   const list=el('ul');for(const line of surfacePreviewText(v))list.append(el('li',line));host.append(list);
   const warning=surfaceWarning(v);if(warning.visible){const alert=el('p',warning.text);alert.setAttribute('role','alert');alert.style.fontWeight='bold';alert.style.border='2px solid #986300';alert.style.padding='0.75rem';alert.style.borderRadius='0.5rem';host.append(alert)}
   const form=el('form'),label=el('label','Part maximale de revêtement non renseigné (%) '),input=el('input');input.type='number';input.min='0';input.max='100';input.step='any';input.required=true;input.value=String(p.maxUnreportedPercent);label.append(input);
   const save=el('button','Appliquer le plafond');save.type='submit';form.append(label,save);host.append(form);
   form.addEventListener('submit',e=>{e.preventDefault();try{const next=store.setCap(input.valueAsNumber,{expectedRevision:p.revision,userConfirmed:true});render();onChange(next)}catch{status.textContent='Réglage non enregistré. Relire le stockage et réessayer.'}});
   if(postRide&&selectedSegment?.confirmed===true&&typeof selectedSegment.label==='string'&&selectedSegment.label.trim()&&selectedSegment.edge){
    const edge=selectedSegment.edge,id=edge.wayId+':'+Math.min(edge.from,edge.to)+':'+Math.max(edge.from,edge.to),already=p.ledger.entries.some(x=>x.segment===id);
    const heading=el('h3','Signalement après sortie'),where=el('p',selectedSegment.label),button=el('button',already?'Retirer cette exclusion':'Exclure ce tronçon impropre');button.type='button';host.append(heading,where,button);
    button.addEventListener('click',()=>{try{const next=store.reportSegment({edge,reason:'UNSUITABLE-ROAD',action:already?'REMOVE':'EXCLUDE',userConfirmed:true,expectedRevision:p.revision});render();onChange(next)}catch{status.textContent='Signalement non enregistré. Vérifier la révision cartographique et le tronçon.'}});
   }
  }catch{status.textContent='Préférences indisponibles ou carte modifiée. Vérification requise ; aucune exclusion ne sera ignorée.'}
 }
 render();
 return {refresh:render};
}
