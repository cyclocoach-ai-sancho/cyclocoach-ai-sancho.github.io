import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.dirname(here);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const exists=p=>fs.existsSync(p);
const norm=p=>p.split(path.sep).join('/');
export function validate(data,plan,has=()=>true,prior=null){
  const errors=[],ids=new Set(),domains=new Set();
  for(const item of data.entries??[]){
    if(!/^[A-Z]{2,3}-\d{2}$/.test(item.id)||ids.has(item.id)) errors.push('Identifiant absent ou dupliqué: '+item.id);
    ids.add(item.id);domains.add(item.domain);
    for(const k of ['feature','domain','software','android','terrain','integration','next'])if(typeof item[k]!=='string'||!item[k].trim())errors.push(item.id+' champ '+k+' manquant');
    if(!Array.isArray(item.references)||!item.references.length)errors.push(item.id+' preuve absente');
    for(const ref of item.references??[]){
      if(ref.startsWith('old:')){if(!/^old:h5d810\/[^/]+\.mjs$/.test(ref)||!data.current_source?.historical_ref)errors.push(item.id+' référence historique non ancrée');}
      else if(ref.startsWith('/')||ref.includes('..')||!has(ref))errors.push(item.id+' référence manquante: '+ref);
    }
    const before=prior?.entries?.find(x=>x.id===item.id);
    if(before){const {updates:a=[],...prev}=before;const {updates:b=[],...now}=item;
      if(JSON.stringify(a)!==JSON.stringify(b.slice(0,a.length)))errors.push(item.id+' historique remplacé');
      if(JSON.stringify(prev)!==JSON.stringify(now)&&(b.length<=a.length||!b.at(-1)?.reason||!b.at(-1)?.reference))errors.push(item.id+' modification sans motif/preuve ajoutés');
    }
  }
  const journal=data.decision_journal;
  if(!Array.isArray(journal)||!journal.length)errors.push('Journal des décisions absent');
  const eventIds=new Set(),decisions=new Set();
  for(const e of journal??[]){
    if(!/^J-\d{4,}$/.test(e.event)||eventIds.has(e.event))errors.push('Événement de décision invalide ou dupliqué');
    eventIds.add(e.event);
    for(const k of ['decision','date','origin','summary','next'])if(typeof e[k]!=='string'||!e[k].trim())errors.push('Journal : champ manquant '+k);
    if(!['DECIDE','IMPLEMENTE','VALIDE','REPORTE','REMPLACE'].includes(e.stage))errors.push('Journal : étape inconnue');
    if(e.stage!=='DECIDE'&&!decisions.has(e.decision))errors.push('Journal : décision initiale manquante '+e.decision);
    if(e.stage==='DECIDE')decisions.add(e.decision);
    if(!e.references?.length||e.references.some(ref=>typeof ref!=='string'||ref.startsWith('/')||ref.includes('..')||!has(ref)))errors.push('Journal : référence manquante');
  }
  const oldJournal=prior?.decision_journal;
  if(oldJournal&&JSON.stringify(oldJournal)!==JSON.stringify((journal??[]).slice(0,oldJournal.length)))errors.push('Historique des décisions modifié ou supprimé');
  for(const old of prior?.entries??[])if(!ids.has(old.id))errors.push('Acquis supprimé: '+old.id);
  for(let n=1;n<=10;n++)if(!domains.has('A27-'+String(n).padStart(2,'0')))errors.push('Réserve absente: '+n);
  if(!domains.has('D77'))errors.push('D77 absent');
  const planned=new Set();
  for(const action of plan.items??[]){if(!['REUSE','INTEGRATE','BLOCKED'].includes(action.decision)||!action.delta?.trim()||!action.ids?.length)errors.push('Action sans justification');for(const id of action.ids??[]){if(!ids.has(id)||planned.has(id))errors.push('Action sans acquis unique: '+id);planned.add(id);}}
  if(!plan.gate?.trim()||typeof plan.ready!=='boolean')errors.push('Porte de réception absente');
  if(plan.ready){for(const kind of ['integrated','android','scenario'])if(!plan.evidence?.some(x=>x.kind===kind&&x.version&&x.reference&&x.result==='PASS'&&has(x.reference)))errors.push('Déclaration prêt non étayée: '+kind);const versions=new Set(plan.evidence?.filter(x=>['integrated','android','scenario'].includes(x.kind)).map(x=>x.version));if(versions.size!==1)errors.push('Versions de réception incompatibles');}
  return errors;
}
function scan(dir=root){const out=[];for(const ent of fs.readdirSync(dir,{withFileTypes:true})){if(['.git','node_modules'].includes(ent.name))continue;const full=path.join(dir,ent.name);if(ent.isDirectory())out.push(...scan(full));else if(ent.isFile()){const rel=norm(path.relative(root,full));if(/^documentation\//.test(rel)||/\.test\.(?:mjs|js|ts)$/.test(rel)||/^\.github\/workflows\//.test(rel))out.push(rel);}}return out.sort();}
const cell=v=>String(v).replaceAll('|','\\|').replaceAll('\n',' ');
export function render(data){const historic='https://github.com/'+data.current_source.historical_repo+'/blob/'+data.current_source.historical_ref+'/';return [
  '# CycloCoach AI — registre permanent des acquis','',
  'Dernière mise à jour : '+data.updated+' · '+data.module+' · NON-ACTIVE',
  '',data.scope.qualification,data.scope.inventory,data.scope.remaining,'',
  'Références : [règles de reprise](../AGENTS.md) · [plan en cours](plan.json) · [index des preuves](INDEX.json) · [source canonique](acquis.json).','',
  '## Journal des décisions récentes','',
  ...(data.decision_journal??[]).slice(-10).flatMap(e=>['- '+e.date+' — '+e.event+' · '+e.stage+' — '+e.summary+' Suite : '+e.next+' ('+e.references.map(r=>'['+r+'](../'+r+')').join(' ; ')+')']),
  '', 'Historique intégral conservé dans acquis.json. Les décisions, implémentations et validations ont des statuts distincts.','',
  'Sources historiques et résultats négatifs conservés. Une preuve simulée n’est jamais une preuve physique. Aucun statut général « application prête ».','',
  ...data.entries.flatMap(e=>['## '+e.id+' — '+e.feature+' ('+e.domain+')','','- Logiciel : '+e.software,'- Android à l’arrêt : '+e.android,'- Terrain : '+e.terrain,'- Intégration : '+e.integration,'- Suite : '+e.next,'- Preuves : '+e.references.map(r=>r.startsWith('old:')?'['+r.slice(4)+']('+historic+r.slice(4)+')':'['+r+'](../'+r+')').join(' ; '),''])
].join('\n')+'\n';}
export function main(){const data=read(path.join(here,'acquis.json')),plan=read(path.join(here,'plan.json'));const baseline=process.argv.find(x=>x.startsWith('--baseline='));const prior=baseline?read(baseline.slice(11)):null;
 const errors=validate(data,plan,p=>exists(path.join(root,p)),prior);const docs=scan();const index={schema:1,note:'Inventaire mécanique des chemins actuels; présence ≠ résultat exécuté ou qualification. Anciens dépôts : preuves épinglées dans acquis.json, rapprochement à poursuivre.',documents:docs.filter(x=>x.startsWith('documentation/')),tests:docs.filter(x=>/\.test\.(?:mjs|js|ts)$/.test(x)),workflows:docs.filter(x=>x.startsWith('.github/workflows/'))};
 for(const [name,value] of [['ACQUIS.md',render(data)],['INDEX.json',JSON.stringify(index,null,2)+'\n']]){const f=path.join(here,name);if(process.argv.includes('--write'))fs.writeFileSync(f,value);else if(!exists(f)||fs.readFileSync(f,'utf8')!==value)errors.push(name+' absent ou périmé, régénérer');}
 if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}else console.log('REGISTRE-OK',data.entries.length+' fonctions',index.documents.length+' documents',index.tests.length+' suites',index.workflows.length+' workflows','plan prêt:',plan.ready);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
