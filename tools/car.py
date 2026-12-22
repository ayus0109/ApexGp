"""Editable R27 race car and compressed runtime geometry. Units are metres.

blender -b --factory-startup -t 2 -P tools/car.py
The front wings and the steering wheel use the existing aero and wheel packs
in the game. They are assembled here too for the full Blender scene.
"""
import struct
from math import pi, cos, sin
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

# Bridge runs after tools/bodywork.py in its own command. The CLI imports the
# same isolated aero scene without executing its standalone export.
if 'layers' not in globals():
    import runpy
    source = Path(__file__).resolve()
    aero = runpy.run_path(str(source.with_name('bodywork.py')))
    scene, layers, materials, palette = [aero[k] for k in ('scene','layers','materials','palette')]
    steering_data = (source.parents[1]/'src'/'wheel.bin').read_bytes()
scene.name = 'R27 - Grand Prix'
scene.unit_settings.system = 'METRIC'
groups = {}
origin = {}
paint_codes = list(palette)

def group(key):
    if key not in groups:
        groups[key] = bpy.data.collections.new(key)
        scene.collection.children.link(groups[key])
    return groups[key]

def mesh_part(batch,name,finish,rows,cap=True,smooth=True,uv=None):
    """Recalculate outward winding for mirrored components and split UV seams."""
    cols, count = len(rows[0]), len(rows)
    vertices = [(x,-z,y) for row in rows for x,y,z in row]
    cells = []
    for i in range(count-1):
        for j in range(cols):
            a = i*cols + j
            b = i*cols + (j+1)%cols
            cells.append((a,b,b+cols,a+cols))
    if cap=='wrap':
        for j in range(cols):
            a=(count-1)*cols+j
            b=(count-1)*cols+(j+1)%cols
            cells.append((a,b,(j+1)%cols,j))
    elif cap:
        cells.extend([tuple(reversed(range(cols))),tuple(range((count-1)*cols,count*cols))])
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], cells)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for face in bm.faces:
        face.smooth = smooth and len(face.verts)==4
    bm.to_mesh(data)
    bm.free()
    data.update()
    if uv:
        tex=data.uv_layers.new(name='R27')
        for face in data.polygons:
            seam = 0 in (j%cols for j in face.vertices) and (cols-1) in (j%cols for j in face.vertices)
            for idx in face.loop_indices:
                k = data.loops[idx].vertex_index
                i,j = divmod(k,cols)
                u = 1 if j==0 and seam else j/cols
                tex.data[idx].uv=uv(u,i/(count-1),rows[i][j])
    data.materials.append(materials[finish])
    obj=bpy.data.objects.new(name,data)
    group(batch).objects.link(obj)
    obj['finish']=finish
    if batch in origin:
        x,y,z=origin[batch]
        obj.location=(x,-z,y)
    return obj

def oval(a,p):
    return (1 if a>0 else -1)*abs(a)**p

def shell(batch,name,finish,profiles,p=.72,n=36,side=1):
    rows=[]
    for z,w,low,high,*mid in profiles:
        ring=[]
        for i in range(n):
            a=2*pi*i/n
            ring.append((side*(mid[0] if mid else 0)+w*oval(cos(a),p),
                         (low+high)*.5+(high-low)*.5*oval(sin(a),p),z))
        rows.append(ring)
    return mesh_part(batch,name,finish,rows,uv=lambda u,v,q:(u,v))

def strut(name,finish,a,b,r,depth=1,n=8,batch='Hardware',taper=1):
    A,B=Vector(a), Vector(b)
    t=(B-A).normalized()
    u=t.cross(Vector((0,1,0)))
    if u.length<.001: u=t.orthogonal()
    u.normalize()
    v=t.cross(u)
    rows=[[p + k*r*(u*depth*cos(2*pi*i/n)+v*sin(2*pi*i/n)) for i in range(n)]
          for p,k in ((A,1),(B,taper))]
    mesh_part(batch,name,finish,rows)

def block(name,finish,x,y,z,w,h,d,batch='Hardware',tilt=0,sweep=0):
    return mesh_part(batch,name,finish,[
        [(x+u*w/2,y+v*h/2+tilt*t*d/2,z+t*d/2+sweep*u*w/2)
          for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]] for t in (-1,1)],smooth=False)

