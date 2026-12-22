import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, symlink, link, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { BUDGETS, fingerprint, inventoryDocument, measureDelivery, budgetFindings, verifyReadback,
  orderedFrontMatter, coverageFindings, annexFindings, preDeliveryFindings, finalDeliveryFindings } from './delivery-governance-r33b.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const digest=b=>({bytes:Buffer.byteLength(b),sha256:hash(b)});
const doc='# Édition\n## Verdict\nÉtat actuel\n## Registre A27\nA27-01\n## Feuille de réception\nÀ faire\n## Exigences D72\n+1 %\n';

async function files(t) {
  const root=await mkdtemp(join(tmpdir(),'cc-r33b-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const src=join(root,'src'),copy=join(root,'copy');await mkdir(src);await mkdir(copy);
  const names={cahier:'cahier.md',audit:'audit.md',master:'master.zip'}, originals={}, readbacks={};
  for(const [role,name] of Object.entries(names)) {
    originals[role]=join(src,name); const path=join(copy,name);
    const bytes=Buffer.from('fixture-'+role);await writeFile(originals[role],bytes);await writeFile(path,bytes);
    readbacks[role]={path,libraryId:'fixture-'+role,version:0};
  }
  return {root,originals,readbacks};
}
test('inventaire réversible avec UTF-8, CRLF, titre dupliqué, code et fin sans LF',()=>{
  const b=Buffer.from('préface\r\n# Titre\r\nD72 A27-01\r\n```js\r\n## pas un titre\r\n```\r\n## Suite\r\n## Suite\nfin');
  const i=inventoryDocument('cahier',b);
  assert.equal(i.units.length,4); assert.equal(i.sha256,hash(b));
  assert.deepEqual(Buffer.concat(i.units.map(u=>b.subarray(u.start,u.end))),b);
  for(const u of i.units)assert.equal(u.sha256,hash(b.subarray(u.start,u.end)));
  assert.equal(new Set(i.units.map(u=>u.id)).size,4);
  assert.deepEqual(i.units[1].markers,['A27-01','D72']);
});
test('rejet d’une source vide / rôle master comme document',()=>{
  assert.throws(()=>inventoryDocument('audit',Buffer.alloc(0)));
  assert.throws(()=>inventoryDocument('master',Buffer.from(doc)));
});
test('empreintes par rôle et relecture réelle de copies distinctes',async t=>{
  const {originals,readbacks}=await files(t);
  const seal=await measureDelivery(originals);
  assert.deepEqual(budgetFindings(seal),[]);
  const result=await verifyReadback(seal,originals,readbacks);
  assert.equal(result.master.sha256,seal.master.sha256);
  assert.equal(result.cahier.version,0);
});
test('troncature et substitution même longueur bloquées',async t=>{
  const {originals,readbacks}=await files(t);const seal=await measureDelivery(originals);
  await writeFile(readbacks.master.path,'fixture');
  await assert.rejects(verifyReadback(seal,originals,readbacks),/non conforme/);
  const old=await readFile(originals.master);const altered=Buffer.from(old);altered[0]^=1;
  await writeFile(readbacks.master.path,altered);
  await assert.rejects(verifyReadback(seal,originals,readbacks),/non conforme/);
});
test('source modifiée après scellement bloquée',async t=>{
  const {originals,readbacks}=await files(t);const seal=await measureDelivery(originals);
  await writeFile(originals.audit,'modifié');
  await assert.rejects(verifyReadback(seal,originals,readbacks),/non conforme/);
});
test('version absente, réemploi du même identifiant et relecture de source bloqués',async t=>{
  const {originals,readbacks}=await files(t);const seal=await measureDelivery(originals);
  await assert.rejects(verifyReadback(seal,originals,{...readbacks,audit:{...readbacks.audit,version:undefined}}),/version connecteur/);
  await assert.rejects(verifyReadback(seal,originals,{...readbacks,audit:{...readbacks.audit,libraryId:readbacks.cahier.libraryId}}),/distinctes/);
  await assert.rejects(verifyReadback(seal,originals,{...readbacks,audit:{...readbacks.audit,path:originals.audit}}),/source interdite/);
});
test('symlink, hardlink, fichier vide bloqués',async t=>{
  const {root,originals,readbacks}=await files(t);const seal=await measureDelivery(originals);
  const alias=join(root,'alias');await symlink(originals.cahier,alias);await assert.rejects(fingerprint(alias),/ordinaire/);
  await rm(readbacks.master.path);await link(originals.master,readbacks.master.path);
  await assert.rejects(verifyReadback(seal,originals,readbacks),/lien vers source/);
  await writeFile(alias+'-vide','');await assert.rejects(fingerprint(alias+'-vide'),/vide/);
});
test('budget exact, dépassement et exception strictement liée à l’empreinte',()=>{
  const a={bytes:BUDGETS.cahier+1,sha256:'a'.repeat(64)},b={bytes:BUDGETS.audit,sha256:'b'.repeat(64)},c={bytes:1,sha256:'c'.repeat(64)};
  const f={cahier:a,audit:b,master:c};
  assert.deepEqual(budgetFindings(f),['BUDGET-A-REVOIR:cahier']);
  const e={role:'cahier',...a,reason:'preuves nécessaires',reviewedBy:'revue fixture',date:'2026-12-22',noFunctionRemoved:true,noEvidenceRemoved:true};
  assert.deepEqual(budgetFindings(f,[e]),[]);
  for(const patch of [{bytes:a.bytes+1},{sha256:'f'.repeat(64)},{noEvidenceRemoved:false},{reason:''},{date:'inconnue'}])
    assert.deepEqual(budgetFindings(f,[{...e,...patch}]),['BUDGET-A-REVOIR:cahier']);
  assert.deepEqual(budgetFindings(f,[e,e]),['BUDGET-A-REVOIR:cahier']);
});
test('verdict, registre, réception en tête et dans cet ordre',()=>{
  assert.equal(orderedFrontMatter(doc),true);
  assert.equal(orderedFrontMatter(doc.replace('## Verdict','## Historique')),false);
  assert.equal(orderedFrontMatter(doc.replace('## Registre A27','### Registre A27')),false);
  assert.equal(orderedFrontMatter(doc.replace('## Verdict','## Annexes\n## Verdict')),false);
});
function coverageFixture() {
 const sources=['cahier','audit'].map(role=>({...inventoryDocument(role,Buffer.from(doc)),archivePath:`historique/${role}.md`}));
 return {sources,masterMembers:Object.fromEntries(sources.map(s=>[s.archivePath,s])),newDocuments:{cahier:doc,audit:doc},
  dispositions:sources.flatMap(s=>s.units.map(u=>({id:u.id,classification:'ACTIVE',reviewedBy:'fixture',reviewReason:'comparaison de contenu',targetRole:s.role,targetHeading:'## Exigences D72',semanticPreserved:true}))),
  review:{reviewedBy:'fixture',allActiveRequirementsPreserved:true,allReservationsPreserved:true,allDecisionsPreserved:true}};
}
test('couverture exhaustive approuvée structurellement, original conservé',()=>{
 assert.deepEqual(coverageFindings(coverageFixture()),[]);
});
test('section non revue, disposition double, original manquant, absence de revue sémantique',()=>{
 let f=coverageFixture();f.dispositions.pop();assert.ok(coverageFindings(f).some(x=>x.startsWith('UNITE-NON-REVUE')));
 f=coverageFixture();f.dispositions.push(f.dispositions[0]);assert.ok(coverageFindings(f).includes('DISPOSITION-INCONNUE-OU-DOUBLE'));
 f=coverageFixture();delete f.masterMembers['historique/cahier.md'];assert.ok(coverageFindings(f).includes('ORIGINAL-ABSENT:cahier'));
 f=coverageFixture();f.review.allDecisionsPreserved=false;assert.ok(coverageFindings(f).includes('REVUE-SEMANTIQUE-NON-ATTESTEE'));
});
test('cible active inexistante, équivalence non attestée, passage historique non revu',()=>{
 let f=coverageFixture();f.dispositions[0].targetHeading='## N’existe pas';assert.ok(coverageFindings(f).some(x=>x.startsWith('CIBLE-ACTIVE-ABSENTE')));
 f=coverageFixture();f.dispositions[0].semanticPreserved=false;assert.ok(coverageFindings(f).some(x=>x.startsWith('EQUIVALENCE-A-REVOIR')));
 f=coverageFixture();f.dispositions[0].classification='HISTORICAL';assert.ok(coverageFindings(f).some(x=>x.startsWith('CLASSEMENT-HISTORIQUE-A-REVOIR')));
});
test('annexes manque, empreinte fausse, chemin relatif dangereux et doublon',()=>{
 const a={path:'historique/master.zip',...digest('abc')};
 assert.deepEqual(annexFindings([a],{[a.path]:a}),[]);
 assert.ok(annexFindings([a],{}).some(x=>x.startsWith('ANNEXE-ABSENTE-OU-ALTEREE')));
 assert.ok(annexFindings([a],{[a.path]:digest('abd')}).length);
 assert.ok(annexFindings([{...a,path:'../master.zip'}],{}).includes('ANNEXE-INVALIDE'));
 assert.ok(annexFindings([a,a],{[a.path]:a}).includes('ANNEXE-INVALIDE'));
});

test('annexe vide légitime conservée et vérifiée, livrable vide refusé',()=>{
 const a={path:'depot/.nojekyll',...digest('')};
 assert.deepEqual(annexFindings([a],{[a.path]:a}),[]);
 assert.ok(budgetFindings({cahier:a,audit:a,master:a}).every(x=>x.startsWith('FICHIER-INVALIDE')));
});

function deliveryFixture(){
 const coverage=coverageFixture();coverage.currentDocumentPaths={cahier:'documents/cahier.md',audit:'documents/audit.md'};
 const seal={cahier:{name:'cahier.md',...digest(doc)},audit:{name:'audit.md',...digest(doc)},master:{name:'master.zip',...digest('fixture archive')}};
 const members={...coverage.masterMembers,'documents/cahier.md':seal.cahier,'documents/audit.md':seal.audit};
 const archiveProof={outer:seal.master,decryptedAndRead:true,manifestVerified:true,encryption:'AES-256',members,memberCount:Object.keys(members).length};
 const expectedAnnexes=Object.entries(coverage.masterMembers).map(([path,x])=>({path,...x}));
 const readbacks=Object.fromEntries(Object.entries(seal).map(([r,v])=>[r,{...v,libraryId:r,version:0}]));
 return {input:{seal,coverage,expectedAnnexes,archiveProof},readbacks};
}
test('barrière globale avant transfert et clôture sur trois relectures distinctes',()=>{
 const {input,readbacks}=deliveryFixture();
 assert.deepEqual(preDeliveryFindings(input),[]);
 assert.deepEqual(finalDeliveryFindings(input,readbacks),[]);
 assert.ok(finalDeliveryFindings(input,{...readbacks,master:null}).includes('RELECTURE-CONNECTEUR-NON-VERIFIEE:master'));
});
test('maître non déchiffré, document modifié après revue, annexe manquante bloquent',()=>{
 let {input}=deliveryFixture();input.archiveProof.decryptedAndRead=false;
 assert.ok(preDeliveryFindings(input).includes('MAITRE-NON-VERIFIE'));
 ({input}=deliveryFixture());input.coverage.newDocuments.audit+='correction non revue';
 assert.ok(preDeliveryFindings(input).includes('DOCUMENT-REVU-DIFFERENT:audit'));
 ({input}=deliveryFixture());delete input.archiveProof.members['historique/cahier.md'];
 const issues=preDeliveryFindings(input);assert.ok(issues.includes('MAITRE-NON-VERIFIE')&&issues.includes('ORIGINAL-ABSENT:cahier')&&issues.some(x=>x.startsWith('ANNEXE-ABSENTE-OU-ALTEREE')));
});
