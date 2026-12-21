// R32AF is a loopback-only persistence prototype. Never enable the historical
// DEVICE writer on the public origin by relaxing this guard.
export const FIELD_PATH='/native-activity/banc-r32af/index.html';
export function assertFieldScope(location=globalThis.location,secure=globalThis.isSecureContext,topLevel=globalThis.window?.top===globalThis.window?.self){
 if(secure!==true||topLevel!==true||!location||location.pathname!==FIELD_PATH||location.search||!['127.0.0.1','localhost','[::1]'].includes(location.hostname))throw Error('BANC-TERRAIN-LOCAL-UNIQUEMENT')
}
