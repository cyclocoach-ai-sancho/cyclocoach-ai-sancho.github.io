import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assertFieldEntry,FIELD_PATH,PUBLIC_ORIGIN} from '../r38v-guard/field-scope.mjs';
import {resources} from './manifest.mjs';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
test('exact dedicated public origin and loopback; old paths, impostors, port, query, hash and iframe rejected',()=>{
 const local=new URL('http://127.0.0.1:8000'+FIELD_PATH);
 assert.doesNotThrow(()=>assertFieldEntry(local,true,true));
 assert.doesNotThrow(()=>assertFieldEntry(new URL(PUBLIC_ORIGIN+FIELD_PATH),true,true));
 for(const u of [new URL('https://cyclocoach-ai-sancho.github.io.evil.example'+FIELD_PATH),new URL(PUBLIC_ORIGIN+':8443'+FIELD_PATH),new URL('http://cyclocoach-ai-sancho.github.io'+FIELD_PATH),new URL('/native-activity/banc-r32an/index.html',local),new URL('?test=1',local),new URL('#start',local)])assert.throws(()=>assertFieldEntry(u,true,true));
 assert.throws(()=>assertFieldEntry(local,false,true));assert.throws(()=>assertFieldEntry(local,true,false));
});
test('guarded modules are byte-identical copies except the entrypoint guard; field dataset namespace unchanged',async()=>{
 for(const f of ['field-namespace','device-context-bank','device-recorder-bank','device-store-bank','device-report-bank','field-archive','operational-backup'])assert.equal(await read('../r38v-guard/'+f+'.mjs'),await read('../r32an/'+f+'.mjs'),f);
});
test('host binds one source, recorder, and experience; explicit preflight then cache and source validity gate START',async()=>{
 const ui=await read('./ui.mjs'),html=await read('./index.html');
 assert.equal([...ui.matchAll(/\bcreateBrowserObservations\(/g)].length,1);assert.equal([...ui.matchAll(/\bcreateNativeRecorderDeviceBank\(/g)].length,1);assert.equal([...ui.matchAll(/\bmountFieldAssembly\(/g)].length,1);
 assert.match(ui,/source,recorder,\s*acquireDiagnosticLease:\(\)=>routeBank\.acquire\(\)/);
 assert.match(ui,/experience=assembly\.experience/);assert.match(ui,/experience\.accept\(\.\.\.args\)/);
 assert.doesNotMatch(ui,/await recorder\.prepare\(/);
 assert.match(ui,/if\(method==='start'\)\{ck\(fieldPrepared===true&&assembly\?\.status\(\)\.sources\.preflightSourcesReady===true/);
 assert.match(ui,/await cacheProof\(taskAbort\?\.signal\)/);
 assert.match(ui,/if\(!fieldPrepared&&\['RIDE-PREPARATION','RIDE-PREFLIGHT','RIDE-REVIEW'\]/);
 assert.match(ui,/go\.hidden=s==='RIDE-PREFLIGHT'/);assert.match(ui,/action=step==='done'\?prepareRide:soundAction/);
 assert.match(html,/id="soundAction" hidden/);assert.match(html,/id="cueBanner" hidden/);assert.match(html,/id="fieldPreflight" hidden/);
 assert.match(html,/Dura reste un enregistreur, sans navigation/);assert.match(html,/id="readability"/);assert.match(html,/id="voiceClarity"/);assert.match(ui,/readabilityDeclared:/);assert.match(ui,/voiceClarityDeclared:/);assert.doesNotMatch(html,/même tracé et le même sens sur mon GPS habituel/);
});
test('offline closure includes the six new runtime modules and distinct path for this bank, no old UI or original scope guard',()=>{
 const paths=resources.map(x=>x.path);
 for(const p of ['preflight-choice','preflight-view','field-adapters','dura-settled-listener'])assert.ok(paths.includes('native-activity/r38/'+p+'.mjs'),p);
 for(const p of ['field-assembly','ride-display'])assert.ok(paths.includes('native-activity/r38o/'+p+'.mjs'),p);
 for(const p of ['directional-voice','study-audio-guide'])assert.ok(paths.includes('native-activity/r38n/'+p+'.mjs'),p);
 assert.ok(!paths.includes('native-activity/r38/cued-audio-guide.mjs'));
 assert.ok(paths.includes('native-activity/r38v-guard/field-scope.mjs'));assert.ok(!paths.includes('native-activity/r32an/field-scope.mjs'));assert.ok(!paths.includes('native-activity/banc-r32an/ui.mjs'));
});

test('single guided preflight stage, optional direction only at rest and explicit separate receipt',async()=>{
 const ui=await read('./ui.mjs'),html=await read('./index.html'),display=await read('../r38o/ride-display.mjs');
 assert.match(ui,/phase==='RIDE-PREPARATION'&&experience/);
 assert.match(ui,/soundStep==='preview-direction'.*assembly.directionPreview/);
 assert.match(ui,/soundStep==='confirm-direction'.*assembly.confirmDirectionPreview/);
 assert.match(ui,/Poursuivre sans confirmer la direction/);
 assert.match(ui,/directionPreview:assembly\?\.status\(\)\.directionPreview/);
 assert.match(ui,/const r=experienceReport;[^\n]+\n \$\('directionCheckSummary'\)/);
 assert.match(html,/id="directionCheckSummary"/);
 assert.match(display,/experience.summary\(\).activityId===null/);
 assert.match(display,/offline\(\)/);
 assert.equal((display.match(/createStudyCueGuide\(/g)||[]).length,1);
 assert.doesNotMatch(ui,/playStudyDirection|speechSynthesis|watchPosition\(|requestDevice\(/);
});
