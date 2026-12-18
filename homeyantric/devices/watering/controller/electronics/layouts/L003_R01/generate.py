#!/usr/bin/env /usr/bin/python3
"""B003 R01 / L003 R01 compact carrier review; KiCad 10, numpy, scipy."""
import pcbnew as p, numpy as np, json, math, heapq, sys, os
from scipy.ndimage import distance_transform_edt
from pathlib import Path
HERE=Path(__file__).resolve().parent
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else HERE
OUT.mkdir(parents=True,exist_ok=True)
source=HERE/'c001.json'
if not source.exists(): source=HERE/'../../circuits/C001_R01/netlist.json'
src=json.loads(source.read_text())
W,H=45,58.5
OFF=(50,50)
g=.20;nx=round(W/g)+1;ny=math.floor(H/g)+1
X,Y=np.meshgrid(np.arange(nx)*g,np.arange(ny)*g,indexing='ij')
mm=p.FromMM
def pos(x,y):return p.VECTOR2I(mm(x+OFF[0]),mm(y+OFF[1]))
def local(v):return (p.ToMM(v.x)-OFF[0],p.ToMM(v.y)-OFF[1])
b=p.BOARD();b.SetCopperLayerCount(2)
ds=b.GetDesignSettings();ds.m_MinClearance=mm(.20);ds.m_TrackMinWidth=mm(.25);ds.m_CopperEdgeClearance=mm(.30);ds.m_MinThroughDrill=mm(.30)
netnames=sorted({q['net'] for d in src['components'].values() for q in d['pins']})
nets={}
for n in netnames:
 nobj=p.NETINFO_ITEM(b,n);b.Add(nobj);nets[n]=nobj
dcts={ref:{q['pin']:q['net'] for q in d['pins']} for ref,d in src['components'].items()}
fplist={}
def foot(ref,val,library,x,y,rot,mp,logical='',refpos=None):
 lib,fp=library.split(':')
 f=p.FootprintLoad('/usr/share/kicad/footprints/'+lib+'.pretty',fp)
 if f is None:raise ValueError(library)
 f.SetFPID(p.LIB_ID(lib,fp)); f.SetReference(ref);f.SetValue(val);f.SetOrientationDegrees(rot);f.SetPosition(pos(x,y))
 f.Value().SetVisible(False)
 f.Reference().SetTextSize(p.VECTOR2I(mm(.85),mm(.85)));f.Reference().SetTextThickness(mm(.13))
 f.Reference().SetTextAngle(p.EDA_ANGLE(0,p.DEGREES_T))
 if refpos: f.Reference().SetPosition(pos(*refpos))
 else:f.Reference().SetVisible(False)
 b.Add(f)
 for pad in f.Pads():
  n=mp.get(pad.GetNumber())
  if n:pad.SetNet(nets[n])
 fplist[ref]={'fp':f,'library':library,'val':val,'logical':logical,'map':mp,'pos':[x,y,rot]}
 return f
# Use full socket bodies; the 27 spare pads are individually isolated.
for lr,x,ref in [('L',9.3,'J10'),('R',34.7,'J11')]:
 mp={str(i):dcts['U1'][lr+str(i)] for i in range(1,23) if lr+str(i) in dcts['U1']}
 foot(ref,'1x22 socket','Connector_PinSocket_2.54mm:PinSocket_1x22_P2.54mm_Vertical',x,2.55,0,mp,'U1 '+lr)
def jst(ref,n,x,y,angle,value):
 return foot(ref,value,f'Connector_JST:JST_XH_B{n}B-XH-A_1x{n:02d}_P2.50mm_Vertical',x,y,angle,dcts[ref],ref)
jst('J1',4,4.2,4.1,-90,'HX711')
jst('J7',3,4.2,18,-90,'FLOW')
jst('J8',7,4.2,29.2,-90,'PANEL')
jst('J6',4,40.4,21,90,'ENCODER')
jst('J9',2,40.4,29.7,90,'BUZZER')
foot('J2','SERVO','Connector_PinHeader_2.54mm:PinHeader_1x03_P2.54mm_Vertical',40.4,35.4,0,dcts['J2'],'J2')
for ref,y,val in [('J3',47.4,'5V IN'),('J4',54.8,'PUMP')]:
 foot(ref,val,'TerminalBlock_Phoenix:TerminalBlock_Phoenix_MPT-0,5-2-2.54_1x02_P2.54mm_Horizontal',40.4,y,90,dcts[ref],ref)
