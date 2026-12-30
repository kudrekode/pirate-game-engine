"""Authored cross-sections for a wingless, sail-backed marsh predator."""
import math

from mathutils import Vector

from surfaces import linear, mix

TAU = math.tau


def blend(a, b, t):
    return {a: 1 - t, b: t}


def interpolate_weights(a, b, t):
    a = {a: 1} if isinstance(a, str) else a
    b = {b: 1} if isinstance(b, str) else b
    return {k: a.get(k, 0) * (1 - t) + b.get(k, 0) * t for k in a.keys() | b.keys()}


def hide_pigment(p):
    x, y, z = p
    # Ventral countershading curves over the muzzle, then falls below the jaw
    # and into the flank. Large bands cross the existing fine skin relief.
    ventral = .76 - .12 * math.sin(3.1 * y) + .39 * min(1, max(0, -y - .08))
    cool = .5 + .5 * math.sin(8 * y + z * 5) * math.cos(6.2 * x - 2.8 * z)
    c = mix((43, 66, 74), (90, 123, 116), .2 + .75 * cool)
    bars = max(0, math.cos(14.6 * y + 6.2 * z + math.sin(11 * x + 2 * y))) ** 2.3
    c = mix(c, (20, 32, 38), bars * .73)
    belly = min(1, max(0, (ventral - z) * 4.5))
    belly *= min(1, max(0, 1.22 - abs(x) * 1.6))
    # The tail keeps its dark axial stripe and a restrained lateral gold seam.
    tail = min(1, max(0, (y - .66) * 2.3))
    c = mix(c, (163, 137, 100), belly * .86 * (1 - .80*tail))
    stripe = max(0, 1-abs(z - (.90 + .06*math.sin(y*5)-.12*y))*15)
    c = mix(c,(140,142,104),stripe*.45*min(1,abs(x)*2.1))
    if z < .40:
        c = mix(c, (43, 53, 57), (.40 - z) * 1.95)
    # Broken countershading on the muzzle frames the orbit. A narrow
    # dorsal stripe fades before the neck hinge and into the nose tip.
    head = min(1, max(0, (-y - .98)*5))
    mask = max(0, 1 - abs(z - 1.395 - .045*math.sin((y+1.2)*5))*11)
    c = mix(c, (32, 46, 48), head*mask*.64)
    scale = 1 + .04 * math.sin(x * 32 + z * 13) * math.cos(y * 43 - z * 21)
    return linear(tuple(channel * scale for channel in c))


def loft(g, rows, axis=(1, 0, 0), count=20):
    """Section widths and depths vary independently, including dorsal vs ventral depth."""
    centers = [Vector(row[0]) for row in rows]
    last = None
    for index, (p, width, high, low, weight) in enumerate(rows):
        tangent = (centers[min(index + 1, len(rows) - 1)] - centers[max(0, index - 1)]).normalized()
        ax = Vector(axis)
        right = (ax - tangent * tangent.dot(ax)).normalized()
        up = tangent.cross(right)
        # Keep section winding consistent even when the loft bends around an ankle.
        row = []
        for k in range(count):
            u, v = math.cos(TAU * k / count), math.sin(TAU * k / count)
            radius = high if v > 0 else low
            point = centers[index] + right * (width * u * (1 - .1 * v)) + up * (radius * v)
            row.append(g.vertex(point, weight, hide_pigment(point)))
        if last:
            for k in range(count):
                j = (k + 1) % count
                g.face((last[k], last[j], row[j], row[k]), "Hide")
        else:
            g.face(reversed(row), "Hide")
        last = row
    g.face(last, "Hide")


# Nose faces -Y. The neck, lumbar tuck, blade-shaped hip and tail form one
# descending hull. The shoulder and pelvis are positioned over the live rig.
AXIAL = [
    (-1.06, 1.40, .12, .13, .11, "Head"),
    (-.96, 1.38, .179, .166, .182, blend("Head", "Neck", .58)),
    (-.83, 1.32, .168, .181, .174, "Neck"),
    (-.72, 1.24, .205, .221, .219, blend("Chest", "Neck", .79)),
    (-.62, 1.15, .268, .28, .309, blend("Chest", "Neck", .32)),
    (-.50, 1.045, .351, .335, .367, "Chest"),
    (-.37, 1.008, .404, .368, .418, "Chest"),
    (-.17, .967, .414, .357, .397, blend("Chest", "Root", .19)),
    (.07, .948, .36, .267, .305, blend("Chest", "Root", .57)),
    (.23, .954, .307, .219, .227, "Root"),
    (.40, .950, .35, .252, .231, "Root"),
    (.54, .922, .329, .237, .233, blend("Root", "Tail1", .1)),
    (.70, .85, .267, .203, .222, blend("Root", "Tail1", .75)),
    (.89, .755, .190, .17, .164, blend("Tail1", "Tail2", .28)),
    (1.08, .652, .15, .149, .137, "Tail2"),
    (1.30, .529, .116, .126, .116, blend("Tail2", "Tail3", .23)),
    (1.56, .411, .086, .108, .097, "Tail3"),
    (1.80, .344, .064, .087, .085, "Tail3"),
    (2.02, .322, .053, .071, .064, blend("Tail3", "Tail4", .48)),
    (2.23, .334, .044, .077, .070, "Tail4"),
    (2.45, .384, .033, .063, .063, "Tail4"),
    (2.64, .454, .012, .023, .023, "Tail4"),
    (2.71, .478, .003, .004, .004, "Tail4"),
]


