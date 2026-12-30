"""Build, photograph and round-trip the Fen Hound. Blender 5.2, stdlib + bundled NumPy."""
import argparse
import hashlib
import json
import math
import random
import struct
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Quaternion, Vector
from mathutils.noise import noise_vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
ASSET = ROOT / "public/assets/hollow-kingdom/art-library/creatures/fen-hound.glb"
PROOF = ROOT / "docs/assets/creature-recovery/hound"
PROOF.mkdir(parents=True, exist_ok=True)
BLEND = HERE / "fen-hound.blend"
parser = argparse.ArgumentParser()
parser.add_argument("--study", action="store_true")
parser.add_argument("--export-only", action="store_true")
parser.add_argument("--render-only", action="store_true")
parser.add_argument("--verify-only", action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
STUDY = args.study
CLIPS = {"Idle": 60, "Walk": 28, "Run": 18, "Attack": 20}
TAU = math.tau
def sat(x):
    return max(0, min(1, x))
def ramp(a, b, v):
    t = sat((v-a)/(b-a))
    return t*t*(3-2*t)
def mix(a, b, t):
    return tuple(v+(w-v)*sat(t) for v,w in zip(a,b))
def rgb(rgb8):
    return tuple(((min(255,max(0,v))/255+.055)/1.055)**2.4 if v>10 else max(0,v)/3294.6 for v in rgb8)
def bell(v,c,r):
    return math.exp(-((v-c)/r)**2)
def active(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

def material(name, col, rough, colors=False):
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*rgb(col),1)
    mat.use_nodes=True
    bs=mat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*rgb(col),1)
    bs.inputs["Roughness"].default_value=rough
    if colors:
        attr=mat.node_tree.nodes.new("ShaderNodeVertexColor")
        attr.layer_name="Coat"
        mat.node_tree.links.new(attr.outputs["Color"],bs.inputs["Base Color"])
    return mat

class Mesh:
    """Single-material geometry with artist-assigned bone bindings."""
    def __init__(self):
        self.verts=[]; self.faces=[]; self.colors=[]; self.weights=[]
    def vert(self,p,c=(150,130,105),w="Head"):
        self.verts.append(tuple(p)); self.colors.append(c); self.weights.append(w)
        return len(self.verts)-1
    def rows(self, rows, close=True, caps=True):
        n=len(rows[0])
        for a,b in zip(rows,rows[1:]):
            for k in range(n if close else n-1):
                j=(k+1)%n
                self.faces.append((a[k],a[j],b[j],b[k]))
        if close and caps:
            self.faces += [tuple(reversed(rows[0])),tuple(rows[-1])]
    def tube(self, path, widths, depths, col, w="Head", steps=12):
        # Frames follow the spline in the sagittal plane; the lateral axis is
        # projected orthogonally, including on the brush's curled tip.
        rows=[]
        for i,point in enumerate(path):
            p=Vector(point)
            tangent=(Vector(path[min(len(path)-1,i+1)])-Vector(path[max(0,i-1)])).normalized()
            across=Vector((1,0,0))
            if abs(across.dot(tangent))>.95: across=Vector((0,1,0))
            across=(across-across.dot(tangent)*tangent).normalized()
            up=across.cross(tangent).normalized()
            row=[]
            for j in range(steps):
                a=TAU*j/steps
                color=col(i,j,p) if callable(col) else col
                binding=w[i] if isinstance(w,list) else w
                row.append(self.vert(p+across*widths[i]*math.cos(a)+up*depths[i]*math.sin(a),color,binding))
            rows.append(row)
        self.rows(rows)
    def oval(self,center,axes,scale,col,w="Head",steps=14):
        cen=Vector(center); ax=[Vector(v).normalized()*s for v,s in zip(axes,scale)]
        rows=[]
        for i in range(9):
            lat=-math.pi/2+.001+(math.pi-.002)*i/8
            row=[self.vert(cen+ax[0]*math.cos(lat)*math.cos(TAU*j/steps)+ax[1]*math.cos(lat)*math.sin(TAU*j/steps)+ax[2]*math.sin(lat),col,w) for j in range(steps)]
            rows.append(row)
        self.rows(rows)
    def object(self,name,mat,rig=None):
        mesh=bpy.data.meshes.new(name); mesh.from_pydata(self.verts,[],self.faces); mesh.update()
        bm=bmesh.new(); bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); bm.to_mesh(mesh); bm.free()
        obj=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(obj); mesh.materials.append(mat)
        if rig:
            attr=mesh.color_attributes.new(name="Coat",type="BYTE_COLOR",domain="POINT")
            for i,(c,w) in enumerate(zip(self.colors,self.weights)):
                attr.data[i].color=(*rgb(c),1)
                bind(obj,i,{w:1} if isinstance(w,str) else w)
            deform(obj,rig)
        for p in mesh.polygons: p.use_smooth=True
        return obj

axes=[(1,0,0),(0,1,0),(0,0,1)]
def bind(obj,index,weights):
    for name,weight in weights.items():
        if not weight: continue
        group=obj.vertex_groups.get(name) or obj.vertex_groups.new(name=name)
        group.add([index],weight,"REPLACE")
def deform(o,rig):
    o.parent=rig
    mod=o.modifiers.new("Fen Hound skeleton","ARMATURE"); mod.object=rig