for ref,x,y in [('H1',3.7,54.3),('H2',41.3,5)]:
 foot(ref,'M2.5 NPTH','MountingHole:MountingHole_2.7mm_M2.5',x,y,0,{},ref)
# Actual pin numbers remapped from the C001 logical G/D/S and E/B/C.
# Candidate: SOIC-8 single NMOS, pin1-3 S, pin4 G, pin5-8 D.
foot('Q1','AO4404B candidate','Package_SO:SOIC-8_3.9x4.9mm_P1.27mm',28,48,0,{str(i):('GND' if i<4 else 'GATE' if i==4 else 'DRAIN') for i in range(1,9)},'Q1',(28,44.4))
foot('Q2','S8050 J3Y (B/E/C)','Package_TO_SOT_SMD:SOT-23',28,29.5,0,{'1':'BUZB','2':'GND','3':'BUZC'},'Q2',(28,26.9))
foot('C1','470uF 10V polymer','Capacitor_Tantalum_SMD:CP_EIA-7343-43_Kemet-X',27.7,40.2,180,dcts['C1'],'C1',(27.7,43.2))
foot('D1','SS34 SMB','Diode_SMD:D_SMB',27.5,54.3,0,dcts['D1'],'D1',(27.5,57.1))
for ref,x,y,angle in [('R1',20.7,46.7,90),('R2',20.7,51.7,90),('R3',15,20,0),('R4',20.5,20,0),('R5',22,28.55,0)]:
 foot(ref,src['components'][ref]['value'],'Resistor_SMD:R_0805_2012Metric',x,y,angle,dcts[ref],ref,(x,y-2.05))
# Edge cuts
for a,c in zip([(0,0),(W,0),(W,H),(0,H)],[(W,0),(W,H),(0,H),(0,0)]):
 t=p.PCB_SHAPE(b);t.SetShape(p.SHAPE_T_SEGMENT);t.SetStart(pos(*a));t.SetEnd(pos(*c));t.SetLayer(p.Edge_Cuts);t.SetWidth(mm(.05));b.Add(t)
def text(s,x,y,sz=.85,layer=p.F_SilkS,angle=0):
 t=p.PCB_TEXT(b);t.SetText(s);t.SetPosition(pos(x,y));t.SetTextSize(p.VECTOR2I(mm(sz),mm(sz)));t.SetTextThickness(mm(.13));t.SetLayer(layer);t.SetTextAngle(p.EDA_ANGLE(angle,p.DEGREES_T));t.SetMirrored(layer==p.B_SilkS);b.Add(t)
text('HOMEYANTRIC',22,6.7,1.3);text('WATERING',22,8.7,1.1);text('B003 R01 / L003 R01',22,10.4,.8)
text('REVIEW - NOT RELEASED',22,12,.8)
for s,x,y in [('J1 HX711',12.8,7.8),('J7 FLOW',12.8,20),('J8 PANEL',12.8,37.1),('J6 ENC',32.2,17.4),('J9 BUZZ',32.2,28.6),('J2 SERVO',32.1,37.5),('J3 5V',32.1,45.9),('J4 PUMP',32.1,53.6)]:
 # Labels on back are readable when ESP fitted; top connector labels use small vertical text.
 text(s,x,y,.85,p.B_SilkS,90)
# Board geometry/routing masks, pad centers
obstatic=np.zeros((2,nx,ny),dtype=np.int16)
netid={n:i+1 for i,n in enumerate(netnames)}
centers={n:[] for n in netnames}
geometry=[]
for ref,d in fplist.items():
 f=d['fp']
 for pad in f.Pads():
  x,y=local(pad.GetPosition());sx,sy=[p.ToMM(q) for q in pad.GetSize()]
  angle=math.radians(pad.GetOrientationDegrees());ca,sa=math.cos(angle),math.sin(angle)
  dx=X-x;dy=Y-y
  u=ca*dx-sa*dy;v=sa*dx+ca*dy
  n=d['map'].get(pad.GetNumber());k=netid.get(n,-1)
  # conservative rectangles, plus extra keepout under washer
  if ref in ('H1','H2'): mask=dx**2+dy**2<=3.05**2
  else: mask=(abs(u)<=sx/2+.04)&(abs(v)<=sy/2+.04)
  layers=[i for i,l in enumerate([p.F_Cu,p.B_Cu]) if pad.IsOnLayer(l)]
  if not layers:layers=[0,1] # NPTH
  for l in layers:obstatic[l][mask]=k
  if n:
   ix=max(0,min(nx-1,round(x/g)));iy=max(0,min(ny-1,round(y/g)))
   centers[n].append({'x':x,'y':y,'ix':ix,'iy':iy,'layers':layers,'ref':ref,'pin':pad.GetNumber()})
  geometry.append([ref,pad.GetNumber(),x,y,sx,sy,math.degrees(angle),n,layers])
