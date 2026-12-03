"""Vergleicht die SVG-Geometrie der Altzeugen und prüft neue endliche Gleitklassen."""
import csv
import json
import runpy
import sys
from pathlib import Path
from collections import Counter

root = Path(__file__).resolve().parent
det = runpy.run_path(str(root / 'i-t3-detektor.py'))
before, after, out = map(Path, sys.argv[1:])
rows = []
for current in sorted(after.glob('*.jsonl')):
    prev = list(map(json.loads, (before / current.name).read_text().splitlines()))
    now = list(map(json.loads, current.read_text().splitlines()))
    assert len(prev) == len(now) == 28
    for old, new in zip(prev, now):
        for k in ('motif', 'size', 'free', 'seed', 'variant'):
            assert old[k] == new[k]
        row = {k: new[k] for k in ('motif','size','free','seed','variant')}
        row.update(alt=old['status'], neu=new['status'])
        if old['status'] == 'ok':
            assert all(old[k] == new[k] for k in ('total','contribution','ops','display','side')), row
        elif new['status'] == 'ok':
            assert old['status'] in {'composition','fixed','seam','diagonal','even'}, row
            gens = [(det['MATRICES'].index(tuple(op[:4])), *op[4:]) for op in new['ops']]
            required = det['generated'](gens, new['size'])
            for key in ('total','contribution'):
                tiles = det['cells'](new,key)
                group = det['isometries'](tiles,new['size'])
                assert required <= group, (row,key,required-group)
                for k,tx,ty in gens:
                    a,b,c,d = det['MATRICES'][k]
                    if a*d-b*c == -1:
                        doubled = ((a+1)*tx+b*ty, c*tx+(d+1)*ty)
                        assert (0, *(v % new['size'] for v in doubled)) in group, row
            # Der Originaldetektor prüft Farben, gebrochene Translationen und Anzeige mit.
            result = det['check'](new)
            errors = [e for e in result.get('errors',[]) if not e.startswith('Erzeuger ergeben ')]
            assert not errors, (row,errors)
            row.update(gesamt=result['total'], ebene=result['contribution'], erzeuger=new['ops'])
        else:
            assert (old['status']=='limit')==(new['status']=='limit'), row
        rows.append(row)
out.write_text(json.dumps(rows,ensure_ascii=False)+'\n')
print(Counter((r['alt'],r['neu']) for r in rows))
