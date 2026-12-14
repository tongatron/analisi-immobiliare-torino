"""Genera zone.js e civici.js dai dati aperti della Città di Torino (CC BY 4.0).

Uso: python3 prepare-geo.py CARTELLA
CARTELLA contiene zone_statistiche_geo.shp/.dbf e civici.csv.
Coordinate in metri dal centro dell'atlante (7.678, 45.068), y verso sud.
"""
import collections
import csv
import json
import re
import sys
from pathlib import Path

import math
import struct


def dbf(p,enc="latin-1"):
    b=open(p,"rb").read(); n,h,r=struct.unpack("<IHH",b[4:12]); F=[];o=32
    while b[o]!=13: F.append((b[o:o+11].split(b"\0")[0].decode(),b[o+16]));o+=32
    out=[]
    for i in range(n):
        q=h+i*r+1;d={}
        for k,l in F: d[k]=b[q:q+l].decode(enc).strip();q+=l
        out.append(d)
    return out
def shp(p):
    b=open(p,"rb").read();o=100;out=[]
    while o<len(b):
        l=struct.unpack(">I",b[o+4:o+8])[0]*2;c=b[o+8:o+8+l];o+=8+l
        t=struct.unpack("<I",c[:4])[0]
        if t==0: out.append([]);continue
        np_,n=struct.unpack("<II",c[36:44]);ps=list(struct.unpack("<%dI"%np_,c[44:44+4*np_]))+[n]
        s=44+4*np_;pts=[struct.unpack("<dd",c[s+16*i:s+16*i+16]) for i in range(n)]
        out.append([pts[ps[i]:ps[i+1]] for i in range(np_)])
    return out
# EPSG:3003 -> geodetiche Roma40 -> WGS84 (parametri EPSG 1660)
def inv(E,N,a=6378388.0,f=1/297,k=.9996,l0=math.radians(9)):
    e2=f*(2-f);ep=e2/(1-e2);M=N/k;mu=M/(a*(1-e2/4-3*e2**2/64-5*e2**3/256));e1=(1-math.sqrt(1-e2))/(1+math.sqrt(1-e2))
    p=mu+(3*e1/2-27*e1**3/32)*math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*math.sin(4*mu)+(151*e1**3/96)*math.sin(6*mu)+1097*e1**4/512*math.sin(8*mu)
    s,c,t=math.sin(p),math.cos(p),math.tan(p);C=ep*c*c;T=t*t;n=a/math.sqrt(1-e2*s*s);R=a*(1-e2)/(1-e2*s*s)**1.5;d=(E-1500000)/(n*k)
    la=p-n*t/R*(d*d/2-(5+3*T+10*C-4*C*C-9*ep)*d**4/24+(61+90*T+298*C+45*T*T-252*ep-3*C*C)*d**6/720)
    lo=l0+(d-(1+2*T+C)*d**3/6+(5-2*C+28*T-3*C*C+8*ep+24*T*T)*d**5/120)/c
    return lo,la
def wgs(E,N):
    lo,la=inv(E,N);a=6378388.0;f=1/297;e2=f*(2-f);n=a/math.sqrt(1-e2*math.sin(la)**2)
    X=n*math.cos(la)*math.cos(lo);Y=n*math.cos(la)*math.sin(lo);Z=n*(1-e2)*math.sin(la)
    q=math.pi/648000;rx,ry,rz=.971*q,-2.917*q,.714*q;m=1-11.68e-6
    x=-104.1+m*(X-rz*Y+ry*Z);y=-49.1+m*(rz*X+Y-rx*Z);z=-9.9+m*(-ry*X+rx*Y+Z)
    a=6378137.0;f=1/298.257223563;e2=f*(2-f);p=math.hypot(x,y);la=math.atan2(z,p*(1-e2))
    for _ in range(5): n=a/math.sqrt(1-e2*math.sin(la)**2);la=math.atan2(z+e2*n*math.sin(la),p)
    return math.degrees(math.atan2(y,x)),math.degrees(la)
