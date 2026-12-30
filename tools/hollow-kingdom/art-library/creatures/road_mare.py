"""Bracken's iron-grey cob. Anatomical sections, soft-tissue planes and conforming saddlery.

Blender units are metres. Y points back along the horse and Z is height. The
limb hinges and the saddle socket are the original rider rig's landmarks.
"""
import math
import random
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, kdtree, noise
from mathutils.bvhtree import BVHTree

import bracken as foundation
from bracken import Piece, active, horse, linear, material, mix

TAU = math.tau
ROOT = Path(__file__).resolve().parents[4]


def clamp(n, lo=0, hi=1):
    return max(lo, min(n, hi))


def ramp(a, b, v):
    t = clamp((v-a)/(b-a))
    return t*t*(3-2*t)


def bump(y, z, cy, cz, wy, wz):
    return math.exp(-((y-cy)/wy)**2 - ((z-cz)/wz)**2)


def sections(rows, steps=3):
    """Cubic interpolation passing through every art-directed cross-section."""
    pts = np.array(rows)
    for i in range(len(pts)-1):
        p0, p1, p2, p3 = pts[max(0,i-1)], pts[i], pts[i+1], pts[min(len(pts)-1,i+2)]
        for j in range(steps):
            t = j/steps
            yield .5*(2*p1 + (-p0+p2)*t + (2*p0-5*p1+4*p2-p3)*t*t + (-p0+3*p1-3*p2+p3)*t**3)
    yield pts[-1]


def shell(piece, rows, make, count=32):
    rings = []
    for row in rows:
        ring = [piece.point(*make(row, i*TAU/count)) for i in range(count)]
        if rings:
            for i in range(count):
                j = (i+1)%count
                piece.face([rings[-1][i],rings[-1][j],ring[j],ring[i]])
        rings.append(ring)
    piece.face(rings[0][::-1])
    piece.face(rings[-1])


# Longitudinal sections: y, width, spine, underside, height of widest point.
# A high rear quarter, long sloping scapula and brisket turn into the arched
# crest and thinner throatlatch without an intersecting primitive at the chest.
TRUNK = [
    (.858,.015,1.34,1.23,1.29),(.825,.14,1.45,1.05,1.29),
    (.74,.264,1.535,.96,1.26),(.58,.323,1.57,.925,1.24),
    (.40,.323,1.546,.944,1.21),(.24,.296,1.503,.904,1.18),
    (.07,.308,1.485,.837,1.145),(-.12,.327,1.492,.806,1.135),
    (-.29,.327,1.54,.81,1.14),(-.43,.301,1.618,.835,1.19),
    (-.56,.274,1.66,.902,1.23),(-.64,.238,1.718,1.05,1.29),
    (-.735,.196,1.827,1.31,1.54),(-.84,.159,1.942,1.47,1.72),
    (-.95,.124,2.014,1.62,1.83),(-1.03,.094,2.035,1.77,1.92),
    (-1.091,.048,2.016,1.89,1.968),(-1.11,.015,1.995,1.94,1.972)]


def trunk_point(row, a):
    y, width, top, under, equator = row
    c, s = math.cos(a), math.sin(a)
    z = equator + (top-equator if s>0 else equator-under)*s
    # Integrated scapula, triceps, external oblique and gluteal planes.
    relief = .061*bump(y,z,-.48+.52*(z-1.17),1.23,.11,.28)
    relief -= .031*bump(y,z,-.34+.39*(z-1.18),1.22,.065,.24)
    relief += .025*bump(y,z,.55+.26*(z-1.18),1.23,.145,.23)
    relief -= .021*bump(y,z,.32+.22*(z-1.16),1.23,.11,.20)
    relief += .041*bump(y,z,-.72-.60*(z-1.51),1.55,.105,.25)
    relief -= .026*bump(y,z,-.72-.55*(z-1.63),1.60,.09,.20)
    # Broad rib cage falls into the flank hollow in front of the stifle.
    relief += .027*bump(y,z,-.03,1.08,.26,.23)
    relief -= .026*bump(y,z,.285,1.136,.11,.12)
    z -= .047*bump(y,z,-.12,.849,.41,.135)
    x = c*(width+relief*abs(c))
    w = horse.skin("Body","Neck",ramp(-.47,-.84,y))
    if y < -.91:
        w = horse.skin("Neck","Head",ramp(-.91,-1.12,y)*.85)
    return (x,y,z), w


# Skull sections are perpendicular to the nasal bridge. Their underside and
# brow can change depth independently. The ramus is deepest behind the eye.
HEAD = [
    (-.99,1.938,.055,.07,.10),(-1.035,1.935,.120,.092,.167),
    (-1.099,1.897,.139,.096,.188),(-1.159,1.841,.131,.089,.149),
    (-1.217,1.770,.107,.073,.10),(-1.286,1.685,.085,.059,.081),
    (-1.352,1.604,.083,.057,.065),(-1.398,1.551,.102,.066,.064),
    (-1.429,1.516,.092,.056,.057),(-1.45,1.494,.064,.042,.036),
    (-1.462,1.482,.017,.015,.012)]