# Each station is authored across the animal: centreline, top/bottom contours
# and maximum rib width. An elbow pocket and abdominal tuck are modelled into
# the ventral half; the muzzle has flat cheek planes and an actual stop.
stations=[
    (-.917,.823,.793,.039),(-.900,.840,.783,.054),(-.85,.848,.78,.060),
    (-.800,.860,.778,.065),(-.755,.875,.774,.072),(-.724,.911,.774,.079),
    (-.689,.935,.770,.103),(-.649,.953,.762,.122),(-.60,.958,.75,.13),
    (-.548,.937,.707,.137),(-.503,.925,.657,.142),(-.458,.903,.568,.145),
    (-.401,.874,.474,.157),(-.350,.851,.402,.167),(-.275,.832,.365,.170),
    (-.192,.809,.355,.163),(-.079,.786,.376,.159),(.036,.774,.429,.148),
    (.135,.778,.492,.127),(.216,.785,.504,.128),(.293,.779,.469,.146),
    (.363,.761,.447,.152),(.424,.717,.449,.143),(.469,.672,.476,.12),(.484,.614,.52,.076)]
def masses():
    skin=Mesh(); rows=[]
    for y,top,bottom,width in stations:
        if not STUDY:
            # Raise the flank as it disappears into the upper thigh.
            bottom+=.047*ramp(.33,.46,y)
            # The muzzle needs a stop, a substantial snout and a broad zygoma.
            top+=.008*bell(y,-.863,.061)+.014*bell(y,-.657,.045)
            width+=.012*bell(y,-.65,.042)+.006*bell(y,-.835,.055)
        c=(top+bottom)/2; h=(top-bottom)/2
        row=[]
        for j in range(32):
            a=TAU*j/32; u=math.sin(a); v=math.cos(a)
            # Thick cheeks, an elliptical ribcage with a narrow keel.
            narrow=1-.27*max(0,-v)**1.2*ramp(-.75,-.45,y)
            exp=.78 if y<-.735 else .96
            x=width*math.copysign(abs(u)**exp,u)*narrow
            z=c+h*math.copysign(abs(v)**exp,v)
            if not STUDY:
                # Shape the orbit from the skin itself. The brow breaks across
                # the face and the arch stands proud behind the whisker bed.
                x*=1+.15*bell(y,-.659,.057)*bell(v,-.25,.32)
                x*=1-.11*bell(y,-.716,.026)*bell(v,.13,.28)
                z+=.012*bell(y,-.69,.043)*bell(abs(u),.79,.20)*max(0,v)
                z-=.011*bell(y,-.749,.024)*max(0,v)**2
                x*=1+.12*bell(y,-.836,.055)*bell(v,-.36,.48)
            row.append(skin.vert((x,y,z)))
        rows.append(row)
    skin.rows(rows)
    # Envelopes follow scapula, elbow, heel and the tendon behind each hock.
    for s in (-1,1):
        thigh=[(.109,.294,.715,.105,.134),(.117,.285,.65,.113,.151),(.129,.253,.553,.098,.126),
               (.139,.197,.454,.076,.101),(.145,.179,.396,.057,.073),(.144,.241,.348,.056,.072),
               (.145,.308,.295,.049,.067),(.143,.386,.231,.035,.048),(.143,.408,.208,.039,.043),
               (.14,.388,.166,.03,.030),(.138,.366,.105,.025,.026),(.139,.342,.066,.032,.032)]
        fore=[(.105,-.208,.759,.079,.114),(.132,-.258,.683,.082,.118),(.139,-.272,.58,.067,.096),
              (.145,-.234,.468,.058,.076),(.148,-.206,.401,.05,.06),(.151,-.226,.354,.045,.053),
              (.149,-.251,.279,.037,.044),(.147,-.275,.179,.030,.032),(.146,-.287,.128,.031,.034),
              (.146,-.281,.107,.028,.03),(.146,-.310,.062,.032,.031)]
        if not STUDY:
            # Bury tapering scapular and iliac origins against the rib cage.
            # Capping a full muscle width at the top leaves a shelf in profile.
            fore=[(.036,-.178,.777,.029,.046),(.067,-.191,.764,.055,.074),
                  (.085,-.207,.734,.073,.104)]+fore[1:]
            thigh=[(.039,.331,.733,.029,.055),(.065,.316,.727,.055,.083),
                   (.085,.300,.696,.083,.111)]+thigh[1:]
        for coords in (fore,thigh):
            skin.tube([(s*x,y,z) for x,y,z,_,_ in coords],[i[3] for i in coords],[i[4] for i in coords],(100,100,100),steps=22)
            x,y,z,_,_=coords[-1]
            skin.oval((s*x,y-.014,.045),axes,(.049,.073,.038),(100,100,100))
            for toe in (-1.5,-.5,.5,1.5):
                toe_z=.031 if STUDY else .026
                skin.oval((s*x+toe*.022,y-.055- .012*(1.5-abs(toe)),toe_z),axes,(.014,.042,.023),(100,100,100))
    tail=[(0,.412,.66),(.005,.50,.65),(.017,.588,.606),(.038,.675,.532),(.055,.749,.443),
          (.077,.809,.381),(.101,.882,.344),(.127,.95,.344),(.152,1.008,.363),(.167,1.05,.394)]
    depth=[.062,.081,.09,.096,.091,.079,.064,.048,.028,.004]
    if not STUDY:
        depth=[v*.86 for v in depth]
    skin.tube(tail,[.064,.071,.073,.076,.076,.069,.058,.046,.027,.004],depth,(120,100,80),steps=22)
    return skin

