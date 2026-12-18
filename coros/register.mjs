// Public dynamic registration only. No account authorization, exchange, or refresh.
import {EU,RETURN,inspectPublic,read} from './preflight.mjs';
export const KEY='cyclocoach.coros.eu.registration.v1';
export const application=Object.freeze({
 client_name:'CycloCoach AI',redirect_uris:Object.freeze([RETURN]),
 grant_types:Object.freeze(['authorization_code','refresh_token']),
 response_types:Object.freeze(['code']),token_endpoint_auth_method:'none',scope:'mcp.tools'
});
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9._~-]{1,256}$/.test(x);
const exact=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&b.every(x=>a.includes(x));
export function inspectResponse(data){
 const flags=[
  validId(data?.client_id),
  !!data&&['client_secret','registration_access_token','access_token','refresh_token','id_token'].every(k=>data[k]===undefined||data[k]===null||data[k]===''),
  data?.token_endpoint_auth_method==='none',
  exact(data?.redirect_uris,application.redirect_uris),
  data?.scope===application.scope,
  exact(data?.grant_types,application.grant_types),
  exact(data?.response_types,application.response_types)
 ];
 return {flags,code:flags.map(x=>x?'1':'0').join(''),accepted:flags.every(Boolean),candidate:flags.slice(0,4).every(Boolean)?data.client_id:null};
}
function write(storage,record){
 const v=JSON.stringify(record);storage.setItem(KEY,v);
 if(storage.getItem(KEY)!==v)throw Error('STOCKAGE');
}
export async function register(storage,request=fetch,now=Date.now()){
 try{
  const existing=storage.getItem(KEY);
  if(existing!==null){
   const e=JSON.parse(existing);
   if(e.phase==='registered'&&validId(e.id)&&e.code==='1111111')return 'DEJA-ENREGISTRE';
   return 'EN-ATTENTE-VERIFICATION';
  }
  const p=await inspectPublic(request);
  if(p.status!=='PUBLIC-OK'||!p.refreshDeclared)return 'DOCUMENTS-A-VERIFIER';
  write(storage,{phase:'pending',at:now});
 }catch{return 'STOCKAGE-A-VERIFIER'}
 try{
  const r=await request(EU+'/connect/register',{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(application),signal:AbortSignal.timeout(15000)});
  if(![200,201].includes(r.status)){
   write(storage,{phase:'review',at:now,http:r.status});
   return 'HTTP-'+r.status+'-A-VERIFIER';
  }
  const d=inspectResponse(await read(r,[200,201]));
  if(d.accepted){write(storage,{phase:'registered',at:now,id:d.candidate,code:d.code});return 'ENREGISTRE-'+d.code}
  // A candidate is not usable. Never persist credentials or raw response.
  write(storage,{phase:'review',at:now,http:r.status,code:d.code,...(d.candidate?{candidate:d.candidate}:{})});
  return 'ECART-'+r.status+'-'+d.code;
 }catch{return 'REPONSE-A-VERIFIER'}
}