def skull_point(row, a):
    cy,cz,width,up,down = row
    c,s = math.cos(a),math.sin(a)
    r = s*(up if s>0 else down)
    y,z=cy-.75*r,cz+.662*r
    relief=.034*bump(y,z,-1.072,1.809,.080,.091)-.019*bump(y,z,-1.164,1.903,.044,.031)
    relief+=.026*bump(y,z,-1.166,1.943,.076,.025)+.023*bump(y,z,-1.397,1.56,.044,.035)
    relief+=.016*bump(y,z,-1.219,1.81,.074,.023)
    relief-=.014*bump(y,z,-1.419,1.537,.024,.016)
    return (c*(width+relief*abs(c)),y,z),"Head"


def bone_weights(limb, side, z):
    levels = ([("Pastern",.155),("Cannon",.64),("Upper",1.23)] if limb=="fore"
              else [("Pastern",.15),("Cannon",.58),("Gaskin",.91),("Thigh",1.23)])
    start = levels[0][0]
    for i,(part,level) in enumerate(levels):
        after = levels[i+1][0] if i+1<len(levels) else "Body"
        before = limb+part+"."+side
        end = limb+after+"."+side if after!="Body" else "Body"
        width = .045 if level<.7 else .13
        if z < level+width:
            return horse.skin(before,end,ramp(level-width,level+width,z))
    return {"Body":1}


FORE = [
    (.074,-.532,.048,.064),(.115,-.518,.047,.059),(.161,-.484,.046,.061),
    (.188,-.478,.057,.070),(.212,-.482,.055,.072),(.25,-.493,.039,.047),
    (.38,-.502,.035,.043),(.54,-.521,.036,.046),(.593,-.532,.047,.050),
    (.631,-.545,.054,.058),(.669,-.542,.055,.067),(.71,-.522,.047,.061),
    (.82,-.505,.063,.082),(.94,-.477,.077,.095),(1.025,-.438,.085,.117),
    (1.09,-.445,.107,.132),(1.18,-.485,.129,.143),(1.31,-.464,.128,.156),
    (1.43,-.412,.081,.095),(1.48,-.396,.042,.059)]
HIND = [
    (.073,.555,.050,.065),(.123,.579,.045,.065),(.169,.61,.046,.059),
    (.199,.617,.059,.070),(.233,.623,.049,.06),(.272,.62,.039,.045),
    (.43,.646,.038,.045),(.519,.666,.044,.052),(.569,.692,.059,.071),
    (.609,.674,.058,.088),(.638,.646,.052,.068),(.74,.55,.073,.109),
    (.854,.443,.095,.14),(.921,.406,.119,.185),(1.026,.461,.142,.202),
    (1.15,.523,.150,.211),(1.28,.575,.14,.192),(1.407,.584,.107,.154),
    (1.48,.56,.050,.088)]


def limb_point(row, a, limb, side, sign):
    z,y,rx,ry = row
    c,s = math.cos(a),math.sin(a)
    # Flat cannon bone forward, paired flexor tendons behind. Hip and
    # shoulder attachments sit further out than the feet.
    x0=.204+.022*ramp(.69,1.14,z)-.064*ramp(1.22,1.49,z)
    tendon=1-.17*math.exp(-((s-.47)/.22)**2)*(ramp(.21,.29,z)*(1-ramp(.52,.62,z)))
    x=sign*(x0+c*rx*tendon)
    return (x,y+s*ry,z),bone_weights(limb,side,z)


