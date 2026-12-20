// Local-only; report contains only aggregates and no individual matching or dates.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {checkEnvelope} from '../migration/legacy/banc-r4p18/historique/a22v3--a11--fit-bridge.mjs';
import {readFIT} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--fit.mjs';
import {classifyActivity} from '../migration/legacy/banc-r4p18/historique/a22v3--historique--activity.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {describeRelief,referenceProfiles,compareDescriptive} from '../coach-training-terrain/descriptive-relief-v1.mjs';
const [dir,ridesPath,priorPath,asOf,out]=process.argv.slice(2);if(!dir||!ridesPath||!priorPath||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!out)throw Error('ARGS');
const prior=JSON.parse(await readFile(priorPath,'utf8')),rep=new Set(JSON.parse(await readFile(ridesPath,'utf8')).rides.map(x=>x.file));
const from=new Date(Date.parse(asOf+'T00:00:00Z')-42*86400000).toISOString().slice(0,10),epoch=631065600000;
const all=[],primary=[],recent=[],inc=(o,k)=>o[k]=(o[k]??0)+1;
for(const file of (await readdir(dir)).filter(x=>x.endsWith('.fit')).sort()){
 const b=await readFile(dir+'/'+file),buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
 if(createHash('sha256').update(b).digest('hex')+'.fit'!==file)throw Error('HASH');
 checkEnvelope(buf);const m=readFIT(buf),{type}=classifyActivity(m);if(type!=='road')continue;
 const session=m.find(x=>x.global===18).fields,start=epoch+session[2]*1000,day=localDay(start),end=localDay(start+session[7]-1);
 const item={id:file,day,start,evidence:describeRelief(m,type)};all.push(item);
 if(rep.has(file)){primary.push(item);if(day>=from&&end<asOf)recent.push(item)}
}
function aggregate(items){
 const ref=referenceProfiles(items),reason={},mode={},coverage=items.filter(x=>x.evidence.profile).map(x=>x.evidence.profile.coverage);
 for(const x of items){inc(reason,x.evidence.reason);inc(mode,x.evidence.mode)}
 // Compare each eligible ride to reference middle profile; publish counts only.
 const comparisons={};if(ref.references)for(const x of items.filter(x=>x.evidence.eligible&&x.id!==ref.references.middleRelief.id)){const c=compareDescriptive(x.evidence.profile,ref.references.middleRelief.profile);inc(comparisons,c.status)}
 const {references,...rest}=ref;
 return {files:items.length,reason,mode,meanCoverageAvailable:coverage.length?coverage.reduce((a,b)=>a+b,0)/coverage.length:null,referenceComparisonCounts:comparisons,...rest,referencesAvailable:references!==null};
}
const report={schema:'R31C2-private-descriptive-relief-v1',allRoadFiles:aggregate(all),gpsTimeRepresentatives:aggregate(primary),recentRepresentatives:aggregate(recent),representativesAreNotCatalogPrimaries:true,activationAuthorized:false,navigationAuthorized:false,roadGradeQualified:false};
for(const key of ['allRoadFiles','gpsTimeRepresentatives','recentRepresentatives']){
 const a=report[key],b=prior[key];if(a.files!==b.files||a.eligibleRides!==b.descriptive80||JSON.stringify(a.mode)!==JSON.stringify(b.modes))throw Error('BASELINE');
}
if(primary.length!==rep.size)throw Error('REPRESENTATIVES');
await writeFile(out,JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify(report));
