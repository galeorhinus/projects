"""Run /usr/bin/python3 verify.py beside HA-THT-R01.kicad_pro. Requires KiCad 10 pcbnew and CLI."""
from pathlib import Path
import json,csv,subprocess,xml.etree.ElementTree as ET,tempfile,os
import pcbnew as p
os.chdir(Path(__file__).resolve().parent)
src=Path('c001.json')
if not src.is_file(): src=Path('../../circuits/C-WTR-R01/netlist.json')
logic=json.loads(src.read_text())['components']
expected={}
for ref,part in logic.items():
 for item in part['pins']:
  pin=item['pin']
  k=(ref,pin) if ref!='U1' else ({'L':'J10','R':'J11'}[pin[0]],pin[1:])
  assert k not in expected
  expected[k]='/'+item['net']
for r in ['J10','J11']:
 for i in range(1,23):
  expected.setdefault((r,str(i)),f'unconnected-({r}-Pad{i})')
with tempfile.TemporaryDirectory() as tmp:
 path=Path(tmp)/'nets.xml'
 subprocess.run(['kicad-cli','sch','export','netlist','--format','kicadxml','-o',str(path),'HA-THT-R01.kicad_sch'],check=True)
 sch={}
 for n in ET.parse(path).findall('nets/net'):
  for node in n.findall('node'):
   k=(node.get('ref'),node.get('pin'));assert k not in sch
   sch[k]=n.get('name')
 assert sch==expected,set(sch.items())^set(expected.items())
b=p.LoadBoard('HA-THT-R01.kicad_pcb')
pcb={};holes=[];footprints={}
for f in b.GetFootprints():
 ref=f.GetReference()
 assert ref not in footprints
 footprints[ref]=f
 for pad in f.Pads():
  num=pad.GetNumber();key=ref,num
  if num:
   assert key not in pcb and pad.GetAttribute()==p.PAD_ATTRIB_PTH
   pcb[key]=pad.GetNetname()
  x,y=p.ToMM(pad.GetPosition());drill=p.ToMM(pad.GetDrillSize())[0]
  holes.append([ref,num,round(x-50,4),round(y-50,4),round(drill,3),pad.GetNetname().lstrip('/') if not pad.GetNetname().startswith('unconnected-') else 'NC'])
assert pcb==expected,set(pcb.items())^set(expected.items())
assert b.GetCopperLayerCount()==2 and len(footprints)==21 and len(holes)==94
assert abs(p.ToMM(footprints['J11'].GetPosition().x-footprints['J10'].GetPosition().x)-25.40)<1e-6
assert all(footprints[r].GetValue()==d['value'] for r,d in logic.items() if r!='U1' and 'value' in d)
with open('Hole_map.csv','w',newline='') as fh:
 w=csv.writer(fh);w.writerow(['Ref','Pin','X from left mm','Y from top mm','Drill mm','Net']);w.writerows(sorted(holes,key=lambda a:(a[0],int(a[1] or 0))))
subprocess.run(['kicad-cli','sch','erc','--exit-code-violations','-o','erc.txt','HA-THT-R01.kicad_sch'],check=True)
subprocess.run(['kicad-cli','pcb','drc','--schematic-parity','--refill-zones','--all-track-errors','--exit-code-violations','--format','json','-o','drc.json','HA-THT-R01.kicad_pcb'],check=True)
d=json.loads(Path('drc.json').read_text())
assert not any(d[k] for k in ('violations','unconnected_items','schematic_parity'))
active=[n for n in expected.values() if n.startswith('/')]
assert (len(active),len(set(active)),len(expected)-len(active))==(64,19,27)
print('PASS | C001 R01 vs schematic vs board | 64 terminals on 19 nets, 27 individual NC contacts, 91 plated component holes + 3 NPTH.')
