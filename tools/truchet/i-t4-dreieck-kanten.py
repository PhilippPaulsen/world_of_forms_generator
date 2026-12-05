"""Prüft die physische Kachelgröße und Gitterbindung an drei exportierten Linien eines Platzes."""
import gzip
import json
import math
import re
import sys
from pathlib import Path

for directory in map(Path,sys.argv[1:]):
    for f in sorted([*directory.glob('kontrolle-*.jsonl'),*directory.glob('groessen-*.jsonl')]):
        for line in f.read_text().splitlines():
            r=json.loads(line)
            if r['seed']!=5 or r['g']!='p6m' or not r['free']:continue
            assert r['status']=='ok'
            corners=[(p['x'],p['y']) for p in r['corners']]
            a,b,c=corners
            local=[a,tuple((x+y)/2 for x,y in zip(a,b)),tuple((x+y)/2 for x,y in zip(a,c))]
            svg=gzip.decompress((directory/(r['layer']+'.svg.gz')).read_bytes()).decode()
            paths=[tuple(map(float,p)) for p in re.findall(r'<path d="M ([-.\d]+) ([-.\d]+) L ([-.\d]+) ([-.\d]+)" />',svg)]
            measured=[]
            for p,q in zip(local,local[1:]+local[:1]):
                edge=next(e for e in paths if
                    (math.dist(e[:2],p)<.012 and math.dist(e[2:],q)<.012) or
                    (math.dist(e[:2],q)<.012 and math.dist(e[2:],p)<.012))
                measured.append(math.dist(edge[:2],edge[2:]))
            expected=math.dist(a,b)/2
            assert max(abs(x-expected) for x in measured)<.012 and r['places']==4*r['n']**2
            print(json.dumps({'size':f.stem.split('-')[-1],'n':r['n'],'places':r['places'],'expected':expected,'sides':measured}))
