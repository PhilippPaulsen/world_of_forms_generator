"""Vollständige Vorrechnung der orientierten Plätze im periodischen 2×2-Raster."""
from itertools import product
from fractions import Fraction
import json
import sys
from functools import lru_cache

NAMES = 'p1 p2 pm pg cm pmm pmg pgg cmm p4 p4m p4g'.split()
AXES = ((1,0,0,1),(0,-1,1,0),(-1,0,0,-1),(0,1,-1,0),
        (1,0,0,-1),(-1,0,0,1),(0,1,1,0),(0,-1,-1,0))
OPS = list(product(range(8), range(2), range(2)))

def apply(a, p):
    u,v,w,z = AXES[a]
    x,y = p
    return u*x+v*y, w*x+z*y

def compose(g,h):
    a,x,y = g
    b,u,v = h
    c = tuple(apply(a, apply(b,p)) for p in ((1,0),(0,1)))
    axis = AXES.index((c[0][0],c[1][0],c[0][1],c[1][1]))
    i,j = apply(a,(u,v))
    return axis,(x+i)%2,(y+j)%2

MUL = {(g,h):compose(g,h) for g in OPS for h in OPS}
def closure(group,g):
    result = set(group) | {g}
    while True:
        extended = result | {MUL[a,b] for a in result for b in result}
        if extended == result:
            return frozenset(result)
        result = extended

identity = frozenset({(0,0,0)})
subgroups = {identity}
queue = [identity]
while queue:
    h = queue.pop()
    for g in OPS:
        if g not in h:
            s = closure(h,g)
            if s not in subgroups:
                subgroups.add(s)
                queue.append(s)

def classify(h):
    linear = {a for a,x,y in h}
    order = sum(a<4 for a in linear)
    reflections = {a for a in linear if a>=4}
    if not reflections:
        return 'p'+str(order)
    pure = set()
    for a,x,y in h:
        if a not in reflections:
            continue
        for i,j in product(range(-1,2),repeat=2):
            t = (x+2*i,y+2*j)
            if apply(a,t) == (-t[0],-t[1]):
                pure.add(a)
    if order==4:
        return 'p4m' if len(pure)==4 else 'p4g'
    a = min(reflections)
    translations = {(x,y) for k,x,y in h if k==0}
    vec = [(x,y) for x,y in product(range(-4,5),repeat=2)
           if (x or y) and (x%2,y%2) in translations]
    vec.sort(key=lambda p:p[0]**2+p[1]**2)
    u = next(p for p in vec if apply(a,p)==p)
    v = next(p for p in vec if apply(a,p)==(-p[0],-p[1]))
    centered = abs(u[0]*v[1]-u[1]*v[0])*len(translations)>4
    if order==1:
        return 'cm' if centered else 'pm' if pure else 'pg'
    return 'cmm' if centered else ['pgg','pmg','pmm'][len(pure)]

types = {h:classify(h) for h in subgroups}
@lru_cache(None)
def contained(h):
    return {name for group,name in types.items() if group<=h}

