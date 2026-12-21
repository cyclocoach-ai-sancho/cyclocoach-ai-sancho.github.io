// R32AE is a dry test, not the R32AD writer. Public deployment is admitted
// solely at the exact HTTPS bank URL, top-level. Local CI uses the same path.
export const BANK_PATH='/native-activity/banc-r32ae/index.html';
export const PUBLIC_ORIGIN='https://cyclocoach-ai-sancho.github.io';
export function assertDryScope(location=globalThis.location,secure=globalThis.isSecureContext,topLevel=globalThis.window?.top===globalThis.window?.self){
 if(secure!==true||topLevel!==true||!location||location.pathname!==BANK_PATH||location.search||!(location.origin===PUBLIC_ORIGIN||['127.0.0.1','localhost','[::1]'].includes(location.hostname)))throw Error('BANC-R32AE-UNIQUEMENT')
}
