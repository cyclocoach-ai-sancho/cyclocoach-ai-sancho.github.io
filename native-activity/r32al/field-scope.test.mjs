import test from 'node:test';import assert from 'node:assert/strict';
import {FIELD_PATH,PUBLIC_ORIGIN,assertFieldEntry,admitFieldSession,assertFieldScope} from './field-scope.mjs';
import {assertFieldEntry as priorFieldEntry} from '../r32aj/field-scope.mjs';
import {assertBankScope} from '../r32u/bank-scope.mjs';
import {assertFieldScope as historicalFieldScope} from '../r32af/field-scope.mjs';
import {createFieldNamespace,requireFieldIdb} from './field-namespace.mjs';
import {createRouteContextDeviceBank} from './device-context-bank.mjs';
const valid={origin:PUBLIC_ORIGIN,hostname:'cyclocoach-ai-sancho.github.io',pathname:FIELD_PATH,search:'',hash:''};
test('exact canonical field-only origin; historical writer remains locked on public host',()=>{
 assert.doesNotThrow(()=>assertFieldEntry(valid,true,true));assert.throws(()=>priorFieldEntry(valid,true,true),/UNIQUEMENT/);assert.throws(()=>assertFieldEntry({...valid,pathname:'/native-activity/banc-r32aj/index.html'},true,true),/UNIQUEMENT/);
 for(const loc of [{...valid,origin:'http://cyclocoach-ai-sancho.github.io'},{...valid,origin:PUBLIC_ORIGIN+':444'},{...valid,origin:'https://example.com',hostname:'example.com'},{...valid,pathname:'/index.html'},{...valid,search:'?x=1'},{...valid,hash:'#x'}])assert.throws(()=>assertFieldEntry(loc,true,true),/UNIQUEMENT/);
 assert.throws(()=>assertFieldEntry(valid,false,true),/UNIQUEMENT/);assert.throws(()=>assertFieldEntry(valid,true,false),/UNIQUEMENT/);
 assert.throws(()=>assertBankScope(valid,true),/LOCAL/);assert.throws(()=>historicalFieldScope(valid,true,true),/LOCAL/);
});
test('transient consent and branded IDB: raw/fake IDB is rejected even on public canonical location',async()=>{
 const saved=new Map(['location','isSecureContext','window','document','indexedDB','navigator'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const set=(k,v)=>Object.defineProperty(globalThis,k,{configurable:true,value:v});const w={};w.top=w.self=w;set('window',w);set('location',valid);set('isSecureContext',true);set('document',{hidden:false});
 const log=[],raw={databases:async()=>[],open:(...a)=>{log.push(a);return {}},cmp:(a,b)=>a-b};set('indexedDB',raw);set('navigator',{storage:{getDirectory:async()=>({getDirectoryHandle:async()=>({})})},locks:{request(){}}});
 try{
  assert.throws(()=>assertFieldScope(),/CONSENTEMENT/);assert.throws(()=>createFieldNamespace({explicit:true}),/CONSENTEMENT/);assert.throws(()=>admitFieldSession({explicit:true,atRest:true,fieldOnly:true,priorGps:true}),/CONSENTEMENT/);
  const a=admitFieldSession({explicit:true,atRest:true,fieldOnly:true,priorGps:true,screenOn:true});assert.equal(a.productionWriterAuthorized,false);assert.equal(a.activationAuthorized,false);assert.throws(()=>requireFieldIdb(raw),/ADAPTATEUR/);assert.throws(()=>createRouteContextDeviceBank({explicit:true,idb:raw,keyRange:{}}),/ADAPTATEUR/);
  const ns=createFieldNamespace({explicit:true});assert.equal(await ns.idb.databases().then(x=>x.length),0);assert.equal(requireFieldIdb(ns.idb),ns.idb);assert.throws(()=>ns.idb.open('ordinary'),/REFUSEE/);assert.throws(()=>requireFieldIdb({open:ns.idb.open}),/ADAPTATEUR/);assert.deepEqual(log,[]);
  set('location',{...valid,hash:'#x'});await assert.rejects(ns.idb.databases(),/UNIQUEMENT/);
 }
 finally{for(const[k,d]of saved){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}}
});
