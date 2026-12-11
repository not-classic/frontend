"""Simulation de tissu : le vetement tombe sur le corps pendant que les bras descendent."""
import sys, bpy, bmesh, numpy as np, os, pickle, time
from look import *
from mathutils import Vector

def zup(v): v = np.asarray(v); return np.c_[v[:, 0], -v[:, 2], v[:, 1]] * .1

TWIST = -6
def pose(b, t):
    """t : 0 = pose d'origine (bras ecartes), 1 = bras le long du corps, detendus."""
    b.M = {k: np.eye(4) for k in b.bones}
    for s, L in ((1, 'L'), (-1, 'R')):
        def aim(bone, tgt, k=1.):
            h = (b.M[bone] @ np.append(b.head(bone), 1))[:3]; e = (b.M[bone] @ np.append(b.tail(bone), 1))[:3]
            d = (e - h) / np.linalg.norm(e - h); g = np.array(tgt, float); g[0] *= s; g /= np.linalg.norm(g)
            ax = np.cross(d, g); n = np.linalg.norm(ax)
            if n > 1e-6: b.rotate(bone, ax, np.degrees(np.arctan2(n, d @ g)) * k * t)
        aim('upperarm01.' + L, (.30, -1, -.06)); aim('lowerarm01.' + L, (.17, -1, .26)); aim('wrist.' + L, (.02, -1, .20), .8)
        ax = (b.M['wrist.' + L] @ np.append(b.tail('wrist.' + L), 1))[:3] - (b.M['wrist.' + L] @ np.append(b.head('wrist.' + L), 1))[:3]
        b.rotate('wrist.' + L, ax, s * TWIST * t)
        b.rotate('upperleg01.' + L, (0, 0, 1), -s * 3.5 * t)

def mk(name, v, f, vt=None, ft=None):
    m = bpy.data.meshes.new(name); m.from_pydata(v.tolist(), [], f); m.update()
    if vt is not None and len(vt):
        uv = m.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', vt[np.concatenate([np.array(x) for x in ft])].ravel())
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    for p in m.polygons: p.use_smooth = True
    return o

def cut(g, fn):
    """Coupe nette : garde la partie ou fn(v) <= 0 ; les aretes traversees sont interpolees (position, poids, UV)."""
    d = fn(g['v'], g['W']); v, W, vt = list(g['v']), list(g['W']), list(g['vt']); ev, et = {}, {}; F, FT = [], []
    for f, ft in zip(g['f'], g['ft']):
        nf, nt = [], []
        for k in range(len(f)):
            i, j = f[k], f[(k + 1) % len(f)]; a, c = ft[k], ft[(k + 1) % len(f)]
            if d[i] <= 0: nf.append(i); nt.append(a)
            if (d[i] <= 0) != (d[j] <= 0):
                t = d[i] / (d[i] - d[j]); key = (min(i, j), max(i, j))
                if key not in ev: ev[key] = len(v); v.append(g['v'][i] * (1 - t) + g['v'][j] * t); W.append(g['W'][i] * (1 - t) + g['W'][j] * t)
                kt = (min(a, c), max(a, c), key)
                if kt not in et: et[kt] = len(vt); vt.append(g['vt'][a] * (1 - t) + g['vt'][c] * t)
                nf.append(ev[key]); nt.append(et[kt])
        if len(nf) >= 3: F.append(nf); FT.append(nt)
    h = dict(v=np.array(v), W=np.array(W), vt=np.array(vt), f=F, ft=FT)
    return keep(h, np.ones(len(v), bool))

def arm_w(b, W):
    k = [i for i, n in enumerate(b.bones) if any(n.startswith(p) for p in ('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'))]
    return W[:, k].sum(1)

