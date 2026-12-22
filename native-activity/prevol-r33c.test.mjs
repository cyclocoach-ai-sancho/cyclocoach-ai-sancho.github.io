import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('./prevol-r33c.html',import.meta.url),'utf8');

test('prévol indépendant : lien unique vers R32AN exact, aucun paramètre ni démarrage',()=>{
  assert.equal((html.match(/<a\b/gi)||[]).length,1);
  assert.match(html,/href="\.\/banc-r32an\/index\.html"/);
  assert.match(html,/target="_blank"/);
  assert.match(html,/rel="noopener noreferrer"/);
  assert.doesNotMatch(html,/<(?:script|form|input|button|iframe|img|object|embed)\b|\bon\w+\s*=|http-equiv="refresh"/i);
  assert.match(html,/default-src 'none'; script-src 'none'/);
});
test('quatre configurations préservées, défaut consultatif FREE-GPS sans activation',()=>{
  for(const s of ['Sortie libre · GPS sans parcours','Ni entraînement ni durée imposée','Autre mode','même tracé et sens sur le Dura','143 ressources','Capteur absent = non testé','Dura prioritaire','écran allumé','Aucune manipulation','STOP','copier le bilan','journal terrain CCFT séparé','FIT Dura si disponible','Écran éteint : test séparé','NON-ACTIVE'])assert.ok(html.includes(s),s);
});
