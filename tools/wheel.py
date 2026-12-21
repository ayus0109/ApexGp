"""Run in background Blender to produce the editable model and packed web mesh.
Front faces Blender -Y. Distances are in millimetres before export.
"""
import bpy
import math
import struct
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
palette = {}
def part(name, color):
    obj = bpy.context.object
    obj.name = name
    if color not in palette:
        mat = bpy.data.materials.new(color)
        mat.diffuse_color = [float((int(color[i:i+2], 16)/255)**2.2) for i in (0,2,4)]+[1.]
        palette[color] = mat
    obj.data.materials.append(palette[color])
    return obj

def pad(name,c,x,y,z,w,h,d,b=0,a=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x,-d,y))
    obj=part(name,c)
    obj.dimensions=(w,z,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.rotation_euler[1]=a
    if b:
        mod=obj.modifiers.new('Radius','BEVEL')
        mod.width=b
        mod.segments=3
        mod.harden_normals=True

def disc(c,x,y,d,r,h,n=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=(x,-d,y),rotation=(math.pi/2,0,0))
    part('Switch',c)

def grip(c,x,y,d,w,h,l,a):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18,ring_count=12,location=(x,-d,y))
    obj=part('Glove',c)
    obj.scale=(w,l,h)
    obj.rotation_euler[1]=a
    for p in obj.data.polygons: p.use_smooth=True

dark='0c1018'
edge='343943'
red='e2121b'
white='f4f4ea'
pad('Base',edge,0,0,35,204,167,0,13)
pad('Carbon',dark,0,0,33,201,164,3,12)
pad('Instrument surround','454854',0,25,7,141,99,20,3)
pad('LCD',dark,0,25,7,138,96,21,3)
disc(dark,0,0,-40,45,50)
for s in (-1,1):
    pad('Grip',dark,s*142,0,37,39,152,2,17,-s*.08)
    for t in (-1,1):
        pad('Spoke',dark,s*109,t*57,32,90,40,0,12)
        pad('Shifter',edge,s*113,t*35,7,58,52,-35,3)
        for x in (64,94):
            disc('a4abaf',x*s,73*t,21,3,3,12)
            disc(dark,x*s,73*t,23,1.65,2,6)
    for j,c in enumerate(([red,'2fabff','dcff00',white] if s<0 else ['01eb92','ff981b','ad4aff',red])):
        y=58-26*j
        disc('5f6368',s*84,y,22,11,7)
        disc(dark,s*84,y,26,10,4)
        disc(c,s*84,y,29,8,7)
        pad('Button mark',dark,s*84,y,1,7,2,33)
        if j%2: pad('Plus',dark,s*84,y,1,2,7,33)
    grip(red,s*155,-6,17,39,58,36,.14*s)
    grip(dark,s*148,-22,39,27,39,13,.27*s)
    for i in range(4):
        grip(red,s*140,37-i*22,3,35,13,28,s*.09)
        grip(white,s*160,40-i*21,26,20,3,9,s*.23)
    grip(red,s*128,13,39,17,38,15,-s*.73)
    grip(white,s*112,30,39,12,14,14,-s*.73)
    pad('Cuff',red,s*168,-75,76,79,95,36,22,-s*.23)
    pad('Wrist strap',dark,s*166,-65,79,81,29,36,13,-s*.23)
    pad('Embroidery',white,s*166,-65,4,51,6,76,1,-s*.23)

for x,c in zip((-62,0,62),('15c3ff','ffdc2a','ff1731')):
    disc(c,x,-47,21,23,4,36)
    disc(dark,x,-47,25,21,6,36)
    for i in range(12):
        a=i*math.pi/6
        pad('Index',white,x+18*math.sin(a),-47+18*math.cos(a),2,1.7,4,29,0,a)
    disc(edge,x,-47,32,14,15,12)
    pad('Rotary',dark,x,-47,13,13,31,40,4,x*.012)
    pad('Pointer',white,x,-47,3,3,23,47,1,x*.012)

(root/'models').mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models'/'ApexWheel.blend'))
graph=bpy.context.evaluated_depsgraph_get()
verts={}
indices=[]
for raw in bpy.context.scene.objects:
    o=raw.evaluated_get(graph)
    m=o.data
    m.calc_loop_triangles()
    mat=o.matrix_world
    nm=mat.to_3x3().inverted().transposed()
    color=bytes.fromhex(m.materials[0].name)
    for t in m.loop_triangles:
        for i in t.loops:
            v=mat@m.vertices[m.loops[i].vertex_index].co
            n=(nm@m.corner_normals[i].vector).normalized()
            key=struct.pack('<3h3b3s',*[round(a*100) for a in (v.x,v.z,-v.y)],*[round(a*127) for a in (n.x,n.z,-n.y)],color)
            indices.append(verts.setdefault(key,len(verts)))
with (root/'src'/'wheel.bin').open('wb') as f:
    f.write(struct.pack('<I',len(verts)))
    f.writelines(verts.keys())
    f.write(struct.pack('<%dH'%len(indices),*indices))
print('Wheel vertices',len(verts),'triangles',len(indices)//3)