def axis_x(y):
    return .10 * max(0, y - 1.03) ** 1.65


def body(g, detail):
    # Positive Y's cross product points downwards. Pass the ventral radius first.
    loft(g, [((axis_x(y), y, z), w, low, high, weight) for y, z, w, high, low, weight in AXIAL], count=32)
    for side, sign in (("L", -1), ("R", 1)):
        def q(x, y, z):
            return (x * sign, y, z)

        for fore in (True, False):
            tag = "Fore" if fore else "Hind"
            root = "Chest" if fore else "Root"
            upper, lower, foot = [tag + part + "." + side for part in ("Upper", "Lower", "Foot")]
            # Explicit profiles distinguish scapula, radial muscle, elbow,
            # carpus, metacarpals, hip, stifle, Achilles and heel.
            shape = [
                (.18, -.32, 1.19, .165, .135, blend(root, upper, .16)),
                (.273, -.405, 1.08, .182, .180, blend(root, upper, .5)),
                (.365, -.427, .927, .168, .164, upper),
                (.448, -.333, .710, .139, .136, upper),
                (.506, -.230, .538, .099, .098, blend(upper, lower, .40)),
                (.532, -.238, .475, .096, .091, blend(upper, lower, .77)),
                (.555, -.322, .400, .083, .082, lower),
                (.587, -.468, .221, .050, .059, lower),
                (.594, -.534, .158, .055, .062, blend(lower, foot, .62)),
                (.605, -.590, .109, .074, .062, foot),
                (.619, -.708, .083, .117, .055, foot),
                (.619, -.792, .071, .104, .041, foot),
            ] if fore else [
                (.18, .405, 1.055, .163, .164, blend(root, upper, .24)),
                (.305, .400, .973, .178, .197, blend(root, upper, .58)),
                (.404, .325, .822, .180, .201, upper),
                (.494, .214, .659, .149, .157, upper),
                (.561, .134, .553, .110, .123, blend(upper, lower, .46)),
                (.585, .173, .489, .109, .104, blend(upper, lower, .81)),
                (.604, .285, .408, .108, .101, lower),
                (.624, .461, .277, .063, .071, lower),
                (.636, .600, .196, .046, .056, lower),
                (.645, .646, .152, .046, .051, blend(lower, foot, .66)),
                (.652, .536, .114, .051, .050, foot),
                (.657, .386, .074, .085, .048, foot),
                (.655, .300, .069, .105, .046, foot),
            ]
            loft(g, [(q(x,y,z), w, h, h, bone) for x,y,z,w,h,bone in shape], count=20)
            # The three load-bearing digits spread separately about the planted
            # palm. The longer middle digit leads the foot into contact.
            x0, y0 = (.619, -.771) if fore else (.655, .313)
            for digit, spread in enumerate((-.120, -.026, .099)):
                length = (.162, .220, .172)[digit] * (1 if fore else .90)
                knuckle = q(x0 + spread * .78, y0 - .066, .068)
                tip = q(x0 + spread * 1.22, y0 - length, .045)
                loft(g, [(q(x0 + spread * .34, y0 + .038, .078), .045, .042, .037, foot),
                         (knuckle, .038, .041, .035, foot),
                         (q(x0 + spread, y0 - length * .73, .065), .029, .026, .026, foot),
                         (tip, .019, .016, .016, foot)], count=10)
                vx, vy, vz = tip
                detail.branch([tip, (vx + sign * spread * .08, vy - .033, vz + .004),
                               (vx + sign * spread * .12, vy - .064, vz - .004),
                               (vx + sign * spread * .11, vy - .086, vz - .027)],
                              [(.020, .019), (.017, .018), (.008,.010), (.001,.001)],
                              (1,0,0), foot, "Horn", [(50, 52, 53), (69, 69, 64),
                                                      (106, 103, 86), (156, 144, 108)], 10)


def warp_skull(points):
    # Extend and broaden the bill, turn down the rostrum and flare the cheek.
    # The shared transform is applied to both jaw and skull before binding.
    for p in points:
        t = min(1, max(0, (-p.y - .99) / .70))
        p.x *= 1.11 + .27 * math.sin(t * math.pi) + .13 * t
        p.z = 1.36 + (p.z - 1.36) * (1.10 + .20*t) - .06 * t**2
        p.y -= .155 * t**1.55


