import {normalize} from './session/package.mjs';
import {buildIndex,match} from '../coach-route-road-review/view.mjs';
import {mapStore} from '../coach-map-storage/storage.mjs';
let started=false;
self.onmessage=async({data})=>{if(started)return;started=true;let stage='CARTE';try{
 const trace=normalize(data.trace);self.postMessage({stage,progress:'2/4 — Relecture de la carte locale…'});
 const map=await mapStore.readGraph(p=>self.postMessage({stage,progress:'2/4 — Zones cartographiques : '+p.done+' / '+p.total}));
 self.postMessage({stage,progress:'2/4 — Correspondance tracé / carte…'});
 if(map?.status!=='VERIFIED'||map.view?.knownArchive!==true||map.view.directedEdges!==map.graph?.edges?.length)throw Error('CARTE');
 const r=match(buildIndex(map.graph),trace);if(r.continuous!==true||r.limited!==false)throw Error('CORRESPONDANCE');
 self.postMessage({status:'OK'});
 }catch{self.postMessage({status:'REVIEW',stage})}};
