"""Re-extract local OSM highway topology and incident restrictions from a saved PBF.
Independent of GDAL geometries: retains original IDs, tag strings and node references.
No network, no route publication. Only OSM v0.6 current snapshots (raw/zlib blobs).
"""
import argparse, datetime, hashlib, json, struct, zlib
from pathlib import Path

MAX_RAW = 32 * 1024 * 1024
MAX_BLOB = 32 * 1024 * 1024
MAX_ID = (1 << 53) - 1

def ck(ok, code):
    if not ok:
        raise ValueError(code)

def varint(buf, pos):
    value = 0
    for shift in range(0, 70, 7):
        ck(pos < len(buf), 'TRUNCATED-VARINT')
        b = buf[pos]
        pos += 1
        value |= (b & 127) << shift
        if b < 128:
            ck(value < (1 << 64), 'VARINT-OVERFLOW')
            return value, pos
    raise ValueError('VARINT-TOO-LONG')

def fields(buf):
    pos = 0
    while pos < len(buf):
        head, pos = varint(buf, pos)
        key, wire = head >> 3, head & 7
        ck(key > 0, 'FIELD-NUMBER')
        if wire == 0:
            val, pos = varint(buf, pos)
        elif wire == 2:
            size, pos = varint(buf, pos)
            ck(size <= len(buf) - pos, 'TRUNCATED-FIELD')
            val = buf[pos:pos + size]
            pos += size
        elif wire in (1, 5):
            n = 8 if wire == 1 else 4
            ck(pos + n <= len(buf), 'TRUNCATED-FIXED')
            val = buf[pos:pos+n]
            pos += n
        else:
            raise ValueError('UNSUPPORTED-WIRE')
        yield key, val

def multi(buf):
    out = {}
    for key, val in fields(buf):
        out.setdefault(key, []).append(val)
    return out

def one(obj, key, default=None):
    vals = obj.get(key, [])
    ck(len(vals) <= 1, 'DUPLICATE-SCALAR')
    return vals[0] if vals else default

def packed(obj, key):
    out = []
    for field in obj.get(key, []):
        if isinstance(field, int):
            out.append(field)
            continue
        pos = 0
        while pos < len(field):
            val,pos = varint(field,pos)
            out.append(val)
    return out

def zz(v):
    return (v >> 1) ^ -(v & 1)

def signed(v):
    return v - (1 << 64) if v >= (1 << 63) else v

def deltas(vals):
    curr = 0
    for val in vals:
        curr += zz(val)
        yield curr

def idcheck(x):
    ck(isinstance(x, int) and 0 < x <= MAX_ID, 'OSM-ID')
    return x

def strings(block):
    table = [s.decode('utf-8', errors='strict') for s in multi(one(block,1)).get(1,[])]
    ck(table and table[0] == '', 'STRING-TABLE')
    return table

def lookup(table, i):
    ck(0 <= i < len(table), 'STRING-INDEX')
    return table[i]

def tags(table, ks, vs):
    ck(len(ks) == len(vs), 'TAG-LENGTH')
    d = {}
    for k,v in zip(ks,vs):
        key,val = lookup(table,k),lookup(table,v)
        ck(key and key not in d, 'TAG-KEY')
        d[key]=val
    return d

def tagged(obj, table):
    return tags(table,packed(obj,2),packed(obj,3))

def blobs(path):
    with open(path,'rb') as f:
        first = True
        while True:
            prefix = f.read(4)
            if not prefix:
                break
            ck(len(prefix)==4, 'TRUNCATED-BLOB-HEADER')
            size = struct.unpack('>I',prefix)[0]
            ck(0 < size <= 64*1024,'HEADER-SIZE')
            raw = f.read(size)
            ck(len(raw)==size,'HEADER-TRUNCATED')
            hdr=multi(raw)
            kind=one(hdr,1)
            ck(kind==(b'OSMHeader' if first else b'OSMData'),'BLOCK-TYPE')
            first=False
            n=one(hdr,3)
            ck(isinstance(n,int) and 0<n<=MAX_BLOB,'BLOB-SIZE')
            raw=f.read(n)
            ck(len(raw)==n,'TRUNCATED-BLOB')
            blob=multi(raw)
            ck(not any(k not in (1,2,3) for k in blob),'UNSUPPORTED-BLOB-COMPRESSION')
            ck((1 in blob) != (3 in blob),'BLOB-CONTENT')
            if 1 in blob:
                data=one(blob,1)
                ck(len(data)<=MAX_RAW and one(blob,2,len(data))==len(data),'RAW-SIZE')
            else:
                size=one(blob,2)
                ck(isinstance(size,int) and 0<size<=MAX_RAW,'RAW-SIZE')
                d=zlib.decompressobj()
                data=d.decompress(one(blob,3),size+1)
                ck(len(data)==size and d.eof and not d.unused_data and not d.unconsumed_tail,'ZLIB-SIZE')
            yield kind,data
        ck(not first,'EMPTY-PBF')

