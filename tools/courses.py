"""Author all ten course meshes in Blender using the simulation's path samples.

Run blender --background --factory-startup --python tools/courses.py.
Each scene uses metric dimensions. X and Z in Blender are right and up.
"""
import bpy
import json
from pathlib import Path
import struct
import subprocess

# The strip cross-sections describe the exact edge of each surface in metres,
# from the centreline, with local heights and UV repeat distance. The renderer
# shares these sections across the courses instead of storing duplicate vertices.
SECTIONS = [
    ('Road', -7.6, 0, 7.6, 0, 0, 1),
    ('Kerb', 7.45, .018, 8.52, .065, 5, 1),
    ('Turf', 8.52, .061, 9.1, .012, 6, 1),
    ('Grass', 8.51, 0, 32, -.22, 15, 2),
    ('Grass', 32, -.22, 70, 2, 20, 3),
    ('Steel', 11.95, 0, 11.95, .92, 6, 1),
    ('Steel', 11.88, .1, 11.95, .25, 6, 1),
    ('Steel', 11.88, .39, 11.95, .54, 6, 1),
    ('Steel', 11.88, .68, 11.95, .83, 6, 1),
    ('Fence', 12, .88, 12, 3.15, 1.65, 1.32),
]
COLORS = {'Road':(.075,.079,.086), 'Kerb':(.77,.008,.013),
          'Turf':(.02,.23,.14), 'Grass':(.115,.17,.038),
          'Steel':(.24,.26,.28), 'Fence':(.08,.095,.12),
          'Porcelain':(.85,.85,.78)}

def make_surface(scene, points, section, sign, palette):
    surface, xa, ya, xb, yb, repeat, across = section
    count = len(points)
    label = ('Left ' if sign < 0 else 'Right ') + surface if xa > 0 else surface
    coords, faces = [], []
    for i,(x,y,z,rx,rz) in enumerate(points):
        for offset,h in [(xa,ya),(xb,yb)]:
            coords.append((x*.001+offset*rx*sign*1.e-6, -z*.001-offset*rz*sign*1.e-6, y*.001+h))
        a = i*2
        b = (i+1)%count*2
        faces.append((a,a+1,b+1,b) if sign>0 else (a,b,b+1,a+1))
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata(coords, [], faces)
    mesh.update()
    mesh.materials.append(palette[surface])
    if surface == 'Kerb':
        mesh.materials.append(palette['Porcelain'])
        mesh.polygons.foreach_set('material_index',
            [int((i+.5)*scene['length_m']/count/(repeat*.5))%2 for i in range(count)])
    obj = bpy.data.objects.new(label, mesh)
    obj['offset_a_m'] = sign * xa
    obj['offset_b_m'] = sign * xb
    obj['uv_period_m'] = repeat or scene['length_m']/106
    obj['uv_width'] = across
    if surface == 'Fence':
        obj.display_type = 'WIRE'
    scene.collection.objects.link(obj)
    return mesh

def pack_surface(out, mesh):
    # Left and right paved edges use 1 mm units and signed 16-bit deltas.
    # Adjacent sections are never more than 3 m apart vertically or laterally.
    last = [0]*6
    for i in range(0,len(mesh.vertices),2):
        pos = []
        for v in mesh.vertices[i:i+2]:
            pos.extend(round(c*1000) for c in (v.co.x,v.co.z,-v.co.y))
        out.write(struct.pack('<6h',*(a-b for a,b in zip(pos,last))))
        last = pos

def export_courses(blend_path, bin_path):
    palette = {}
    for label,rgb in COLORS.items():
        mat = bpy.data.materials.new(label)
        mat.diffuse_color = (*rgb,1)
        mat.roughness = .36 if label == 'Steel' else .72
        mat.metallic = .75 if label == 'Steel' else 0
        palette[label] = mat
    scenes = set()
    with open(bin_path,'wb') as out:
        out.write(struct.pack('<4sHH',b'GPV1',len(SECTIONS),len(courses)))
        for label,*section in SECTIONS:
            out.write(struct.pack('<8s6f',label.encode(),*section))
        for course in courses:
            scene = bpy.data.scenes.new(course['name'])
            scene.unit_settings.system = 'METRIC'
            scenes.add(scene)
            scene['length_m'] = course['length']
            pts = course['samples']
            asphalt = make_surface(scene,pts,SECTIONS[0],1,palette)
            for section in SECTIONS[1:]:
                for side in (-1,1):
                    make_surface(scene,pts,section,side,palette)
            out.write(struct.pack('<24sIf',course['name'].encode(),len(pts),course['length']))
            pack_surface(out,asphalt)
            print(course['name'],len(pts),'stations',len(scene.objects),'meshes')
    bpy.data.libraries.write(str(blend_path), scenes, compress=True, fake_user=True)

if __name__ == '__main__' and bpy.app.background and 'courses' not in globals():
    root = Path(__file__).resolve().parents[1]
    courses = json.loads(subprocess.check_output(['node',str(root/'tools'/'course-samples.js')]))
    export_courses(root/'models'/'Courses.blend',root/'src'/'circuits'/'venues.bin')
