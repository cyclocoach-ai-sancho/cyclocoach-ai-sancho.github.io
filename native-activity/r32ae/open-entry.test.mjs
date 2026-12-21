import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BANK_PATH,PUBLIC_ORIGIN,assertDryScope} from './dry-scope.mjs';
test('entry strips arbitrary URL query by fixed new-tab navigation without running bank code',async()=>{
 const html=await readFile(new URL('../ouvrir-r32ae.html',import.meta.url),'utf8');
 const links=[...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>/g)];
 assert.equal(links.length,1);const [tag,href]=links[0];
 assert.match(tag,/target="_blank"/);assert.match(tag,/rel="noopener noreferrer"/);assert.match(tag,/referrerpolicy="no-referrer"/);
 const url=new URL(href,PUBLIC_ORIGIN+'/native-activity/ouvrir-r32ae.html?utm_source=chatgpt.com&other=1#test');
 assert.equal(url.href,PUBLIC_ORIGIN+BANK_PATH);assert.ok(html.includes('<code>'+url.href+'</code>'));
 assert.doesNotThrow(()=>assertDryScope(url,true,true));
 assert.throws(()=>assertDryScope(new URL(url.href+'?utm_source=chatgpt.com'),true,true),/BANC/);
 assert.throws(()=>assertDryScope(url,true,false),/BANC/);
 assert.doesNotMatch(html,/<(?:script|iframe|form|input|img|link|object)\b/i);
 assert.match(html,/script-src 'none'/);
});
