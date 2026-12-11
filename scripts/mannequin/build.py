"""build.py <m|f> : assemble mannequin + vetements simules, ombrage, GLB et calques 2D.  Unites : metres, Z en haut, -Y = face."""
from prod import *
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import json
OUT = os.path.abspath('out'); os.makedirs(OUT, exist_ok=True)

def tri_bvh(*ms):
    V, F = [], []
    for m in ms: n = len(V); V += [tuple(map(float, p)) for p in m['v']]; F += [[int(i) + n for i in f] for f in m['f']]
    return BVHTree.FromPolygons(V, F)

def vnormals(v, f):
    n = np.zeros_like(v, dtype=float)
    L = np.array([len(x) for x in f])
    for k in np.unique(L):
        q = np.array([x for x in f if len(x) == k]); p = v[q]
        a = np.zeros((len(q), 3))
        for i in range(k): a += np.cross(p[:, i], p[:, (i + 1) % k])
        for i in range(k): np.add.at(n, q[:, i], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def smooth(v, f, it=3, lam=.5):
    e = np.array(sorted({(min(a, b), max(a, b)) for x in f for a, b in zip(x, list(x[1:]) + [x[0]])}))
    deg = np.bincount(e.ravel(), minlength=len(v)).astype(float)[:, None]; v = v.astype(float).copy()
    from collections import Counter
    c = Counter((min(a, b), max(a, b)) for x in f for a, b in zip(x, list(x[1:]) + [x[0]]))
    bd = np.zeros(len(v), bool)
    for (a, b), n in c.items():
        if n == 1: bd[a] = bd[b] = True
    for k in range(it * 2):
        s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); np.add.at(s, e[:, 1], v[e[:, 0]])
        d = (s / np.maximum(deg, 1) - v) * (lam if k % 2 == 0 else -lam * 1.04); d[bd] = 0; v += d
    return v

def local_smooth(m, w, it):
    """Lissage pondere (w par sommet) : efface les bourrelets de couture sans toucher aux plis."""
    v, f = m['v'].astype(float).copy(), m['f']
    e = np.array(sorted({(min(a, b), max(a, b)) for x in f for a, b in zip(x, list(x[1:]) + [x[0]])})); deg = np.bincount(e.ravel(), minlength=len(v)).astype(float)[:, None]
    for _ in range(it):
        s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); np.add.at(s, e[:, 1], v[e[:, 0]]); v += (s / np.maximum(deg, 1) - v) * w[:, None] * .6
    m['v'] = v; return m

def cut_below(m, z):
    """Ourlet net : coupe horizontale du bas du vetement, UV interpoles."""
    d = z - m['v'][:, 2]; v = list(m['v']); ev = {}; F, U = [], []; k = 0
    for f in m['f']:
        uv = m['uv'][k:k + len(f)]; k += len(f); nf, nu = [], []
        for a in range(len(f)):
            b = (a + 1) % len(f); i, j = f[a], f[b]
            if d[i] <= 0: nf.append(i); nu.append(uv[a])
            if (d[i] <= 0) != (d[j] <= 0):
                t = d[i] / (d[i] - d[j]); key = (min(i, j), max(i, j))
                if key not in ev: ev[key] = len(v); v.append(m['v'][i] * (1 - t) + m['v'][j] * t)
                nf.append(ev[key]); nu.append(uv[a] * (1 - t) + uv[b] * t)
        if len(nf) >= 3: F.append(nf); U += nu
    used = np.unique(np.concatenate([np.array(x) for x in F])); mp = -np.ones(len(v), int); mp[used] = np.arange(len(used))
    return dict(v=np.array(v)[used], f=[[int(mp[i]) for i in f] for f in F], uv=np.array(U))

