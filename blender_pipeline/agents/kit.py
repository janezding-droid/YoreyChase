"""蒙皮網格建構：貼身布料、由人體表面推出的裝甲殼、參數曲面板件、放樣與倒角。"""
import math
import numpy as np
from common import *
from human import FACES, FT, VT, ORDER, Human
SUIT, PLATE, METAL, GLOW, CLOTH, DARK = range(6)
def unit(a): a = np.asarray(a, float); return a / (np.linalg.norm(a) or 1)
def frame(y, z):
    y = unit(y); z = np.asarray(z, float); z = unit(z - y * (z @ y)); return np.column_stack([np.cross(y, z), y, z])
def rot(ax, deg):
    a = math.radians(deg); x, y, z = unit(ax); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
class Skin:
    def __init__(s, lite=False): s.v, s.w, s.f, s.uv, s.c, s.m = [], [], [], [], [], []; s.lite = lite
    def add(s, v, f, col, mat, w, uv=None, scale=2.2):
        """w：骨名、{骨: 權重}、或逐頂點清單。col：#hex、rgb、或逐面清單。"""
        v = np.asarray(v, float); o = len(s.v); s.v += list(v)
        w1 = lambda q: q if isinstance(q, dict) else {q: 1.}; s.w += [w1(q) for q in w] if isinstance(w, list) else [w1(w)] * len(v)
        col = srgb(col) if isinstance(col, str) else col
        for k, q in enumerate(f):
            p = v[list(q)]; n = np.cross(p[1] - p[0], p[2] - p[0]); a = int(np.argmax(np.abs(n)))
            s.f.append([i + o for i in q]); s.uv.append(uv[k] if uv else [(r[(a + 1) % 3] * scale, r[(a + 2) % 3] * scale) for r in p]); s.c.append(col[k] if isinstance(col, list) else col); s.m.append(mat)
    def merge(s, b, M=None, pos=(0, 0, 0), w=None):
        o = len(s.v); M = np.eye(3) if M is None else M; s.v += [M @ p + pos for p in b.v]; s.w += [w(q) if w else q for q in b.w]; s.f += [[i + o for i in f] for f in b.f]; s.uv += b.uv; s.c += b.c; s.m += b.m
        return s
    # ── 由人體表面生成
    def suit(s, h, mask, col, mat=SUIT):
        fs = [FACES[i] for i in np.flatnonzero(mask)]; ids = sorted({i for f in fs for i in f}); mp = {i: k for k, i in enumerate(ids)}
        w = [{ORDER[b]: h.w[i, b] for b in np.flatnonzero(h.w[i] > .01)} for i in ids]
        s.add(h.v[ids], [[mp[i] for i in f] for f in fs], col, mat, w, [[tuple(VT[t] * 44) for t in FT[i]] for i in np.flatnonzero(mask)])
    def shell(s, h, mask, thick, col, mat=PLATE, trim=None, smooth=4, off=.005, bone=None, trimmat=None):
        idx = np.flatnonzero(mask)
        if not len(idx): return
        # 只保留主要連通區塊，剔除選面產生的零碎小片
        own = {}; par = list(range(len(idx)))
        def root(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for a, i in enumerate(idx):
            for q in FACES[i]:
                if q in own: par[root(a)] = root(own[q])
                else: own[q] = a
        rt = np.array([root(a) for a in range(len(idx))]); u_, c_ = np.unique(rt, return_counts=True); idx = idx[np.isin(rt, u_[c_ >= c_.max() * .4])]
        fs = [FACES[i] for i in idx]; ids = sorted({i for f in fs for i in f}); mp = {i: k for k, i in enumerate(ids)}; F = np.array([[mp[i] for i in f] for f in fs]); V = h.v[ids]
        ed = {}
        for f in F:
            for a, b in zip(f, np.roll(f, -1)): ed[(a, b)] = 1
        bd = [(a, b) for a, b in ed if (b, a) not in ed]; isb = np.zeros(len(V), bool); isb[[i for e in bd for i in e]] = True
        nb = [set() for _ in V]
        for a, b in ed:
            if isb[a] and isb[b] and (a, b) not in bd and (b, a) not in bd: continue
            if not isb[a] or isb[b]: nb[a].add(b)
            if not isb[b] or isb[a]: nb[b].add(a)
        P = V.copy()
        for _ in range(smooth): P = np.array([P[i] * .5 + P[list(n)].mean(0) * .5 if n else P[i] for i, n in enumerate(nb)])
        bn = {}
        for a, b in bd: bn.setdefault(a, []).append(b); bn.setdefault(b, []).append(a)
        for _ in range(10 if smooth > 2 else 2): Q = P.copy(); Q[list(bn)] = [P[i] * .5 + P[j].mean(0) * .5 for i, j in bn.items()]; P = Q
        N = Human.normals(P, F); P = P + N * (np.maximum(0, ((V - P) * N).sum(1)) + off)[:, None]; N = Human.normals(P, F)
        inner = np.where(isb, .35, 1.)[:, None]; T = P + N * thick * inner; W = [{bone: 1.}] * len(V) if bone else [{ORDER[b]: h.w[i, b] for b in np.flatnonzero(h.w[i] > .01)} for i in ids]
        s.add(T, F.tolist(), col, trimmat if trimmat is not None else mat, W)
        if trim:
            nx, done = dict(bd), set()
            for st in list(nx):
                if st in done: continue
                loop, q = [], st
                while q not in done and q in nx: done.add(q); loop.append(q); q = nx[q]
                if len(loop) < 5: continue
                if s.lite and len(loop) > 12: loop = loop[::2]
                m, k = len(loop), 3 if s.lite else 5; r = .0032 + thick * .13; R = []; C = T[loop]; t = np.roll(C, -1, 0) - np.roll(C, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; nn = N[loop]; sd = np.cross(t, nn)
                R = np.array([[C[i] + r * (nn[i] * math.cos(a) + sd[i] * math.sin(a)) for a in np.linspace(0, math.tau, k, False)] for i in range(m)]).reshape(-1, 3)
                s.add(R, [[i * k + j, i * k + (j + 1) % k, ((i + 1) % m) * k + (j + 1) % k, ((i + 1) % m) * k + j] for i in range(m) for j in range(k)], trim, METAL, [W[i] for i in loop for _ in range(k)])
        B_ = P - N * .012; k = len(V); s.add(np.vstack([T, B_]), [[b, a, a + k, b + k] for a, b in bd], "#14161c", DARK, W + W)
    # ── 參數曲面
    def patch(s, S, u0, u1, v0, v1, nu, nv, thick, col, mat, w, off=0., edge=None, back=True, wrap=False, uv=False):
        """S(u,v)→點。外側朝 du×dv。生成有厚度與倒角邊的板件。"""
        us, vs = np.linspace(u0, u1, nu + 1), np.linspace(v0, v1, nv + 1); g = np.array([[S(u, v) for u in us] for v in vs], float)
        du = np.gradient(g, axis=1); dv = np.gradient(g, axis=0)
        if wrap: du[:, 0] = du[:, -1] = (g[:, 1] - g[:, -2]) / 2
        n = np.cross(du, dv); l = np.linalg.norm(n, axis=2, keepdims=True); n = n / np.maximum(l, 1e-9)
        for j in range(nv + 1):
            for i in range(nu + 1):
                if l[j, i, 0] < 1e-8: n[j, i] = unit(n[min(max(j, 1), nv - 1), i])
        t = np.full((nv + 1, nu + 1, 1), thick)
        t[0] = t[-1] = thick * .4
        if not wrap: t[:, 0] = t[:, -1] = thick * .4
        top = (g + n * (off + t)).reshape(-1, 3); bot = (g + n * off).reshape(-1, 3); K = nu + 1; f, c = [], []; col = srgb(col) if isinstance(col, str) else col; e = srgb(edge) if isinstance(edge, str) else edge or tuple(min(1, q * 1.35 + .015) for q in col)
        W = [w(u, v) for v in vs for u in us] if callable(w) else w
        for j in range(nv):
            for i in range(nu): a = j * K + i; f.append([a, a + 1, a + K + 1, a + K]); c.append(e if j in (0, nv - 1) or (not wrap and i in (0, nu - 1)) else col)
        s.add(top, f, c, mat, W)
        k = len(top); r = []
        for i in range(nu): r += [[i + 1, i, i + k, i + 1 + k], [nv * K + i, nv * K + i + 1, nv * K + i + 1 + k, nv * K + i + k]]
        if not wrap:
            for j in range(nv): r += [[j * K, (j + 1) * K, (j + 1) * K + k, j * K + k], [(j + 1) * K + nu, j * K + nu, j * K + nu + k, (j + 1) * K + nu + k]]
        if back: r += [[q + k for q in reversed(q_)] for q_ in f]
        s.add(np.vstack([top, bot]), r, tuple(q * .55 for q in col), mat, W + W if isinstance(W, list) else W)
    def loft(s, rings, col, mat, w, cap=True):
        rings = [np.asarray(r, float) for r in rings]; n = len(rings[0]); v = np.vstack(rings); f = [[i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k] for i in range(len(rings) - 1) for k in range(n)]
        if cap: f += [list(range(n))[::-1], [(len(rings) - 1) * n + k for k in range(n)]]
        W = [q for q in w for _ in range(n)] if isinstance(w, list) else w
        # 依體積正負自動統一朝外
        vol = sum(np.dot(v[q[0]], np.cross(v[q[i]], v[q[i + 1]])) for q in f for i in range(1, len(q) - 1)) if cap else 1
        if vol < 0: f = [q[::-1] for q in f]
        s.add(v, f, col, mat, W)
    def lathe(s, prof, col, mat, w, n=20, M=None, pos=(0, 0, 0), cap=True, sy=1.):
        """prof：[(半徑, 高)] 沿 Y 旋轉"""
        M = np.eye(3) if M is None else M; s.loft([[M @ np.array((r * math.cos(a), y, r * math.sin(a) * sy)) + pos for a in np.linspace(0, math.tau, n, False)] for r, y in prof], col, mat, w, cap)
    def tube(s, pts, r, col, mat, w, n=8):
        pts = [np.asarray(p, float) for p in pts]; R = []; u = None
        for i, p in enumerate(pts):
            t = unit(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]); u = unit(np.cross(t, (0, 1, 0) if abs(t[1]) < .9 else (1, 0, 0))) if u is None else unit(u - t * (u @ t)); q = np.cross(t, u); rr = r[i] if hasattr(r, "__len__") else r
            R.append([p + rr * (u * math.cos(a) + q * math.sin(a)) for a in np.linspace(0, math.tau, n, False)])
        s.loft(R, col, mat, w)
    def torus(s, R, r, col, mat, w, M=None, pos=(0, 0, 0), n=40, k=10, sq=1., a0=0., a1=math.tau):
        """位於 XY 平面的環；sq 壓扁厚度"""
        M = np.eye(3) if M is None else M; full = abs(a1 - a0 - math.tau) < 1e-6; A = np.linspace(a0, a1, n, not full)
        rings = [[M @ np.array(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * sq * math.sin(b))) + pos for b in np.linspace(0, math.tau, k, False)] for a in A]
        if full:
            v = np.array(rings).reshape(-1, 3); s.add(v, [[i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k] for i in range(n) for j in range(k)], col, mat, w)
        else: s.loft(rings, col, mat, w)
    def plate(s, outline, thick, col, mat, w, M=None, pos=(0, 0, 0), bevel=.25, edge=None):
        """二維輪廓（XY）擠出，兩面內縮形成斜邊刃口"""
        p = np.asarray(outline, float); M = np.eye(3) if M is None else M; n = len(p); area = sum(p[i][0] * p[(i + 1) % n][1] - p[(i + 1) % n][0] * p[i][1] for i in range(n)); p = p if area > 0 else p[::-1]
        d = p - np.roll(p, 1, 0); e = np.roll(p, -1, 0) - p; nn = np.array([unit((-a[1], a[0])) + unit((-b[1], b[0])) for a, b in zip(d, e)]); nn = np.array([q / max(.45, (q @ q) / 2) for q in nn]); q = p + nn * bevel * (1 if bevel < .2 else 0)
        if bevel >= .2: c = p.mean(0); q = p + (c - p) * bevel
        L = lambda a, z: np.column_stack([a, np.full(n, z)]) @ M.T + pos; v = np.vstack([L(q, thick / 2), L(p, thick * .12), L(p, -thick * .12), L(q, -thick / 2)]); f = [list(range(n)), [3 * n + i for i in range(n)][::-1]]; c = [srgb(col)] * 2; ec = srgb(edge or col)
        for r in range(3):
            for i in range(n): f.append([r * n + i, (r + 1) * n + i, (r + 1) * n + (i + 1) % n, r * n + (i + 1) % n]); c.append(ec)
        s.add(v, f, c, mat, w)
    def block(s, size, col, mat, w, M=None, pos=(0, 0, 0), b=.18):
        """倒角塊：八角剖面放樣"""
        x, y, z = np.asarray(size) / 2; M = np.eye(3) if M is None else M; c = min(x, z) * b * 1.4
        ring = lambda k, h: [M @ np.array((px * k_x, h, pz * k_z)) + pos for (px, pz) in O for k_x, k_z in [((x - k) / x, (z - k) / z)]]
        O = [(x - c, -z), (x, -z + c), (x, z - c), (x - c, z), (-x + c, z), (-x, z - c), (-x, -z + c), (-x + c, -z)]; k = min(c, y * .5); s.loft([ring(k, -y), ring(0, -y + k), ring(0, y - k), ring(k, y)], col, mat, w)
