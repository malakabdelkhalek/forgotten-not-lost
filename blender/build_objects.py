"""
Hero exhibit objects (WP13, owner: Youssef). Each object is one small GLB that sits on its event's stand
(or inside the gilded frame for wall exhibits). Everything is generated here: no downloaded assets.

Run (from the repo root):
  blender --background --factory-startup --python blender/build_objects.py
  blender --background --factory-startup --python blender/build_objects.py -- --preview <dir>   # + renders

Outputs: public/models/objects/<event id>.glb  (referenced by `model` in src/data/events.json)

Blender space here (Z up). The glTF export turns it into three.js space (Y up):
  floor objects: origin = centre of the stand's top surface, the object grows up (+Z).
                 Pedestal top is 0.72 m square, the round plinth top is 1.0 m wide. They turn on a turntable.
  wall objects:  origin = centre of the frame's picture (1.54 x 1.04 m), facing the visitor = -Y.
                 The canvas is at Y = +0.04 (the app places the model 6 cm in front of the frame back).
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT_DIR = os.path.join(ROOT, "public", "models", "objects")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PREVIEW_DIR = ARGS[ARGS.index("--preview") + 1] if "--preview" in ARGS else None

# ----------------------------------------------------------------------------- materials
M = {}


def lin(c):
    return tuple(v ** 2.2 for v in c)


def mat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0):
    if name in M:
        return M[name]
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*lin(color), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit is not None:
        b.inputs["Emission Color"].default_value = (*lin(emit), 1)
        b.inputs["Emission Strength"].default_value = strength
    M[name] = m
    return m


def palette():
    mat("Gold", (0.95, 0.77, 0.38), 0.22, 1.0)
    mat("GoldDeep", (0.62, 0.42, 0.16), 0.5, 1.0)
    mat("GoldMirror", (1.0, 0.8, 0.42), 0.1, 1.0)
    mat("Steel", (0.82, 0.83, 0.85), 0.22, 1.0)
    mat("Alu", (0.78, 0.79, 0.8), 0.32, 1.0)
    mat("DarkMetal", (0.16, 0.16, 0.17), 0.4, 0.8)
    mat("Carbon", (0.07, 0.07, 0.08), 0.5, 0.2)
    mat("Glass", (0.02, 0.02, 0.025), 0.06, 0.0)
    mat("Oak", (0.66, 0.48, 0.31), 0.5)
    mat("OakDark", (0.5, 0.33, 0.19), 0.45)
    mat("Kaya", (0.88, 0.69, 0.42), 0.5)
    mat("Ink", (0.05, 0.04, 0.035), 0.6)
    mat("StoneBlack", (0.03, 0.03, 0.035), 0.3)
    mat("StoneWhite", (0.93, 0.92, 0.89), 0.25)
    mat("White", (0.93, 0.93, 0.92), 0.42)
    mat("Soot", (0.33, 0.31, 0.29), 0.8)
    mat("SootLight", (0.62, 0.6, 0.57), 0.7)
    mat("Concrete", (0.6, 0.6, 0.58), 0.92)
    mat("ConcreteDark", (0.42, 0.42, 0.41), 0.9)
    mat("PadYellow", (0.95, 0.75, 0.15), 0.6)
    mat("Smoke", (0.88, 0.87, 0.85), 1.0)
    mat("Snow", (0.94, 0.95, 0.97), 0.75)
    mat("Rock", (0.36, 0.33, 0.31), 0.95)
    mat("Mars", (0.55, 0.24, 0.12), 0.95)
    mat("MarsRock", (0.42, 0.22, 0.14), 0.9)
    mat("Copper", (0.85, 0.55, 0.3), 0.35, 0.9)
    mat("Solar", (0.06, 0.09, 0.22), 0.2, 0.3)
    mat("Leaf", (0.36, 0.68, 0.28), 0.6)
    mat("Seed", (0.45, 0.28, 0.14), 0.6)
    mat("Shield", (0.78, 0.66, 0.82), 0.3, 0.7)
    mat("Screen", (0.06, 0.16, 0.42), 0.2, 0.0, emit=(0.18, 0.36, 0.85), strength=1.2)
    mat("Glint", (1.0, 0.85, 0.45), 0.3, 0.0, emit=(1.0, 0.78, 0.35), strength=4.0)
    for i, c in enumerate([(0.95, 0.42, 0.35), (0.35, 0.78, 0.5), (0.98, 0.78, 0.3), (0.4, 0.6, 0.95),
                           (0.8, 0.45, 0.9), (0.3, 0.85, 0.9)]):
        mat(f"Icon{i}", c, 0.3, 0.0, emit=c, strength=1.4)
    for i, c in enumerate([(0.93, 0.47, 0.38), (0.36, 0.72, 0.55), (0.96, 0.76, 0.33), (0.42, 0.56, 0.92)]):
        mat(f"Base{i}", c, 0.4)
    for i, c in enumerate([(0.45, 1.0, 0.92), (0.25, 0.85, 0.75), (0.85, 1.0, 1.0), (0.55, 1.0, 0.65)]):
        mat(f"Art{i}", c, 0.3, 0.0, emit=c, strength=3.0)


# ----------------------------------------------------------------------------- part helpers
PARTS = []


def _take(o, m, bevel=0.0, seg=3):
    o.data.materials.clear()
    o.data.materials.append(M[m])
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, seg, "ANGLE"
    PARTS.append(o)
    return o


def _apply_scale(o, scale):
    o.scale = scale
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)


def box(loc, size, m, rot=(0, 0, 0), bevel=0.0, seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    _apply_scale(o, size)
    return _take(o, m, bevel, seg)


def cyl(loc, r, depth, m, rot=(0, 0, 0), seg=32, r2=None, bevel=0.0):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    return _take(bpy.context.active_object, m, bevel)


def sphere(loc, r, m, scale=(1, 1, 1), rot=(0, 0, 0), seg=32, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc, rotation=rot)
    o = bpy.context.active_object
    _apply_scale(o, scale)
    return _take(o, m)


def rock(loc, r, m, scale=(1, 1, 1), strength=0.03, noise=0.25, sub=4):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=loc)
    o = bpy.context.active_object
    _apply_scale(o, scale)
    tex = bpy.data.textures.new(f"n{len(PARTS)}", "CLOUDS")
    tex.noise_scale = noise
    d = o.modifiers.new("displace", "DISPLACE")
    d.texture, d.strength, d.texture_coords, d.mid_level = tex, strength, "GLOBAL", 0.5
    return _take(o, m)


def torus(loc, R, r, m, rot=(0, 0, 0), seg=48):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=12,
                                     location=loc, rotation=rot)
    return _take(bpy.context.active_object, m)


def rod(p1, p2, r, m, seg=12):
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=d.length, location=(p1 + p2) / 2)
    o = bpy.context.active_object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = d.to_track_quat("Z", "Y")
    return _take(o, m)


def mesh_from(verts, faces, m, name="part"):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return _take(o, m)


def prism(pts, ext, m, bevel=0.0):
    """Extrude a flat polygon (3D points, any plane) along `ext`."""
    n = len(pts)
    ext = Vector(ext)
    verts = [Vector(p) for p in pts] + [Vector(p) + ext for p in pts]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    o = mesh_from([tuple(v) for v in verts], faces, m)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, 3, "ANGLE"
    return o


def ngon(n, radius, depth, m, loc=(0, 0, 0), quat=None, start=0.0):
    """Regular n-gon prism, axis = local Z (vertex 0 on local +X rotated by `start`)."""
    ring = [(radius * math.cos(start + 2 * math.pi * i / n), radius * math.sin(start + 2 * math.pi * i / n)) for i in range(n)]
    o = prism([(x, y, -depth / 2) for x, y in ring], (0, 0, depth), m)
    if quat is not None:
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = quat
    o.location = loc
    return o


def tube(points, r, m, res=3):
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution = r, res
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (*co, 1)
    cu.materials.append(M[m])
    o = bpy.data.objects.new("tube", cu)
    bpy.context.scene.collection.objects.link(o)
    PARTS.append(o)
    return o


def text(s, loc, size, extrude, m, rot=(0, 0, 0)):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    o = bpy.context.active_object
    o.data.body, o.data.size, o.data.extrude = s, size, extrude
    o.data.align_x, o.data.align_y = "CENTER", "CENTER"
    o.data.materials.append(M[m])
    PARTS.append(o)
    return o


def finish(name, extra=()):
    """Apply modifiers, join every part made since the last finish() into one object, smooth by angle."""
    objs = list(PARTS) + list(extra)
    PARTS.clear()
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    o = bpy.context.active_object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.name = o.data.name = name
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34))
    except Exception:
        bpy.ops.object.shade_flat()
    return o


def place(o, loc=(0, 0, 0), rot=(0, 0, 0)):
    o.location, o.rotation_euler = loc, rot
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


# ----------------------------------------------------------------------------- the objects
def rounded_rect(w, h, r, n=8):
    pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts


def smartphone():
    """2007: the smartphone goes mainstream. A glowing home screen, leaning on an oak stand."""
    W, Hh, T = 0.26, 0.5, 0.04
    prism([(x, T / 2, z) for x, z in rounded_rect(W, Hh, 0.04)], (0, -T, 0), "Alu", bevel=0.006)
    prism([(x, -T / 2 + 0.001, z) for x, z in rounded_rect(W - 0.008, Hh - 0.008, 0.036)], (0, -0.004, 0), "Glass", bevel=0.002)
    box((0, -T / 2 - 0.0032, 0.012), (0.21, 0.001, 0.33), "Screen")
    cols, rows, s = 4, 5, 0.034
    for i in range(cols):
        for j in range(rows):
            box((-0.075 + i * 0.05, -T / 2 - 0.0045, 0.14 - j * 0.052), (s, 0.002, s), f"Icon{(i + j * 3) % 6}", bevel=0.007)
    box((0, -T / 2 - 0.0039, -0.135), (0.2, 0.001, 0.05), "Alu")
    for i in range(4):
        box((-0.075 + i * 0.05, -T / 2 - 0.0048, -0.135), (s, 0.002, s), f"Icon{(i + 2) % 6}", bevel=0.007)
    cyl((0, -T / 2 - 0.004, -0.205), 0.019, 0.003, "DarkMetal", rot=(math.pi / 2, 0, 0))
    torus((0, -T / 2 - 0.0045, -0.205), 0.019, 0.0015, "Alu", rot=(math.pi / 2, 0, 0), seg=32)
    box((0, -T / 2 - 0.004, 0.207), (0.045, 0.002, 0.006), "DarkMetal", bevel=0.002)
    box((0, T / 2 + 0.017, -0.11), (0.14, 0.03, 0.27), "Oak", bevel=0.006)   # back support (leans with the phone)
    phone = finish("phone")
    lean = math.radians(-13)
    place(phone, (0, 0.0, 0.03 + Hh / 2 * math.cos(lean) + 0.006), (lean, 0, 0))
    box((0, 0.02, 0.016), (0.34, 0.24, 0.032), "Oak", bevel=0.006)
    box((0, -0.075, 0.045), (0.34, 0.016, 0.03), "OakDark", bevel=0.004)
    return finish("e2007_iphone", extra=[phone])


def coin():
    """2009: Bitcoin. A big gold coin on a cradle, a small stack beside it."""
    R, T, Z = 0.2, 0.036, 0.255
    cyl((0, 0, Z), R, T, "GoldDeep", rot=(math.pi / 2, 0, 0), seg=96, bevel=0.004)
    torus((0, 0, Z), R - 0.012, 0.011, "Gold", rot=(math.pi / 2, 0, 0), seg=96)
    for side in (-1, 1):
        y = side * T / 2
        text("B", (0, y, Z - 0.004), 0.25, 0.008, "Gold", rot=(math.pi / 2, 0, 0 if side < 0 else math.pi))
        for bx in (-0.022, 0.016):
            bx = bx * -side
            for bz in (0.098, -0.106):
                box((bx, y, Z + bz), (0.014, 0.012, 0.034), "Gold", bevel=0.002)
        for k in range(28):
            a = 2 * math.pi * k / 28
            cyl((0.158 * math.cos(a), y, Z + 0.158 * math.sin(a)), 0.0055, 0.008, "Gold", rot=(math.pi / 2, 0, 0), seg=12)
    box((0, 0, 0.016), (0.3, 0.13, 0.032), "OakDark", bevel=0.006)
    for y in (-0.034, 0.034):
        box((0, y, 0.055), (0.18, 0.024, 0.05), "OakDark", bevel=0.006)
    rnd = random.Random(9)
    for i in range(5):
        cyl((0.21 + rnd.uniform(-0.006, 0.006), -0.17 + rnd.uniform(-0.006, 0.006), 0.007 + i * 0.0135), 0.062, 0.012,
            "Gold", seg=48, bevel=0.002)
    return finish("e2009_bitcoin")


def falcon():
    """2015: a rocket lands back on Earth. Sooty booster on four legs, a landing pad, a little smoke."""
    cyl((0, 0, 0.015), 0.32, 0.03, "ConcreteDark", seg=64, bevel=0.004)
    torus((0, 0, 0.031), 0.22, 0.012, "PadYellow", seg=64)
    for a in (0, math.pi / 2):
        box((0, 0, 0.031), (0.3, 0.022, 0.004), "PadYellow", rot=(0, 0, a + math.pi / 4))
    r, z0, z1 = 0.043, 0.1, 0.72
    cyl((0, 0, (z0 + 0.27) / 2), r + 0.0006, 0.27 - z0, "Soot", seg=48)
    cyl((0, 0, 0.315), r + 0.0004, 0.09, "SootLight", seg=48)
    cyl((0, 0, (0.36 + 0.64) / 2), r, 0.28, "White", seg=48)
    cyl((0, 0, (0.64 + z1) / 2), r + 0.0008, z1 - 0.64, "Carbon", seg=48)
    cyl((0, 0, z1 + 0.004), r * 0.92, 0.008, "DarkMetal", seg=48)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        box((c * (r + 0.025), s * (r + 0.025), 0.67), (0.045, 0.006, 0.04), "DarkMetal", rot=(0, 0, a), bevel=0.002)
        top = (c * r, s * r, 0.2)
        foot = (c * 0.17, s * 0.17, 0.045)
        rod(top, foot, 0.009, "Carbon")
        rod((c * r, s * r, 0.11), (c * 0.115, s * 0.115, 0.095), 0.005, "DarkMetal")
        cyl((foot[0], foot[1], 0.036), 0.02, 0.008, "DarkMetal", seg=20)
    cyl((0, 0, 0.092), r + 0.004, 0.016, "DarkMetal", seg=48)
    for k in range(9):
        if k == 8:
            x = y = 0.0
        else:
            a = k * math.pi / 4
            x, y = 0.027 * math.cos(a), 0.027 * math.sin(a)
        cyl((x, y, 0.071), 0.012, 0.028, "DarkMetal", seg=16, r2=0.007)
    rnd = random.Random(4)
    for i in range(7):
        a = rnd.uniform(0, 2 * math.pi)
        d = rnd.uniform(0.17, 0.28)
        s = rnd.uniform(0.022, 0.04)
        rock((d * math.cos(a), d * math.sin(a), 0.03 + s * 0.3), s, "Smoke", scale=(1.6, 1.3, 0.55), strength=0.012, noise=0.03, sub=3)
    return finish("e2015_falcon9_landing")


def goban():
    """2016: an AI beats the Go champion. A kaya board mid-game; move 37 glows gold."""
    B, top = 0.46, 0.165
    for x in (-0.16, 0.16):
        for y in (-0.16, 0.16):
            cyl((x, y, 0.025), 0.032, 0.05, "OakDark", seg=24, r2=0.026, bevel=0.003)
    box((0, 0, (0.05 + top) / 2), (B, B, top - 0.05), "Kaya", bevel=0.005)
    L, n = 0.4, 19
    sp = L / (n - 1)
    for i in range(n):
        c = -L / 2 + i * sp
        box((c, 0, top + 0.0003), (0.0016, L + 0.0016, 0.0008), "Ink")
        box((0, c, top + 0.0003), (L + 0.0016, 0.0016, 0.0008), "Ink")
    for i in (3, 9, 15):
        for j in (3, 9, 15):
            cyl((-L / 2 + i * sp, -L / 2 + j * sp, top + 0.0006), 0.003, 0.0012, "Ink", seg=12)
    black = [(3, 3), (2, 5), (4, 2), (5, 3), (15, 3), (16, 5), (13, 2), (3, 15), (4, 16), (2, 13), (9, 9), (10, 14),
             (15, 15), (16, 12), (5, 9), (6, 15), (12, 16), (16, 9)]
    white = [(2, 3), (3, 2), (3, 5), (16, 3), (15, 5), (14, 3), (2, 15), (3, 16), (4, 14), (15, 16), (16, 14), (14, 15),
             (9, 15), (9, 3), (3, 9), (12, 3), (11, 4), (15, 10)]
    move37 = (13, 4)
    for stones, m in ((black, "StoneBlack"), (white, "StoneWhite")):
        for i, j in stones:
            sphere((-L / 2 + i * sp, -L / 2 + j * sp, top + 0.0045), 0.0108, m, scale=(1, 1, 0.42), seg=16, rings=8)
    x, y = -L / 2 + move37[0] * sp, -L / 2 + move37[1] * sp
    sphere((x, y, top + 0.0045), 0.0108, "StoneBlack", scale=(1, 1, 0.42), seg=16, rings=8)
    torus((x, y, top + 0.002), 0.0135, 0.0022, "Glint", seg=24)
    for (bx, by), stone in (((-0.29, -0.29), "StoneBlack"), ((0.29, 0.29), "StoneWhite")):
        cyl((bx, by, 0.024), 0.058, 0.048, "OakDark", seg=40, r2=0.05, bevel=0.012)
        sphere((bx, by, 0.048), 0.052, "OakDark", scale=(1, 1, 0.32), seg=32, rings=12)
    sphere((-0.22, -0.31, 0.0045), 0.0108, "StoneBlack", scale=(1, 1, 0.42), seg=16, rings=8)
    sphere((0.31, 0.22, 0.0045), 0.0108, "StoneWhite", scale=(1, 1, 0.42), seg=16, rings=8)
    return finish("e2016_alphago")


def ingenuity():
    """2021: the first flight on another planet. The little helicopter on a patch of Mars."""
    rock((0, 0, 0), 0.31, "Mars", scale=(1, 1, 0.2), strength=0.03, noise=0.06, sub=5)
    rnd = random.Random(21)
    for _ in range(6):
        a, d = rnd.uniform(0, 2 * math.pi), rnd.uniform(0.16, 0.26)
        s = rnd.uniform(0.018, 0.04)
        rock((d * math.cos(a), d * math.sin(a), 0.03), s, "MarsRock", scale=(1.2, 1, 0.7), strength=0.012, noise=0.05, sub=2)
    zb = 0.175
    box((0, 0, zb + 0.035), (0.09, 0.09, 0.07), "Copper", bevel=0.006)
    box((0.03, -0.046, zb + 0.012), (0.022, 0.012, 0.016), "Carbon", bevel=0.003)
    for sx in (-1, 1):
        for sy in (-1, 1):
            foot = (sx * 0.12, sy * 0.12, 0.058)
            rod((sx * 0.035, sy * 0.035, zb + 0.005), foot, 0.0045, "Carbon")
            cyl((foot[0], foot[1], 0.055), 0.012, 0.005, "DarkMetal", seg=16)
    rod((0, 0, zb + 0.07), (0, 0, 0.43), 0.008, "Alu")
    rod((-0.038, 0.035, zb + 0.07), (-0.038, 0.035, zb + 0.14), 0.002, "Alu")
    for z, turn in ((0.315, 0.0), (0.355, 1.2)):
        cyl((0, 0, z), 0.018, 0.016, "DarkMetal", seg=20)
        for side in (1, -1):
            box((side * 0.12 * math.cos(turn), side * 0.12 * math.sin(turn), z), (0.22, 0.034, 0.004), "Carbon",
                rot=(side * math.radians(7), 0, turn), bevel=0.0015)
    box((0, 0, 0.433), (0.16, 0.094, 0.004), "Alu", bevel=0.001)
    box((0, 0, 0.436), (0.15, 0.084, 0.003), "Solar")
    return finish("e2021_ingenuity")


def seed_vault():
    """2008: a vault for the world's seeds. The concrete portal in a snowy Arctic mountain; a seedling in front."""
    rock((0, 0.04, 0), 0.36, "Snow", scale=(1.08, 0.88, 0.58), strength=0.07, noise=0.1, sub=5)
    rnd = random.Random(8)
    for x, y, s in ((-0.25, -0.02, 0.09), (0.28, 0.05, 0.08), (0.12, 0.2, 0.1), (-0.14, 0.22, 0.08), (0.2, -0.16, 0.06)):
        rock((x, y, 0.09), s, "Rock", scale=(1.3, 1, 0.7), strength=0.03, noise=0.08, sub=3)
    x0, x1 = -0.07, 0.07
    prism([(x0, -0.34, 0.0), (x0, -0.34, 0.42), (x0, 0.04, 0.2), (x0, 0.04, 0.0)], (x1 - x0, 0, 0), "Concrete", bevel=0.004)
    for i in range(6):
        for j in range(8):
            if rnd.random() < 0.18:
                continue
            box((-0.05 + i * 0.02, -0.3435, 0.245 + j * 0.021), (0.017, 0.004, 0.018), f"Art{rnd.randrange(4)}")
    box((0, -0.343, 0.06), (0.074, 0.004, 0.12), "DarkMetal", bevel=0.002)
    box((0, -0.346, 0.06), (0.06, 0.004, 0.106), "Steel")
    sx, sy = 0.17, -0.37
    sphere((sx, sy, 0.0), 0.05, "Seed", scale=(1, 1, 0.3), seg=24, rings=12)
    sphere((sx - 0.01, sy, 0.018), 0.016, "Seed", scale=(1.3, 0.9, 0.8), seg=16, rings=10)
    rod((sx, sy, 0.012), (sx + 0.004, sy, 0.085), 0.0035, "Leaf")
    for side in (-1, 1):
        sphere((sx + side * 0.026, sy, 0.093), 0.03, "Leaf", scale=(1, 0.45, 0.14), rot=(0, side * math.radians(-28), 0),
               seg=20, rings=10)
    return finish("e2008_seed_vault")


