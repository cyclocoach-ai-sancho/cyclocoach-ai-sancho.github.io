import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {validate} from './verify.mjs';
const a=JSON.parse(fs.readFileSync(new URL('./acquis.json',import.meta.url)));const p=JSON.parse(fs.readFileSync(new URL('./plan.json',import.meta.url)));
test('registre initial et plan cohérents',()=>assert.deepEqual(validate(a,p),[]));
test('refuse disparition historique',()=>{let b=structuredClone(a);b.entries.pop();assert.ok(validate(b,p,()=>true,a).some(x=>x.includes('Acquis supprimé')));});
test('refuse changement silencieux de statut',()=>{let b=structuredClone(a);b.entries[0].terrain='OK';assert.ok(validate(b,p,()=>true,a).some(x=>x.includes('motif/preuve')));});
test('refuse une référence locale manquante',()=>assert.ok(validate(a,p,()=>false).some(x=>x.includes('référence manquante'))));
test('refuse disponibilité sans preuve de réception',()=>{let q=structuredClone(p);q.ready=true;assert.ok(validate(a,q).some(x=>x.includes('prêt non étayée')));});
test('refuse plan qui ignore les acquis',()=>{let q=structuredClone(p);q.items[0].ids.push('NAV-99');assert.ok(validate(a,q).some(x=>x.includes('sans acquis unique')));});
test('autorise modification avec historique ajouté',()=>{let b=structuredClone(a);b.entries[0].next='Contrôle ciblé';b.entries[0].updates=[...(b.entries[0].updates??[]),{reason:'Précision',reference:'documentation/r38f-reprise-acquis-guidage.md'}];assert.deepEqual(validate(b,p,()=>true,a),[]);});

test('refuse la suppression d’une décision antérieure',()=>{let b=structuredClone(a);b.decision_journal=[];assert.ok(validate(b,p,()=>true,a).some(x=>x.includes('Historique des décisions')));});
test('refuse validation sans décision initiale',()=>{let b=structuredClone(a);b.decision_journal.push({...b.decision_journal[0],event:'J-0002',decision:'ABSENTE',stage:'VALIDE'});assert.ok(validate(b,p).some(x=>x.includes('décision initiale manquante')));});

test('refuse remplacement d’une mise à jour existante',()=>{let b=structuredClone(a);let e=b.entries.find(e=>e.updates?.length);assert.ok(e);e.updates[0]={reason:'Remplacement',reference:'documentation/r38f-reprise-acquis-guidage.md'};assert.ok(validate(b,p,()=>true,a).some(x=>x.includes('historique remplacé')));});
