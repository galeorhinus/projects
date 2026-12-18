#!/usr/bin/env python3
"""Focused HX711 wiring overlay for unchanged paired-pad Stage 1 (L001 R01).

Run from any directory:
  python generate_stage1_hx711.py [output.svg] [path/to/Watering_Protoboard_E006.py]
Reads canonical original E006 layout; checks original net and selected subset.
"""
import importlib.util, sys, html
from pathlib import Path

here = Path(__file__).resolve().parent
source = Path(sys.argv[2]) if len(sys.argv) > 2 else here.parent.parent/'Watering_Protoboard_E006.py'
if not source.exists(): source = here/'Watering_Protoboard_E006.py'
spec = importlib.util.spec_from_file_location('base',source)
L = importlib.util.module_from_spec(spec); spec.loader.exec_module(L)
L.check()                       # validate original complete proposed net graph
j1 = L.PARTS['J1']
assert j1 == [(6,4,'GND','GND'),(6,5,'VCC','3V3'),(6,6,'DT','IO5'),(6,7,'SCK','IO6')]
# All coordinates use original full-stock columns and antenna-end row numbering,
# even for the mirrored solder-side view.
additions = [
    ((15,4),(7,4),'GND','wire'),
    ((8,5),(7,5),'3V3','bridge'),
    ((9,6),(7,6),'IO5','wire'),
    ((9,7),(7,7),'IO6','wire'),
]
rail = [
    ((9,2),(8,2),'3V3','bridge'),
    ((10,23),(11,23),'GND','bridge'),
    ((12,23),(13,23),'GND','bridge'),
    ((14,23),(15,23),'GND','bridge'),
]
for a,b,net,typ in additions+rail:
    if typ=='wire':
        assert (a,b,net) in L.WIRES or (b,a,net) in L.WIRES, (a,b,net)
    else: assert (a,b) in L.BRIDGES or (b,a) in L.BRIDGES, (a,b,net)
# Check direct paths for four nets independently using original copper model.
parent={}
def root(x):
    parent.setdefault(x,x)
    if parent[x]!=x: parent[x]=root(parent[x])
    return parent[x]
for a,b,net,typ in additions+rail:
    parent[root(L.pad_of(*a))]=root(L.pad_of(*b))
sources=[(10,23),(10,2),(10,6),(10,7)]
groups=[]
for (c,r,lab,net),src in zip(j1,sources):
    assert root(L.pad_of(c,r))==root(L.pad_of(*src)), (lab,c,r,src)
    groups.append(root(L.pad_of(c,r)))
