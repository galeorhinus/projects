"""Stage 1 wiring guide exports for L001 R01, paired-pad E006. Python 3, ReportLab, PyMuPDF.
Usage: python3 generate_stage1_guides.py [E006.py] [netlist.json] [output_directory]
Needs Open Sans TrueType fonts in /usr/share/fonts/truetype/open-sans/ or OPEN_SANS_DIR.
"""
from pathlib import Path
import sys,json,os,importlib.util,collections,io
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import fitz
D=Path(__file__).resolve().parent
def arg(i,p):return Path(sys.argv[i]) if len(sys.argv)>i else D/p
spec=importlib.util.spec_from_file_location('layout',arg(1,'../../Watering_Protoboard_E006.py'))
L=importlib.util.module_from_spec(spec);spec.loader.exec_module(L)
netlist=json.loads(arg(2,'../../circuits/C001_R01/netlist.json').read_text())['components']
out=arg(3,'stage1_exports');out.mkdir(parents=True,exist_ok=True)
L.check()
# Numbers follow the one-based WIRE and BRIDGE indices in E006 v7.
ids=['J3','J1','J2','J4','J6']
title={'J1':'HX711 scale','J2':'Selector servo','J3':'5 V power','J4':'Pump switch','J6':'AS5600 encoder'}
files={'J1':'J1_HX711_Scale','J2':'J2_Servo','J3':'J3_Power','J4':'J4_Pump','J6':'J6_Encoder'}
forms={'J1':'4-pin JST-XH','J2':'3-pin header','J3':'2-pin screw terminal','J4':'2-pin screw terminal','J6':'4-pin JST-XH'}
parts={'J1':['J1'],'J2':['J2'],'J3':['J3','C1'],'J4':['J4','Q1','D1','R1','R2'],'J6':['J6']}
links={'J1':['W4','B2','W1','W2'],'J2':['W5','W24','W3'],'J3':['B4','B5','B6','B7','W27','W26','B1','B20','B21','B22','B17','B18','B19'],'J4':['B12','B13','B14','W21','W23','W22','B8','B9','B10','B11'],'J6':['W9','W8','W10','W11']}
bnet={1:'3V3',2:'3V3',4:'V5',5:'GND',6:'GND',7:'GND',8:'V5',9:'V5',10:'DRAIN',11:'DRAIN',12:'IO7',13:'GATE',14:'GND',**{k:'GND' for k in range(17,23)}}
allids=[i for j in ids for i in links[j]]
assert len(set(allids))==len(allids)==34
def seg(i):
 n=int(i[1:]);return L.WIRES[n-1] if i[0]=='W' else (*L.BRIDGES[n-1],bnet[n])
pinData={j:L.PARTS[j] for j in ids}
allparts=sum([parts[j] for j in ids],[])
assert len(set(allparts))==len(allparts)
for ref in allparts:
 assert [v['net'] for v in netlist[ref]['pins']]==[p[-1] for p in L.PARTS[ref]]
sockets={'J1':[(10,6),(10,7)],'J2':[(10,5)],'J3':[(10,2),(10,22),(10,23),(20,23)],'J4':[(10,8)],'J6':[(20,2),(20,5),(20,18)]}
def hnet(a):
 c,r=a
 return {'5V':'V5'}.get((L.LEFT if c==10 else L.RIGHT)[r-2],(L.LEFT if c==10 else L.RIGHT)[r-2])
for xy in sum(sockets.values(),[]):
 c,r=xy;pn=('L' if c==10 else 'R')+str(r-1)
 assert [z['net'] for z in netlist['U1']['pins'] if z['pin']==pn]==[hnet(xy)]
