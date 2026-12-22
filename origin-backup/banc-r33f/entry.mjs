export const PATH='/origin-backup/banc-r33f/index.html',ORIGIN='https://cyclocoach-ai-sancho.github.io';
const loopbacks=new Set(['127.0.0.1','localhost','[::1]']);
export function assertMigrationEntry(loc=globalThis.location,secure=globalThis.isSecureContext,top=globalThis.window?.top===globalThis.window?.self){
 if(secure!==true||top!==true||loc?.pathname!==PATH||loc.search||loc.hash||!(loc.origin===ORIGIN||loopbacks.has(loc.hostname)))throw Error('BANC-R33F-UNIQUEMENT')
}
