import sys, bpy, numpy as np, os
from mh import *
def mesh(name, v, f, col, smooth=True, rough=.7):
    m = bpy.data.meshes.new(name); m.from_pydata([(x, -z, y) for x, y, z in v], [], f); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    for p in m.polygons: p.use_smooth = smooth
    mt = bpy.data.materials.new(name); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    m.materials.append(mt); return o
def scene(cam, target, ortho=None, res=(600, 800), samples=24):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = res
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(co); s.camera = co
    from mathutils import Vector
    co.location = cam; co.rotation_euler = (Vector(target) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler()
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    else: c.lens = 60
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .62, .6, 1)
    for loc, e, sz in (((-25, -30, 30), 9000, 15), ((30, -15, 15), 3000, 15), ((10, 30, 25), 5000, 10)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; lo = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(lo)
        lo.location = loc; lo.rotation_euler = (Vector((0, 0, 3)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
def render(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
