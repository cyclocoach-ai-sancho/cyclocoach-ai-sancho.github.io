import test from 'node:test';
import assert from 'node:assert/strict';
import {readGPXEvents} from './gpx-stream-v1.mjs';
import {partition} from './stages-v1.mjs';
const collect=async(xml,selection='track-0')=>{const out=[];for await(const e of readGPXEvents(new Blob([xml]),{selection}))out.push(e);return out};
const point=(lat=49,lon=0)=>'<trkpt lat="'+lat+'" lon="'+lon+'"/>';
const wrap=s=>'<gpx><trk><trkseg>'+s+'</trkseg></trk></gpx>';
test('qualified selected trace, explicit breaks, namespaces, entities, UTF8, route selection',async()=>{
 const xml='<?xml version="1.0" encoding="UTF-8"?><g:gpx xmlns:g="http://www.topografix.com/GPX/1/1" xmlns:x="urn:other" version="1.1"><g:metadata><g:name>Vélo &amp; côte</g:name></g:metadata><g:trk><g:trkseg><g:trkpt lat="49" lon="0"><g:ele>1&#48;0</g:ele><g:extensions><x:trkpt lat="0" lon="0"/></g:extensions></g:trkpt><g:trkpt lat="49.001" lon="0"/></g:trkseg><g:trkseg><g:trkpt lat="49.002" lon="0"><g:ele><![CDATA[102.5]]></g:ele></g:trkpt></g:trkseg></g:trk><g:rte><g:rtept lat="48" lon="0"/><g:rtept lat="48.1" lon="0"/></g:rte></g:gpx>';
 const a=await collect(xml);assert.deepEqual(a.map(p=>[p.ele,p.segmentStart]),[[100,true],[null,false],[102.5,true]]);
 assert.deepEqual((await collect(xml,'route-0')).map(p=>p.segmentStart),[true,false]);
 await assert.rejects(collect(xml,'track-1'),/SELECTION/);
});
test('rejects invalid XML, external entities, malformed coordinates, duplicate attributes, undeclared prefix and closing mismatch',async()=>{
 const raw=point()+point(49.001);
 for(const xml of ['<!DOCTYPE gpx>'+wrap(raw),wrap(raw)+'<gpx/>',wrap(raw).slice(0,-2),wrap(raw.replace('lat="49"','lat="49" lat="50"')),wrap(raw.replace('lat="49"','lat="91"')),wrap(raw.replace('lat="49"','lat="&x;"')),wrap(raw.replace('<trkpt','<x:trkpt')),wrap(raw.replace('lon="0"','lon="0" bad')),wrap(raw)+'garbage','<?xml version="1.0" encoding="ISO-8859-1"?>'+wrap(raw),wrap(raw.replace('/>','><ele><b/></ele></trkpt>'))])await assert.rejects(collect(xml),undefined,xml.slice(0,100));
});
test('token boundaries and UTF8 split, interruption and malformed tail after emitted points',async()=>{
 const xml='<gpx><metadata><name>'+('é'.repeat(32762))+'</name></metadata><trk><trkseg>'+point()+point(49.001)+'</trkseg></trk></gpx>';
 assert.equal((await collect(xml)).length,2);
 const controller=new AbortController(),iterator=readGPXEvents(new Blob([wrap(point()+point(49.001))]),{selection:'track-0',signal:controller.signal});
 assert.equal((await iterator.next()).done,false);controller.abort();await assert.rejects(iterator.next(),/INTERROMPU/);
 let n=0;await assert.rejects(async()=>{for await(const p of readGPXEvents(new Blob([wrap(point()+point(49.001))+'<bad>']),{selection:'track-0'}))n++});assert.equal(n,2);
});
test('over 100000 points and 20 MiB, bounded stages without whole-file text/arrayBuffer',async()=>{
 const parts=['<gpx><trk><trkseg>'];for(let i=0;i<110000;i++)parts.push('<trkpt lat="'+(49+i*0.00001)+'" lon="0"><extensions><note>'+'x'.repeat(145)+'</note></extensions></trkpt>');parts.push('</trkseg></trk></gpx>');
 const blob=new Blob(parts);assert.ok(blob.size>20*1024*1024);blob.text=blob.arrayBuffer=()=>{throw Error('whole file read')};let n=0,last=null;
 for await(const s of partition(readGPXEvents(blob,{selection:'track-0'}),{originalDigest:'a'.repeat(64),maxPoints:10000})){assert.ok(s.body.points.length<=10000);last=s;n++}
 assert.equal(last.body.lastOrdinal,109999);assert.ok(n>10);
});
test('inventory counts tracks and routes without selecting or retaining geometry; malformed documents refused',async()=>{
 const {inspectGPXInventory}=await import('./gpx-stream-v1.mjs');const xml='<gpx><trk><trkseg>'+point()+point(49.001)+'</trkseg></trk><rte><rtept lat="49" lon="0"/><rtept lat="49.001" lon="0"/></rte><trk/></gpx>';
 assert.deepEqual(await inspectGPXInventory(new Blob([xml])),{tracks:2,routes:1});await assert.rejects(inspectGPXInventory(new Blob([xml.slice(0,-2)])));await assert.rejects(inspectGPXInventory(new Blob(['<gpx/>'])),/SANS-TRACE/);
});
