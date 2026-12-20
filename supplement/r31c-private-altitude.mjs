// Local-only aggregate; input directory contains personal data and is never published.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readFIT} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {classifyActivity} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--activity.mjs';
import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {auditRoad,aggregateCoverage} from '../coach-training-terrain/coverage-audit-v2.mjs';
const [dir,ridesPath,asOf,out]=process.argv.slice(2);if(!dir||!ridesPath||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!out)throw Error('ARGS');
const from=new Date(Date.parse(asOf+'T00:00:00Z')-42*86400000).toISOString().slice(0,10),epoch=631065600000;
const representatives=new Set(JSON.parse(await readFile(ridesPath,'utf8')).rides.map(x=>x.file));
const rows=[],primary=[],recent=[],recentFiles=[],types={},errors={};const add=(o,k)=>o[k]=(o[k]??0)+1;
for(const file of (await readdir(dir)).filter(x=>x.endsWith('.fit')).sort()){
 try{
  const raw=await readFile(dir+'/'+file),buf=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);if(createHash('sha256').update(raw).digest('hex')+'.fit'!==file)throw Error('HASH');
  checkEnvelope(buf);const m=readFIT(buf),{type}=classifyActivity(m);add(types,type);if(type!=='road')continue;
  const r=auditRoad(m),s=m.find(x=>x.global===18).fields,day=localDay(epoch+s[2]*1000),end=localDay(epoch+s[2]*1000+s[7]-1);
  rows.push(r);if(day>=from&&end<asOf)recentFiles.push(r);
  if(representatives.has(file)){primary.push(r);if(day>=from&&end<asOf)recent.push(r);}
 }catch(e){add(errors,e.message)}
}
const report={schema:'R31C-private-altitude-v2',types,errors,allRoadFiles:aggregateCoverage(rows),gpsTimeRepresentatives:aggregateCoverage(primary),recentRoadFiles:aggregateCoverage(recentFiles),recentRepresentatives:aggregateCoverage(recent),expectedRepresentativeCount:representatives.size,representativesAreNotCatalogPrimaries:true,windowDays:42,sourceGradeQualified:false,activationAuthorized:false,navigationAuthorized:false};
if(Object.keys(errors).length||primary.length!==representatives.size)throw Error('AUDIT-INCOMPLETE');
await writeFile(out,JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify(report));