def coat(p):
    x,y,z=p; x=abs(x)
    if STUDY: return mix((95,84,73),(161,146,119),ramp(.75,.36,z)*.64)
    # Spatial art direction: smut on the shoulder and nape, warm grizzle down
    # the flank, a buff bib, orbital pips, whisker beds and smoked croup.
    n=noise_vector(Vector((x*12,y*8,z*13)))[0]
    fine=noise_vector(Vector((x*37,y*19,z*44)))[0]
    c=mix((165,132,96),(144,126,106),.5+.27*n)
    if y<.47:
        topline=.57+.105*bell(y,-.55,.27)+.11*bell(y,-.81,.14)
        saddle=ramp(topline-.038,topline+.115,z+.025*n+.018*math.sin(y*22))
        c=mix(c,(64,67,67),saddle*.91)
        # The pale band below the dorsal stripe breaks up the large shoulder.
        band=bell(z,topline+.02,.039)*ramp(.035,.125,x)
        c=mix(c,(195,174,138),band*.60)
        # Dark nape, bright brisket and feathering on neck.
        bib=bell(y,-.46,.18)*ramp(.84,.56,z)*(1-.55*ramp(.11,.16,x))
        c=mix(c,(223,210,178),bib*.97)
        if y<-.57:
            chin=ramp(.86,.78,z)
            c=mix(c,(209,192,158),chin*.93)
            bridge=ramp(.872,.915,z)*ramp(-.62,-.76,y)
            c=mix(c,(93,82,67),bridge)
            diagonal=.864+.26*(y+.69)
            mask=bell(y,-.685,.084)*bell(z,diagonal,.026)
            c=mix(c,(43,41,38),mask)
            pip=bell(y,-.685,.038)*bell(z,.899,.013)
            c=mix(c,(218,185,130),pip*.98)
            cheek=bell(y,-.61,.078)*bell(z,.824,.032)
            c=mix(c,(225,208,172),cheek*.94)
            # Cream whisker beds meet a sooty bridge and nose leather.
            bed=bell(y,-.823,.067)*bell(z,.808,.027)*ramp(.035,.060,x)
            c=mix(c,(211,190,156),bed*.95)
            c=mix(c,(58,54,48),ramp(-.80,-.887,y)*.79)
        leg=ramp(.43,.255,z)
        c=mix(c,(140,108,78),leg*.80)
        c=mix(c,(92,81,68),ramp(.17,.029,z)*.77)
        c=mix(c,(209,186,146),bell(y,-.247,.059)*bell(z,.255,.106)*.36)
    else:
        c=mix((169,148,120),(65,68,66),ramp(.26,.52,z)+.16*n)
        c=mix(c,(39,43,43),ramp(.81,1.001,y)*.96)
    return tuple(v*(1+.083*n+.057*fine) for v in c)

def skeleton():
    data=bpy.data.armatures.new("Fen Hound · digitigrade skeleton")
    rig=bpy.data.objects.new("Fen Hound",data); bpy.context.collection.objects.link(rig)
    active(rig); bpy.ops.object.mode_set(mode="EDIT")
    def bone(name,h,t,parent=None):
        b=data.edit_bones.new(name); b.head=h; b.tail=t
        if parent: b.parent=data.edit_bones[parent]
    bone("Root",(0,.31,.61),(0,.01,.64))
    bone("Spine",(0,.06,.63),(0,-.30,.68),"Root")
    bone("Neck",(0,-.29,.66),(0,-.567,.833),"Spine")
    bone("Head",(0,-.56,.837),(0,-.891,.812),"Neck")
    bone("Jaw",(0,-.622,.792),(0,-.871,.755),"Head")
    bone("Brush.1",(0,.399,.664),(.038,.67,.53),"Root")
    bone("Brush.2",(.038,.67,.53),(.092,.862,.354),"Brush.1")
    bone("Brush.3",(.092,.862,.354),(.168,1.054,.392),"Brush.2")
    for side,s in (("L",1),("R",-1)):
        for group,base,j1,j2,end in [
            ("Fore",(-.308,.654),(-.211,.406),(-.286,.13),(-.315,.058)),
            ("Hind",(.316,.675),(.17,.414),(.402,.21),(.342,.062))]:
            pts=[(s*.144,*pt) for pt in (base,j1,j2,end)]
            parent="Spine" if group=="Fore" else "Root"
            for i,(start,stop) in enumerate(zip(pts,pts[1:])):
                name=f"{group}.{i+1}.{side}"; bone(name,start,stop,parent); parent=name
            bone(f"{group}.Paw.{side}",pts[3],(s*.144,end[0]-.095,.029),parent)
        bone(f"Ear.{side}",(s*.077,-.586,.921),(s*.121,-.566,1.082),"Head")
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig

def weights(pt):
    x,y,z=pt
    def blend(name1,name2,t):
        return {name1:1-t,name2:t}
    if y>.485:
        if y<.55: return blend("Root","Brush.1",ramp(.465,.545,y))
        if y<.758: return blend("Brush.1","Brush.2",ramp(.58,.746,y))
        return blend("Brush.2","Brush.3",ramp(.775,.93,y))
    if y<-.49:
        return blend("Neck","Head",ramp(-.485,-.631,y))
    side="L" if x>0 else "R"
    if y<-.11: group="Fore"; lev=[.652,.405,.13,.058]
    else: group="Hind"; lev=[.669,.414,.209,.060]
    leg=1-ramp(lev[0]-.13,lev[0]+.028,z)
    leg*=ramp(.021,.125,abs(x)) if z>.36 else 1
    if group=="Fore": leg*=ramp(-.48,-.32,y)*ramp(-.015,-.15,y)
    else: leg*=ramp(.002,.16,y)
    chain=[f"{group}.{i}.{side}" for i in (1,2,3,"Paw")]
    if z>=lev[1]+.055: legw={chain[0]:1}
    elif z>=lev[1]-.055: legw=blend(chain[1],chain[0],ramp(lev[1]-.055,lev[1]+.055,z))
    elif z>=lev[2]+.03: legw={chain[1]:1}
    elif z>=lev[2]-.03: legw=blend(chain[2],chain[1],ramp(lev[2]-.03,lev[2]+.03,z))
    else: legw=blend(chain[3],chain[2],ramp(lev[3]-.025,lev[3]+.025,z))
    trunk=(blend("Spine","Neck",ramp(-.27,-.487,y)) if y<-.16 else blend("Root","Spine",ramp(.16,-.16,y)))
    return {**{k:v*(1-leg) for k,v in trunk.items()},**{k:v*leg for k,v in legw.items()}}