def cinch(r, P, scale):
    """Bas de hoodie : bord-cote resserre sur les hanches, tissu blousant juste au-dessus."""
    v = r['v'].astype(float); z0 = v[:, 2].min(); torso = np.abs(v[:, 0]) < .27 * scale; h = (v[:, 2] - z0) / scale; b = tri_bvh(P); c = v[torso & (h < .05)].mean(0)
    k = np.clip(1 - h / .075, 0, 1); k = k * k * (3 - 2 * k); puff = np.exp(-((h - .105) / .04) ** 2) * .003 * scale
    d = v[:, :2] - c[:2]; L = np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); n = v.copy(); n[:, :2] += d / L * (puff - k * .03 * scale)[:, None]
    n[~torso] = v[~torso]; near = np.where(torso & (h < .12))[0]; n[near] = push_out(n[near], b, .007); r['v'] = n
    r = local_smooth(r, np.where(torso, np.clip((.34 - h) / .12, 0, 1) * np.clip(h / .02, .15, 1), 0), 60)
    v = r['v']; near = np.where(torso & (h < .26))[0]; v[near] = push_out(v[near], b, .008); r['v'] = v
    return local_smooth(r, np.where(torso, np.clip(1 - h / .3, 0, 1), 0), 4)

def tidy(r, kind, P, scale):
    r['v'] = smooth(r['v'], r['f'], 3)
    if kind != 'hoodie': r = cut_below(r, r['v'][:, 2].min() + (.062 if kind == 'polo' and scale == 1 else .03 if kind == 'polo' else .043) * scale)
    c, at = neckline(r); v = r['v']; th = np.arctan2(v[:, 0] - c[0], -(v[:, 1] - c[1])); r0, z0 = at(th)
    d = np.hypot(np.hypot(v[:, 0] - c[0], v[:, 1] - c[1]) - r0, v[:, 2] - z0); r = local_smooth(r, np.clip((.055 - d) / .025, 0, 1) * (d > .003), 24)
    if kind != 'hoodie': h = r['v'][:, 2] - r['v'][:, 2].min(); r = local_smooth(r, np.clip(1 - h / .05, 0, 1) * (h > 1e-5), 12)
    else: r = cinch(r, P, scale)
    return r

def neckline(m, n=128):
    """Boucle d'encolure lissee : angle 0 = face, sens +X. Renvoie centre, points(theta)."""
    L = [l for l in loops(dict(v=m['v'], f=m['f'])) if len(l) > 20]
    L = max(L, key=lambda l: m['v'][l][:, 2].mean()); p = m['v'][L]; c = p.mean(0)
    th = np.arctan2(p[:, 0] - c[0], -(p[:, 1] - c[1])); r = np.hypot(p[:, 0] - c[0], p[:, 1] - c[1])
    H = 7; A = np.c_[np.ones(len(th)), *[np.cos(k * th) for k in range(1, H)], *[np.sin(k * th) for k in range(1, H)]]
    cr = np.linalg.lstsq(A, r, rcond=None)[0]; cz = np.linalg.lstsq(A, p[:, 2], rcond=None)[0]
    def at(t):
        t = np.asarray(t); B = np.stack([np.ones_like(t), *[np.cos(k * t) for k in range(1, H)], *[np.sin(k * t) for k in range(1, H)]], -1)
        return B @ cr, B @ cz
    return c, at

def spline(P, n):
    """Catmull-Rom sur un profil (K x 2) -> n points."""
    P = np.asarray(P, float); K = len(P); Q = np.r_[[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]; t = np.linspace(0, K - 1 - 1e-9, n); i = t.astype(int); u = (t - i)[:, None]
    a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)

def grid_faces(nu, nv, closed):
    f = []
    for i in range(nu if closed else nu - 1):
        for j in range(nv - 1):
            a, b = i * nv + j, ((i + 1) % nu) * nv + j; f.append([a, b, b + 1, a + 1])
    return f

def push_out(v, bvh, gap):
    """Repousse hors du vetement les points trop proches ou a l'interieur."""
    out = v.copy()
    for _ in range(2):
        for i, p in enumerate(out):
            q, n, _, d = bvh.find_nearest(Vector(p), .09)
            if q is None: continue
            s = (Vector(p) - q).dot(n)
            if s < gap: out[i] = np.array(q) + np.array(n) * gap
    return out

def orient(m, ref):
    """Normales vers l'exterieur par rapport a un point / axe de reference."""
    n = vnormals(m['v'], m['f'])
    if (n * (m['v'] - ref)).sum() < 0: m['f'] = [list(reversed(x)) for x in m['f']]
    return m