# Rebuild a copper graph with no assumed internal ESP32 connections.
def graph(selected,omit=None):
 parents={}
 def root(p):
  parents.setdefault(p,p)
  if parents[p]!=p:parents[p]=root(parents[p])
  return parents[p]
 def rt(p):return root(L.pad_of(*p))
 occ={}; expected=[]
 def use(pt,n):
  assert pt not in occ and 6<=pt[0]<=24 and 1<=pt[1]<=24, (pt,n)
  occ[pt]=n;expected.append((pt,n))
 for j in selected:
  for part in parts[j]:
   for c,r,lab,n in L.PARTS[part]:use((c,r),n)
  for xy in sockets[j]:use(xy,hnet(xy))
  for i in links[j]:
   if i==omit:continue
   a,b,n=seg(i)
   if i[0]=='W':use(a,n);use(b,n)
   else:
    assert sum(abs(x-y) for x,y in zip(a,b))==1
    expected.extend([(a,n),(b,n)])
   parents[rt(a)]=rt(b)
 groups=collections.defaultdict(set)
 for pt,n in expected:groups[rt(pt)].add(n)
 assert all(len(n)==1 for n in groups.values())
 for x in [10,20]:
  for y in range(2,24):
   if (x,y) not in occ:assert rt((x,y)) not in groups, (x,y)
 return rt
def paths(selected):
 # test each connector pin against a physical endpoint, with ESP32 removed
 checks={
 'J1':[(10,23),(10,2),(10,6),(10,7)],
 'J2':[(10,23),(24,7),(10,5)],
 'J3':[(10,22),(10,23)],
 'J4':[(24,7),(24,15)],
 'J6':[(20,2),(10,2),(20,5),(20,18)]}
 pairs=[]
 for j in selected:
  pairs+=[((c,r),b) for (c,r,lab,n),b in zip(L.PARTS[j],checks[j])]
 if 'J3' in selected:pairs += [((22,11),(24,7)),((23,11),(24,8)),((20,23),(10,23)),((10,2),(8,1)),((15,24),(24,8))]
 if 'J4' in selected:pairs += [((24,14),(12,12)),((14,12),(12,12)),((14,16),(15,16)),((12,8),(10,8)),((24,16),(24,8)),((23,19),(24,20)),((23,23),(24,21))]
 return pairs
for selected in [ids]+[['J3',j] for j in ids[1:]]+[['J3']]:
 rt=graph(selected);assert all(rt(a)==rt(b) for a,b in paths(selected))
 if 'J6' in selected:assert rt((24,3))!=rt((15,24))
 for j in selected:
  assert len({rt((c,r)) for c,r,_,_ in L.PARTS[j]})==len(L.PARTS[j])
for i in allids:
 rt=graph(ids,i);assert any(rt(a)!=rt(b) for a,b in paths(ids)),i
print('Stage 1 copper check passed. IDs',len(allids),'wires',sum(i[0]=='W' for i in allids),'bridges',sum(i[0]=='B' for i in allids),'end-to-end paths',len(paths(ids)))
print('Omitting each individual link in turn produces at least one failed endpoint test.')
# Document primitives in portrait Letter coordinates
W=440;H=792*W/612;S=612/W
navy='#152f43';muted='#425f70';teal='#006b64';light='#edf5f4';grid='#cfdddf';red='#b52e35';white='#ffffff';amber='#894113'
colors={'GND':'#263544','3V3':red,'V5':'#a12167','IO5':'#087852','IO6':'#2254b3','IO1':'#00764f','IO47':'#996500','IO4':'#b45108','GATE':'#215ca6','IO7':'#315996','DRAIN':'#793da0'}
short={'GND':'GND','3V3':'3.3 V','V5':'+5 V','IO5':'GPIO5','IO6':'GPIO6','IO1':'SDA','IO47':'SCL','IO4':'GPIO4','GATE':'Gate','IO7':'GPIO7','DRAIN':'Drain'}
for f,k in [('Regular','R'),('Semibold','M'),('Bold','B')]:
 pdfmetrics.registerFont(TTFont(k,str(Path(os.environ.get('OPEN_SANS_DIR','/usr/share/fonts/truetype/open-sans'))/f'OpenSans-{f}.ttf')))
def width(st,sz,font):return pdfmetrics.stringWidth(str(st),font,sz)
def text(x,y,st,sz=14,font='R',color=navy,align='l',maxw=None):
 st=str(st)
 if maxw and width(st,sz,font)>maxw:sz*=maxw/width(st,sz,font)
 assert sz>=8.25,(st,sz)
 cv.setFont(font,sz);cv.setFillColor(HexColor(color))
 fn={'l':cv.drawString,'r':cv.drawRightString,'c':cv.drawCentredString}[align]
 fn(x,H-y,st)
