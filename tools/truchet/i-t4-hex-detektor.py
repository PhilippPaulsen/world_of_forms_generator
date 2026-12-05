"""Unabhängige Vektorprüfung der vom Browser exportierten Hex-Perioden (Shapely 2)."""
import gzip
import json
import math
import sys
import numpy as np
from collections import defaultdict
from functools import lru_cache
from itertools import permutations, product
from pathlib import Path
from shapely import Polygon, LineString, GeometryCollection, union_all
from shapely.affinity import affine_transform

P = ((0,0),(1,0),(0,1))
TRI = Polygon(P)
EMPTY = GeometryCollection()
DIRS = ('a0','b30','a60','b90','a120','b150')
I=(1,0,0,1)
def mul(m,p):
    a,b,c,d=m;x,y=p
    return (a*x+b*y,c*x+d*y)
def add(a,b):return (a[0]+b[0],a[1]+b[1])
def sub(a,b):return (a[0]-b[0],a[1]-b[1])
def scale(p,k):return (p[0]*k,p[1]*k)
def mat(p,q):return (p[0],q[0],p[1],q[1])
def compose(a,b):return mat(mul(a,(b[0],b[2])),mul(a,(b[1],b[3])))
def from_verts(pts):return (*mat(sub(pts[1],pts[0]),sub(pts[2],pts[0])),*pts[0])
LOCAL = [from_verts(p) for p in permutations(P)]
ROT=[I]
for _ in range(5):ROT.append(compose((0,-1,1,1),ROT[-1]))
D6=[m for r in ROT for m in (r,compose(r,(1,1,0,-1)))]
def parts(g,kind):
    if g.is_empty:return []
    if g.geom_type==kind:return [g]
    return [p for h in getattr(g,'geoms',[]) for p in parts(h,kind)]
@lru_cache(maxsize=65536)
def snap(v):
    # Der SVG-Export rundet auf 0,01 Canvas-Pixel. Einfachste rationale
    # Koordinate innerhalb dieses Fehlers; außerhalb bleibt die Messkoordinate.
    k=math.floor(v);x=v-k
    for d in range(1,151):
        a=round(d*x)/d
        if abs(a-x)<.000114:return round(k+a,9)
    return v
@lru_cache(maxsize=131072)
def clipped(col,pts):
    if col is None:return LineString(pts).intersection(TRI)
    g=Polygon(pts)
    return (g if g.is_valid else g.buffer(0)).intersection(TRI)
@lru_cache(maxsize=8192)
def linear_parts(g):
    seg=np.asarray([(p,q) for l in parts(g,'LineString') for p,q in zip(l.coords,list(l.coords)[1:])])
    return seg[:,0,:],seg[:,1,:]

def covers_lines(source,target):
    starts,ends=linear_parts(target)
    for p,q in zip(*linear_parts(source)):
        delta=q-p;length=np.hypot(*delta)
        if length<.0004:continue
        axis=delta/length;normal=np.array([-axis[1],axis[0]])
        hit=(np.abs((starts-p)@normal)<.0004)&(np.abs((ends-p)@normal)<.0004)
        l=(starts[hit]-p)@axis;r=(ends[hit]-p)@axis;end=0
        for a,b in sorted(zip(np.minimum(l,r),np.maximum(l,r))):
            if a>end+.00045:break
            end=max(b,end)
        if end<length-.00045:return False
    return True
def equal(p,q,col):
    if col=='line':
        return covers_lines(p,q) and covers_lines(q,p)
    return p.symmetric_difference(q).area<.00023
registry=[]
buckets=defaultdict(list)
def symbol(regions):
    labels=tuple(sorted(regions))
    for idx in buckets[labels]:
        if all(equal(regions[c],registry[idx][c],c) for c in labels):return idx
    idx=len(registry);buckets[labels].append(idx);registry.append(regions);return idx
@lru_cache(maxsize=32000)
def local_symbols(items):
    lines=[];paint=[]
    for col,pts in items:
        g=clipped(col,pts)
        if col is None:lines.extend(l for l in parts(g,'LineString') if l.length>.00022)
        elif g.area>1e-8:paint.append((col,g))
    regions={}
    if lines:regions['line']=union_all(lines)
    covered=EMPTY
    for c,g in reversed(paint):
        vis=g.difference(covered)
        if c!='#ffffff' and vis.area>1e-7:regions[c]=vis.union(regions.get(c,EMPTY))
        covered=covered.union(g)
    return tuple(symbol({c:affine_transform(g,t) for c,g in regions.items()}) for t in LOCAL)
def sites(n):
    for x,y,s in product(range(-n,n+1),range(-n,n+1),(1,-1)):
        a,b=x+s/3,y+s/3
        if max(abs(a),abs(b),abs(a+b))<n:yield x,y,s
