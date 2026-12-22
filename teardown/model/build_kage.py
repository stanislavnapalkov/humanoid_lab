# KAGE LB-2, modelled in Blender from code (bpy). An original humanoid at 1.73 m: matte black armour plates with real
# gaps between them, a chrome spine and ribcage, white structural "bones", braided cables, chrome-ringed actuator drums,
# red and acid-yellow marks. v3: human-like joints (ball shoulders and hips, condyle knees with a kneecap, an elbow
# with its olecranon, ball wrists and ankles, rubber bellows over every joint), artificial muscle packs in place of the
# pistons (the simulator draws their tendons live across the joints), rubber grip pads on the fingers and palm, and
# sapphire-glass windows over the forearm and shin tendons and over the visor. Only the general mecha-anatomy look is shared with the references; every shape here is
# drawn from scratch and no logo, lettering or part of another artist's design is copied.
#
# Every rigid segment is an Empty "SEG_<name>" at its joint, its meshes inside in the joint's frame, so the simulator
# re-parents them onto its skeleton. Limbs are built once (left; the hand as a right hand) and mirrored there.
# Mesh custom properties (glTF extras): shell = how it moves when its assembly opens, dir = that direction (three.js
# axes, metres). Empties "ANCHOR_<name>" mark the labelled parts.
#
#   python3 build_kage.py out/kage.glb      (pip install bpy; writes out/kage.glb and the editable out/kage.blend)
#   then: npx gltf-transform quantize out/kage.glb kage.glb --quantize-position 14 --quantize-normal 10
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else (sys.argv[1] if len(sys.argv) > 1 else 'kage.glb')
HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def B(x, y, z):
    """three.js (x right, y up, z forward) -> Blender (x, -z, y)"""
    return Vector((x, -z, y))

# ------------------------------------------------------------------ materials
MATS = {}
def mat(name, color, metal=0.0, rough=0.5, emit=None, estr=0.0, coat=0.0, alpha=1.0, tex=None, tex_scale=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    if coat:
        p.inputs['Coat Weight'].default_value = coat
        p.inputs['Coat Roughness'].default_value = 0.15
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = estr
    if tex:
        im = bpy.data.images.load(os.path.join(HERE, 'tex', tex))
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = im
        nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
        if tex == 'decals.png':
            nt.links.new(t.outputs['Alpha'], p.inputs['Alpha'])
            # the lettering glows a little, so it reads on the black armour in the dark studio
            nt.links.new(t.outputs['Color'], p.inputs['Emission Color'])
            p.inputs['Emission Strength'].default_value = 0.45
            m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
    MATS[name] = m
    return m

def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)

mat('armor', srgb('#25272c'), 0.0, 0.42, coat=0.45)
mat('armor_gloss', srgb('#1a1c20'), 0.15, 0.2, coat=0.9)
mat('carbon', srgb('#2c2f35'), 0.25, 0.32, coat=0.7, tex='carbon.png')
mat('chrome', srgb('#d9dce1'), 1.0, 0.1)
mat('steel', srgb('#7c818a'), 1.0, 0.3)
mat('gunmetal', srgb('#34373d'), 0.9, 0.38)
mat('bone', srgb('#dfe3e6'), 0.0, 0.32, coat=0.4)
mat('rubber', srgb('#141416'), 0.0, 0.8)
mat('cable', srgb('#101113'), 0.0, 0.55)
mat('accent_red', srgb('#e0262b'), 0.0, 0.4)
mat('accent_yel', srgb('#d7ff1f'), 0.0, 0.35, emit=srgb('#d7ff1f'), estr=0.6)
mat('visor', srgb('#b8ff10'), 0.0, 0.2, emit=srgb('#c6ff2a'), estr=6.0)
mat('lens', srgb('#06090d'), 0.3, 0.04, coat=1.0)
mat('copper', srgb('#b8733a'), 1.0, 0.3)
mat('cell', srgb('#3b3e44'), 0.6, 0.35)
mat('board', srgb('#0c3b2a'), 0.1, 0.5)
mat('screen', srgb('#101214'), 0.0, 0.2)
mat('decal', (1, 1, 1), 0.0, 0.5, tex='decals.png')
mat('matte', srgb('#2b2d32'), 0.0, 0.78)             # matte ceramic composite
mat('grip', srgb('#17181a'), 0.0, 0.92)              # soft-touch rubber: finger, palm and sole pads
mat('muscle', srgb('#2e3238'), 0.35, 0.5, coat=0.3)  # the artificial muscle packs: braided sleeve
def sapphire():
    m = mat('sapphire', srgb('#e8f1f7'), 0.0, 0.03, coat=1.0)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Transmission Weight'].default_value = 1.0
    p.inputs['IOR'].default_value = 1.77              # sapphire
sapphire()

# ------------------------------------------------------------------ scene graph helpers
def empty(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    sc.collection.objects.link(e)
    e.location = B(*loc)
    if parent: e.parent = parent
    return e

def finish(obj, parent, matname, smooth=True, shell=None, d=None, bevel=0.0, bevel_seg=2, solid=0.0, harden=True):
    sc.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(MATS[matname])
    if smooth:
        obj.data.shade_smooth()
    if solid:
        m = obj.modifiers.new('solid', 'SOLIDIFY')
        m.thickness = solid
        m.offset = -1
        m.use_even_offset = True
    if bevel:
        m = obj.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = bevel_seg
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(40)
        m.harden_normals = harden
    if shell:
        obj['shell'] = shell
        obj['dir'] = list(d or (0, 0, 0))
    return obj

def mesh_obj(name, verts3, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([B(*v) for v in verts3], [], faces)
    me.update()
    return bpy.data.objects.new(name, me)

def grid(name, f, u0, u1, v0, v1, nu, nv, out_hint=None):
    """an open surface patch from f(u,v) -> three.js xyz; out_hint(x,y,z) gives an outward direction for the normals"""
    vs = []
    for j in range(nv + 1):
        for i in range(nu + 1):
            vs.append(f(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * j / nv))
    fs = []
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            fs.append((a, a + 1, a + nu + 2, a + nu + 1))
    o = mesh_obj(name, vs, fs)
    if out_hint:
        # make the normals point outward
        me = o.data
        c = len(fs) // 2
        poly = me.polygons[c]
        ctr = poly.center
        p3 = (ctr.x, ctr.z, -ctr.y)
        outv = B(*out_hint(*p3)) - B(0, 0, 0)
        if poly.normal.dot(outv) < 0:
            bm = bmesh.new()
            bm.from_mesh(me)
            for fc in bm.faces: fc.normal_flip()
            bm.to_mesh(me)
            bm.free()
    return o

def prim(kind, parent, matname, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), shell=None, d=None, bevel=0.0, smooth=True, **kw):
    """a primitive in the parent's frame; loc/rot in three.js axes (rot in radians about three x,y,z)"""
    if kind == 'cyl':
        bpy.ops.mesh.primitive_cylinder_add(vertices=kw.get('n', 32), radius=kw.get('r', 0.02), depth=kw.get('h', 0.02))
    elif kind == 'cone':
        bpy.ops.mesh.primitive_cone_add(vertices=kw.get('n', 32), radius1=kw.get('r1', 0.02), radius2=kw.get('r2', 0.01), depth=kw.get('h', 0.02))
    elif kind == 'box':
        bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind == 'sphere':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=kw.get('n', 32), ring_count=kw.get('rings', 16), radius=kw.get('r', 0.02))
    elif kind == 'torus':
        bpy.ops.mesh.primitive_torus_add(major_radius=kw.get('R', 0.03), minor_radius=kw.get('r', 0.005), major_segments=kw.get('n', 48), minor_segments=kw.get('m', 12))
    o = bpy.context.active_object
    bpy.context.collection.objects.unlink(o)
    # primitives are built along Blender z; 'axis' says which three.js axis they lie along
    axis = kw.get('axis', 'y')
    pre = {'y': Matrix.Identity(4), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'z': Matrix.Rotation(math.pi / 2, 4, 'X')}[axis]
    if kind == 'box':
        pre = Matrix.Diagonal((scale[0], scale[2], scale[1], 1))
        scale = (1, 1, 1)
    o.data.transform(pre)
    o.data.transform(Matrix.Diagonal((scale[0], scale[2], scale[1], 1)))
    # rotation about three axes -> Blender axes: three x -> B x, three y -> B z, three z -> B -y
    R = Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Z') @ Matrix.Rotation(-rot[2], 4, 'Y')
    o.data.transform(R)
    o.location = B(*loc)
    return finish(o, parent, matname, smooth=smooth, shell=shell, d=d, bevel=bevel)

