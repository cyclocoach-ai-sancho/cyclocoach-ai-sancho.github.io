// Fabricated sources only, reproduced on the actual device. A DEVICE-format
// journal here does NOT indicate physical recording; dry scope keeps it isolated.
import {makeGeneratedContext,contextSchemas} from '../r32ac/fixtures.mjs';
import {fixture,makeDeviceJournal,ID,OTHER,THIRD,START,nativeSchemas,reportSchemas} from '../r32x/fixtures.mjs';
import {route,gpx,plan} from '../../coach-route-forecast/route-use-v4/fixtures.mjs';
import {prepareRouteContext} from '../r32ab/context.mjs';
import {makeDeviceReservation} from '../r32ac/device-context.mjs';
import {analyzeNativeActivity} from '../r32r/analysis.mjs';
import {analyzeSavedCoachReport} from '../r32w/report.mjs';
import {deviceReportRow} from '../../origin-backup/coach-report-validation-v1.mjs';
import {ACTIVITY_DB,REPORT_DB,ROUTE_DB} from '../../origin-backup/inventory-v6.mjs';
const FOURTH='10000000-0000-4000-8000-000000000004',PENDING='10000000-0000-4000-8000-000000000005';
export async function dryFixtures({signal}={}){
 const x=await fixture(),g=await makeGeneratedContext(),raw=gpx([route(),route(700000,700200,100,103)]),wrong=gpx([route(700000,700200,100,120)]);
 const training=await prepareRouteContext({explicit:true,mode:'TRAINING-IMPORTED',candidates:[{id:'choice',source:'imported',bytes:raw,itemIndex:1},{id:'wrong',source:'imported',bytes:wrong,itemIndex:0}],planBytes:new TextEncoder().encode(JSON.stringify(plan())),selectedId:'choice',signal});
 const free=await prepareRouteContext({explicit:true,mode:'FREE-GPX',candidates:[{id:'free',source:'imported',bytes:gpx([route()]),itemIndex:0}],selectedId:'free',terrain:g.terrainToken.terrain,explicitTerrain:true,signal});
 const r=[ [ID,await g.reserve(ID,START)], [OTHER,await makeDeviceReservation(training,{explicit:true,activityId:OTHER,startAt:START+86400000,signal})],[THIRD,await makeDeviceReservation(free,{explicit:true,activityId:THIRD,startAt:START+172800000,terrainToken:g.terrainToken,signal})],[PENDING,await g.reserve(PENDING,START+345600000)] ];
 const j=await makeDeviceJournal({id:THIRD,start:START+172800000,n:20}),k=await makeDeviceJournal({id:FOURTH,start:START+259200000,n:20});
 const n=x.native;n[1].rows=n[1].rows.filter(([q])=>q[0]!==THIRD).concat([j,k].flatMap(v=>v.rows.map(row=>[[row.id,row.seq],row])));n[2].rows=n[2].rows.filter(([id])=>id!==THIRD).concat([j,k].map(v=>[v.header.id,v.header]));
 const byId=new Map(n[2].rows.map(([id,header])=>[id,{header,rows:[]}]));
 for(const [key,row] of n[1].rows)byId.get(key[0]).rows.push(row);
 const store={list:async()=>[...byId.values()].map(v=>v.header),read:async id=>byId.get(id)};
 for(const id of [OTHER,THIRD,FOURTH]){const v=byId.get(id);n[0].rows.push([id,await analyzeNativeActivity(v.header,v.rows)]);x.reports[1].rows.push([id,deviceReportRow(await analyzeSavedCoachReport(store,id,{explicit:true,signal}))])}
 const contexts=[{name:'reservations',rows:r},{name:'terrains',rows:[[g.terrainToken.key,g.terrainRow]]}];
 return [{name:ACTIVITY_DB,schemas:nativeSchemas(),stores:n},{name:REPORT_DB,schemas:reportSchemas(),stores:x.reports},{name:ROUTE_DB,schemas:contextSchemas(),stores:contexts}]
}
