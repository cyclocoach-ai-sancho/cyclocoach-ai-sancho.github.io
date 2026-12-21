// Mobile viewport, synthetic graph only; no personal storage or external requests.
import {readFile} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const origin='https://ccai-r32g.test',root=resolve('.'),external=[],errors=[];
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CCAI_CHROMIUM?{executablePath:process.env.CCAI_CHROMIUM}:{})});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true});await context.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin){external.push(u.origin);return r.abort()}
  if(u.pathname==='/fixture.html')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><h1>Banc synthétique R32G</h1><section id="high"></section><section id="low"></section>'});
  const p=resolve(root,'.'+u.pathname);if(u.search||relative(root,p).startsWith('..'))return r.abort();
  try{return r.fulfill({contentType:'text/javascript',body:await readFile(p)})}catch{return r.abort()}
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/fixture.html');
 await page.evaluate(async()=>{
  const base='/coach-route-choice/policy-v4/',{buildSourceRoadGraph}=await import(base+'source-graph-v4.mjs'),{generateLoopsV4}=await import(base+'loop-candidates-v4.mjs'),{mountSurfacePreferencePanel}=await import(base+'surface-preference-panel-v1.mjs');
  const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z',node=(id,lat,lon)=>({type:'node',id,lat,lon,tags:{}}),way=(id,n,hard)=>({type:'way',id,nodes:n,tags:{highway:'tertiary',...(hard?{surface:'asphalt'}:{})}});
  for(const high of [true,false]){
   const graph=buildSourceRoadGraph({dataset,snapshot,boxes:[[48,.01,50,1]],nodes:[node(1,49,.1),node(2,49,.11),node(3,49.01,.11),node(4,49.01,.1)],ways:[way(10,[1,2],!high),way(20,[2,3],!high),way(30,[3,4],true),way(40,[4,1],true)],relations:[]});
   const route=generateLoopsV4(graph,{root:1,minKm:1,maxKm:10}).candidates[0],m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
   mountSurfacePreferencePanel(document.getElementById(high?'high':'low'),{graph,route,storage});
  }
 });
 const high=page.locator('#high'),low=page.locator('#low'),alert=high.getByRole('alert');
 await alert.waitFor();assert.match(await alert.textContent(),/25 %/);assert.equal(await alert.isVisible(),true);assert.equal(await low.getByRole('alert').count(),0);
 assert.equal(await high.locator('input').inputValue(),'100');
 await high.getByText('Parcours candidat ; revêtement réel non vérifié.',{exact:true}).waitFor();
 await high.locator('input').fill('0');await high.getByRole('button',{name:'Appliquer le plafond'}).click();await high.getByText('Plafond dépassé — parcours non retenu.',{exact:true}).waitFor();assert.equal(await alert.isVisible(),true);
 await high.locator('input').fill('100');await high.getByRole('button',{name:'Appliquer le plafond'}).click();await high.getByText('Parcours candidat ; revêtement réel non vérifié.',{exact:true}).waitFor();assert.equal(await alert.isVisible(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log(JSON.stringify({fixtureOnly:true,warningAboveThreshold:true,noWarningBelow:true,capUnchangedByWarning:true,explicitCapStillEnforced:true,mobileNoOverflow:true,externalRequests:0,activationAuthorized:false}));
}finally{await browser.close()}
