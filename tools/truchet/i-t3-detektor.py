"""Vektorprüfung der echten SVG-Primitiven. Aufruf: python i-t3-detektor.py ROHDATEN AUSGABE (Shapely 2)."""
import json
import sys
from pathlib import Path
from functools import lru_cache
from collections import defaultdict, Counter
from fractions import Fraction
from math import floor, lcm
from itertools import product
from shapely import Polygon, LineString, box, union_all, GeometryCollection, line_merge
from shapely.affinity import affine_transform

MATRICES=((1,0,0,1),(0,-1,1,0),(-1,0,0,-1),(0,1,-1,0),(1,0,0,-1),(-1,0,0,1),(0,1,1,0),(0,-1,-1,0))
UNIT=box(0,0,1,1)
EMPTY=GeometryCollection()
registry=[]
buckets=defaultdict(list)

def transform(g,k):
    a,b,c,d=MATRICES[k]
    return affine_transform(g,[a,b,c,d,(1-a-b)/2,(1-c-d)/2])

def register(regions):
    # Die SVG-Datei rundet auf 0,01 Pixel. Alle hier verglichenen Felder sind gleich groß.
    # Schwerpunkt und Maß wählen Kandidaten; über Gleichheit entscheiden komplette Geometrien.
    labels=tuple(sorted(regions))
    for idx in buckets[labels]:
        old=registry[idx]
        if all((regions[c].hausdorff_distance(old[c])<=0.0004 and
                abs(regions[c].length-old[c].length)<=0.002) if c=='line' else
               regions[c].symmetric_difference(old[c]).area<=0.00025 for c in labels):
            return idx
    idx=len(registry);registry.append(regions);buckets[labels].append(idx)
    return idx

def parts(geometry,kind):
    if geometry.is_empty:return []
    if geometry.geom_type==kind:return [geometry]
    return [p for child in getattr(geometry,'geoms',[]) for p in parts(child,kind)]

@lru_cache(maxsize=16384)
def tile(raw):
    lines=[]
    paint=[]
    for color,points in raw:
        if color is None:
            lines.extend(parts(LineString(points).intersection(UNIT),'LineString'))
        else:
            p=Polygon(points)
            if not p.is_valid:p=p.buffer(0)
            q=p.intersection(UNIT)
            if q.area>1e-10:paint.append((color,q))
    regions={}
    if lines:regions['line']=union_all(lines)
    covered=EMPTY
    for color,region in reversed(paint):
        visible=region.difference(covered)
        if visible.area>1e-9 and color!='#ffffff':
            regions[color]=visible.union(regions.get(color,EMPTY))
        covered=covered.union(region)
    return tuple(register({c:transform(g,k) for c,g in regions.items()}) for k in range(8))

def cells(record,key):
    size=record['size'];pitch=record['side']/size
    sheets=[[] for _ in range(size*size)]
    for color,points in record[key]:
        xs,ys=zip(*points)
        for y in range(max(0,floor(min(ys)/pitch)-1),min(size,floor(max(ys)/pitch)+1)):
            for x in range(max(0,floor(min(xs)/pitch)-1),min(size,floor(max(xs)/pitch)+1)):
                if max(xs)<x*pitch or min(xs)>(x+1)*pitch or max(ys)<y*pitch or min(ys)>(y+1)*pitch:continue
                local=tuple((round(a/pitch-x,8),round(b/pitch-y,8)) for a,b in points)
                sheets[y*size+x].append((color,local))
    return [tile(tuple(sheet)) for sheet in sheets]