def pigment(p):
    x,y,z = p
    ax=abs(x)
    grain=noise.noise(Vector((ax*5.4,y*5.1,z*5.8)))
    # Irregular dapple rings sit mostly on the barrel and croup. A quieter
    # neck, charcoal points and a mealy muzzle anchor the silver coat.
    shade=.35+.24*grain+.17*ramp(.89,1.5,z)-.09*ramp(.18,.34,ax)
    shade-=.14*bump(y,z,-.45+.45*(z-1.23),1.22,.07,.23)
    shade+=.12*bump(y,z,.58,1.30,.20,.21)
    coat=mix((49,48,49),(160,152,135),shade)
    muscle_light=.22*bump(y,z,-.48+.5*(z-1.17),1.27,.077,.24)
    muscle_light+=.28*bump(y,z,.61,1.18,.10,.20)
    muscle_light+=.18*bump(y,z,-.78-.56*(z-1.62),1.65,.072,.17)
    coat=mix(coat,(166,150,126),muscle_light)
    if -.69<y and z>.83:
        cell=noise.voronoi(Vector((ax*11,y*11+grain*.6,z*13)),distance_metric="DISTANCE")[0]
        ring=math.exp(-((cell[1]-cell[0]-.12)/.117)**2)
        field=ramp(-.69,-.29,y)*ramp(.83,1.057,z)*(1-.55*ramp(1.44,1.57,z))
        coat=mix(coat,(199,194,178),(.59*ring+.09*grain)*field)
    if y < -.93:
        coat=mix(coat,(54,48,46),.39*bump(y,z,-1.095,1.843,.072,.069))
        coat=mix(coat,(173,158,135),.35*bump(y,z,-1.21,1.824,.080,.033))
    coat=mix(coat,(51,47,44),ramp(.96,.47,z)*(.92+.08*grain))
    coat=mix(coat,(89,82,72),ramp(.247,.098,z)*.44)
    coat=mix(coat,(56,52,49),ramp(-1.285,-1.427,y)*.96)
    coat=mix(coat,(59,53,47),.74*bump(y,z,-1.146,1.907,.046,.043))
    # Broken star tapers down the bridge. Use the dorsal half of the skull.
    if y < -1.07 and z > 1.65:
        top=ramp(1.892+(y+1.20)*1.18,1.927+(y+1.20)*1.18,z)
        blaze=.011+.025*bump(y,z,-1.19,1.938,.066,.085)
        coat=mix(coat,(209,202,177),top*ramp(blaze+.002,blaze-.005,ax+.006*grain))
    if x<0 and y>.30:
        coat=mix(coat,(184,175,150),ramp(.295+.025*grain,.236,z))
    return (*linear(coat),1)


def coat_surface(rig, mat):
    raw=Piece()
    shell(raw,sections(TRUNK),trunk_point)
    shell(raw,sections(HEAD),skull_point)
    def muscle(rows,joint):
        # Horizontal contour rings make the masseter, chin, pectorals and
        # hamstrings part of the skin. Control points follow muscle insertions.
        def point(row,a):
            x,y,z,rx,ry=row
            return (x+rx*math.cos(a),y+ry*math.sin(a),z),joint(z) if callable(joint) else joint
        shell(raw,sections(rows,2),point,20)
    muscle([(0,-1.434,1.426,.021,.024),(0,-1.435,1.44,.055,.048),
            (0,-1.415,1.460,.077,.062),(0,-1.378,1.482,.071,.064),
            (0,-1.35,1.509,.057,.052),(0,-1.323,1.543,.035,.033)],"Head")
    for sign,side in [(1,"L"),(-1,"R")]:
        def mirrored(rows):
            return [(sign*x,y,z,rx,ry) for x,y,z,rx,ry in rows]
        muscle(mirrored([(.062,-1.083,1.699,.022,.030),(.075,-1.071,1.723,.051,.064),
                         (.083,-1.06,1.769,.065,.095),(.089,-1.070,1.826,.072,.104),
                         (.082,-1.102,1.881,.065,.074),(.077,-1.127,1.916,.030,.047)]),"Head")
        muscle(mirrored([(.094,-.448,.836,.042,.042),(.098,-.506,.91,.084,.114),
                         (.106,-.548,1.02,.117,.135),(.108,-.553,1.128,.127,.141),
                         (.094,-.539,1.253,.105,.125),(.09,-.52,1.33,.060,.066)]),"Body")
        muscle(mirrored([(.216,.625,.69,.032,.058),(.223,.604,.797,.073,.099),
                         (.222,.605,.896,.091,.128),(.197,.63,1.020,.126,.157),
                         (.174,.643,1.196,.155,.169),(.172,.60,1.368,.144,.156),
                         (.153,.557,1.469,.100,.122),(.129,.53,1.52,.048,.062)]),
               lambda z:bone_weights("hind",side,z))
        for name,rows in [("fore",FORE),("hind",HIND)]:
            shell(raw,sections(rows,2),lambda r,a:limb_point(r,a,name,side,sign),24)
    body=raw.finish("Anatomy | iron-grey cob",rig,mat)
    body.modifiers.clear()
    active(body)
    # Voxel union removes internal surfaces. The profile and weight field come
    # from the anatomical sections above, independently of the previous mare.
    tree=kdtree.KDTree(len(raw.p))
    for i,p in enumerate(raw.p):
        tree.insert(p,i)
    tree.balance()
    body.data.remesh_voxel_size=.009
    bpy.ops.object.voxel_remesh()
    for kind,settings in [("SMOOTH",{"factor":.86,"iterations":7}),("DECIMATE",{"ratio":.098})]:
        mod=body.modifiers.new(kind,kind)
        for key,val in settings.items():setattr(mod,key,val)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    body.vertex_groups.clear()
    groups={b.name:body.vertex_groups.new(name=b.name) for b in rig.data.bones}
    for v in body.data.vertices:
        weights={}
        for _,idx,dist in tree.find_n(v.co,6):
            for joint,w in raw.w[idx].items():
                weights[joint]=weights.get(joint,0)+w/(dist+.004)**2
        top=sorted(weights.items(),key=lambda t:-t[1])[:4]
        total=sum(w for _,w in top)
        for n,w in top:
            if w>0:groups[n].add([v.index],w/total,"REPLACE")
    body.data.materials.clear()
    body.data.materials.append(mat)
    for face in body.data.polygons:
        face.material_index=0
        face.use_smooth=True
    data=body.data
    for old in list(data.color_attributes):data.color_attributes.remove(old)
    col=data.color_attributes.new("Pigment","FLOAT_COLOR","POINT")
    col.data.foreach_set("color",[c for v in data.vertices for c in pigment(v.co)])
    for old in list(data.uv_layers):data.uv_layers.remove(old)
    uv=data.uv_layers.new(name="Coat nap")
    for f in data.polygons:
        axis=max(range(3),key=lambda i:abs(f.normal[i]))
        u,v=((1,2),(0,2),(1,0))[axis]
        for j in f.loop_indices:
            p=data.vertices[data.loops[j].vertex_index].co
            uv.data[j].uv=(2.3*p[u]+.16*math.sin(4*p[v]),2.3*p[v])
    mod=body.modifiers.new("Skin","ARMATURE")
    mod.object=rig
    bpy.context.view_layer.update()
    return body


