"""Small deterministic PBF fixtures for extraction semantics (no real riding data)."""
import importlib.util, json, struct, tempfile, unittest, zlib
from pathlib import Path
src=Path(__file__).with_name('r38l-pbf-source.py')
spec=importlib.util.spec_from_file_location('extractor',src)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

def var(n):
    b=bytearray()
    while n>127:b.append((n&127)|128);n>>=7
    b.append(n);return bytes(b)
def zz(n):return (n<<1) if n>=0 else ((-n)<<1)-1
def field(k,v):
    if isinstance(v,int):return var(k<<3)+var(v)
    return var((k<<3)|2)+var(len(v))+v
def pack(k,vals):return field(k,b''.join(var(v) for v in vals))
def delta(vals):
    prev=0;out=[]
    for v in vals:out.append(zz(v-prev));prev=v
    return out
def blob(kind,data):
    b=field(2,len(data))+field(3,zlib.compress(data))
    h=field(1,kind)+field(3,len(b))
    return struct.pack('>I',len(h))+h+b

def fixture(missing=False,bad_features=False,outside_missing=False):
    st=['','highway','residential','barrier','gate','type','restriction','no_right_turn','from','via','to','name','Rue de test']
    table=b''.join(field(1,s.encode()) for s in st)
    ids=[100,101,103]
    dense=pack(1,delta(ids))+pack(8,delta([490000000,490001000,490001000]))+pack(9,delta([1000000,1000000,1001000]))+pack(10,[0,3,4,0,0])
    w1=field(1,22)+pack(2,[1,11])+pack(3,[2,12])+pack(8,delta([100,101]))
    w2=field(1,23)+pack(2,[1])+pack(3,[2])+pack(8,delta([101,999 if missing else 103]))
    r=field(1,40)+pack(2,[5,6])+pack(3,[6,7])+pack(8,[8,9,10])+pack(9,delta([22,101,23]))+pack(10,[1,0,1])
    group=field(2,dense)+field(3,w1)+field(3,w2)+field(4,r)
    if outside_missing:
        group+=field(1,field(1,zz(104))+field(8,zz(500000000))+field(9,zz(10000000)))
        group+=field(3,field(1,24)+pack(2,[1])+pack(3,[2])+pack(8,delta([104,998])))
    block=field(1,table)+field(2,group)
    h=field(4,b'OsmSchema-V0.6')+field(4,b'DenseNodes')+field(32,1764547200)
    if bad_features:h+=field(4,b'HistoricalInformation')
    return blob(b'OSMHeader',h)+blob(b'OSMData',block)

class Extraction(unittest.TestCase):
    def run_extract(self,b,**kw):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'source.pbf';p.write_bytes(b)
            return m.extract(p,[[48.999,0.099,49.01,0.11]],**kw)
    def test_preserves_original_refs_dense_tags_and_roles(self):
        s,r=self.run_extract(fixture())
        self.assertEqual([x['id'] for x in s['nodes']],[100,101,103])
        self.assertEqual(s['nodes'][1]['tags'],{'barrier':'gate'})
        self.assertEqual(s['ways'][0]['nodes'],[100,101])
        self.assertEqual(s['ways'][0]['tags']['name'],'Rue de test')
        self.assertEqual(s['relations'][0]['members'],[{'type':'way','ref':22,'role':'from'},{'type':'node','ref':101,'role':'via'},{'type':'way','ref':23,'role':'to'}])
        self.assertEqual(r['missingReferencedNodes'],0)
        self.assertEqual(s['nodes'][0]['lat'],49.0)
    def test_missing_node_is_not_silently_removed(self):
        with self.assertRaisesRegex(ValueError,'SOURCE-MISSING-HIGHWAY-NODES'):self.run_extract(fixture(missing=True))
    def test_bounded_exception_never_admits_incomplete_way(self):
        s,r=self.run_extract(fixture(outside_missing=True),bounded_study_incomplete=True)
        self.assertEqual(r['omittedIncompleteWays'],1)
        self.assertEqual(r['missingReferencedNodes'],1)
        self.assertFalse(r['sourceClosureProven'])
        self.assertFalse(r['routingAuthorized'])
        self.assertNotIn(24,[x['id'] for x in s['ways']])
        with self.assertRaisesRegex(ValueError,'INCOMPLETE-WAY-POTENTIALLY-INCIDENT'):
            self.run_extract(fixture(missing=True),bounded_study_incomplete=True)
    def test_unknown_required_snapshot_mode_refused(self):
        with self.assertRaisesRegex(ValueError,'UNSUPPORTED-REQUIRED-FEATURES'):self.run_extract(fixture(bad_features=True))
    def test_truncation_refused(self):
        with self.assertRaisesRegex(ValueError,'TRUNCATED-BLOB'):self.run_extract(fixture()[:-1])
    def test_bbox_overlap_superset_detects_segment_crossing(self):
        self.assertTrue(m.overlaps({'lat':49,'lon':0},{'lat':49,'lon':1},[48.9,.4,49.1,.6]))
if __name__=='__main__':unittest.main()
