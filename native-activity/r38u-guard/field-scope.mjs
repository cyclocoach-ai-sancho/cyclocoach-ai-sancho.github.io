// A distinct non-operational field journal. The historical R32U/AF guards are
// deliberately unchanged. Consent is transient, not inferred from a URL.
export const FIELD_PATH='/native-activity/banc-r38u/index.html';
export const PUBLIC_ORIGIN='https://cyclocoach-ai-sancho.github.io';
const loopbacks=new Set(['127.0.0.1','localhost','[::1]']);
const ck=(b,m)=>{if(!b)throw Error(m)};
let admitted=false;
export function assertFieldEntry(location=globalThis.location,secure=globalThis.isSecureContext,topLevel=globalThis.window?.top===globalThis.window?.self){
 ck(secure===true&&topLevel===true&&location?.pathname===FIELD_PATH&&!location.search&&!location.hash&&(location.origin===PUBLIC_ORIGIN||loopbacks.has(location.hostname)),'BANC-R38U-ORIGINE-EXACTE')
}
export function admitFieldSession({explicit=false,atRest=false,fieldOnly=false,priorGps=false,screenOn=false}={}){
 assertFieldEntry();ck(explicit===true&&atRest===true&&fieldOnly===true&&priorGps===true&&screenOn===true&&!globalThis.document?.hidden,'CONSENTEMENT-TERRAIN');
 admitted=true;return Object.freeze({fieldTestAuthorized:true,activationAuthorized:false,navigationAuthorized:false,productionWriterAuthorized:false})
}
export function assertFieldScope(){assertFieldEntry();ck(admitted,'CONSENTEMENT-TERRAIN')}