def rect(x,y,w,h,fill=None,edge=None,r=0,sw=1):
 if fill:cv.setFillColor(HexColor(fill))
 if edge:cv.setStrokeColor(HexColor(edge));cv.setLineWidth(sw)
 cv.roundRect(x,H-y-h,w,h,r,fill=int(bool(fill)),stroke=int(bool(edge)))
def dot(x,y,r,fill,edge=None,sw=.7):
 cv.setFillColor(HexColor(fill))
 if edge:cv.setStrokeColor(HexColor(edge));cv.setLineWidth(sw)
 cv.circle(x,H-y,r,fill=1,stroke=int(bool(edge)))
def line(x,y,x2,y2,col=grid,sw=1):
 cv.setLineWidth(sw);cv.setStrokeColor(HexColor(col));cv.line(x,H-y,x2,H-y2)
def wrap(st,n,sz=14,f='R'):
 a=[];z=''
 for word in st.split():
  if width((z+' '+word).strip(),sz,f)>n:a.append(z);z=''
  z=(z+' '+word).strip()
 if z:a.append(z)
 return a
def para(x,y,s,w=392,sz=14,f='R',col=navy,lead=18):
 for t in wrap(s,w,sz,f):
  text(x,y,t,sz,f,col);y+=lead
 return y
def note(y,s,alert=False):
 c=amber if alert else teal
 rows=wrap(s,368,13.5,'M')
 height=16+17*len(rows);assert y+height<=536,(page,s,y+height)
 rect(22,y,396,height,'#fcf2e9' if alert else light,r=5)
 rect(22,y,3,height,c,r=1)
 for k,t in enumerate(rows):text(34,y+20+k*17,t,13.5,'M',c)
def check(x,y):
 widgets.append((page,fitz.Rect(x*S,(y-11)*S,(x+13)*S,(y+2)*S)))
def section(y,t):text(22,y,t,16,'B',navy)
def start(tag,heading,sub=None):
 global page
 page+=1;cv.scale(S,S);cv.setLineCap(1);cv.setLineJoin(1)
 text(22,29,'STAGE 1    /    '+tag,11,'B',teal,maxw=301)
 text(418,29,'L001  R01',10.6,'M',muted,'r')
 text(21,57,heading,23,'B',navy,maxw=398)
 if sub:text(22,78,sub,13,'M',muted,maxw=395)
def end():
 line(22,540,418,540)
 text(22,555,'HomeYantric   /   50 × 70 mm protoboard',10,'M',muted)
 if book and page>1:
  text(345,555,'Index',11,'B',teal,'r')
  jumps.append((page,fitz.Rect(294*S,542*S,355*S,563*S),1))
 text(418,555,f'{page} / {total}',10.5,'B',muted,'r')
 cv.showPage()
def pt(p):return f'({p[0]}, {p[1]})'
def pathdraw(points,col,sw,dash=False):
 cv.saveState();cv.setStrokeColor(HexColor(col));cv.setLineWidth(sw)
 if dash:cv.setDash([4.0,2.3])
 p=cv.beginPath();p.moveTo(points[0][0],H-points[0][1])
 for a,b in points[1:]:p.lineTo(a,H-b)
 cv.drawPath(p,stroke=1);cv.restoreState()
def route(i):
 a,b,n=seg(i)
 # Offsets separate drawn wire crossings from pads. Endpoints are exact.
 via={'W4':[(15,3.55),(7,3.55)],'W5':[(15,8.55),(7,8.55)],'W3':[(8.5,5),(8.5,10.5),(7,10.5)],
 'W8':[(8,5.52),(22.5,5.52),(22.5,4)],'W9':[(21,2.5),(23,2.5)],
 'W11':[(21.5,18),(21.5,6.45),(23,6.45)],
 'W21':[(11,12.5),(22.5,12.5),(22.5,14)],'W22':[(22.56,15),(22.56,21)],
 'W23':[(23.5,16),(23.5,10)],'W24':[(22,11.55),(7.5,11.55),(7.5,10)],
 'W26':[(22,21.52),(9,21.52)],'W27':[(23,10.5),(20.5,10.5),(20.5,23.55),(15,23.55)]}
 return [a]+via.get(i,[])+[b]