def read_tiles(items,r):
    n=r['n'];(ax,ay),(bx,by)=r['basis'];cx,cy=r['C'];det=ax*by-ay*bx
    def uv(pt):
        x,y=pt[0]-cx,pt[1]-cy
        return (snap(round((x*by-y*bx)/det,7)),snap(round((ax*y-ay*x)/det,7)))
    raw={site:[] for site in sites(n)}
    for col,points in items:
        p=tuple(map(uv,points));xs,ys=zip(*p)
        for x,y in product(range(max(-n,math.ceil(min(xs))-1),min(n,math.floor(max(xs))+1)+1),
                           range(max(-n,math.ceil(min(ys))-1),min(n,math.floor(max(ys))+1)+1)):
            for s in (1,-1):
                slot=(x,y,s)
                if slot not in raw:continue
                q=tuple((round(s*(u-x),9),round(s*(v-y),9)) for u,v in p)
                if max(v[0] for v in q)<0 or max(v[1] for v in q)<0 or min(sum(v) for v in q)>1:continue
                raw[slot].append((col,q))
    return {slot:local_symbols(tuple(values)) for slot,values in raw.items()}
def fold(p,n):
    x,y=p
    a=math.floor((2*x+y)/(3*n)+1e-9);b=math.floor((y-x)/(3*n)+1e-9)
    return (round(x-n*(a-b),7),round(y-n*(a+2*b),7))
