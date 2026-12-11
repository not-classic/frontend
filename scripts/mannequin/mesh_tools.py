"""Outils de maillage : soudure des sommets, boucles de bord."""
from sim import *
from collections import Counter

def weld(g, tol=.015):
    key = {}; m = np.zeros(len(g['v']), int)
    for i, p in enumerate(np.round(g['v'] / tol).astype(int)):
        m[i] = key.setdefault(tuple(p), i)
    F, FT = [], []
    for f, ft in zip(g['f'], g['ft']):
        a = [(int(m[i]), t) for i, t in zip(f, ft)]; o = []
        for x in a:
            if not o or o[-1][0] != x[0]: o.append(x)
        if o[0][0] == o[-1][0]: o.pop()
        if len(o) >= 3: F.append([x[0] for x in o]); FT.append([x[1] for x in o])
    h = dict(g, f=F, ft=FT); return keep(h, np.ones(len(g['v']), bool))

def loops(g):
    c = Counter((min(a, b), max(a, b)) for f in g['f'] for a, b in zip(f, f[1:] + f[:1]))
    e = [k for k, n in c.items() if n == 1]; nb = {}
    for a, b in e: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    seen, out = set(), []
    for s in nb:
        if s in seen: continue
        l, cur = [s], s; seen.add(s)
        while True:
            n = [x for x in nb[cur] if x not in seen]
            if not n: break
            cur = n[0]; seen.add(cur); l.append(cur)
        out.append(l)
    return sorted(out, key=len, reverse=True)