def superring(cx, cz, hw, f, b, n, e=2.3):
    """俯視超橢圓環：hw 半寬、f 前深、b 後深"""
    out = []
    for a in np.linspace(0, math.tau, n, False):
        c, s = math.cos(a), math.sin(a); out.append((cx + hw * math.copysign(abs(c) ** (2 / e), c), cz + (f if s > 0 else b) * math.copysign(abs(s) ** (2 / e), s)))
    return out
class Helm:
    """以高度剖面定義的頭盔曲面 S(θ, y)；θ＝0 正前方，正值朝角色左側。"""
    def __init__(s, h, sec, e=2.25):
        v = h.v[np.unique([i for k, f in enumerate(FACES) if h.bone[k] == "head" for i in f])]; s.y0, s.y1 = h.head["head"][1] - .075, v[:, 1].max()
        s.H = s.y1 - s.y0; s.w = np.abs(v[:, 0]).max(); s.c = (v[:, 2].max() + v[:, 2].min()) / 2 - .01; s.d = (v[:, 2].max() - v[:, 2].min()) / 2; s.sec = np.array(sec, float); s.e = e
    def __call__(s, th, t):
        k = [np.interp(t, s.sec[:, 0], s.sec[:, i]) for i in range(1, 5)]; a, b = math.sin(th), math.cos(th); r = (abs(a) ** s.e + abs(b) ** s.e) ** (-1 / s.e)
        return np.array((s.w * k[0] * a * r, s.y0 + s.H * t, s.c + s.H * k[3] + s.d * (k[1] if b > 0 else k[2]) * b * r))
