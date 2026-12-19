const n=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}),dt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'});
const kinds={road:'Route',indoor:'Intérieur',virtual:'Virtuel'},modes={strict:'Strict','provisional-interior':'Intérieur provisoire','conditional-candidate':'Conditionnel','declared-only':'Déclaratif seul'};
const keys={distance:['Distance','km'],ascent:['D+ déclaré','m'],hours:['Durée au chronomètre','h'],speed:['Vitesse moyenne','km/h'],density:['Relief déclaré par km','m/km'],seconds:['Durée du passage','s'],vam:['VAM','m/h'],heart:['Fréquence cardiaque','bpm'],cadence:['Cadence','tr/min'],ratio:['VAM/FC','m/h/bpm'],altitude:['Altitude moyenne enregistrée','m']};
const supplemental={ 'same-day':'Repère descriptif du même jour (pas de progression temporelle)',later:'Contexte rétrospectif de dates ultérieures (pas une référence antérieure)'};
const el=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a},fmt=(x,u)=>x===null?'indisponible':n.format(x)+' '+u;
function level(l,scope){return l==='exact'?'Même passage géographiquement qualifié':l==='near'?(scope==='slope'?'Pente et altitude proches':scope==='activity'?'Distance et relief proches':'Pente et longueur proches'):l==='slope'?'Pente similaire (contexte différent possible)':'Repère descriptif plus large'}
function refs(summary,u){
 const a=el('details','');a.append(el('summary','Dates et sources ('+summary.days+')'));const list=el('div',''),b=el('button','Plus de références');b.className='secondary';let count=8;
 function fill(){list.replaceChildren(...summary.sources.slice(0,count).map(r=>{const x=el('article','');x.append(el('h3',dt.format(r.startMs)+' · '+fmt(r.value,u)));
  if(r.startMs!==r.activityStartMs)x.append(el('p','Sortie : '+dt.format(r.activityStartMs)));
  const context=[];if(r.mode!==null)context.push(modes[r.mode]);if(r.grade!==null)context.push(fmt(r.grade,'%'));if(r.meters!==null)context.push(fmt(r.meters,'m de blocs'));if(r.altitude!==null)context.push('altitude '+fmt(r.altitude,'m'));if(r.distance!==null)context.push(fmt(r.distance,'km'));if(r.seconds!==null)context.push(fmt(r.seconds,'s'));if(r.enough===false)context.push('échantillon court');if(context.length)x.append(el('p',context.join(' · ')));return x}));
  b.hidden=count>=summary.sources.length;
 }
 b.onclick=()=>{count+=8;fill()};fill();a.append(list,b);return a;
}
function reference(label,summary,u,contextOnly){
 const a=el('div','');a.className='ref'+(contextOnly?' context':'');const h=el('p',label);h.className='tier';
 a.append(h,el('p','Médiane : '+fmt(summary.median,u)+' · étendue observée '+fmt(summary.min,u)+' à '+fmt(summary.max,u)),el('p',summary.days+' date(s) retenue(s) · '+summary.candidates+' observation(s) admissible(s) pour ce niveau.'+(summary.days===1?' Une seule date : repère limité.':'')),refs(summary,u));return a;
}
function metric(m,scope){
 const [name,u]=keys[m.key],a=el('article','');a.append(el('h3',name));const value=el('p',m.current===null?(m.partial?fmt(m.partial.value,u)+' observés':'Indisponible'):fmt(m.current,u));value.className='value';a.append(value);
 if(m.partial)a.append(el('p','Couverture '+fmt(m.partial.coverage,'%')+' : moyenne de la portion réellement renseignée, pas de la totalité.'));
 if(m.reference)a.append(reference(level(m.level,scope)+(m.referenceForContextOnly?' · contexte seulement (mesure actuelle partielle)':m.descriptiveOnly?' · contexte seulement':''),m.reference,u,m.descriptiveOnly));
 else if(m.status==='missing-current')a.append(el('p','Mesure non renseignée ou non qualifiée ; les autres mesures restent exploitables.'));
 else if(m.status==='context-only')a.append(el('p','Pas de référence antérieure distincte à ce niveau ; les repères suivants restent exploitables à titre descriptif.'));
 else if(m.status==='current-only'||m.status==='partial-current')a.append(el('p','Mesure conservée ; pas de référence antérieure admissible pour cette mesure.'));
 for(const x of m.supplementaryContexts??[]){const label=supplemental[x.label]??('Autre qualification du chronomètre : '+modes[x.label.slice(5)]+' (contexte séparé)');a.append(reference(label,x.summary,u,true))}
 return a;
}
export {el,fmt,dt,kinds,modes,metric};
