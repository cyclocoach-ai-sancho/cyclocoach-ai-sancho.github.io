// Display of live diagnostic measurements only. No target, retention or activation.
const specs = {
 heart: {label:'Fréquence cardiaque',unit:'bpm',min:25,max:250},
 cadence: {label:'Fréquence de pédalage',unit:'tr/min',min:15,max:220}
};
export function measurementView(kind,view){
 const spec=specs[kind];if(!spec)throw Error('CAPTEUR');
 const base={label:spec.label,unit:spec.unit,value:'—',status:'Non connecté'};
 if(view?.linked!==true)return base;
 const {value}=view;
 // Current CSC reader never corroborates measured zero. Do not infer freewheeling.
 if(view.valid===true&&Number.isFinite(value)&&value>=spec.min&&value<=spec.max)
  return {...base,value:String(Math.round(value)),status:'Mesure reçue'};
 return {...base,status:view.detail==='signal perdu'?'Signal périmé':view.detail==='aucun tour récent'?'Aucun tour récent — cadence inconnue':'Connecté — mesure indisponible'};
}
export function attachLiveTelemetry(container,{document=container?.ownerDocument}={}){
 if(!document||!container)throw Error('ÉCRAN');
 const section=document.createElement('section');section.setAttribute('aria-label','Mesures réelles des capteurs');
 const nodes={};
 for(const [kind,spec] of Object.entries(specs)){
  const item=document.createElement('div'),label=document.createElement('p'),value=document.createElement('strong'),status=document.createElement('p');
  label.textContent=spec.label;value.style.fontSize=kind==='cadence'?'2.6rem':'2rem';value.style.fontVariantNumeric='tabular-nums';
  item.append(label,value,status);section.append(item);nodes[kind]={value,status};
 }
 container.append(section);
 function refresh(channels={}){
  for(const kind of Object.keys(specs)){
   let sample=null;try{sample=channels[kind]?.view?.()??null}catch{}
   const view=measurementView(kind,sample);
   nodes[kind].value.textContent=view.value+' '+view.unit;
   nodes[kind].status.textContent=view.status;
  }
 }
 refresh();
 return Object.freeze({refresh,clear:()=>refresh(),remove(){refresh();section.remove()}});
}