# always block board margins and top antenna fringe; actual carrier RF datum still to verify
occupied=np.zeros_like(obstatic)
def masks(k,width):
 bmask=[];vmask=[]
 for l in [0,1]:
  mask=((obstatic[l]!=0)&(obstatic[l]!=k)) | ((occupied[l]!=0)&(occupied[l]!=k))
  dist=distance_transform_edt(~mask)*g
  edge=np.minimum(np.minimum(X,W-X),np.minimum(Y,H-Y))
  bmask.append((dist<width/2+.34)|(edge<width/2+.56))
  # radius .4 + gap .28
  vmask.append((dist<.4+.40)|(edge<1.02))
 vb=vmask[0]|vmask[1]
 for _,vx,vy in vias:vb|=((X-vx)**2+(Y-vy)**2<.70**2)&((X-vx)**2+(Y-vy)**2>1e-10)
 return np.array(bmask),vb
def paint(seg,k,width,layer):
 x1,y1,x2,y2=seg;dx=x2-x1;dy=y2-y1
 zz=dx*dx+dy*dy
 minx=max(0,int((min(x1,x2)-width)/g)-1);maxx=min(nx,int((max(x1,x2)+width)/g)+3)
 miny=max(0,int((min(y1,y2)-width)/g)-1);maxy=min(ny,int((max(y1,y2)+width)/g)+3)
 xx=X[minx:maxx,miny:maxy];yy=Y[minx:maxx,miny:maxy]
 t=np.clip(((xx-x1)*dx+(yy-y1)*dy)/zz,0,1) if zz else 0
 mask=(xx-x1-t*dx)**2+(yy-y1-t*dy)**2<=(width/2+.035)**2
 occupied[layer,minx:maxx,miny:maxy][mask]=k
routes=[];vias=[]
def line(x1,y1,x2,y2,l,n,w):
 if math.hypot(x2-x1,y2-y1)<.00001:return
 t=p.PCB_TRACK(b);t.SetStart(pos(x1,y1));t.SetEnd(pos(x2,y2));t.SetLayer([p.F_Cu,p.B_Cu][l]);t.SetWidth(mm(w));t.SetNet(nets[n]);b.Add(t)
 paint((x1,y1,x2,y2),netid[n],w,l);routes.append([n,l,x1,y1,x2,y2,w])
def via(x,y,n):
 if [n,x,y] in vias:return
 t=p.PCB_VIA(b);t.SetPosition(pos(x,y));t.SetWidth(mm(.80));t.SetDrill(mm(.40));t.SetViaType(p.VIATYPE_THROUGH);t.SetLayerPair(p.F_Cu,p.B_Cu);t.SetNet(nets[n]);b.Add(t)
 for l in [0,1]:paint((x,y,x,y),netid[n],.8,l)
 vias.append([n,x,y])
# Path to another pin; grid 0.2 mm, 45 degree segments and layer transitions.
steps=[(1,0,1),(-1,0,1),(0,1,1),(0,-1,1),(1,1,1.414),(-1,1,1.414),(1,-1,1.414),(-1,-1,1.414)]
def findpath(a,c,n,w):
 mask,vblock=masks(netid[n],w)
 xx,yy=c['ix'],c['iy'];targets={(l,xx,yy) for l in c['layers']}
 starts=[(l,a['ix'],a['iy']) for l in a['layers']]
 def heu(x,y):
  dx,dy=abs(x-xx),abs(y-yy);return max(dx,dy)+.414*min(dx,dy)
 dist={};par={};heap=[]
 for s in starts:
  dist[s]=0;heapq.heappush(heap,(heu(s[1],s[2]),0,s))
 while heap:
  _,dd,u=heapq.heappop(heap)
  if dd!=dist[u]:continue
  if u in targets:
   path=[u]
   while u in par:u=par[u];path.append(u)
   return path[::-1]
  l,x,y=u
  for dx,dy,cost in steps:
   xn,yn=x+dx,y+dy
   if not (0<=xn<nx and 0<=yn<ny):continue
   v=(l,xn,yn)
   if mask[l,xn,yn] and v not in targets:continue
   if dx and dy and (mask[l,xn,y] or mask[l,x,yn]):continue
   d=dd+cost+(0.025 if (l==0 if n in ('IO1','IO4','IO47','IO15','IO16','IO17','3V3') else l==1) else 0) # prefer front minimally
   if d<dist.get(v,1e20):
    dist[v]=d;par[v]=u;heapq.heappush(heap,(d+heu(xn,yn),d,v))
  if not vblock[x,y]:
   v=(1-l,x,y);d=dd+15 # vias costly
   if d<dist.get(v,1e20):dist[v]=d;par[v]=u;heapq.heappush(heap,(d+heu(x,y),d,v))
 return None