def bands(name,finish,z,profiles,batch='Hardware',n=40):
    return mesh_part(batch,name,finish,[[(r*cos(i*2*pi/n),.548+r*sin(i*2*pi/n),z+d)
        for i in range(n)] for d,r in profiles])

shell('Body','Survival cell and nose','Paint',[
 (-2.764,.009,.2,.222),(-2.746,.073,.18,.255),(-2.71,.112,.17,.27),
 (-2.32,.15,.15,.34),(-1.63,.193,.23,.49),(-.99,.29,.19,.613),
 (-.63,.359,.125,.648),(-.596,.36,.12,.628),(-.574,.36,.12,.515),
 (-.54,.36,.12,.38),(.19,.377,.12,.38),(.31,.37,.12,.64),(.68,.355,.12,.67),
 (1.31,.304,.115,.53),(1.66,.242,.138,.478),(1.9,.2,.2,.45),(2.15,.04,.27,.39)],.73,56)
shell('Hardware','Venturi edge deck','Carbon',[
 (-1.52,.15,.13,.17),(-1.26,.32,.109,.18),(-.93,.667,.071,.163),
 (-.726,.841,.056,.147),(-.57,.885,.054,.123),(.61,.883,.05,.102),
 (1.22,.86,.055,.126),(1.39,.66,.074,.132),(1.5,.55,.08,.14),
 (1.95,.505,.113,.173),(2.31,.48,.14,.24)],.23)
shell('Hood','Engine cowling','Paint',[
 (.22,.079,.44,.775),(.299,.168,.4,.934),(.384,.225,.37,1.015),
 (.465,.232,.367,1.024),(.57,.217,.35,1.021),(.764,.205,.35,.975),
 (1.07,.175,.34,.873),(1.34,.143,.333,.778),(1.62,.12,.34,.685),
 (2.03,.068,.335,.54),(2.14,.028,.38,.416)],.74,44)
shell('Body','Dorsal blade','Paint',[(.47,.01,.8,1.02),(.7,.015,.69,1),
 (1.68,.011,.5,.798),(1.743,.009,.5,.766),(1.76,.008,.5,.55)],.5,12)
shell('Hardware','Airbox lip','Carbon',[(.248,.119,.834,.986),(.29,.152,.802,1.001),
 (.36,.146,.805,1.009)],.77,24)
shell('Hardware','Ram air throat','Rubber',[(.243,.106,.84,.979),(.255,.113,.829,.987)],.84,24)
block('Camera support','Carbon',0,1.074,.49,.029,.113,.038)
shell('Body','Camera fairing','Paint',[(.44,.157,1.105,1.142),(.455,.18,1.098,1.152),
 (.496,.181,1.098,1.152),(.539,.164,1.126,1.143)],.56,16)
block('Cockpit tub','Rubber',0,.395,-.17,.557,.067,.79)
block('Instrument bulkhead','Carbon',0,.486,-.546,.555,.225,.05)
# A continuous rolled titanium halo, swept on parallel cross-sections.
control=[Vector(q) for q in [(-.32,.63,.197),(-.3,.816,-.048),(-.207,.855,-.456),
 (0,.854,-.556),(.207,.855,-.456),(.3,.816,-.048),(.32,.63,.197)]]
arc=[]
for k in range(72):
    j=k//12
    t=(k%12)/12
    a,b,c,d=control[max(0,j-1)],control[j],control[j+1],control[min(6,j+2)]
    arc.append(b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(-a+3*b-3*c+d))))
arc.append(control[-1])
rings=[]
for i,p in enumerate(arc):
    direction=(arc[min(i+1,72)]-arc[max(0,i-1)]).normalized()
    side=direction.cross(Vector((0,1,0))).normalized()
    up=side.cross(direction)
    rings.append([p+.024*(side*sin(j*pi/8)+up*cos(j*pi/8)) for j in range(16)])