def skin_mesh(rig,mat):
    obj=masses().object("01 · continuous skin sculpt",mat)
    active(obj); obj.data.remesh_voxel_size=.010 if STUDY else .0068
    bpy.ops.object.voxel_remesh()
    for typ,params in [("SMOOTH",{"factor":.66,"iterations":4 if STUDY else 12}),("DECIMATE",{"ratio":min(1,8500/len(obj.data.vertices))})]:
        mod=obj.modifiers.new(typ,typ)
        for key,value in params.items(): setattr(mod,key,value)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for poly in obj.data.polygons: poly.use_smooth=True
    attr=obj.data.color_attributes.new(name="Coat",type="BYTE_COLOR",domain="POINT")
    for v in obj.data.vertices:
        attr.data[v.index].color=(*rgb(coat(v.co)),1)
        bind(obj,v.index,weights(v.co))
    groom_uv(obj)
    deform(obj,rig)
    return obj

def groom_uv(obj):
    uv=obj.data.uv_layers.new(name="Groom flow")
    for face in obj.data.polygons:
        nx,ny,nz=map(abs,face.normal)
        for index in face.loop_indices:
            x,y,z=obj.data.vertices[obj.data.loops[index].vertex_index].co
            if nz>nx and nz>ny:
                u,v=y,x
            elif ny>nx:
                # Front of chest and muzzle: vertical hair, unstretched at
                # the centreline. Side projection alone makes horizontal rings.
                u,v=z,x+.16*y
            elif z<.39:
                u,v=z,y
            else:
                u,v=y,z+.29*y
            uv.data[index].uv=(u*3.8,v*4.15)

