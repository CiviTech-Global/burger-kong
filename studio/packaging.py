# Renders the packaging. blender -b -P studio/packaging.py -- [samples] [width]
import bpy, math, os, sys
from mathutils import Vector, noise
A = os.path.abspath('studio/.cache/art'); args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
samples, width = int(args[0]) if args else 48, int(args[1]) if len(args) > 1 else 900
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    S.cycles.device = 'GPU'
except Exception as e: print('CPU', e)

def mat(name, image=None, color=(1, 1, 1, 1), rough=.5, coat=0, bump=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .25; b.inputs['Base Color'].default_value = color
    if image:
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{A}/{image}.png'); l.new(t.outputs[0], b.inputs['Base Color'])
    if bump:
        x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = 420; x.inputs['Detail'].default_value = 6
        u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .002
        l.new(x.outputs[0], u.inputs['Height']); l.new(u.outputs[0], b.inputs['Normal'])
    return m
def build(name, v, f, uv, material, thick=0):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); L = me.uv_layers.new()
    for p in me.polygons:
        p.use_smooth = True
        for li in p.loop_indices: L.data[li].uv = uv[me.loops[li].vertex_index]
    me.materials.append(material); o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    if thick: m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick; m.offset = 0
    return o
def grid(name, corners, nu, nv, material, warp=None, thick=0):
    a, b, c, d = map(Vector, corners); v, f, uv = [], [], []        # a b along the bottom, d c along the top
    for j in range(nv + 1):
        for i in range(nu + 1):
            s, t = i / nu, j / nv; q = (a.lerp(b, s)).lerp(d.lerp(c, s), t); v.append(warp(q, s, t) if warp else q); uv.append((s, t))
    for j in range(nv):
        for i in range(nu): k = j * (nu + 1) + i; f.append((k, k + 1, k + nu + 2, k + nu + 1))
    return build(name, v, f, uv, material, thick)
def join(objs, loc, rot):
    e = bpy.data.objects.new('group', None); S.collection.objects.link(e); e.location = loc; e.rotation_euler = (0, 0, rot)
    for o in objs: o.parent = e

# Bag: walls that bow and crease, with a pinked top edge
W, D, H = 1.2, .7, 1.7; paper = dict(rough=.62, bump=.12); front, side = mat('front', 'bag-front', **paper), mat('side', 'bag-side', **paper)
def crumple(seed, normal, teeth, inward=0):
    n = Vector(normal)
    def go(q, s, t):
        edge = min(s, 1 - s) * 2; k = noise.noise(q * 2.6 + Vector((seed * 9, 0, 0))) * .05 + noise.noise(q * 7 + Vector((seed * 5, 3, 0))) * .016
        r = q + n * (k * min(1, edge * 2.2) * (.35 + .65 * t) - inward * edge * t)
        if t > .999 and int(s * teeth) % 2: r.z += .02
        return r
    return go
bag = [grid('f', [(-W/2, -D/2, 0), (W/2, -D/2, 0), (W/2, -D/2, H), (-W/2, -D/2, H)], 120, 150, front, crumple(1, (0, -1, 0), 60), .006), grid('b', [(W/2, D/2, 0), (-W/2, D/2, 0), (-W/2, D/2, H), (W/2, D/2, H)], 120, 150, front, crumple(2, (0, 1, 0), 60), .006),
       grid('r', [(W/2, -D/2, 0), (W/2, D/2, 0), (W/2, D/2, H), (W/2, -D/2, H)], 72, 150, side, crumple(3, (1, 0, 0), 36, .13), .006), grid('l', [(-W/2, D/2, 0), (-W/2, -D/2, 0), (-W/2, -D/2, H), (-W/2, D/2, H)], 72, 150, side, crumple(4, (-1, 0, 0), 36, .13), .006)]
join(bag, (-.62, .45, 0), math.radians(24))
# Box: a clamshell, two tapered halves
def half(z0, z1, a, b, sides, top=None):
    P = lambda r, z: [Vector((-r, -r, z)), Vector((r, -r, z)), Vector((r, r, z)), Vector((-r, r, z))]; lo, hi = P(a, z0), P(b, z1)
    o = [grid('s', [lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]], 2, 2, sides, None, .012) for i in range(4)]
    return o + ([grid('t', hi, 2, 2, top, None, .012)] if top else [])
card = dict(rough=.42, coat=.25, bump=.06)
join(half(0, .27, .4, .5, mat('k', 'box-base', **card)) + half(.275, .56, .5, .36, mat('y', 'box-side', **card), mat('yt', 'box-top', **card)), (.62, -.55, 0), math.radians(-28))
# Cup, lid and straw
def tube(r0, r1, z0, z1, m, n=96):
    v = [(math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r, z) for r, z in ((r0, z0), (r1, z1)) for i in range(n + 1)]
    return build('cup', v, [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)], [(i / n, j) for j in range(2) for i in range(n + 1)], m, .012)
def cylinder(m, bevel=0, **k):
    bpy.ops.mesh.primitive_cylinder_add(**k); o = bpy.context.object; o.data.materials.append(m)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4
    bpy.ops.object.shade_smooth_by_angle(); return o
black, yellow = mat('lid', color=(.012, .012, .012, 1), rough=.3, coat=.3), mat('straw', color=(1, .56, .02, 1), rough=.35)
join([tube(.215, .31, 0, .98, mat('c', 'cup', **card)), cylinder(black, .012, vertices=96, radius=.33, depth=.05, location=(0, 0, .995)), cylinder(black, .015, vertices=96, radius=.27, depth=.05, location=(0, 0, 1.035)), cylinder(yellow, vertices=32, radius=.024, depth=.72, location=(.06, .02, 1.3), rotation=(math.radians(-6), math.radians(11), 0))], (.98, .5, 0), math.radians(200))
# Set: a dark counter, one warm key, a red rim
bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(mat('floor', color=(.0085, .0085, .0085, 1), rough=.24))
def light(loc, at, power, size, color, seen=True):
    d = bpy.data.lights.new('l', 'AREA'); d.energy = power; d.size = size; d.color = color; o = bpy.data.objects.new('l', d); S.collection.objects.link(o)
    o.visible_glossy = seen; o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light((-2.6, -4.2, 4.2), (0, 0, .7), 300, 2.4, (1, .93, .84)); light((4.2, -1.2, 2.2), (.4, 0, .6), 90, 1.6, (1, .82, .6), False); light((-3.4, 3.2, 2.4), (-.4, .3, 1), 170, 1.2, (1, .16, .08), False); light((3, 4, 3), (.6, .3, .8), 130, 1.4, (1, .55, .2), False)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.0085, .0085, .0085, 1)
c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); S.collection.objects.link(cam); S.camera = cam; c.lens = 62; cam.location = (.35, -6.1, 1.75)
cam.rotation_euler = (Vector((.1, 0, .74)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); c.dof.use_dof = True; c.dof.focus_distance = 6.2; c.dof.aperture_fstop = 5.6
S.cycles.samples = samples; S.cycles.use_denoising = True; S.render.resolution_x = width; S.render.resolution_y = int(width * .7); S.view_settings.view_transform = 'Standard'
S.render.filepath = os.path.abspath('studio/.cache/packaging.png'); bpy.ops.render.render(write_still=True)
