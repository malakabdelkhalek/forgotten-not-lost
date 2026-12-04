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


def mat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0, alpha=1.0):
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
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(m, attr, val)
            except (AttributeError, TypeError):
                pass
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
    mat("VialGlass", (0.85, 0.92, 0.95), 0.05, 0.0, alpha=0.35)
    mat("Liquid", (0.96, 0.86, 0.82), 0.3)
    mat("CapBlue", (0.25, 0.38, 0.85), 0.3, 0.8)
    mat("Rubber", (0.12, 0.12, 0.13), 0.7)
    mat("KeyDark", (0.14, 0.14, 0.15), 0.6)
    mat("ChatScreen", (0.92, 0.93, 0.95), 0.4, 0.0, emit=(0.92, 0.93, 0.95), strength=0.7)
    mat("BubbleUser", (0.62, 0.86, 0.72), 0.4, 0.0, emit=(0.62, 0.86, 0.72), strength=0.6)
    mat("BubbleBot", (0.98, 0.98, 0.98), 0.4, 0.0, emit=(0.98, 0.98, 0.98), strength=0.7)
    mat("TextLine", (0.25, 0.27, 0.3), 0.6)
    mat("RockLight", (0.55, 0.52, 0.48), 0.95)
    mat("Red", (0.78, 0.15, 0.15), 0.45)
    mat("Blue", (0.12, 0.25, 0.62), 0.45)
    mat("EUBlue", (0.1, 0.2, 0.55), 0.35, 0.3)
    mat("Moon", (0.72, 0.71, 0.68), 0.95)
    mat("MoonDark", (0.42, 0.41, 0.4), 0.95)
    mat("Ripple", (0.7, 0.62, 0.9), 0.35, 0.6)
    mat("Sun", (1.0, 0.8, 0.35), 0.4, 0.0, emit=(1.0, 0.75, 0.3), strength=3.0)
    for i, c in enumerate([(0.05, 0.32, 0.85), (0.4, 0.75, 0.95), (0.98, 0.85, 0.25), (0.98, 0.5, 0.2)]):
        mat(f"Conf{i}", c, 0.35)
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


def finish(name, extra=(), start=0):
    """Apply modifiers, join the parts made since the last finish() (or since index `start`) into one object."""
    objs = list(PARTS[start:]) + list(extra)
    del PARTS[start:]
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


def mrna():
    """2020: the first mRNA vaccines. A vial and a syringe on a tray; the messenger strand above."""
    box((0, 0, 0.01), (0.5, 0.3, 0.02), "White", bevel=0.008)
    vx, vy = -0.12, 0.03
    cyl((vx, vy, 0.1), 0.055, 0.16, "VialGlass", seg=40)
    cyl((vx, vy, 0.07), 0.049, 0.09, "Liquid", seg=40)
    cyl((vx, vy, 0.12), 0.0565, 0.07, "White", seg=40)
    cyl((vx, vy, 0.12), 0.057, 0.012, "CapBlue", seg=40)
    cyl((vx, vy, 0.195), 0.055, 0.03, "VialGlass", seg=40, r2=0.025)
    cyl((vx, vy, 0.22), 0.025, 0.02, "VialGlass", seg=24)
    cyl((vx, vy, 0.245), 0.032, 0.035, "Alu", seg=32, bevel=0.003)
    cyl((vx, vy, 0.266), 0.028, 0.008, "CapBlue", seg=32, bevel=0.002)
    sy, sz = -0.07, 0.04
    rx = (0, math.pi / 2, 0)
    cyl((0.08, sy, sz), 0.018, 0.2, "VialGlass", rot=rx, seg=32)
    cyl((0.13, sy, sz), 0.014, 0.1, "Liquid", rot=rx, seg=24)
    cyl((0.075, sy, sz), 0.0165, 0.012, "Rubber", rot=rx, seg=24)
    cyl((0.01, sy, sz), 0.006, 0.13, "White", rot=rx, seg=12)
    cyl((-0.058, sy, sz), 0.02, 0.006, "White", rot=rx, seg=24)
    box((-0.02, sy, sz), (0.006, 0.075, 0.02), "White", bevel=0.002)
    cyl((0.19, sy, sz), 0.012, 0.02, "VialGlass", rot=rx, seg=16, r2=0.006)
    rod((0.2, sy, sz), (0.3, sy, sz), 0.0018, "Steel", seg=8)
    # the messenger: a single strand rising above the vial
    pts, n = [], 70
    for i in range(n + 1):
        t = i / n
        a = t * 2 * math.pi * 1.6
        pts.append((vx + 0.06 * math.cos(a), vy + 0.06 * math.sin(a), 0.32 + 0.24 * t))
    tube(pts, 0.008, "Gold")
    for i in range(0, n, 5):
        x, y, z = pts[i]
        rod((x, y, z), (vx + (x - vx) * 0.35, vy + (y - vy) * 0.35, z), 0.006, f"Base{(i // 5) % 4}", seg=8)
    return finish("e2020_mrna_vaccine")


