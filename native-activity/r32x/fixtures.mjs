// Synthetic DEVICE-provenance rows, reserved for tests in temporary context.
import {beginJournal,appendJournal} from '../r32r/journal.mjs';
import {analyzeNativeActivity} from '../r32r/analysis.mjs';
import {analyzeSavedCoachReport} from '../r32w/report.mjs';
import {fitFixture,sampleEvents,START,ID,OTHER,THIRD,memoryStore} from '../r32w/fixtures.mjs';
import {inspectFitOriginal,FIT_EPOCH_MS} from '../r32w/fit-reconciliation.mjs';
import {rawFitRow,deviceReportRow,REPORT_STORES} from '../../origin-backup/coach-report-validation-v1.mjs';
export {START,ID,OTHER,THIRD,fitFixture,sampleEvents};
export async function makeDeviceJournal({id=ID,start=START,n=180,stop=true,...rest}={}){
 const x=await beginJournal(id,start,{provenance:'DEVICE'});let header=x.header;const rows=[x.row],events=[...sampleEvents({start,n,...rest}),...(stop?[{kind:'STOP',at:start+(n+1)*1000}]:[])];
 for(let i=0;i<events.length;i+=60){const y=await appendJournal(header,events.slice(i,i+60));header=y.header;rows.push(...y.rows)}return {header,rows}
}
export const reportSchemas=()=>REPORT_STORES.map(name=>({name,keyPath:null,autoIncrement:false,indexes:name==='reports'?[{name:'fitSha',keyPath:'fitSha',unique:true,multiEntry:false}]:[]}));
export const nativeSchemas=()=>['analyses','events','sessions'].map(name=>({name,keyPath:null,autoIncrement:false,indexes:[]}));
export async function fixture(){
 const x=await makeDeviceJournal(),y=await makeDeviceJournal({id:OTHER,start:START+86400000,n:20}),z=await makeDeviceJournal({id:THIRD,start:START+172800000,n:2,stop:false}),initial=await analyzeNativeActivity(x.header,x.rows);
 const raw=fitFixture(),alternate=fitFixture({hr:131}),f=await inspectFitOriginal(raw,{explicit:true}),g=await inspectFitOriginal(alternate,{explicit:true});
 const report=await analyzeSavedCoachReport(memoryStore(x,y,z),ID,{explicit:true,fitBytes:raw,confirmFitSha:f.sha256});
 return {native:[{name:'analyses',rows:[[ID,initial]]},{name:'events',rows:[x,y,z].flatMap(v=>v.rows.map(r=>[[r.id,r.seq],r]))},{name:'sessions',rows:[x,y,z].map(v=>[v.header.id,v.header])}],
 reports:[{name:'fits',rows:[[f.sha256,rawFitRow(f.sha256,raw)],[g.sha256,rawFitRow(g.sha256,alternate)]].sort((a,b)=>a[0].localeCompare(b[0]))},{name:'reports',rows:[[ID,deviceReportRow(report,f.sha256)]]}],f,g,raw,alternate}
}
export function historyCatalog(f,{alternate=null}={}){
 const plan={plannedActivityEntries:1,typeCounts:{road:1,indoor:0,virtual:0},paired:alternate?1:0,originalFilesRepresented:alternate?2:1},primary={source:alternate?'cyclocoach':'coros',id:f.sha256};
 return {manifest:{schema:'R8F-private-manifest-v1',plan,activities:[{id:f.sha256,kind:'road',primary,alternate:alternate?{source:'coros',id:alternate.sha256}:null,proof:alternate?'records':'coros-only',reviewKey:JSON.stringify([(f.startMs-FIT_EPOCH_MS)/1000,f.elapsedMs,f.timerMs,f.declaredDistanceM*100,2,7,'road'])}]}}
}