def coat_material():
    mat=material("Iron dapple | short winter coat",(133,129,117),.81)
    nt=mat.node_tree
    paint=nt.nodes.new("ShaderNodeVertexColor")
    paint.layer_name="Pigment"
    rng=np.random.default_rng(249)
    n=rng.normal(0,1,(256,256))
    nap=sum(np.roll(n,i,axis=1) for i in range(6))/math.sqrt(6)
    tex=nt.nodes.new("ShaderNodeTexImage")
    tex.image=foundation.image("Short guard-hair pigment",np.clip(.91+.036*nap+.012*n,.69,1)[:,:,None])
    mult=nt.nodes.new("ShaderNodeMixRGB")
    mult.blend_type="MULTIPLY"
    mult.inputs[0].default_value=1
    nt.links.new(tex.outputs[0],mult.inputs[1])
    nt.links.new(paint.outputs[0],mult.inputs[2])
    nt.links.new(mult.outputs[0],nt.nodes["Principled BSDF"].inputs["Base Color"])
    return mat



def head_furniture(rig,tree,mats):
    lids,eyes,irises,pupils,nostrils,velvet,earskin,metal,bridle=(Piece() for _ in range(9))

    def sidehit(sign,y,z,lift=0):
        hit=tree.ray_cast(Vector((sign*.65,y,z)),Vector((-sign,0,0)))[0]
        if hit is None:
            raise ValueError(f"No skin at {(y,z)}")
        return hit+Vector((sign*lift,0,0))

    for sign in (-1,1):
        def almond(target,cy,cz,dy,dz,depth,base,tilt=0):
            rings=[]
            for scale in (1,.86,.59,.26,.025):
                row=[]
                for i in range(28):
                    a=i*TAU/28
                    h=math.cos(a)*scale
                    v=math.sin(a)*scale*(.70+.3*abs(math.sin(a)))
                    row.append(target.point(sidehit(sign,cy+dy*h,cz+dz*v+tilt*h,
                                                   base+depth*(1-scale**2)),"Head"))
                if rings:
                    for i in range(28):
                        j=(i+1)%28
                        target.face([rings[-1][i],rings[-1][j],row[j],row[i]])
                rings.append(row)
            target.face(rings[-1])

        ey,ez=-1.153,1.916
        almond(eyes,ey,ez,.037,.016,.009,.001,.004)
        almond(irises,ey-.003,ez,.021,.011,.002,.0085,.002)
        almond(pupils,ey-.004,ez,.014,.0045,.001,.011,.001)
        for up in (-1,1):
            shape=[]
            for j in range(15):
                t=j/14
                y=ey+(2*t-1)*.038
                z=ez+.004*(2*t-1)+up*.016*math.sin(math.pi*t)**.84
                shape.append(sidehit(sign,y,z,.002))
            lids.tube(shape,[.001+(.005 if up==1 else .0027)*math.sin(math.pi*j/14)**.68 for j in range(15)],
                      "Head",axis=(1,0,0),sides=8)
        # The naris is a slanted crescent with a raised alar fold. Its caudal
        # edge opens vertically when seen from in front.
        ny,nz=-1.425,1.54
        almond(nostrils,ny,nz,.031,.018,.0016,.0032,.012)
        pts=[]
        for k in range(25):
            a=-.53+math.pi*1.56*k/24
            h=math.cos(a)
            pts.append(sidehit(sign,ny+.032*h,nz+.019*math.sin(a)+.012*h,.0034))
        lids.tube(pts,[.001+.0028*math.sin(math.pi*k/24) for k in range(25)],"Head",axis=(1,0,0),sides=8)
        line=[]
        for y,z in [(-1.459,1.470),(-1.449,1.465),(-1.433,1.47),(-1.411,1.478),
                    (-1.385,1.488),(-1.36,1.499),(-1.345,1.515)]:
            try:line.append(sidehit(sign,y,z,.0008))
            except ValueError:pass
        if len(line)>2:
            nostrils.tube(line,[.001+.0023*math.sin(math.pi*j/(len(line)-1)) for j in range(len(line))],
                         "Head",axis=(1,0,0),sides=6)

        # Fully modelled pinna: thick rim, convex haired back and concave
        # lambent inner bowl. The far ear swivels several degrees outward.
        base=Vector((sign*.071,-1.017,1.991))
        outward=.24 if sign<0 else .10
        across=Vector((sign*math.cos(outward),math.sin(outward),0))
        forward=Vector((sign*math.sin(outward),-math.cos(outward),-.14)).normalized()
        def earpt(a,scale,depth):
            z=(.5+.5*math.sin(a))*scale+.5*(1-scale)
            wid=math.cos(a)*.052*(1-.68*z)*scale
            return base+across*(wid+.040*z)+Vector((0,.043*z,.168*z))+forward*depth
        for dst,radii in [(earskin,[(.03,-.040),(.69,-.027),(1,0),(.96,.012),(.75,.016)]),
                          (velvet,[(.75,.016),(.56,.004),(.26,-.010),(.015,-.013)])]:
            rings=[]
            for scale,depth in radii:
                row=[dst.point(earpt(i*TAU/32,scale,depth),"Head") for i in range(32)]
                if rings:
                    for i in range(32):
                        j=(i+1)%32
                        dst.face([rings[-1][i],rings[-1][j],row[j],row[i]])
                rings.append(row)
            if dst is velvet:dst.face(rings[-1])
            else:dst.face(rings[0][::-1])

        # Flat cheekpiece and noseband meet at the bit, well below the eye.
        rows=[(-1.045,2.001),(-1.078,1.955),(-1.10,1.908),(-1.135,1.845),
              (-1.205,1.758),(-1.284,1.659),(-1.365,1.557)]
        cheek=[sidehit(sign,y,z,.006) for y,z in rows]
        bridle.tube(cheek,[(.003,.010)]*len(cheek),"Head",axis=(1,0,0),sides=8)
        for cy,cz,rad in [(-1.36,1.552,.020),(-1.104,1.899,.013)]:
            ctr=sidehit(sign,cy,cz,.012)
            pts=[ctr+Vector((0,rad*math.cos(k*TAU/28),rad*math.sin(k*TAU/28))) for k in range(29)]
            metal.tube(pts,[.0033]*29,"Head",axis=(1,0,0),sides=8)

    # Noseband follows a plane normal to the muzzle, with a thickness of
    # 3 mm and full contact. The crownpiece passes behind the ears.
    def band(row,width):
        rings=[]
        for s in (-1,-.8,.8,1):
            section=list(row)
            section[0]+=.62*s*width
            section[1]+=.78*s*width
            section[2]+=.004
            section[3]+=.004
            section[4]+=.004
            pts=[skull_point(section,a*TAU/48)[0] for a in range(48)]
            ring=[bridle.point(p,"Head") for p in pts]
            if rings:
                for i in range(48):
                    j=(i+1)%48
                    bridle.face([rings[-1][i],rings[-1][j],ring[j],ring[i]])
            rings.append(ring)
    band(HEAD[6],.013)
    for piece,key,name in [(eyes,"eye","Cornea"),(irises,"iris","Amber iris"),(pupils,"dark","Horizontal pupil"),
                           (nostrils,"dark","Nares and lip line"),(lids,"rim","Orbital and nasal folds"),
                           (earskin,"ear","Pinnae"),(velvet,"inner","Ear bowls"),(bridle,"leather","Headstall"),
                           (metal,"metal","Snaffle and rosettes")]:
        piece.finish(name,rig,mats[key])


