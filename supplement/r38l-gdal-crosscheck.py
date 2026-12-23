"""Cross-check a deterministic six-way geometry sample with GDAL's OSM driver.
Independent geometry check, not an independent restriction extraction.
"""
import argparse,json,subprocess,tempfile
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('pbf',type=Path);p.add_argument('source',type=Path);p.add_argument('receipt',type=Path)
a=p.parse_args()
raw=json.loads(a.source.read_text())
candidates=[w for w in raw['ways'] if w['tags'].get('highway') in ('primary','secondary','tertiary','unclassified','residential') and w['nodes'][0]!=w['nodes'][-1] and len(w['nodes'])>2 and w['tags'].get('area')!='yes']
assert len(candidates)>=6
ids=[candidates[len(candidates)*j//6]['id'] for j in range(6)]
where='osm_id IN ('+','.join("'"+str(i)+"'" for i in ids)+')'
with tempfile.TemporaryDirectory() as d:
    dest=Path(d)/'check.geojson'
    subprocess.run(['ogr2ogr','-f','GeoJSON','-lco','COORDINATE_PRECISION=9','-where',where,str(dest),str(a.pbf),'lines'],check=True,stdout=subprocess.DEVNULL)
    features=json.loads(dest.read_text())['features']
nodes={n['id']:n for n in raw['nodes']};ways={w['id']:w for w in raw['ways']}
seen=set();maxerr=0;bad=0;highway=0;pts=0
for f in features:
    i=int(f['properties']['osm_id']);w=ways[i];assert i not in seen;seen.add(i)
    coords=f['geometry']['coordinates'];expected=[[nodes[n]['lon'],nodes[n]['lat']] for n in w['nodes']]
    if len(coords)!=len(expected):bad+=1;continue
    if f['properties'].get('highway')==w['tags']['highway']:highway+=1
    pts+=len(coords)
    maxerr=max(maxerr,max(abs(a-b) for x,y in zip(coords,expected) for a,b in zip(x,y)))
out={'selectedWays':len(ids),'gdalWays':len(seen),'exactVertexCountWays':len(seen)-bad,'highwayTagsAgree':highway,'verticesCompared':pts,'maximumCoordinateErrorDegrees':maxerr,'allSelectedFound':seen==set(ids),'relationsIndependentlyVerified':False}
assert seen==set(ids) and bad==0 and highway==len(ids) and maxerr<=1e-8
a.receipt.write_text(json.dumps(out))
print(json.dumps(out))
