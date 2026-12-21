// Temporary local Chromium test only. No posted GitHub Pages origin can activate
// the reserved DEVICE writer or the integrated recording screen.
export function assertBankScope(location=globalThis.location,secure=globalThis.isSecureContext){
 if(secure!==true||!location||!['127.0.0.1','localhost','[::1]'].includes(location.hostname))throw Error('BANC-LOCAL-UNIQUEMENT')
}