def collar(g, k):
    c, at = neckline(g); nu, nv = 120, 16
    V = np.zeros((nu, nv, 3)); s = np.linspace(0, 1, nv)
    for i in range(nu):
        a = i / (nu - 1);
        for j in range(nv):
            gap = np.radians(5 + 15 * s[j] ** 1.5); th = gap + a * (2 * np.pi - 2 * gap)
            front = np.exp(-((min(th, 2 * np.pi - th) - gap) / .55) ** 2)
            prof = np.array([[.004, -.016], [.003, .004], [-.002, .020], [.003, .028], [.013, .022], [.022, .006], [.028, -.012 - .026 * front]]) * k
            r0, z0 = at(th); p = spline(prof, nv)[j]
            V[i, j] = [c[0] + np.sin(th) * (r0 + p[0]), c[1] - np.cos(th) * (r0 + p[0]), z0 + p[1]]
    v = V.reshape(-1, 3); b = tri_bvh(g); o = push_out(v, b, .0035); fold = np.tile(s > .45, nu); v[fold] = o[fold]
    f = grid_faces(nu, nv, False); uv = np.stack(np.meshgrid(np.linspace(0, 3, nu), s * .3, indexing='ij'), -1).reshape(-1, 2)
    return dict(v=smooth(v, f, 2), f=f, uvv=uv, c=c)

def front_patch(g, b, xs, zs, gap, edge=.0012):
    """Piece plaquee sur la face (poche, patte de boutonnage) : projection depuis l'avant."""
    nu, nv = xs.shape; V = np.zeros((nu, nv, 3))
    for i in range(nu):
        for j in range(nv):
            h = b.ray_cast(Vector((xs[i, j], -1, zs[i, j])), Vector((0, 1, 0)))
            y = h[0].y if h[0] else V[i, j - 1, 1]
            V[i, j] = [xs[i, j], y, zs[i, j]]
    for _ in range(6):
        W = V[:, :, 1].copy(); W[1:-1, 1:-1] = (V[:-2, 1:-1, 1] + V[2:, 1:-1, 1] + V[1:-1, :-2, 1] + V[1:-1, 2:, 1]) / 4; V[:, :, 1] = np.minimum(V[:, :, 1], W)
    I = np.arange(nu)[:, None] / (nu - 1); J = np.arange(nv)[None] / (nv - 1); e = np.minimum(np.minimum(I, 1 - I) * nu / 3, np.minimum(J, 1 - J) * nv / 3).clip(0, 1)
    V[:, :, 1] -= edge + (gap - edge) * np.sqrt(e)
    f = grid_faces(nu, nv, False); uv = V[:, :, [0, 2]].reshape(-1, 2) * 3
    return orient(dict(v=V.reshape(-1, 3), f=f, uvv=uv, edge=(1 - e).ravel()), np.array([0, 5, 0]))

def button(p, n, r=.0056, h=.0022):
    n = np.array(n) / np.linalg.norm(n); a = np.cross(n, [0, 0, 1]); a /= np.linalg.norm(a); b = np.cross(n, a); T = np.linspace(0, 2 * np.pi, 20, endpoint=False)
    ring = lambda R, d: [p + (a * np.cos(t) + b * np.sin(t)) * R + n * d for t in T]
    v = np.array(ring(r, 0) + ring(r, h) + ring(r * .78, h) + ring(r * .7, h * .6) + [p + n * h * .6]); f = []
    for q in range(3): f += [[q * 20 + i, q * 20 + (i + 1) % 20, (q + 1) * 20 + (i + 1) % 20, (q + 1) * 20 + i] for i in range(20)]
    f += [[60 + i, 60 + (i + 1) % 20, 80] for i in range(20)]
    return orient(dict(v=v, f=f, uvv=np.zeros((81, 2))), p - n * .01)

