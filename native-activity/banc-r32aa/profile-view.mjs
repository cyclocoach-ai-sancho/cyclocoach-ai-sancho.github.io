const finite=Number.isFinite,fmt=(v,unit='',digits=1)=>finite(v)?v.toLocaleString('fr-FR',{maximumFractionDigits:digits})+(unit?' '+unit:''):'—';
const pct=v=>finite(v)?fmt(v*100,'%',1):'—',dist=v=>finite(v)?fmt(v/1000,'km',2):'—';
const status={'PROFILE-COMPLETE':'Profil descriptif complet','PROFILE-PARTIAL':'Profil partiel','PROFILE-ABSENT':'Altitude exploitable absente','TRACE-REVIEW':'Trace à revoir','GEOMETRY-REVIEW':'Géométrie à revoir','HORS-OBJECTIF':'Hors critères du plan','A-COMPLETER':'Données à compléter','CONFORME-PROFIL':'Correspondance descriptive','WORKOUT-REQUIRED':'Plan requis','PASS':'Compatible','FAIL':'Hors critère','UNKNOWN':'Indéterminé'};
const source={'GPX-ORIGINAL':'Altitude déclarée dans le GPX','GPX-EXACT-OVERLAY':'Profil complémentaire distinct','LOCAL-GEOTIFF-MNT-CANDIDATE':'MNT local candidat (altitude du sol)','NONE':'Source exploitable absente'};
const metrics={distanceM:['Distance','m'],estimatedMinutes:['Durée indicative à vitesse constante','min'],ascentM:['D+ descriptif','m'],descentM:['D− descriptif','m'],bandFraction:['Part de distance par classes','%']};
export function profilePresentation(p){
 if(!p||p.status==='TRACE-REVIEW')return {title:'Trace à revoir',pairs:[],bands:[],neutral:[],note:'Aucune valeur extrapolée.'};
 return {title:status[p.status]??'Profil descriptif',pairs:[['Source',p.altitudeCoverage===0?'Aucune altitude exploitable dans ce profil':source[p.source]??'Source non déterminée'],['Distance géométrique',dist(p.distanceM)],['Altitude exploitable',pct(p.altitudeCoverage)],['Pente classée',pct(p.slopeCoverage)],['D+ total descriptif',fmt(p.ascentM,'m')],['D− total descriptif',fmt(p.descentM,'m')],['D+ sur portions connues',fmt(p.observedAscentM,'m')],['D− sur portions connues',fmt(p.observedDescentM,'m')],['Altitude min. / max. observée',fmt(p.minAltitudeM,'m')+' / '+fmt(p.maxAltitudeM,'m')]],bands:(p.bands??[]).map(b=>[b.label,dist(b.metres),pct(b.fraction)]),neutral:p.neutral?[['0 % exact',dist(p.neutral.exactZeroM)],['Quasi-plat positif',dist(p.neutral.underOnePositiveM)],['Quasi-plat négatif',dist(p.neutral.underOneNegativeM)]]:[],note:'Distances classées observées seulement ; inconnu ≠ plat. Montée dès +1 %, plat exactement 0 %, descente dès −1 %. Relief de chaussée non qualifié.'}
}
const el=(tag,text)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;return a};
function pairs(container,rows){const dl=el('dl');for(const [k,v] of rows)dl.append(el('dt',k),el('dd',v));container.append(dl)}
function table(container,headers,rows){const t=el('table'),h=el('thead'),hr=el('tr');for(const k of headers){const th=el('th',k);th.scope='col';hr.append(th)}h.append(hr);t.append(h);const b=el('tbody');for(const row of rows){const tr=el('tr');for(const v of row)tr.append(el('td',v));b.append(tr)}t.append(b);container.append(t)}
export function renderProfile(container,p){const v=profilePresentation(p);container.append(el('h3',v.title));if(v.pairs.length)pairs(container,v.pairs);if(v.bands.length)table(container,['Classe','Distance','Part'],v.bands);if(v.neutral.length)pairs(container,v.neutral);container.append(el('p',v.note));return v}
function checkLabel(c){const [label,unit]=metrics[c.metric]??['Critère',''];const display=x=>unit==='%'?pct(x):fmt(x,unit);
 return [label+(c.bands?' ('+c.bands.join(', ')+')':''),display(c.min)+' – '+display(c.max),display(c.observed?.min)+' – '+display(c.observed?.max),status[c.status]??'Indéterminé']
}
export function renderRouteReview(container,review,names){
 container.replaceChildren();for(const r of review.rows){
  const detail=el('details');detail.open=review.selectedId===r.id||review.rows.length===1;
  detail.append(el('summary',(names.get(r.id)??r.id)+' · '+(status[r.status]??'À revoir')));
  const id=r.routeIdentity;const digest=id.originalSha256??id.generatedDigest;
  detail.append(el('p',(r.routeSource==='generated'?'Géométrie préparée ; identité':'GPX original ; SHA-256')+' : '+digest.slice(0,12)+(id.itemIndex===null?'':' · élément '+(id.itemIndex+1))));
  renderProfile(detail,r.profile);
  if(r.localTerrainUsed){detail.append(el('p','Profil GPX ou géométrie initiale conservés. Le MNT candidat est séparé, jamais fusionné. Référentiel vertical non vérifié.'));if(r.originalProfile){const original=el('details');original.append(el('summary','Profil initial'));renderProfile(original,r.originalProfile);detail.append(original)}}
  else if(r.localTerrain)detail.append(el('p','MNT non retenu : couverture non améliorée ou contrôle incomplet.'));
  if(r.checks.length)table(detail,['Critère','Attendu','Observé','État'],r.checks.map(checkLabel));
  container.append(detail)
 }
}
