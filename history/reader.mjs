import {readDelta} from '../supplement/read-delta-q.mjs';
import {rebuildCandidate} from '../supplement/history-reader-q.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
import {project} from './view.mjs';
export async function readHistory(now=Date.now(),progress=()=>{}){
 progress('COMPLEMENT');
 const delta=await readDelta();
 progress('CATALOGUE');
 const s=await rebuildCandidate(delta,localDay(now));
 const result=project(s.catalog);
 if(s.activationAuthorized!==false||s.added!==1||result.rows.length!==s.activities)throw Error('HISTORIQUE');
 // Supplement R22Q is intentionally not an activity source in this view.
 return result;
}
