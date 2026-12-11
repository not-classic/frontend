"""Usage : prod.py <m|f> <tshirt|polo|hoodie> [levels]  -> sim_<kind>_<g>.pkl ; prod.py <m|f> low -> bas du corps."""
from sim import *
from mesh_tools import weld, loops

S = 'makehuman_system_assets/clothes/'
def comps(g):
    par = list(range(len(g['v'])))
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for f in g['f']:
        for j in f[1:]: par[find(j)] = find(f[0])
    lab = np.array([find(i) for i in range(len(par))]); return [np.where(lab == u)[0] for u in np.unique(lab)]

def pants(b):
    g = weld(fit(b, os.path.join(R, S + 'male_casualsuit01/male_casualsuit01.mhclo')), .004)
    top = b.head('upperleg01.L')[1] + .3
    g = cut(g, lambda v, W: np.where(arm_w(b, W) > .3, 1., v[:, 1] - top))
    c = max(comps(g), key=len); m = np.zeros(len(g['v']), bool); m[c] = True
    return keep(g, m)

def shoes(b):
    g = fit(b, os.path.join(R, S + 'shoes04/shoes04.mhclo')); top = b.head('foot.L')[1] + .1
    return cut(g, lambda v, W: v[:, 1] - top)

class Combined:
    """Corps + pantalon : sert de collision pendant la simulation."""
    def __init__(s, b, p):
        s.__dict__.update(b.__dict__); s.b = b; n = 13380
        s.v0 = b.v0; s.cv = np.r_[b.v0[:n], p['v']]; s.cW = np.r_[b.W[:n], p['W']]; s.cf = b.faces() + [[i + n for i in f] for f in p['f']]

if __name__ == '__main__':
    gd, kind = sys.argv[1:3]; lv = int(sys.argv[3]) if len(sys.argv) > 3 else 2
    b = human(gd); P = pants(b)
    if kind == 'low':
        out = {}
        pose(b, 1)
        for n, g in (('pants', P), ('shoes', shoes(b))): out[n] = dict(v=zup(b.skin(g['v'], g['W'])).astype(np.float32), f=g['f'], uv=g['vt'][np.concatenate([np.array(x) for x in g['ft']])])
        pickle.dump(out, open(f'low_{gd}.pkl', 'wb'))
        dummy = out['pants']; preview(b, dummy, f'low_{gd}.png', views=(0, 40, 180), col=(.05, .05, .055), extra=[(out['shoes'], (.75, .75, .73))], tgt=(0, 0, -.1), ortho=2.1)
        sys.exit()
    g = weld(fit(b, SW)); v = g['v']; aw = arm_w(b, g['W']); hem = v[:, 1].min()
    if kind != 'hoodie': g = cut(g, arm_cut(b, .97 if kind == 'tshirt' else .80)); v = g['v']; aw = arm_w(b, g['W'])
    L = [l for l in loops(g) if v[l][:, 1].mean() > 6.5 * (1 if gd == 'm' else .8) and len(l) > 10][0]; rim = v[L]
    from mathutils.kdtree import KDTree
    kd = KDTree(len(L)); [kd.insert(p, i) for i, p in enumerate(rim)]; kd.balance()
    dn = np.array([kd.find(p)[2] for p in v]); pin = np.clip((.42 - dn) / .2, 0, 1)
    args = dict(frames=80, levels=lv, pin=pin)
    if kind == 'tshirt': args.update(grow=-.09, bend=.12, tens=10, mass=.22)
    if kind == 'polo': args.update(grow=-.055, bend=.2, tens=12, mass=.24)
    if kind == 'hoodie':
        p = arm_param(b, v)
        band = np.where(aw > .5, np.clip((p - (p[aw > .5].max() - .2)) / .05, 0, 1), np.clip((hem + .5 - v[:, 1]) / .12, 0, 1))
        pin = np.maximum(pin, np.where(aw > .5, np.clip((p - (p[aw > .5].max() - .12)) / .05, 0, 1), 0))
        args.update(pin=pin, grow=-.16, shrink=(band, .03), bend=1.4, tens=14, mass=.4)
    r = simulate(Combined(b, P), g, **args)
    pickle.dump(r, open(f'sim_{kind}_{gd}.pkl', 'wb'))
    pose(b, 1); Q = dict(v=zup(b.skin(P['v'], P['W'])), f=P['f'])
    preview(b, r, f'sim_{kind}_{gd}.png', views=(0, 40, 180), extra=[(Q, (.05, .05, .055))])