def laptop_chat():
    """2022: ChatGPT arrives. A laptop with a chat on screen, a speech bubble rising from it."""
    box((0, 0.02, 0.012), (0.42, 0.3, 0.018), "Alu", bevel=0.006)
    box((0, 0.045, 0.0215), (0.37, 0.15, 0.002), "Carbon")
    for i in range(12):
        for j in range(4):
            box((-0.165 + i * 0.03, 0.0 + j * 0.031, 0.0235), (0.024, 0.025, 0.004), "KeyDark", bevel=0.001)
    box((0, -0.08, 0.0215), (0.13, 0.07, 0.001), "Steel")
    mark = len(PARTS)   # lid, built upright then opened
    box((0, 0.006, 0.135), (0.42, 0.012, 0.27), "Alu", bevel=0.006)
    box((0, -0.0005, 0.135), (0.4, 0.002, 0.255), "Glass")
    box((0, -0.002, 0.14), (0.37, 0.002, 0.22), "ChatScreen")
    bubbles = [(1, 0.22, 0.15, 0.03, 1), (-1, 0.165, 0.25, 0.062, 3), (1, 0.11, 0.12, 0.03, 1), (-1, 0.068, 0.2, 0.034, 0)]
    for side, z, w, h, lines in bubbles:
        x = side * (0.17 - w / 2)
        box((x, -0.0035, z), (w, 0.002, h), "BubbleUser" if side > 0 else "BubbleBot", bevel=0.0008)
        for k in range(lines):
            lw = w * (0.8 if k < lines - 1 or lines == 1 else 0.5)
            box((x - (w - lw) / 2 + 0.006, -0.0048, z + h / 2 - 0.012 - k * 0.017), (lw - 0.02, 0.001, 0.006), "TextLine")
        if lines == 0:
            for k in range(3):
                cyl((x - 0.03 + k * 0.014, -0.0048, z), 0.0045, 0.002, "TextLine", rot=(math.pi / 2, 0, 0), seg=12)
    box((0, -0.0035, 0.042), (0.33, 0.002, 0.022), "BubbleBot", bevel=0.0008)
    lid = finish("lid", start=mark)
    place(lid, (0, 0.17, 0.021), (math.radians(-14), 0, 0))
    bx, by, bz = 0.15, 0.02, 0.43
    prism([(bx + x, by + 0.015, bz + z) for x, z in rounded_rect(0.17, 0.1, 0.035)], (0, -0.03, 0), "White", bevel=0.006)
    prism([(bx - 0.05, by + 0.012, bz - 0.04), (bx - 0.015, by + 0.012, bz - 0.04), (bx - 0.07, by + 0.012, bz - 0.085)],
          (0, -0.024, 0), "White", bevel=0.004)
    for k in range(3):
        sphere((bx - 0.035 + k * 0.035, by - 0.017, bz), 0.011, "Ink", seg=16, rings=10)
    return finish("e2022_chatgpt", extra=[lid])