def placed(g,site):
    x,y=site%2,site//2
    a,u,v=g
    i,j=apply(a,(2*x+1,2*y+1))
    return ((i//2+u)%2)+2*((j//2+v)%2)

def enumerate_tiles(marker,cuts,corners,rule):
    # Marker kodieren den Eigenstabilisator; Seitenschnitte in 1/24 Kachelbreite.
    def signature(g,points):
        return tuple(sorted(apply(g,p) for p in points))
    states = {}
    corner_hits = {}
    for a in range(8):
        orientation = signature(a,marker)
        states[orientation] = signature(a,list(cuts)+list(corners) if rule=="pair" else cuts)
        corner_hits[orientation] = signature(a,corners)
    markers = list(states)
    images = [[markers.index(signature(a,m)) for m in markers] for a in range(8)]
    sides = [[tuple(sorted(p[1-axis] for p in states[m] if p[axis]==edge))
              for axis,edge in ((0,-12),(0,12),(1,-12),(1,12))] for m in markers]
    perms = {g:[placed(g,i) for i in range(4)] for g in OPS}
    out = [{g:[0,0] for g in NAMES} for mode in range(2)]
    for cells in product(range(len(states)),repeat=4):
        matched = all(sides[v][1]==sides[cells[i^1]][0] and
                      sides[v][3]==sides[cells[i^2]][2] for i,v in enumerate(cells))
        if matched and rule=="node":
            # In der 2×2-Periode jede der vier anliegenden Kacheln genau einmal mitzählen.
            hits = [0]*4
            for site,state in enumerate(cells):
                for x,y in corner_hits[markers[state]]:
                    vx = (site%2 + (x==12))%2
                    vy = (site//2 + (y==12))%2
                    hits[2*vy+vx] += 1
            matched = 1 not in hits
        h = frozenset(g for g in OPS if all(images[g[0]][v]==cells[j] for v,j in zip(cells,perms[g])))
        for row in (out if matched else out[1:]):
            for name in contained(h):
                row[name][0]+=1
            row[types[h]][1]+=1
    return out

def check_export(path):
    """Nahtpunkte direkt aus den D4-Bildern der exportierten Strecke schneiden."""
    from pathlib import Path
    document = json.loads(Path(path).read_text())
    geometry = document['geometry']
    nodes = {n['id']:n for n in geometry['nodes']}
    assert document['meta']['grid']=={'shape':'square','ordnung':4,'lage':1}
    assert geometry['edges']==[[1,24]]
    assert len(geometry['faces'])==17
    cuts = set()
    for edge in geometry['edges']:
        for op in range(8):
            a,b = [apply(op,(nodes[k]['u']-2,nodes[k]['v']-2)) for k in edge]
            d = tuple(q-p for p,q in zip(a,b))
            lo,hi = Fraction(0),Fraction(1)
            for coord,delta in zip(a,d):
                if delta:
                    t0,t1 = sorted(Fraction(bound-coord,delta) for bound in (-2,0))
                    lo,hi = max(lo,t0),min(hi,t1)
                elif not -2<=coord<=0:
                    hi = -1
            if lo<hi:
                for t in (lo,hi):
                    cuts.add(tuple(12*(p+t*v+1) for p,v in zip(a,d)))
    assert cuts=={(-12,-12),(-12,0),(0,-12),(12,4),(12,6),(4,12),(6,12)}

if __name__=='__main__':
    corner = [(-8,-8)]
    outer = [(-12,0),(0,-12)]
    diagonal = [(12,-12),(-12,12)]
    motifs = [('Raute',corner,[],diagonal),('65k',corner,outer+[(12,4),(12,6),(4,12),(6,12)],[(-12,-12)]),
              ('Achteck',corner,outer,diagonal),('Achs-Dreieck',[(0,-7)],[],[]),
              ('Freies Dreieck',[(-6,-6),(6,-6),(-6,0)],[],[])]
    if len(sys.argv)>1:
        check_export(sys.argv[1])
    expected = [(160,8,0,0,4),(0,0,0,0,4),(0,0,0,0,4),(144,16,4,8,0),(3672,104,8,16,0)]
    for rule,title in [('open','Seiteninneres · Plan B'), ('pair','Geschlossene Seiten · paarweise'), ('node','Seiteninneres und Anschluss am gemeinsamen Eckknoten')]:
        print('\n### '+title)
        print('| Motiv und Anschluss | '+' | '.join(NAMES)+' |')
        print('|---|'+'---:|'*len(NAMES))
        for index,(motif,marker,cuts,corners) in enumerate(motifs):
            rows = enumerate_tiles(marker,cuts,corners,rule)
            if rule=='open':
                assert tuple(rows[0][g][1] for g in ('p1','p2','pmm','p4','p4m'))==expected[index]
            for mode,row in zip(('lückenlos','frei'),rows):
                assert sum(pair[1] for pair in row.values())==row['p1'][0]
                print('|',motif,mode,'|',' | '.join(f'{a}/{b}' for a,b in row.values()),'|')