def crispr():
    """2012: CRISPR-Cas9, genetic scissors. A DNA helix across the frame, cut by gold scissors."""
    R, yc, half = 0.15, -0.14, 0.64
    k = 2 * math.pi * 2.5 / (2 * half)
    gap = 0.055

    def strand(phase, a, b):
        n = 90
        return [(a + (b - a) * i / n, yc - R * math.sin(k * (a + (b - a) * i / n) + phase),
                 R * math.cos(k * (a + (b - a) * i / n) + phase)) for i in range(n + 1)]

    for a, b in ((-half, -gap), (gap, half)):
        tube(strand(0.0, a, b), 0.017, "Gold")
        tube(strand(math.pi, a, b), 0.017, "Steel")
    x = -half + 0.03
    i = 0
    while x < half - 0.02:
        if abs(x) > gap + 0.02:
            p = Vector((x, yc - R * math.sin(k * x), R * math.cos(k * x)))
            q = Vector((x, yc - R * math.sin(k * x + math.pi), R * math.cos(k * x + math.pi)))
            mid = (p + q) / 2
            pair = i % 4
            rod(p, mid, 0.0075, f"Base{pair}", seg=10)
            rod(mid, q, 0.0075, f"Base{3 - pair}", seg=10)
            i += 1
        x += 0.046
    # scissors: pivot above the cut, blades pointing down into it
    py, pz = -0.36, 0.2
    for side in (-1, 1):
        a = math.radians(11) * side
        d = Vector((math.sin(a), 0, -math.cos(a)))
        n = Vector((math.cos(a), 0, math.sin(a)))
        base, tip = Vector((0, py + side * 0.005, pz)), Vector((0, py + side * 0.005, pz)) + d * 0.23
        pts = [base + n * 0.022, tip + n * 0.002, tip - n * 0.003, base - n * 0.012]
        prism([tuple(v) for v in pts], (0, 0.008, 0), "Steel", bevel=0.002)
        h = Vector((-math.sin(a * 2.4), 0, math.cos(a * 2.4)))
        ring_c = base + h * 0.15
        rod(base, ring_c - h * 0.034, 0.008, "Gold")
        torus(tuple(ring_c), 0.036, 0.009, "Gold", rot=(math.pi / 2, 0, 0), seg=32)
    cyl((0, py - 0.006, pz), 0.012, 0.024, "Gold", rot=(math.pi / 2, 0, 0), seg=20)
    sphere((0, yc, 0.0), 0.022, "Glint", seg=16, rings=10)
    return finish("e2012_crispr")


