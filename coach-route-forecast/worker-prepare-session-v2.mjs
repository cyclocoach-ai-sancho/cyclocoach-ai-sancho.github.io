import {makePackage,verifySession} from './session/package.mjs';
import {mapStore} from '../coach-map-storage/storage.mjs';
let started=false;
self.onmessage=async({data})=>{if(started)return;started=true;let stage='TRACE';try{
 self.postMessage({stage,progress:'1/4 — Vérification du tracé et de son original…'});
 const record=await makePackage(data);stage='CARTE';self.postMessage({stage,progress:'2/4 — Relecture de la carte locale…'});
 const map=await mapStore.readGraph(p=>self.postMessage({stage,progress:'2/4 — Zones cartographiques : '+p.done+' / '+p.total}));
 self.postMessage({stage,progress:'2/4 — Correspondance tracé / carte…'});
 await verifySession(record,data.cacheRevision,map);self.postMessage({status:'OK',record});
 }catch{self.postMessage({status:'REVIEW',stage})}};
