"""特務共用骨幹與前六位的外觀；第七位起的外觀在 roster.py。"""
from kit import *
SPEC = [
    dict(name="右鋭", sex="female", muscle=.55, weight=-.35, tall=1.74, glow="#ff2f4d", main="#d9d5d2", accent="#b3262f", suit="#3a3139", trim="#e8b9a8"),
    dict(name="鑫鎧", sex="male", muscle=1., weight=.75, tall=1.98, glow="#ffb62e", main="#c9973d", accent="#ece3cf", suit="#46403b", trim="#fff0c4"),
    dict(name="衛亭", sex="male", muscle=.45, weight=-.2, tall=1.8, glow="#35d3ff", main="#9fb6c1", accent="#24708c", suit="#2f3a45", trim="#e3f3f9"),
    dict(name="城礫", sex="male", muscle=1., weight=1., tall=1.86, glow="#ff7a1f", main="#b8652d", accent="#5a554f", suit="#3c3733", trim="#f0b27a"),
    dict(name="釋弘", sex="male", muscle=.2, weight=-.5, tall=1.92, glow="#a46bff", main="#5d4a86", accent="#c9a75f", suit="#332d42", trim="#d9c6ff"),
    dict(name="雨槐", sex="female", muscle=.2, weight=-.2, tall=1.68, glow="#2ff0b8", main="#e6ebe4", accent="#3f9d83", suit="#3b4a4c", trim="#ffffff"),
]
HEAD = [
    [(0, .62, .72, .5, -.02), (.12, .8, .98, .72, 0), (.3, .98, 1.12, .95, 0), (.5, 1.07, 1.1, 1.1, 0), (.7, 1.02, 1.02, 1.14, 0), (.87, .78, .78, 1.02, 0), (.97, .45, .45, .68, 0), (1.03, .04, .04, .1, -.05)],
    [(0, .92, 1.02, .8, 0), (.15, 1.1, 1.18, 1.02, 0), (.35, 1.2, 1.22, 1.14, 0), (.6, 1.24, 1.2, 1.2, 0), (.8, 1.16, 1.1, 1.14, 0), (.95, .92, .86, .94, 0), (1.05, .5, .46, .5, 0), (1.09, .04, .04, .04, 0)],
    [(0, .7, .86, .6, 0), (.14, .9, 1.02, .85, 0), (.35, 1.02, 1.08, 1.02, 0), (.6, 1.1, 1.08, 1.1, 0), (.8, 1.04, 1., 1.06, 0), (.93, .8, .76, .84, 0), (1.03, .4, .38, .42, 0), (1.06, .04, .04, .04, 0)],
    [(0, 1.05, 1.1, .92, 0), (.15, 1.24, 1.26, 1.12, 0), (.4, 1.34, 1.3, 1.22, 0), (.65, 1.32, 1.24, 1.24, 0), (.85, 1.14, 1.04, 1.08, 0), (.98, .8, .72, .76, 0), (1.06, .4, .36, .4, 0), (1.09, .04, .04, .04, 0)],
    [(0, .6, .74, .5, 0), (.12, .8, .95, .78, 0), (.3, .98, 1.08, 1.02, 0), (.55, 1.1, 1.08, 1.16, 0), (.8, 1.02, 1., 1.14, 0), (.98, .74, .74, .92, 0), (1.12, .4, .42, .6, -.02), (1.24, .04, .04, .12, -.05)],
    [(0, .66, .8, .56, 0), (.14, .88, 1., .84, 0), (.35, 1.05, 1.1, 1.05, 0), (.6, 1.14, 1.12, 1.16, 0), (.8, 1.06, 1.02, 1.1, 0), (.95, .8, .76, .86, 0), (1.05, .4, .38, .46, 0), (1.08, .04, .04, .04, 0)],
]
BIG = (1, 3, 6)
def human(i):
    s = SPEC[i]; ex = [("hands/l-hand-scale-incr", .5), ("hands/r-hand-scale-incr", .5), ("hands/l-hand-fingers-diameter-incr", .7), ("hands/r-hand-fingers-diameter-incr", .7)]
    return Human(s["sex"], s["muscle"], s["weight"], extra=ex, tall=s["tall"])