assert all(route(i)[0]==seg(i)[0] and route(i)[-1]==seg(i)[1] for i in allids)

def board(selected,back=False,show=None):
 P=16.45
 def x(c):return W/2+(-1 if back else 1)*(c-15)*P
 def y(r):return 109+(r-1)*P
 def xy(a):return (x(a[0]),y(a[1]))
 origin=x(24 if back else 6)-P*.5
 rect(origin,y(1)-9,P*19,y(24)-y(1)+18,'#f3f6f7','#8ca4b1',3,.85)
 partslist=sum([parts[k] for k in selected],[])
 wires=show if show is not None else sum([links[k] for k in selected],[])
 active=sum([sockets[j] for j in selected],[])
 for c in range(6,25):
  col={8:red,15:navy,22:colors['V5']}.get(c,muted)
  text(x(c),96,c,10.4,'B',col,'c')
  if L.KIND[c]=='B':
   rect(x(c)-5.5,y(1)-6,11,23*P+12,{8:'#fae5e5',15:'#dce2e8',22:'#f7e1ef'}[c],col,4,.7)
  if L.KIND[c]=='a':
   for r in range(1,25):rect(min(x(c),x(c+1))-5.7,y(r)-5.3,P+11.4,10.6,'#f5ead1','#bca77b',5,.45)
 for r in range(1,25):
  for col in [6,24]:
   side=1 if x(col)>220 else -1
   text(x(col)+side*19,y(r)+3.7,r,10.3,'M',muted,'c')
  for c in range(6,25):dot(x(c),y(r),2.35,'#ffffff','#869dab',.55)
 for c in [10,20]:
  for r in range(2,24):
   xx,yy=xy((c,r));rect(xx-4.8,yy-4.8,9.6,9.6,'#b4c2cc' if back else '#687f8d',None,1.3);dot(xx,yy,2.15,'#f9f8e8')
 for j in selected:
  pins=pinData[j];c=pins[0][0];side=1 if x(c)>220 else -1
  t=y(pins[0][1]);bt=y(pins[-1][1])
  rect(x(c)-7,t-7,14,bt-t+14,'#fff','#2a5067',2.5,1.1)
  text(x(c)+side*37,(t+bt)/2+4,j,11.5,'B',teal,'c')
  for no,(_,r,lab,n) in enumerate(pins,1):
   dot(x(c),y(r),6.25,colors[n])
   text(x(c),y(r)+3.4,no,9.5,'B',white,'c')
   if not back and len(selected)==1:
    pos=x(c)-side*11
    if j=='J4':
     rect(x(20.42),y(r)-6,31,12,white,r=2)
     text(x(22.24),y(r)+3.4,'+5 V' if r==20 else 'Drain',10.0,'B',colors[n],'r')
    else:
     pad={'+5V':'+5 V','VCC':'3V3'}.get(lab,lab)
     rect(pos-26 if side>0 else pos-1,y(r)-6,27,12,white,r=2)
     text(pos,y(r)+3.8,pad,10.2,'B',colors[n],'r' if side>0 else 'l',31)
 for ref in partslist:
  if ref[0]=='J':continue
  p=L.PARTS[ref];c,r=p[0][:2];a,b=xy(p[0][:2]),xy(p[-1][:2])
  if not back:
   if ref in ('R1','R2','D1'):
    line(*a,*b,muted,1.8)
    cy=(a[1]+b[1])/2;cx=a[0]
    rect(cx-5.8,cy-16,11.6,32,'#263849' if ref=='D1' else '#eed6a5','#806541',2,.65)
    if ref=='D1':rect(cx-5.8,cy-13,11.6,4,'#fff')
    else:
     for z,cc in enumerate([red,red,'#8e5029'] if ref=='R1' else ['#8e5029',navy,'#c35b12']):rect(cx-5.7,cy-10+z*7,11.4,3.3,cc)
    text(cx-10,cy+(21 if ref=='D1' else 4),ref,11.2,'B',navy,'r')
   if ref=='C1':
    text(x(21.3),y(r)+3.5,'C1',11.2,'B',navy,'r')
   if ref=='Q1':
    for k,label in enumerate('GDS'):
     rect(x(21.45),y(r+k)-6,32,12,white,r=2)
     text(x(23.32),y(r+k)+3.8,'Q1 '+label,10.5,'B',navy,'r')
  for c_,r_,lab,n in p:
   dot(x(c_),y(r_),4.6,colors[n],white,.75)
   if ref=='C1':
    rect(x(c_)-5.7,y(r_)+6,11.4,12,white,r=1)
    text(x(c_),y(r_)+16.4,lab,13,'B',navy,'c')
 for c,r in active:
  n=hnet((c,r));xx,yy=xy((c,r));rect(xx-5.5,yy-5.5,11,11,colors[n],white,1,.6)
  dot(xx,yy,2.3,'#ffefab')
  if not back:
   side=1 if c==10 else -1
   label=n if n not in ('V5','3V3') else {'V5':'5V','3V3':'3V3'}[n]
   text(xx+side*8,yy+3.4,label,9.8,'B',colors[n],'l' if side==1 else 'r')
 if back:
  for i in sorted(wires,key=lambda i:i[0]=='B'):
   a,b,n=seg(i);p=[xy(v) for v in route(i)]
   if i[0]=='W':
    pathdraw(p,white,4.9);pathdraw(p,colors[n],2.6,True)
   else:
    pathdraw(p,white,6.8);pathdraw(p,colors[n],4.6)
  for i in wires:
   a,b,n=seg(i)
   for v in [a,b]:
    xx,yy=xy(v)
    if i[0]=='W':dot(xx,yy,4.5,colors[n],white,.95)
    else:rect(xx-3.4,yy-3.4,6.8,6.8,colors[n],white,.9,.7)
 for c,lab in [(8,'3.3 V'),(15,'GND'),(22,'5 V')]:
  text(x(c),511,lab,11.4,'B',{8:red,15:navy,22:colors['V5']}[c],'c')
 if back:
  pathdraw([(26,524),(56,524)],navy,2.7,True);dot(26,524,3.5,navy);dot(56,524,3.5,navy)
  text(64,528,'Insulated wire',11.7,'M')
  line(225,524,248,524,navy,4.3)
  for pos in [225,248]:rect(pos-3.1,521,6.2,6.2,navy)
  text(257,528,'Solder bridge',11.7,'M')
 else:
  caption='Pin 1 is at the top of each connector. USB faces down.'
  if selected==['J1']:caption='Pin 1 at top. J1 lock notch faces the left edge. USB down.'
  if selected==['J4']:caption='Pin 1 is +5 V. Pin 2 returns to Q1 drain. USB faces down.'
  text(220,528,caption,12,'M',muted,'c',392)