def build(skin, name, mats, arm):
    """輸出為 Blender 蒙皮網格"""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(B(*p)) for p in skin.v], [], skin.f); me.update()
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array([c for u in skin.uv for c in u], np.float32).ravel())
    n = np.array([tuple(q.normal) for q in me.polygons]); V = np.array([tuple(B(*p)) for p in skin.v]); from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([tuple(p) for p in V], skin.f); D = [(math.sqrt((i + .5) / 14) * math.cos(i * 2.4), math.sqrt((i + .5) / 14) * math.sin(i * 2.4), math.sqrt(1 - (i + .5) / 14)) for i in range(14)]; ao = np.zeros(len(V)); cnt = np.zeros(len(V))
    for f, nn, m in zip(skin.f, n, skin.m):
        if m == GLOW: continue
        c = V[f].mean(0) + nn * .004; T = unit(np.cross(nn, (0, 0, 1) if abs(nn[2]) < .9 else (1, 0, 0))); U = np.cross(nn, T); h = 0
        for x, y, z in D:
            r = tree.ray_cast(Vector(c), Vector(T * x + U * y + nn * z), .22)
            if r[0] is not None: h += 1 - r[3] / .22
        ao[f] += 1 - h / 14; cnt[f] += 1
    ao = np.clip(ao / np.maximum(cnt, 1), .3 if not name.startswith("FP") else .62, 1); ao[cnt == 0] = 1
    cl = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER"); cl.data.foreach_set("color", np.array([(*(np.array(c) * (ao[i] if m != GLOW else 1)), 1) for f, c, m in zip(skin.f, skin.c, skin.m) for i in f], np.float32).ravel())
    for m in mats: me.materials.append(m)
    me.polygons.foreach_set("material_index", skin.m); me.polygons.foreach_set("use_smooth", [True] * len(skin.f)); me.set_sharp_from_angle(angle=math.radians(38))
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); gs = {}
    for i, w in enumerate(skin.w):
        for b, x in w.items():
            if b not in gs: gs[b] = ob.vertex_groups.new(name=b)
            gs[b].add([i], float(x), "REPLACE")
    ob.parent = arm; ob.modifiers.new("Armature", "ARMATURE").object = arm
    return ob
