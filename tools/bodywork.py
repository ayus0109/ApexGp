"""Build the APEX aero package in Blender. Run with blender -b -t 2 -P tools/bodywork.py.
Uses a separate scene and never clears an open project. Dimensions are metres.
"""
from math import sin, cos, pi, sqrt
from pathlib import Path
import struct

import bpy
import bmesh
from mathutils import Vector

parts = ['Monocoque', 'Left wing', 'Right wing', 'Left upright', 'Right upright']
scene = bpy.data.scenes.new("Apex / Aero")
layers = [bpy.data.collections.new(n) for n in parts]
for layer in layers:
    scene.collection.children.link(layer)
materials = {}
palette = dict(Carbon="181b21", Graphite="30343d", Rubber="09090b", Enamel="f4f4ed",
               Titanium="a2a4aa", Gold="de9d45", Paint="df1527", Ceramic="645f59")
for name, rgb in palette.items():
    m = bpy.data.materials.new("Apex " + name)
    m.diffuse_color = [float((v/255)**2.2) for v in bytes.fromhex(rgb)] + [1.]
    m.metallic = .8 if name in ('Titanium','Gold') else .28
    m.roughness = .25 if name != 'Rubber' else .68
    materials[name] = m

def loft(layer, name, surface, rings, smooth=True):
    """Join matched contours with capped ends. Orient mirrored sections outside."""
    count = len(rings[0])
    verts = [(x, -z, y) for row in rings for x,y,z in row]
    faces = [tuple(reversed(range(count)))]
    for j in range(len(rings)-1):
        for i in range(count):
            a,b = j*count+i, j*count+(i+1)%count
            faces.append((a,b,b+count,a+count))
    faces.append(tuple(range(len(verts)-count, len(verts))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = smooth and len(f.verts)==4
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.materials.append(materials[surface])
    obj = bpy.data.objects.new(name, mesh)
    layers[layer].objects.link(obj)
    if layer in (3, 4):
        # Show the assembled position in Blender. The web mesh stays in hub space.
        obj.location = (-.846 if layer == 3 else .846, 1.694, .365)
    obj['finish'] = surface

def rod(layer, name, mat, a, b, radius, n=8, taper=1):
    u, v = Vector(a), Vector(b)
    axis = (v-u).normalized()
    side = axis.orthogonal().normalized()*radius
    up = axis.cross(side)
    loft(layer, name, mat, [[p + k*(side*cos(i*2*pi/n)+up*sin(i*2*pi/n))
                             for i in range(n)] for p,k in [(u,1),(v,taper)]])

# Smooth four-element aerofoil. Separate elements share the same twist law so
# the slot gaps survive the leading-edge sweep and the outboard washout.
def chord(s, flap, t):
    x = .074 + .907*t
    twist = sin(pi*t)**1.7
    start = -2.782 + .216*t*t + .135*flap
    length = (.202 if flap==0 else .164) - .038*t*t
    rise = (.047+.024*twist)*(1-.35*t**4)
    y = .09 + .032*t**5 + .052*flap + twist*.019*flap
    ring = []
    for i in range(16):
        a = 2*pi*i/16
        u = (1-cos(a))*.5
        thickness = (.016 if not flap else .012)*(1.35-u)*sin(a)
        ring.append((s*x, y + rise*(u**1.7-.06)+thickness, start + u*length))
    return ring

for s, k in [(-1,1),(1,2)]:
    for j, finish in enumerate(['Carbon','Graphite','Paint','Carbon']):
        loft(k, 'Front foil %d'%j, finish, [chord(s,j,i/20) for i in range(21)])
        for t in (.26,.78):
            a = chord(s,j,t)[5]
            if j:
                rod(k,'Flap hanger','Titanium',chord(s,j-1,t)[6],a,.005,6)
    outline = [(-2.61,.078),(-2.56,.171),(-2.45,.22),(-2.22,.303),
               (-2.05,.302),(-2.00,.251),(-2.034,.149),(-2.19,.093),(-2.48,.069)]
    loft(k,'Endplate','Paint',[[(s*x,y,z) for z,y in outline] for x in (.974,.993)], False)
    for y,w,c in [(.082,.048,'Carbon'),(.112,.022,'Enamel')]:
        loft(k,'Footplate',c,[[(s*x,y+v,z) for x,v in [(.982-w,0),(.997,0),(.997,.008),(.982-w,.013)]]
                              for z in (-2.55,-2.38,-2.17)], False)
    for z,h in [(-2.42,.151),(-2.28,.19),(-2.14,.225)]:
        rod(k,'Endplate fastener','Titanium',(s*.97,h,z),(s*.996,h,z),.009,8)
    # Upright parts pivot with the steering but do not spin with the tyre.
    # The origin is the wheel centre, prior to steering and vertical travel.
    def crown(angle, x, r):
        return s*x, r*cos(angle), r*sin(angle)
    def arch(label, mat, x1, x2, inner, outer, a, b):
        rings = []
        for i in range(23):
            p = i/22
            ang = a+(b-a)*p
            width = (x2-x1)*(.62+.38*sin(pi*p))
            rings.append([crown(ang,x,r) for x,r in [
                (x1,inner),(x1+width,inner+.004),(x1+width,outer),(x1,outer+.003)]])
        loft(k+2,label,mat,rings,False)
    arch('Wheel wake deflector','Carbon',-.197,-.116,.386,.394,-1.16,.78)
    arch('Outer lip','Enamel',-.147,-.133,.395,.398,-.81,.42)
    arch('Inner guide vane','Graphite',-.198,-.191,.26,.394,-.68,.55)
    arch('Vane edge','Paint',-.199,-.186,.393,.402,-1.13,.68)
    for t in (-.36,.29):
        rod(k+2,'Stay','Carbon',(-s*.191,0,0),crown(t,-.193,.32),.015)
        rod(k+2,'Vane bolt','Titanium',crown(t,-.205,.319),crown(t,-.19,.319),.007,6)
    rod(k+2,'Brake drum','Carbon',(-s*.168,0,0),(-s*.19,0,0),.134,32)
    rod(k+2,'Brake bell','Graphite',(-s*.19,0,0),(-s*.198,0,0),.09,24)
    rod(k+2,'Axle','Titanium',(-s*.2,0,0),(-s*.218,0,0),.034,10)
    for i in range(10):
        a = i*pi/5
        rod(k+2,'Bobbin','Gold',crown(a,-.198,.076),crown(a,-.203,.076),.008,6)
    for y in (.552,.625):
        rod(0,'Mirror stay','Carbon',(s*.308,y,-.458),(s*.609,.645,-.5),.008)
    for y in (.645,.735):
        rod(0,'Mirror blade','Graphite',(s*.435,y,-.484),(s*.66,y,-.484),.007)
    rod(0,'Mirror end','Carbon',(s*.651,.644,-.49),(s*.651,.738,-.49),.008)
    for j in range(6):
        z=-.54+.105*j
        rod(0,'Cockpit surround fastener','Titanium',(s*.312,.644,z),(s*.312,.649,z),.007,8)
    # Twin painted rails trace the top of the tapering nose.
    for start,width,mat in [(0,.041,'Carbon'),(.042,.006,'Enamel')]:
        rows=[]
        for z,w,lo,hi in [(-2.706,.112,.17,.27),(-2.32,.15,.15,.34),
                          (-1.63,.193,.23,.49),(-.99,.29,.19,.613),(-.633,.359,.125,.648)]:
            row=[]
            for offset,thick in [(start,0),(start+width,0),(start+width,.002),(start,.002)]:
                x = w*(.43+offset/.33)
                y = (hi+lo)/2+(hi-lo)*.5*(1-(x/w)**(2/.73))**(.73/2)
                row.append((s*x,y+.002+thick,z))
            rows.append(row)
        loft(0,'Chevron trim',mat,rows,False)
    for z,x,y in [(-.82,.092,.631),(-1.04,.081,.6),(-1.23,.072,.565)]:
        rod(0,'Quarter turn','Titanium',(s*x,y-.009,z),(s*x,y+.004,z),.009)
        rod(0,'Socket','Carbon',(s*x,y+.004,z),(s*x,y+.005,z),.004,6)
    # Chassis aerial bases and sprung antennae.
    x=s*.097
    rod(0,'Aerial seat','Rubber',(x,.603,-.926),(x,.637,-.926),.019,12,.64)
    rod(0,'Aerial ferrule','Titanium',(x,.637,-.926),(x,.653,-.926),.008)
    rod(0,'Radio antenna','Carbon',(x,.653,-.926),(x,.78 if s>0 else .744,-.908),.0035,6,.44)
rod(0,'Pitot pylon','Carbon',(0,.525,-1.372),(0,.651,-1.372),.011,10,.59)
rod(0,'Pitot tube','Titanium',(0,.65,-1.353),(0,.65,-1.479),.007,10,.48)

def export_package(blend_path, binary_path):
    # A local library keeps unrelated open scenes out of the generated asset.
    bpy.data.libraries.write(str(blend_path), {scene}, compress=True)
    with open(binary_path, 'wb') as out:
        out.write(b'AGP1')
        for layer in layers:
            verts, indices = {}, []
            for obj in layer.objects:
                mesh = obj.data
                mesh.calc_loop_triangles()
                normals = mesh.corner_normals
                for face in mesh.loop_triangles:
                    for i in face.loops:
                        v = mesh.vertices[mesh.loops[i].vertex_index].co
                        n = normals[i].vector
                        key = struct.pack('<3h3bB',*[round(a*10000) for a in (v.x,v.z,-v.y)],
                                          *[round(a*127) for a in (n.x,n.z,-n.y)],
                                          list(palette).index(obj['finish']))
                        indices.append(verts.setdefault(key,len(verts)))
            out.write(struct.pack('<II',len(verts),len(indices)))
            out.writelines(verts)
            out.write(struct.pack('<%dH'%len(indices),*indices))
            print(layer.name, len(verts), 'verts', len(indices)//3, 'triangles')

if __name__ == '__main__' and bpy.app.background:
    root = Path(__file__).resolve().parents[1]
    export_package(root/'models'/'ApexAero.blend',root/'src'/'aero.bin')