contacts={
 'J1':['GND bus at (15, 4)','3.3 V bus at (8, 5)','GPIO5 at (10, 6)','GPIO6 at (10, 7)'],
 'J2':['GND bus at (15, 9)','5 V bus at (22, 12)','GPIO4 at (10, 5)'],
 'J3':['5 V bus at (22, 7)','GND bus at (15, 24)'],
 'J4':['5 V bus at (22, 20)','Q1 drain at (24, 15)'],
 'J6':['GND socket at (20, 2)','3.3 V bus at (8, 6)','GPIO1 at (20, 5)','GPIO47 at (20, 18)']}
notes={
 'J1':('Check the scale cable',['Pin 1 is black, pin 2 red, pin 3 green and pin 4 white on the bench cable. The drawing uses blue for SCK.','Check pin 2 to the 3V3 socket at (10, 2). Check pin 1 to the GND socket at (10, 23).','DT goes to GPIO5. SCK goes to GPIO6. Check that these two signal pins are isolated.'],'The HX711 stays on the scale. Verify that pin 2 is isolated from the 5 V bus.'),
 'J2':('Trace the servo leads',['Check pin 2 through to J3 pin 1 at (24, 7). Check pin 1 through to J3 pin 2 at (24, 8).','Check the plug order against your servo. Signal goes to GPIO4. Power comes from the 5 V bus.','Inspect the supply and return wires. Both carry servo current. Check their rating and solder joints.'],'Leave the servo unplugged for continuity checks. Verify its supply and peak current before use.'),
 'J3':('Check the shared rails',['Check J3 pin 1 to ESP32 5V at (10, 22) and to C1 positive at (22, 11).','Check J3 pin 2 to C1 negative at (23, 11) and both GND sockets at (10, 23) and (20, 23).','Check the 3V3 socket at (10, 2) to column 8. Check that buses 8, 15 and 22 have no hard shorts between them.'],'Use 5 V only at J3. The board feeds the ESP32 5V pin directly. Keep USB disconnected with external power.'),
 'J4':('Check the driver',['Q1 source (24, 16) should reach J3 ground (24, 8). Q1 gate (24, 14) should reach both (12, 12) and (14, 12).','Check GPIO7 at (10, 8) to R1 at (12, 8). Expect about 220 Ω to the gate and 10 kΩ from gate to ground with the carrier removed.','Check the D1 banded end to J4 pin 1 and the other end to J4 pin 2. Check that the drain is free of shorts to ground.'],'J4 pin 2 is the switched drain. Never tie it directly to ground. Verify real pump current and MOSFET heating separately.'),
 'J6':('Check the encoder cable',['Check ground at the top right socket on the component side. With the ESP32 removed, J6 pin 1 can read open to bus 15.','Check pin 2 through to the ESP32 3V3 socket at (10, 2). Check that SDA and SCL are isolated from each other.','The bench cable uses green for SDA and yellow for SCL. Check the breakout labels before connecting it.'],'Confirm that the encoder breakout and its I²C pull-ups use 3.3 V logic. Do not connect VCC to bus 22.')}