mesh_part('Halo','Roll hoop','Carbon',rings,uv=lambda u,v,q:(v,u))
strut('Halo pillar','Carbon',(0,.854,-.556),(0,.608,-.73),.022,1.13,14)
for s in (-1,1):
    strut('Shoulder bolster','Carbon',(s*.249,.48,-.608),(s*.254,.49,.31),.058,1.19)
    shell('Body','Cockpit rim','Paint',[
      (-.66,.052,.357,.625,.285),(-.44,.075,.318,.65,.302),(-.08,.076,.292,.658,.308),
      (.17,.064,.318,.665,.307),(.31,.048,.36,.724,.278)],.62,18,s)
    strut('Headrest rail','Carbon',(s*.242,.637,-.538),(s*.24,.662,.16),.022)
    shell('Pods','Undercut cooling duct','Paint',[
      (-.634,.124,.379,.48,.494),(-.588,.193,.325,.513,.522),(-.548,.224,.285,.524,.531),
      (-.423,.242,.246,.551,.552),(-.271,.251,.203,.566,.558),(-.119,.254,.165,.566,.553),
      (.079,.252,.153,.556,.544),(.236,.25,.144,.534,.535),(.51,.244,.131,.486,.513),
      (.751,.221,.125,.407,.481),(1.044,.203,.124,.314,.416),(1.26,.182,.126,.246,.377),
      (1.47,.096,.12,.193,.326),(1.61,.036,.12,.168,.31)],.64,36,s)
    shell('Hardware','Radiator inset','Rubber',[
      (-.647,.15,.384,.488,.528),(-.605,.179,.363,.493,.536),(-.575,.175,.36,.482,.537)],.52,22,s)
    for j in range(3):
        strut('Splitter blade','Graphite',(s*.386,.399+j*.032,-.648),
              (s*.671,.399+j*.032,-.648),.002,2)
    for j in range(8):
        z=.001+j*.06
        y=.559-.0078*j-.00088*j*j
        block('Louvre cavity','Rubber',s*(.538-j*.009),y,z,.196,.012,.04,tilt=-.15,sweep=-s*.19)
        block('Louvre tip','Graphite',s*(.538-j*.009),y+.008,z-.016,.202,.009,.014,tilt=.2,sweep=-s*.19)
    block('Cooling duct stripe','Enamel',s*.576,.566,-.218,.167,.008,.039,sweep=-s*.17)
    strut('Edge wing','Carbon',(s*.862,.134,-.87),(s*.863,.11,1.17),.016,1.6)
    strut('Edge accent','Enamel',(s*.865,.143,-.787),(s*.867,.13,.55),.006)
    for j in range(3):
        x=s*(.414+.126*j)
        strut('Floor fence','Carbon',(x,.127,-.974),(x+s*.109,.147,-.552),.029,.19)
    strut('Mirror stalk','Carbon',(s*.26,.56,-.583),(s*.536,.684,-.51),.013,1.58)
    shell('Body','Mirror nacelle','Paint',[
      (-.564,.068,.668,.718,.544),(-.536,.114,.645,.735,.544),
      (-.486,.119,.643,.737,.544),(-.459,.111,.652,.73,.544)],.53,20,s)
    block('Mirror gasket','Carbon',s*.544,.69,-.455,.205,.065,.021)
    block('Mirror glass','Titanium',s*.544,.69,-.448,.177,.048,.012)
    for z in (-1.694,1.762):
        for h in (.198,.452):
            for sign in (-1,1):
                mount=.328 if z<0 and sign<0 and h>.3 else h
                strut('Wishbone','Carbon',(s*.109,mount,z+.43*sign),(s*.791,h-.016,z),.017,2.13,10)
            strut('Bearing cap','Graphite',(s*.62,h-.016,z),(s*.676,h-.016,z),.032,1.3)
        strut('Push rod','Titanium',(s*.161,.498,z+.2),(s*.813,.256,z),.013,1.08)
        strut('Push rod sleeve','Carbon',(s*.225,.474,z+.18),(s*.737,.284,z+.024),.017,1.25)
        strut('Toe link','Carbon',(s*.125,.294,z+.204),(s*.803,.289,z+.121),.012,1.85)
    # Rear wing supports, sculpted endplates and diffuser strakes.
    outline=[(1.928,.492),(1.915,.846),(1.936,.94),(1.978,1.007),(2.042,1.043),
             (2.36,1.043),(2.421,.68),(2.363,.54),(2.195,.478)]
    mesh_part('Rear','Rear endplate','Paint',[[(s*x,y,z) for z,y in outline] for x in (.548,.576)], smooth=False)
    strut('Wing swan neck','Carbon',(s*.12,.31,1.999),(s*.154,.778,2.197),.021,2)
    strut('Wing brace','Titanium',(s*.205,.332,1.87),(s*.19,.718,2.172),.012)
    strut('Wing stay','Carbon',(s*.54,.438,2.187),(s*.57,.89,2.264),.022)
    for j in range(3):
        block('Endplate slot','Carbon',s*.55,.549+j*.047,2.39,.045,.012,.092,tilt=.24)
    block('Hinge','Titanium',s*.558,.939,2.346,.023,.024,.024)
    block('Lamp frame','Rubber',s*.556,.746,2.418,.044,.192,.02)
    block('Rear tunnel','Rubber',s*.319,.177,2.265,.36,.194,.16,tilt=.16)
    for j in range(5):
        x=s*(.113+j*.104)
        block('Diffuser fence','Carbon',x,.141,2.14,.014,.168,.556,tilt=.215)
        block('Venturi trailing lip','Graphite',x,.205,2.268,.051,.013,.256,tilt=.17)
    for j in range(2):
        strut('Damper','Titanium',(s*(.184+j*.029),.255,2.27),(s*.452,.42,1.78),.009)
        strut('Pull rod','Carbon',(s*.141,.506,2.04),(s*.713,.356+j*.092,1.828),.016,1.5)
    strut('Cowl pinstripe','Enamel',(s*.115,.918,.706),(s*.078,.741,1.287),.009)
    strut('Cowl spine','Carbon',(s*.103,.92,.705),(s*.064,.741,1.287),.008)