def inside(x,y,rings):
    r=False
    for g in rings:
        for (a,b),(c,d) in zip(g,g[1:]):
            if (b>y)!=(d>y) and x<(c-a)*(y-b)/(d-b)+a: r=not r
    return r


# Attribuzione nostra, approssimata: il portale non pubblica i confini delle macrozone.
# Indici di DATA.rows -> codici delle zone statistiche.
MACRO = {
    0: "01 02 03 04 05 06 07 08",
    1: "10 18 26 27 28",
    2: "13 15 69 70 75 85 87",
    3: "73 80 81 82 83 84 86 88",
    4: "17 17bis 31 32 33 34 35",
    5: "56 57 58 61",
    6: "11 21 22 36 40",
    7: "12 23 24",
    8: "46 66 67 76 77 78 79",
    9: "42 43 44",
    10: "45 47 48 49 65",
    11: "30 50 51 52 63 64",
    12: "53 54 55 59 62",
    13: "16 25 29",
    14: "14 71 72 74",
    15: "60 89 90 91 92",
    16: "09 09bis 19 20",
    # Il portale le unisce ad Aurora: le teniamo separate, con lo stesso prezzo.
    17: "37 38 39 41 68",
}


def plane(lon, lat):
    return (lon - 7.678) * 78600, (45.068 - lat) * 111120


def main(folder):
    macro = {code: m for m, codes in MACRO.items() for code in codes.split()}
    names = dbf(folder / "zone_statistiche_geo.dbf", "cp1252")
    shapes = shp(folder / "zone_statistiche_geo.shp")
    assert sorted(macro) == sorted(d["ZONASTAT"] for d in names)
    zones = []
    for d, rings in zip(names, shapes):
        out = []
        for ring in rings:
            # Griglia di 5 m: i vertici condivisi restano condivisi.
            pts = []
            for p in ring:
                x, y = plane(*wgs(*p))
                q = (round(x / 5) * 5, round(y / 5) * 5)
                if not pts or pts[-1] != q:
                    pts.append(q)
            if len(pts) > 3:
                out.append([v for p in pts for v in p])
        zones.append({"c": d["ZONASTAT"], "n": d["DENOM"], "m": macro[d["ZONASTAT"]], "r": out})
    zones.sort(key=lambda z: z["c"])
    Path("zone.js").write_text(
        "// Zone statistiche, Città di Torino, CC BY 4.0. Generato da prepare-geo.py.\nconst ZONE="
        + json.dumps(zones, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")

    streets = collections.defaultdict(lambda: collections.defaultdict(list))
    with open(folder / "civici.csv", encoding="latin-1", newline="") as f:
        for r in csv.DictReader(f, delimiter=";"):
            m = re.match(r"(\d+)( bis| ter)?(.*)", r["CIVICO"])
            if not m:
                continue
            lon, lat = (float(r[k].replace(",", ".")) for k in ("COORDINATA_X", "COORDINATA_Y"))
            streets[r["VIA"]][m[1] + {None: "", " bis": "b", " ter": "t"}[m[2]]].append((bool(m[3]), *plane(lon, lat)))
    lines = []
    for street, numbers in sorted(streets.items()):
        parts = []
        for n, pts in numbers.items():
            best = [p for p in pts if not p[0]] or pts
            parts.append(f"{n},{round(sum(p[1] for p in best) / len(best))},{round(sum(p[2] for p in best) / len(best))}")
        lines.append(json.dumps(street, ensure_ascii=False) + ":" + json.dumps(";".join(parts)))
    Path("civici.js").write_text(
        "// Numerazione civica 2020, Città di Torino, CC BY 4.0. Generato da prepare-geo.py.\nconst CIVICI={\n"
        + ",\n".join(lines) + "\n};\n", encoding="utf-8")


main(Path(sys.argv[1]))