def header(data):
    h=multi(data)
    req=set(h.get(4,[]))
    ck(b'OsmSchema-V0.6' in req and req <= {b'OsmSchema-V0.6',b'DenseNodes'},'UNSUPPORTED-REQUIRED-FEATURES')
    stamp=one(h,32)
    ck(isinstance(stamp,int) and stamp>0,'SNAPSHOT-MISSING')
    return datetime.datetime.fromtimestamp(stamp,datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

def scan_ways(path):
    ways={};rels={};snapshot=None
    for kind,data in blobs(path):
        if kind==b'OSMHeader':
            snapshot=header(data);continue
        block=multi(data);table=strings(block)
        for group in block.get(2,[]):
            for k,raw in fields(group):
                if k not in (3,4): continue
                obj=multi(raw);t=tagged(obj,table)
                if k==3 and 'highway' in t:
                    i=idcheck(one(obj,1));nodes=[idcheck(x) for x in deltas(packed(obj,8))]
                    ck(i not in ways and len(nodes)>=2,'WAY-IDENTITY-OR-REFS')
                    ways[i]={'type':'way','id':i,'nodes':nodes,'tags':t}
                if k==4 and (t.get('type','').startswith('restriction') or any(k.startswith('restriction') for k in t)):
                    i=idcheck(one(obj,1));roles=packed(obj,8);refs=list(deltas(packed(obj,9)));types=packed(obj,10)
                    ck(i not in rels and len(roles)==len(refs)==len(types),'RELATION-IDENTITY-OR-MEMBERS')
                    members=[]
                    for role,ref,typ in zip(roles,refs,types):
                        ck(typ in (0,1,2),'MEMBER-TYPE')
                        members.append({'type':('node','way','relation')[typ],'ref':idcheck(ref),'role':lookup(table,role)})
                    rels[i]={'type':'relation','id':i,'members':members,'tags':t}
    ck(snapshot and ways,'NO-HIGHWAY')
    return snapshot,ways,rels

def scan_nodes(path, wanted):
    nodes={}
    for kind,data in blobs(path):
        if kind==b'OSMHeader': continue
        block=multi(data)
        gran=one(block,17,100);lat_off=signed(one(block,19,0));lon_off=signed(one(block,20,0))
        ck(isinstance(gran,int) and gran>0,'GRANULARITY')
        table=strings(block)
        def record(i,lat,lon,t):
            idcheck(i)
            ck(i not in nodes,'NODE-DUPLICATE')
            lat=(lat_off+gran*lat)/1e9;lon=(lon_off+gran*lon)/1e9
            ck(-90<=lat<=90 and -180<=lon<=180,'COORDINATE')
            nodes[i]={'type':'node','id':i,'lat':lat,'lon':lon,'tags':t}
        for group in block.get(2,[]):
            for k,raw in fields(group):
                if k==1:
                    obj=multi(raw);i=zz(one(obj,1))
                    if i in wanted:record(i,zz(one(obj,8)),zz(one(obj,9)),tagged(obj,table))
                elif k==2:
                    obj=multi(raw)
                    ids=packed(obj,1);lats=packed(obj,8);lons=packed(obj,9);kv=packed(obj,10)
                    ck(len(ids)==len(lats)==len(lons),'DENSE-LENGTH')
                    j=0;i=lat=lon=0
                    for a,b,c in zip(ids,lats,lons):
                        i+=zz(a);lat+=zz(b);lon+=zz(c)
                        start=j
                        if kv:
                            while j<len(kv) and kv[j]!=0:
                                ck(j+1<len(kv),'DENSE-TAG-TRUNCATED')
                                j+=2
                            ck(j<len(kv),'DENSE-TAG-TERMINATOR')
                            stop=j;j+=1
                        else:stop=start
                        if i in wanted:
                            record(i,lat,lon,tags(table,kv[start:stop:2],kv[start+1:stop:2]))
                    ck(j==len(kv),'DENSE-TAG-EXTRA')
    return nodes

def overlaps(a,b,box):
    # Conservative superset: exact segment/rectangle intersection is performed
    # by the existing makePackV4. No line can intersect without bbox overlap.
    s,w,n,e=box
    return min(a['lat'],b['lat'])<=n and max(a['lat'],b['lat'])>=s and min(a['lon'],b['lon'])<=e and max(a['lon'],b['lon'])>=w

def extract(path, boxes, *, bounded_study_incomplete=False):
    ck(boxes and all(len(b)==4 and -90<=b[0]<b[2]<=90 and -180<=b[1]<b[3]<=180 for b in boxes),'BOX')
    with open(path,'rb') as f:
        digest=hashlib.file_digest(f,'sha256').hexdigest()
    snapshot,ways,rels=scan_ways(path)
    wanted={x for w in ways.values() for x in w['nodes']}
    nodes=scan_nodes(path,wanted)
    missing=wanted-nodes.keys()
    # Strict by default. A bounded descriptive pilot may omit complete
    # incomplete ways only when every known point and known segment bbox
    # lies away from the study rectangles; unknown geometry remains unknown.
    # This never proves source closure or authorizes routing.
    ck(not missing or bounded_study_incomplete,'SOURCE-MISSING-HIGHWAY-NODES:'+str(len(missing)))
    omitted=set()
    for i,w in ways.items():
        if any(n in missing for n in w['nodes']):
            geom=[nodes[n] for n in w['nodes'] if n in nodes]
            ck(geom and not any(b[0]<=n['lat']<=b[2] and b[1]<=n['lon']<=b[3] for n in geom for b in boxes)
               and not any(overlaps(a,b,box) for a,b in zip(geom,geom[1:]) for box in boxes),
               'INCOMPLETE-WAY-POTENTIALLY-INCIDENT')
            omitted.add(i)
    sel={}
    for i,w in ways.items():
        if i in omitted:continue
        geom=[nodes[x] for x in w['nodes']]
        if any(overlaps(a,b,box) for a,b in zip(geom,geom[1:]) for box in boxes):
            sel[i]=w
    refs={n for w in sel.values() for n in w['nodes']}
    restrictions=[r for r in rels.values() if any(m['type']=='way' and m['ref'] in sel for m in r['members'])]
    ck(not any(m['type']=='way' and m['ref'] in omitted for r in restrictions for m in r['members']),'INCOMPLETE-WAY-INCIDENT-RESTRICTION')
    ck(sel,'NO-HIGHWAY-IN-ZONE')
    return {'dataset':'osm-'+digest,'snapshot':snapshot,'boxes':boxes,'nodes':[nodes[i] for i in sorted(refs)],'ways':[sel[i] for i in sorted(sel)],'relations':sorted(restrictions,key=lambda r:r['id']),'elevations':[]}, {'pbfSha256':digest,'snapshot':snapshot,'highwaysScanned':len(ways),'restrictionRelationsScanned':len(rels),'referencedNodesScanned':len(wanted),'missingReferencedNodes':len(missing),'omittedIncompleteWays':len(omitted),'boundedStudyOnly':bool(missing),'sourceClosureProven':False,'routingAuthorized':False,'selectedHighwaysSuperset':len(sel),'selectedNodesSuperset':len(refs),'selectedRelationsSuperset':len(restrictions),'rectangles':len(boxes)}

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('pbf',type=Path);p.add_argument('rectangles',type=Path);p.add_argument('output',type=Path);p.add_argument('receipt',type=Path)
    p.add_argument('--bounded-study-incomplete',action='store_true',help='Descriptive only; explicit unknown outside study rectangles')
    args=p.parse_args()
    zone=json.loads(args.rectangles.read_text());boxes=[z['bbox'] for z in zone['zones']]
    source,receipt=extract(args.pbf,boxes,bounded_study_incomplete=args.bounded_study_incomplete)
    args.output.write_text(json.dumps(source,ensure_ascii=False,separators=(',',':')))
    args.receipt.write_text(json.dumps(receipt,indent=2))
    print(json.dumps(receipt))