def foil(batch,finish,y,z,width,depth,rise,curve,thickness):
    rows=[]
    for i in range(37):
        x=i/18-1
        row=[]
        for j in range(14):
            a=j*pi/7
            u=(1-cos(a))/2
            row.append((x*width,y+rise*u+curve*x**6-.084*u*(1-u)+thickness*sin(a),
                        z+depth*u-.074*x**6-.012*sin(pi*u)-.005*sin(a)))
        rows.append(row)
    mesh_part(batch,'Rear wing plane',finish,rows,uv=lambda u,v,q:(v,(1-cos(2*pi*u))/2))
foil('Hardware','Carbon',.689,1.975,.575,.375,.132,.121,.014)
foil('Flap','Carbon',.824,2.342,.555,.057,.17,.046,.007)
foil('Lip','Paint',.994,2.399,.56,.015,.017,.046,.003)
foil('Hardware','Graphite',.38,2.156,.55,.24,.078,.069,.01)
foil('Hardware','Carbon',.343,2.182,.55,.18,.04,.078,.01)
block('DRS actuator','Carbon',0,.837,2.048,.073,.054,.247,tilt=.15)
strut('Actuation piston','Titanium',(0,.869,2.134),(0,.926,2.295),.009)
block('Gearbox tail','Rubber',0,.226,2.37,.14,.211,.145)
bands('Ceramic sleeve','Ceramic',2.046,[(0,.084),(.17,.092),(.215,.087)])
bands('Heat stain','Gold',2.25,[(0,.088),(.036,.09)])
bands('Tailpipe lip','Titanium',2.284,[(0,.091),(.015,.096),(.028,.09)])
bands('Exhaust lumen','Rubber',2.311,[(0,.079),(.002,.082)])
# Helmet striped shell and iridescent visor are independent of the chassis.
for name,mat,r,h,z,y in [('Helmet','Enamel',.155,.162,.081,.724),('Crown','Paint',.158,.117,.082,.773),
                          ('Visor','Gold',.156,.066,-.003,.742)]:
    shell('Helmet',name,mat,[(z-(.103 if name=='Visor' else .166)*cos(a*pi/14),
          max(.001,r*sin(a*pi/14)),y-h*max(.01,sin(a*pi/14)),y+h*max(.01,sin(a*pi/14))) for a in range(15)],1,20)
for x,w,mat in [(0,.057,'Enamel'),(0,.012,'Carbon')]:
    rad=.12 if w>.03 else .122
    shell('Helmet','Helmet stripe',mat,[(.082-.17*cos(i*pi/12),w,.785,.79+rad*sin(i*pi/12))
          for i in range(13)],.52,8)
