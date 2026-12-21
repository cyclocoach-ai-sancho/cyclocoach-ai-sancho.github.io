import test from 'node:test';
import assert from 'node:assert/strict';
import {forward,inverse} from '../../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {buildIndex} from '../../../coach-route-road-review/view.mjs';
import {attachRouteScreen,observationDisplay} from './route-screen.mjs';
const origin=forward(48,2),loc=(x,y)=>({...inverse(origin[0]+x,origin[1]+y),ele:null});
function setup(){const xy=Array.from({length:12},(_,i)=>[i*100,0]).concat([[200,100],[500,100]]),nodes=new Map(xy.map(([x,y],i)=>[i+1,loc(x,y)])),edges=[];for(let i=1;i<12;i++)edges.push({from:i,to:i+1,wayId:1});for(const [from,to] of [[3,13],[13,14],[14,6]])edges.push({from,to,wayId:2});return {trace:{type:'trace',segments:[xy.slice(0,12).map(([x,y])=>loc(x,y))]},index:buildIndex({nodes,edges,routingAuthorized:false,routeGuidanceActive:false})}}
const canvasContext=()=>({beginPath(){},lineTo(){},moveTo(){},stroke(){},arc(){},fill(){},clearRect(){},drawImage(){},fillRect(){}});
const el=()=>({children:[],style:{},setAttribute(){},append(...a){this.children.push(...a)},getContext:canvasContext,remove(){this.removed=true}});
const document={createElement:el};
test('one screen: exact selected trace, live measures, progress, stale GPS independently clears progression',()=>{
 const {trace,index}=setup();let now=1000;const root=el(),panel=attachRouteScreen(root,{trace,index,document,clock:()=>now});const [section]=root.children;
 const channels={heart:{view:()=>({linked:true,valid:true,value:129})},cadence:{view:()=>({linked:true,valid:true,value:94})}};
 const fix=(x,y)=>panel.fix({...loc(x,y),accuracy:3,timestamp:now},now);
 assert.equal(fix(0,0).status,'Sur le tracé — observation');now+=2000;const p=fix(20,0);assert.ok(p.progressM>19);assert.ok(p.remainingM>1079);panel.refresh(channels,now);
 const telemetry=section.children.at(-1);assert.equal(telemetry.children[0].children[1].textContent,'129 bpm');assert.equal(telemetry.children[1].children[1].textContent,'94 tr/min');
 // Input trace externally modified after attach does not switch route.
 trace.segments[0][1].lat=0;now+=2000;assert.ok(fix(40,0).progressM>39);
 now+=5000;assert.equal(panel.refresh(channels,now).remainingM,null);assert.match(section.children[4].textContent,/Reste —/);
 assert.equal(telemetry.children[0].children[1].textContent,'129 bpm');panel.clear();assert.equal(telemetry.children[0].children[1].textContent,'— bpm');
});
test('unanchored candidate, off route, ambiguous and GPS loss do not expose stale distance or commands',()=>{
 const {trace,index}=setup();let now=1000;const panel=attachRouteScreen(el(),{trace,index,document,clock:()=>now});
 const fix=(x,y,accuracy=3)=>panel.fix({...loc(x,y),accuracy,timestamp:now},now);
 assert.equal(fix(500,0).progressM,null);now+=2000;assert.equal(fix(0,0).progressM,null);now+=2000;assert.ok(fix(0,0).progressM!==null);
 now+=2000;assert.equal(fix(5,0,50).remainingM,null);
 for(const mode of ['RACCORDEMENT-CANDIDAT','POSITION-AMBIGUE','GPS-INDISPONIBLE','REPRISE-A-CONFIRMER'])assert.equal(observationDisplay({mode,progressM:100,remainingM:1000}).remainingM,null);
 assert.equal(panel.navigationAuthorized,false);
});