def dart():
    """2022: we nudge an asteroid. Didymos, its moonlet Dimorphos, and the DART probe hitting it."""
    cyl((0, 0, 0.01), 0.2, 0.02, "Carbon", seg=48, bevel=0.004)
    rod((0, 0, 0.02), (0, 0, 0.22), 0.008, "Steel")
    rock((0, 0, 0.33), 0.13, "Rock", scale=(1, 1, 0.85), strength=0.035, noise=0.07, sub=5)
    rnd = random.Random(22)
    for _ in range(9):
        v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.8, 1))).normalized()
        rock(tuple(Vector((0, 0, 0.33)) + v * Vector((0.13, 0.13, 0.11))), rnd.uniform(0.014, 0.028), "RockLight",
             strength=0.01, noise=0.03, sub=2)
    torus((0, 0, 0.36), 0.245, 0.0018, "Steel", rot=(math.radians(-8), math.radians(12), 0), seg=96)
    dm = Vector((0.24, -0.02, 0.41))
    rock(tuple(dm), 0.05, "RockLight", scale=(1.15, 1, 0.9), strength=0.015, noise=0.04, sub=4)
    hit = Vector((-0.6, -0.7, 0.25)).normalized()
    imp = dm + hit * 0.05
    sphere(tuple(imp), 0.018, "Glint", seg=16, rings=10)
    for _ in range(26):   # ejecta plume, thrown out away from the impact
        d = (-hit + Vector((rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6), rnd.uniform(-0.4, 0.6)))).normalized()
        p = dm + d * rnd.uniform(0.07, 0.2)
        rock(tuple(p), rnd.uniform(0.004, 0.011), "RockLight", strength=0.004, noise=0.02, sub=1)
    mark = len(PARTS)   # the probe, a little before contact
    box((0, 0, 0), (0.034, 0.034, 0.03), "Copper", bevel=0.003)
    for side in (-1, 1):
        rod((0, side * 0.017, 0), (0, side * 0.03, 0), 0.002, "Steel", seg=8)
        cyl((0, side * 0.075, 0), 0.012, 0.09, "Solar", rot=(math.pi / 2, 0, 0), seg=16)
        box((0, side * 0.075, -0.006), (0.04, 0.09, 0.002), "Solar")
    cyl((0.02, 0, 0), 0.014, 0.006, "Alu", rot=(0, math.pi / 2, 0), seg=20)
    probe = finish("probe", start=mark)
    pos = imp + hit * 0.07
    yaw = math.atan2(-hit.y, -hit.x)
    pitch = -math.asin(-hit.z)
    place(probe, tuple(pos), (0, pitch, yaw))
    return finish("e2022_dart", extra=[probe])


