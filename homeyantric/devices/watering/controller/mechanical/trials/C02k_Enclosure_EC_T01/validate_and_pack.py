"""Validate binary STL topology and assemble a standards-based multipart 3MF."""
from pathlib import Path
from struct import unpack_from
from collections import Counter, defaultdict
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256
from math import sqrt
import xml.etree.ElementTree as ET

out=Path.cwd()/'print'
names=['C02k_EC_T01_PETG_Coupon','C02k_EC_T01_PLA_Inserts']
def sub(a,b): return tuple(x-y for x,y in zip(a,b))
def cross(a,b): return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def dot(a,b): return sum(x*y for x,y in zip(a,b))
def load_mesh(path):
    raw=path.read_bytes(); n=unpack_from('<I',raw,80)[0]
    assert len(raw)==84+50*n
    verts=[]; vid={}; faces=[]
    for i in range(n):
        v=unpack_from('<12fH',raw,84+50*i)[3:12]
        f=[]
        for p in (tuple(v[:3]),tuple(v[3:6]),tuple(v[6:])):
            if p not in vid: vid[p]=len(verts); verts.append(p)
            f.append(vid[p])
        assert len(set(f))==3
        a,b,c=(verts[j] for j in f)
        assert sqrt(dot(cross(sub(b,a),sub(c,a)),cross(sub(b,a),sub(c,a))))>1e-8
        faces.append(tuple(f))
    assert len(set(tuple(sorted(f)) for f in faces))==n
    ed=defaultdict(list)
    for i,f in enumerate(faces):
        for a,b in zip(f,f[1:]+f[:1]): ed[tuple(sorted((a,b)))].append((i,a,b))
    assert all(len(e)==2 and e[0][1:]==e[1][1:][::-1] for e in ed.values())
    nbr=defaultdict(set)
    for a,b in ed.values(): nbr[a[0]].add(b[0]); nbr[b[0]].add(a[0])
    pending=set(range(n)); volumes=[]
    while pending:
        stack=[pending.pop()]; comp=[]
        while stack:
            i=stack.pop(); comp.append(i)
            for j in nbr[i]&pending: pending.remove(j); stack.append(j)
        volume=sum(dot(verts[faces[i][0]],cross(verts[faces[i][1]],verts[faces[i][2]]))/6 for i in comp)
        assert volume>0; volumes.append(volume)
    bounds=[(min(p[i] for p in verts),max(p[i] for p in verts)) for i in range(3)]
    print(path.name,'triangles',n,'components',len(volumes),'volume',volumes,'bounds',bounds,'SHA256',sha256(raw).hexdigest())
    return verts,faces,bounds,len(volumes)

meshes=[load_mesh(out/(n+'.stl')) for n in names]
assert meshes[0][3]==1 and meshes[1][3]==2
assert abs(meshes[0][2][2][0])<1e-6 and abs(meshes[1][2][2][0]-18.5)<1e-6
# Material models must retain their common origin. Generic 3MF with a parent
# assembly and two named mesh objects, each with a distinct base material.
ns='http://schemas.microsoft.com/3dmanufacturing/core/2015/02'
ET.register_namespace('',ns)
def tag(s): return '{'+ns+'}'+s
root=ET.Element(tag('model'),{'unit':'millimeter','xml:lang':'en-US'})
res=ET.SubElement(root,tag('resources'))
mat=ET.SubElement(res,tag('basematerials'),{'id':'1'})
ET.SubElement(mat,tag('base'),{'name':'PETG coupon','displaycolor':'#6F8B9DFF'})
ET.SubElement(mat,tag('base'),{'name':'PLA sacrificial supports','displaycolor':'#FFB14AFF'})
for i,(verts,faces,_,_) in enumerate(meshes):
    obj=ET.SubElement(res,tag('object'),{'id':str(i+2),'type':'model','name':names[i],'pid':'1','pindex':str(i)})
    mesh=ET.SubElement(obj,tag('mesh')); vs=ET.SubElement(mesh,tag('vertices'))
    for x,y,z in verts: ET.SubElement(vs,tag('vertex'),{'x':str(x),'y':str(y),'z':str(z)})
    ts=ET.SubElement(mesh,tag('triangles'))
    for a,b,c in faces: ET.SubElement(ts,tag('triangle'),{'v1':str(a),'v2':str(b),'v3':str(c)})
obj=ET.SubElement(res,tag('object'),{'id':'4','type':'model','name':'PCB Fit Coupon - two materials'})
comps=ET.SubElement(obj,tag('components'))
for id in ('2','3'): ET.SubElement(comps,tag('component'),{'objectid':id})
build=ET.SubElement(root,tag('build')); ET.SubElement(build,tag('item'),{'objectid':'4'})
types='''<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'''
rels='''<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'''
p=out/'C02k_EC_T01_PCB_Fit_Coupon.3mf'
with ZipFile(p,'w',ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml',types)
    z.writestr('_rels/.rels',rels)
    z.writestr('3D/3dmodel.model',ET.tostring(root,encoding='utf-8',xml_declaration=True))
with ZipFile(p) as z:
    assert z.testzip() is None
    recreated=ET.fromstring(z.read('3D/3dmodel.model'))
    assert len(recreated.findall('.//'+tag('component')))==2
print(p.name, 'two named material meshes, common origin; valid ZIP/XML')