def tube(name, parent, pts, r, matname, res=10, shell=None, d=None):
    """a cable or hose through three.js points"""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        v = B(*p)
        sp.points[i].co = (v.x, v.y, v.z, 1)
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(pts))
    sp.resolution_u = res
    o = bpy.data.objects.new(name, cu)
    sc.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    o.select_set(False)
    sc.collection.objects.unlink(o)
    return finish(o, parent, matname, shell=shell, d=d)

def interp(stations, t):
    xs = [s[0] for s in stations]
    ys = [s[1] for s in stations]
    return float(np.interp(t, xs, ys))

def ell_surface(a_st, b_st, cy=0.0, cz=0.0, grow=0.0):
    """a body of elliptic sections along y: x = a(y) sin(phi), z = b(y) cos(phi) (phi 0 = front)"""
    def f(phi, y):
        a = interp(a_st, y) + grow
        b = interp(b_st, y) + grow
        return (a * math.sin(phi), y + cy, b * math.cos(phi) + cz)
    return f

def plate(name, parent, surf, p0, p1, y0, y1, matname='armor', t=0.006, nu=16, nv=10, shell=None, d=None, bevel=0.0025):
    o = grid(name, surf, p0, p1, y0, y1, nu, nv, out_hint=lambda x, y, z: (x, 0, z))
    return finish(o, parent, matname, shell=shell, d=d, bevel=bevel, solid=t)

def lathe_plate(name, parent, prof, p0, p1, y0, y1, matname='armor', t=0.005, nu=14, nv=10, shell=None, d=None, sz=1.0, cx=0.0, cz=0.0):
    """a plate on a round limb: radius prof(y) (stations [(y, r)]) round the local y axis"""
    def f(phi, y):
        r = interp(prof, y)
        return (cx + r * math.sin(phi), y, cz + r * sz * math.cos(phi))
    return plate(name, parent, f, p0, p1, y0, y1, matname, t, nu, nv, shell, d)

def actuator(parent, loc, axis, r, h, ring='chrome', cap='armor_gloss', bolts=8):
    """a rotary actuator drum: black housing, chrome ring and hub, a bolt circle"""
    prim('cyl', parent, 'gunmetal', loc, axis=axis, r=r, h=h, n=40, bevel=0.002)
    off = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis]
    for s in (-1, 1):
        c = tuple(loc[i] + off[i] * s * h * 0.5 for i in range(3))
        prim('cyl', parent, cap, c, axis=axis, r=r * 0.94, h=0.004, n=40, bevel=0.001)
        prim('torus', parent, ring, c, axis=axis, R=r * 0.7, r=r * 0.08, n=40, m=8)
        prim('cyl', parent, 'chrome', tuple(c[i] + off[i] * s * 0.002 for i in range(3)), axis=axis, r=r * 0.3, h=0.004, n=24)
        for k in range(bolts):
            a = 2 * math.pi * k / bolts
            if axis == 'x': bp = (c[0] + s * 0.0025, c[1] + math.cos(a) * r * 0.52, c[2] + math.sin(a) * r * 0.52)
            elif axis == 'y': bp = (c[0] + math.cos(a) * r * 0.52, c[1] + s * 0.0025, c[2] + math.sin(a) * r * 0.52)
            else: bp = (c[0] + math.cos(a) * r * 0.52, c[1] + math.sin(a) * r * 0.52, c[2] + s * 0.0025)
            prim('cyl', parent, 'steel', bp, axis=axis, r=0.0022, h=0.003, n=8, smooth=False)
    prim('cyl', parent, 'accent_red', loc, axis=axis, r=r * 1.01, h=h * 0.12, n=40)

def piston(parent, a, b, r=0.009, body='gunmetal', rod='chrome'):
    """a linear actuator from a to b (three.js points): a body two thirds, a rod the rest"""
    A = Vector(a)
    Bv = Vector(b)
    m = A.lerp(Bv, 0.62)
    for p0, p1, rr, mt in ((A, m, r, body), (m, Bv, r * 0.5, rod)):
        tube('pist', parent, [tuple(p0), tuple(p0.lerp(p1, 0.5)), tuple(p1)], rr, mt, res=2)
    prim('sphere', parent, 'chrome', tuple(A), r=r * 1.1, n=16, rings=8)
    prim('sphere', parent, 'chrome', tuple(Bv), r=r * 0.8, n=16, rings=8)

def muscle(parent, a, b, r=0.011, name='muscle', shell=None, d=None):
    """an artificial muscle pack from a to b: a braided sleeve with ribs, chrome end fittings where its tendon leaves"""
    A, Bv = Vector(a), Vector(b)
    mid = [tuple(A.lerp(Bv, t) + Vector((0, 0, 0))) for t in (0.0, 0.5, 1.0)]
    tube(name, parent, mid, r, 'muscle', res=2, shell=shell, d=d)
    for t in (0.2, 0.4, 0.6, 0.8):
        c = A.lerp(Bv, t)
        ax = (Bv - A).normalized()
        o = prim('torus', parent, 'rubber', tuple(c), R=r * 1.02, r=r * 0.16, n=20, m=6, shell=shell, d=d)
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(B(*ax))
    for c, rr in ((A, r * 0.85), (Bv, r * 0.7)):
        prim('sphere', parent, 'chrome', tuple(c), r=rr, n=16, rings=8, shell=shell, d=d)

def bellows(parent, loc, axis, R, n=3, pitch=0.008, r=0.0045, mat_='rubber', shell=None, d=None):
    """a rubber gaiter over a joint: n rings along an axis"""
    off = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis]
    for k in range(n):
        c = tuple(loc[i] + off[i] * (k - (n - 1) / 2) * pitch for i in range(3))
        prim('torus', parent, mat_, c, axis=axis, R=R * (1 - 0.06 * abs(k - (n - 1) / 2)), r=r, n=36, m=8, shell=shell, d=d)

def ball(parent, loc, r, ring_axis='y', ring=True):
    """a ball joint: a chrome ball, a steel equator band, a rubber socket ring"""
    prim('sphere', parent, 'chrome', loc, r=r, n=36, rings=18)
    if ring:
        prim('torus', parent, 'rubber', loc, axis=ring_axis, R=r * 1.02, r=r * 0.16, n=36, m=8)

