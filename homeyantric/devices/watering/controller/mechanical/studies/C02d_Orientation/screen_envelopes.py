"""Reproduce core C02d orientation envelope calculations; requires shapely.
All coordinates mm. Negative gap output means overlap AREA (mm^2), not distance.
Reference C02c source ffc015739adcc65d869ea839656d2f6d19d3b27c.
"""
import math
from shapely.geometry import Point, box, LineString
from shapely.affinity import rotate
from shapely.ops import unary_union
def disk(x,y,r): return Point(x,y).buffer(r,quad_segs=128)
def gap(a,b):
    area=a.intersection(b).area
    return -area if area>1e-8 else a.distance(b)
pump=disk(44,0,16.6)
pad=disk(5,24,5)
body=unary_union([box(-10,-10,30,10),box(-17.5,-10,-10,10),box(30,-10,37.5,10)])
old=unary_union([box(-29,-10,-18,10),box(31,-5,38,5)]+[disk(34.75,y,4.5) for y in [-5,5]])
posts=unary_union([disk(x,y,4.5) for x in [-14.75,34.75] for y in [-5,5]]).difference(disk(0,0,13))
def rot(s,a): return rotate(s,a,origin=(0,0))
print("encoder,servo,x,y,pad_axle,neck_pcb,pump_body,pump_old_posts,pump_compact_posts,posts_gear_service,posts_pcb_service,posts_carrier_service,gear_outer_y")
for ea in [105,102,101,100,99,98,97,95,90]:
    x,y=23*math.cos(math.radians(ea)),23*math.sin(math.radians(ea))
    line=LineString([(x,y),(x,y+4)])
    pcb=box(x-11.5,y-11.5,x+11.5,y+11.5)
    pcb_sweep=box(x-11.5,y-11.5,x+11.5,y+15.5)
    carrier_sweep=box(x-18.8,y-7.5,x+18.8,y+15)
    for sa in [0,42,90,180,270]:
        q=rot(posts,sa)
        row=[ea,sa,x,y,gap(pad,line.buffer(2.6,quad_segs=128)),gap(disk(0,0,9.5),pcb),gap(pump,rot(body,sa)),gap(pump,rot(old,sa)),gap(pump,q),gap(q,line.buffer(12.5,quad_segs=128)),gap(q,pcb_sweep),gap(q,carrier_sweep),y+12.5]
        print(",".join(str(round(v,6)) for v in row))