def jwst():
    """2022: the first images from the James Webb telescope. 18 gold hexagons on a lavender sunshield."""
    shield = [(-0.72, 0), (-0.42, 0.47), (0.42, 0.47), (0.72, 0), (0.42, -0.47), (-0.42, -0.47)]
    for i, y in enumerate((0.036, 0.031, 0.026)):
        s = 1 - 0.05 * i
        prism([(x * s, y, z * s) for x, z in shield], (0, -0.003, 0), "Shield")
    ngon(6, 0.47, 0.016, "Carbon", loc=(0, 0.012, 0), quat=Euler((math.pi / 2, 0, 0)).to_quaternion())
    s, f, gap = 0.104, 1.3, 0.006
    base = Euler((math.pi / 2, 0, 0)).to_quaternion()
    for q in range(-2, 3):
        for r in range(-2, 3):
            ring = max(abs(q), abs(r), abs(q + r))
            if ring not in (1, 2):
                continue
            x, z = 1.5 * s * q, math.sqrt(3) * s * (r + q / 2)
            y = -0.004 - (x * x + z * z) / (4 * f)
            p = Vector((x, y, z))
            nrm = (Vector((0, -f, 0)) - p).normalized()
            quat = Vector((0, -1, 0)).rotation_difference(nrm) @ base
            ngon(6, s - gap, 0.016, "GoldMirror", loc=tuple(p), quat=quat)
    cyl((0, -0.03, 0), 0.05, 0.07, "Carbon", rot=(math.pi / 2, 0, 0), seg=24)
    sec = (0, -0.42, 0)
    ngon(6, 0.045, 0.012, "GoldMirror", loc=sec, quat=base)
    cyl((0, -0.432, 0), 0.05, 0.014, "Carbon", rot=(math.pi / 2, 0, 0), seg=24)
    for a in (90, 210, 330):
        a = math.radians(a)
        rod(sec, (0.43 * math.cos(a), -0.02, 0.43 * math.sin(a)), 0.006, "Carbon")
    return finish("e2022_jwst")