def lay(path,a,c,n,w):
 # join exact pad centers to snapped grid; shorten collinear segments
 s=path[0];line(a['x'],a['y'],s[1]*g,s[2]*g,s[0],n,w)
 first=s;prev=s;direction=None
 for cur in path[1:]:
  if cur[0]!=prev[0]:
   line(first[1]*g,first[2]*g,prev[1]*g,prev[2]*g,prev[0],n,w)
   via(cur[1]*g,cur[2]*g,n);first=cur;direction=None
  else:
   dr=(cur[1]-prev[1],cur[2]-prev[2])
   if direction is not None and dr!=direction:
    line(first[1]*g,first[2]*g,prev[1]*g,prev[2]*g,prev[0],n,w);first=prev
   direction=dr
  prev=cur
 line(first[1]*g,first[2]*g,prev[1]*g,prev[2]*g,prev[0],n,w)
 line(prev[1]*g,prev[2]*g,c['x'],c['y'],prev[0],n,w)
# use Prim tree; for wide copper, use same-net branches at real pads
failed=[]
def route_net(n,wide=.32):
 pts=centers[n];tree=[pts[0]];left=pts[1:]
 while left:
  pairs=sorted([(math.hypot(a['x']-c['x'],a['y']-c['y']),ia,ic) for ia,a in enumerate(tree) for ic,c in enumerate(left)])
  ok=False
  for _,ia,ic in pairs[:min(18,len(pairs))]:
   a,c=tree[ia],left[ic]
   # wide trunks, SOIC parallel pins and resistor terminals use narrower necks
   w=wide
   if n=="V5":
    if a['ref'] in ('J7','J9','J10') or c['ref'] in ('J7','J9','J10'):w=.6
    elif a['ref']=='J2' or c['ref']=='J2':w=.85
   if any(q['ref'] in ('Q1','Q2','R1','R2','R3','R4','R5') for q in [a,c]):
    w=min(w,.55) if n in ('DRAIN','GND') else min(w,.35)
   path=findpath(a,c,n,w)
   if not path and w>.55:
    w=.55;path=findpath(a,c,n,w)
   if not path and w>.25:
    w=.25;path=findpath(a,c,n,w)
   if path:
    lay(path,a,c,n,w);tree.append(left.pop(ic));ok=True;break
  if not ok:
   failed.append((n,[(q['ref'],q['pin']) for q in left]));break
 print(n,'routed' if ok else 'unrouted',flush=True)
