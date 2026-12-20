// Local, bounded UTF-8 GPX subset reader. Not a general-purpose XML or GPX schema validator.
// No network, DTD, external entities or silent continuation after a malformed document.
const NS=new Set(['','http://www.topografix.com/GPX/1/0','http://www.topografix.com/GPX/1/1']);
const XML='http://www.w3.org/XML/1998/namespace',XMLNS='http://www.w3.org/2000/xmlns/';
const LIMIT=128*1024,CHUNK=64*1024,DEPTH=128,NAME='[A-Za-z_][A-Za-z0-9_.-]*(?::[A-Za-z_][A-Za-z0-9_.-]*)?';
const qname=new RegExp('^'+NAME+'$'),ck=(b,m)=>{if(!b)throw Error(m)};
const chars=s=>{for(const c of s){const n=c.codePointAt(0);ck(n===9||n===10||n===13||n>=32&&n<=0xd7ff||n>=0xe000&&n<=0xfffd||n>=0x10000&&n<=0x10ffff,'XML-CARACTERE')}return s};
function entities(s){ck(!/&(?!(?:amp|lt|gt|apos|quot|#[0-9]+|#x[0-9a-fA-F]+);)/.test(s),'XML-ENTITE');return chars(s.replace(/&(amp|lt|gt|apos|quot|#[0-9]+|#x[0-9a-fA-F]+);/g,(_,v)=>{if(v[0]==='#'){const n=v[1]==='x'?parseInt(v.slice(2),16):Number(v.slice(1));ck(Number.isInteger(n)&&n<=0x10ffff,'XML-ENTITE');return String.fromCodePoint(n)}return {amp:'&',lt:'<',gt:'>',apos:"'",quot:'"'}[v]}))}
function number(s){if(typeof s!=='string'||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s.trim()))return null;const n=Number(s);return Number.isFinite(n)?n:null}
function startTag(s){
 const m=s.match(new RegExp('^('+NAME+')'));ck(m,'XML-NOM');const name=m[1],attrs=new Map();let rest=s.slice(name.length),closed=false;
 while(rest.length){if(/^[ \t\n\r]*\/$/.test(rest)){closed=true;break}if(/^[ \t\n\r]*$/.test(rest))break;
  const a=rest.match(new RegExp('^[ \\t\\n\\r]+('+NAME+')[ \\t\\n\\r]*=[ \\t\\n\\r]*(?:"([^"]*)"|\'([^\']*)\')'));ck(a&&!attrs.has(a[1])&&attrs.size<128,'XML-ATTRIBUT');const value=a[2]??a[3];ck(!value.includes('<'),'XML-ATTRIBUT');attrs.set(a[1],entities(value.replace(/[\t\n\r]/g,' ')));rest=rest.slice(a[0].length);
 }return {name,attrs,closed}
}
function namespace(name,ns,attribute=false){ck(qname.test(name),'XML-NOM');const i=name.indexOf(':');if(i<0)return {local:name,uri:attribute?'':ns.get('')??''};const prefix=name.slice(0,i);ck(prefix!=='xmlns'&&ns.has(prefix)&&ns.get(prefix),'XML-NAMESPACE');return {local:name.slice(i+1),uri:ns.get(prefix)}}
async function* tokens(blob){
 ck(blob instanceof Blob&&blob.size>0,'ORIGINAL');const decoder=new TextDecoder('utf-8',{fatal:true});let buf='',offset=0,eof=false;
 const read=async()=>{if(offset>=blob.size){buf+=decoder.decode();eof=true;return}const bytes=await blob.slice(offset,offset+CHUNK).arrayBuffer();offset+=bytes.byteLength;buf+=decoder.decode(bytes,{stream:true})};
 while(!eof||buf.length){if(!buf.length){await read();continue}
  let end=-1,kind='text',skip=0;
  if(buf[0]!=='<'){end=buf.indexOf('<');if(end<0&&eof)end=buf.length;kind='text'}
  else if(buf.startsWith('<!--')){end=buf.indexOf('-->',4);if(end>=0)end+=3;kind='comment';skip=4}
  else if(buf.startsWith('<![CDATA[')){end=buf.indexOf(']]>',9);if(end>=0)end+=3;kind='cdata';skip=9}
  else if(buf.startsWith('<?')){end=buf.indexOf('?>',2);if(end>=0)end+=2;kind='pi';skip=2}
  else if(buf.startsWith('<!')){if(!eof&&['<!--','<![CDATA['].some(x=>x.startsWith(buf))){await read();continue}throw Error('XML-DECLARATION-INTERDITE')}
  else{let quote='';for(let i=1;i<buf.length;i++){const c=buf[i];if(quote){if(c===quote)quote=''}else if(c==='"'||c==="'")quote=c;else if(c==='>'){end=i+1;break}else ck(c!=='<','XML-BALISE')}kind='tag'}
  if(end<0){ck(!eof,'XML-TRONQUE');ck(buf.length<=LIMIT,'XML-ELEMENT-TROP-GRAND');await read();continue}
  ck(end<=LIMIT,'XML-ELEMENT-TROP-GRAND');const raw=chars(buf.slice(0,end));buf=buf.slice(end);
  if(kind==='comment'){ck(!raw.slice(skip,-3).includes('--')&&!raw.slice(skip,-3).endsWith('-'),'XML-COMMENTAIRE');yield {kind,raw}}
  else if(kind==='cdata')yield {kind,raw:raw.slice(skip,-3)};
  else if(kind==='pi')yield {kind,raw:raw.slice(skip,-2)};
  else if(kind==='tag')yield {kind,raw:raw.slice(1,-1)};
  else {ck(!raw.includes(']]>'),'XML-TEXTE');yield {kind,raw:entities(raw),literal:raw}}
 }
}
// Selection follows existing GPX item semantics: track-N or route-N, zero based per type.
// Each yield is a decoded point; exhaustion proves the entire restricted XML structure was read.
export async function* readGPXEvents(blob,{selection,signal,inventoryOnly=false}={}){
 ck(inventoryOnly===true||/^(track|route)-(0|[1-9]\d*)$/.test(selection??''),'SELECTION');let stack=[],rootSeen=false,rootClosed=false,firstToken=true,rootNS='',tracks=0,routes=0,selected=false,points=0,usable=false,previous=null;
 const parent=()=>stack.at(-1),is=(f,n)=>f?.uri===rootNS&&f.local===n;
 const aborted=()=>ck(!signal?.aborted,'IMPORT-INTERROMPU');
 for await(const tok of tokens(blob)){aborted();const f=parent();
  if(tok.kind==='comment'){firstToken=false;continue}
  if(tok.kind==='pi'){const target=tok.raw.match(new RegExp('^('+NAME+')(?:\\s|$)'));ck(target,'XML-INSTRUCTION');
   if(target[1].toLowerCase()==='xml'){ck(firstToken&&target[1]==='xml'&&/^xml\s+version\s*=\s*(['"])1\.0\1(?:\s+encoding\s*=\s*(['"])[Uu][Tt][Ff]-8\2)?(?:\s+standalone\s*=\s*(['"])(?:yes|no)\3)?\s*$/.test(tok.raw),'XML-ENCODAGE')}
   firstToken=false;continue
  }
  firstToken=false;
  if(tok.kind==='text'||tok.kind==='cdata'){if(!f)ck(tok.kind==='text'&&/^[ \t\n\r]*$/.test(tok.literal),'XML-HORS-RACINE');else if(f.elevation){f.value+=tok.raw;ck(f.value.length<=128,'ALTITUDE-TROP-LONGUE')}else if(f.point||f.segment||f.item||f.root)ck(/^\s*$/.test(tok.raw),'GPX-TEXTE');continue}
  if(tok.raw.startsWith('/')){const name=tok.raw.slice(1).replace(/[ \t\n\r]+$/,'');ck(qname.test(name)&&f?.name===name,'XML-FERMETURE');
   if(f.elevation){const p=stack.at(-2);p.point.ele=number(f.value)}
   if(f.point&&f.selected){const event={...f.point,segmentStart:f.segmentFrame.first};f.segmentFrame.first=false;if(!event.segmentStart&&previous&&(previous.lat!==event.lat||previous.lon!==event.lon))usable=true;previous=event;points++;yield event}
   stack.pop();if(f.root)rootClosed=true;continue
  }
  ck(!rootClosed&&stack.length<DEPTH,'XML-PROFONDEUR-OU-RACINE');const t=startTag(tok.raw),ns=new Map(f?.ns??[['xml',XML]]);
  for(const [k,v] of t.attrs){if(k==='xmlns'){ck(v!==XML&&v!==XMLNS,'XML-NAMESPACE');ns.set('',v)}else if(k.startsWith('xmlns:')){const p=k.slice(6);ck(p!=='xmlns'&&v!==XMLNS&&(p==='xml'?v===XML:v!==XML&&!!v),'XML-NAMESPACE');ns.set(p,v)}}
  const n=namespace(t.name,ns),a=new Set();for(const k of t.attrs.keys()){if(k==='xmlns'||k.startsWith('xmlns:'))continue;const q=namespace(k,ns,true),key=q.uri+'|'+q.local;ck(!a.has(key),'XML-ATTRIBUT');a.add(key)}
  const frame={...n,name:t.name,ns};
  if(!f){ck(!rootSeen&&n.local==='gpx'&&NS.has(n.uri),'GPX-RACINE');rootSeen=true;rootNS=n.uri;frame.root=true;const v=t.attrs.get('version');ck(v===undefined||['1.0','1.1'].includes(v),'GPX-VERSION');ck(!(rootNS.endsWith('/1/0')&&v==='1.1'||rootNS.endsWith('/1/1')&&v==='1.0'),'GPX-VERSION')}
  else if(f.root&&n.uri===rootNS&&['trk','rte'].includes(n.local)){frame.item=true;const itemId=n.local==='trk'?'track-'+tracks++:'route-'+routes++;frame.selected=!inventoryOnly&&itemId===selection;if(frame.selected)selected=true;if(n.local==='rte'){frame.segment=true;frame.first=true}}
  else if(f.item&&is(f,'trk')&&n.uri===rootNS&&n.local==='trkseg'){frame.segment=true;frame.first=true;frame.selected=f.selected}
  else if(f.segment&&n.uri===rootNS&&(is(f,'trkseg')&&n.local==='trkpt'||is(f,'rte')&&n.local==='rtept')){const lat=number(t.attrs.get('lat')),lon=number(t.attrs.get('lon'));ck(lat!==null&&lon!==null&&Math.abs(lat)<=90&&Math.abs(lon)<=180,'GPX-COORDONNEE');frame.point={lat,lon,ele:null};frame.selected=f.selected;frame.segmentFrame=f}
  else if(f.point&&n.uri===rootNS&&n.local==='ele'){ck(!f.eleSeen,'GPX-ALTITUDE');f.eleSeen=true;frame.elevation=true;frame.value=''}
  else if(f.elevation)throw Error('GPX-ALTITUDE');
  stack.push(frame);
  if(t.closed){if(frame.point&&frame.selected){const event={...frame.point,segmentStart:f.first};f.first=false;if(!event.segmentStart&&previous&&(previous.lat!==event.lat||previous.lon!==event.lon))usable=true;previous=event;points++;yield event}stack.pop();if(frame.root)rootClosed=true}
 }
 aborted();ck(rootSeen&&rootClosed&&!stack.length,'XML-TRONQUE');if(!inventoryOnly)ck(selected&&points>=2&&usable,'GPX-SELECTION-INEXPLOITABLE');return {tracks,routes};
}

// Whole-document structural check without retaining tracks or selecting one silently.
export async function inspectGPXInventory(blob,{signal}={}){
 const it=readGPXEvents(blob,{signal,inventoryOnly:true});const r=await it.next();ck(r.done&&r.value.tracks+r.value.routes>0,'GPX-SANS-TRACE');return r.value
}