def feet(rig,mats):
    wall=Piece()
    rim=Piece()
    for sign,side in [(1,"L"),(-1,"R")]:
        for limb,cy in [("fore",-.53),("hind",.555)]:
            bone=limb+"Pastern."+side
            # Wider near the toe than the heel. Coronet slopes down towards the heel.
            def hoof(row,a):
                z,wx,wy,shift=row
                c,s=math.cos(a),math.sin(a)
                return (sign*.204+c*wx*(1-.13*s),cy+s*wy+shift,z-.016*s*ramp(.02,.103,z)),bone
            shell(wall,[(.016,.066,.089,-.025),(.021,.078,.100,-.025),(.034,.079,.099,-.024),
                        (.065,.070,.085,-.015),(.103,.055,.070,-.003)],hoof)
            shell(rim,[(.096,.057,.073,-.004),(.102,.057,.072,-.003),(.112,.052,.066,-.002)],hoof)
    wall.finish("Sloping horn hoof walls",rig,mats["hoof"])
    rim.finish("Coronets",rig,mats["rim"])


def locks(rig,tree,mats):
    """Curved, solid hair masses with an irregular, directional surface texture."""
    hair=Piece()
    flyaway=Piece()
    rng=random.Random(8146)
    def lock(path,widths,depths,wide,bones,uoffset):
        rows=[]
        edges=[]
        for j,pt in enumerate(path):
            t=j/(len(path)-1)
            tangent=(Vector(path[min(len(path)-1,j+1)])-Vector(path[max(0,j-1)])).normalized()
            w=Vector(wide)
            w=(w-tangent*w.dot(tangent)).normalized()
            n=tangent.cross(w).normalized()
            row=[]
            for i in range(12):
                a=TAU*i/12
                pos=Vector(pt)+w*(widths[j]*math.cos(a))+n*(depths[j]*math.sin(a))
                row.append(hair.point(pos,bones[j]))
            if rows:
                for i in range(12):
                    k=(i+1)%12
                    u=i/12
                    v=(i+1)/12
                    hair.face([rows[-1][i],rows[-1][k],row[k],row[i]],
                              [(uoffset+u,(j-1)/(len(path)-1)),(uoffset+v,(j-1)/(len(path)-1)),
                               (uoffset+v,t),(uoffset+u,t)])
            rows.append(row)
            # Narrow, masked surface just above the solid lock. Fibres resolve
            # at the tips and break the outline of the underlying hair mass.
            card=[flyaway.point(Vector(pt)+w*(v*widths[j]*1.31)+n*(depths[j]*(1-.37*v*v)+.003),bones[j])
                  for v in (-1,-.5,0,.5,1)]
            if edges:
                for i in range(4):
                    flyaway.face([edges[-1][i],edges[-1][i+1],card[i+1],card[i]],
                                 [(i/4,(j-1)/(len(path)-1)),((i+1)/4,(j-1)/(len(path)-1)),
                                  ((i+1)/4,t),(i/4,t)])
            edges.append(card)
        hair.face(rows[0][::-1]);hair.face(rows[-1])
    # Cascading mane follows the sculpt surface through the bend of the neck.
    for sign,count in [(1,26),(-1,16)]:
        for i in range(count):
            t=i/(count-1)
            y=-.37-.692*t
            top=tree.ray_cast(Vector((0,y,2.4)),Vector((0,0,-1)))[0].z
            length=(.088+.115*math.sin(math.pi*t)**.8+.038*math.cos(18*t)+.068*rng.random())*(1 if sign>0 else .57)
            sweep=.067+.084*rng.random()
            path=[]
            bone=horse.skin("Body","Neck",ramp(-.42,-.78,y)) if y>-.90 else horse.skin("Neck","Head",ramp(-.90,-1.07,y))
            for k in range(8):
                q=k/7
                yy=y+sweep*q-.016*math.sin(q*math.pi)
                zz=top+.013-length*q**1.42
                hit=tree.ray_cast(Vector((sign*.55,yy,zz)),Vector((-sign,0,0)))[0]
                xx=abs(hit.x) if hit else .044*math.sin(q*2.9)
                path.append((sign*(xx+.008+.012*math.sin(q*math.pi)),yy,zz))
            width=rng.uniform(.019,.035)
            lock(path,[width*n for n in (.32,.85,1,.91,.73,.48,.25,.025)],
                 [.007,.012,.013,.012,.010,.008,.004,.001],(0,1,-.30),[bone]*8,rng.random())
    for i in range(14):
        t=i/13
        x=(t-.5)*.12
        length=.55+.52*math.sin(t*2.4)+rng.uniform(-.13,.1)
        path=[]
        for j in range(7):
            v=j/6
            xx=x*(1-.25*v)+.053*v
            yy=-1.014-.213*v*length+.010*math.sin(t*5+v*2)
            hit=tree.ray_cast(Vector((xx,yy,2.4)),Vector((0,0,-1)))[0]
            path.append((xx,yy,hit.z+.006+.010*math.sin(v*math.pi)))
        lock(path,[.007,.014,.016,.013,.010,.006,.0008],[.004,.009,.010,.009,.006,.004,.001],
             (1,0,0),["Head"]*7,rng.random())
    # A heavy dock, concave inner edge, outward swing and tapered broken ends.
    for i in range(29):
        a=i*TAU/29
        x,y=math.cos(a),math.sin(a)
        drift=rng.uniform(-.04,.035)
        path=[(.033*x,.789+.025*y,1.388),(.054*x,.877+.037*y,1.305),
              (.069*x,.936+.053*y,1.13),(.093*x,.973+.061*y,.924),
              (.092*x+.016,1.022+.068*y,.71),(.074*x+.024,1.095+.063*y,.51),
              (.043*x+.028,1.119+.043*y,.355),(.023*x+drift,1.095+.033*y,.261+rng.uniform(-.048,.058))]
        lock(path,[.017,.025,.028,.034,.037,.031,.021,.001],[.013,.021,.025,.028,.029,.024,.013,.001],
             (-y,x,0),[horse.skin("Body","Tail",.55),"Tail","Tail",horse.skin("Tail","TailTip",.4),
                       horse.skin("Tail","TailTip",.77),"TailTip","TailTip","TailTip"],rng.random())
    hair.finish("Solid swept mane, forelock and tail",rig,mats["hair"])
    flyaway.finish("Flyaway guard hairs",rig,mats["wisps"])


