import json,sys,html
from pathlib import Path
from math import *
p=Path(sys.argv[1]);g=json.loads((p/'placement.json').read_text())
s=[]
def add(x):s.append(x)
def rect(x,y,w,h,fill,stroke='none',sw=.12,r=.3):add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')
def circle(x,y,r,fill,stroke='none',sw=.1):add(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')
def line(x1,y1,x2,y2,color,width=.15):add(f'<path d="M{x1},{y1} L{x2},{y2}" fill="none" stroke="{color}" stroke-linecap="round" stroke-width="{width}"/>')
def txt(x,y,t,size=1.45,color='#22313d',anchor='start',weight='normal'):add(f'<text x="{x}" y="{y}" font-family="DejaVu Sans, sans-serif" font-size="{size}" fill="{color}" text-anchor="{anchor}" font-weight="{weight}">{html.escape(t)}</text>')
add('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 152 88" width="1520" height="880">')
rect(0,0,152,88,'#f6f8fa',r=0)
txt(5,6,'HOMEYANTRIC / WATERING CONTROLLER',2,'#315360',weight='bold');txt(5,11,'B003 R01 • compact PCB review',3.15,weight='bold')
txt(5,15,'Top component placement; exact PCB footprint locations. Component bodies are illustrative.',1.55)
for x0,mode in [(24,0),(99,1)]:
 add(f'<g transform="translate({x0} 20)">')
 rect(0,0,45,58.5,'#176247','#0e4932',.2,.1)
 for n,l,x1,y1,x2,y2,w in g['routes']:
  if mode or l==0:line(x1,y1,x2,y2,('#cbb46a' if l==0 else '#64b4d7') if mode else '#337d5e',w)
 for n,x,y in g['vias']:circle(x,y,.4,'#d2b476');circle(x,y,.2,'#143c31')
 for ref,num,x,y,sx,sy,ang,net,layer in g['pads']:
  if ref.startswith('H'):
   circle(x,y,2.7/2,'#f6f8fa','#dccda6',.25);continue
  add(f'<g transform="translate({x} {y}) rotate({-ang})">')
  rect(-sx/2,-sy/2,sx,sy, '#d8b567' if net else '#849da1',r=min(sx,sy)*.22)
  if len(layer)==2:circle(0,0,.42,'#1c302c')
  add('</g>')
 if not mode:
  for ref,d in g['footprints'].items():
   x,y,rot=d['pos'];bx,by,w,h=d['bbox']
   if ref in ('J10','J11'):
    rect(x-1.25,1.25,2.5,55.75,'#182528','#a3b8ad',.1,.18)
    for i in range(22):rect(x-.55,2.55+2.54*i-.55,1.1,1.1,'#061212','#b7c4aa',.1,.08)
    circle(x,2.55,.32,'#e2c684')
   elif ref in ('J1','J6','J7','J8','J9'):
    rect(bx+.5,by+.45,w-1,h-.9,'#ebeadb','#8a9386',.12,.25)
    # outward opening / latch indication
    edge=bx+.8 if x<20 else bx+w-.8
    line(edge,by+1.3,edge,by+h-1.3,'#919c8d',.4)
    for pd in g['pads']:
     if pd[0]==ref:
      circle(pd[2],pd[3],.48,'#ac8c4e','#6d653f',.08)
      if pd[1]=='1':circle(pd[2],pd[3],.24,'#fef2b1')
   elif ref=='J2':
    rect(bx+.5,by+.5,w-1,h-1,'#20292b')
    for pd in g['pads']:
     if pd[0]==ref:rect(pd[2]-.38,pd[3]-.38,.76,.76,'#deb35e')
   elif ref in ('J3','J4'):
    rect(bx+.5,by+.5,w-1,h-1,'#438b5c','#284f3e',.15)
    for pd in g['pads']:
     if pd[0]==ref and pd[1]:
      circle(pd[2],pd[3],1.0,'#c4cac4','#606f69',.15);line(pd[2]-.65,pd[3]+.45,pd[2]+.65,pd[3]-.45,'#65716b',.25)
   elif ref in ('H1','H2'):
    circle(x,y,3,'none','#e0ba74',.18);circle(x,y,1.35,'#f6f8fa')
   else:
    if ref=='C1':rect(x-3.65,y-2.15,7.3,4.3,'#a89e86','#e3d8ae',.12,.12);rect(x+2.55,y-2.15,.5,4.3,'#624c40',r=0)
    elif ref=='Q1':rect(x-1.95,y-2.45,3.9,4.9,'#23292e','#a3afab',.12,.18)
    elif ref=='Q2':rect(x-.7,y-1.45,1.4,2.9,'#23292e','#a3afab',.1,.1)
    elif ref=='D1':rect(x-2.3,y-1.65,4.6,3.3,'#252a2c','#a3afab',.1,.2);rect(x-1.95,y-1.65,.5,3.3,'#bfc0bb',r=0)
    else:
     add(f'<g transform="translate({x} {y}) rotate({-rot})">');rect(-1,-.625,2,1.25,'#514d47','#d1ba87',.1,.1);add('</g>')
    txt(x,y-.1,ref,.9,'#ffffff','middle','bold')
  # ghost footprint ESP32 envelope approximated from rails (no exact module dimensions)
  txt(22.5,6.9,'ESP32-S3',1.6,'#f3f4db','middle','bold')
  txt(22.5,8.9,'removable module',1.05,'#dfefe1','middle')
  txt(22.5,10.6,'25.4 mm socket spacing',1.05,'#dfefe1','middle')
  line(9.3,12,34.7,12,'#d6dec2',.12)
  for a in (9.3,34.7):line(a,11.6,a,12.4,'#d6dec2',.12)
  txt(22.5,16.2,'COMPONENTS BELOW ESP32',1.05,'#f2efce','middle')
 add('</g>')
 txt(x0+22.5,81,'Component-side view' if not mode else 'Actual track geometry (top / bottom)',1.6,'#263d45','middle','bold')
# labels to left and right of first view
for x,y,t,anchor,edge in [(21,27.8,'HX711','end',24),(21,40,'FLOW','end',24),(21,56.4,'PANEL','end',24),(72,36.6,'ENCODER','start',69),(72,47.5,'BUZZER','start',69),(72,58.2,'SERVO','start',69),(72,66.5,'5V IN','start',69),(72,74,'PUMP','start',69)]:
 txt(x,y,t,1.25,'#263d45',anchor,'bold');line(edge,y-.4,x+(1 if anchor=='end' else -1),y-.4,'#839aa0',.13)
# dimensions
line(24,83.4,69,83.4,'#515f66',.12);line(24,82.8,24,84,'#515f66');line(69,82.8,69,84,'#515f66')
txt(46.5,86,'45.0 mm',1.6,'#263d45','middle','bold')
add('<g transform="translate(12 49.25) rotate(-90)">');txt(0,0,'58.5 mm',1.6,'#263d45','middle','bold');add('</g>')
line(14.5,20,14.5,78.5,'#515f66');line(14,20,15,20,'#515f66');line(14,78.5,15,78.5,'#515f66')
line(110,84,113,84,'#b88d35',.4);txt(114,84.5,'Front',1.25);line(126,84,129,84,'#4695b9',.4);txt(130,84.5,'Back',1.25)
add('</svg>')
(p/'PCB_Preview.svg').write_text(''.join(s))