def tube(P, r):
    P = np.asarray(P); n = len(P); K = 8; V = []
    for i in range(n):
        t = P[min(i + 1, n - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t); a = np.cross(t, [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(t, a)
        R = r * (1.35 if i >= n - 4 else 1); V += [P[i] + (a * np.cos(x) + b * np.sin(x)) * R for x in np.linspace(0, 2 * np.pi, K, endpoint=False)]
    f = [[i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K, (i + 1) * K + j] for i in range(n - 1) for j in range(K)] + [[(n - 1) * K + j for j in range(K)]]
    V = np.array(V); m = dict(v=V, f=f, uvv=np.zeros((len(V), 2))); nr = vnormals(V, f); c = np.repeat(P, K, 0)
    if (nr * (V - c)).sum() < 0: m['f'] = [list(reversed(x)) for x in f]
    return m

def hood(g, k):
    c, at = neckline(g); nu, nv = 160, 34
    A = np.array([[.003, -.020], [.012, -.022], [.019, -.014], [.021, -.002], [.017, .010], [.010, .014], [.004, .009], [.000, -.002], [-.002, -.012]])
    B = np.array([[.004, -.016], [.026, -.055], [.036, -.125], [.062, -.140], [.080, -.085], [.079, -.020], [.060, .026], [.036, .030], [.018, .006]])
    V = np.zeros((nu, nv, 3))
    for i in range(nu):
        th = 2 * np.pi * i / nu; w = (1 - np.cos(th)) / 2; w = w ** 1.15; w = w * w * (3 - 2 * w)
        side = np.sin(th) ** 2
        P = (A * (1 - w) + B * w); P[:, 0] += .010 * side; P[4:8, 1] += .016 * side
        p = spline(P, nv) * k; r0, z0 = at(th); s = np.linspace(0, 1, nv)
        wr = (np.sin(th * 9 + s * 5) * .0016 + np.sin(th * 5 - s * 9 + 1) * .0022) * (w + side * .5) * np.sin(np.pi * s)
        R = r0 + p[:, 0] + wr; drop = -.012 * np.exp(-(min(th, 2 * np.pi - th) / .35) ** 2)
        V[i] = np.c_[c[0] + np.sin(th) * R, c[1] - np.cos(th) * R, z0 + p[:, 1] + wr + drop]
    v = V.reshape(-1, 3); b = tri_bvh(g); outer = np.tile(np.linspace(0, 1, nv) < .75, nu); o = push_out(v, b, .004); v[outer] = o[outer]
    f = grid_faces(nu, nv, True); uv = np.stack(np.meshgrid(np.linspace(0, 3, nu), np.linspace(0, 1, nv), indexing='ij'), -1).reshape(-1, 2)
    v = smooth(v, f, 4); m = dict(v=v, f=f, uvv=uv, c=c)
    n = vnormals(v, f).reshape(nu, nv, 3); cen = V.mean(1, keepdims=True)
    if (n * (v.reshape(nu, nv, 3) - cen)).sum() < 0: m['f'] = [list(reversed(x)) for x in f]
    return m

def ao(v, n, bvh, rays=56, dist=.22, strength=.9):
    rng = np.random.default_rng(3); out = np.ones(len(v))
    g = (np.arange(rays) + .5) / rays; ph = np.pi * (1 + 5 ** .5) * np.arange(rays); z = np.sqrt(1 - g); R = np.sqrt(g); D = np.c_[R * np.cos(ph), R * np.sin(ph), z]
    for i in range(len(v)):
        k = n[i]; a = np.cross(k, [0, 0, 1] if abs(k[2]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a) + 1e-9; b = np.cross(k, a); d = D[:, :1] * a + D[:, 1:2] * b + D[:, 2:] * k
        o = Vector(v[i] + k * .0025); s = 0.
        for q in d:
            h = bvh.ray_cast(o, Vector(q), dist)
            if h[0] is not None: s += 1 - (h[3] / dist) ** .7 * .6
        out[i] = 1 - strength * s / rays
    return out

def band_attr(gd, kind, r):
    """uv1 : (abscisse de cote en m, intensite du bord-cote) — cote d'encolure, poignets et bas."""
    v = r['v']; c, at = neckline(r); th = np.arctan2(v[:, 0] - c[0], -(v[:, 1] - c[1])); r0, z0 = at(th)
    d = np.hypot(np.hypot(v[:, 0] - c[0], v[:, 1] - c[1]) - r0, v[:, 2] - z0); nb = np.clip((.019 - d) / .0025, 0, 1)
    x = th * .075; band = nb
    if kind == 'hoodie':
        # bas et poignets : distance geodesique approchee au bord libre
        LL = [l for l in loops(dict(v=v, f=r['f'])) if len(l) > 20]; LL = sorted(LL, key=lambda l: -v[l][:, 2].mean())[1:]
        for l in LL:
            p = v[l]; m = p.mean(0); wide = np.ptp(p[:, 0]) > .2; kd = KDTree(len(l)); [kd.insert(q, i) for i, q in enumerate(p)]; kd.balance()
            dd = np.array([kd.find(q)[2] for q in v]); h = .052 if wide else .050; near = np.abs(v[:, 0] - m[0]) < (9 if wide else .09)
            w = np.clip((h - dd) / .003, 0, 1) * near
            a = np.arctan2(v[:, 0] - m[0], -(v[:, 1] - m[1])) * (np.ptp(p[:, 0]) / 2 * .85 if wide else .042)
            x = np.where(w > band, a, x); band = np.maximum(band, w)
    return x, band

def to_mesh(name, m, mat, col, x=None, band=None):
    """Objet Blender avec UV, uv1 et COLOR_0."""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in m['v']], [], [list(map(int, f)) for f in m['f']]); me.update()
    for p in me.polygons: p.use_smooth = True
    li = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', li)
    uv = m['uv'] if 'uv' in m else m['uvv'][li]
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    if x is not None:
        c = x[li].copy(); st = 0
        for p in me.polygons:
            i, n = p.loop_start, p.loop_total; q = c[i:i + n]
            if np.ptp(q) > .1: c[i:i + n] = np.where(q < 0, q + (q.max() - q.min()), q)
        me.uv_layers.new(name='rib').data.foreach_set('uv', np.c_[c, band[li]].astype(np.float32).ravel())
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); cc = np.ones((len(me.vertices), 4), np.float32); cc[:, :3] = col if np.ndim(col) == 2 else np.asarray(col)[:, None]; ca.data.foreach_set('color', cc.ravel())
    me.color_attributes.active_color = ca
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat); return o