def isometries(tiles,n):
    valid=set()
    for k,(a,b,c,d) in enumerate(MATRICES):
        perm=[(floor(a*(i%n+.5)+b*(i//n+.5)),floor(c*(i%n+.5)+d*(i//n+.5))) for i in range(n*n)]
        for u,v in product(range(n),repeat=2):
            if all(t[k]==tiles[(x+u)%n+n*((y+v)%n)][0] for t,(x,y) in zip(tiles,perm)):
                valid.add((k,u,v))
    return valid

def classify(h,n):
    linear={k for k,u,v in h};rot=len([k for k in linear if k<4])
    mirrors=sorted(k for k in linear if k>=4)
    if not mirrors:return 'p'+str(rot)
    pure=set()
    for k,u,v in h:
        if k<4:continue
        a,b,c,d=MATRICES[k]
        if any((a*x+b*y,c*x+d*y)==(-x,-y) for x in (u,u-n) for y in (v,v-n)):pure.add(k)
    suffix=lambda k:('h','v','d1','d2')[k-4]
    pair=lambda k:'s' if k<6 else 'd'
    if rot==4:return 'p4m' if len(pure)==4 else 'p4g_'+pair(min(pure))
    T={(u,v) for k,u,v in h if k==0}
    k=mirrors[0]
    x,y=((1,0),(0,1),(1,1),(1,-1))[k-4]
    def step(x,y):return next(i for i in range(1,n+1) if (i*x%n,i*y%n) in T)
    centered=step(x,y)*step(-y,x)*(x*x+y*y)*len(T)>n*n
    if rot==1:return ('cm' if centered else 'pm' if pure else 'pg')+'_'+suffix(k)
    if centered:return 'cmm_'+pair(k)
    if len(pure)==1:return 'pmg_'+suffix(min(pure))
    return ('pmm' if pure else 'pgg')+'_'+pair(k)

def generated(gens,n):
    group={(0,0,0)};queue=list(group)
    for k,x,y in queue:
        a,b,c,d=MATRICES[k]
        for j,u,v in gens:
            e,f,g,h=MATRICES[j]
            i=MATRICES.index((a*e+b*g,a*f+b*h,c*e+d*g,c*f+d*h))
            s=(i,(a*u+b*v+x)%n,(c*u+d*v+y)%n)
            if s not in group:group.add(s);queue.append(s)
    return group

# Echte Linienecken und Verzweigungen bleiben auch bei einem Versatz zwischen
# Gitterknoten erhalten. Gerade Zwischenpunkte der SVG-Segmentierung entfallen.
from math import atan2, pi
from shapely.affinity import translate
SNAP=600000

@lru_cache(maxsize=None)
def rays(idx):
    result=[]
    for line in parts(registry[idx].get('line',EMPTY),'LineString'):
        pts=list(line.coords)
        for a,b in zip(pts,pts[1:]):
            if a==b:continue
            for p,q in ((a,b),(b,a)):
                angle=round(atan2(q[1]-p[1],q[0]-p[0])*180/pi,1)%360
                result.append((round(p[0]*SNAP),round(p[1]*SNAP),angle))
    return result

@lru_cache(maxsize=4096)
def additional_shifts(tile_ids,n):
    nodes=defaultdict(set);period=n*SNAP
    for i,idx in enumerate(tile_ids):
        for x,y,angle in rays(idx):
            nodes[((x+(i%n)*SNAP)%period,(y+(i//n)*SNAP)%period)].add(angle)
    corners={}
    for p,r in nodes.items():
        if len(r)==2 and abs(max(r)-min(r)-180)<0.2:continue
        corners[p]=tuple(sorted(r))
    if not corners:
        # Durchlaufende parallele Linien besitzen keine Ecken. Farbgrenzen über
        # benachbarte Kacheln vereinigen, damit hier keine künstlichen Nähte zählen.
        colors=sorted({c for idx in tile_ids for c in registry[idx] if c!='line'})
        for color in colors:
            patches=[]
            for x in range(-1,n+1):
                for y in range(-1,n+1):
                    idx=tile_ids[x%n+n*(y%n)]
                    if color in registry[idx]:patches.append(translate(registry[idx][color],x,y))
            region=union_all(patches)
            for chain in parts(region.boundary,'LineString'):
                pts=list(chain.coords)
                for j,(x,y) in enumerate(pts[:-1]):
                    if not (0<=x<n and 0<=y<n):continue
                    neighbors=(pts[j-1 if j else -2],pts[j+1])
                    angles=tuple(sorted(round(atan2(b-y,a-x)*180/pi,1)%360 for a,b in neighbors))
                    if abs(angles[1]-angles[0]-180)>0.2:
                        corners[round(x*SNAP)%period,round(y*SNAP)%period]=angles
            if corners:break
    if not corners:return None
    modes=defaultdict(list)
    for p,d in corners.items():modes[d].append(p)
    typical=min(modes,key=lambda k:len(modes[k]))
    x,y=modes[typical][0];result=[]
    for k,(a,b,c,d) in enumerate(MATRICES):
        angle0=round(atan2(c,a)*180/pi)
        sign=a*d-b*c
        shape=tuple(sorted(round((angle0+sign*angle)%360,1)%360 for angle in typical))
        for u,v in modes[shape]:
            tx=(u-a*x-b*y)%period;ty=(v-c*x-d*y)%period
            if tx%SNAP==0 and ty%SNAP==0:continue
            if all(((a*i+b*j+tx)%period,(c*i+d*j+ty)%period) in corners for i,j in corners):
                result.append((k,tx/SNAP,ty/SNAP))
    return tuple(result)

def fractional_match(tiles,n,k,tx,ty):
    # Die verschobene Kachel überdeckt höchstens vier Zielkacheln.
    for i,tile_ids in enumerate(tiles):
        a,b,c,d=MATRICES[k]
        left=round(a*(i%n+.5)+b*(i//n+.5)-.5)+tx
        top=round(c*(i%n+.5)+d*(i//n+.5)-.5)+ty
        for y in range(floor(top),floor(top+1)+1):
            for x in range(floor(left),floor(left+1)+1):
                dx,dy=left-x,top-y
                overlap=UNIT.intersection(box(dx,dy,dx+1,dy+1))
                if overlap.area<1e-10:continue
                source=registry[tile_ids[k]];target=registry[tiles[x%n+(y%n)*n][0]]
                for color in set(source)|set(target):
                    p=translate(source.get(color,EMPTY),dx,dy).intersection(overlap)
                    q=target.get(color,EMPTY).intersection(overlap)
                    if color=='line':
                        if abs(p.length-q.length)>0.002 or (p.length and q.length and p.hausdorff_distance(q)>0.0004):return False
                    elif p.symmetric_difference(q).area>0.00025:return False
    return True

@lru_cache(maxsize=256)
def continuous_direction(ids,n):
    angles={angle%180 for idx in set(ids) for x,y,angle in rays(idx)}
    for color in {c for idx in ids for c in registry[idx] if c!='line'}:
        polys=[translate(registry[idx][color],x,y)
               for x in range(-1,n+1) for y in range(-1,n+1)
               if color in registry[idx:=ids[x%n+n*(y%n)]]]
        edges=union_all(polys).boundary.intersection(box(0,0,n,n))
        for chain in parts(edges,'LineString'):
            pts=list(chain.coords)
            for (x,y),(u,v) in zip(pts,pts[1:]):
                if (x,y)!=(u,v):angles.add(round(atan2(v-y,u-x)*180/pi,1)%180)
    return list(angles)

def check(r):
    row={k:r[k] for k in ('motif','size','free','seed','variant','status')}
    if r['status']!='ok':
        if r['status'] not in {'fixed','diagonal','seam','composition','limit','partition','capacity','even','nodes'}:
            row['errors']=['Unerwarteter Compilerstatus '+str(r['status'])]
        return row
    n=r['size'];wanted=r['variant']
    req=generated([(MATRICES.index(tuple(op[:4])),*op[4:]) for op in r['ops']],n)
    errors=[]
    if classify(req,n)!=wanted:errors.append('Erzeuger ergeben '+classify(req,n))
    if r['motif'] in ('farbe','65k'):
        expected={'#1432d7','#c81e28'} if r['motif']=='farbe' else {'#000000','#ffffff'}
        exported={color for color,points in r['contribution'] if color is not None}
        if exported!=expected:errors.append('Exportfarben '+str(sorted(exported)))
    for key in ('total','contribution'):
        tiles=cells(r,key)
        group=isometries(tiles,n)
        candidate=additional_shifts(tuple(t[0] for t in tiles),n)
        if candidate is None:
            directions=continuous_direction(tuple(t[0] for t in tiles),n)
            if len(directions)>1:errors.append(key+' keine eindeutige Streifenrichtung: '+str(directions))
            else:row[key+'Continuous']=directions or ['alle Richtungen']
        extra=[s for s in candidate or () if fractional_match(tiles,n,*s)]
        if extra:
            fractional=[(k,Fraction(x).limit_denominator(SNAP),Fraction(y).limit_denominator(SNAP)) for k,x,y in extra]
            scale=lcm(*(q.denominator for _,x,y in fractional for q in (x,y)))
            full={(k,scale*x,scale*y) for k,x,y in group}|{(k,int(scale*x),int(scale*y)) for k,x,y in fractional}
            row[key]=classify(full,n*scale)
            row[key+'Fractional']=extra
        else:row[key]=classify(group,n)
        row[key+'Extra']=len(group-req)+len(extra)
        if not req<=group:errors.append(key+' verliert '+str(sorted(req-group)))
    if row['total']!=r['display']:errors.append('Anzeige '+r['display']+' statt '+row['total'])
    row['errors']=errors
    return row

if __name__=='__main__':
    data,out=map(Path,sys.argv[1:])
    rows=[]
    for f in sorted(data.glob('*.jsonl')):
        for line in f.open():rows.append(check(json.loads(line)))
        print(f.name,len(rows),flush=True)
    assert len({(r['variant'],r['motif'],r['size'],r['free'],r['seed']) for r in rows})==len(rows)==2016
    out.write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
    print(Counter(r['status'] for r in rows),sum(bool(r.get('errors')) for r in rows))
    if any(r.get('errors') for r in rows):sys.exit(1)
