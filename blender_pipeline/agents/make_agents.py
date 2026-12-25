"""產生十三位特務的 WorldModel（n.glb）與 ViewModel（n_fp.glb）。執行：python tools/blender/make_agents.py [特務編號...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import agents as A, weapons as WP, motion as MO
from human import ORDER, PARENT
from mathutils import Matrix, Quaternion
C = np.array([[1, 0, 0], [0, 0, -1.], [0, 1, 0]]); FPS = 30
def q_of(M): return Matrix(M.tolist()).to_quaternion()
def m_of(q): return np.array(q.to_matrix())
def slerp(a, b, t): return m_of(q_of(a).slerp(q_of(b), t))
EASE = {"io": lambda u: u * u * (3 - 2 * u), "out": lambda u: 1 - (1 - u) ** 2.6, "in": lambda u: u ** 1.9, "lin": lambda u: u}
class Rig:
    """自有正向／反向運動學；D＝相對靜止姿勢的世界旋轉"""
    def __init__(s, h, wp, info, fp, extra):
        s.h, s.fp = h, fp; s.par = dict(PARENT); s.pos = {b: np.array(h.head[b]) for b in ORDER}; s.order = list(ORDER)
        for q, sg in (("r", 1), ("l", -1)):
            a = unit(s.pos["index_01_" + q] - s.pos["pinky_01_" + q]); wr = s.pos["hand_" + q]; k = (s.pos["index_01_" + q] + s.pos["pinky_01_" + q] + s.pos["middle_01_" + q]) / 3; f = unit(k - wr); fr = frame(a, f); n = fr[:, 0] * sg
            setattr(s, "g" + q, (fr, wr * .13 + k * .87 + n * (.024 + (info["r"] if q == "r" else .017)), n))
        s.W0, s.w0, _ = s.gr; s.par["weapon"] = "hand_r"; s.pos["weapon"] = s.w0; s.order.append("weapon")
        for b, (p, q) in info["bones"].items(): s.par[b] = p; s.pos[b] = s.W0 @ np.array(q) + s.w0; s.order.append(b)
        for b, p, q in extra: s.par[b] = p; s.pos[b] = np.array(q); s.order.append(b)
        s.info = info; s.eye = np.array((0, h.j["joint-l-eye"][1], h.j["joint-l-eye"][2] - .01))
        s.leg = {q: (np.linalg.norm(s.pos["calf_" + q] - s.pos["thigh_" + q]), np.linalg.norm(s.pos["foot_" + q] - s.pos["calf_" + q])) for q in "lr"}
    def solve(s, L, T):
        """L：局部旋轉（父座標系內的世界軸增量），T：局部位移 → 世界 D, P"""
        D, P = {}, {}
        for b in s.order:
            p = s.par[b]
            if p is None: D[b] = L.get(b, np.eye(3)); P[b] = s.pos[b] + T.get(b, 0)
            else: D[b] = D[p] @ L.get(b, np.eye(3)); P[b] = P[p] + D[p] @ (s.pos[b] - s.pos[p] + T.get(b, 0))
        return D, P
    def ik(s, up, lo, en, D, P, tgt, pole, Dend, L, twist=.5):
        """兩骨 IK，鉸鏈軸由極向量決定，手腕扭轉分攤到前臂"""
        S = P[up]; a, b = np.linalg.norm(s.pos[lo] - s.pos[up]), np.linalg.norm(s.pos[en] - s.pos[lo]); v = tgt - S; d = np.linalg.norm(v); m = (a + b) * .992
        if d > m: v *= m / d; d = m
        d = max(d, abs(a - b) + .02); e = unit(v); x = (a * a - b * b + d * d) / (2 * d); y = math.sqrt(max(0, a * a - x * x)); pl = np.asarray(pole, float); pl = unit(pl - e * (pl @ e)); K_ = S + e * x + pl * y; E = S + e * d
        def fr(p, q, r): u = unit(q - p); hinge = np.cross(q - p, r - q); hinge = np.cross(u, pl) * -1 if np.linalg.norm(hinge) < 1e-5 else unit(hinge); return u, unit(hinge - u * (hinge @ u))
        def basis(u, h_): return np.column_stack([u, h_, np.cross(u, h_)])
        r1, rh = fr(s.pos[up], s.pos[lo], s.pos[en]); r2 = unit(s.pos[en] - s.pos[lo]); rh2 = unit(rh - r2 * (rh @ r2)); hw = unit(np.cross(K_ - S, E - K_))
        # 靜止鉸鏈方向需與目標同側
        Du = basis(unit(K_ - S), hw) @ basis(r1, rh).T; Dl = basis(unit(E - K_), hw) @ basis(r2, rh2).T
        if Dend is not None and twist:
            rel = Dl.T @ Dend; q = q_of(rel); ax = r2; w = np.array((q.x, q.y, q.z)) @ ax; an = 2 * math.atan2(w, q.w); an = (an + math.pi) % math.tau - math.pi; Dl = Dl @ rot(ax, math.degrees(an) * twist)
        L[up] = D[s.par[up]].T @ Du; L[lo] = Du.T @ Dl; L[en] = Dl.T @ (Dend if Dend is not None else Dl)
        return E
    def view(s, v): return np.array((-v[0], v[1], v[2]))
    def hand_world(s, q, pos, fr): return fr, pos
def curl(rig, q, c, L):
    """手指彎曲：繞握把軸往掌心捲"""
    fr, _, n = getattr(rig, "g" + q); a = fr[:, 1]; f = fr[:, 2]; sg = 1 if (rot(a, 20) @ f) @ n > 0 else -1
    for k, nm in enumerate(("index", "middle", "ring", "pinky")):
        for j, g in enumerate((62, 82, 48)): L[f"{nm}_0{j + 1}_{q}"] = rot(a, sg * g * c * (1 + .04 * k)) @ (rot(n, (1.5 - k) * -3 * sg * (1 - c)) if j == 0 else np.eye(3))
    t = unit(rig.pos["thumb_03_" + q] - rig.pos["thumb_02_" + q]); ax = unit(np.cross(t, n)); L["thumb_01_" + q] = rot(ax, 26 * c) @ rot(f, sg * 24 * c); L["thumb_02_" + q] = rot(ax, 34 * c); L["thumb_03_" + q] = rot(ax, 38 * c)
class Clip:
    def __init__(s, rig, keys):
        s.r = rig; s.k = []; R = L = None; b = (0,) * 5; x = {}
        for k in keys: R, L, b = k["R"] or R, k["L"] or L, k["b"] or b; x = {**x, **k["x"]}; s.k.append((k["t"], R, L, b, dict(x), k["e"]))
        s.len = s.k[-1][0]
    def right(s, R): r = s.r; return r.view(R[0]), frame(r.view(R[1]), r.view(R[2]))
    def left(s, L, wp, wf):
        r = s.r
        if L == "W": g = r.info["grip2"]; return wp + wf @ np.array(g[0]), wf @ frame(g[1], g[2]), .95
        _, p, f, n, c = L; f, n = unit(r.view(f)), r.view(n); n = unit(n - f * (n @ f)); return r.view(p), np.column_stack([np.cross(np.cross(n, f), f), np.cross(n, f), f]), c
    def at(s, t):
        k = s.k; i = 0
        while i < len(k) - 2 and t >= k[i + 1][0]: i += 1
        a, b = k[i], k[i + 1]; u = EASE[b[5]](min(1, max(0, (t - a[0]) / max(1e-6, b[0] - a[0])))); pa, fa = s.right(a[1]); pb, fb = s.right(b[1]); wp, wf = pa + (pb - pa) * u, slerp(fa, fb, u)
        A_, B_ = s.left(a[2], wp, wf), s.left(b[2], wp, wf); bd = np.array(a[3]) + (np.array(b[3]) - a[3]) * u; x = {q: a[4].get(q, 0) + (b[4].get(q, 0) - a[4].get(q, 0)) * u for q in b[4]}
        return wp, wf, A_[0] + (B_[0] - A_[0]) * u, slerp(A_[1], B_[1], u), A_[2] + (B_[2] - A_[2]) * u, bd, x
GRIPC = [.93, .93, .86, .86, .93, .93, .9, .95, .93, .93, .95, .9, .92]; AMMO = (2, 3, 12)
def arms_pose(rig, idx, s, D, P, L, T, org, Rch):
    """依關鍵影格解出雙臂。org／Rch：雙眼原點與胸腔旋轉（世界）。"""
    wp, wf, lp, lf, lc, bd, x = s; 
    for q, p, f in (("r", wp, wf), ("l", lp, lf)):
        f0, g0, n = getattr(rig, "g" + q); De = Rch @ f @ f0.T; gp = org + Rch @ p; wrist = gp - De @ (g0 - rig.pos["hand_" + q]); sg = 1 if q == "l" else -1
        rig.ik("upperarm_" + q, "lowerarm_" + q, "hand_" + q, D, P, wrist, Rch @ np.array((sg * .55, -1, -.25)), De, L)
    curl(rig, "r", GRIPC[idx], L); curl(rig, "l", lc, L); W0 = rig.W0
    if "w_slide" in rig.pos: T["w_slide"] = W0 @ np.array((0, 0, x.get("slide", 0)))
    for b, sg in (("w_limb_l", 1), ("w_limb_r", -1)):
        if b in rig.pos: L[b] = W0 @ rot((0, 1, 0), sg * x.get("limb", 0)) @ W0.T
    if "w_spin" in rig.pos: L["w_spin"] = W0 @ rot((1, 0, 0), x.get("spin", 0)) @ W0.T
    if idx in AMMO and "w_ammo" in rig.pos: T["__ammo"] = max(.001, x.get("ammo", 1)); T["w_ammo"] = T.get("w_slide", 0) * (idx == 2) + 0.
def upper(rig, idx, s, L, T, base_yaw=0.):
    """第三人稱軀幹：扭轉與前傾分配到三節脊椎，頭部反向維持視線"""
    tw, ln, sd, drop, step = s[5]; tw = -tw
    for b, k in (("spine_01", .25), ("spine_02", .35), ("spine_03", .4)): L[b] = L.get(b, np.eye(3)) @ rot((0, 1, 0), -tw * k * .9) @ rot((1, 0, 0), ln * k * .9) @ rot((0, 0, 1), sd * k)
    D, P = rig.solve(L, T); L["neck_01"] = rot((0, 1, 0), 0); hd = D["spine_03"].T @ rot((1, 0, 0), 2); q = q_of(np.eye(3)).slerp(q_of(hd), .88); L["neck_01"] = m_of(q_of(np.eye(3)).slerp(q, .45)); L["head"] = L["neck_01"].T @ m_of(q)
    D, P = rig.solve(L, T); off = rig.eye - rig.pos["spine_03"]; arms_pose(rig, idx, s, D, P, L, T, P["spine_03"] + D["spine_03"] @ off, D["spine_03"] @ rot((1, 0, 0), -4))
def legs(rig, L, T, hip, yaw, feet, pitch=0., roll=0.):
    """feet[q]＝(踝部位置, 腳掌俯仰, 腳尖偏航)；hip＝骨盆位移"""
    T["Root"] = np.zeros(3); T["pelvis"] = np.array(hip, float); L["pelvis"] = rot((0, 1, 0), yaw) @ rot((1, 0, 0), pitch) @ rot((0, 0, 1), roll); D, P = rig.solve(L, T)
    for q, sg in (("l", 1), ("r", -1)):
        p, pt, yw = feet[q]; Df = rot((0, 1, 0), yw) @ rot((1, 0, 0), pt); rig.ik("thigh_" + q, "calf_" + q, "foot_" + q, D, P, np.array(p, float), rot((0, 1, 0), yw * .8 + yaw * .4) @ np.array((sg * .12, .1, 1)), Df, L, 0); L["ball_" + q] = rot((1, 0, 0), -max(0, pt) * .75)
    return
def stand(rig, bd, sway=0.):
    a = rig.pos["foot_l"][1]; x = rig.pos["thigh_l"][0] * 1.15; dr, st = bd[3], bd[4]; return (0, -.045 - dr, st * .42 - .01), {"l": ((x + .05, a, .16 + st * .95), 0, 12), "r": ((-x - .05, a + min(.08, abs(st) * .12), -.17 + st * .12), min(35, abs(st) * 42), -26)}
def gait(rig, kind, ph):
    """跑步循環：觸地相速度恆定（與模擬移速一致，不滑步），擺盪相抬腿收腿"""
    dirs = {"F": (0, 1), "B": (0, -1), "L": (1, 0), "R": (-1, 0)}[kind]; d = np.array((dirs[0], 0, dirs[1])); fwd = kind == "F"; amp = {"F": .5, "B": .36, "L": .4, "R": .4}[kind] * rig.h.tall / 1.8; st = {"F": .3, "B": .36, "L": .36, "R": .36}[kind]; an = rig.pos["foot_l"][1]; hx = rig.pos["thigh_l"][0]; feet = {}
    yaw = {"F": 0, "B": 0, "L": 38, "R": -38}[kind]
    for q, sg, o in (("l", 1, 0.), ("r", -1, .5)):
        p = (ph + o) % 1.; base = np.array((sg * hx * (.55 if fwd else .9), an, 0.)); 
        if p < st: u = p / st; s_ = amp * (1 - 2 * u); y = 0; pt = (-14 + 14 * min(1, u * 4) + 38 * max(0, (u - .6) / .4)) * (1 if fwd else .4)
        else:
            u = (p - st) / (1 - st); e = u * u * (3 - 2 * u); s_ = -amp + 2 * amp * e; lift = math.sin(math.pi * u ** .8); y = (.34 if fwd else .16) * lift; pt = ((38 + 34 * math.sin(math.pi * min(1, u * 1.6))) * (1 - e) - 16 * e) if fwd else 18 * (1 - e) - 8 * e
        z = np.array((0, 0, 0.)); 
        if dirs[0]: z[2] = sg * dirs[0] * .1 + (-.09 if (sg == dirs[0]) else .09) * math.sin(math.pi * max(0, (p - st) / (1 - st)))
        feet[q] = (base + d * s_ + (0, y, 0) + z, pt, yaw * .75 + sg * 5)
    w = math.tau * ph; bob = .034 * math.cos(2 * w - 2 * math.tau * st * .5 + math.pi); return (.014 * math.sin(w) if fwd else 0, -.075 + bob, .0), yaw * .55 + (9 * math.cos(w) if fwd else 4 * math.sin(w)), feet
DUR = {"Run_F": .58, "Run_B": .54, "Strafe_L": .52, "Strafe_R": .52}
def tp_pose(rig, idx, name, t, cl, idle):
    L, T = {}, {}; w = 0
    if name in DUR:
        ph = t / DUR[name]; k = name[-1]; hip, yaw, feet = gait(rig, k, ph); w = math.tau * ph; ln = {"F": 13, "B": -5, "L": 4, "R": 4}[k]; sd = {"L": -7, "R": 7}.get(k, 0); legs(rig, L, T, hip, yaw, feet, ln * .35, sd * .5 + 2.5 * math.sin(w))
        s = list(idle.at(0)); s[5] = np.array((-(yaw * -1.) * 1. - (13 * math.cos(w) if k == "F" else 6 * math.sin(w)), ln * .9, sd, 0, 0)); b = np.array((.022 * math.sin(w), .018 * math.sin(2 * w), .03 * math.sin(w))); s[0] = s[0] + b; s[2] = s[2] + b * (1 if idx in (2, 3, 6, 8, 11) else (-1.6, 1, -2.4)); upper(rig, idx, s, L, T)
    elif name in ("Jump_Start", "Jump_Air", "Land"):
        a = rig.pos["foot_l"][1]; x = rig.pos["thigh_l"][0]; s = list(idle.at(0))
        if name == "Jump_Start": u = min(1, t / .16); hip = (0, -.17 * math.sin(math.pi * u) - .02, 0); f = {"l": ((x, a + .1 * u, .12), 20 * u, 6), "r": ((-x, a + .02 * u, -.16), 45 * u, -10)}; ln = 14 * (1 - u)
        elif name == "Jump_Air": g = math.sin(t / .8 * math.tau); hip = (0, 0, 0); f = {"l": ((x, a + .36 + .02 * g, .2), 22, 6), "r": ((-x, a + .14 - .02 * g, -.24), 52, -8)}; ln = 6 + 2 * g; s[0] = s[0] + (0, .03 + .01 * g, 0); s[2] = s[2] + (0, .03 - .01 * g, 0)
        else: u = min(1, t / .34); e = math.sin(math.pi * min(1, u * 1.15) ** .55) if u < .87 else 0; hip = (0, -.045 - .26 * e, -.02); f = stand(rig, (0,) * 5)[1]; ln = 24 * e; s[0] = s[0] + (0, -.08 * e, 0); s[2] = s[2] + (0, -.08 * e, 0)
        s[5] = np.array((0, ln, 0, 0, 0)); legs(rig, L, T, hip, 0, f, ln * .3); upper(rig, idx, s, L, T)
    elif name == "Death":
        u = min(1, t / 1.05); e = u * u * (3 - 2 * u); kn = min(1, u * 2.4); a = rig.pos["foot_l"][1]; x = rig.pos["thigh_l"][0]; s = list(idle.at(0)); py = rig.pos["pelvis"][1]
        hip = (.05 * e, -(py - .15) * (e ** 1.25), -.42 * e); f = {"l": ((x + .1 * e, a + .02, .2 + .34 * e), -28 * e, 24 * e), "r": ((-x - .08 * e, a + .02, -.1 + .42 * e), -20 * e, -30 * e)}; legs(rig, L, T, hip, 14 * e, f, -78 * e ** 1.3, 5 * e)
        s[5] = np.array((18 * math.sin(math.pi * u), 26 * math.sin(math.pi * kn) - 6 * e, 0, 0, 0)); s[0] = s[0] + np.array((-.24, -.12, -.16)) * e; s[2] = s[2] + np.array((.3, -.1, -.14)) * e; s[4] = s[4] * (1 - .5 * e); upper(rig, idx, s, L, T); L["head"] = rot((0, 1, 0), 28 * e) @ L["head"]
    else:
        s = list(cl.at(t)); hip, f = stand(rig, s[5]); legs(rig, L, T, hip, -s[5][0] * -.25, f, s[5][1] * .25); upper(rig, idx, s, L, T)
    for tag in ("a", "b"):
        for j in range(1, 4):
            b = f"cape_{tag}{j}"
            if b in rig.pos: v = {"Run_F": 34, "Run_B": -4, "Jump_Air": 26, "Dodge": 40, "Death": 0}.get(name, 5 if name not in ("Strafe_L", "Strafe_R") else 12); L[b] = rot((1, 0, 0), (v * (1. if j == 1 else .25)) + (4 + v * .16) * math.sin((w or t / max(.3, cl.len if cl else 1) * math.tau) * (2 if name == "Run_F" else 1) - j * 1.1 + (tag == "b") * .7)) @ rot((0, 0, 1), {"Strafe_L": -9, "Strafe_R": 9}.get(name, 0) * (j == 1))
    if "w_drone" in rig.pos: a = (w or t / max(.4, cl.len if cl else 1) * math.tau); T["w_drone"] = np.array((0, .03 * math.sin(a), 0)); L["w_drone"] = rot((0, 0, 1), 120 * (t / (DUR.get(name) or (cl.len if cl else 1)))) if name in ("Idle",) or name.startswith("Ult") else rot((0, 0, 1), 6 * math.sin(a))
    return L, T
def fp_pose(rig, idx, name, t, cl):
    L, T = {}, {}; s = list(cl.at(t)); a0 = s[0]; s[0] = np.array((a0[0] * .84, a0[1] * .8 + .012, a0[2] + .13)); s[2] = s[0] + (s[2] - a0) if cl.k[0][2] == "W" and np.allclose(s[2], a0 + s[1] @ np.array(rig.info["grip2"][0]), atol=.03) else np.array((s[2][0] * .84, s[2][1] * .8 + .012, s[2][2] + .13)); T["spine_03"] = np.array((0, .0, .1)); L["spine_03"] = rot((0, 1, 0), s[5][0] * .12); D, P = rig.solve(L, T); arms_pose(rig, idx, s, D, P, L, T, rig.eye, np.eye(3)); return L, T
def chain_sim(rig, frames, n, loop):
    """流星錘鏈條：以 Verlet 模擬每節受力，烘焙成骨骼旋轉"""
    B_ = [f"w_chain{i + 1}" for i in range(n)] + ["w_ball"]; rest = [rig.pos[b] for b in B_]; tip = rest[-1] + rig.W0 @ np.array((0, .15, 0)); rest = rest + [tip]; seg = [np.linalg.norm(rest[i + 1] - rest[i]) for i in range(len(rest) - 1)]; X = O = None; out = []
    seqs = (frames * 3 if loop else [frames[0]] * 40 + frames)
    prev = None
    for (L, T) in seqs:
        D, P = rig.solve(L, T); a = P["w_chain1"]; ax = D["weapon"] @ rig.W0[:, 1]
        if X is None: X = np.array([a + (0, -sum(seg[:i]), 0) for i in range(len(rest))]); O = X.copy(); prev = a
        for k in range(10):
            an = prev + (a - prev) * (k + 1) / 10; V = (X - O) * .985; O = X.copy(); X = X + V + np.array((0, -9.8, 0)) * (1 / 300) ** 2 * 2.2
            for _ in range(14):
                X[0] = an
                for i in range(len(seg)):
                    d = X[i + 1] - X[i]; l = np.linalg.norm(d) or 1e-6; c = d * (1 - seg[i] / l); m = (0, 1) if i == 0 else (.7, .3) if i == len(seg) - 1 else (.5, .5); X[i] += c * m[0]; X[i + 1] -= c * m[1]
                if rig.fp:
                    for i in range(2, len(X)): l = np.linalg.norm(X[i]) or 1; X[i] = X[i] / l * max(l, .62); X[i][2] = max(X[i][2], .4)
                # 錘頭不得穿過握柄
                for i in range(2, len(X)):
                    v = X[i] - an; h = v @ -ax
                    if h > 0: r = v + ax * h; l = np.linalg.norm(r); g = .15 if i >= len(X) - 2 else .04; X[i] += (r / l if l > 1e-4 else np.array((1., 0, 0))) * max(0, g - l)
        prev = a; out.append(X.copy())
    out = out[-len(frames):]
    for (L, T), X_ in zip(frames, out):
        D, P = rig.solve(L, T); Dp = D["weapon"]
        for i, b in enumerate(B_):
            r = unit(rest[i + 1] - rest[i]); v = unit(X_[i + 1] - X_[i]); cur = Dp @ r; q = Vector(cur).rotation_difference(Vector(v)); Dn = m_of(q) @ Dp; L[b] = Dp.T @ Dn; Dp = Dn
def bake(arm, rig, name, frames):
    act = bpy.data.actions.new(name); arm.animation_data_create(); arm.animation_data.action = act; Rm = {b: np.array(arm.data.bones[b].matrix_local.to_3x3()) for b in rig.order}; last = {}; still = {}
    data = {}
    for f, (L, T) in enumerate(frames):
        for b in rig.order:
            R = Rm[b]; q = q_of(R.T @ C @ L.get(b, np.eye(3)) @ C.T @ R)
            if b in last and q.dot(last[b]) < 0: q.negate()
            last[b] = q; data.setdefault(b, []).append((tuple(q), tuple(R.T @ C @ np.asarray(T[b])) if b in T and np.ndim(T[b]) else (0, 0, 0), T.get("__ammo", 1) if b == "w_ammo" else 1))
    for b, r in data.items():
        pb = arm.pose.bones[b]; pb.rotation_mode = "QUATERNION"; r = np.array([(*a, *p, s, s, s) for a, p, s in r])
        for col, prop, off in (((0, 4), "rotation_quaternion", 0), ((4, 7), "location", 4), ((7, 10), "scale", 7)):
            v = r[:, col[0]:col[1]]
            if prop != "rotation_quaternion" and b not in ("pelvis", "w_slide", "w_ammo", "w_drone"): continue
            keep = [0, len(v) - 1] if np.abs(v - v[0]).max() < 1e-4 else range(len(v))
            for f in keep: setattr(pb, prop, v[f]); pb.keyframe_insert(prop, frame=f)
    for fc in fcurves(act):
        for k in fc.keyframe_points: k.interpolation = "LINEAR"
    tr = arm.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); tr.mute = True; arm.animation_data.action = None
    for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
def fcurves(act):
    if hasattr(act, "fcurves"): return list(act.fcurves)
    return [c for l in act.layers for s in l.strips for b in s.channelbags for c in b.fcurves]
def armature(rig, name, tail):
    d = bpy.data.armatures.new(name); o = bpy.data.objects.new(name, d); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode="EDIT")
    for b in rig.order: e = d.edit_bones.new(b); e.head = B(*rig.pos[b]); t = tail.get(b); e.tail = B(*t) if t is not None and np.linalg.norm(np.array(t) - rig.pos[b]) > .01 else e.head + Vector((0, 0, .06))
    for b in rig.order:
        if rig.par[b]: d.edit_bones[b].parent = d.edit_bones[rig.par[b]]
    bpy.ops.object.mode_set(mode="OBJECT"); return o
def socket(arm, name, bone, pos):
    e = bpy.data.objects.new(name, None); e.empty_display_size = .05; bpy.context.collection.objects.link(e); e.parent = arm; e.parent_type = "BONE"; e.parent_bone = bone; bpy.context.view_layer.update(); pb = arm.pose.bones[bone]; M = pb.matrix @ Matrix.Translation((0, pb.bone.length, 0)); e.matrix_parent_inverse = Matrix.Identity(4); e.matrix_basis = M.inverted() @ Matrix.Translation(B(*pos))
def textures(sp):
    n = 256; y, x = np.mgrid[0:n, 0:n] / n; r = np.random.default_rng(1); f = np.fft.fft2(r.standard_normal((n, n))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))); k[0, 0] = 1; nz = np.real(np.fft.ifft2(f / k ** 1.6)); nz = (nz - nz.mean()) / nz.std()
    nm = lambda h, s: (lambda a: a / np.linalg.norm(a, axis=2, keepdims=True) * .5 + .5)(np.dstack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s, np.ones_like(h)])); weave = np.sin(x * math.tau * 24) * np.sign(np.sin(y * math.tau * 12)) + np.sin(y * math.tau * 24) * .6; g = lambda a: np.dstack([a] * 3); orm = lambda ro, me: np.dstack([np.ones_like(ro), np.clip(ro, .08, 1), np.full_like(ro, me)])
    return [material("Suit", tex=image("suit_a", g(np.clip(.86 + weave * .05 + nz * .02, 0, 1))), nrm=image("suit_n", nm(weave * .3, .7), False), orm=image("suit_o", orm(.82 + nz * .04, 0.), False)),
        material("Plate", tex=image("plate_a", g(np.clip(.93 + nz * .025, 0, 1))), nrm=image("plate_n", nm(nz * .12, .5), False), orm=image("plate_o", orm(.46 + nz * .07, .12), False)), material("Metal", tex=image("metal_a", g(np.clip(.92 + nz * .03, 0, 1))), nrm=image("metal_n", nm(nz * .1, .5), False), orm=image("metal_o", orm(.32 + nz * .06, .82), False)),
        material("Glow", (.02, .02, .02), .4, 0, srgb(sp["glow"]), 4., double=True), material("Cloth", tex=image("cloth_a", g(np.clip(.9 + weave * .03 + nz * .03, 0, 1))), nrm=image("cloth_n", nm(weave * .25 + nz * .2, 1.), False), orm=image("cloth_o", orm(.88 + nz * .03, 0.), False), double=True), material("Dark", (1, 1, 1), .7, .1)]
def make(i, fp):
    reset(); bpy.context.scene.render.fps = FPS; sp = A.SPEC[i]; h = A.human(i); wsk, info = WP.MAKE[i](sp["glow"]); k = Skin(not fp); extra = []
    if not fp:
        bk = h.fc[np.isin(h.bone, ("spine_03",)) & (h.fn[:, 2] < -.5), 2].min(); ny = h.head["neck_01"][1]
        if i in (0, 11):
            for tag, x in (("a", .06), ("b", -.06)): extra += [(f"cape_{tag}{j + 1}", "spine_03" if j == 0 else f"cape_{tag}{j}", (x, ny - .01 - .27 * j, bk - .05)) for j in range(3)]
        if i in (5, 9): cy = h.head["spine_03"][1]; extra = [("w_drone", "spine_03", (0, cy + .34, bk - .2))]
    rig = Rig(h, wsk, info, fp, extra); A.arms(k, h, i, True) if fp else A.body(k, h, i); k.merge(wsk, rig.W0, rig.w0)
    if not fp and i == 5: pass
    if fp:
        for b in rig.pos: rig.pos[b] = rig.pos[b] - rig.eye
        k.v = [np.asarray(v) - rig.eye for v in k.v]; rig.w0 = rig.w0 - rig.eye; rig.gr = (rig.gr[0], rig.gr[1] - rig.eye, rig.gr[2]); rig.gl = (rig.gl[0], rig.gl[1] - rig.eye, rig.gl[2]); tail = {b: np.array(h.tail[b]) - rig.eye for b in ORDER}; rig.eye = np.zeros(3)
        used = {b for w in k.w for b in w} | {"Root"}; 
        for b in list(used):
            while rig.par.get(b): b = rig.par[b]; used.add(b)
        rig.order = [b for b in rig.order if b in used]
    else: tail = dict(h.tail)
    arm = armature(rig, "FP_Armature" if fp else "Armature", tail); mats = textures(sp); ob = build(k, "FP_Mesh" if fp else "Body", mats, arm); P = lambda q: rig.W0 @ np.array(q) + rig.w0; tb = info.get("tipbone", "weapon"); pre = "FP_" if fp else ""
    socket(arm, pre + "Weapon_Base", "weapon", P(info["base"])); socket(arm, pre + "Weapon_Tip", tb, P(info["tip"])); socket(arm, "FP_Muzzle" if fp else "Muzzle_Socket", tb if i == 1 else "weapon", P(info["muzzle"]))
    if fp:
        for q, n in (("l", "FP_LeftHand_VFX"), ("r", "FP_RightHand_VFX")): g = getattr(rig, "g" + q); socket(arm, n, "hand_" + q, g[1] + g[2] * .03)
    else: socket(arm, "VFX_Chest", "spine_03", (0, h.head["spine_03"][1] + .17, .2)); socket(arm, "VFX_Root", "Root", (0, .02, 0))
    cl = {n: Clip(rig, q) for n, q in MO.clips(i).items()}; names = [n for n in cl] if fp else [n for n in cl if n != "Sprint"] + list(DUR) + ["Jump_Start", "Jump_Air", "Land", "Death"]
    for n in names:
        ln = DUR.get(n) or {"Jump_Start": .17, "Jump_Air": .8, "Land": .36, "Death": 1.2}.get(n) or cl[n].len; nf = max(2, round(ln * FPS)); fr = [(fp_pose(rig, i, n, f / nf * ln, cl[n]) if fp else tp_pose(rig, i, n, f / nf * ln, cl.get(n), cl["Idle"])) for f in range(nf + 1)]
        if i == 1: chain_sim(rig, fr, 5, n in DUR or n in ("Idle", "Jump_Air", "Sprint"))
        bake(arm, rig, n, fr)
    print(sp["name"], "FP" if fp else "TP", "faces", len(k.f), "bones", len(rig.order), "clips", len(names))
    export(os.path.join(RAW, f"{i}{'_fp' if fp else ''}.glb"), export_animation_mode="NLA_TRACKS", export_force_sampling=False, export_frame_range=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_def_bones=False, export_optimize_animation_size=True, export_skins=True, export_morph=False)
    if "--blend" in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(RAW, f"{i}{'_fp' if fp else ''}.blend"))
if __name__ == "__main__":
    for i in [int(a) for a in sys.argv[1:] if a.isdigit()] or range(13):
        for fp in (False, True): make(i, fp)