def arms(k, h, i, fp=False):
    """雙臂：布料、上臂甲、護臂、手背甲。FP 與 TP 共用，FP 使用較高密度的細節。"""
    s = SPEC[i]; b, t, n = h.bone, h.ft, h.fn
    arm = [f"{p}_{q}" for q in "lr" for p in ("upperarm", "lowerarm", "hand", "clavicle")]; fin = np.array([x[:5] in ("index", "middl", "ring_", "pinky", "thumb") for x in b])
    k.suit(h, np.isin(b, arm[:3] + arm[4:7]) | fin, tuple(min(1, c * 2.6 + .03) for c in srgb(s["suit"]))) if fp else None
    thick = [.008, .017, .01, .02, .008, .009, .018, .008, .012, .009, .008, .011, .011][i]
    for q in "lr":
        sg = 1 if q == "l" else -1; L, U, H = b == "lowerarm_" + q, b == "upperarm_" + q, b == "hand_" + q
        hd, tl = h.head["lowerarm_" + q], h.tail["lowerarm_" + q]; ax = unit(tl - hd); up = unit(np.cross(ax, np.cross((0, 1, .25), ax))); face = n @ up
        k.shell(h, L & (t > .3) & (t < .9), thick, s["main"], trim=s["accent"], smooth=5)
        k.shell(h, L & (t > .38) & (t < .8) & (face > .25), thick * 1.1 + .006, s["accent"], trim=s["trim"], smooth=6, off=thick + .003)
        k.shell(h, L & (t > .84), .007, s["accent"], METAL, smooth=9, off=.008); k.shell(h, U & (t > .5) & (t < .84), thick * .7, s["main"], trim=s["accent"], smooth=5)
        k.shell(h, H & (t < 2.2) & (n @ up > .15), .007, s["main"], trim=s["trim"], smooth=6 if fp else 4, bone="hand_" + q)
        for f in ("index", "middle", "ring", "pinky"): (None if fp else k.shell(h, (b == f"{f}_01_{q}") & (n @ up > .25), .0045, s["main"], smooth=1))
        # 護臂能量條與肘節
        M = frame(ax, up); rad = np.abs((h.fc[L & (t > .5) & (t < .7)] - hd) @ up).max(); 
        for o in ((-.012, 0, .012) if i % 2 else (0,)): k.block((.007, .085, .008), (1, 1, 1), GLOW, "lowerarm_" + q, M, hd + ax * .15 + up * (rad + thick * 2 + .013) + M[:, 0] * o)
        if i in BIG:
            for a in (.36, .86): c = hd + (tl - hd) * a; r = np.median(np.linalg.norm(np.cross(h.fc[L & (abs(t - a) < .06)] - hd, ax), axis=1)); k.torus(r + thick + .008, .011, s["trim"] if i != 3 else "#3d3a37", METAL, "lowerarm_" + q, np.column_stack([M[:, 0], M[:, 2], -ax]), c, 26, 6)
        if i == 0: k.plate([(-.012, .02), (.014, -.02), (.05, .13), (.012, .17), (-.01, .12)], .009, s["accent"], PLATE, "lowerarm_" + q, np.column_stack([up, -ax, -np.cross(up, ax)]), hd + ax * .1 + up * (rad + .008), bevel=.004, edge=s["trim"])
        if i == 2: k.block((.045, .1, .022), "#242c35", METAL, "lowerarm_" + q, M, hd + ax * .13 + up * (rad + .024) + M[:, 0] * .0); k.block((.03, .06, .004), (1, 1, 1), GLOW, "lowerarm_" + q, M, hd + ax * .13 + up * (rad + .037))
        if i == 4: k.patch(lambda u, v, hd=hd, ax=ax, M=M, rad=rad: hd + ax * (.1 + .17 * v) + (M[:, 0] * math.sin(u) + M[:, 2] * math.cos(u)) * (rad * 1.05 + .012 + .05 * v ** 2), 0, math.tau, 0, 1, 20, 5, .004, s["main"], CLOTH, "lowerarm_" + q, edge=s["accent"], wrap=True)
        if i == 5: k.torus(.062, .006, (1, 1, 1), GLOW, "lowerarm_" + q, np.column_stack([M[:, 0], M[:, 2], -ax]), hd + ax * .21, 26, 6)