def facial(rig,mats,body):
    fur=Mesh(); dark=Mesh(); glass=Mesh(); tooth=Mesh()
    # Separate jaw with a dark mouth cavity that remains attached in a bite.
    jaw=[(0,-.604,.780),(0,-.65,.765),(0,-.698,.755),(0,-.758,.746),(0,-.817,.750),(0,-.86,.759),(0,-.887,.765)]
    if not STUDY: jaw=[(x,y,z+.008) for x,y,z in jaw]
    fur.tube(jaw,[.063,.095,.087,.067,.057,.047,.033],[.036,.047,.04,.028,.021,.017,.009],
             lambda i,j,p: mix((69,58,48),(189,165,128),.64+.34*math.sin(TAU*j/18)),w="Jaw",steps=18)
    dark.tube([(0,y,z+.014) for x,y,z in jaw[2:]],[.087 if STUDY else .064,.062,.055,.044,.031],[.027,.022,.016,.012,.006],(55,31,32),w="Jaw",steps=16)
    if not STUDY:
        nose=[(0,-.887,.822),(0,-.903,.824),(0,-.916,.823),(0,-.922,.82),(0,-.926,.819)]
        dark.tube(nose,[.045,.051,.048,.041,.031],[.019,.023,.021,.019,.014],(38,35,35),steps=26)
        dark.tube([(0,-.934,.823),(0,-.936,.817),(0,-.933,.810),(0,-.927,.803)],
                  [.0009,.0013,.001,.0005],[.0008,.001,.001,.0005],(19,17,18),steps=7)
    # Broad two-lobed leather rhinarium and dark nostril bowls face forward.
    for s in (-1,1):
        n=Vector((s*.56,-.81,.13)).normalized()
        u=Vector((.82,s*.56,0)).normalized(); up=Vector((0,0,1))
        if STUDY: dark.oval((s*.019,-.911,.82),axes,(.033,.022,.023),(49,43,42))
        dark.oval((s*.032,-.922,.825),(u,n,up),(.013,.0025,.0065),(15,14,14))
        dark.tube([(s*.050,-.909,.820),(s*.047,-.917,.829),(s*.039,-.924,.832),(s*.030,-.928,.831)],
                  [.001,.0017,.0015,.0006],[.001,.0015,.0013,.0007],(57,51,48),steps=7)
        eye=Vector((s*(.095 if STUDY else .0965),-.701,.879))
        n=Vector((s*.88,-.46,.08)).normalized(); u=Vector((s*.46,.88,-.035)).normalized(); up=n.cross(u).normalized()
        if up.z<0: up=-up
        if STUDY:
            dark.oval(eye,(u,n,up),(.028,.012,.014),(36,32,29))
            center=eye+n*.009
            glass.oval(center,(u,n,up),(.012,.0045,.0105),(183,139,64))
            glass.oval(center+n*.0037,(u,n,up),(.0055,.002,.009),(24,18,15))
            path=[eye-u*.029+up*.015,eye-u*.006+up*.020,eye+u*.022+up*.017,eye+u*.042+up*.017]
            fur.tube(path,[.002,.006,.006,.001],[.002,.007,.005,.001],(141,117,83),steps=9)
        else:
            # Project each eyelid and iris point onto the actual skull. The
            # eye opens along a slanted almond and is flush at both canthi.
            def surface(du,dv,depth):
                ok,hit,normal,_=body.ray_cast(eye+u*du+up*dv+n*.11,-n)
                assert ok
                return hit+normal*depth
            def ocular_ring(mesh,du,dv,width,height,depth,col,almond=0):
                ring=[]
                for i in range(32):
                    a=TAU*i/32; h=math.cos(a); vertical=math.sin(a)
                    v=vertical*(1-almond*abs(h))
                    tone=col(vertical) if callable(col) else col
                    ring.append(mesh.vert(surface(du+h*width,dv+h*width*.18+v*height,depth),tone))
                return ring
            def disc(du,dv,width,height,depth,tone,almond=0):
                rows=[ocular_ring(glass,du,dv,width*k,height*k,depth+.0013*(1-k*k),tone,almond)
                      for k in (1,.76,.43,.025)]
                glass.rows(rows)
            # Concentric rings turn from skin into the eyelid rolls and lash.
            rim=[]
            for w,h,dep,dorsal,ventral in [
                (.040,.022,-.0013,(79,75,66),(144,126,102)),
                (.033,.017,.0017,(102,89,69),(160,138,108)),
                (.028,.013,.0033,(86,73,58),(126,107,84)),
                (.025,.011,.0037,(40,35,29),(66,54,43))]:
                rim.append(ocular_ring(fur,0,0,w,h,dep,lambda v:mix(ventral,dorsal,(v+1)*.5),.48))
            fur.rows(rim,caps=False)
            disc(0,0,.026,.0115,.0038,(42,36,30),.46)
            disc(-.003,.0002,.011,.009,.0062,(157,110,48))
            disc(-.003,0,.0054,.0069,.0082,(29,24,20))
            disc(-.007,.0041,.0015,.0013,.010,(202,188,157))
        lip=[(s*x,y,z) for x,y,z in ((.042,-.89,.785),(.057,-.85,.783),(.066,-.795,.784),(.074,-.757,.781),(.081,-.722,.785),(.087,-.69,.790))]
        dark.tube(lip,[.001,.003,.004,.004,.004,.001],[.001,.004,.005,.004,.003,.001],(44,37,33),steps=8)
        for k in range(4):
            y=-.825+k*.024; wid=.057+k*.0045; length=.022 if k==0 else .009
            tooth.tube([(s*wid,y,.786),(s*(wid+.001),y,.779),(s*(wid-.001),y+.004,.786-length)],
                       [.005,.004,.0005],[.005,.003,.0004],(207,192,159),steps=8)
        if not STUDY:
            for group,px,py in (("Fore",.146,-.310),("Hind",.139,.342)):
                paw=f"{group}.Paw.{'L' if s>0 else 'R'}"
                for toe in (-1.5,-.5,.5,1.5):
                    x=s*px+toe*.022; y=py-.086-.013*(1.5-abs(toe))
                    dark.tube([(x,y,.026),(x,y-.011,.023),(x+toe*.001,y-.016,.014)],
                              [.004,.003,.0004],[.004,.003,.0004],(66,60,53),w=paw,steps=7)
            for j in range(9):
                y=-.869+.017*(j%4)+(.005 if j>3 else 0); z=.805+(j//4)*.008
                ok,hit,normal,_=body.ray_cast(Vector((s*.18,y,z)),Vector((-s,0,0)))
                if ok: dark.oval(hit+normal*.0004,axes,(.0012,.0017,.0014),(85,69,54),steps=7)
    for obj,name,mat in [(fur,"02 · jaw and brows",mats["detail"]),(dark,"03 · leather and lip",mats["skin"]),(glass,"04 · amber eye",mats["eye"]),(tooth,"05 · dentition",mats["tooth"])]:
        part=obj.object(name,mat,rig)
        if obj is fur and not STUDY: groom_uv(part)

def ears_and_groom(rig,mat):
    m=Mesh()
    for s,side in ((1,"L"),(-1,"R")):
        ear=f"Ear.{side}"
        # The scapha faces slightly out. Closed curved helix around a cupped
        # triangular bowl; tip and back have their own tapered thickness.
        outline=[(-.036,.010),(-.032,.065),(-.023,.119),(-.005,.158),(.004,.16),(.018,.133),(.036,.082),(.042,.037),(.035,.010),(.003,-.003)]
        if not STUDY and side=="L":
            outline[6:6]=[(.025,.111),(.012,.105),(.029,.102)]
        rows=[]
        for scale,depth,c in [(0.04,-.011,(85,66,59)),(.54,-.016,(108,79,68)),(.77,-.023,(137,103,82)),(.88,-.035,(185,159,124)),(1,-.026,(114,101,83)),(.88,-.002,(65,64,59)),(.43,.018,(78,76,65)),(.03,.023,(94,86,69))]:
            row=[]
            for k,(u,v) in enumerate(outline):
                u=u*scale; v=.061+(v-.061)*scale
                # Pitch the pinna outward from a muscular root on the cranium.
                x=s*(.074+u+.275*v)
                y=-.58+depth+.15*v+.45*u
                z=.919+v*(1 if STUDY else .93)
                color=mix(c,(55,53,48),ramp(.11,.166,v)*.85)
                row.append(m.vert((x,y,z),color,ear))
            rows.append(row)
        m.rows(rows)
        if STUDY: continue
        # Short, individually swept cheek/ruff guard-hair locks. These bite
        # into the skin, taper at uneven lengths and follow its growing flow.
        rng=random.Random(21)
        def lock(root,tip,width,thick,color,w):
            a=Vector(root); b=Vector(tip); axis=(b-a).normalized()
            n=Vector((s,0,.07)); tangent=axis.cross(n).normalized()
            rows=[]
            for t,k in ((0,.42),(.24,1),(.56,.87),(.81,.39),(1,.02)):
                c=a.lerp(b,t); c.x += s*thick*.7*math.sin(t*math.pi)
                row=[]
                for j in range(7):
                    ang=TAU*j/7; surface=math.cos(ang)
                    row.append(m.vert(c+tangent*width*k*math.sin(ang)+n*thick*k*surface,color,w))
                rows.append(row)
            m.rows(rows)
        for y,z,x,length,down,width in [
            (-.619,.864,.119,.108,.04,.018),(-.613,.84,.123,.110,.057,.022),(-.599,.823,.119,.093,.070,.018),
            (-.57,.865,.127,.105,.051,.023),(-.547,.84,.129,.11,.075,.021),(-.52,.816,.135,.092,.071,.019),
            (-.474,.826,.141,.088,.069,.023),(-.456,.791,.144,.105,.092,.018),(-.419,.765,.147,.092,.097,.021),
            (-.394,.73,.15,.081,.105,.019),(-.355,.712,.153,.091,.091,.019)]:
            # Cheek whiskers are a fine ragged fringe, with their broad ends
            # inside the cheek and their visible tips laid flat along the neck.
            for k in range(3):
                lift=(k-1)*.006; col=coat((x,y+.024,z+lift-.012))
                lock((s*(x-.030),y+.005*k,z+lift),(s*(x+.008+rng.random()*.005),y+length+rng.uniform(-.014,.016),z-down+lift),
                     width*.32,.0018,col,weights((s*x,y,z)))
        for i in range(6):
            t=i/5; y=.49+.40*t; z=.65-.30*math.sin(t*1.48); x=.04+.115*t
            lock((s*.035+x*.58,y,z),(.086*t+s*.073,y+.10,z-.070+.02*t),.018,.011,coat((0,y,z)),weights((0,y,z)))
    obj=m.object("06 · pinnae, ruff and brush",mat,rig)
    if not STUDY: groom_uv(obj)
    return obj

def fur_map(mat):
    # A seeded tile of individually tapered guard hairs. UV flow follows the
    # spine along the animal, then turns down the stockings.
    sz=256; rng=np.random.default_rng(732); field=rng.normal(.95,.013,(sz,sz))
    for i in range(18000):
        u,v=rng.integers(sz,size=2); length=rng.integers(5,20)
        slope=rng.uniform(-.23,.23); strength=rng.uniform(-.145,.115)
        for j in range(length):
            field[(v+round(j*slope))%sz,(u+j)%sz]+=strength*math.sin(math.pi*j/length)**.65
    rgba=np.ones((sz,sz,4),dtype=np.float32); rgba[:,:,:3]=np.clip(field,.44,1.15)[:,:,None]**1.5
    im=bpy.data.images.new("Fen Hound · directionally combed guard hair",sz,sz,alpha=False)
    im.pixels.foreach_set(rgba.ravel()); im.pack()
    tree=mat.node_tree; attr=next(n for n in tree.nodes if n.type=="VERTEX_COLOR")
    tex=tree.nodes.new("ShaderNodeTexImage"); tex.image=im
    mul=tree.nodes.new("ShaderNodeMixRGB"); mul.blend_type="MULTIPLY"; mul.inputs[0].default_value=1
    tree.links.new(tex.outputs["Color"],mul.inputs[1]); tree.links.new(attr.outputs["Color"],mul.inputs[2])
    tree.links.new(mul.outputs[0],tree.nodes["Principled BSDF"].inputs["Base Color"])

def animate(rig,body):
    scene=bpy.context.scene; scene.render.fps=24
    sk=rig.pose.bones; rig.animation_data_create()
    def rotate(name,angle,axis=(1,0,0)):
        pb=sk[name]; local=pb.bone.matrix_local.to_quaternion().inverted() @ Vector(axis)
        pb.rotation_quaternion=Quaternion(local,angle)
    def leg_pose(group,side,phase,is_run):
        names=[f"{group}.{k}.{side}" for k in (1,2,3,"Paw")]
        pts=[(b.bone.head_local.y,b.bone.head_local.z) for b in (sk[n] for n in names)]
        (sy,sz),(ey,ez),(hy,hz),(py,pz)=pts
        angles=[math.atan2(z1-z0,y1-y0) for (y0,z0),(y1,z1) in zip(pts,pts[1:])]
        lengths=[math.dist(a,b) for a,b in zip(pts,pts[1:])]
        stance=.52 if is_run else .64
        stride=.232 if is_run else .151
        if phase<stance:
            t=phase/stance; travel=stride*(2*t-1); lift=0; flick=0
        else:
            t=(phase-stance)/(1-stance); travel=stride*math.cos(math.pi*t)
            lift=(.105 if is_run else .052)*math.sin(math.pi*t)**1.4
            flick=(.43 if is_run else .30)*math.sin(TAU*t)
        paw_y=py+travel; paw_z=pz+lift
        distal=angles[2]+flick
        target_y=paw_y-lengths[2]*math.cos(distal); target_z=paw_z-lengths[2]*math.sin(distal)
        dy=target_y-sy; dz=target_z-sz
        a,b=lengths[:2]; d=min(a+b-.0001,max(abs(a-b)+.0001,math.hypot(dy,dz)))
        sign=1 if group=="Fore" else -1
        # Fore elbows fold caudally; hind stifles fold cranially.
        first=math.atan2(dz,dy)+sign*math.acos(max(-1,min(1,(a*a+d*d-b*b)/(2*a*d))))
        ky=sy+a*math.cos(first); kz=sz+a*math.sin(first)
        second=math.atan2(target_z-kz,target_y-ky)
        d1=first-angles[0]; d2=second-angles[1]; d3=distal-angles[2]
        for name,delta in zip(names,[d1,d2-d1,d3-d2,-d3+flick*.25]): rotate(name,delta)
    soles=[v.index for v in body.data.vertices if v.co.z<.025]
    for clip,duration in CLIPS.items():
        action=bpy.data.actions.new(clip); action.use_fake_user=True
        rig.animation_data.action=action
        for frame in range(duration+1):
            scene.frame_set(frame+1)
            phase=frame/duration; rad=TAU*phase
            for pb in sk: pb.rotation_mode="QUATERNION"; pb.rotation_quaternion=Quaternion(); pb.location=(0,0,0)
            bite=math.sin(math.pi*phase)**2
            if clip in ("Walk","Run"):
                run=clip=="Run"
                # Lateral-sequence walk; a collected paired gallop with a lead.
                offsets=([.02,.55,.51,.04] if not run else [.49,.61,.04,.17])
                for (group,side),off in zip([("Fore","L"),("Fore","R"),("Hind","L"),("Hind","R")],offsets):
                    leg_pose(group,side,(phase+off)%1,run)
                rotate("Spine",(.07 if run else .022)*math.sin(rad*2))
                rotate("Neck",(.075 if run else .035)*math.sin(rad*2+.7))
                rotate("Head",-.033*math.sin(rad*2+.75)); rotate("Jaw",.048)
            elif clip=="Attack":
                # Head withdraws, then extends quickly through an open-to-shut snap.
                coil=math.sin(math.pi*min(1,phase/.43))**2
                snap=math.sin(math.pi*sat((phase-.26)/.74))**2
                rotate("Spine",-.055*coil+.095*snap); rotate("Neck",-.25*coil+.17*snap)
                rotate("Head",-.17*coil+.13*snap); rotate("Jaw",.38*coil+.15*snap)
            else:
                rotate("Neck",.016*math.sin(rad)); rotate("Head",.027*math.sin(rad),(0,0,1))
                rotate("Jaw",.029+.016*math.sin(rad+.8))
            for j in range(3):
                rotate(f"Brush.{j+1}",(.077 if clip=="Idle" else .127)*math.sin(rad-.5*j),(0,0,1))
            for side,s in (("L",1),("R",-1)):
                rotate(f"Ear.{side}",s*(.037*math.sin(rad+.44*s)+(.30*bite if clip=="Attack" else 0)),(0,1,0))
            if clip in ("Walk","Run"):
                # The solved foot targets are local to the moving spine.
                # Lift the body by the penetration of its lowest actual pad.
                bpy.context.view_layer.update()
                evaluated=body.evaluated_get(bpy.context.evaluated_depsgraph_get())
                ground=min(evaluated.data.vertices[i].co.z for i in soles)
                lift=max(0,.004-ground)
                sk["Root"].location=sk["Root"].bone.matrix_local.to_quaternion().inverted() @ Vector((0,0,lift))
                sk["Root"].keyframe_insert("location",frame=frame+1,group="Root")
            for pb in sk:
                pb.keyframe_insert("rotation_quaternion",frame=frame+1,group=pb.name)
        rig.animation_data.action=None
    scene.frame_set(1)
    for pb in sk: pb.rotation_quaternion=Quaternion()

def make():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig=skeleton()
    mats={name:material(label,(150,130,106),rough,True) for name,label,rough in [
        ("body","01 · grizzled marsh coat",.88),("detail","02 · winter guard hairs",.83),
        ("skin","03 · lip and nose leather",.53),("eye","04 · wet amber iris",.21),("tooth","05 · aged ivory",.43)]}
    if not STUDY:
        fur_map(mats["body"])
        mats["detail"]=mats["body"]
    body=skin_mesh(rig,mats["body"])
    facial(rig,mats,body)
    ears_and_groom(rig,mats["detail"])
    animate(rig,body)
    active(rig); bpy.context.preferences.filepaths.save_version=0
    for area in bpy.context.screen.areas:
        if area.type=="VIEW_3D":
            area.spaces.active.region_3d.view_location=(0,.01,.53)
            area.spaces.active.region_3d.view_distance=2.7
            area.spaces.active.region_3d.view_rotation=Vector((-3.6,2.8,-.8)).to_track_quat("-Z","Y")
            area.spaces.active.overlay.show_overlays=False; area.spaces.active.shading.color_type="VERTEX"
    if not STUDY: bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)

