// Desktop chromium with mobile viewport, simulated GPS and BLE, no real sensor access.
import {readFile} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),origin='https://ccai-r32d.test',base='/coach-route-forecast/session/r32/',errors=[],external=[];
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CCAI_CHROMIUM?{executablePath:process.env.CCAI_CHROMIUM}:{})});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true});await context.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin){external.push(u.origin);return r.abort()}
  if(u.pathname==='/fixture.html')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><h1>Simulation R32D</h1><main></main>'});
  const p=resolve(root,'.'+u.pathname);if(u.search||relative(root,p).startsWith('..'))return r.abort();
  try{return r.fulfill({contentType:'text/javascript',body:await readFile(p)})}catch{return r.abort()}
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/fixture.html');
 await page.evaluate(async base=>{
  const {attachRouteScreen}=await import(base+'route-screen.mjs');
  const {buildIndex}=await import('/coach-route-road-review/view.mjs');
  const {forward,inverse}=await import('/coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs');
  const origin=forward(48,2),loc=(x,y)=>({...inverse(origin[0]+x,origin[1]+y),ele:null}),xy=Array.from({length:12},(_,i)=>[i*100,0]),nodes=new Map(xy.map(([x,y],i)=>[i+1,loc(x,y)])),edges=xy.slice(1).map((_,i)=>({from:i+1,to:i+2,wayId:1})),trace={type:'trace',segments:[xy.map(([x,y])=>loc(x,y))]};
  let now=1000;const screen=attachRouteScreen(document.querySelector('main'),{trace,index:buildIndex({nodes,edges,routingAuthorized:false,routeGuidanceActive:false}),clock:()=>now});
  const channels={heart:{view:()=>({linked:true,valid:true,value:129})},cadence:{view:()=>({linked:true,valid:true,value:94})}};
  const fix=x=>screen.fix({...loc(x,0),accuracy:3,timestamp:now},now);fix(0);now+=2000;fix(20);screen.refresh(channels,now);
  window.fixtureAdvance=()=>{now+=5000;screen.refresh({},now)}
 },base);
 await page.getByText('129 bpm',{exact:true}).waitFor();await page.getByText('94 tr/min',{exact:true}).waitFor();
 assert.match(await page.getByText(/Progression [0-9]/).textContent(),/0.02 km/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(await page.locator('canvas').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((x,i)=>i%4===3&&x>0)),true);
 await page.evaluate(()=>window.fixtureAdvance());
 await page.getByText('Progression — | Reste —',{exact:true}).waitFor();await page.getByText('— bpm',{exact:true}).waitFor();await page.getByText('— tr/min',{exact:true}).waitFor();
 await page.setViewportSize({width:844,height:390});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log(JSON.stringify({fixtureOnly:true,simultaneousMapGpsSensors:true,staleCleared:true,portraitLandscapeFits:true,externalRequests:0,activationAuthorized:false}));
}finally{await browser.close()}