wireinfo={
'J1':('Existing rail connections','Check (9, 2) to (8, 2) for 3.3 V. For ground, check the row 23 bridges between columns 10–11, 12–13 and 14–15.','Use insulated jumpers for both signals. Each crosses column 8. Solder only at the marked ends.'),
'J2':('Shared power','J3 feeds the 5 V and ground buses. Check its ground link from (23, 10) to (15, 24) and the 5 V bridge from (23, 7) to (22, 7).','Keep the signal wire separate from the servo supply and return. Match the connector to the servo lead order.'),
'J3':('C1 • 470 µF, 10 V','Positive at (22, 11). Negative at (23, 11). The three vertical bridges at column 24 join the ground pads in rows 8 to 11.',''),
'J4':('Driver placement','R1  220 Ω   (12, 8) to (12, 12)\nR2  10 kΩ   (14, 12) to (14, 16)\nD1  1N5822   Band at (23, 19), anode at (23, 23).',''),
'J6':('Encoder ground','The ground jumper goes directly to the pad paired with the right socket at (20, 2). This path relies on the ESP32 carrier to join the other grounds.','For VCC, check that the shared 3.3 V bridge connects (9, 2) to (8, 2).')}
def front(j):
 start(j+'    /    COMPONENT SIDE',title[j],f'{forms[j]}   •   Column {L.PARTS[j][0][0]}, rows {L.PARTS[j][0][1]} to {L.PARTS[j][-1][1]}   •   Antenna up')
 board([j]);end()
def back(j):
 start(j+'    /    '+title[j].upper(),'Solder side • mirrored','Flip left to right. Keep the antenna up. Use the printed grid numbers.')
 board([j],True);end()