def export(path):
    if not STUDY: bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    rig=next(o for o in bpy.context.scene.objects if o.type=="ARMATURE")
    rig.animation_data.action=None
    bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",export_yup=True,export_animations=True,
        export_animation_mode="ACTIONS",export_frame_range=False,export_anim_slide_to_zero=True,
        export_force_sampling=False,export_vertex_color="NAME",export_vertex_color_name="Coat")

def import_asset(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps=24
    bpy.ops.import_scene.gltf(filepath=str(path))
    arm=next(o for o in bpy.context.scene.objects if o.type=="ARMATURE")
    for track in arm.animation_data.nla_tracks: track.mute=True
    arm.animation_data.action=None
    return arm

def check(path):
    arm=import_asset(path)
    raw=path.read_bytes(); doc=json.loads(raw[20:20+struct.unpack_from("<I",raw,12)[0]])
    assert {a["name"] for a in doc["animations"]}==CLIPS.keys()
    model_names={node["name"] for node in doc["nodes"] if "mesh" in node}
    models=[bpy.data.objects[name] for name in model_names]
    assert all(o.find_armature()==arm for o in models), [(o.name,o.parent,o.find_armature(),[(m.type) for m in o.modifiers]) for o in models]
    assert all(abs(sum(g.weight for g in v.groups)-1)<.002 for o in models for v in o.data.vertices)
    assert all("COLOR_0" in p["attributes"] for m in doc["meshes"] for p in m["primitives"])
    assert "baseColorTexture" in doc["materials"][0]["pbrMetallicRoughness"] or STUDY
    points=[o.matrix_world@v.co for o in models for v in o.data.vertices]
    report={"blender":bpy.app.version_string,"sha256":hashlib.sha256(raw).hexdigest(),"bytes":len(raw),
            "triangles":sum(doc["accessors"][p["indices"]]["count"]//3 for m in doc["meshes"] for p in m["primitives"]),
            "joints":len(arm.data.bones),"primitives":sum(len(m["primitives"]) for m in doc["meshes"]),"embeddedImages":len(doc.get("images",[])),
            "boundsMetres":{k:{"min":round(min(v[i] for v in points),3),"max":round(max(v[i] for v in points),3)} for i,k in enumerate(["across","alongBlenderY","up"])},
            "clips":{}}
    for name,length in CLIPS.items():
        action=bpy.data.actions[name]; arm.animation_data.action=action
        assert abs((action.frame_range.y-action.frame_range.x)-length)<.01
        bone={"Idle":"Brush.3","Walk":"Fore.Paw.L","Run":"Hind.Paw.R","Attack":"Jaw"}[name]
        pts=[]
        paw_heights=[]
        skin=next(o for o in models if o.name.startswith("01"))
        toe_ids=[v.index for v in skin.data.vertices if v.co.z<.022 and v.co.y<-.3 and v.co.x>0]
        assert len(toe_ids)>0
        for f in range(length+1):
            bpy.context.scene.frame_set(round(action.frame_range.x)+f)
            pts.append((arm.matrix_world@arm.pose.bones[bone].tail).copy())
            if name in ("Walk","Run"):
                posed=skin.evaluated_get(bpy.context.evaluated_depsgraph_get())
                paw_heights.append(min((posed.matrix_world@posed.data.vertices[i].co).z for i in toe_ids))
        travel=max((pt-pts[0]).length for pt in pts)
        assert travel>.01,(name,travel)
        report["clips"][name]={"seconds":round(length/24,3),"sampleJoint":bone,"peakTravelMetres":round(travel,3)}
        if paw_heights:
            assert -.004<min(paw_heights)<.025 and max(paw_heights)>.035, (name,paw_heights)
            assert (pts[0]-pts[-1]).length<.002
            report["clips"][name]["frontLeftSoleHeightMetres"]={"min":round(min(paw_heights),3),"max":round(max(paw_heights),3)}
    if not STUDY:
        (PROOF/"roundtrip.json").write_text(json.dumps(report,indent="\t")+"\n",encoding="utf8",newline="\n")
    print(report)

def photograph(path):
    arm=import_asset(path); sc=bpy.context.scene
    prefix="study" if STUDY else "final"
    sc.render.engine="CYCLES"; sc.cycles.samples=7; sc.cycles.use_denoising=True
    sc.cycles.max_bounces=3
    sc.render.threads_mode="FIXED"; sc.render.threads=3
    sc.world=bpy.data.worlds.new("Neutral studio"); sc.world.use_nodes=True
    sc.world.node_tree.nodes["Background"].inputs[0].default_value=(.33,.35,.38,1)
    sc.world.node_tree.nodes["Background"].inputs[1].default_value=.48
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.003))
    bpy.context.object.data.materials.append(material("Matte ground",(87,90,91),.94))
    def aim(obj,at):
        obj.rotation_euler=(Vector(at)-obj.location).to_track_quat("-Z","Y").to_euler()
    for pos,energy,color,size in [((2,-3,4),320,(1,.91,.81),3),((-2,2,3),421,(.74,.85,1),2.6),((-1,-2,1.4),52,(.91,.94,1),1.9)]:
        bpy.ops.object.light_add(type="AREA",location=pos); obj=bpy.context.object
        obj.data.energy=energy; obj.data.color=color; obj.data.shape="DISK"; obj.data.size=size; aim(obj,(0,0,.53))
    bpy.ops.object.camera_add(); cam=bpy.context.object; sc.camera=cam; cam.data.type="ORTHO"
    sc.view_settings.view_transform="AgX"; sc.render.resolution_x=720; sc.render.resolution_y=490; sc.render.resolution_percentage=100
    sc.render.image_settings.file_format="JPEG"; sc.render.image_settings.quality=92
    def shot(name,pos,at,scale,action=None):
        arm.animation_data.action=bpy.data.actions[action[0]] if action else None
        if not action:
            for b in arm.pose.bones: b.matrix_basis.identity()
        sc.frame_set(action[1] if action else 1); cam.location=pos; aim(cam,at); cam.data.ortho_scale=scale
        sc.render.filepath=str(PROOF/f"{prefix}-{name}.jpg"); bpy.ops.render.render(write_still=True)
    shot("side",(3.85,.04,.85),(0,.04,.515),2.19)
    shot("front",(0,-3.8,.79),(0,-.10,.53),1.77)
    shot("three-quarter",(2.4,-2.66,1.26),(0,-.04,.53),2.02)
    if not STUDY:
        shot("head",(1.66,-1.85,1.27),(0,-.64,.865),.74)
        shot("bite",(2.8,-1.85,1.14),(0,-.11,.54),2.14,("Attack",8))
        (ASSET.with_suffix(".jpg")).write_bytes((PROOF/"final-three-quarter.jpg").read_bytes())
if __name__=="__main__":
    path=(ROOT/"test-results/fen-hound-first-study.glb") if STUDY else ASSET
    if args.verify_only:
        check(path)
    else:
        if not args.render_only:
            if not args.export_only: make()
            path.parent.mkdir(parents=True,exist_ok=True)
            export(path)
            check(path)
        photograph(path)
