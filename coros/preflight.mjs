// Fixed public documents; no registration, account calls, credentials or storage.
export const HOST='https://cyclocoach-ai-sancho.github.io';
export const EU='https://mcpeu.coros.com';
export const RESOURCE=EU+'/mcp';
export const RETURN=HOST+'/coros/return.html';
const paths=['/.well-known/oauth-protected-resource/mcp','/.well-known/oauth-authorization-server'];
const has=(x,y)=>Array.isArray(x)&&x.includes(y);
const one=(x,y)=>has(x,y)&&x.length===1;
export function inspect(rs,as){
 const flags={
  issuer:[EU,EU+'/'].includes(as?.issuer)&&rs?.resource===RESOURCE&&one(rs?.authorization_servers,as?.issuer),
  endpoints:as?.registration_endpoint===EU+'/connect/register'&&as?.authorization_endpoint===EU+'/oauth2/authorize'&&as?.token_endpoint===EU+'/oauth2/token'&&as?.revocation_endpoint===EU+'/oauth2/revoke',
  publicClient:has(as?.token_endpoint_auth_methods_supported,'none'),
  pkce:has(as?.code_challenge_methods_supported,'S256'),
  code:has(as?.response_types_supported,'code')&&has(as?.grant_types_supported,'authorization_code'),
  refresh:has(as?.grant_types_supported,'refresh_token'),
  tools:has(as?.scopes_supported,'mcp.tools')&&has(rs?.scopes_supported,'mcp.tools')
 };
 const basic=['issuer','endpoints','publicClient','pkce','code','tools'].every(k=>flags[k]);
 return {basic,refreshDeclared:flags.refresh,flags,readOnlyVerified:false,loginEnabled:false};
}
export async function read(r,allowed=[200]){
 if(!allowed.includes(r.status)||!/^application\/json(?:\s*;|$)/i.test(r.headers.get('content-type')||''))throw Error('DOCUMENT');
 const reader=r.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let n=0,s='';
 try{
  while(true){const x=await reader.read();if(x.done)break;n+=x.value.byteLength;if(n>65536)throw Error('SIZE');s+=decoder.decode(x.value,{stream:true})}
  return JSON.parse(s+decoder.decode());
 }catch(e){try{await reader.cancel()}catch{}throw e}
}
export async function inspectPublic(request=fetch){
 const entries=[];
 for(const p of paths){
  try{const r=await request(EU+p,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});entries.push(await read(r))}
  catch{return {status:'DOCUMENTS',loginEnabled:false,readOnlyVerified:false}}
 }
 const result=inspect(...entries);
 return {status:result.basic?'PUBLIC-OK':'PARAMETRES',...result};
}