def tack(rig,tree,mats):
    # Retain the hand-sewn cloth and the centre of the riding saddle. Drape
    # the edges against the actual ribcage and remove the old airborne reins.
    cloth=foundation.saddlecloth(rig,mats["cloth"])
    for v in cloth.data.vertices:
        x,y,z=v.co
        if abs(x)>.16:
            s=1 if x>0 else -1
            hit=tree.ray_cast(Vector((s*.65,y,z)),Vector((-s,0,0)))[0]
            if hit:
                t=ramp(.16,.235,abs(x))
                v.co.x=x*(1-t)+(hit.x+s*.012)*t
    stock=horse.build_mesh(rig)
    foundation.retain(stock,lambda n,p:n=="leather" or (n in ("rein","brass") and p.y>-.22 and p.z<1.45))
    stock.name="Leather seat, girth and stirrups"
    active(stock)
    bpy.ops.object.material_slot_remove_unused()
    for slot in stock.material_slots:
        slot.material=mats["metal" if slot.material.name=="brass" else "leather"]
    # Waxed stirrup straps and pommel have a darker, warmer tone than the mare.
    pad=Piece()
    for cy,cz,w,h in [(-.195,1.553,.172,.037),(.223,1.564,.189,.052)]:
        pts=[(.19*k/8,cy+.011*(k/8)**2,cz-.075*(k/8)**2) for k in range(-8,9)]
        pad.tube(pts,[(h*.69*(1-.75*abs(k/8)**2),h*(1-.81*abs(k/8)**2)) for k in range(-8,9)],
                 "Body",axis=(0,1,0),sides=12)
    pad.finish("Saddle rolls",rig,mats["leather"])
    straps=Piece()
    for sign in (-1,1):
        path=[]
        for x,y,z in sections([(.112,-1.36,1.552),(.16,-1.20,1.499),(.185,-.97,1.463),
                               (.208,-.74,1.485),(.216,-.55,1.533),(.183,-.38,1.582),
                               (.147,-.325,1.604),(.110,-.24,1.58),(.090,-.19,1.555)]):
            hit=tree.ray_cast(Vector((sign*.65,y,z)),Vector((-sign,0,0)))[0]
            path.append((sign*max(x,abs(hit.x)+.012 if hit else x),y,z))
        start=len(straps.p)
        straps.tube(path,[(.003,.006)]*len(path),"Body",axis=(1,0,0),sides=8)
        for j,(_,y,_) in enumerate(path):
            weights=horse.skin("Head","Neck",ramp(-1.32,-.85,y)) if y<-.85 else horse.skin("Neck","Body",ramp(-.85,-.43,y))
            for k in range(8):straps.w[start+j*8+k]=weights
    straps.finish("Continuous bridle reins",rig,mats["leather"])
    foundation.saddler(rig,{"bag":mats["leather"],"edge":mats["rim"],"brass":mats["metal"]},reins=False)