def direction_type(found,n):
    by=defaultdict(list)
    for k,t in found:by[k].append(t)
    degrees=sum(k%2==0 for k in by)
    mirrors=sorted(k//2 for k in by if k%2)
    if not mirrors:return 'p'+str(degrees)
    if degrees==6:return 'p6m'
    def pure(k,t):
        m=D6[k]
        # Eine reine Spiegelung besitzt im euklidischen Bild einen Fixpunkt.
        return any(max(map(abs,add(v,mul(m,v))))<.0004 for v in
                   (add(t,(n*(i-j),n*(i+2*j)))for i,j in product(range(-4,5),repeat=2)))
    if degrees==3:
        for t in by[4]:
            for i,j in product(range(3),repeat=2):
                u,v=add(t,(n*(i-j),n*(i+2*j)))
                z=((u-v)/3,(u+2*v)/3)
                if not any(fold(sub(add(mul(D6[k],z),v),z),n)==(0,0) for k,v in found if k%2):
                    return 'p31m_'+'AB'[mirrors[0]%2]
        return 'p3m1_'+'AB'[mirrors[0]%2]
    k=2*mirrors[0]+1;m=D6[k]
    T=set(by[0]);rect=True
    for p in [*T,(n,n),(-n,2*n)]:
        proj=scale(add(p,mul(m,p)),.5)
        if fold(proj,n) not in T:rect=False
    real=[j for j in mirrors if any(pure(2*j+1,t)for t in by[2*j+1])]
    if degrees==1:g='cm' if not rect else 'pm' if real else 'pg'
    else:g='cmm' if not rect else ('pgg','pmg','pmm')[len(real)]
    return g+'_'+DIRS[(real if g=='pmg' else mirrors)[0]]
@lru_cache(maxsize=8)
def moves(n):
    cells=list(sites(n));centres={fold((3*x+s,3*y+s),3*n):(x,y,s) for x,y,s in cells}
    ts=sorted({fold((x,y),n) for x,y,_ in cells}|{(0,0)})
    assert len(ts)==3*n*n
    result=[]
    for k,m in enumerate(D6):
        for t in ts:
            targets=[]
            for x,y,s in cells:
                p=add(mul(m,(3*x+s,3*y+s)),scale(t,3));v=centres[fold(p,3*n)]
                u,w,h=v
                delta=scale(sub((3*u+h,3*w+h),p),1/3)
                verts=[scale(sub(add(add(mul(m,(x+s*a,y+s*b)),t),delta),(u,w)),h)for a,b in P]
                targets.append((v,LOCAL.index(from_verts(verts))))
            result.append((k,t,targets))
    return result
@lru_cache(maxsize=16384)
def line_rays(idx):
    result=[]
    for l in parts(registry[idx].get('line',EMPTY),'LineString'):
        for p,q in zip(l.coords,list(l.coords)[1:]):
            if math.dist(p,q)<.0002:continue
            for a,b in ((p,q),(q,p)):
                u,v=sub(b,a)
                ang=math.degrees(math.atan2(v*math.sqrt(3)/2,u+v/2))
                result.append((a,round(ang*10)%3600))
    return result

def extra_lifts(tiles,n):
    # Echte Enden, Knicke und Verzweigungen bleiben auch bei gebrochenen
    # Translationen erhalten. Gerade Zwischenpunkte der SVG-Segmentierung entfallen.
    stars=defaultdict(set)
    for (x,y,s),syms in tiles.items():
        for pt,angle in line_rays(syms[0]):
            pos=fold(add((x,y),scale(pt,s)),n)
            stars[tuple(round(v,5) for v in pos)].add((angle+(1800 if s<0 else 0))%3600)
    corners={p:tuple(sorted(a)) for p,a in stars.items() if not(len(a)==2 and max(a)-min(a)==1800)}
    if not corners:return None
    shapes=defaultdict(list)
    for p,rays in corners.items():shapes[rays].append(p)
    rare=min(shapes,key=lambda k:len(shapes[k]))
    first=shapes[rare][0]
    def match(a,b):
        dx,dy=sub(a,b)
        return abs(dx)<.0004 and abs(dy)<.0004
    buckets=defaultdict(list)
    def cell(p):return tuple(math.floor(a*1000) for a in p)
    for pt,signature in corners.items():buckets[signature,cell(pt)].append(pt)
    def present(pos,signature):
        x,y=cell(pos)
        return any(match(pos,q) for i in range(x-1,x+2) for j in range(y-1,y+2)
                   for q in buckets.get((signature,(i,j)),()))
    answer=[]
    for k,m in enumerate(D6):
        angle=600*(k//2);sgn=-1 if k%2 else 1
        rotated=tuple(sorted((angle+sgn*t)%3600 for t in rare))
        for dest in shapes.get(rotated,[]):
            t=fold(sub(dest,mul(m,first)),n)
            if all(abs(a-round(a))<.00035 for a in t):continue
            if all(present(fold(add(mul(m,p),t),n),tuple(sorted((angle+sgn*a)%3600 for a in rays)))
                   for p,rays in corners.items()):
                answer.append((k,t))
    return answer

def fractional(tiles,n,k,t):
    # Überlappungen der transformierten Quelldreiecke mit sämtlichen
    # betroffenen Zieldreiecken über den Periodenrand hinweg vergleichen.
    m=D6[k];idx={fold((3*x+s,3*y+s),3*n):(x,y,s) for x,y,s in tiles}
    for (x,y,s),ids in tiles.items():
        a=add(mul(m,(x,y)),t);verts=[add(a,mul(m,scale(p,s)))for p in P]
        bx,by=zip(*verts)
        for u,v,h in product(range(math.floor(min(bx))-1,math.ceil(max(bx))+2),
                             range(math.floor(min(by))-1,math.ceil(max(by))+2),(1,-1)):
            key=idx[fold((3*u+h,3*v+h),3*n)]
            trans=(*[z*s*h for z in m],*scale(sub(a,(u,v)),h))
            overlap=affine_transform(TRI,trans).intersection(TRI)
            if overlap.area<.000005:continue
            src=registry[ids[0]];dst=registry[tiles[key][0]]
            for c in set(src)|set(dst):
                old=affine_transform(src.get(c,EMPTY),trans).intersection(overlap)
                new=dst.get(c,EMPTY).intersection(overlap)
                if c=='line':
                    # Maßnull-Kontakte einer benachbarten Platzkante auslassen.
                    interior=overlap.buffer(-.0003)
                    old=old.intersection(interior);new=new.intersection(interior)
                    if old.difference(new.buffer(.0005)).length>.001 or new.difference(old.buffer(.0005)).length>.001:return False
                elif old.symmetric_difference(new).area>.00025:return False
    return True

def analyze(items,r):
    n=r['n'];tiles=read_tiles(items,r);ss=list(sites(n));ops=[]
    for k,t,targets in moves(n):
        if all(tiles[p][i]==tiles[q][0] for p,(q,i) in zip(ss,targets)):ops.append((k,t))
    assert (0,(0,0)) in ops
    extras=extra_lifts(tiles,n)
    if extras is None:
        raise ValueError('Keine diskreten Linienmerkmale im SVG; Flächen-/Streifenprüfung erforderlich')
    ops.extend((k,t) for k,t in extras if fractional(tiles,n,k,t))
    return {'group':direction_type(ops,n),'ops':ops}
def main():
    directory,output=map(Path,sys.argv[1:3])
    data=json.loads(output.read_text()) if output.exists() else {}
    for filename in sorted(directory.glob('*.jsonl')):
        for line in filename.read_text().splitlines():
            r=json.loads(line)
            if r['status']!='ok':continue
            for key in ('total','contribution'):
                h=r[key];identity=f"{r['n']}:{h}"
                if identity in data:continue
                items=json.loads(gzip.decompress((directory/'svg'/(h+'.gz')).read_bytes()))
                data[identity]=analyze(items,r)
                if len(data)%20==0:output.write_text(json.dumps(data,separators=(',',':')))
        output.write_text(json.dumps(data,separators=(',',':')))
        print(filename.name,len(data),flush=True)
if __name__=='__main__':main()
