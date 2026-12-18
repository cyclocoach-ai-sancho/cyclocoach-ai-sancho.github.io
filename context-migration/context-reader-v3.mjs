import {readLocalCandidate} from './local-reader-v3.mjs';
import {validatePayload,fingerprint} from './bundle.mjs';
export async function readContextForReview(){
 const r=await readLocalCandidate('cyclocoach-r22g-context-isolated-v1');
 if(r.schema!=='R22G-stage-v1'||await fingerprint(r.payload)!==r.digest)throw Error('DB');
 return validatePayload(r.payload);
}