def author():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    horse.palette()
    rig=horse.rig()
    cloth_map,guard_map=foundation.textiles()
    colors={"eye":((24,22,22),.24),"dark":((18,16,16),.71),"iris":((60,43,30),.32),
            "rim":((64,58,53),.82),"ear":((98,91,80),.84),"inner":((71,56,52),.89),
            "leather":((79,48,32),.59),"hoof":((76,71,61),.70),"metal":((155,128,78),.42)}
    mats={key:material(key.title()+" | iron-grey cob",color,rough,.62 if key=="metal" else 0)
          for key,(color,rough) in colors.items()}
    mats["cloth"]=material("Heron twill",(141,83,52),.88,texture=cloth_map)
    yy,xx=np.mgrid[:384,:256]
    u,v=xx/256,yy/383
    fibers=(.5+.5*np.cos(TAU*(u*47+.38*np.sin(8*v+6*u)+.20*np.sin(16*v+12*u))))**3
    clump=.5+.5*np.cos(TAU*(u*6+.25*np.sin(4*v+3*u)))
    rgb=np.stack((.170+.088*v,.163+.077*v,.151+.056*v),axis=-1)
    tex=foundation.image("Combed charcoal guard hairs",rgb*(.73+.30*clump+.46*fibers)[:,:,None])
    mats["hair"]=material("Combed mane",(60,54,44),.66,texture=tex)
    mats["wisps"]=material("Unbound ends",(49,43,38),.83,texture=guard_map,mask=True)
    body=coat_surface(rig,coat_material())
    tree=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
    feet(rig,mats)
    head_furniture(rig,tree,mats)
    locks(rig,tree,mats)
    tack(rig,tree,mats)
    horse.horse_actions(rig)
    rig.animation_data.action=bpy.data.actions["HorseIdle"]
    scene=bpy.context.scene
    scene.frame_start,scene.frame_end=0,72
    scene.frame_set(0)
    active(rig)
    bpy.data.orphans_purge(do_recursive=True)
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version=0
    for area in bpy.context.screen.areas:
        if area.type=="VIEW_3D":
            sp=area.spaces.active
            sp.overlay.show_overlays=False
            sp.region_3d.view_rotation=Vector((-3.7,2.5,-.6)).to_track_quat("-Z","Y")
            sp.region_3d.view_location=(0,-.10,1.09)
            sp.region_3d.view_distance=4
            sp.shading.color_type="MATERIAL"
    bpy.ops.wm.save_as_mainfile(filepath=str(foundation.SOURCE),compress=True)


