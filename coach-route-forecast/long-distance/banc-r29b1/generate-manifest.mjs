import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {posix,resolve,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url)),dir='coach-route-forecast/long-distance/banc-r29b1';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function collect(read=path=>readFile(resolve(root,path))){
 const q=[dir+'/index.html',dir+'/ui.mjs',dir+'/sw.mjs'],seen=new Map();
 while(q.length){const path=q.shift();if(seen.has(path)||path===dir+'/manifest.mjs')continue;
  if(!/^[a-zA-Z0-9._/-]+\.(mjs|html)$/.test(path)||path.split('/').some(x=>x==='..'||!x)||relative(root,resolve(root,path)).startsWith('..'))throw Error('PATH');
  const bytes=await read(path),s=bytes.toString();seen.set(path,sha(bytes));
  for(const m of s.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(['"])(\.[^'"]+)\1/g))q.push(posix.normalize(posix.join(posix.dirname(path),m[2])));
 }
 return [...seen].sort(([a],[b])=>a.localeCompare(b,'en')).map(([path,sha256])=>({path,sha256}));
}
export function content(resources){return '// Generated exact public resources. Manifest itself is a static module imported by the service worker and UI.\nexport const cacheName='+JSON.stringify('cyclocoach-long-r29b1-v1-'+sha(JSON.stringify(resources)).slice(0,16))+';\nexport const resources=Object.freeze('+JSON.stringify(resources,null,2)+');\n'}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await writeFile(resolve(root,dir,'manifest.mjs'),content(await collect()));