def schedule(j):
 start(j+'    /    '+title[j].upper(),'Jumper and bridge list','Use (column, row) from the original board. Tick each verified link.')
 ls=links[j];dy=22.0 if j=='J3' else 25 if j=='J4' else 34
 y=112
 for xx,t in [(50,'TYPE'),(146,'NET'),(232,'FROM'),(333,'TO')]:text(xx,101,t,11,'B',muted)
 for k,i in enumerate(ls):
  a,b,n=seg(i);yy=y+dy*k
  if k%2==0:rect(22,yy,396,dy,'#f1f5f6',r=2)
  yy+=dy*.5+4.8
  check(29,yy);text(50,yy,'Wire' if i[0]=='W' else 'Bridge',13.7,'M')
  text(146,yy,short[n],13.6,'B',colors[n])
  text(232,yy,pt(a),14.1,'M');text(333,yy,pt(b),14.1,'M')
 y+=dy*len(ls)+22
 label,a,b=wireinfo[j];section(y,label)
 y+=22
 if j=='J4':
  for ln in a.splitlines():text(22,y,ln,13.5,'M',maxw=395);y+=18
  text(22,y,'Q1  IRLZ34N   Column 24, G 14 / D 15 / S 16.',13.5,'M')
  y+=8
 else:
  y=para(22,y,a,395,13.7,'R',navy,17)
 if b:y=para(22,y+8,b,395,13.7,'R',navy,17)
 if j in ['J1','J2','J6']:
  note(max(y+8,442),'Disconnect USB and J3, unplug the peripherals and remove the ESP32 before testing. Let the capacitor discharge.',True)
 if j=='J4':note(y+10,'Insulate the drain tab if Q1 is folded. Confirm G, D and S against your exact part before fitting.',True)
 if j=='J3':note(y+1,'Verify the polarity stripe on C1. Keep both supplies disconnected for resistance checks.',True)
 end()
def meter(j):
 start(j+'    /    '+title[j].upper(),'Power-off continuity checks','Unplug USB, J3 and the loads. Remove the ESP32. Let C1 discharge.')
 for xx,t in [(50,'PIN'),(82,'LABEL'),(149,'PAD'),(229,'PROBE TO')]:text(xx,103,t,11,'B',muted)
 y=112
 for k,((c,r,lab,n),dst) in enumerate(zip(pinData[j],contacts[j]),1):
  if k%2:rect(22,y,396,29,'#eff4f6',r=3)
  check(29,y+19);text(50,y+19,k,14,'B',colors[n]);text(82,y+19,lab,14,'B',colors[n]);text(149,y+19,pt((c,r)),14,'M')
  text(229,y+19,dst,14,'M',maxw=187);y+=29
 title_,rows,warning=notes[j]
 y+=26;section(y,title_);y+=22
 for s in rows:
  check(25,y);y=para(49,y,s,365,13.8,'R',navy,17.7)+9
 note(max(452,y-1),warning,True)
 end()
def contents():
 start('PAIRED-PAD PROTOBOARD','Wiring verification','Tap a subsystem to open its diagrams and checklists.')
 entries=[(2,'Board overview','Front, underside and meter setup')]+[(starts[j],j+'   '+title[j],forms[j]) for j in ids]
 for k,(n,t,sub) in enumerate(entries):
  y=96+k*54
  rect(22,y,396,48,'#eff5f5' if k%2==0 else '#f4f6f8',r=5)
  text(34,y+20,t,15.6,'B');text(34,y+38,sub,12.3,'M',muted)
  text(404,y+29,f'{n}  ›',16,'B',teal,'r');jumps.append((page,fitz.Rect(22*S,y*S,418*S,(y+48)*S),n))
 section(443,'Before checking any connector')
 para(22,465,'Disconnect USB and the external supply. Remove the ESP32 and unplug all peripherals. Let C1 discharge before measuring resistance.',395,14,'M',navy,18)
 text(22,529,'5 V input only   •   Wiring review   •   Physical checks pending',11.7,'B',amber,maxw=396)
 end()
