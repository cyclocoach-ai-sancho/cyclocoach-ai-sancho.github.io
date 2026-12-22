/** R33B — contrôle indépendant des éditions, jamais importé par l'application.
 * Les objets de preuve sont alimentés par les vérifications réelles du maître et
 * les copies relues du connecteur. Un contrôle structurel n'est pas un audit sémantique.
 */
import { createHash } from 'node:crypto';
import { open, lstat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { basename, resolve } from 'node:path';

export const ROLES = Object.freeze(['cahier', 'audit', 'master']);
export const BUDGETS = Object.freeze({ cahier: 120 * 1024, audit: 120 * 1024, master: 100 * 1024 * 1024 });
const SHA = /^[a-f0-9]{64}$/;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const validDigest = x => x && Number.isSafeInteger(x.bytes) && x.bytes >= 0 && SHA.test(x.sha256);
const same = (a,b) => validDigest(a) && validDigest(b) && a.bytes === b.bytes && a.sha256 === b.sha256;
const nonempty = s => typeof s === 'string' && s.trim().length > 0;
const allowedPath = s => nonempty(s) && !s.startsWith('/') && !s.includes('\\') && s.split('/').every(x=>x && x !== '.' && x !== '..');
const assert = (condition, msg) => {if (!condition) throw new Error(msg);};

export async function fingerprint(file) {
  const prior = await lstat(file);
  assert(prior.isFile() && !prior.isSymbolicLink(), 'fichier ordinaire requis');
  const fd = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const initial = await fd.stat();
    assert(initial.isFile() && initial.dev===prior.dev && initial.ino===prior.ino, 'fichier remplacé');
    const hash = createHash('sha256');
    let bytes=0;
    for await (const chunk of fd.createReadStream({autoClose:false})) {hash.update(chunk);bytes+=chunk.length;}
    const end=await fd.stat(), visible=await lstat(file);
    assert(initial.dev===end.dev && initial.ino===end.ino && initial.ino===visible.ino && initial.dev===visible.dev &&
      initial.size===end.size && end.size===bytes && initial.mtimeMs===end.mtimeMs && initial.ctimeMs===end.ctimeMs, 'fichier modifié pendant lecture');
    assert(bytes>0, 'fichier vide');
    return {name:basename(file),bytes,sha256:hash.digest('hex')};
  } finally {await fd.close();}
}

/** Découpage réversible, exhaustif, au niveau des octets. Titres = repères, pas classification.
 * Les occurrences de décisions/réserves sont des index d'aide à la revue, pas une liste des exigences.
 */