# Revolved tyres and machined rims use local axes, with linked copies opposite.
for key,width,z,axle in [('Front',.327,-1.694,.846),('Rear',.414,1.762,.812)]:
    for suffix in ('Tread','Face','Rim'):
        origin[key+suffix]=(axle,.365,z)
    def wheel_section(suffix,label,mat,profile,n=48,uv=None):
        return mesh_part(key+suffix,label,mat,[[(x,r*cos(j*2*pi/n),r*sin(j*2*pi/n))
              for j in range(n)] for x,r in profile],cap='wrap' if n>=40 else True,uv=uv)
    tread=[(-.5,.306),(-.49,.333),(-.45,.354),(-.398,.363),(-.332,.365),(.332,.365),
           (.398,.363),(.45,.354),(.49,.333),(.5,.306)]
    wheel_section('Tread','Slick shoulder','Rubber',[(x*width,r) for x,r in tread],56,
        lambda u,v,q:(u,.5+q[0]/width))
    for side in (-1,1):
        e=side*width*.5
        wheel_section('Face','Sidewall and wheel cover','Graphite',[(e-side*.004,.332),(e,.321),
              (e+side*.002,.255),(e,.228),(e,.183),(e-side*.002,.047),(e-side*.011,.047)],48,
              lambda u,v,q:(.5-side*q[2]/.68,.5+q[1]/.68))
        wheel_section('Rim','Rim protector','Titanium',[(e+side*d,r) for d,r in
              [(-.002,.227),(.005,.232),(.009,.226),(.007,.217),(.003,.213)]])
        wheel_section('Rim','Hub nut','Titanium',[(e-side*.014,.052),(e+side*.014,.046)],8)
        wheel_section('Rim','Hub key','Carbon',[(e+side*.014,.034),(e+side*.017,.031)],10)
    for suffix in ('Tread','Face','Rim'):
        layer=groups[key+suffix]
        for ob in list(layer.objects):
            mirrored = ob.copy()
            mirrored.location.x=-axle
            mirrored['linked_copy']=True
            layer.objects.link(mirrored)

def fit_steering(data):
    count=struct.unpack_from('<I',data)[0]
    coords=[]
    for i in range(count):
        x,y,z=struct.unpack_from('<3h',data,4+i*12)
        coords.append((x*.00001,-z*.00001,y*.00001))
    tris=list(struct.iter_unpack('<3H',data[4+count*12:]))
    mesh=bpy.data.meshes.new('Multifunction wheel')
    mesh.from_pydata(coords,[],tris)
    mat_cache={}
    indices=[]
    for a,b,c in tris:
        color=data[13+a*12:16+a*12]
        if color not in mat_cache:
            m=bpy.data.materials.new('Controls / '+color.hex())
            m.diffuse_color=[(i/255)**2.2 for i in color]+[1]
            mat_cache[color]=len(mesh.materials)
            mesh.materials.append(m)
        indices.append(mat_cache[color])
    mesh.polygons.foreach_set('material_index',indices)
    mesh.update()
    obj=bpy.data.objects.new('Multifunction wheel',mesh)
    obj.location=(0,.4,.636)
    obj.rotation_euler.x=-.48
    scene.collection.objects.link(obj)
fit_steering(steering_data)

def export_car(blend_path,mesh_path):
    bpy.data.libraries.write(str(blend_path),{scene},compress=True,fake_user=True)
    with open(mesh_path,'wb') as out:
        out.write(struct.pack('<4sI',b'R270',len(groups)))
        for name,collection in groups.items():
            vertices, indices={},[]
            for ob in collection.objects:
                if ob.get('linked_copy'): continue
                mesh=ob.data
                mesh.calc_loop_triangles()
                normals=mesh.corner_normals
                uv=mesh.uv_layers.active
                color=paint_codes.index(ob['finish'])
                for tri in mesh.loop_triangles:
                    for i in tri.loops:
                        v=mesh.vertices[mesh.loops[i].vertex_index].co
                        n=normals[i].vector
                        st=uv.data[i].uv if uv else (0.,0.)
                        key=struct.pack('<3h3bB2H',*[round(a*10000) for a in (v.x,v.z,-v.y)],
                            *[round(a*127) for a in (n.x,n.z,-n.y)],color,
                            *[round(65535*max(0,min(1,a))) for a in st])
                        indices.append(vertices.setdefault(key,len(vertices)))
            print(name,len(vertices),'vertices',len(indices)//3,'triangles')
            out.write(struct.pack('<12sII',name.encode(),len(vertices),len(indices)))
            out.writelines(vertices)
            out.write(struct.pack('<%dH'%len(indices),*indices))
    print('Editable scene',scene.name,len(scene.objects),'objects')
if __name__=='__main__' and bpy.app.background:
    export_car(source.parents[1]/'models'/'Racer.blend',source.parents[1]/'src'/'racer.bin')