def overview():
 start('BOARD OVERVIEW','Component side','Antenna up. Columns 10 and 20 hold the ESP32-S3 sockets.')
 board(ids);end()
 start('BOARD OVERVIEW','All Stage 1 links','Solder side, mirrored. Use the separate maps to trace crossings.')
 board(ids,True);end()
 start('BOARD OVERVIEW','How to check the board','B001 R01   /   48.3 × 70 mm cut   /   19 columns, 24 rows')
 rows=[
 ('Read the grid','Keep the antenna up. Count rows from the top. The first retained column is 6 on the front and 24 on the back. The diagrams are enlarged.'),
 ('Confirm the copper','Each tan pair should conduct across its two holes. The vertical buses are 8 for 3.3 V, 15 for GND and 22 for 5 V. Check the actual stock with a meter.'),
 ('Follow endpoints','Dashed lines show insulated jumpers. Solid bars show solder bridges. Crossings have no joint. The dots and squares mark the solder points.'),
 ('Check J3 first','The shared wiring feeds the other four sections. Check all 15 jumpers and 19 bridges once. A single open link can affect several connectors.'),
 ('Check the plugs','Pin 1 sits nearest the antenna. Verify the mating wire order at the contacts. Drawing colors identify nets and may differ from actual cable colors.')]
 y=108
 for h,t in rows:
  text(22,y,h,15.5,'B',teal);y=para(22,y+19,t,396,13.4,'R',navy,16.4)+12
 assert y<544,y
 end()
def build(js,filename,combined):
 global cv,page,widgets,book,jumps,total,starts
 book=combined;widgets=[];jumps=[];page=0
 total=4*len(js)+(4 if combined else 0)
 starts={j:1+4*k+(4 if combined else 0) for k,j in enumerate(js)}
 buf=io.BytesIO();cv=canvas.Canvas(buf,pagesize=(612,792),pageCompression=1,invariant=1)
 cv.setTitle('Stage 1 | '+('All five connectors' if combined else js[0]+' '+title[js[0]]));cv.setAuthor('HomeYantric')
 cv.setSubject('C001 R01 | B001 R01 | L001 R01 | Wiring review')
 if combined:contents();overview()
 for j in js:front(j);back(j);schedule(j);meter(j)
 cv.save();assert page==total
 doc=fitz.open(stream=buf.getvalue(),filetype='pdf')
 toc=[[1,'Stage 1 guide',1],[1,'Board overview',2],[2,'All links',3],[2,'Meter setup',4]] if book else []
 for j in js:
  n=starts[j];toc+=[[1,j+'  '+title[j],n],[2,'Component side',n],[2,'Mirrored solder side',n+1],[2,'Jumper and bridge list',n+2],[2,'Continuity checks',n+3]]
 doc.set_toc(toc)
 for n,box_,dest in jumps:
  doc[n-1].insert_link({'kind':fitz.LINK_GOTO,'from':box_,'page':dest-1,'to':fitz.Point(0,0)})
 for k,(n,r) in enumerate(widgets):
  w=fitz.Widget();w.field_name=f'check_{n:02d}_{k:03d}';w.field_type=fitz.PDF_WIDGET_TYPE_CHECKBOX;w.field_value='Off';w.rect=r
  w.border_color=(.16,.35,.4);w.border_width=1.2;w.fill_color=(1,1,1);w.text_color=(0,.34,.29);w.field_label='Check completed, page '+str(n)+', item '+str(1+sum(a==n for a,r in widgets[:k]))
  doc[n-1].add_widget(w)
 doc.save(out/filename,garbage=4,deflate=True)
 with fitz.open(out/filename) as chk:
  assert len(chk)==total and len(chk.get_toc())==len(toc)
  assert sum(len(list(p.widgets())) for p in chk)==len(widgets)
  assert sum(len(p.get_links()) for p in chk)==len(jumps)
  assert all(p.rect.width==612 and p.rect.height==792 for p in chk)
  for pg in chk:
   words=pg.get_text('words')
   for box in pg.widgets():
    assert not any(box.rect.intersects(fitz.Rect(*word[:4])) for word in words)
    assert box.field_value=='Off' and int(chk.xref_get_key(box.xref,'F')[1]) & 4
   for link in pg.get_links():
    assert any(link['from'].intersects(fitz.Rect(*word[:4])) for word in words)
  assert all(all(x not in p.get_text() for x in ['Stage 2','J7','J8','J9']) for p in chk)
 print(filename,total,'pages',len(widgets),'checks',len(jumps),'links')
for j in ids:build([j],'Stage1_'+files[j]+'.pdf',False)
build(ids,'Stage1_All_Connectors.pdf',True)
