"""Corps MakeHuman (CC0) : morphologie, squelette, ajustement des vetements .mhclo."""
import json, os, numpy as np
from math import radians
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'mh'))

def load_obj(p):
    v, vt, f, ft, groups, g = [], [], [], [], {}, 'x'
    for l in open(p, encoding='utf-8', errors='ignore'):
        s = l.split()
        if not s: continue
        if s[0] == 'v': v.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt': vt.append([float(x) for x in s[1:3]])
        elif s[0] in ('g',): g = s[1] if len(s) > 1 else 'x'
        elif s[0] == 'f':
            idx = [t.split('/') for t in s[1:]]
            groups.setdefault(g, []).append(len(f))
            f.append([int(t[0]) - 1 for t in idx])
            ft.append([int(t[1]) - 1 if len(t) > 1 and t[1] else 0 for t in idx])
    return np.array(v), np.array(vt), f, ft, groups

def target(name):
    out = {}
    for l in open(os.path.join(R, 't', name + '.target')):
        s = l.split()
        if len(s) == 4 and s[0] != '#': out[int(s[0])] = [float(x) for x in s[1:]]
    return np.array(list(out), int), np.array(list(out.values()), float).reshape(-1, 3)

class Body:
    def __init__(self, g, mix):
        self.v, self.vt, self.f, self.ft, self.groups = load_obj(os.path.join(R, 'base.obj'))
        self.g = g
        for n, w in mix.items():
            i, d = target(n); self.v[i] += d * w
        w = json.load(open(os.path.join(R, 'weights.mhw')))['weights']
        self.bones = list(w)
        self.W = np.zeros((len(self.v), len(w)), np.float32)
        for k, b in enumerate(self.bones):
            a = np.array(w[b])
            if len(a): self.W[a[:, 0].astype(int), k] = a[:, 1]
        sk = json.load(open(os.path.join(R, 'default.mhskel')))
        self.sk = sk
        self.joint = lambda n: self.v0[np.array(sk['joints'][n])].mean(0)
        self.v0 = self.v.copy()
        self.M = {b: np.eye(4) for b in self.bones}
    def head(self, b): return self.joint(self.sk['bones'][b]['head'])
    def tail(self, b): return self.joint(self.sk['bones'][b]['tail'])
    def descend(self, b):
        out = [b]
        for k, d in self.sk['bones'].items():
            if d['parent'] == b: out += self.descend(k)
        return out
    def rotate(self, bone, axis, deg):
        """Rotation autour de la tete (courante) de l'os, propagee aux enfants."""
        h = (self.M[bone] @ np.append(self.head(bone), 1))[:3]
        a = np.array(axis, float); a /= np.linalg.norm(a); t = radians(deg)
        K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
        Rm = np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
        T = np.eye(4); T[:3, :3] = Rm; T[:3, 3] = h - Rm @ h
        for b in self.descend(bone): self.M[b] = T @ self.M[b]
    def skin(self, v, W):
        Ms = np.stack([self.M[b] for b in self.bones])
        s = W.sum(1, keepdims=True); s[s == 0] = 1; W = W / s
        B = np.einsum('vb,bij->vij', W, Ms)
        zero = W.sum(1) == 0
        B[zero] = np.eye(4)
        return np.einsum('vij,vj->vi', B, np.c_[v, np.ones(len(v))])[:, :3]
    def faces(self, group='body'):
        return [self.f[i] for i in self.groups[group]]

def fit(body, path):
    """Vetement ajuste a la morphologie (repos) + poids de skinning interpoles."""
    d = os.path.dirname(path); rows, sc, dele, mode = [], {}, [], ''
    obj = None
    for l in open(path, encoding='utf-8', errors='ignore'):
        s = l.split()
        if not s or s[0] == '#': continue
        if s[0] == 'obj_file': obj = s[1]
        elif s[0] in ('x_scale', 'y_scale', 'z_scale'): sc['xyz'.index(s[0][0])] = (int(s[1]), int(s[2]), float(s[3]))
        elif s[0] == 'verts': mode = 'v'
        elif s[0] == 'delete_verts': mode = 'd'
        elif mode == 'v' and (s[0].lstrip('-').isdigit()): rows.append(s)
        elif mode == 'd':
            t = l.replace('-', ' - ').split(); i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == '-': dele += range(int(t[i]), int(t[i + 2]) + 1); i += 3
                else: dele.append(int(t[i])); i += 1
    V = body.v0; S = np.ones(3)
    for a, (i, j, dist) in sc.items(): S[a] = abs(V[i][a] - V[j][a]) / dist
    out, W = [], []
    for r in rows:
        if len(r) == 1: i = int(r[0]); out.append(V[i]); W.append(body.W[i])
        else:
            ix = [int(x) for x in r[:3]]; w = np.array([float(x) for x in r[3:6]]); o = np.array([float(x) for x in r[6:9]]) if len(r) >= 9 else np.zeros(3)
            out.append((V[ix] * w[:, None]).sum(0) + o * S); W.append((body.W[ix] * w[:, None]).sum(0))
    v, vt, f, ft, gr = load_obj(os.path.join(d, obj))
    return dict(v=np.array(out), W=np.clip(np.array(W), 0, None), vt=vt, f=f, ft=ft, dele=dele, n=len(v))

MALE = {'african-male-young': 1, 'universal-male-young-averagemuscle-averageweight': .6, 'universal-male-young-maxmuscle-averageweight': .4, 'proportions_male-young-averagemuscle-averageweight-idealproportions': .6}
FEMALE = {'african-female-young': 1, 'universal-female-young-averagemuscle-averageweight': .8, 'universal-female-young-averagemuscle-minweight': .2, 'proportions_female-young-averagemuscle-averageweight-idealproportions': .6}