def simulate(b, garment, frames=70, arms=32, dist=.006, grow=-.06, mass=.25, bend=.6, tens=12, pin=None, selfc=False, quality=8, key_n=7, air=1.5, levels=1, inflate=.006, shrink=None):
    """garment : dict(v, W, f, vt, ft) au repos (dm). Retour : objet Blender simule (m, Z en haut)."""
    reset(); s = bpy.context.scene; s.frame_end = frames
    nb = 13380
    if hasattr(b, 'cv'): cv, cW, fb = b.cv, b.cW, b.cf; b = b.b
    else: fb = b.faces(); cv, cW = b.v0[:nb], b.W[:nb]
    pose(b, 0); bo = mk('body', zup(cv), fb)
    g = garment; gr = mk('cloth', zup(g['v']), g['f'], g['vt'], g['ft'])
    for o, v0, W in ((bo, cv, cW), (gr, g['v'], g['W'])):
        o.shape_key_add(name='b')
        for k in range(1, key_n + 1):
            t = k / key_n; t = t * t * (3 - 2 * t); pose(b, t)
            kb = o.shape_key_add(name=f'k{k}'); kb.data.foreach_set('co', zup(b.skin(v0, W)).astype(np.float32).ravel())
            fr = lambda i: 4 + (arms - 4) * i / key_n
            for i, val in ((k - 1, 0), (k, 1), (k + 1, 0)):
                if i <= key_n: kb.value = val; kb.keyframe_insert('value', frame=fr(i))
        for fc in o.data.shape_keys.animation_data.action.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    c = bo.modifiers.new('col', 'COLLISION'); bo.collision.thickness_outer = dist; bo.collision.cloth_friction = 12; bo.collision.damping = .6
    if pin is not None:
        vg = gr.vertex_groups.new(name='pin')
        for i, w in enumerate(pin):
            if w > 0: vg.add([i], float(w), 'REPLACE')
    if levels:
        sd = gr.modifiers.new('sub', 'SUBSURF'); sd.levels = sd.render_levels = levels
    dp = gr.modifiers.new('infl', 'DISPLACE'); dp.strength = inflate; dp.mid_level = 0
    cl = gr.modifiers.new('cloth', 'CLOTH'); st = cl.settings
    st.quality = quality; st.mass = mass; st.air_damping = air; st.bending_model = 'ANGULAR'
    st.tension_stiffness = st.compression_stiffness = tens; st.shear_stiffness = tens * .4; st.bending_stiffness = bend
    st.tension_damping = st.compression_damping = 8; st.shear_damping = 8; st.bending_damping = .6; st.shrink_min = grow
    if shrink is not None: st.vertex_group_shrink = 'shr'; st.shrink_max = shrink[1]
    if pin is not None: st.vertex_group_mass = 'pin'; st.pin_stiffness = 1.
    cs = cl.collision_settings; cs.collision_quality = 4; cs.distance_min = dist; cs.use_self_collision = selfc; cs.self_distance_min = .004
    cl.point_cache.frame_end = frames
    t0 = time.time()
    for fr in range(1, frames + 1): s.frame_set(fr)
    dg = bpy.context.evaluated_depsgraph_get(); ev = gr.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    v = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    f = [list(p.vertices) for p in me.polygons]
    uv = np.zeros(len(me.loops) * 2, np.float32)
    if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', uv)
    print('sim', len(v), round(time.time() - t0, 1), 's', v.min(0), v.max(0), flush=True)
    pose(b, 1)
    return dict(v=v, f=f, uv=uv.reshape(-1, 2))

def keep(g, mask):
    """Garde les faces dont tous les sommets passent le masque."""
    fi = [i for i, f in enumerate(g['f']) if all(mask[j] for j in f)]
    used = np.unique(np.concatenate([g['f'][i] for i in fi])); m = -np.ones(len(g['v']), int); m[used] = np.arange(len(used))
    return dict(v=g['v'][used], W=g['W'][used], vt=g['vt'], f=[[int(m[j]) for j in g['f'][i]] for i in fi], ft=[g['ft'][i] for i in fi])

def arm_cut(b, at):
    """Coupe perpendiculaire au bras a l'abscisse `at` (1 = coude, 2 = poignet)."""
    def fn(v, W):
        p = arm_param(b, v); return np.where(arm_w(b, W) > .5, p - at, -1.)
    return fn

def arm_param(b, v):
    """Abscisse le long du bras (0 epaule, 1 coude, 2 poignet) et distance a l'axe."""
    out = np.full(len(v), -1.); 
    for L in 'LR':
        a, e, w = b.head('upperarm01.' + L), b.head('lowerarm01.' + L), b.head('wrist.' + L)
        s1 = ((v - a) @ (e - a)) / ((e - a) @ (e - a)); s2 = 1 + ((v - e) @ (w - e)) / ((w - e) @ (w - e))
        side = (v[:, 0] > 0) == (L == 'L')
        out = np.where(side, np.where(s1 < 1, s1, np.maximum(s2, 1)), out)
    return out

def preview(b, g, path, views=(0, 180), col=(.85, .85, .83), extra=(), res=(520, 700), samples=24, tgt=(0, 0, .35), ortho=1.25):
    from PIL import Image
    ims = []
    for a in views:
        reset(); pose(b, 1)
        bv = zup(b.skin(b.v0[:13380], b.W[:13380])) * 10
        mesh('b', np.c_[bv[:, 0], bv[:, 2], -bv[:, 1]], b.faces(), (.05, .035, .028), rough=.42)
        e = b.eyes; ev = zup(b.skin(e['v'], e['W'])) * 10; mesh('e', np.c_[ev[:, 0], ev[:, 2], -ev[:, 1]], e['f'], (.05, .035, .028), rough=.3)
        for k, (gg, cc) in enumerate([(g, col)] + list(extra)):
            v = gg['v'] * 10; mesh('g%d' % k, np.c_[v[:, 0], v[:, 2], -v[:, 1]], gg['f'], cc, rough=.9)
        t = np.radians(a); scene((20 * np.sin(t), -20 * np.cos(t), tgt[2] * 10 + 1.5), (tgt[0] * 10, tgt[1] * 10, tgt[2] * 10), ortho=ortho * 10, res=res, samples=samples)
        render(os.path.abspath('tmp.png')); ims.append(Image.open('tmp.png').convert('RGB').copy())
    s = Image.new('RGB', (res[0] * len(ims), res[1]))
    for k, i in enumerate(ims): s.paste(i, (k * res[0], 0))
    s.save(path)
SW = os.path.join(R, 'shirts01/clothes/toigo_fisherman_sweater/toigo_fisherman_sweater.mhclo')
PO = os.path.join(R, 'shirts01/clothes/namuhekam_male_polo_shirt/namuhekam_male_polo_shirt.mhclo')

EY = os.path.join(R, 'makehuman_system_assets/eyes/low-poly/low-poly.mhclo')
def human(g):
    b = Body(g, MALE if g == 'm' else FEMALE); b.eyes = fit(b, EY); return b