def dorsal_hull(detail, shell):
    # Slice the actual finished skin at each ray root. The membrane, edge
    # and individual rays all share the same graded skin weights as the spine.
    def root(y):
        origin = Vector((axis_x(y), y, 2.5))
        hit = shell.ray_cast(origin, Vector((0, 0, -1)), 3)[0]
        return hit

    def rays(stations, direction=1):
        sections = []
        for i, (y, reach, incline, weight) in enumerate(stations):
            p = root(y)
            if p is None:
                continue
            if direction == -1:
                p = shell.ray_cast(Vector((axis_x(y), y, -.18)), Vector((0,0,1)), 3)[0]
            p = p + Vector((0, 0, -.023 * direction))
            tip = p + Vector((.013 * math.sin(i * 1.83), incline, direction * reach))
            sections.append((p, tip, weight))
        for i, (a, b) in enumerate(zip(sections, sections[1:])):
            last = None
            for k in range(8):
                t = k / 7
                row = []
                p, tip = a[0].lerp(b[0], t), a[1].lerp(b[1], t)
                weight = interpolate_weights(a[2], b[2], t)
                for j in range(13):
                    r = j / 12
                    scallop = math.sin(math.pi * t)
                    # A slow asymmetric ripple displaces the web edge, strongest
                    # between long struts and nearly absent along the tail.
                    waviness = (.14 + .10 * (.5+.5*math.sin(i*1.79)))
                    depth = r * (1 - waviness * scallop**.83 * r**2)
                    v = p.lerp(tip, depth)
                    v.x += (.044 * math.sin(math.pi * r) * scallop
                            + .011 * math.sin(math.pi*t*3 + r*.9) * scallop * math.sin(math.pi*r))
                    v.y -= .043 * math.sin(math.pi * r) * (1 - .32 * t)
                    pigment = mix((39, 47, 53), (127, 62, 50), .17 + .75 * math.sin(math.pi * r))
                    # Near-black spots gather at the base, diffusing upwards
                    # into the copper edge. Their centers curve with each ray.
                    spots = max(0, math.cos(math.tau*(t*2.25 + .32*math.sin(5*r)+i*.73))
                                * math.cos(math.tau*(r*1.87 + t*.40 + i*.31)))**2
                    pigment = mix(pigment,(37,42,48),spots*.70*(1-r*.62))
                    veins = (.5 + .5 * math.cos(2 * math.pi * (t*4 + .2*r + .15*math.sin(r*3))))**6
                    pigment = mix(pigment, (193, 120, 69), .38 * veins * math.sin(math.pi * r))
                    pigment = mix(pigment, (190, 130, 75), .58 * max(0, (r - .73) / .27))
                    row.append(detail.vertex(v, weight, linear(pigment)))
                if last:
                    for j in range(12):
                        detail.face((last[j],row[j],row[j+1],last[j+1]), "Gill", (1,0,0))
                last = row
        for i, (p, tip, weight) in enumerate(sections):
            h = (tip - p).length
            b = .010 + .047 * min(1, h/.65)
            a, m = p.lerp(tip, .30), p.lerp(tip,.72)
            a.y -= .035
            m.y -= .023
            point = tip + Vector((0, .027, .026*direction))
            detail.branch([p, a, m, tip, point],
                          [(b,b*1.38),(b*.67,b*.78),(b*.34,b*.46),(b*.13,b*.13),(.001,.001)],
                          (1,0,0), weight, "Horn", [(35,47,49),(52,67,63),(99,99,74),(161,142,96),(202,173,115)], 11)
    rays([(-.81,.11,.051,"Neck"),(-.68,.28,.114,blend("Neck","Chest",.43)),
          (-.52,.48,.22,"Chest"),(-.32,.76,.27,"Chest"),
          (-.061,.54,.35,blend("Chest","Root",.18)),(.182,.415,.28,blend("Chest","Root",.58)),
          (.379,.231,.245,"Root"),(.57,.160,.186,blend("Root","Tail1",.20)),
          (.79,.111,.152,"Tail1"),(1.04,.069,.132,"Tail2"),(1.27,.051,.106,"Tail2"),
          (1.52,.052,.101,"Tail3"),(1.70,.025,.05,"Tail3")])
    tail = [(1.84,.041,.105,"Tail3"),(2.01,.093,.14,blend("Tail3","Tail4",.47)),
            (2.19,.171,.218,"Tail4"),(2.35,.196,.270,"Tail4"),(2.54,.109,.130,"Tail4"),
            (2.65,.018,.027,"Tail4")]
    rays(tail)
    rays([(y,h*.72,d*.88,b) for y,h,d,b in tail],-1)