def solar():
    """2020: solar becomes the cheapest electricity in history. A tilted array under a small sun."""
    for i in range(3):
        for j in range(2):
            cx, cy = -0.18 + i * 0.18, -0.058 + j * 0.116
            box((cx, cy, 0), (0.17, 0.11, 0.008), "Alu", bevel=0.002)
            for a in range(6):
                for b in range(4):
                    box((cx - 0.07 + a * 0.028, cy - 0.04 + b * 0.0267, 0.0045), (0.026, 0.025, 0.002), "Solar")
    panel = finish("panel")
    tilt = math.radians(28)
    place(panel, (0, 0, 0.21), (tilt, 0, 0))
    fy, fz = -0.116 * math.cos(tilt), 0.21 - 0.116 * math.sin(tilt)
    by, bz = 0.116 * math.cos(tilt), 0.21 + 0.116 * math.sin(tilt)
    for x in (-0.22, 0.22):
        rod((x, fy, 0.012), (x, fy, fz - 0.006), 0.008, "Steel")
        rod((x, by, 0.012), (x, by, bz - 0.006), 0.008, "Steel")
        box((x, 0, 0.006), (0.03, 0.3, 0.012), "DarkMetal", bevel=0.002)
    sun = Vector((0.2, 0.2, 0.56))
    rod((0.22, by, bz), tuple(sun), 0.004, "Steel")
    sphere(tuple(sun), 0.055, "Sun", seg=32, rings=16)
    for k in range(14):
        z = 1 - 2 * (k + 0.5) / 14
        a = k * 2.39996
        d = Vector((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
        cyl(tuple(sun + d * 0.085), 0.008, 0.04, "Sun", seg=10, r2=0.0)
        PARTS[-1].rotation_mode = "QUATERNION"
        PARTS[-1].rotation_quaternion = d.to_track_quat("Z", "Y")
    return finish("e2020_solar_cheapest", extra=[panel])


def fenix():
    """2010: 33 miners brought back to the surface. The Fénix capsule rising from the shaft, the winch above."""
    rock((0, 0, 0), 0.42, "Rock", scale=(1, 1, 0.14), strength=0.03, noise=0.08, sub=5)
    cyl((0, 0, 0.055), 0.11, 0.012, "Ink", seg=40)
    torus((0, 0, 0.06), 0.112, 0.012, "Concrete", seg=40)
    z0, z1, r = 0.08, 0.52, 0.075
    cyl((0, 0, (z0 + z1) / 2), r, z1 - z0, "White", seg=40)
    cyl((0, 0, 0.15), r + 0.0008, 0.07, "Red", seg=40)
    cyl((0, 0, 0.4), r + 0.0008, 0.05, "Blue", seg=40)
    sphere((0, 0, z1), r, "White", scale=(1, 1, 0.45), seg=40, rings=16)
    cyl((0, 0, z0), r * 0.9, 0.02, "DarkMetal", seg=40)
    box((0, -r + 0.002, 0.3), (0.06, 0.006, 0.16), "Steel", bevel=0.002)
    box((0, -r - 0.001, 0.33), (0.03, 0.004, 0.05), "Glass", bevel=0.002)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        c, s_ = math.cos(a), math.sin(a)
        rod((c * 0.084, s_ * 0.084, z0 + 0.01), (c * 0.084, s_ * 0.084, z1 - 0.01), 0.005, "Steel", seg=8)
        for z in (z0 + 0.03, z1 - 0.03):
            torus((c * 0.092, s_ * 0.092, z), 0.012, 0.004, "DarkMetal", rot=(math.pi / 2, 0, a + math.pi / 2), seg=16)
    torus((0, 0, z1 + 0.05), 0.016, 0.004, "Steel", rot=(math.pi / 2, 0, 0), seg=16)
    top = Vector((0.05, 0, 0.84))
    for foot in ((-0.3, -0.06, 0.04), (-0.3, 0.06, 0.04), (0.3, -0.06, 0.04), (0.3, 0.06, 0.04)):
        rod(foot, tuple(top), 0.01, "DarkMetal", seg=10)
    torus(tuple(top), 0.05, 0.008, "DarkMetal", rot=(math.pi / 2, 0, 0), seg=32)
    cyl(tuple(top), 0.012, 0.03, "Steel", rot=(math.pi / 2, 0, 0), seg=16)
    rod((0, 0, 0.84), (0, 0, z1 + 0.066), 0.0025, "Steel", seg=8)
    rod((0.1, 0, 0.84), (0.27, 0, 0.1), 0.0025, "Steel", seg=8)
    cyl((0.27, 0, 0.08), 0.03, 0.08, "Red", rot=(math.pi / 2, 0, 0), seg=24, bevel=0.003)
    box((0, -0.29, 0.07), (0.1, 0.03, 0.05), "Ink", bevel=0.004)
    text("33", (0, -0.306, 0.07), 0.04, 0.003, "Gold", rot=(math.pi / 2, 0, 0))
    return finish("e2010_chile_miners")


def star_pts(cx, y, cz, R, r):
    return [(cx + (R if i % 2 == 0 else r) * math.sin(i * math.pi / 5), y, cz + (R if i % 2 == 0 else r) * math.cos(i * math.pi / 5))
            for i in range(10)]


def gdpr():
    """2018: the GDPR. A blue padlock inside the ring of twelve gold stars."""
    cyl((0, 0, 0.02), 0.17, 0.04, "OakDark", seg=48, bevel=0.006)
    zb = 0.05
    prism([(x, 0.04, zb + 0.09 + z) for x, z in rounded_rect(0.22, 0.18, 0.03)], (0, -0.08, 0), "EUBlue", bevel=0.008)
    cyl((0, -0.041, zb + 0.1), 0.032, 0.004, "Gold", rot=(math.pi / 2, 0, 0), seg=32)
    cyl((0, -0.0435, zb + 0.105), 0.011, 0.004, "Ink", rot=(math.pi / 2, 0, 0), seg=16)
    box((0, -0.0435, zb + 0.088), (0.009, 0.004, 0.026), "Ink")
    pts = [(-0.065, 0, zb + 0.17), (-0.065, 0, zb + 0.26)]
    for i in range(1, 24):
        a = math.pi - math.pi * i / 24
        pts.append((0.065 * math.cos(a), 0, zb + 0.26 + 0.065 * math.sin(a)))
    pts += [(0.065, 0, zb + 0.26), (0.065, 0, zb + 0.17)]
    tube(pts, 0.017, "Steel")
    c = Vector((0, 0.08, 0.3))
    torus(tuple(c), 0.23, 0.003, "Gold", rot=(math.pi / 2, 0, 0), seg=96)
    for k in range(12):
        a = k * math.pi / 6
        prism(star_pts(c.x + 0.23 * math.cos(a), c.y + 0.006, c.z + 0.23 * math.sin(a), 0.032, 0.013), (0, -0.012, 0), "Gold",
              bevel=0.002)
    rod((0, 0.08, 0.04), (0, 0.08, 0.07), 0.006, "Gold")
    return finish("e2018_gdpr")


def artemis():
    """2026: Artemis II, humans return around the Moon. Orion on its free-return loop around a cratered Moon."""
    cyl((0, 0, 0.01), 0.18, 0.02, "Carbon", seg=48, bevel=0.004)
    rod((0, 0, 0.02), (0, 0, 0.2), 0.008, "Steel")
    mc = Vector((0, 0, 0.36))
    rock(tuple(mc), 0.16, "Moon", strength=0.01, noise=0.06, sub=5)
    rnd = random.Random(26)
    for k in range(16):
        n = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.6, 1))).normalized()
        q = n.to_track_quat("Z", "Y")
        if k < 4:
            sphere(tuple(mc + n * 0.147), rnd.uniform(0.045, 0.07), "MoonDark", scale=(1, 1, 0.12), rot=q.to_euler(), seg=24, rings=10)
        else:
            torus(tuple(mc + n * 0.162), rnd.uniform(0.012, 0.03), 0.004, "MoonDark", rot=q.to_euler(), seg=24)
    path = []
    for i in range(34):
        a = math.radians(-60 + i * 8.5)
        p = Vector((-0.05 + 0.27 * math.cos(a), 0.2 * math.sin(a), 0))
        p = Euler((math.radians(18), 0, math.radians(25))).to_matrix() @ p
        path.append(mc + p)
        sphere(tuple(mc + p), 0.005, "Glint" if i % 3 == 0 else "White", seg=10, rings=6)
    mark = len(PARTS)   # Orion: crew module, heat shield, service module, four wings
    cyl((0, 0, 0.03), 0.045, 0.05, "Alu", seg=32, r2=0.016, bevel=0.002)
    cyl((0, 0, 0.003), 0.047, 0.006, "Copper", seg=32)
    cyl((0, 0, -0.03), 0.04, 0.054, "White", seg=32)
    cyl((0, 0, -0.065), 0.012, 0.02, "DarkMetal", seg=16, r2=0.02)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        box((0.09 * math.cos(a), 0.09 * math.sin(a), -0.03), (0.1, 0.03, 0.003), "Solar", rot=(0, 0, a))
    orion = finish("orion", start=mark)
    end = path[-1]
    place(orion, tuple(end + Vector((0.03, -0.03, 0.03))), (math.radians(65), 0, math.radians(30)))
    return finish("e2026_artemis2", extra=[orion])