def body(k, h, i):
    s = SPEC[i]; b, t, n, c = h.bone, h.ft, h.fn, h.fc; main, acc, trim, suit = s["main"], s["accent"], s["trim"], s["suit"]; J, T = h.head, h.tail; big = i in BIG; th = [.012, .026, .014, .03, .01, .012, .027, .011, .018, .013, .01, .016, .015][i]
    skip = ("head", "foot_l", "foot_r", "ball_l", "ball_r"); k.suit(h, ~np.isin(b, skip), suit); arms(k, h, i)
    sp = np.isin(b, ("spine_03", "clavicle_l", "clavicle_r")); y = c[:, 1]; cy = J["spine_03"][1]; ny = J["neck_01"][1]
    k.shell(h, sp & (y > cy + .02) & (y < ny + .005), th, main, trim=acc, smooth=8, bone="spine_03")
    k.shell(h, sp & (y > cy + .09) & (y < ny - .05) & (n[:, 2] > .35) & (abs(c[:, 0]) < .13), th * .8 + .006, acc, trim=trim, smooth=8, off=th + .004, bone="spine_03")
    k.shell(h, np.isin(b, ("spine_01", "spine_02")) & (abs(n[:, 0]) < .75), .008, "#282a30" if not big else acc, smooth=5); k.shell(h, (b == "pelvis") & (y > J["pelvis"][1] + .02), .012, acc, trim=trim, smooth=5, bone="pelvis")
    front = lambda yy: c[(abs(y - yy) < .03) & sp & (n[:, 2] > .5), 2].max(); back = lambda yy: c[(abs(y - yy) < .03) & (sp | (b == "spine_02")) & (n[:, 2] < -.5), 2].min()
    # 胸口核心
    zc = front(cy + .17) + th * 2 + .014; core = np.array((0, cy + .17, zc)); hexa = lambda r: [(r * math.cos(a), r * math.sin(a)) for a in np.linspace(.5236, 6.8068, 6, False)]
    k.plate(hexa(.04 + .008 * big), .024, "#23262d", METAL, "spine_03", None, core, bevel=.006); k.plate(hexa(.025 + .006 * big), .014, (1, 1, 1), GLOW, "spine_03", None, core + (0, 0, .009), bevel=.004)
    # 腰帶與小包
    pw, pz = np.abs(c[(b == "pelvis") & (y > J["pelvis"][1] + .03), 0]).max(), [c[b == "pelvis", 2].min(), c[b == "pelvis", 2].max()]; by = J["pelvis"][1] + .085
    k.loft([[(x, by + dy, z) for x, z in superring(0, sum(pz) / 2 - .005, pw + g_, (pz[1] - pz[0]) / 2 + g_, (pz[1] - pz[0]) / 2 + g_ - .01, 32)] for dy, g_ in ((-.026, .016), (-.02, .026), (.02, .026), (.026, .016))], "#2a2b30", METAL, "pelvis", False)
    k.block((.07, .055, .03), trim, METAL, "pelvis", None, (0, by, pz[1] + .024)); [None if s.get('id') else k.block((.055, .07, .035), acc, PLATE, "pelvis", rot((0, 1, 0), a), (x * pw * 1.12, by - .045, z)) for x, z, a in ((1, .03, 80), (-1, .03, -80), (.72, -.09, 145), (-.72, -.09, -145))]
    for q in "lr":
        sg = 1 if q == "l" else -1; TH, CA = b == "thigh_" + q, b == "calf_" + q
        if i not in (4, 10): k.shell(h, TH & (t > .2) & (t < .74) & ((n[:, 2] > -.1) | (n[:, 0] * sg > .3)), th * .8, main, trim=acc, smooth=6, bone=None)
        if i in (0, 1, 3, 6, 8, 11): k.shell(h, TH & (t > .3) & (t < .62) & (n[:, 2] > .55), .009, acc, trim=trim, smooth=6, off=th * .8 + .006)
        k.shell(h, CA & (t > .16) & (t < .86), th * .8, main, trim=acc, smooth=6); k.shell(h, CA & (t > .24) & (t < .78) & (n[:, 2] > .45), .01, acc, trim=trim, smooth=6, off=th * .8 + .005)
        kn = J["calf_" + q]; kz = c[(CA & (t < .12)) | (TH & (t > .9)), 2].max(); R = .062 + .014 * big
        k.patch(lambda u, v: np.array((kn[0] + R * math.sin(u) * math.cos(v), kn[1] + R * 1.15 * math.sin(v), kz - R * .55 + R * math.cos(u) * math.cos(v))), -1.25, 1.25, -1.1, 1.2, 8, 6, .01, main, PLATE, {"calf_" + q: .55, "thigh_" + q: .45}, .0, edge=trim)
        # 靴
        a, z0, bz = J["foot_" + q], h.v[np.unique([p for f_, bb in zip(FACES, b) if bb in ("foot_" + q, "ball_" + q) for p in f_])][:, 2], J["ball_" + q]; heel, toe = z0.min() - .012, z0.max() + .014; w = .05 + .012 * big; rings, ww = [], []
        for u, hw, top_ in ((0, .62, .05), (.06, .86, .1), (.2, .98, .15), (.36, 1., .148), (.5, 1.02, .115), (.68, 1.1, .085), (.84, 1.02, .07), (.95, .78, .055), (1, .5, .04)):
            z = heel + (toe - heel) * u; x = a[0] + (bz[0] - a[0]) * min(1, u * 1.3); top_ *= 1 + .18 * big; rings.append([(x + w * hw * math.copysign(abs(math.cos(g_)) ** .75, math.cos(g_)), max(.022, top_ * (.42 + .58 * math.sin(g_))) if math.sin(g_) > -.35 else .022, z) for g_ in np.linspace(0, math.tau, 14, False)]); ww.append({"ball_" + q: 1.} if u > .7 else {"ball_" + q: .5, "foot_" + q: .5} if u > .6 else {"foot_" + q: 1.})
        k.loft(rings, "#33343a" if i != 5 else main, PLATE, ww); k.loft([[(p[0] + (p[0] - a[0]) * .1, yy, p[2]) for p in np.array([[a[0] + w * 1.02 * hw * math.cos(g_) * 1.06, 0, heel - .006 + (toe - heel + .012) * u] for u, hw, g_ in [(.5 - .5 * math.cos(g_), [.75, 1.06][math.cos(g_) < 0] if abs(math.sin(g_)) < .5 else 1, math.pi / 2 if math.sin(g_) >= 0 else -math.pi / 2) for g_ in np.linspace(.001, math.tau, 18, False)]])] for yy in (.0, .03)], "#1d1e22", DARK, {"foot_" + q: 1.}) if False else None
        L = lambda z: np.interp(z, [heel, heel + .05, a[2] + .02, bz[2], toe - .03, toe], [.6, .92, .94, 1.12, .86, .4]); zz = np.linspace(heel - .008, toe + .008, 12); outl = [(a[0] + (bz[0] - a[0]) * .6 + w * 1.08 * L(z), z) for z in zz] + [(a[0] + (bz[0] - a[0]) * .6 - w * 1.08 * L(z), z) for z in zz[::-1]]
        v = [(x, yy, z) for yy in (.0, .026) for x, z in outl]; m = len(outl); k.add(v, [[p, (p + 1) % m, m + (p + 1) % m, m + p][::-1] for p in range(m)] + [list(range(m, 2 * m))[::-1], list(range(m))], "#1c1d21", DARK, [{"ball_" + q: 1.} if z > bz[2] else {"foot_" + q: 1.} for _ in (0, 1) for x, z in outl])
        k.block((w * 1.5, .035, .05), acc, PLATE, "foot_" + q, rot((1, 0, 0), 28), (a[0], .118 * (1 + .18 * big), a[2] + .062))
        # 肩甲
        sh = J["upperarm_" + q]; sc = [(.085, .8, .02), (.17, .95, .05), (.09, .85, .02), (.15, .8, .035), (.1, .7, .02), (.085, .75, .02), (.16, .9, .045), (.095, .8, .02), (.13, .9, .03), (.105, .9, .03), (.08, .7, .015), (.12, .85, .025), (.11, .8, .025)][i]; r = sc[0]; wt = {"upperarm_" + q: .6, "clavicle_" + q: .4}
        for j in range({1: 3, 8: 3}.get(i, 2)):
            o = np.array((sg * (.012 + .03 * j), sc[2] - .045 * j, 0)); rr = r * (1 - .1 * j)
            k.patch(lambda u, v, o=o, rr=rr: sh + o + rr * np.array((sg * math.sin(v) * (.35 + .65 * abs(math.cos(u * .9))), math.cos(v) * sc[1], math.sin(u) * math.sin(v) * 1.05)), -1.45 * sg, 1.45 * sg, .06, 1.5, 12, 7, .014 + .008 * big, main if j % 2 == 0 else acc, PLATE, wt, edge=trim)
        if big: k.torus(r * .8, .008, (1, 1, 1), GLOW, wt, np.column_stack([(0, 0, 1), (0, 1, 0), (-1, 0, 0)]) @ np.eye(3), sh + (sg * (r * .55), .02, 0), 24, 6, a0=.2, a1=math.pi - .2)
    # 頭盔
    H = Helm(h, HEAD[i], 2.5 if big else 2.2); hb = "head"; k.patch(H, -math.pi, math.pi, .0, float(H.sec[-1, 0]), 36, 18, .004, main if i != 4 else suit, PLATE, hb, wrap=True, back=False); nk = J["neck_01"]
    k.loft([[(x, yy, z) for x, z in superring(nk[0], (nk[2] + J["head"][2]) / 2 - .01, rr, rr, rr, 20, 2)] for yy, rr in ((ny - .02, .082 + .02 * big), (ny + .035, .07 + .02 * big), (H.y0 + .03, .066 + .02 * big))], "#24262c", SUIT, ["spine_03", "neck_01", "head"], False)
    visor = lambda a0, a1, y0, y1, nu=14, nv=2, off=.006, m=GLOW, col=(1, 1, 1), th_=.005: k.patch(H, a0, a1, y0, y1, nu, nv, th_, col, m, hb, off=off)
    if i > 5: import roster; return roster.dress(k, h, i, H, s, dict(J=J, cy=cy, ny=ny, nk=nk, front=front, back=back, by=by, pz=pz, visor=visor))
    if i == 0:   # 斜切面罩、後掠刃翼、長圍巾
        visor(-1.12, 1.12, .3, .66, 16, 5, .004, DARK, "#15161b"); 
        for sg in (-1, 1):
            k.patch(lambda u, v: H(sg * u, .47 + .12 * u + (v - .5) * .075), .05, .98, 0, 1, 10, 1, .006, (1, 1, 1), GLOW, hb, off=.01) if sg > 0 else k.patch(lambda u, v: H(-u, .47 + .12 * u + (v - .5) * .075), .98, .05, 0, 1, 10, 1, .006, (1, 1, 1), GLOW, hb, off=.01)
            o = H(sg * 1.45, .62); k.plate([(0, -.03), (.05, -.02), (.21, .1), (.06, .05), (-.02, .03)], .014, acc, PLATE, hb, np.array([[sg * .18, 0, -.98 * sg], [0, 1, 0], [-.98, 0, -.18]]) @ np.diag([1, 1, sg * 1.]), o + (sg * .008, 0, 0), bevel=.005, edge=trim); k.plate([(0, -.02), (.04, -.015), (.15, .035), (.05, .025), (-.01, .02)], .012, main, PLATE, hb, np.array([[sg * .22, 0, -.97 * sg], [0, 1, 0], [-.97, 0, -.22]]) @ np.diag([1, 1, sg * 1.]), o + (sg * .01, -.06, 0), bevel=.004)
        k.patch(lambda u, v: H(u, .1 + .2 * v) + np.array((0, 0, .012 * math.cos(u) * (1 - v))), -.75, .75, 0, 1, 10, 3, .01, acc, PLATE, hb, off=.004, edge=trim); k.plate([(-.06, 0), (.03, 0), (-.02, .085), (-.15, .11), (-.09, .05)], .016, acc, PLATE, hb, np.array([[0, 0, -1.], [0, 1, 0], [1, 0, 0]]), H(0, .9) + (0, -.012, -.02), bevel=.005, edge=trim)
        sy = ny + .01; k.loft([[(x, yy, z) for x, z in superring(0, nk[2] - .0, r_, r_, r_, 24, 2)] for yy, r_ in ((sy - .035, .1), (sy - .01, .122), (sy + .03, .115), (sy + .05, .088))], acc, CLOTH, "spine_03", False)
        for sg in (-1, 1): cape(k, h, i, acc, sg * .06, .075, .085, .82, ny - .01, back(ny - .08) - .04, "a" if sg > 0 else "b", taper=1.15, lean=sg * .05)
    if i == 1:   # 騎士巨盔、額前冠、塔形胸甲
        visor(-1.05, 1.05, .28, .72, 14, 4, .004, METAL, "#2a2622"); visor(-.95, .95, .52, .585, 14, 1, .013); [visor(a - .035, a + .035, .3, .48, 1, 1, .012, DARK, "#0e0e10") for a in np.linspace(-.6, .6, 7)]
        k.patch(lambda u, v: H(u * .16, .3 + .84 * v if v < .93 else 1.08) , -1, 1, 0, .92, 3, 12, .02, trim, METAL, hb, off=.003)
        for sg in (-1, 1): o = H(sg * 1.5, .7); k.lathe([(.034, -.012), (.034, .012), (.02, .022)], acc, METAL, hb, 14, rot((0, 0, 1), -90 * sg), o + (sg * .006, 0, 0)); k.tube([o + np.array((sg * (.02 + .1 * a), .0 + .16 * a ** 1.4, -.03 * a)) for a in np.linspace(0, 1, 8)], [.024 * (1 - a) + .002 for a in np.linspace(0, 1, 8)], acc, METAL, hb, 10)
        k.patch(lambda u, v: np.array((.2 * math.sin(u), ny + .0 + .09 * v, nk[2] + .015 - .17 * math.cos(u) + .0)), 1.9, -1.9, 0, 1, 18, 3, .016, main, PLATE, "spine_03", edge=trim); skirt(k, h, .36, [(-.95, -.35), (.35, .95), (1.25, 1.95), (-1.95, -1.25), (2.35, 3.9)], main, PLATE, .014, trim, .05)
        k.block((.3, .34, .13), acc, PLATE, "spine_03", None, (0, cy + .2, back(cy + .2) - .07)); [k.lathe([(.035, 0), (.04, .02), (.04, .16), (.03, .19)], main, METAL, "spine_03", 14, rot((1, 0, 0), -18), (x, cy + .3, back(cy + .2) - .1)) for x in (-.09, .09)]; [k.lathe([(0, 0), (.028, .001)], (1, 1, 1), GLOW, "spine_03", 14, rot((1, 0, 0), -18), np.array((x, cy + .3, back(cy + .2) - .1)) + rot((1, 0, 0), -18) @ (0, .192, 0), False) for x in (-.09, .09)]
    if i == 2:   # 寬簷斗笠、單眼、長衣、箭匣
        visor(-1., 1., .34, .64, 14, 4, .004, DARK, "#12161c"); visor(-.8, .8, .47, .5, 14, 1, .01); e = H(-.34, .52); k.lathe([(.03, 0), (.034, .012), (.026, .03), (.02, .032)], "#242c35", METAL, hb, 16, FZ_(), e); k.lathe([(0, 0), (.019, .001)], (1, 1, 1), GLOW, hb, 16, FZ_(), e + (0, 0, .034), False)
        top_ = H(0, .82); hy = top_[1]; cz = H.c - .005; k.patch(lambda u, v: np.array((math.sin(u) * (.045 + .215 * v), hy + .085 * (1 - v) ** 1.3 - .03 * v ** 2, cz + math.cos(u) * (.045 + .225 * v))), -math.pi, math.pi, 1, 0, 36, 7, .011, acc, PLATE, hb, wrap=True, edge=trim); k.lathe([(.06, 0), (.05, .03), (.012, .05)], main, PLATE, hb, 18, None, (0, hy + .075, cz)); k.torus(.205, .004, (1, 1, 1), GLOW, hb, FZ_(), (0, hy - .004, cz), 40, 6)
        skirt(k, h, .5, [(.3, 1.5), (1.58, 3.05), (-1.5, -.3), (-3.05, -1.58)], acc, CLOTH, .007, trim, .1); q = back(cy + .2); k.block((.2, .33, .1), "#28313b", PLATE, "spine_03", rot((0, 0, 1), -14), (0, cy + .2, q - .055))
        for x in (-.055, 0, .055): d = rot((0, 0, 1), -14); k.tube([d @ np.array((x, y_, 0)) + (0, cy + .2, q - .055) for y_ in (.1, .3)], .009, main, METAL, "spine_03", 8); k.lathe([(.017, 0), (.0, .05)], (1, 1, 1), GLOW, "spine_03", 6, d, d @ np.array((x, .3, 0)) + (0, cy + .2, q - .055))
        k.tube([(.12, ny - .02, q - .05), (.14, ny + .16, q - .06), (.15, ny + .4, q - .05)], [.008, .005, .002], "#28313b", METAL, "spine_03", 6)
    if i == 3:   # 礦工圓頂盔、雙煙囪、挖掘臂肩
        visor(-.95, .95, .2, .68, 14, 5, .004, METAL, "#2b2826"); [visor(a - .13, a + .13, .4, .57, 4, 2, .014) for a in (-.42, .0, .42)]; [visor(a - .05, a + .05, .22, .34, 1, 1, .012, DARK, "#0e0e10") for a in (-.4, -.2, 0, .2, .4)]
        k.patch(lambda u, v: H(u, .74 + .08 * v) + np.array((math.sin(u), 0, math.cos(u))) * .055 * (1 - v), -1.35, 1.35, 0, 1, 18, 3, .014, "#3d3a37", METAL, hb, off=.004); lp = H(0, .92); k.lathe([(.05, 0), (.055, .02), (.045, .05)], "#3d3a37", METAL, hb, 18, FZ_(), lp + (0, 0, -.03)); k.lathe([(0, 0), (.041, .001)], (1, 1, 1), GLOW, hb, 18, FZ_(), lp + (0, 0, .022), False)
        q = back(cy + .2); k.block((.38, .4, .18), "#4a453f", PLATE, "spine_03", None, (0, cy + .17, q - .09), .12); k.block((.26, .16, .05), main, PLATE, "spine_03", None, (0, cy + .2, q - .19)); [k.block((.2, .012, .012), (1, 1, 1), GLOW, "spine_03", None, (0, cy + .16 + .035 * j, q - .218)) for j in range(3)]
        for sg in (-1, 1): k.lathe([(.05, 0), (.056, .02), (.046, .05), (.046, .3), (.058, .32), (.05, .35), (.035, .34), (.034, .28)], "#6a645c", METAL, "spine_03", 16, rot((1, 0, 0), -10) @ rot((0, 0, 1), -sg * 9), (sg * .13, cy + .33, q - .12), False)
        skirt(k, h, .24, [(-.5, .5), (1.1, 2.05), (-2.05, -1.1)], "#4a453f", PLATE, .016, trim, .05)
        o = h.head["upperarm_r"] + (-.03, .1, 0); k.plate([(-.1, 0), (.1, 0), (.13, .08), (.075, .06), (.06, .13), (0, .08), (-.06, .13), (-.075, .06), (-.13, .08)], .05, "#8a847a", METAL, {"upperarm_r": .5, "clavicle_r": .5}, np.array([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]]), o + (-.03, .015, 0), bevel=.014, edge=trim)
    if i == 4:   # 高冠面具、背後法環、垂地長袍
        k.patch(H, -1.2, 1.2, .08, .82, 18, 9, .008, "#e5dccb", PLATE, hb, off=.004, edge=acc)
        for sg in (-1, 1): k.patch(lambda u, v: H(sg * (.18 + .5 * u) if sg > 0 else -(.68 - .5 * u), .5 + .04 * (u if sg > 0 else 1 - u) + (v - .5) * .05), 0, 1, 0, 1, 7, 1, .006, (1, 1, 1), GLOW, hb, off=.014)
        k.patch(lambda u, v: H(u, .62 + .14 * v), -.09, .09, 0, 1, 2, 3, .006, (1, 1, 1), GLOW, hb, off=.013); k.patch(lambda u, v: H(u, .8 + .1 * v), -math.pi, math.pi, 0, 1, 30, 2, .01, acc, METAL, hb, off=.004, wrap=True)
        q = back(cy + .22); o = np.array((0, ny + .04, q - .1)); k.torus(.3, .013, acc, METAL, "spine_03", None, o, 56, 8); k.torus(.265, .006, (1, 1, 1), GLOW, "spine_03", None, o, 56, 6)
        for j in range(8): a = j * math.pi / 4 + .39; d = np.array((math.cos(a), math.sin(a), 0)); k.plate([(-.018, 0), (.018, 0), (.012, .07), (0, .11), (-.012, .07)], .014, acc, METAL, "spine_03", frame(d, (0, 0, 1)), o + d * .3, bevel=.004, edge=trim)
        k.tube([(0, cy + .22, q), (0, cy + .26, q - .1), (0, ny - .24, q - .1)], .014, acc, METAL, "spine_03"); skirt(k, h, .86, [(-math.pi, math.pi)], main, CLOTH, .006, acc, .13); k.patch(lambda u, v: np.array((.055 * u * (1 + .25 * v), by - .03 - .62 * v, pz[1] + .045 + .13 * v ** .8)), 1, -1, 0, 1, 2, 10, .006, "#e5dccb", CLOTH, lambda u, v: {"pelvis": 1 - .7 * v, "thigh_l": .35 * v, "thigh_r": .35 * v}, edge=acc)
        k.patch(lambda u, v: np.array((math.sin(u) * (.1 + .15 * v), ny + .03 - .1 * v, nk[2] - .01 + math.cos(u) * (.1 + .09 * v))), -math.pi, math.pi, 1, 0, 28, 4, .008, main, CLOTH, "spine_03", wrap=True, edge=acc)
    if i == 5:   # 圓潤護盔、兔耳天線、背後浮游三翼、單側披肩
        k.patch(H, -1.0, 1.0, .26, .74, 16, 8, .005, "#1a2b2d", DARK, hb, off=.003); [k.patch(lambda u, v, a=a: H(a + .1 * math.cos(u) * v, .52 + .075 * math.sin(u) * v), 0, math.tau, .001, 1, 14, 2, .004, (1, 1, 1), GLOW, hb, off=.01, wrap=True) for a in (-.36, .36)]
        for sg in (-1, 1): o = H(sg * 1.5, .68); k.lathe([(.036, -.01), (.036, .014), (.022, .026)], acc, PLATE, hb, 16, rot((0, 0, 1), -90 * sg), o); k.tube([o + np.array((sg * (.018 + .045 * a), .02 + .25 * a, -.02 - .11 * a * a)) for a in np.linspace(0, 1, 8)], [.013 + .016 * math.sin(a * 3) for a in np.linspace(0, 1, 8)], main, PLATE, hb, 10); k.tube([o + np.array((sg * (.036 + .045 * a), .06 + .16 * a, -.018 - .06 * a * a)) for a in np.linspace(0, 1, 5)], .006, (1, 1, 1), GLOW, hb, 6)
        q = back(cy + .2); k.block((.17, .2, .06), acc, PLATE, "spine_03", None, (0, cy + .22, q - .035)); k.torus(.05, .008, (1, 1, 1), GLOW, "spine_03", None, (0, cy + .24, q - .07), 24, 6)
        for a in (90, 210, 330): a = math.radians(a + 0); d = np.array((math.cos(a), math.sin(a), 0)); k.plate([(-.03, .02), (.03, .02), (.055, .14), (0, .25), (-.055, .14)], .018, main, PLATE, "w_drone", frame(d, (0, 0, 1)), np.array((0, cy + .34, q - .2)) + d * .07, bevel=.01, edge=acc); k.plate([(-.008, .05), (.008, .05), (.008, .17), (-.008, .17)], .024, (1, 1, 1), GLOW, "w_drone", frame(d, (0, 0, 1)), np.array((0, cy + .34, q - .2)) + d * .07, bevel=.002)
        skirt(k, h, .34, [(.55, 1.55), (1.62, 3.05), (-1.55, -.55), (-3.05, -1.62)], acc, CLOTH, .007, main, .1)
        k.patch(lambda u, v: np.array((.03 + math.sin(u) * (.1 + .16 * v), ny + .02 - .3 * v ** 1.2, nk[2] - .01 + math.cos(u) * (.1 + .1 * v))), -.25, 2.9, 1, 0, 16, 6, .006, acc, CLOTH, lambda u, v: {"spine_03": 1 - .45 * v, "upperarm_l": .45 * v}, edge=trim)
