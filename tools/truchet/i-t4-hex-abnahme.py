"""Vergleicht Anker und Richtungen aller Zeugen mit den ermittelten SVG-Isometrien."""
import json,csv,sys,runpy
from collections import Counter,defaultdict
from pathlib import Path
from itertools import product
p,out=map(Path,sys.argv[1:])
det=runpy.run_path(str(Path(__file__).with_name('i-t4-hex-detektor.py')))
mul,fold,D,dirs=(det[k] for k in ('mul','fold','D6','DIRS'))
data=json.loads((p/'geometrie-linien.json').read_text())
colors=json.loads((p/'farbe-final.json').read_text())
counts=defaultdict(Counter);checks=[];errors=[]
for f in sorted((p/'hex-final').glob('*.jsonl')):
 for r in map(json.loads,f.open()):
    core='kern' in f.stem
    family,_,axis=r['g'].partition('_')
    c=counts[family] if core else Counter()
    c[str(r.get('stage',r['status']))]+=1
    if r.get('shiftedExact'):c['zusätzlich exakt versetzt']+=1
    if r['status']!='ok':continue
    n=r['n'];z=tuple(x/6 for x in r['anchor'])
    def fmt(x):return tuple(round(v,5) for v in fold(x,n))
    total,layer=[data[f"{n}:{r[k]}"] for k in ('total','contribution')]
    ops=total['ops']
    def fixes(k):
        a,b=mul(D[k],z)
        return any(j==k and fmt((a+t[0]-z[0],b+t[1]-z[1]))==(0,0) for j,t in ops)
    def axis_at(k,glide):
        for j,t in ops:
            if k!=j:continue
            for u,v in product(range(-3,4),repeat=2):
                a,b=mul(D[k],z)
                h=(a+t[0]+n*(u-v)-z[0],b+t[1]+n*(u+2*v)-z[1])
                projected=mul(D[k],h)
                if max(abs(x-y) for x,y in zip(h,projected))>1e-5:continue
                if not glide and max(map(abs,h))>1e-5:continue
                if glide and max(map(abs,h))<1e-6:continue
                if any(j==0 and fmt(t)==fmt(tuple(2*v for v in h)) for j,t in ops):return True
        return False
    ok=r['display']==total['group']
    if family in ('pm','cm','pg'):ok &= axis_at(2*dirs.index(axis)+1,family=='pg')
    elif family!='p1':
        k=2 if family.startswith('p6') else 4 if family.startswith('p3') else 6
        ok &= fixes(k)
        fp=colors[f.name+'|'+r['key']]
        ok &= fp['anker'][0]==0 and fp['anker'][1]>0
        if family in ('pmm','cmm'):ok &= axis_at(2*dirs.index(axis)+1,False) and axis_at(2*((dirs.index(axis)+3)%6)+1,False)
        if family in ('p3m1','p31m'):ok &= axis_at(3 if axis=='B' else 1,False)
        if family=='p6m':ok &= all(axis_at(2*k+1,False) for k in range(6))
        if family in ('pgg','pmg'):
            a=dirs.index(axis)
            ok &= all(any(j==2*k+1 for j,t in ops) for k in (a,(a+3)%6))
    row=[r['motif'],r['key'],r['stage'],total['group'],layer['group'],r['offset'],r.get('shiftedExact'),bool(ok)]
    checks.append(row)
    if not ok:errors.append(row)
out.mkdir(exist_ok=True,parents=True)
for name,rows in [('hex-svg-zeugen',checks),('hex-fehlfaelle',errors)]:
 with (out/(name+'.csv')).open('w') as f:
    w=csv.writer(f);w.writerow(['Motiv','n, frei, Wahl, Seed','Stufe','Gesamtbild','Ebene','Abstand px','Exakt versetzt px','Prüfung']);w.writerows(rows)
(out/'hex-stufen.json').write_text(json.dumps(counts,indent=2,ensure_ascii=False)+'\n')
print(len(checks),'SVG-Zeugen,',len(errors),'Fehlfälle',errors[:3])
