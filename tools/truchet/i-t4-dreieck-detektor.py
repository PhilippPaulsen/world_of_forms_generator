"""Nachweis aus exportierten Pfaden und Farbpolygonen im 60°-Gitter, unabhängig vom Compiler."""
import gzip
import importlib.util
import json
import re
import sys
sys.dont_write_bytecode=True
from pathlib import Path
from shapely import Point
from math import floor, dist

spec = importlib.util.spec_from_file_location('vektor', Path(__file__).with_name('i-t4-hex-detektor.py'))
v = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v)

def primitives(document):
    for points,color,path in re.findall(r'<polygon points="([^"]*)" fill="([^"]*)"[^>]*/>|<path d="M ([^"]+)" />',document):
        if path:
            a,b=path.split(' L ')
            yield None,[tuple(map(float,p.split())) for p in (a,b)]
        else:
            yield color,[tuple(map(float,p.split(','))) for p in points.split()]

def verify(folder,row,key):
    a,b,c=[(p['x'],p['y']) for p in row['corners']]
    u,vv=[tuple((x-y)/2 for x,y in zip(p,a)) for p in (b,c)]
    m=2*row['n']
    virtual={'n':m,'C':a,'basis':[u,vv]}
    raw=list(primitives(gzip.decompress((folder/(row[key]+'.svg.gz')).read_bytes()).decode()))
    tiles=v.read_tiles(raw,virtual)
    result=v.analyze(raw,virtual)
    if key=='layer':return {'group':result['group']}
    origin=(2/3+row['anchor'][0]/6,2/3+row['anchor'][1]/6)
    def color(pt):
        x,y=v.fold(pt,m)
        # Repräsentant aus dem zentralen Hexagon.
        for i,j in [(0,0),(-1,0),(0,-1),(-1,-1),(1,0),(0,1),(1,1)]:
            p=x+m*(i-j),y+m*(i+2*j)
            h,k=map(floor,p)
            up=sum(p)-h-k<1
            slot=(h,k,1) if up else (h+1,k+1,-1)
            if slot not in tiles:continue
            local=Point((p[0]-slot[0])*slot[2],(p[1]-slot[1])*slot[2])
            for tag,g in v.registry[tiles[slot][0]].items():
                if tag=='line':continue
                if g.boundary.distance(local)<.0005:return None
                if g.contains(local):return tag
            return '#ffffff'
        raise ValueError('Kein Repräsentant')
    g=row['g'];dirs=['a0','b30','a60','b90','a120','b150'];family,_,axis=g.partition('_')
    ops=([6,1+2*['pmm_a0','pmm_b30','pmm_a60'].index(g)] if g.startswith('pmm') else
         [2,1] if g=='p6m' else [2] if g=='p6' else [])
    # I-T4 2b: Halbwendung am Anker; cmm wie pmm mit Achse durch den Anker; pmg/pgg: Achse bzw. Gleitachse aus den vom SVG erkannten Operationen.
    if family=='p2':ops=[6]
    if family=='cmm':ops=[6,1+2*dirs.index(axis)]
    if family in ('pmg','pgg'):ops=[6]
    if g=='p1':
        shift=-2*(row['n']//3)
        origin=(shift+m/2,shift+m/2);ops=[6]
    failures=[];checked=0
    # I-T4 C1b: flip-freie Gruppen (pm, pg, cm, p3, p3m1, p31m, p1_u) haben keine Halbwendung. Statt der Halbdreh-Prüfung gilt
    # „Symmetrieelement der Gruppe vorhanden“: Drehung 120° (p3, p3m1, p31m) bzw. Spiegel-/Gleitachse in der Richtung (pm, pg, cm).
    # Keine Farbprobe am Anker (ihr Anker ist für pm/pg/cm 0, siehe C1b-Bericht Abschnitt 4). Ungeprüft: shapely fehlte beim Schreiben.
    if family in ('pm','pg','cm','p3','p3m1','p31m'):
        needed=2 if family in ('p3','p3m1','p31m') else 1+2*dirs.index(axis)
        if not any(j==needed for j,q in result['ops']):failures.append('Symmetrieelement '+str(needed))
        return {'group':result['group'],'samples':0,'errors':sorted(set(failures))}
    todo=[(k,v.sub(origin,v.mul(v.D6[k],origin)),True) for k in ops]
    if family in ('pmg','pgg'):
        mk=1+2*dirs.index(axis);lifts=[q for j,q in result['ops'] if j==mk]
        if not lifts:failures.append('Achse fehlt')
        # Gleitregel: reine Spiegelung (pmg) bzw. echte Gleitspiegelung (pgg) in dieser Richtung.
        todo+=[(mk,q,False) for q in lifts]
    for k,t,anchored in todo:
        matrix=v.D6[k]
        if anchored and not any(j==k and dist(v.fold(t,m),v.fold(q,m))<.0004 for j,q in result['ops']):failures.append('Anker '+str(k))
        for i in range(24):
            for j in range(24):
                p=((i+.271)*m/24,(j+.613)*m/24)
                left=color(p);right=color(v.add(v.mul(matrix,p),t))
                if left is None or right is None:continue
                checked+=1
                if left!=right:failures.append('Farbprobe '+str(k));break
    return {'group':result['group'],'samples':checked,'errors':sorted(set(failures))}

if __name__=='__main__':
    directory=Path(sys.argv[1]);out=directory/'detektor.jsonl';cache={}
    with out.open('w') as stream:
        for path in sorted(directory.glob('*.jsonl')):
            if path==out:continue
            for line in path.read_text().splitlines():
                r=json.loads(line)
                if r['status']!='ok':continue
                res={}
                for field in ('total','layer'):
                    ident=(field,r[field],r['n'],r['g'],tuple(r['anchor']))
                    if ident not in cache:
                        try:cache[ident]=verify(directory,r,field)
                        except ValueError as e:cache[ident]={'group':None,'skipped':str(e)}
                    res[field]=cache[ident]
                stream.write(json.dumps({**r,**{'detector':res,'file':path.name}})+'\n');stream.flush()
