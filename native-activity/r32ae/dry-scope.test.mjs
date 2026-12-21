import test from 'node:test';import assert from 'node:assert/strict';
import {assertDryScope,BANK_PATH,PUBLIC_ORIGIN} from './dry-scope.mjs';
import {classifyNames} from '../../origin-backup/inventory-v6.mjs';
import {PREFIX} from './dry-namespace.mjs';
test('exact public HTTPS URL and isolated loopback only, no frame or query',()=>{
 const valid={origin:PUBLIC_ORIGIN,hostname:'cyclocoach-ai-sancho.github.io',pathname:BANK_PATH,search:''};assert.doesNotThrow(()=>assertDryScope(valid,true,true));
 assert.doesNotThrow(()=>assertDryScope({...valid,origin:'http://127.0.0.1:8000',hostname:'127.0.0.1'},true,true));
 for(const x of [{...valid,origin:'https://example.com',hostname:'example.com'},{...valid,pathname:'/index.html'},{...valid,search:'?debug=1'},{...valid,origin:'http://cyclocoach-ai-sancho.github.io'}])assert.throws(()=>assertDryScope(x,true,true),/BANC/);
 assert.throws(()=>assertDryScope(valid,false,true),/BANC/);assert.throws(()=>assertDryScope(valid,true,false),/BANC/);
});
test('dry physical names are historical fixture-class, never logical native sources',()=>{
 const n=PREFIX+'10000000-0000-4000-8000-000000000001-journal',v=classifyNames([{name:n,version:1}],[]);assert.equal(v.excludedFixtureCount,1);assert.equal(v.unknownDatabases.length,0);assert.ok(v.databases.every(x=>x.version===null))
});