def export():
    bpy.ops.wm.open_mainfile(filepath=str(foundation.SOURCE))
    rig=next(o for o in bpy.context.scene.objects if o.type=="ARMATURE")
    rig.animation_data.action=None
    assert all(im.packed_file for im in bpy.data.images if im.users)
    model=[o for o in bpy.context.scene.objects if o.type=="MESH"]
    # One surface per material at runtime; the source keeps fittings editable.
    details=[o for o in model if not o.name.startswith("Anatomy")]
    for obj in details:
        if obj.data.uv_layers.active:obj.data.uv_layers.active.name="Fabric and hair"
    active(details[0])
    for obj in details:obj.select_set(True)
    bpy.ops.object.join()
    active(rig)
    for obj in bpy.context.scene.objects:
        if obj.type=="MESH":obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(foundation.FINAL),export_format="GLB",use_selection=True,
                              export_animations=True,export_animation_mode="ACTIONS",export_frame_range=False,
                              export_force_sampling=False,export_optimize_animation_size=False,export_anim_slide_to_zero=True,
                              export_vertex_color="NAME", export_vertex_color_name="Pigment",
                              export_yup=True,export_cameras=False,export_lights=False)


def check():
    import hashlib
    import json
    header=horse.header(foundation.FINAL)
    motions,joints,size=foundation.check(foundation.FINAL)
    stock,original,_=foundation.check(horse.OUT/"horse.glb")
    assert joints==original and motions==stock and len(joints)==20
    prims=[p for m in header["meshes"] for p in m["primitives"]]
    coat=next(p for p in prims if "Iron dapple" in header["materials"][p["material"]]["name"])
    assert {"COLOR_0","TEXCOORD_0","JOINTS_0","WEIGHTS_0"} <= set(coat["attributes"])
    assert len(header["images"])==4 and all("bufferView" in im for im in header["images"])
    result={"asset":"Bracken, iron-grey road mare","blender":bpy.app.version_string,"joints":len(joints),
            "restMatchesOriginal":True,"saddleHeight":horse.SADDLE_Y,"riderPelvisHeight":horse.check_rider_fit(horse.OUT/"rider.glb"),
            "dimensionsMetres":size,"gaits":motions,"triangles":sum(header["accessors"][p["indices"]]["count"]//3 for p in prims),
            "primitives":len(prims),"textures":len(header["images"]),
            "sha256":hashlib.sha256(foundation.FINAL.read_bytes()).hexdigest()}
    path=ROOT/"docs/assets/creature-recovery/horse/roundtrip.json"
    path.write_text(json.dumps(result,indent="\t")+"\n",encoding="utf8")
    print(result)


def main(args):
    if "--check-only" not in args:
        if "--export-only" not in args:author()
        export()
    check()