def material(name, col, rough, vc=True, sheen=0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; m.use_backface_culling = False
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    nt.links.new(a.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*col, 1); nt.links.new(mx.outputs[2], b.inputs['Base Color']); return m

def decimate(o, ratio):
    md = o.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')

def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_materials='EXPORT', export_yup=True, export_tangents=False)

def garment(gd, kind, scale, P):
    r = pickle.load(open(f'sim_{kind}_{gd}.pkl', 'rb')); r = tidy(r, kind, P, scale); parts = [('fabric', r)]; trims = []
    if kind == 'polo':
        k = collar(r, scale); orient(k, np.append(k['c'][:2], k['c'][2])); parts.append(('fabric', k))
        b = tri_bvh(r); c, at = neckline(r); zt = float(at(0.)[1]) - .004; nu, nv = 13, 40
        X, Z = np.meshgrid(np.linspace(-.016, .016, nu) * scale, np.linspace(zt, zt - .135 * scale, nv), indexing='ij'); p = front_patch(r, b, X, Z, .0032); parts.append(('fabric', p))
        for t in (.16, .5, .84):
            h = b.ray_cast(Vector((0, -1, zt - .135 * scale * t)), Vector((0, 1, 0))); q = np.array(h[0]); q[1] -= .0034; trims.append(button(q, (h[1].x, min(h[1].y, -.3), h[1].z)))
    if kind == 'hoodie':
        parts.append(('fabric', hood(r, scale))); b = tri_bvh(r); zb = r['v'][:, 2].min(); nu, nv = 60, 34; u = np.linspace(-1, 1, nu); t = np.linspace(0, 1, nv)
        U, T = np.meshgrid(u, t, indexing='ij'); half = np.where(T < .32, .155, .155 - .058 * ((T - .32) / .68)); p = front_patch(r, b, U * half * scale, zb + (.064 + .185 * T) * scale, .0055); parts.append(('fabric', p))
        B2 = tri_bvh(r, parts[1][1]); c, at = neckline(r)
        for s in (-1, 1):
            z0 = float(at(0.)[1]) - .016; P = []
            for q in np.linspace(0, 1, 26):
                x = s * (.022 + .008 * np.sin(q * 2.2) + (.004 * q if s > 0 else 0)) * scale; z = z0 - (.165 + (.018 if s > 0 else 0)) * q * scale
                h = B2.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0))); P.append([x, h[0].y - .0042, z])
            P = np.array(P); P[1:-1, 1] = (P[:-2, 1] + P[1:-1, 1] + P[2:, 1]) / 3; trims.append(tube(P, .0026))
    return parts, trims