def decal(parent, loc, size, uv, rot=(0, 0, 0), shell=None, d=None):
    """a small decal quad from the sheet; uv = (u0, v0, u1, v1) in the 512x256 sheet, top-left origin"""
    w, h = size
    o = mesh_obj('decal', [(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(0, 1, 2, 3)])
    uvl = o.data.uv_layers.new()
    u0, v0, u1, v1 = uv
    for i, (u, v) in enumerate(((u0, v1), (u1, v1), (u1, v0), (u0, v0))):
        uvl.data[i].uv = (u / 512, 1 - v / 256)
    R = Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Z') @ Matrix.Rotation(-rot[2], 4, 'Y')
    o.data.transform(R)
    o.location = B(*loc)
    return finish(o, parent, 'decal', smooth=False, shell=shell, d=d)

# the robot's name with each part's code, printed along the part (tex/decals.json holds where each label is on the sheet)
import json as _json
LABEL_UV = _json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex', 'decals.json')))
def label(parent, key, loc, length, rot=(0, 0, 0), shell=None, d=None):
    u0, v0, u1, v1 = LABEL_UV[key]
    return decal(parent, loc, (length, length * (v1 - v0) / (u1 - u0)), (u0, v0, u1, v1), rot=rot, shell=shell, d=d)
def label_on_limb(parent, key, prof, phi, y, length, t=0.005, shell=None, d=None):
    """a label running down a round limb plate (lathe_plate at angle phi), reading from the top"""
    r = interp(prof, y) + t + 0.0012
    return label(parent, key, (r * math.sin(phi), y, r * math.cos(phi)), length, rot=(0, phi, -math.pi / 2), shell=shell, d=d)

def anchor(name, parent, loc):
    return empty('ANCHOR_' + name, parent, loc)

# ------------------------------------------------------------------ the skeleton frames (rest pose, three.js metres)
H = 0.93
ROOT = empty('KAGE_LB2')
SEG = {}
def seg(name, world):
    e = empty('SEG_' + name, ROOT, world)
    SEG[name] = e
    return e

# ================================================================== PELVIS (origin: the hip joints' centre)
P = seg('pelvis', (0, H, 0))
pel_a = [(-0.05, 0.10), (0.0, 0.138), (0.05, 0.142), (0.10, 0.122), (0.14, 0.104)]
pel_b = [(-0.05, 0.07), (0.0, 0.092), (0.05, 0.098), (0.10, 0.088), (0.14, 0.078)]
ps = ell_surface(pel_a, pel_b, grow=0.004)
# white structural pelvis: two iliac wings and a chrome sacrum
for s in (-1, 1):
    w = grid('ilium', lambda u, v, s=s: (s * (0.055 + 0.06 * u), 0.03 + 0.09 * v + 0.02 * math.sin(math.pi * u), -0.01 + 0.03 * math.sin(math.pi * u) - 0.02 * v), 0, 1, 0, 1, 10, 6, out_hint=lambda x, y, z: (0, 0, 1))
    finish(w, P, 'bone', solid=0.012, bevel=0.003)
prim('box', P, 'chrome', (0, 0.06, -0.045), scale=(0.05, 0.08, 0.03), bevel=0.006)
actuator(P, (0, 0.11, 0), 'y', 0.05, 0.05)
anchor('waist', P, (0, 0.11, 0.05))
for s in (-1, 1):
    actuator(P, (s * 0.092, 0.075, 0), 'y', 0.036, 0.04, bolts=6)
    actuator(P, (s * 0.092, 0.03, 0), 'z', 0.04, 0.06, bolts=6)
# armour: front belly guard, hip plates, back plate
plate('pel_front', P, ps, -0.75, 0.75, -0.02, 0.1, shell='front', d=(0, 0, 0.06))
for s in (-1, 1):
    plate('pel_side', P, ps, s * 1.0 if s > 0 else -2.05, 2.05 if s > 0 else -1.0, 0.0, 0.12, shell='side', d=(s * 0.06, 0, 0))
plate('pel_back', P, ps, 2.35, 3.93, 0.02, 0.12, shell='back', d=(0, 0, -0.06))
decal(P, (0.06, 0.045, 0.104), (0.04, 0.012), (16, 110, 120, 124), rot=(0, 0.5, 0), shell='front', d=(0, 0, 0.06))

# ================================================================== TORSO (origin: the torso base)
T = seg('torso', (0, H + 0.10, 0))
ta = [(0.0, 0.11), (0.08, 0.125), (0.16, 0.148), (0.26, 0.163), (0.32, 0.166), (0.37, 0.156), (0.41, 0.128), (0.45, 0.07)]
tb = [(0.0, 0.08), (0.08, 0.086), (0.16, 0.098), (0.26, 0.108), (0.32, 0.108), (0.37, 0.1), (0.41, 0.088), (0.45, 0.06)]
ts = ell_surface(ta, tb, grow=0.004)
ts_in = ell_surface(ta, tb, grow=-0.012)
# the spine: 16 articulated vertebrae down the back. Each has a short chrome body ringed in gunmetal, a rubber disc to
# the next, a spinous fin angled down behind and two transverse wings ending in chrome pins; two chrome guide rails run
# beside it with a tie every fourth vertebra, the way the cables are kept clear of the bending column
VERT = [0.012 + i * 0.027 for i in range(16)]
for i, y in enumerate(VERT):
    zb = -(interp(tb, y) - 0.03)
    prim('cyl', T, 'chrome', (0, y, zb), axis='y', r=0.0145, h=0.016, n=28, bevel=0.003)
    prim('torus', T, 'gunmetal', (0, y, zb), axis='y', R=0.0148, r=0.0021, n=28, m=8)
    if i < len(VERT) - 1:
        prim('cyl', T, 'rubber', (0, y + 0.0135, zb), axis='y', r=0.0115, h=0.009, n=24)
    prim('box', T, 'gunmetal', (0, y - 0.004, zb - 0.022), scale=(0.007, 0.012, 0.024), rot=(0.55, 0, 0), bevel=0.002)
    prim('box', T, 'chrome', (0, y - 0.011, zb - 0.032), scale=(0.009, 0.005, 0.006), rot=(0.55, 0, 0), bevel=0.0015)
    for s_ in (-1, 1):
        prim('box', T, 'steel', (s_ * 0.023, y, zb - 0.005), scale=(0.024, 0.008, 0.011), rot=(0, 0, s_ * 0.16), bevel=0.002)
        prim('cyl', T, 'chrome', (s_ * 0.036, y + 0.002, zb - 0.005), axis='z', r=0.0038, h=0.014, n=12)
for s_ in (-1, 1):
    tube('rail', T, [(s_ * 0.05, y, -(interp(tb, y) - 0.036)) for y in (0.01, 0.12, 0.24, 0.34, 0.43)], 0.0032, 'chrome', res=6)
for y in VERT[1::4]:
    zb = -(interp(tb, y) - 0.036)
    prim('box', T, 'gunmetal', (0, y + 0.006, zb + 0.002), scale=(0.1, 0.005, 0.006), bevel=0.0015)
anchor('spine', T, (0, 0.25, -0.1))
# the ribcage: six pairs of flat gunmetal rib bands with a chrome edge, each swinging on a chrome pin at the spine and
# riveted to a ladder-frame sternum, which carries two round cores (the pump and the power hub) and two filters on top
for k, y in enumerate((0.14, 0.18, 0.22, 0.26, 0.30, 0.34)):
    for s_ in (-1, 1):
        pts = []
        for j in range(9):
            phi = s_ * (math.pi - 0.28 - (math.pi - 0.62) * j / 8)
            yy = y + 0.018 * math.sin(math.pi * j / 8) - 0.025 * j / 8
            f = ts_in(phi, yy)
            pts.append((f[0] * 0.98, f[1], f[2]))
        tube('rib', T, pts, 0.0068, 'gunmetal', res=4)
        tube('rib', T, [(x * 1.012, yy + 0.0055, z * 1.012) for x, yy, z in pts[1:-1]], 0.0021, 'chrome', res=4)
        prim('sphere', T, 'chrome', pts[0], r=0.009, n=16, rings=8)
        for j in (3, 6):
            prim('cyl', T, 'steel', (pts[j][0] * 1.03, pts[j][1], pts[j][2] * 1.03), axis='x' if abs(pts[j][0]) > abs(pts[j][2]) else 'z', r=0.0028, h=0.006, n=10)
        prim('cyl', T, 'chrome', pts[-1], axis='x', r=0.006, h=0.018, n=12)
# the sternum frame comes away forward as one piece, so what sits behind it can come out too
st = empty('stern', T, (0, 0, 0))
zs = lambda y: interp(tb, y) - 0.012
for s_ in (-1, 1):
    tube('sternum', st, [(s_ * 0.024, y, zs(y)) for y in (0.13, 0.2, 0.27, 0.35)], 0.0055, 'gunmetal', res=4)
for y in (0.14, 0.17, 0.235, 0.255, 0.32, 0.345):
    prim('box', st, 'steel', (0, y, zs(y) + 0.001), scale=(0.048, 0.006, 0.006), bevel=0.0015)
for y in (0.205, 0.29):
    z = zs(y) + 0.004
    prim('cyl', st, 'gunmetal', (0, y, z), axis='z', r=0.025, h=0.012, n=40, bevel=0.002)
    prim('torus', st, 'chrome', (0, y, z + 0.006), axis='z', R=0.022, r=0.0022, n=40, m=8)
    prim('torus', st, 'steel', (0, y, z + 0.007), axis='z', R=0.015, r=0.0016, n=32, m=6)
    prim('cyl', st, 'armor_gloss', (0, y, z + 0.008), axis='z', r=0.011, h=0.004, n=32, bevel=0.001)
    for a in range(8):
        ang = a * math.pi / 4
        prim('cyl', st, 'chrome', (0.019 * math.cos(ang), y + 0.019 * math.sin(ang), z + 0.006), axis='z', r=0.0016, h=0.004, n=8)
st['shell'] = 'part'
st['dir'] = [0, 0.02, 0.2]
for s_ in (-1, 1):
    prim('cyl', T, 'steel', (s_ * 0.075, 0.405, 0.035), axis='y', r=0.013, h=0.03, n=28, bevel=0.002)
    for k in range(5):
        prim('torus', T, 'gunmetal', (s_ * 0.075, 0.393 + k * 0.006, 0.035), axis='y', R=0.0133, r=0.0011, n=24, m=4)
    prim('cyl', T, 'chrome', (s_ * 0.075, 0.422, 0.035), axis='y', r=0.009, h=0.006, n=20)
anchor('ribcage', T, (0.06, 0.26, 0.07))
# the structural battery behind the ribs, its cells, the compute and the speaker
bat = empty('bat', T, (0, 0.17, 0.0))
prim('box', bat, 'steel', (0, 0, 0), scale=(0.17, 0.16, 0.085), bevel=0.006)
for r_ in range(5):
    for c in range(6):
        prim('cyl', bat, 'cell', (-0.0625 + c * 0.025, -0.05 + r_ * 0.025, 0.045), axis='z', r=0.0105, h=0.006, n=16)
prim('box', bat, 'accent_yel', (0, 0.07, 0.044), scale=(0.15, 0.008, 0.003))
label(bat, 'cell', (0, -0.071, 0.0442), 0.125)
bat['shell'] = 'part'
bat['dir'] = [0, 0, 0.07]
anchor('battery', bat, (0.05, 0.02, 0.05))
comp = empty('comp', T, (0, 0.31, 0.01))
for i, (y, z) in enumerate(((0, 0.03), (0.035, 0.012))):
    # narrow enough to come out between the rib ends once the sternum is off
    prim('box', comp, 'board', (0, y, z), scale=(0.084, 0.03, 0.005))
    prim('box', comp, 'gunmetal', (-0.014, y, z + 0.005), scale=(0.03, 0.022, 0.006), bevel=0.001)
    prim('box', comp, 'accent_yel', (0.026, y, z + 0.004), scale=(0.018, 0.01, 0.004))
comp['shell'] = 'part'
comp['dir'] = [0, 0.02, 0.11]
anchor('compute', comp, (-0.014, 0, 0.04))
spk = empty('spk', T, (0, 0.37, 0.05))
prim('cyl', spk, 'gunmetal', (0, 0, 0), axis='z', r=0.032, h=0.018, n=32, bevel=0.002)
prim('torus', spk, 'chrome', (0, 0, 0.009), axis='z', R=0.028, r=0.003)
prim('sphere', spk, 'chrome', (0, 0, 0.006), r=0.012, n=20, rings=10)
spk['shell'] = 'part'
spk['dir'] = [0, 0, 0.13]
anchor('speaker', spk, (0, 0, 0.01))
mm = empty('mm', T, (0, 0.38, -0.085))
prim('box', mm, 'armor_gloss', (0, 0, 0), scale=(0.07, 0.04, 0.012), bevel=0.003)
for k in range(4):
    prim('box', mm, 'accent_yel', (-0.024 + k * 0.016, 0, -0.007), scale=(0.01, 0.01, 0.003))
mm['shell'] = 'part'
mm['dir'] = [0, 0, -0.1]
anchor('mmwave', mm, (0, 0, -0.01))
# braided cables from the spine to the shoulders and the neck
for s in (-1, 1):
    for k in range(3):
        tube('cable', T, [(s * 0.01, 0.30 + k * 0.012, -0.07), (s * 0.08, 0.37 + k * 0.01, -0.06), (s * 0.15, 0.39, -0.02 + k * 0.012), (s * 0.19, 0.38, 0.0)], 0.0045, 'cable')
    tube('cable', T, [(s * 0.012, 0.36, -0.065), (s * 0.02, 0.42, -0.05), (s * 0.015, 0.46, -0.02)], 0.005, 'cable')
# shoulder drums on the torso side of the joint
for s in (-1, 1):
    actuator(T, (s * 0.19, 0.38, 0), 'x', 0.05, 0.04)
# armour: pectorals, three abdominal bands, side plates, two scapula plates and two lower back plates; the spine shows
for s in (-1, 1):
    lo, hi = (0.06, 1.3) if s > 0 else (-1.3, -0.06)
    plate('chest', T, ts, lo, hi, 0.25, 0.42, shell='front', d=(s * 0.34, 0.07, 0.14), nu=18, nv=12)
    lo, hi = (1.4, 2.05) if s > 0 else (-2.05, -1.4)
    plate('flank', T, ts, lo, hi, 0.08, 0.33, matname='carbon', shell='side', d=(s * 0.16, 0, 0))
    lo, hi = (2.2, 2.92) if s > 0 else (-2.92, -2.2)
    plate('scapula', T, ts, lo, hi, 0.24, 0.43, shell='back', d=(s * 0.1, 0.02, -0.2))
    plate('lowback', T, ts, lo, hi, 0.05, 0.215, shell='back', d=(s * 0.1, 0, -0.18))
for i, (y0, y1) in enumerate(((0.175, 0.232), (0.112, 0.168), (0.048, 0.105))):
    plate('abdomen', T, ts, -0.95, 0.95, y0, y1, shell='front', d=(0, -0.04 - 0.03 * i, 0.12 + 0.03 * i), nu=18, nv=4)
# the status strip on the chest, and the marks
scr = prim('box', T, 'screen', (0.0, 0.43, interp(tb, 0.43) + 0.006), scale=(0.07, 0.012, 0.004), shell='front', d=(0, 0.06, 0.18))
anchor('sidescreen', T, (0.0, 0.43, interp(tb, 0.43) + 0.01))
decal(T, (0.078, 0.372, interp(tb, 0.37) + 0.011), (0.1, 0.016), (14, 14, 298, 59), rot=(-0.1, 0.42, 0), shell='front', d=(0.34, 0.07, 0.14))
decal(T, (-0.078, 0.372, interp(tb, 0.37) + 0.011), (0.11, 0.0085), (14, 76, 264, 97), rot=(-0.1, -0.42, 0), shell='front', d=(-0.34, 0.07, 0.14))
for s in (-1, 1):
    prim('box', T, 'accent_red', (s * 0.12, 0.34, 0.072), scale=(0.012, 0.004, 0.003), rot=(0, s * 0.8, 0), shell='front', d=(s * 0.34, 0.07, 0.14))

# ================================================================== NECK and HEAD
N = seg('neck', (0, H + 0.10 + 0.44, 0))
actuator(N, (0, 0.012, 0), 'y', 0.026, 0.024, bolts=6)
for i in range(3):
    y = 0.035 + i * 0.028
    prim('cyl', N, 'chrome', (0, y, -0.01), axis='y', r=0.013, h=0.018, n=20, bevel=0.002)
    for s in (-1, 1):
        prim('box', N, 'steel', (s * 0.018, y, -0.012), scale=(0.016, 0.006, 0.01), bevel=0.002)
    prim('box', N, 'steel', (0, y, -0.03), scale=(0.008, 0.012, 0.02), rot=(0.4, 0, 0), bevel=0.002)
for s in (-1, 1):
    for k in range(2):
        tube('ncable', N, [(s * (0.02 + k * 0.01), 0.0, -0.03 + k * 0.02), (s * (0.03 + k * 0.008), 0.06, -0.025 + k * 0.03), (s * (0.025 + k * 0.006), 0.12, -0.01 + k * 0.03)], 0.004, 'cable')
Hd = seg('head', (0, H + 0.10 + 0.44 + 0.135, 0.008))
# the helmet: a dome of plates. f(phi, v): v from -1 (chin) to 1 (crown)
def helm(phi, v, g=0.0):
    lat = v * math.pi / 2
    rx = (0.093 + g) * math.cos(lat) ** 0.75
    rz = (0.108 + g) * math.cos(lat) ** 0.75
    y = (0.126 + g) * math.sin(lat)
    # the face drops forward into a jaw guard
    jaw = 0.018 * max(0.0, -v) * max(0.0, math.cos(phi)) ** 2
    return (rx * math.sin(phi), y - 0.005, rz * math.cos(phi) + jaw)
# crown and back: the back shell
o = grid('crown', helm, -math.pi, math.pi, 0.32, 1.0, 40, 10, out_hint=lambda x, y, z: (x, y, z))
finish(o, Hd, 'armor', solid=0.005, bevel=0.002, shell='back', d=(0, 0.06, -0.12))
o = grid('nape', helm, 1.3, 2 * math.pi - 1.3, -0.55, 0.3, 24, 8, out_hint=lambda x, y, z: (x, y, z))
finish(o, Hd, 'armor', solid=0.005, bevel=0.002, shell='back', d=(0, 0.02, -0.14))
# the brow plate over the visor slit
o = grid('brow', lambda p, v: helm(p, v, 0.003), -1.25, 1.25, 0.12, 0.3, 28, 4, out_hint=lambda x, y, z: (x, y, z))
finish(o, Hd, 'armor_gloss', solid=0.006, bevel=0.002, shell='front', d=(0, 0.02, 0.15))
# the visor slit: a glowing band, and the black glass over it
o = grid('visor', lambda p, v: helm(p, v, -0.003), -1.1, 1.1, 0.04, 0.11, 28, 2, out_hint=lambda x, y, z: (x, y, z))
finish(o, Hd, 'visor', solid=0.002, shell='front', d=(0, 0.02, 0.15))
o = grid('visorglass', lambda p, v: helm(p, v, 0.004), -1.16, 1.16, 0.0, 0.14, 30, 3, out_hint=lambda x, y, z: (x, y, z))
finish(o, Hd, 'sapphire', solid=0.0015, shell='front', d=(0, 0.02, 0.15))
anchor('face', Hd, (0.05, 0.01, 0.1))
# cheek and jaw guards, faceted, with vents
for s in (-1, 1):
    lo, hi = (0.08, 1.25) if s > 0 else (-1.25, -0.08)
    o = grid('cheek', lambda p, v: helm(p, v, 0.004), lo, hi, -0.62, 0.0, 6, 4, out_hint=lambda x, y, z: (x, y, z))
    finish(o, Hd, 'armor', smooth=False, solid=0.006, bevel=0.0015, shell='front', d=(s * 0.05, -0.02, 0.15))
    for k in range(4):
        c = helm(s * 0.55, -0.25 - k * 0.09, 0.0105)
        prim('box', Hd, 'rubber', c, scale=(0.016, 0.003, 0.003), rot=(0, s * 0.55, 0), shell='front', d=(s * 0.05, -0.02, 0.15))
o = grid('chin', lambda p, v: helm(p, v, 0.006), -0.12, 0.12, -0.7, -0.05, 2, 4, out_hint=lambda x, y, z: (x, y, z))
finish(o, Hd, 'armor_gloss', smooth=False, solid=0.006, bevel=0.0015, shell='front', d=(0, -0.03, 0.16))
# ear pods: the microphones, with an accent ring
for s in (-1, 1):
    pod = empty('pod', Hd, (s * 0.094, -0.005, -0.005))
    prim('cyl', pod, 'gunmetal', (0, 0, 0), axis='x', r=0.032, h=0.016, n=40, bevel=0.002)
    prim('torus', pod, 'accent_yel', (s * 0.008, 0, 0), axis='x', R=0.026, r=0.0022, n=40, m=8)
    prim('cyl', pod, 'steel', (s * 0.009, 0, 0), axis='x', r=0.017, h=0.003, n=32)
    for k in range(10):
        a = 2 * math.pi * k / 10
        prim('cyl', pod, 'rubber', (s * 0.0105, math.cos(a) * 0.011, math.sin(a) * 0.011), axis='x', r=0.0017, h=0.002, n=8)
    pod['shell'] = 'part'
    pod['dir'] = [s * 0.05, 0, 0]
    if s > 0: anchor('mic', pod, (0.01, 0, 0))
# inside: the two optical modules behind the visor (each a lens barrel of stacked rings, the front element, an iris of
# six blades and its focus motor beside it) on a bridge with the depth sensor between, and a coil of cables where a
# brain would be
cams = empty('cams', Hd, (0, 0.025, 0.055))
prim('box', cams, 'gunmetal', (0, 0, -0.014), scale=(0.13, 0.03, 0.012), bevel=0.003)
prim('box', cams, 'steel', (0, 0.017, -0.01), scale=(0.05, 0.006, 0.02), bevel=0.002)
for s_ in (-1, 1):
    x = s_ * 0.034
    prim('cyl', cams, 'gunmetal', (x, 0, -0.002), axis='z', r=0.0175, h=0.018, n=40, bevel=0.0015)
    prim('cyl', cams, 'steel', (x, 0, 0.0075), axis='z', r=0.0185, h=0.004, n=40, bevel=0.0008)
    prim('torus', cams, 'chrome', (x, 0, 0.0105), axis='z', R=0.0158, r=0.0017, n=40, m=8)
    prim('torus', cams, 'gunmetal', (x, 0, 0.0118), axis='z', R=0.0122, r=0.0013, n=36, m=6)
    for a in range(6):
        ang = a * math.pi / 3
        prim('box', cams, 'gunmetal', (x + 0.0085 * math.cos(ang), 0.0085 * math.sin(ang), 0.0112), scale=(0.009, 0.0035, 0.0006), rot=(0, 0, ang + 1.0))
    prim('cyl', cams, 'lens', (x, 0, 0.0115), axis='z', r=0.0078, h=0.003, n=36)
    prim('torus', cams, 'accent_yel', (x, 0, 0.0125), axis='z', R=0.0092, r=0.0007, n=36, m=4)
    prim('cyl', cams, 'steel', (x + s_ * 0.021, -0.008, -0.004), axis='z', r=0.0045, h=0.014, n=16, bevel=0.0008)
    prim('box', cams, 'steel', (x, -0.019, -0.006), scale=(0.024, 0.005, 0.012), bevel=0.001)
prim('cyl', cams, 'gunmetal', (0, 0.004, 0.0), axis='z', r=0.0065, h=0.012, n=24, bevel=0.001)
prim('cyl', cams, 'lens', (0, 0.004, 0.0062), axis='z', r=0.0042, h=0.002, n=24)
cams['shell'] = 'part'
cams['dir'] = [0, 0, 0.03]
for k in range(5):
    pts = []
    for j in range(14):
        a = j * 0.9 + k * 1.3
        pts.append((0.045 * math.cos(a) * (0.6 + 0.08 * k), 0.035 + 0.03 * math.sin(a * 0.5) + 0.008 * k, -0.02 + 0.04 * math.sin(a) * (0.6 + 0.06 * k)))
    tube('coil', Hd, pts, 0.0042, 'cable' if k % 2 else 'gunmetal', res=3)
prim('box', Hd, 'bone', (0, 0.0, -0.02), scale=(0.07, 0.05, 0.08), bevel=0.012)
anchor('cameras', cams, (0.034, 0, 0.012))
decal(Hd, (-0.086, 0.045, -0.035), (0.056, 0.02), (14, 14, 140, 59), rot=(0, -1.75, 0), shell='back', d=(0, 0.06, -0.12))
label(Hd, 'head', (-0.0868, 0.029, -0.034), 0.058, rot=(0, -1.75, 0), shell='back', d=(0, 0.06, -0.12))
prim('box', Hd, 'accent_red', (0.07, 0.07, 0.03), scale=(0.004, 0.01, 0.002), rot=(0.9, 0.7, 0), shell='back', d=(0, 0.06, -0.12))

# ================================================================== UPPER ARM (left; origin: the shoulder joint)
UA = seg('upperarm', (0.218, H + 0.10 + 0.38, 0))
prim('cyl', UA, 'bone', (0, -0.15, 0), r=0.018, h=0.22, n=24, bevel=0.004)
for y in (-0.035, -0.27):
    prim('cyl', UA, 'chrome', (0, y, 0), r=0.024, h=0.03, n=28, bevel=0.003)
ball(UA, (0, 0, 0), 0.036, ring_axis='y')                       # the shoulder: a ball joint, three axes
muscle(UA, (0.0, -0.06, 0.034), (0.0, -0.245, 0.03), r=0.012)    # biceps pack (its tendon crosses the elbow)
muscle(UA, (0.0, -0.06, -0.034), (0.0, -0.245, -0.03), r=0.011)  # triceps pack
tube('acable', UA, [(0.03, -0.02, -0.02), (0.035, -0.12, -0.03), (0.03, -0.24, -0.02)], 0.004, 'cable')
ua_prof = [(-0.06, 0.054), (-0.12, 0.052), (-0.2, 0.046), (-0.25, 0.042)]
o = grid('deltoid', lambda u, v: (0.012 + 0.062 * math.sin(v) * math.sin(u), 0.046 * math.cos(v) - 0.012, 0.06 * math.sin(v) * math.cos(u)), -math.pi, math.pi, 0.0, 1.3, 36, 10, out_hint=lambda x, y, z: (x - 0.012, y + 0.012, z))
finish(o, UA, 'armor', solid=0.006, bevel=0.002, shell='part', d=(0.06, 0.06, 0))
prim('box', UA, 'accent_red', (0.05, -0.0, 0.04), scale=(0.003, 0.012, 0.004), rot=(0, 0.8, 0), shell='part', d=(0.06, 0.06, 0))
lathe_plate('bicep', UA, ua_prof, -0.85, 0.85, -0.25, -0.07, shell='front', d=(0, 0, 0.08))
lathe_plate('tricep', UA, ua_prof, 2.3, 3.98, -0.25, -0.07, matname='carbon', shell='back', d=(0, 0, -0.08))
lathe_plate('arm_out', UA, ua_prof, 1.0, 2.15, -0.22, -0.1, matname='matte', shell='side', d=(0.08, 0, 0))
label_on_limb(UA, 'arm', ua_prof, 1.57, -0.16, 0.1, shell='side', d=(0.08, 0, 0))
anchor('shoulder', UA, (0.02, 0.0, 0.05))
anchor('upperarm', UA, (0.04, -0.14, 0.04))

# ================================================================== FOREARM (origin: the elbow)
FA = seg('forearm', (0.218, H + 0.10 + 0.38 - 0.29, 0))
# the elbow, as in an arm: a chrome spool (trochlea) between two rounded condyles, the olecranon behind, a gaiter below
prim('cyl', FA, 'chrome', (0, 0, 0), axis='x', r=0.026, h=0.05, n=40, bevel=0.004)
for x in (-0.03, 0.03):
    prim('sphere', FA, 'chrome', (x, 0, 0), r=0.027, n=32, rings=16, scale=(0.75, 1, 1))
prim('sphere', FA, 'bone', (0, 0.006, -0.03), r=0.02, n=28, rings=14, scale=(1.1, 1.25, 0.8))
bellows(FA, (0, -0.045, 0), 'y', 0.036, n=3, pitch=0.009, r=0.005)
anchor('elbow', FA, (0.045, 0, 0))
for x in (-0.012, 0.012):
    prim('cyl', FA, 'chrome', (x, -0.13, -0.004), r=0.0075, h=0.2, n=16, bevel=0.002)
prim('cyl', FA, 'bone', (0, -0.08, 0.012), r=0.014, h=0.09, n=20, bevel=0.004)
muscle(FA, (0.0, -0.06, -0.03), (0.0, -0.2, -0.024), r=0.009)   # finger extensor pack (back of the forearm)
anchor('tendons', FA, (0.03, -0.14, 0.03))
tube('fcable', FA, [(-0.025, -0.02, -0.02), (-0.03, -0.12, -0.025), (-0.02, -0.23, -0.015)], 0.0038, 'cable')
fa_prof = [(-0.03, 0.044), (-0.08, 0.044), (-0.16, 0.038), (-0.22, 0.032)]
lathe_plate('fore_top', FA, fa_prof, 0.35, 2.3, -0.22, -0.035, shell='side', d=(0.08, 0, 0))
label_on_limb(FA, 'arm', fa_prof, 1.3, -0.13, 0.1, shell='side', d=(0.08, 0, 0))
lathe_plate('fore_in', FA, fa_prof, -2.4, -0.45, -0.2, -0.05, matname='carbon', shell='back', d=(-0.07, 0, -0.02))
# a sapphire-glass window over the palm-side tendons: the flexor tendons are seen working through it
lathe_plate('fore_window', FA, fa_prof, -0.42, 0.33, -0.2, -0.05, matname='sapphire', t=0.0025, shell='front', d=(0, 0, 0.07))
prim('torus', FA, 'chrome', (0, -0.245, 0), axis='y', R=0.028, r=0.004)
ball(FA, (0, -0.255, 0), 0.021, ring=False)                     # the wrist: a ball joint
bellows(FA, (0, -0.236, 0), 'y', 0.026, n=2, pitch=0.008, r=0.004)
prim('box', FA, 'accent_red', (0.04, -0.1, 0.012), scale=(0.002, 0.03, 0.004), rot=(0, 0.3, 0), shell='side', d=(0.08, 0, 0))

# ================================================================== HAND (a right hand: palm toward +x, fingers down)
HA = seg('hand', (0.218, H + 0.10 + 0.38 - 0.55, 0))
prim('box', HA, 'gunmetal', (0.002, -0.058, 0), scale=(0.024, 0.09, 0.078), bevel=0.008)
prim('sphere', HA, 'rubber', (0.012, -0.04, 0.028), r=0.02, n=24, rings=12, scale=(0.55, 1.1, 1.0))
o = grid('handback', lambda u, v: (-0.016 - 0.006 * math.cos(u), -0.012 - 0.09 * v, 0.04 * math.sin(u)), -1.3, 1.3, 0, 1, 12, 8, out_hint=lambda x, y, z: (-1, 0, 0))
finish(o, HA, 'armor', solid=0.004, bevel=0.0015, shell='part', d=(-0.05, 0, 0))
prim('box', HA, 'accent_red', (-0.024, -0.03, 0.02), scale=(0.002, 0.01, 0.006), shell='part', d=(-0.05, 0, 0))
for z in (0.03, 0.01, -0.01, -0.03):
    prim('cyl', HA, 'chrome', (0, -0.104, z), axis='z', r=0.0085, h=0.016, n=20, bevel=0.0015)
    prim('box', HA, 'steel', (-0.004, -0.08, z), scale=(0.006, 0.04, 0.006), bevel=0.002)
prim('box', HA, 'grip', (0.026, -0.07, -0.006), scale=(0.006, 0.05, 0.05), bevel=0.0025)   # soft palm pad
pc = empty('palmcam', HA, (0.016, -0.062, -0.004))
prim('cyl', pc, 'gunmetal', (0, 0, 0), axis='x', r=0.011, h=0.005, n=28)
prim('cyl', pc, 'lens', (0.003, 0, 0), axis='x', r=0.0058, h=0.003, n=24)
prim('torus', pc, 'accent_yel', (0.003, 0, 0), axis='x', R=0.008, r=0.0012, n=24, m=6)
pc['shell'] = 'part'
pc['dir'] = [0.03, 0, 0]
anchor('palmcam', pc, (0.004, 0, 0))
anchor('hand', HA, (0, -0.06, 0))

def phalanx(name, length, r, tip=False):
    S = seg(name, (0.8 + 0.1 * len(SEG), 0.2, 0))   # parked beside the body; the simulator re-parents it
    # the knuckle: a rounded chrome condyle, like a finger joint, not a drum
    prim('sphere', S, 'chrome', (0, 0, 0), r=r * 1.08, n=24, rings=12, scale=(1.0, 0.95, 1.15))
    prim('cyl', S, 'steel', (0, -length * 0.5, 0), r=r * 0.62, h=length * 0.8, n=16, bevel=0.0015)
    o = grid(name + '_plate', lambda u, v: (-r * 0.4 - r * 0.6 * math.cos(u), -length * (0.12 + 0.8 * v), r * 1.05 * math.sin(u)), -1.4, 1.4, 0, 1, 8, 4, out_hint=lambda x, y, z: (-1, 0, 0))
    finish(o, S, 'armor', solid=0.0025, bevel=0.0008)
    # the palm-side grip pad: soft rubber, as on a finger
    prim('box', S, 'grip', (r * 0.5, -length * 0.52, 0), scale=(r * 0.8, length * 0.74, r * 1.5), bevel=r * 0.32)
    if tip:
        # the lit fingertip: a cap over the whole tip, so it reads the same on both hands from any side (a pad on the palm
        # face alone showed on one hand and hid behind the fingers of the other); in an exploded view it moves off the tip
        prim('sphere', S, 'accent_yel', (0, -length - r * 0.05, 0), r=r * 1.02, n=20, rings=12, scale=(1.0, 1.15, 1.0), shell='pad', d=(0, -0.02, 0))
phalanx('phal1', 0.044, 0.0082)
phalanx('phal2', 0.030, 0.0074)
phalanx('phal3', 0.024, 0.0068, tip=True)
phalanx('thumb1', 0.040, 0.009)
phalanx('thumb2', 0.030, 0.0085, tip=True)

# ================================================================== THIGH (left; origin: the hip joint)
TH = seg('thigh', (0.092, H, 0))
ball(TH, (0.0, 0.0, 0.0), 0.045, ring_axis='x')                  # the hip: a femoral-head ball joint
anchor('hip', TH, (0.06, 0, 0))
# the femur: white, with chrome ends; a quad piston and a hamstring piston; hoses
prim('cyl', TH, 'bone', (0, -0.21, 0), r=0.022, h=0.3, n=24, bevel=0.005)
for y in (-0.05, -0.38):
    prim('cyl', TH, 'chrome', (0, y, 0), r=0.028, h=0.035, n=28, bevel=0.003)
for k in range(3):
    prim('cyl', TH, 'gunmetal', (0, -0.12 - k * 0.09, 0), axis='x', r=0.006, h=0.05, n=12)
muscle(TH, (0.0, -0.08, 0.045), (0.0, -0.33, 0.042), r=0.016)    # quadriceps pack (its tendon runs over the kneecap)
muscle(TH, (-0.01, -0.08, -0.045), (-0.01, -0.33, -0.04), r=0.014)  # hamstring pack
tube('hose', TH, [(0.04, -0.02, -0.02), (0.05, -0.18, -0.03), (0.04, -0.36, -0.02)], 0.005, 'cable')
tube('hose', TH, [(-0.04, -0.03, 0.0), (-0.045, -0.2, 0.01), (-0.035, -0.37, 0.0)], 0.004, 'cable')
th_prof = [(0.0, 0.074), (-0.06, 0.082), (-0.16, 0.076), (-0.28, 0.064), (-0.37, 0.054)]
lathe_plate('quad', TH, th_prof, -0.95, 0.95, -0.34, -0.05, shell='front', d=(0, 0, 0.1), nu=18, nv=12)
lathe_plate('thigh_out', TH, th_prof, 1.1, 2.05, -0.32, -0.04, matname='matte', shell='side', d=(0.1, 0, 0))
lathe_plate('hamstring', TH, th_prof, 2.35, 3.93, -0.33, -0.08, shell='back', d=(0, 0, -0.1))
prim('box', TH, 'accent_red', (0.06, -0.1, 0.045), scale=(0.003, 0.03, 0.006), rot=(0, 0.6, 0), shell='front', d=(0, 0, 0.1))
decal(TH, (0.072, -0.2, 0.0), (0.06, 0.012), (16, 150, 256, 176), rot=(0, 1.57, math.pi / 2), shell='side', d=(0.1, 0, 0))
label_on_limb(TH, 'leg', th_prof, 1.57, -0.095, 0.1, shell='side', d=(0.1, 0, 0))
anchor('thigh', TH, (0.07, -0.2, 0.03))

# ================================================================== SHIN (origin: the knee)
SH = seg('shin', (0.092, H - 0.43, 0))
# the knee, as in a leg: two rounded chrome condyles on an axle, the kneecap in front, a rubber gaiter below
prim('cyl', SH, 'steel', (0, 0, -0.004), axis='x', r=0.02, h=0.1, n=32, bevel=0.003)
for x in (-0.026, 0.026):
    prim('sphere', SH, 'chrome', (x, 0.002, -0.004), r=0.036, n=36, rings=18, scale=(0.72, 1.0, 1.12))
bellows(SH, (0, -0.06, 0), 'y', 0.046, n=3, pitch=0.011, r=0.006)
anchor('knee', SH, (0.06, 0, 0))
o = grid('kneecap', lambda u, v: (0.05 * math.sin(u), 0.04 * math.cos(v * math.pi) - 0.005, 0.03 + 0.03 * math.cos(u) * math.sin(v * math.pi)), -1.2, 1.2, 0, 1, 14, 10, out_hint=lambda x, y, z: (0, 0, 1))
finish(o, SH, 'armor_gloss', solid=0.006, bevel=0.002, shell='front', d=(0, 0, 0.1))
prim('cyl', SH, 'chrome', (0, -0.2, 0.0), r=0.014, h=0.34, n=20, bevel=0.003)
prim('cyl', SH, 'bone', (0.0, -0.12, -0.014), r=0.016, h=0.16, n=20, bevel=0.004)
for x in (-0.02, 0.02):
    muscle(SH, (x, -0.09, -0.045), (x, -0.27, -0.048), r=0.013)  # calf packs: their Achilles tendon pulls the heel
tube('shose', SH, [(0.03, -0.03, 0.02), (0.035, -0.2, 0.025), (0.025, -0.38, 0.015)], 0.004, 'cable')
sh_prof = [(-0.03, 0.058), (-0.1, 0.062), (-0.2, 0.054), (-0.3, 0.044), (-0.38, 0.038)]
lathe_plate('calf', SH, sh_prof, 2.3, 3.98, -0.3, -0.05, shell='back', d=(0, 0, -0.1))
lathe_plate('shin_front', SH, sh_prof, -0.7, 0.7, -0.36, -0.07, matname='sapphire', t=0.003, shell='front', d=(0, 0, 0.1))
lathe_plate('shin_out', SH, sh_prof, 0.9, 1.9, -0.33, -0.1, matname='matte', shell='side', d=(0.08, 0, 0))
label_on_limb(SH, 'shin', sh_prof, 1.4, -0.215, 0.11, shell='side', d=(0.08, 0, 0))
prim('box', SH, 'accent_yel', (0.0, -0.08, 0.064), scale=(0.02, 0.004, 0.003), shell='front', d=(0, 0, 0.1))
anchor('ankleAct', SH, (0.022, -0.26, -0.045))
anchor('achilles', SH, (0.0, -0.33, -0.05))

# ================================================================== FOOT (origin: the ankle)
FT = seg('foot', (0.092, H - 0.86, 0))
ball(FT, (0, 0, 0), 0.03, ring=False)                            # the ankle: a ball joint
bellows(FT, (0, 0.03, 0), 'y', 0.032, n=2, pitch=0.009, r=0.0045)
# the footprint, heel to toe, along +z
def footline(k=1.0):
    P2 = [(0, -0.081), (0.034, -0.072), (0.044, -0.03), (0.047, 0.04), (0.052, 0.1), (0.049, 0.14), (0.034, 0.165), (0.01, 0.172), (-0.016, 0.17), (-0.036, 0.158), (-0.046, 0.12), (-0.044, 0.05), (-0.041, -0.02), (-0.034, -0.07)]
    return [(x * k, z * k + 0.045 * (1 - k)) for x, z in P2]
def slab(name, line, y0, y1, matname, shell=None, d=None):
    n = len(line)
    vs = [(x, y0, z) for x, z in line] + [(x, y1, z) for x, z in line]
    fs = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh_obj(name, vs, fs)
    me = o.data
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return finish(o, FT, matname, smooth=False, shell=shell, d=d, bevel=0.005, bevel_seg=3)
slab('sole', footline(1.02), -0.08, -0.066, 'grip', shell='down', d=(0, -0.08, 0))
anchor('sole', FT, (0.03, -0.075, 0.1))
# chrome metatarsals and toe bones over the sole
for k, x in enumerate((-0.03, -0.012, 0.008, 0.028)):
    prim('cyl', FT, 'chrome', (x, -0.052, 0.06), axis='z', r=0.0055, h=0.09, n=14, bevel=0.0015)
    prim('sphere', FT, 'steel', (x, -0.052, 0.107), r=0.0075, n=14, rings=8)
    prim('cyl', FT, 'chrome', (x, -0.056, 0.13), axis='z', r=0.0048, h=0.04, n=12, bevel=0.001)
prim('box', FT, 'bone', (0, -0.045, -0.04), scale=(0.07, 0.04, 0.07), bevel=0.012)
prim('sphere', FT, 'chrome', (0.0, -0.035, -0.075), r=0.009, n=16, rings=8)   # the heel post the Achilles tendon pulls
# the inductive coil between the bones and the sole
coil = empty('coil', FT, (0, -0.062, 0.03))
for k in range(4):
    prim('torus', coil, 'copper', (0, 0, 0), axis='y', R=0.016 + k * 0.007, r=0.0022, n=56, m=8, scale=(1, 1, 1.6))
prim('box', coil, 'rubber', (0, -0.003, 0), scale=(0.08, 0.002, 0.15))
coil['shell'] = 'part'
coil['dir'] = [0, -0.025, 0]
anchor('coil', coil, (0.04, 0, 0.03))
# the upper: heel cup and the instep plate
o = grid('instep', lambda u, v: (0.048 * math.sin(u), -0.03 + 0.03 * math.cos(u) - 0.02 * v, -0.04 + 0.2 * v), -1.45, 1.45, 0, 1, 16, 10, out_hint=lambda x, y, z: (0, 1, 0))
finish(o, FT, 'armor', solid=0.005, bevel=0.0018, shell='up', d=(0, 0.09, 0))
o = grid('heel', lambda u, v: (0.044 * math.sin(u), -0.045 + 0.045 * v, -0.065 * abs(math.cos(u)) - 0.012), 1.25, 2 * math.pi - 1.25, 0, 1, 14, 6, out_hint=lambda x, y, z: (0, 0, -1))
finish(o, FT, 'armor_gloss', solid=0.005, bevel=0.0018, shell='up', d=(0, 0.06, -0.04))
prim('box', FT, 'accent_red', (0.048, -0.04, 0.02), scale=(0.002, 0.006, 0.02), shell='up', d=(0, 0.09, 0))

# ------------------------------------------------------------------ export
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
for o in sc.objects: o.select_set(False)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', export_extras=True, export_apply=True,
                          export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT',
                          export_cameras=False, export_lights=False)
n_tri = 0
dg = bpy.context.evaluated_depsgraph_get()
for o in sc.objects:
    if o.type == 'MESH':
        me = o.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles()
        n_tri += len(me.loop_triangles)
print('objects', len(sc.objects), 'triangles', n_tri, '->', OUT, os.path.getsize(OUT) // 1024, 'KB')
# the editable Blender file beside the GLB (modifiers kept live, textures packed)
BLEND = os.path.splitext(os.path.abspath(OUT))[0] + '.blend'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=True)
print('blend ->', BLEND, os.path.getsize(BLEND) // 1024, 'KB')