import roster as _r
SPEC += _r.SPEC; HEAD += _r.HEAD
def FZ_(): return np.array([[1, 0, 0], [0, 0, -1.], [0, 1, 0]])
PAD = [.03]      # 裙圍外擴；街區 17 位的腿甲較厚，由 street_roster.py 放寬
def skirt(k, h, length, spans, col, mat, thick, edge, flare):
    """腰甲／長袍：權重由骨盆漸變到左右大腿與小腿，跟隨步伐擺動"""
    b, c = h.bone, h.fc; P = b == "pelvis"; w = np.abs(c[P, 0]).max() + PAD[0]; z0, z1 = c[P, 2].min() - PAD[0] - .005, c[P, 2].max() + PAD[0] + .005; y0 = h.head["pelvis"][1] + .07; mz = (z0 + z1) / 2; d = (z1 - z0) / 2
    def S(u, v): f = 1 + v * flare / .16; return np.array((math.sin(u) * w * f, y0 - length * v, mz + math.cos(u) * d * f * (1 + .1 * v)))
    def W(u, v):
        l = .5 + .5 * math.tanh(math.sin(u) * 3); g = min(.85, v * length * 2.4); kn = max(0, min(1, (v * length - .42) / .3)) * .75; o = {"pelvis": 1 - g}
        for q, a in (("l", l), ("r", 1 - l)): o["thigh_" + q] = g * a * (1 - kn); o["calf_" + q] = g * a * kn
        return o
    for a, e in spans: full = e - a > 6.2; n = max(4, round((e - a) * 6)); k.patch(lambda u, v: S(u, 1 - v), a, e, 0, 1, n, max(4, round(length * 14)), thick, col, mat, lambda u, v: W(u, 1 - v), edge=edge, wrap=full)
def cape(k, h, i, col, x, w, w2, length, y, z, tag, taper=1., lean=0.):
    S = lambda u, v: np.array((x + lean * v + u * (w + (w2 - w) * v) * .5, y - length * v, z - .03 - .05 * v - .012 * math.cos(u * 4) * v))
    def W(u, v): q = min(2.999, v * 3); a = int(q); f = q - a; o = {f"cape_{tag}{a + 1}": 1 - f}; o[f"cape_{tag}{min(3, a + 2)}"] = o.get(f"cape_{tag}{min(3, a + 2)}", 0) + f; return o
    k.patch(lambda u, v: S(-u, 1 - v), -1, 1, 0, 1, 4, 14, .006, col, CLOTH, lambda u, v: W(u, 1 - v), edge="#7d1820")