def lights(target_z):
    for loc, e, sz in (((-1.8, -3.2, target_z + 1.6), 95, 1.6), ((2.6, -2.2, target_z + .5), 34, 1.6), ((1.2, 2.8, target_z + 1.4), 70, 1.4), ((-2.2, 1.8, target_z + .6), 30, 1.2)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; o = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector((0, 0, target_z)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def mockups(gd, kind, objs_base, objs_garment, frame, fabric):
    """Calques 2D du Studio : base (mannequin), masque (vetement visible), ombres (vetement blanc eclaire)."""
    from PIL import Image
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 64; s.cycles.use_denoising = True; s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y = 1000, 1200; s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .8, .8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    x0, z1, fw, fh = frame; cz = z1 - fh / 2; lights(cz)
    for view, sg in (('front', -1), ('back', 1)):
        c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = fh; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); s.camera = o; o.location = (0, sg * 4, cz); o.rotation_euler = (np.pi / 2, 0, 0 if sg < 0 else np.pi)
        pre = os.path.join(OUT, f'{kind}-{gd}-{view}')
        for g in objs_garment: g.visible_camera = False
        s.render.filepath = os.path.abspath(f'tmp_{gd}_{kind}.png'); bpy.ops.render.render(write_still=True); Image.open(s.render.filepath).save(pre + '-base.webp', quality=88, method=6)
        for g in objs_garment: g.visible_camera = True
        for g in objs_base: g.is_holdout = True
        bpy.ops.render.render(write_still=True); im = np.array(Image.open(s.render.filepath)).astype(float)
        for g in objs_base: g.is_holdout = False
        a = im[:, :, 3]; m = np.zeros((1200, 1000, 4), np.uint8); m[:, :, :3] = 255; m[:, :, 3] = a; Image.fromarray(m).save(pre + '-mask.webp', quality=90, method=6)
        L = im[:, :, :3].mean(2); hi = np.percentile(L[a > 250], 96); L = np.clip(L / hi, 0, 1) * 250; sh = np.zeros((1200, 1000, 4), np.uint8); sh[:, :, :3] = L[:, :, None]; sh[:, :, 3] = a
        Image.fromarray(sh).save(pre + '-shadow.webp', quality=86, method=6)

if __name__ == '__main__':
    gd = sys.argv[1]; kinds = sys.argv[2].split(',') if len(sys.argv) > 2 else ['tshirt', 'polo', 'hoodie']; b = human(gd); pose(b, 1); scale = 1 if gd == 'm' else .88
    low = pickle.load(open(f'low_{gd}.pkl', 'rb')); n = 13380; bv = zup(b.skin(b.v0[:n], b.W[:n])); E = dict(v=zup(b.skin(b.eyes['v'], b.eyes['W'])), f=b.eyes['f'])
    body = dict(v=bv, f=b.faces()); P, Sh = low['pants'], low['shoes']
    top = bv[:, 2].max(); tee = pickle.load(open(f'sim_tshirt_{gd}.pkl', 'rb')); hz = tee['v'][:, 2].min(); covers = [tri_bvh(tidy(pickle.load(open(f'sim_{q}_{gd}.pkl', 'rb')), q, P, scale), P, Sh) for q in ('tshirt', 'polo', 'hoodie')]
    fh = (top - hz) / .775; z1 = top + .022 * fh; frame = (-fh * 5 / 12, z1, fh * 5 / 6, fh); print('frame', frame, flush=True)
    # corps : faces cachees sous le t-shirt, le pantalon ou les chaussures supprimees
    nb = vnormals(bv, body['f']); D = np.random.default_rng(1).normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); keepf = []
    armv = arm_w(b, b.W[:n]); waist = P['v'][:, 2].max() - .015
    for f in body['f']:
        if armv[f].mean() < .3 and bv[f][:, 2].mean() < waist: continue  # jambes et pieds : toujours sous le pantalon
        c = bv[f].mean(0); k = nb[f].mean(0); o = Vector(c + k * .001)
        for cover in covers:  # visible sous au moins un des trois vetements : on garde
            vis = sum(cover.ray_cast(o, Vector(d if d @ k > 0 else -d), .6)[0] is None for d in D)
            if vis >= 2: keepf.append(f); break
    used = np.unique(np.concatenate([np.array(f) for f in keepf])); mp = -np.ones(n, int); mp[used] = np.arange(len(used)); B = dict(v=bv[used], f=[[int(mp[i]) for i in f] for f in keepf]); print('corps', len(body['f']), '->', len(keepf), flush=True)
    all_low = tri_bvh(dict(v=B['v'], f=B['f']), P, Sh, tee, E)
    for m in (B, P, Sh, E): m['n'] = vnormals(np.asarray(m['v'], float), m['f']); m['ao'] = ao(np.asarray(m['v'], float), m['n'], all_low, 40, .25)
    for m in (B, E): m['uvv'] = np.zeros((len(m['v']), 2))
    sole = Sh['v'][:, 2].min() + .022; Sh['ao'] = np.where(Sh['v'][:, 2] < sole, Sh['ao'], Sh['ao'] * .9)
    info = dict(frame=dict(x=frame[0], top=frame[1], width=frame[2], height=frame[3]), ground=float(Sh['v'][:, 2].min()), head=float(top))
    skin, pant, shoe, fab, trim = (.045, .028, .020), (.016, .016, .018), (.62, .61, .58), (.86, .86, .86), (.75, .75, .73)
    reset(); mats = dict(skin=material('skin', skin, .46), pants=material('pants', pant, .85), shoes=material('shoes', shoe, .55), fabric=material('fabric', fab, .9), trim=material('trim', trim, .5))
    base = [to_mesh('body', B, mats['skin'], B['ao']), to_mesh('eyes', E, mats['skin'], E['ao']), to_mesh('pants', P, mats['pants'], P['ao']), to_mesh('shoes', Sh, mats['shoes'], Sh['ao'])]
    export(base, os.path.join(OUT, f'mannequin-{gd}.glb'))
    for kind in kinds:
        parts, trims = garment(gd, kind, scale, P); bvh = tri_bvh(*[p for _, p in parts], *trims, B, P); objs = []
        for i, (mt, p) in enumerate(parts):
            v = np.asarray(p['v'], float); a = ao(v, vnormals(v, p['f']), bvh)
            if 'edge' in p: a = a * (1 - .25 * np.clip(p['edge'] - .3, 0, 1))
            x, band = band_attr(gd, kind, p) if i == 0 else (np.zeros(len(v)), np.zeros(len(v)))
            objs.append(to_mesh(f'{kind}-{i}', p, mats['fabric'], a, x, band))
        for i, t in enumerate(trims): objs.append(to_mesh(f'{kind}-trim{i}', t, mats['trim'], ao(t['v'], vnormals(t['v'], t['f']), bvh, 24)))
        if len(objs[0].data.polygons) > 16000: decimate(objs[0], .62)
        export(objs, os.path.join(OUT, f'{kind}-{gd}.glb')); print('glb', kind, gd, sum(len(o.data.polygons) for o in objs), flush=True)
        mockups(gd, kind, base, objs, frame, mats['fabric'])
        for o in objs: bpy.data.objects.remove(o)
        for o in list(bpy.data.objects):
            if o.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(o)
    json.dump(info, open(os.path.join(OUT, f'{gd}.json'), 'w'), indent=1)