export function inventoryDocument(role, raw) {
  assert(['cahier','audit'].includes(role) && Buffer.isBuffer(raw) && raw.length>0, 'document source invalide');
  const whole=sha(raw);const bounds=[0];let fenced=null;
  for(let offset=0;offset<raw.length;) {
    let end=raw.indexOf(10,offset);if(end<0)end=raw.length;else end++;
    const line=raw.subarray(offset,end).toString('utf8').replace(/\r?\n$/,'');
    const fence=line.match(/^ {0,3}(`{3,}|~{3,})\s*(.*)$/);
    if(fence) {
      if(!fenced)fenced={c:fence[1][0],len:fence[1].length};
      else if(fence[1][0]===fenced.c && fence[1].length>=fenced.len && !fence[2].trim())fenced=null;
    } else if(!fenced && offset>0 && /^ {0,3}#{1,6}\s+\S/.test(line)) bounds.push(offset);
    offset=end;
  }
  bounds.push(raw.length);
  const units=bounds.slice(0,-1).map((start,i)=>{
    const end=bounds[i+1], b=raw.subarray(start,end), body=b.toString('utf8');
    const digest=sha(b);
    const markers=[...new Set(body.match(/\b(?:A27-\d{2}|D\d{1,3})\b/g)??[])].sort();
    return {id:`${role}:${whole}:${start}`,start,end,bytes:b.length,sha256:digest,
      heading:body.split(/\r?\n/,1)[0].trim(),markers};
  });
  assert(units.reduce((n,x)=>n+x.bytes,0)===raw.length,'couverture octets');
  return {role,bytes:raw.length,sha256:whole,units};
}

export async function measureDelivery(paths) {
  assert(Object.keys(paths).length===3 && ROLES.every(role=>nonempty(paths[role])),'trois fichiers requis');
  const names=new Set(), files={};
  for(const role of ROLES) {
    const f=await fingerprint(paths[role]);
    assert(!names.has(f.name),'noms dupliqués');names.add(f.name);
    files[role]={...f,budgetBytes:BUDGETS[role],overBudget:f.bytes>BUDGETS[role]};
  }
  return files;
}

/** Exception ciblée et datée, liée aux octets exacts. Aucune troncature ou suppression. */
export function budgetFindings(files, exceptions=[]) {
  const issues=[];
  for(const role of ROLES) {
    const f=files?.[role];
    if(!validDigest(f)||f.bytes===0){issues.push(`FICHIER-INVALIDE:${role}`);continue;}
    if(f.bytes<=BUDGETS[role])continue;
    const matches=exceptions.filter(e=>e.role===role && same(e,f) &&
      nonempty(e.reason) && nonempty(e.reviewedBy) && /^\d{4}-\d{2}-\d{2}$/.test(e.date??'') &&
      e.noFunctionRemoved===true && e.noEvidenceRemoved===true);
    if(matches.length!==1)issues.push(`BUDGET-A-REVOIR:${role}`);
  }
  return issues;
}

/** La copie rematérialisée est distincte ; tailles et empreintes sont recalculées.
 * Les identifiants de version proviennent du connecteur, pas du nom de fichier.
 */
export async function verifyReadback(seal, originals, readbacks) {
  const results={}, versions=new Set();
  for(const role of ROLES) {
    const r=readbacks[role];
    assert(r && nonempty(r.libraryId) && Number.isSafeInteger(r.version) && r.version>=0,'version connecteur absente');
    assert(!versions.has(r.libraryId),'versions non distinctes');versions.add(r.libraryId);
    assert(resolve(originals[role])!==resolve(r.path),'relecture de la source interdite');
    const [a,b]=await Promise.all([fingerprint(originals[role]),fingerprint(r.path)]);
    const [ast,bst]=await Promise.all([lstat(originals[role]),lstat(r.path)]);
    assert(ast.dev!==bst.dev || ast.ino!==bst.ino,'lien vers source interdit');
    assert(a.name===seal[role].name && b.name===seal[role].name && same(a,seal[role]) && same(b,seal[role]),`relecture non conforme : ${role}`);
    results[role]={...b,libraryId:r.libraryId,version:r.version};
  }
  return results;
}

/** Livraison en tête : intitulés non ambigus, pas de simple mention en texte.
 * Toute source courante est conservée à l'identique dans le maître. Un ancrage
 * vers une section de la nouvelle édition est obligatoire pour les exigences actives.
 * Le jugement ACTIF/HISTORIQUE et l'équivalence sémantique restent humains.
 */
export function orderedFrontMatter(markdown) {
  const heads=markdown.split(/\r?\n/).filter(x=>/^##\s+/.test(x)).slice(0,3)
    .map(x=>x.replace(/^##\s+/,'').trim().toLowerCase());
  return heads.length===3 && /^verdict\b/.test(heads[0]) &&
    /^registre a27\b/.test(heads[1]) && /^feuille de réception\b/.test(heads[2]);
}

export function coverageFindings({sources, dispositions, masterMembers, newDocuments, review}) {
  const issues=[], byId=new Map(), seen=new Set(), roles=new Set();
  for(const source of sources) {
    if(!['cahier','audit'].includes(source.role)||roles.has(source.role)||!validDigest(source)||source.bytes===0) {issues.push('SOURCE-INVALIDE');continue;}
    roles.add(source.role);
    if(!allowedPath(source.archivePath)||!same(masterMembers[source.archivePath],source))issues.push(`ORIGINAL-ABSENT:${source.role}`);
    let offset=0;
    for(const u of source.units??[]) {
      if(u.start!==offset||u.end-u.start!==u.bytes||u.bytes===0||!validDigest(u)||u.id!==`${source.role}:${source.sha256}:${u.start}`||byId.has(u.id))issues.push('SOURCE-SEGMENT-INVALIDE');
      offset=u.end;byId.set(u.id,u);
    }
    if(offset!==source.bytes)issues.push(`SOURCE-INCOMPLETE:${source.role}`);
  }
  if(roles.size!==2)issues.push('SOURCES-MANQUANTES');
  for(const d of dispositions) {
    if(!byId.has(d.id)||seen.has(d.id)){issues.push('DISPOSITION-INCONNUE-OU-DOUBLE');continue;}
    seen.add(d.id);
    if(!nonempty(d.reviewReason)||!nonempty(d.reviewedBy))issues.push(`REVUE-MANQUANTE:${d.id}`);
    if(d.classification==='ACTIVE') {
      const current=newDocuments[d.targetRole];
      // Exact target heading, unique: a reference alone is not evidence of semantic equivalence.
      const hits=typeof current==='string'?current.split(/\r?\n/).filter(l=>/^#{1,6}\s+/.test(l)&&l===d.targetHeading).length:0;
      if(!['cahier','audit'].includes(d.targetRole)||!nonempty(d.targetHeading)||hits!==1)issues.push(`CIBLE-ACTIVE-ABSENTE:${d.id}`);
      if(d.semanticPreserved!==true)issues.push(`EQUIVALENCE-A-REVOIR:${d.id}`);
    } else if(d.classification==='HISTORICAL') {
      if(d.noActiveRequirement!==true)issues.push(`CLASSEMENT-HISTORIQUE-A-REVOIR:${d.id}`);
    } else issues.push(`CLASSEMENT-INCONNU:${d.id}`);
  }
  for(const id of byId.keys())if(!seen.has(id))issues.push(`UNITE-NON-REVUE:${id}`);
  for(const role of ['cahier','audit'])if(!orderedFrontMatter(newDocuments[role]??''))issues.push(`EN-TETE-NON-CONFORME:${role}`);
  if(!review||review.allActiveRequirementsPreserved!==true||review.allReservationsPreserved!==true||review.allDecisionsPreserved!==true||!nonempty(review.reviewedBy))issues.push('REVUE-SEMANTIQUE-NON-ATTESTEE');
  return issues;
}

/** Index des preuves annexes = inventaire exhaustif des chemins attendus.
 * L'empreinte doit venir d'une lecture du maître après déchiffrement.
 */
export function annexFindings(expected, verifiedMembers) {
  const issues=[], seen=new Set();
  for(const a of expected) {
    if(!allowedPath(a.path)||seen.has(a.path)||!validDigest(a)){issues.push('ANNEXE-INVALIDE');continue;}
    seen.add(a.path);
    if(!same(a,verifiedMembers[a.path]))issues.push(`ANNEXE-ABSENTE-OU-ALTEREE:${a.path}`);
  }
  if(!expected.length)issues.push('INVENTAIRE-ANNEXES-VIDE');
  return issues;
}

/** Prévol d'édition, avant transfert. Les pièces réelles et le registre de revue
 * doivent être fournis par le processus de construction, aucune attestation implicite.
 */
export function preDeliveryFindings({seal, exceptions=[], coverage, expectedAnnexes, archiveProof}) {
  const issues=budgetFindings(seal,exceptions);
  if(!archiveProof||!same(seal?.master,archiveProof.outer)||archiveProof.decryptedAndRead!==true||
     archiveProof.manifestVerified!==true||archiveProof.encryption!=='AES-256'||
     !archiveProof.members||archiveProof.memberCount!==Object.keys(archiveProof.members).length) {
    issues.push('MAITRE-NON-VERIFIE');
  }
  if(!coverage||!expectedAnnexes) {issues.push('DOSSIER-DE-REVUE-INCOMPLET');return issues;}
  const members=archiveProof?.members??{};
  for(const role of ['cahier','audit']) {
    const body=coverage.newDocuments?.[role];
    if(typeof body!=='string')issues.push(`DOCUMENT-ABSENT:${role}`);
    else {
      const b=Buffer.from(body,'utf8');
      if(!same(seal?.[role],{bytes:b.length,sha256:sha(b)}))issues.push(`DOCUMENT-REVU-DIFFERENT:${role}`);
      const masterPath=coverage.currentDocumentPaths?.[role];
      if(!allowedPath(masterPath)||!same(seal?.[role],members[masterPath]))issues.push(`DOCUMENT-DANS-MAITRE-DIFFERENT:${role}`);
    }
  }
  issues.push(...coverageFindings({...coverage,masterMembers:members}));
  issues.push(...annexFindings(expectedAnnexes,members));
  return issues;
}

/** Clôture documentaire uniquement, jamais qualification terrain/activation.
 * readbacks doivent provenir de verifyReadback effectué sur la version transférée.
 */
export function finalDeliveryFindings(input, readbacks) {
  const issues=preDeliveryFindings(input);
  const versions=new Set();
  for(const role of ROLES) {
    const r=readbacks?.[role],s=input.seal?.[role];
    if(!r||!same(r,s)||r.name!==s?.name||!nonempty(r.libraryId)||versions.has(r.libraryId)||
      !Number.isSafeInteger(r.version)||r.version<0)issues.push(`RELECTURE-CONNECTEUR-NON-VERIFIEE:${role}`);
    if(r?.libraryId)versions.add(r.libraryId);
  }
  return issues;
}
