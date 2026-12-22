import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.');let origin,browser;
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,origin),abs=resolve(root,u.pathname.slice(1));assert.ok(!u.search&&!relative(root,abs).startsWith('..'));
 if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>R34 synthetic GPX test</title>');return}
 res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(await readFile(abs));
 }catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{})});
 const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();await page.goto(origin);
 await page.evaluate(async()=>{window.d=await import('/coach-altitude-evidence/r34/route-grade-preview.mjs');window.f=await import('/coach-route-forecast/route-use-v4/fixtures.mjs')});
 await context.setOffline(true);
 const report=await page.evaluate(async()=>{
  const {prepareRoutePreview,previewForPosition}=window.d,{gpx,point}=window.f,ck=(v,m)=>{if(!v)throw Error(m)};
  const route=()=>({type:'trace',segments:[[point(700000,6600000,100),point(700060,6600000,100),point(700100,6600000,102.2),point(700200,6600000,102.2)]]});
  const options={mode:'TRAINING-IMPORTED',explicit:true,routeId:'fixture',revision:'1'};
  const raw=gpx([route()]),before=Array.from(raw).join(','),p=await prepareRoutePreview({...options,gpxBytes:raw});
  const pos=(p,l,u,extra={})=>({routeId:p.routeId,revision:p.revision,identity:p.identity,lowerM:l,upperM:u,onRoute:true,forward:true,fresh:true,unique:true,...extra});
  const r=previewForPosition(p,pos(p,30,31),{lookaheadM:50});
  ck(r.status==='UPCOMING-DESCRIPTIVE'&&r.currentBand===1&&r.upcomingBand===4&&Math.abs(r.transitionM-60)<.01,'anticipation');
  ck(r.cadenceTarget===null&&!r.voiceAllowed&&!r.activationAuthorized&&!r.previewQualified,'no activation');ck(Array.from(raw).join(',')===before,'original bytes unchanged');
  ck(previewForPosition(p,pos(p,30,31,{onRoute:false})).status==='POSITION-UNCERTAIN','off route');
  ck(previewForPosition(p,pos(p,30,31,{revision:'changed'})).upcomingBand===null,'revision');
  ck(previewForPosition(p,pos(p,59,61)).currentBand===null,'uncertain boundary');
  const gap=route();gap.segments[0][2].ele=null;const g=await prepareRoutePreview({...options,gpxBytes:gpx([gap])});ck(previewForPosition(g,pos(g,30,31),{lookaheadM:100}).status==='PROFILE-GAP','unknown');
  const free=await prepareRoutePreview({...options,mode:'FREE-GPX',gpxBytes:raw});ck(free.mode==='FREE-GPX'&&!free.previewQualified,'free gpx');
  let refused=0;for(const bytes of [gpx([route(),route()]),new TextEncoder().encode('<!DOCTYPE gpx><gpx/>')])try{await prepareRoutePreview({...options,gpxBytes:bytes})}catch{refused++}
  ck(refused===2&&!navigator.onLine,'offline and refusal');
  return {schema:'R34B-GPX-browser-v1',offline:true,originalBytesUnchanged:true,anticipation:true,unknownAndOffRouteRefused:true,explicitItemRequired:true,freeGpx:true,physicalGpsValidated:false,gradeQualified:false};
 });
 console.log(JSON.stringify(report));await context.close();
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
