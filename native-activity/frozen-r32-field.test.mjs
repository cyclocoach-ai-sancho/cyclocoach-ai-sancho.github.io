import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resources as an,cacheName as anName} from './banc-r32an/manifest.mjs';
import {resources as aq,cacheName as aqName} from './banc-r32aq/manifest.mjs';
const root=new URL('../',import.meta.url),digest=b=>createHash('sha256').update(b).digest('hex');
const fixed={
 'native-activity/ouvrir-r32an.html':'698bc2d048dba6e027e194870ec0b264bfc3361a81553a2f25a69b6440cd0695',
 'native-activity/banc-r32an/manifest.mjs':'e6441041fd8588f257c8075c9ed730da31674b2fc1e193df6bf8842babc6c6d1',
 'native-activity/ouvrir-r32aq.html':'30687ca8866b081e63d06555a75b198aa5eb82d8bea60526bef66d5f859b4afa',
 'native-activity/banc-r32aq/manifest.mjs':'0fb188d7501bc8b05b083a6eca637f4a5bfc9a899117f54156feb401c57991de'
};
test('R32AN/AQ frozen at b7f307d4f12f6abd8ff496ab0d20b3e679719535; no manifest regeneration or shared dependency drift',async()=>{
 assert.equal(anName,'cyclocoach-native-r32an-v1-1d37aa2de86f616e');assert.equal(an.length,143);
 assert.equal(aqName,'cyclocoach-review-r32aq-v1-55153e9b57f4bbbc');assert.equal(aq.length,92);
 for(const [path,sha] of Object.entries(fixed))assert.equal(digest(await readFile(new URL(path,root))),sha,path);
 for(const {path,sha256} of [...an,...aq])assert.equal(digest(await readFile(new URL(path,root))),sha256,path);
});
