// User-approved class-first profile, separate from pinned road-exclusion-v3.
// Admissibility is policy, not proof of surface, legal access, or current safety.
import {qualify as qualifyV3,nodeSafe as nodeSafeV3} from '../legacy/policy.mjs';
export const PROFILE='road-exclusion-v4';
const ordinary=new Set(['primary','secondary','tertiary','unclassified','residential','living_street']);
const unknown=new Set([undefined,'','unknown','unspecified']);
const yes=x=>['yes','true','1'].includes(x);
const guard=()=>({surfaceProvenByClass:false,accessProven:false,roadIdentityProven:false,networkCompletenessProven:false,routingAuthorized:false,navigationAuthorized:false,activationAuthorized:false});
function explicitHazard(t){return yes(t.impassable)||yes(t.disused)||yes(t.abandoned)||yes(t.closed)||t.ford!=null&&t.ford!=='no'||t.highway==='ford'}
function preference(h){return h==='cycleway'?'CYCLEWAY':h==='tertiary'||h==='unclassified'?'LOCAL-ROAD':h==='secondary'?'SECONDARY-ROAD':h==='primary'?'MAIN-ROAD':h==='residential'||h==='living_street'?'LOCAL-DESSERTE':'OTHER-QUALIFIED'}
function direction(t){const raw=t['oneway:bicycle']??t.oneway??(t.junction==='roundabout'?'yes':'no');return ['yes','1','true'].includes(raw)?'forward':raw==='-1'?'reverse':raw==='no'?'both':null}
export function qualifyRoadV4(tags,{officialCyclewayConfirmed=false}={}){
 if(!tags||typeof tags!=='object'||Array.isArray(tags)||!Object.values(tags).every(x=>typeof x==='string'))throw Error('INVALID-TAGS');
 const h=tags.highway,s=tags.surface,surfaceState=unknown.has(s)?'UNREPORTED':'DECLARED';
 const make=(reason,d)=>({profile:PROFILE,reason,direction:d,admissible:d!==null,preference:d===null?null:preference(h),surfaceState,highway:h??null,...guard()});
 if(explicitHazard(tags))return make('explicit-closure-or-hazard',null);
 const [reason,d]=qualifyV3(tags,{officialCyclewayConfirmed});
 // The legacy reason is reached only AFTER access, surface conflicts, hazards and direction.
 // Do not fabricate "asphalt", add a surface tag, or extrapolate from a road reference.
 if(reason==='uncertain-noncycleway-excluded'&&ordinary.has(h)&&surfaceState==='UNREPORTED'){
  const dir=direction(tags);return dir?make('ordinary-road-surface-unreported',dir):make('direction-unconfirmed',null)
 }
 // The user-approved loose-surface exception is limited to independently recognized cycleways.
 if(reason==='cycleway-loose-exception'&&officialCyclewayConfirmed!==true)return make('cycleway-loose-official-proof-missing',null);
 return make(reason,d)
}
export function nodeSafeV4(tags){return nodeSafeV3(tags)&&!explicitHazard(tags)}