def ligo():
    """2016: we 'hear' gravitational waves. Two black holes merging, ripples spreading, the L-shaped detector."""
    yc = -0.1
    for side in (-1, 1):
        p = (side * 0.055, yc - 0.03, 0.0)
        sphere(p, 0.04, "Glass", seg=32, rings=16)
        torus(p, 0.058, 0.004, "Glint", rot=(math.radians(70), math.radians(side * 20), 0), seg=40)
    rings = [(0.14, 0.011, "Gold"), (0.22, 0.009, "Gold"), (0.3, 0.008, "Steel"), (0.38, 0.007, "Ripple"),
             (0.47, 0.006, "Ripple"), (0.57, 0.005, "Ripple"), (0.68, 0.004, "Ripple")]
    for i, (R, r, m) in enumerate(rings):
        seg = []
        for k in range(97):
            a = 2 * math.pi * k / 96
            x, z = R * math.cos(a), R * math.sin(a)
            y = yc + 0.035 * math.sin(i * 1.3 + a * 2)
            if abs(z) < 0.37 and abs(x) < 0.72:
                seg.append((x, y, z))
            elif len(seg) > 2:
                tube(seg, r, m, res=2)
                seg = []
            else:
                seg = []
        if len(seg) > 2:
            tube(seg, r, m, res=2)
    cx, cz, L = 0.4, 0.22, 0.28
    box((cx, -0.07, cz), (0.05, 0.04, 0.05), "White", bevel=0.004)
    rod((cx, -0.07, cz), (cx + L, -0.07, cz), 0.009, "Alu")
    rod((cx, -0.07, cz), (cx, -0.07, cz + L), 0.009, "Alu")
    box((cx + L, -0.07, cz), (0.03, 0.03, 0.03), "White", bevel=0.003)
    box((cx, -0.07, cz + L), (0.03, 0.03, 0.03), "White", bevel=0.003)
    rod((cx, -0.085, cz), (cx + L, -0.085, cz), 0.003, "Glint", seg=8)
    rod((cx, -0.085, cz), (cx, -0.085, cz + L), 0.003, "Glint", seg=8)
    chirp = []
    for k in range(160):
        t = k / 159
        x = -0.7 + 1.4 * t
        amp = 0.006 + 0.034 * t ** 3
        ph = 2 * math.pi * (6 * t + 18 * t ** 3)
        chirp.append((x, -0.06, -0.45 + amp * math.sin(ph)))
    tube(chirp, 0.005, "Glint", res=2)
    return finish("e2016_ligo")


