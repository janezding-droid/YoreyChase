"""MakeHuman hm08 底模（CC0）載入、體型混合、關節與權重。座標：x＝角色左側、y 上、z 前（公尺）。
環境變數 MPFB_DATA 指向 mpfb2/src/mpfb/data（git clone https://github.com/makehumancommunity/mpfb2）。"""
import gzip, json, os
import numpy as np
DATA = os.environ.get("MPFB_DATA", "mpfb2/src/mpfb/data")
def _obj():
    v, vt, f, ft, joints, g = [], [], [], [], {}, ""
    for l in open(DATA + "/3dobjs/base.obj"):
        p = l.split()
        if not p: continue
        if p[0] == "v": v.append(list(map(float, p[1:4])))
        elif p[0] == "vt": vt.append(list(map(float, p[1:3])))
        elif p[0] == "g": g = p[1]
        elif p[0] == "f":
            q = [a.split("/") for a in p[1:]]; i = [int(a[0]) - 1 for a in q]
            if g == "body": f.append(i); ft.append([int(a[1]) - 1 for a in q])
            elif g.startswith("joint-"): joints.setdefault(g, set()).update(i)
    return np.array(v), np.array(vt), f, ft, {k: sorted(s) for k, s in joints.items()}
V0, VT, FACES, FT, JOINTS = _obj()
RIG = json.load(open(DATA + "/rigs/standard/rig.game_engine.json"))
WEI = json.load(open(DATA + "/rigs/standard/weights.game_engine.json"))["weights"]
ORDER = []
def _walk(p):
    for b, d in RIG.items():
        if (d["parent"] or None) == p: ORDER.append(b); _walk(b)
_walk(None)
PARENT = {b: RIG[b]["parent"] or None for b in ORDER}
NB = sum(1 for _ in ORDER)
def target(path, w, v):
    if abs(w) < 1e-4: return
    with gzip.open(DATA + "/targets/" + path + ".target.gz", "rt") as fh:
        for l in fh:
            p = l.split()
            if len(p) == 4 and p[0][0] != "#": v[int(p[0])] += w * np.array([float(q) for q in p[1:]])
class Human:
    def __init__(s, sex="male", muscle=1., weight=0., height=0., extra=(), tall=1.8):
        v = V0.copy(); m = "maxmuscle" if muscle > 0 else "minmuscle"; a = abs(muscle)
        w = "maxweight" if weight > 0 else "minweight"; b = abs(weight)
        for eth in ("caucasian", "asian"): target(f"macrodetails/{eth}-{sex}-young", .5, v)
        for mm, ma in ((m, a), ("averagemuscle", 1 - a)):
            for ww, wa in ((w, b), ("averageweight", 1 - b)):
                target(f"macrodetails/universal-{sex}-young-{mm}-{ww}", ma * wa, v)
                target(f"macrodetails/proportions/{sex}-young-{mm}-{ww}-idealproportions", ma * wa * .8, v)
        for p, k in extra: target(p, k, v)
        used = sorted({i for f in FACES for i in f}); lo, hi = v[used, 1].min(), v[used, 1].max()
        v = (v - [0, lo, 0]) * (tall / (hi - lo)); s.v = v; s.tall = tall
        s.j = {k: v[i].mean(0) for k, i in JOINTS.items()}
        s.head, s.tail = {}, {}
        for b in ORDER:
            for end, st in (("head", s.head), ("tail", s.tail)):
                d = RIG[b][end]
                if d["strategy"] == "CUBE": st[b] = s.j[d["cube_name"]]
                elif d["strategy"] == "MEAN": st[b] = v[d["vertex_indices"]].mean(0)
                elif d["strategy"] == "VERTEX": st[b] = v[d["vertex_index"]]
                else: raise Exception(d["strategy"])
        s.w = np.zeros((len(v), len(ORDER)))
        for k, l in WEI.items():
            if k in ORDER:
                for i, x in l: s.w[i, ORDER.index(k)] = x
        t = s.w.sum(1); s.w[t > 0] /= t[t > 0, None]
        s.dom = s.w.argmax(1); s.n = s.normals(v)
        hd = np.array([s.head[b] for b in ORDER]); tl = np.array([s.tail[b] for b in ORDER]); ax = tl - hd; L = (ax ** 2).sum(1)
        s.t = ((v - hd[s.dom]) * ax[s.dom]).sum(1) / np.maximum(L[s.dom], 1e-9)
        s.fc = np.array([v[f].mean(0) for f in FACES]); s.fd = np.array([np.bincount(s.dom[f]).argmax() for f in FACES]); s.ft = np.array([s.t[f].mean() for f in FACES]); s.fn = np.array([s.n[f].mean(0) for f in FACES])
        s.bone = np.array(ORDER)[s.fd]
    @staticmethod
    def normals(v, faces=FACES):
        n = np.zeros_like(v); f = np.array(faces); a = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]])
        for k in range(4): np.add.at(n, f[:, k], a)
        l = np.linalg.norm(n, axis=1); n[l > 0] /= l[l > 0, None]; return n
if __name__ == "__main__":
    h = Human(); 
    for b in sorted(set(h.bone)): print(b, (h.bone == b).sum(), h.head[b].round(3), h.tail[b].round(3))