assert len(set(groups))==4
print('PASS: unchanged E006 full check; four HX711 nets reach expected ESP32 pins; four roots distinct.')
# Render from actual board coordinates.
W,H=1390,1110
out=[]
def add(s):out.append(s)
def rect(x,y,w,h,fill,stroke='none',sw=1,rx=0,extra=''):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>')
def circ(x,y,r,fill,stroke='none',sw=1):add(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')
def line(x,y,X,Y,col,sw=1,extra=''):add(f'<line x1="{x}" y1="{y}" x2="{X}" y2="{Y}" stroke="{col}" stroke-width="{sw}" stroke-linecap="round" {extra}/>')
def txt(x,y,s,size=15,fill='#23374a',weight='400',anchor='start',extra=''):
    add(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" {extra}>{html.escape(str(s))}</text>')
colors={'GND':'#28313a','3V3':'#d54743','IO5':'#16885b','IO6':'#416dbd'}
P=24
# Board panels, left component side; right mirror.
rect(0,0,W,H,'#f6f8fa')
txt(40,45,'Stage 1 protoboard + HX711',32,'#142f47','700')
txt(40,75,'L001 R01 / B001 paired-pad stock • 48.3 × 70 mm nominal cut • C001 R01 unchanged',17,'#4e6575')
txt(40,98,'Component positions unchanged. Highlighted wiring only; other connections remain as in E006.',15,'#62788b')
for idx,mirror in enumerate([False,True]):
    px=40+idx*665
    rect(px,120,645,763,'#ffffff','#d4dfe7',1,12)
    txt(px+24,155,'COMPONENT SIDE' if not mirror else 'SOLDER SIDE · MIRRORED',19,'#19364e','700')
    txt(px+24,179,'Antenna up / USB down' if not mirror else 'Flip left-to-right; keep antenna end up',14,'#526d83')
    x0=px+107;y0=250
    def x(c):return x0+((24-c) if mirror else c-6)*P
    def y(r):return y0+(r-1)*P
    def xy(pt):return x(pt[0]),y(pt[1])
    XMIN=x0-P/2; XMAX=x0+18*P+P/2
    rect(XMIN,y0-2.3*P,XMAX-XMIN,27.1*P,'#e7eff1','#899fae',1.5,3)
    # Column labels retained; row numbering unchanged on mirrored view
    for c in range(6,25):txt(x(c),y0-31,c,11,'#657987','600','middle')
    for r in range(1,25):
        txt(XMIN-8,y(r)+4,r,10,'#657987','500','end')
    for c in range(6,25):
        k=L.KIND[c]
        if k=='B':
            col={8:'#d54743',15:'#28313a',22:'#a06d88'}[c]
            rect(x(c)-7,y(1)-8,14,y(24)-y(1)+16,'#e3c99f',col,1.3,6)
        if k=='a':
            for r in range(1,25):
                xx=min(x(c),x(c+1))
                rect(xx-8,y(r)-8,P+16,16,'#edddbc','#c4b38e',.6,8)
        for r in range(1,25):circ(x(c),y(r),3.7,'#f7f8f2','#9ba7a7',.7)
    # mark against row/col coordinate model even where connector body crosses pad
    for c in (10,20):
        rect(x(c)-7,y(2)-9,14,y(23)-y(2)+18,'#536572' if not mirror else '#b4bfca','#526575',1,5, 'opacity="0.68"')
        for r in range(2,24):circ(x(c),y(r),3.8,'#e8bd70','#6c633b',.7)
    # ESP32 ghost outline and USB end
    bx=min(x(10),x(20))-11
    rect(bx,y(2)-13,10*P+22,y(23)-y(2)+26,'#8db5ac','#4e8379',1.5,4,'fill-opacity=".11" stroke-dasharray="6 5"')
    rect(min(x(11.5),x(18.5)),y(2)-49,7*P,33,'#9fbab2','#6e938b',1,3,'fill-opacity=".28"')
    txt(x(15),y(2)-31,'ANTENNA',11,'#53766f','600','middle')
    for c in (12.5,17.5):rect(x(c)-14,y(23)+3,28,17,'#c5cfd4','#788a98',.8,2)
    txt(x(15),y(23)+36,'USB ↓',12,'#526d83','600','middle')
    # context: untouched components and connectors, not wired in highlight
    for ref,pins in L.PARTS.items():
        if ref=='J1':continue
        xs=[x(c) for c,r,lab,n in pins];ys=[y(r) for c,r,lab,n in pins]
        if ref.startswith('J'):
            rect(min(xs)-8,min(ys)-9,16,max(ys)-min(ys)+18,'#c7d0d8','#8a9da9',.9,3)
            for xx,yy in zip(xs,ys):circ(xx,yy,3.1,'#8698a7')
            s=-1 if xs[0]<x(15) else 1
            txt(xs[0]+s*(37 if s<0 else 17),(min(ys)+max(ys))/2+5,ref,12,'#798e9d','600','end' if s<0 else 'start')
        elif not mirror:
            line(xs[0],ys[0],xs[-1],ys[-1],'#93a5ae',5,'opacity=".6"')
            txt(sum(xs)/len(xs)+10,sum(ys)/len(ys),ref,10,'#7f929f','600')
    # J1 silhouette and four labels (on left when front, right when back)
    cx=x(6); s=-1 if not mirror else 1
    rect(cx-10,y(4)-12,20,y(7)-y(4)+24,'#fcfaf1','#365b73',1.8,4)
    for k,(c,r,lab,n) in enumerate(j1,1):
        circ(x(c),y(r),5.2,colors[n],'#fff',1)
        txt(cx+s*(37 if s<0 else 17),y(r)+5,f'{k} {lab}',12,colors[n],'700','end' if s<0 else 'start')
    txt(cx+s*(37 if s<0 else 17),y(4)-18,'J1 HX711',13,'#19364e','700','end' if s<0 else 'start')
    # Highlight exactly ESP pins that serve HX711, plus rail source
    for c,r,t,n in [(10,2,'3V3','3V3'),(10,6,'GPIO5','IO5'),(10,7,'GPIO6','IO6'),(10,23,'GND','GND')]:
        xx,yy=x(c),y(r)
        circ(xx,yy,6,colors[n],'#fff',1.2)
        side=1 if not mirror else -1
        txt(xx+side*14,yy-10 if r==23 and mirror else yy+4,t,12,colors[n],'700','start' if side>0 else 'end')
    for c,t,n in [(8,'3.3 V','3V3'),(15,'GND','GND'),(22,'5 V','')]:
        txt(x(c),y(24)+35,t,12,colors.get(n,'#93677c'),'700','middle')
    if mirror:
        # Copper pairs are visible; endpoints use free companion holes, never socket solder lug.
        # Existing rail source/ground links: hollow ends and wider muted stroke.
        for a,b,n,typ in rail:
            xx,yy=xy(a);XX,YY=xy(b);line(xx,yy,XX,YY,'#f9f9f9',9);line(xx,yy,XX,YY,colors[n],5,'opacity=".55"')
            circ(xx,yy,3.2,'#fff',colors[n],1);circ(XX,YY,3.2,'#fff',colors[n],1)
        for k,(a,b,n,typ) in enumerate(additions,1):
            xx,yy=xy(a);XX,YY=xy(b)
            line(xx,yy,XX,YY,'#fff',10)
            line(xx,yy,XX,YY,colors[n],5.5,'stroke-dasharray="10 5"' if typ=='wire' else '')
            circ(xx,yy,5.4,colors[n],'#fff',1.2);circ(XX,YY,5.4,colors[n],'#fff',1.2)
        txt(x(15),y(4)-12,'ground jumper',11,'#28313a','600','middle')
    else:
        # indicate outward latch orientation without claiming actual connector outline.
        xx=x(6)-12
        line(xx,y(4)+6,xx,y(7)-6,'#d54743',2)
        txt(px+12,y(7)+18,'notch out',10,'#a63c38','600','start')
    txt(px+24,855,'Other connectors are shown in grey for orientation.' if not mirror else 'Dashed = insulated wire  •  solid = solder bridge',13,'#597182')
# Wiring table and instructions
txt(40,918,'ADD THESE FOUR CONNECTIONS ON THE UNDERSIDE',17,'#19364e','700')
rows=[
('1  GND','(15,4) → (7,4)','Insulated jumper','GND bus'),
('2  3V3','(8,5) ↔ (7,5)','Short solder bridge','3.3 V bus'),
('3  DT','(9,6) → (7,6)','Insulated jumper','GPIO5'),
('4  SCK','(9,7) → (7,7)','Insulated jumper','GPIO6')]
for i,(lab,ends,kind,dest) in enumerate(rows):
    yy=935+i*29
    rect(40,yy,1300,27,'#fff' if i%2==0 else '#eef2f5')
    n=['GND','3V3','IO5','IO6'][i]
    circ(58,yy+13,5,colors[n]);txt(74,yy+18,lab,14,colors[n],'700')
    txt(240,yy+18,ends,14,'#23374a','600');txt(480,yy+18,kind,14);txt(745,yy+18,dest,14)
txt(40,1071,'Coordinates = original full-stock (column, row). Rail ties at row 2 (3V3) and row 23 (GND) must already be installed.',14,'#425b6d','600')
txt(40,1094,'Before power: verify pad continuity and no shorts; HX711 uses 3.3 V, not 5 V. No physical build validation.',13,'#a34842','600')
output=Path(sys.argv[1]) if len(sys.argv)>1 else here/'Stage1_HX711.svg'
output.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="DejaVu Sans,Arial,sans-serif">\n'+'\n'.join(out)+'\n</svg>\n')