# Power nets before signal routing, GND last (additional ground plane).
# Route servo signal before the high-current connector fanout.
# Drain fan-out, 4 parallel SOIC drain pins into a broad top bus.
dp=[q for q in centers['DRAIN'] if q['ref']=='Q1']
for q in dp:line(q['x'],q['y'],32.0,q['y'],0,'DRAIN',.55)
line(32.0,min(q['y'] for q in dp),32.0,max(q['y'] for q in dp),0,'DRAIN',1.1)
anchor={'ref':'Q1_BUS','pin':'D','x':32.0,'y':48.0,'ix':160,'iy':240,'layers':[0]}
centers['DRAIN']=[anchor]+[q for q in centers['DRAIN'] if q['ref']!='Q1']
# V5 connector-to-connector trunk should be first.
centers['V5'].sort(key=lambda q:0 if q['ref']=='J3' else 1 if q['ref']=='J4' else 2)
# Source fan-out: separate pad-level short leads into common source bus and vias.
sp=[q for q in centers['GND'] if q['ref']=='Q1']
for q in sp:line(q['x'],q['y'],23.6,q['y'],0,'GND',.55)
line(23.6,min(q['y'] for q in sp),23.6,max(q['y'] for q in sp),0,'GND',1.1)
via(23.6,46.2,'GND');via(23.6,48.6,'GND')
centers['GND']=[{'ref':'Q1_BUS','pin':'S','x':23.6,'y':46.2,'ix':118,'iy':231,'layers':[0,1]}]+[q for q in centers['GND'] if q['ref']!='Q1']
route_net('3V3',.25)
route_net('BUZC',.25)
route_net('IO4',.25)
a=centers['GND'][0];c=next(q for q in centers['GND'] if q['ref']=='J3')
path=findpath(a,c,'GND',.9)
if path:lay(path,a,c,'GND',.9)
else: print('Power return broad connection pending',flush=True)
order=[('DRAIN',1.1),('V5',1.15),('IO4',.32),('3V3',.4),('IO1',.32),('IO47',.32),('GATE',.32),('BUZB',.32),('BUZC',.35),('FLOW5',.32),('IO9',.32),('IO5',.32),('IO6',.32),('IO7',.32),('IO15',.32),('IO16',.32),('IO17',.32),('IO18',.32)]
seed=int(os.environ.get('ROUTE_SEED','25'))
if seed:
 import random
 tail=[a for a in order[2:] if a[0] not in ('3V3','BUZC','IO4','FLOW5')];random.Random(seed).shuffle(tail);order=order[:2]+[('3V3',.32),('BUZC',.32),('IO4',.32),('FLOW5',.32)]+tail
order.append(('GND',.35))
for n,w in order:
 if n not in ('IO4','BUZC','3V3'):route_net(n,w)
for r,number in [('J11','1'),('J10','22'),('J1','1'),('J8','1'),('J2','1')]:
 for pad in fplist[r]['fp'].Pads():
  if pad.GetNumber()==number:pad.SetLocalZoneConnection(p.ZONE_CONNECTION_FULL)
# Bottom ground copper: polygon clips the mechanical washer clearances using rule areas.
for layer in [p.B_Cu,p.F_Cu]:
 z=p.ZONE(b);z.SetLayer(layer);z.SetNet(nets['GND']);z.SetLocalClearance(mm(.25));z.SetThermalReliefGap(mm(.25));z.SetThermalReliefSpokeWidth(mm(.45));z.SetMinThickness(mm(.25));z.SetPadConnection(p.ZONE_CONNECTION_THERMAL)
 o=z.Outline();o.NewOutline()
 for x,y in [(.55,.55),(W-.55,.55),(W-.55,H-.55),(.55,H-.55)]:o.Append(pos(x,y))
 b.Add(z)
for x,y in [(3.7,54.3),(41.3,5)]:
 z=p.ZONE(b);z.SetIsRuleArea(True)
 ls=p.LSET();ls.AddLayer(p.F_Cu);ls.AddLayer(p.B_Cu);z.SetLayerSet(ls)
 z.SetDoNotAllowCopperPour(True) if hasattr(z,'SetDoNotAllowCopperPour') else z.SetDoNotAllowZoneFills(True)
 z.SetDoNotAllowTracks(True);z.SetDoNotAllowVias(True);z.SetDoNotAllowPads(False);z.SetDoNotAllowFootprints(False)
 o=z.Outline();o.NewOutline()
 for t in np.linspace(0,2*np.pi,32,endpoint=False):o.Append(pos(x+3.0*math.cos(t),y+3.0*math.sin(t)))
 b.Add(z)
b.BuildConnectivity()
try:p.ZONE_FILLER(b).Fill(b.Zones())
except Exception as e:print('zone:',e)
p.SaveBoard(str(OUT/'Watering_B003_R01.kicad_pcb'),b)
geom={r:{k:v for k,v in d.items() if k!='fp'} for r,d in fplist.items()}
for r,d in fplist.items():
 box=d['fp'].GetBoundingBox(False,False);geom[r]['bbox']=[p.ToMM(box.GetX())-OFF[0],p.ToMM(box.GetY())-OFF[1],p.ToMM(box.GetWidth()),p.ToMM(box.GetHeight())]
(OUT/'placement.json').write_text(json.dumps({'width':W,'length':H,'origin':OFF,'footprints':geom,'pads':geometry,'routes':routes,'vias':vias,'failed':failed},indent=2))
print('FAILED',failed,'TRACES',len(routes),'VIAS',len(vias),flush=True)