BUILDERS = [smartphone, coin, falcon, goban, ingenuity, seed_vault, crispr, jwst]
WALL = {"e2012_crispr", "e2022_jwst"}


# ----------------------------------------------------------------------------- export + preview
def export(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    path = os.path.join(OUT_DIR, f"{o.name}.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True,
                              export_apply=True, export_cameras=False, export_lights=False)
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print(f"exported {o.name:24s} {os.path.getsize(path) / 1024:6.0f} KB  tris={tris}")


def preview(objs):
    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue
    scene.render.resolution_x = scene.render.resolution_y = 720
    scene.render.film_transparent = False
    try:
        scene.view_settings.view_transform = "AgX"
    except TypeError:
        pass
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.52, 0.48, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    scene.world = world
    mat("PrevFloor", (0.72, 0.52, 0.34), 0.5)
    mat("PrevCanvas", (0.24, 0.22, 0.2), 0.9)
    box((0, 0, -0.01), (4, 4, 0.02), "PrevFloor")
    floor = finish("prev_floor")
    box((0, 0.05, 0), (1.6, 0.02, 1.1), "PrevCanvas")
    canvas = finish("prev_canvas")
    bpy.ops.object.light_add(type="AREA", location=(1.2, -1.6, 2.2))
    key = bpy.context.active_object
    key.data.energy, key.data.size = 260, 1.5
    key.rotation_euler = (math.radians(50), 0, math.radians(35))
    bpy.ops.object.light_add(type="SUN", location=(0, 0, 3), rotation=(math.radians(35), math.radians(-25), 0))
    bpy.context.active_object.data.energy = 2.2
    bpy.ops.object.camera_add()
    cam = bpy.context.active_object
    scene.camera = cam
    for o in objs:
        wall = o.name in WALL
        for other in objs:
            other.hide_render = other is not o
        floor.hide_render, canvas.hide_render = wall, not wall
        zs = [v.co.z for v in o.data.vertices]
        h = max(zs)
        if wall:
            cam.location, target = Vector((0.55, -2.3, 0.25)), Vector((0, 0, 0))
        else:
            d = max(1.0, h * 1.9)
            cam.location, target = Vector((0.55 * d, -1.05 * d, 0.6 * d + 0.1)), Vector((0, 0, h * 0.45))
        cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = 50
        scene.render.filepath = os.path.join(PREVIEW_DIR, f"{o.name}.png")
        bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    palette()
    os.makedirs(OUT_DIR, exist_ok=True)
    objs = []
    for build in BUILDERS:
        o = build()
        export(o)
        objs.append(o)
    if PREVIEW_DIR:
        os.makedirs(PREVIEW_DIR, exist_ok=True)
        preview(objs)


main()
