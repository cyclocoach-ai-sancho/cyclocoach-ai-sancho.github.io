// Display only the verified derived report. No estimate, prescription or
// fabricated value is added to the 12-rubric contract.
import {RUBRICS,LABELS} from '../r32w/report.mjs';
const finite=Number.isFinite,ck=(b,m)=>{if(!b)throw Error(m)};
const n=(x,d=0)=>finite(x)?x.toLocaleString('fr-FR',{maximumFractionDigits:d,minimumFractionDigits:0}):'—';
const unit=(x,u,d=0)=>finite(x)?n(x,d)+' '+u:'—';
const time=x=>finite(x)?(Math.floor(x/3600000)?Math.floor(x/3600000)+' h ':'')+Math.floor(x/60000)%60+' min '+Math.floor(x/1000)%60+' s':'—';
const km=x=>finite(x)?unit(x/1000,'km',2):'—';
const pct=x=>finite(x)?unit(x*100,'%',1):'—';
const statuses={'OBSERVATIONS-PARTIELLES':'Observations partielles','NON-APPLICABLE':'Non applicable','OBSERVE':'Observé','NON-EVALUABLE':'Non évaluable','DESCRIPTIF':'Descriptif','DESCRIPTIF-FIT':'Descriptif FIT','COMPARAISONS-DESCRIPTIVES':'Comparaisons descriptives','PALMARES-SOUS-ENSEMBLE':'Sous-ensemble seulement','FAITS-OBSERVES':'Faits observés','QUALITE-DES-DONNEES':'Qualité des données','BILAN-PROVISOIRE':'Bilan provisoire','SERIES-DESCRIPTIVES':'Séries descriptives'};
const facts={'DISTANCE-DE-ROULAGE-OBSERVEE':'Distance de roulage observée','FC-OBSERVEE':'Fréquence cardiaque observée','CADENCE-OBSERVEE':'Cadence observée','RELIEF-DESCRIPTIF-DISPONIBLE':'Relief descriptif disponible'};
const issues={'ROULAGE-NON-OBSERVE':'Une partie du roulage n’a pas été observée.','FC-ABSENTE':'Fréquence cardiaque absente.','CADENCE-ABSENTE':'Cadence absente.','PENTE-PARTIELLE-OU-INCONNUE':'Pente partielle ou inconnue.','PENTE-NON-STABILISEE':'Pente non stabilisée.','HISTORIQUE-COMPARABLE-NON-DISPONIBLE':'Historique comparable non chargé.','FIT-NON-ASSOCIE':'FIT non associé.'};
const p=(label,value)=>[label,value],kv=(...pairs)=>({pairs}),note=text=>({text}),table=(heading,headers,rows)=>({heading,headers,rows});
const source=fit=>fit?'FIT original (référence sportive) et journal GPS complémentaire':'GPS natif — observations partielles';
export function presentReport(r){
 ck(r?.schema==='CCAI-native-coach-report-v1'&&r.savedActivity===true&&r.structureComplete===true&&r.rubricCount===12&&r.activationAuthorized===false&&r.gradeQualified===false&&r.rubrics?.length===12&&r.rubrics.every((x,i)=>x.id===RUBRICS[i]&&x.title===LABELS[i]&&statuses[x.status]),'RAPPORT-FORMAT');
 const d=r.rubrics.map(x=>x.data),z=d[0].native,fit=d[0].fit,g=d[4],m=d[3],a=d[2],fitRows=g.fit?.groups??[],comparison=d[6].comparisons??[],curves=d[11];
 const slopeTable=(heading,rows,origin)=>table(heading,['Pente','Temps','Vitesse km/h','FC bpm','Cad. tr/min','VAM m/h'],rows.map(x=>[x.label??x.slope,origin==='native'?time(x.candidateMs):time(x.seconds*1000),n(origin==='native'?x.speedCandidateKmh:x.speed,1),n(origin==='native'?x.heart.mean:x.heart),n(origin==='native'?x.cadence.mean:x.cadence,1),n(x.vam)]));
 const sections=[
  [kv(p('Source',source(fit)),p('Durée écoulée',time(z.elapsedMs)),p('Roulage observé',time(z.rollingMs)),p('Pause',time(z.pausedMs)),p('Mouvement inconnu',time(z.unknownMotionMs)),p('Distance observée GPS',km(z.observedDistanceM)),p('Distance totale GPS',km(z.totalDistanceM)),p('Vitesse observée GPS',unit(z.observedSpeedKmh,'km/h',1)),p('D+ descriptif GPS',unit(z.observedCoarseAscentM,'m')),p('D+ total GPS',unit(z.totalAscentM,'m'))),...(fit?[kv(p('Distance déclarée FIT',km(fit.distanceM)),p('D+ déclaré FIT',unit(fit.ascentM,'m')),p('Temps actif déclaré FIT',time(fit.timerMs)))]:[]),note('Météo et ressenti non fournis. Les deux sources ne sont jamais additionnées.')],
  [note('Sortie libre : aucun objectif prescrit, aucune note sur 10.')],
  [kv(p('Cadence observée GPS',unit(a.actualCadence?.mean,'tr/min',1)),p('Cadence positive GPS',unit(a.positiveCadence?.mean,'tr/min',1))),note('Aucune grille prescrite. Aucun pourcentage de respect à calculer.')],
  [kv(p('FC moyenne GPS',unit(m.native.mean,'bpm')),p('Temps FC observé',time(m.native.observedMs)),...(m.fit?[p('FC moyenne FIT',unit(m.fit.mean,'bpm')),p('Temps FC FIT',time(m.fit.seconds*1000))]:[])),note('Pas de conclusion physiologique à partir de ces seules observations.')],
  [kv(p('Couverture pente candidate',pct(g.nativeCoverage)),p('Plat exactement 0 %',km(g.neutral.exactZeroM)),p('Quasi-plat positif < 1 %',km(g.neutral.underOnePositiveM)),p('Quasi-plat négatif > −1 %',km(g.neutral.underOneNegativeM))),note('Distances classées observées seulement : zéro ne signifie pas absence de pente sur tout le trajet. Montée dès +1 %, descente dès −1 %. Relief de chaussée non qualifié ; VAM native non calculée.'),slopeTable('GPS — classes descriptives',g.native,'native'),...(fitRows.length?[slopeTable('FIT — classes descriptives',fitRows,'fit')]:[])],
  [note('Ratio natif non calculé. Le FIT fournit un ratio descriptif uniquement si les données sont suffisantes.'),...(d[5].fit?[table('FIT',['Pente','VAM/FC','Temps FC'],d[5].fit.map(x=>[x.label,n(x.value,2),time(x.pairedSeconds*1000)]))]:[])],
  [note(comparison.length?'Comparaisons descriptives, conditions non contrôlées.':'Aucune comparaison historique évaluable dans ce rapport.'),...(comparison.length?[table('Différences observées',['Pente','Δ vitesse','Δ FC','Δ cadence'],comparison.map(x=>[x.label,n(x.differences.speedKmh,1),n(x.differences.heart),n(x.differences.cadence,1)]))]:[])],
  [kv(p('Références disponibles',n(d[7].historySubsetCount)),...(d[7].fitSubsetRecords?[p('Distance max. déclarée du sous-ensemble',km(d[7].fitSubsetRecords.declaredDistanceM?.max)),p('D+ max. déclaré du sous-ensemble',unit(d[7].fitSubsetRecords.declaredAscentM?.max,'m'))]:[])),note('Aucun record absolu établi : inventaire historique complet non prouvé.')],
  [note(d[8].facts.length?d[8].facts.map(x=>facts[x]??'Observation disponible').join(' · '):'Pas de fait sportif suffisamment observé.')],
  [note(d[9].issues.length?d[9].issues.map(x=>issues[x]??'Donnée à vérifier.').join(' '):'Aucune lacune relevée par ce contrôle.'),note('Une lacune de mesure n’est pas une faiblesse sportive.')],
  [note('Bilan provisoire. '+(d[10].nextPriority==='COMPLETER-OU-QUALIFIER-LES-DONNEES'?'Compléter ou qualifier les données.':'Conserver les observations.')+' Aucune prescription ni conclusion de progression.')],
  [note('Durée des blocs classés par pente. Les lacunes ne sont pas interpolées.'),{bars:curves.native.slope.map(x=>({label:x.label,seconds:x.seconds}))},...(curves.fit?[{heading:'FIT — durées classées',bars:curves.fit.slope.map(x=>({label:x.label,seconds:x.seconds}))}]:[]),note(comparison.length?'Les écarts descriptifs sont présentés dans la rubrique Efficience.':'Courbes de progression non évaluables sans références comparables.')]
 ];
 return {source:source(!!fit),rubrics:r.rubrics.map((x,i)=>({title:x.title,status:statuses[x.status],blocks:sections[i]})),analysisComplete:false,fitAssociated:!!r.fitAssociation}
}
const el=(tag,text)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;return a};
export function renderReport(container,report){
 const view=presentReport(report);container.replaceChildren();
 for(const [i,s] of view.rubrics.entries()){
  const details=el('details'),head=el('summary',s.title+' — '+s.status);details.dataset.rubric=RUBRICS[i];details.open=i===0;details.append(head);
  for(const block of s.blocks){
   if(block.heading){const h=el('p',block.heading);h.className='subhead';details.append(h)}
   if(block.text)details.append(el('p',block.text));
   if(block.pairs){const dl=el('dl');for(const [k,v] of block.pairs)dl.append(el('dt',k),el('dd',v));details.append(dl)}
   if(block.headers){const t=el('table'),h=el('thead'),hr=el('tr');for(const k of block.headers){const th=el('th',k);th.scope='col';hr.append(th)}h.append(hr);t.append(h);const b=el('tbody');for(const row of block.rows){const tr=el('tr');for(const v of row)tr.append(el('td',v));b.append(tr)}t.append(b);details.append(t)}
   if(block.bars){const max=block.bars.reduce((m,x)=>Math.max(m,finite(x.seconds)?x.seconds:0),0);for(const x of block.bars){const row=el('div'),track=el('div'),bar=el('div');row.className='barline';track.className='bartrack';bar.className='barvalue';bar.style.width=(max>0&&finite(x.seconds)?100*x.seconds/max:0)+'%';track.append(bar);row.append(el('span',x.label),track,el('span',unit(x.seconds,'s')));details.append(row)}}
  }
  container.append(details)
 }
 return view
}