def catmull(pts, n=8):
    out = []
    P = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = (Vector(P[j]) for j in (i - 1, i, i + 1, i + 2))
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                                    + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)))
    out.append(tuple(pts[-1]))
    return out


def helix(a, b, radius=0.045, turns=3.5, n=110):
    a, b = Vector(a), Vector(b)
    ax = (b - a).normalized()
    u = ax.cross(Vector((0, 1, 0)))
    if u.length < 1e-3:
        u = ax.cross(Vector((1, 0, 0)))
    u.normalize()
    v = ax.cross(u)
    return [tuple(a + (b - a) * (i / n) + radius * (math.cos(2 * math.pi * turns * i / n) * u + math.sin(2 * math.pi * turns * i / n) * v))
            for i in range(n + 1)]


def alphafold():
    """2020: AlphaFold predicts protein shapes. A folded chain in AlphaFold's confidence colours."""
    y = -0.15
    h1 = helix((-0.62, y, 0.26), (-0.3, y + 0.03, 0.34))
    h2 = helix((0.12, y - 0.02, -0.3), (0.5, y + 0.02, -0.08))
    h3 = helix((0.24, y - 0.03, 0.38), (0.6, y, 0.22), turns=3)
    tube(h1, 0.016, "Conf0")
    tube(h2, 0.016, "Conf1")
    tube(h3, 0.016, "Conf0")
    strands = [(-0.17, -0.3, 0.12, 1), (-0.07, 0.12, -0.3, -1), (0.03, -0.3, 0.12, 1)]
    for x, za, zb, d in strands:
        z0, z1 = min(za, zb), max(za, zb)
        body_end = zb - d * 0.05
        box((x, y, (za + body_end) / 2), (0.05, 0.01, abs(body_end - za)), "Conf1", bevel=0.002)
        prism([(x - 0.042, y + 0.005, body_end), (x + 0.042, y + 0.005, body_end), (x, y + 0.005, zb)], (0, -0.01, 0), "Conf1",
              bevel=0.002)
    loops = [
        ([(-0.7, y + 0.05, 0.05), (-0.68, y, 0.18), h1[0]], "Conf3"),
        ([h1[-1], (-0.22, y - 0.05, 0.3), (-0.2, y - 0.02, 0.2), (-0.17, y, 0.12 + 0.0)], "Conf2"),
        ([(-0.17, y, -0.3), (-0.12, y - 0.06, -0.38), (-0.07, y, -0.3)], "Conf1"),
        ([(-0.07, y, 0.12), (-0.02, y - 0.06, 0.2), (0.03, y, 0.12)], "Conf1"),
        ([(0.03, y, -0.3), (0.07, y - 0.06, -0.4), h2[0]], "Conf2"),
        ([h2[-1], (0.62, y - 0.06, 0.02), (0.68, y, 0.15), (0.64, y - 0.04, 0.3), h3[-1]], "Conf2"),
        ([h3[0], (0.14, y - 0.05, 0.42), (0.08, y + 0.02, 0.3), (0.16, y - 0.04, 0.2)], "Conf3"),
    ]
    for pts, m in loops:
        tube(catmull([tuple(p) for p in pts]), 0.007, m)
    return finish("e2020_alphafold")


BUILDERS = [smartphone, coin, falcon, goban, ingenuity, seed_vault, crispr, jwst,
            mrna, laptop_chat, dart, solar, fenix, gdpr, artemis, ligo, alphafold]
WALL = {"e2012_crispr", "e2022_jwst", "e2016_ligo", "e2020_alphafold"}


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
    only = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else None
    for build in BUILDERS:
        if only and build.__name__ not in only:
            continue
        o = build()
        export(o)
        objs.append(o)
    if PREVIEW_DIR:
        os.makedirs(PREVIEW_DIR, exist_ok=True)
        preview(objs)


main()
