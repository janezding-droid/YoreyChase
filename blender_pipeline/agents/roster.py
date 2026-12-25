"""第七至十三位特務：炳漢、雁序、彥帛、盟煦、官儀、勇智、凱輒的輪廓配件與武器。"""
from kit import *
MZ = np.array([[0, 0, -1.], [0, 1, 0], [1, 0, 0]]); FZ = np.array([[1, 0, 0], [0, 0, -1.], [0, 1, 0]]); W = "weapon"
SPEC = [
    dict(name="炳漢", sex="male", muscle=1., weight=.45, tall=1.94, glow="#ff5a3c", main="#9a4238", accent="#3b3537", suit="#3b3032", trim="#ffb27a"),
    dict(name="雁序", sex="female", muscle=.35, weight=-.35, tall=1.7, glow="#b6f04a", main="#6f8a4a", accent="#d9cfa8", suit="#333b30", trim="#f2ecc8"),
    dict(name="彥帛", sex="male", muscle=.7, weight=.05, tall=1.86, glow="#3f8dff", main="#3f66ab", accent="#dfe7f0", suit="#26324a", trim="#bcd4ff"),
    dict(name="盟煦", sex="female", muscle=.4, weight=-.1, tall=1.76, glow="#ffdf57", main="#f1ead6", accent="#d8a63a", suit="#5a4c3c", trim="#fff6d6"),
    dict(name="官儀", sex="male", muscle=.25, weight=-.3, tall=1.78, glow="#f24dff", main="#4a3558", accent="#b5336a", suit="#2a2230", trim="#e8c9f2"),
    dict(name="勇智", sex="male", muscle=.75, weight=-.1, tall=1.84, glow="#cfe0ff", main="#97a3b6", accent="#3c4659", suit="#2c323d", trim="#ffffff"),
    dict(name="凱輒", sex="male", muscle=.6, weight=-.1, tall=1.82, glow="#39e67a", main="#44734f", accent="#8a6a42", suit="#2c3a30", trim="#cfe8b8"),
]
def prof(w, f, b, top, jaw=.75): return [(0, jaw * w, .85 * f, .6 * b, 0), (.14, .92 * w, f, .88 * b, 0), (.35, 1.04 * w, 1.06 * f, 1.04 * b, 0), (.6, 1.1 * w, 1.06 * f, 1.12 * b, 0), (.82, 1.02 * w, .96 * f, 1.06 * b, 0), (.96, .74 * w, .7 * f, .82 * b, 0), (1.04, .4 * w, .36 * f, .44 * b, 0), (top, .04, .04, .04, 0)]
HEAD = [prof(1.12, 1.06, 1.05, 1.08, .95), prof(.98, 1., 1.04, 1.1, .6), prof(1.04, 1.02, 1.04, 1.08), prof(.98, 1., 1., 1.12, .68), prof(.98, 1.02, 1., 1.06, .66), prof(1.04, 1.02, 1.1, 1.08, .7), prof(1.02, 1.04, 1.06, 1.08, .7)]
SIDE = lambda sg: np.array([[sg * .18, 0, -.98 * sg], [0, 1, 0], [-.98, 0, -.18]]) @ np.diag([1, 1, sg * 1.])
def dress(k, h, i, H, s, q):
    from agents import skirt, cape
    J, cy, ny, nk, front, back, by, pz, visor = (q[x] for x in ("J", "cy", "ny", "nk", "front", "back", "by", "pz", "visor")); main, acc, trim, suit = s["main"], s["accent"], s["trim"], s["suit"]; hb = "head"; sp = "spine_03"; B_ = back(cy + .2); G = (1, 1, 1)
    slit = lambda a0, a1, y, w_, tilt=0., off=.014: [k.patch(lambda u, v, sg=sg: H(sg * (a0 + (a1 - a0) * (u if sg > 0 else 1 - u)), y + tilt * (u if sg > 0 else 1 - u) + (v - .5) * w_), 0, 1, 0, 1, 8, 1, .006, G, GLOW, hb, off=off) for sg in (-1, 1)]
    fin = lambda pos, M, pts, th, c=main, e=trim, bone=hb, bv=.005: k.plate(pts, th, c, PLATE, bone, M, pos, bevel=bv, edge=e)
    if i == 6:   # 熔爐面甲、火焰冠、背負熔爐、左肩火盆
        k.patch(H, -1.15, 1.15, .02, .62, 16, 7, .016, acc, METAL, hb, off=.004, edge=trim); slit(.12, .72, .6, .07, .05, .02)
        for a in np.linspace(-.55, .55, 6): k.patch(lambda u, v, a=a: H(a + .05 * u, .12 + .3 * v), -1, 1, 0, 1, 1, 3, .008, G, GLOW, hb, off=.022)
        for j in range(5): a = j / 4; fin(H(0, .95) + (0, .0 - .02 * a, .06 - .15 * a), np.array([[0, 0, -1.], [0, 1, 0], [1, 0, 0]]), [(-.035, -.02), (.035, -.02), (.02, .05), (-.035, .13 - .03 * abs(a - .3)), (-.06, .06)], .02 - .002 * j, main if j % 2 else trim, trim)
        for sg in (-1, 1): o = H(sg * 1.5, .62); k.tube([o + np.array((sg * (.01 + .1 * math.sin(a * 1.6)), .13 * a * a, .02 + .1 * a)) for a in np.linspace(0, 1, 8)], [.026 * (1 - a) + .003 for a in np.linspace(0, 1, 8)], acc, METAL, hb, 10)
        k.block((.34, .4, .17), acc, PLATE, sp, None, (0, cy + .18, B_ - .085), .14); k.lathe([(.11, 0), (.12, .02), (.1, .05), (.085, .05)], main, METAL, sp, 22, FZ @ np.diag([1, -1, -1.]), (0, cy + .2, B_ - .17), False); k.lathe([(0, 0), (.09, .002)], G, GLOW, sp, 22, FZ @ np.diag([1, -1, -1.]), (0, cy + .2, B_ - .19), False)
        for a in (-.05, 0, .05): k.block((.012, .17, .02), acc, METAL, sp, None, (a, cy + .2, B_ - .205))
        for x in (-.11, .11): k.tube([(x, cy + .36, B_ - .09), (x * 1.25, cy + .5, B_ - .12), (x * 1.25, cy + .62, B_ - .12)], [.035, .032, .042], main, METAL, sp, 14); k.lathe([(0, 0), (.03, .001)], G, GLOW, sp, 14, None, (x * 1.25, cy + .625, B_ - .12), False)
        o = h.head["upperarm_l"] + (.05, .1, 0); w = {"upperarm_l": .5, "clavicle_l": .5}; k.lathe([(.03, 0), (.075, .03), (.09, .08), (.08, .08), (.05, .05)], acc, METAL, w, 18, None, o, False); [k.lathe([(.018, 0), (.022, .03), (0, .1 + .02 * j)], G, GLOW, w, 6, None, o + (.035 * math.cos(j * 2.1), .05, .035 * math.sin(j * 2.1))) for j in range(3)]
        skirt(k, h, .34, [(-.6, .6), (1., 2.05), (-2.05, -1.)], acc, PLATE, .016, trim, .06); skirt(k, h, .5, [(2.2, 4.08)], main, CLOTH, .007, "#5c2320", .08)
    if i == 7:   # 鳥喙面具、羽冠、羽衣披肩與背羽
        k.patch(lambda u, v: H(u, .3 + .34 * v) + np.array((0, -.02 * (1 - v), .1 * max(0, math.cos(u * 1.5)) ** 3 * (1 - v) ** .8)), -1.05, 1.05, 0, 1, 18, 7, .008, acc, PLATE, hb, off=.004, edge=main); slit(.2, .7, .62, .065, .06, .02)
        for sg in (-1, 1):
            for j in range(4): a = j * .24; o = H(sg * 1.45, .74 - .1 * j); fin(o, SIDE(sg), [(0, -.022), (.07, -.014), (.24 - .03 * j, .06 + .05 * (1.5 - j)), (.1, .03), (-.01, .022)], .008, main if j % 2 else acc, trim)
        k.patch(lambda u, v: H(u, .62 + .4 * v) + np.array((0, .0, -.02 * v)), 1.0, math.tau - 1.0, 0, .9, 24, 6, .012, main, CLOTH, hb, off=.01, edge=acc)
        for row in range(3):
            for j in range(13): u = -1.9 + 3.8 * j / 12 + (.15 if row % 2 else 0); r = .13 + .045 * row; d = np.array((math.sin(u + math.pi), 0, math.cos(u + math.pi))); o = np.array((0, ny + .015 - .055 * row, nk[2])) + d * (r, 0, r * .85); k.plate([(-.03, .02), (.03, .02), (.034, -.07), (0, -.15), (-.034, -.07)], .006, main if (row + j) % 2 else acc, CLOTH, sp, frame((0, 1, 0) - d * .55, d), o, bevel=.004, edge=trim)
        for sg in (-1, 1):
            for j in range(5): a = math.radians(18 + 21 * j); d = np.array((sg * math.sin(a), -math.cos(a) * .9 + .35, 0)); d = unit(d); k.plate([(-.026, 0), (.026, 0), (.04, .22), (.02, .42 - .03 * j), (0, .47 - .03 * j), (-.03, .3)], .008, main if j % 2 else acc, PLATE, sp, frame(d, (0, 0, -1)), np.array((sg * .05, cy + .22, B_ - .04 - .012 * j)), bevel=.004, edge=trim); k.plate([(-.004, .05), (.004, .05), (.004, .36), (-.004, .36)], .014, G, GLOW, sp, frame(d, (0, 0, -1)), np.array((sg * .05, cy + .22, B_ - .042 - .012 * j)), bevel=.001)
        skirt(k, h, .36, [(.35, 1.4), (1.5, 3.05), (-1.4, -.35), (-3.05, -1.5)], main, CLOTH, .007, acc, .12)
    if i == 8:   # 浪花前立、護頸、大袖、長裳
        visor(-1.02, 1.02, .26, .64, 14, 5, .004, DARK, "#10151f"); slit(.1, .74, .5, .055, .03, .012); k.patch(H, -.9, .9, .04, .26, 12, 3, .014, acc, PLATE, hb, off=.004, edge=trim)
        for sg in (-1, 1): P = [H(0, .86) + np.array((sg * (.02 + .17 * math.sin(a * 1.5)), .02 + .2 * a - .05 * math.sin(a * 3), .035 - .02 * a)) for a in np.linspace(0, 1, 9)]; k.tube(P, [.017 * (1 - a) + .004 for a in np.linspace(0, 1, 9)], trim, METAL, hb, 8); k.torus(.028, .008, trim, METAL, hb, None, P[-1] - (sg * .026, 0, 0), 18, 6, a0=-.6, a1=4.2)
        k.plate([(.035 * math.cos(a), .035 * math.sin(a)) for a in np.linspace(0, math.tau, 12, False)], .014, G, GLOW, hb, None, H(0, .84) + (0, 0, .018), bevel=.004)
        for j in range(3): k.patch(lambda u, v, j=j: H(u, .34 - .09 * j - .1 * v) + np.array((math.sin(u), 0, math.cos(u))) * (.012 + .022 * (j + v)), 1.2, math.tau - 1.2, 1, 0, 20, 2, .008, main if j % 2 == 0 else acc, PLATE, hb, off=.004, edge=trim)
        for sg, n_ in ((1, "l"), (-1, "r")):
            for j in range(4): o = h.head["upperarm_" + n_] + (sg * (.075 + .006 * j), .02 - .062 * j, 0); k.plate([(-.1, -.034), (.1, -.034), (.1, .034), (-.1, .034)], .012, main if j % 2 == 0 else acc, PLATE, "upperarm_" + n_, np.array([[0, 0, sg * 1.], [0, 1, 0], [-sg * 1., 0, 0]]), o, bevel=.006, edge=trim)
        skirt(k, h, .46, [(-.42, .42), (.55, 1.5), (-1.5, -.55), (1.65, 2.8), (-2.8, -1.65)], main, PLATE, .012, trim, .08); k.block((.2, .24, .07), acc, PLATE, sp, None, (0, cy + .22, B_ - .04)); k.torus(.07, .01, G, GLOW, sp, None, (0, cy + .24, B_ - .08), 26, 6); k.torus(.035, .008, G, GLOW, sp, None, (.02, cy + .235, B_ - .08), 18, 6, a0=0, a1=4)
    if i == 9:   # 無瑕面甲、日輪背光（旋轉）、聖袍
        k.patch(H, -1.1, 1.1, .1, .8, 16, 8, .01, "#fbf6e6", PLATE, hb, off=.003, edge=acc); slit(.16, .56, .52, .04, .015, .016); k.patch(lambda u, v: H(u, .6 + .2 * v), -.05, .05, 0, 1, 1, 3, .008, G, GLOW, hb, off=.016)
        k.patch(lambda u, v: H(u, .78 + .1 * v), -math.pi, math.pi, 0, 1, 30, 2, .014, acc, METAL, hb, off=.004, wrap=True)
        for j in range(9): a = (j - 4) * .3; o = H(a, .86); k.plate([(-.012, 0), (.012, 0), (0, .1 - .012 * abs(j - 4))], .012, acc, METAL, hb, frame(unit((math.sin(a) * .5, 1, math.cos(a) * .25)), (math.sin(a), 0, math.cos(a))), o, bevel=.003, edge=trim)
        o = np.array((0, cy + .34, B_ - .2)); k.torus(.25, .016, acc, METAL, "w_drone", None, o, 52, 8); k.torus(.21, .007, G, GLOW, "w_drone", None, o, 52, 6); k.torus(.06, .012, acc, METAL, "w_drone", None, o, 26, 8); k.lathe([(0, 0), (.05, .001)], G, GLOW, "w_drone", 20, FZ, o, False)
        for j in range(16): a = j * math.pi / 8; d = np.array((math.cos(a), math.sin(a), 0)); l = .15 if j % 2 == 0 else .085; k.plate([(-.02, 0), (.02, 0), (0, l)], .014, acc if j % 2 else "#fbf6e6", METAL, "w_drone", frame(d, (0, 0, 1)), o + d * .262, bevel=.004, edge=trim); (k.tube([o + d * .06, o + d * .24], .005, acc, METAL, "w_drone", 5) if j % 2 == 0 else None)
        k.patch(lambda u, v: np.array((math.sin(u) * (.1 + .13 * v), ny + .03 - .1 * v, nk[2] - .01 + math.cos(u) * (.1 + .08 * v))), -math.pi, math.pi, 1, 0, 28, 4, .009, main, CLOTH, sp, wrap=True, edge=acc)
        skirt(k, h, .8, [(.28, 3.05), (-3.05, -.28)], main, CLOTH, .007, acc, .15); k.patch(lambda u, v: np.array((.06 * u * (1 + .3 * v), by - .03 - .55 * v, pz[1] + .045 + .11 * v ** .8)), 1, -1, 0, 1, 2, 9, .006, acc, CLOTH, lambda u, v: {"pelvis": 1 - .7 * v, "thigh_l": .35 * v, "thigh_r": .35 * v}, edge=trim)
    if i == 10:  # 高冠道帽、垂額符紙、寬袖、背後八卦盤
        visor(-1., 1., .2, .72, 14, 6, .004, DARK, "#120c17"); slit(.14, .62, .52, .05, .035, .012); hy = H(0, .86)[1]; cz = H.c - .01
        k.loft([[(x, hy + y_, z) for x, z in superring(0, cz, r, r, r, 28, 3.4)] for y_, r in ((-.02, .118), (.0, .124), (.03, .118), (.13, .1), (.2, .108), (.215, .1))], main, CLOTH, hb); k.loft([[(x, hy + y_, z) for x, z in superring(0, cz, r, r, r, 28, 3.4)] for y_, r in ((.0, .13), (.035, .127))], acc, PLATE, hb, False); k.block((.03, .09, .012), trim, METAL, hb, None, (0, hy + .11, cz + .115)); k.tube([(-.16, hy + .16, cz), (.16, hy + .16, cz)], .007, trim, METAL, hb, 8)
        k.patch(lambda u, v: H(u * .3, .8) + np.array((0, -.2 * v, .03 + .035 * v)), 1, -1, 0, 1, 2, 5, .003, "#f0e2a8", CLOTH, hb, edge="#c8a95a"); [k.block(z, G, GLOW, hb, rot((1, 0, 0), -10), H(0, .8) + np.array((x, y, .046 - y * .17))) for x, y, z in ((0, -.04, (.05, .008, .003)), (0, -.075, (.036, .008, .003)), (0, -.11, (.05, .008, .003)), (0, -.08, (.008, .09, .003)))]
        for sg, n_ in ((1, "l"), (-1, "r")):
            a, b = h.head["lowerarm_" + n_], h.tail["lowerarm_" + n_]; ax = unit(b - a); M = frame(ax, (0, 0, 1)); L_ = np.linalg.norm(b - a); k.patch(lambda u, v, a=a, ax=ax, M=M, L_=L_: a + ax * L_ * (.05 + 1.0 * v) + (M[:, 0] * math.sin(u) + M[:, 2] * math.cos(u)) * (.06 + .075 * v ** 1.6) + np.array((0, -.07 * v * max(0, -(M[:, 0] * math.sin(u) + M[:, 2] * math.cos(u))[1]), 0)), 0, math.tau, 0, 1, 20, 6, .005, main, CLOTH, "lowerarm_" + n_, edge=acc, wrap=True)
        o = np.array((0, cy + .22, B_ - .05)); k.lathe([(.17, -.01), (.18, 0), (.17, .012), (0, .013)], acc, METAL, sp, 8, FZ @ np.diag([1, -1, -1.]), o); k.torus(.05, .008, G, GLOW, sp, None, o - (0, 0, .02), 24, 6)
        for j in range(8):
            a = j * math.pi / 4 + .39; d = np.array((math.cos(a), math.sin(a), 0)); T_ = np.array((-d[1], d[0], 0))
            for m in range(3):
                for t_ in ((-.018, .018) if (j >> m) & 1 else (0,)): k.block(((.024 if (j >> m) & 1 else .062), .008, .006), G, GLOW, sp, np.column_stack([T_, d, np.cross(T_, d)]), o - (0, 0, .018) + d * (.085 + .02 * m) + T_ * t_)
        skirt(k, h, .84, [(.12, math.pi), (-math.pi, -.12)], main, CLOTH, .007, acc, .13); k.patch(lambda u, v: np.array((math.sin(u) * (.09 + .1 * v), ny + .03 - .12 * v, nk[2] + math.cos(u) * (.09 + .06 * v))), -math.pi, math.pi, 1, 0, 24, 3, .009, acc, CLOTH, sp, wrap=True, edge=trim)
    if i == 11:  # 狼首盔、毛領、雙披風
        visor(-.95, .95, .34, .62, 12, 4, .004, DARK, "#10131a"); slit(.16, .66, .5, .05, .075, .012)
        k.patch(lambda u, v: H(u, .06 + .36 * v) + np.array((0, .015 * v, .085 * max(0, math.cos(u * 1.7)) ** 2 * (.55 + .45 * v))), -.92, .92, 0, 1, 16, 6, .014, main, PLATE, hb, off=.004, edge=trim)
        for sg in (-1, 1):
            for j in range(3): k.lathe([(.01, 0), (0, -.045)], "#f4f2ea", METAL, hb, 6, None, H(sg * (.12 + .16 * j), .1) + (0, -.0, .075 - .025 * j))
            o = H(sg * .85, .9); fin(o, SIDE(sg) @ rot((0, 1, 0), -52 * sg), [(-.05, -.03), (.05, -.03), (.03, .07), (-.01, .17), (-.05, .06)], .026, main, trim); fin(o + (0, .02, .012), SIDE(sg) @ rot((0, 1, 0), -52 * sg), [(-.026, -.02), (.026, -.02), (-.006, .11)], .03, acc, acc)
        k.patch(lambda u, v: H(u * .22, .62 + .42 * v), -1, 1, 0, .95, 3, 9, .016, acc, METAL, hb, off=.004, edge=trim); r_ = np.random.default_rng(4)
        for j in range(74): u = r_.uniform(0, math.tau); v = r_.uniform(0, 1); d = np.array((math.sin(u), 0, math.cos(u))); o = np.array((0, ny + .03 - .08 * v, nk[2] - .01)) + d * (.1 + .1 * v) * (1.25, 0, .9); k.lathe([(.022, 0), (.016, .04), (0, .1)], ["#cfd6e0", "#8892a3", "#eef1f6"][j % 3], CLOTH, sp, 4, frame(unit(d + (0, -.75, 0) + r_.normal(0, .22, 3)), (0, 1, .1)), o)
        for sg in (-1, 1): cape(k, h, i, acc, sg * .085, .15, .2, .84, ny - .03, back(ny - .08) - .03, "a" if sg > 0 else "b", taper=1.1, lean=sg * .06)
        skirt(k, h, .3, [(-.5, .5), (.65, 1.7), (-1.7, -.65)], main, PLATE, .013, trim, .06)
    if i == 12:  # 鹿角枝冠、樹皮鎧、葉披、背負標槍
        k.patch(H, -1.05, 1.05, .08, .8, 16, 8, .012, "#a98a5c", PLATE, hb, off=.003, edge=acc); slit(.18, .62, .54, .06, .045, .018); [k.patch(lambda u, v, a=a: H(a + .02 * math.sin(v * 9), .14 + .6 * v), -.012, .012, 0, 1, 1, 6, .006, "#6d5232", PLATE, hb, off=.014) for a in (-.8, -.5, .5, .8)]
        for sg in (-1, 1):
            o = H(sg * .95, .88); C = lambda a: o + np.array((sg * (.02 + .15 * math.sin(a * 1.4)), .3 * a, -.05 * a - .03 * math.sin(a * 3))); k.tube([C(a) for a in np.linspace(0, 1, 9)], [.019 * (1 - a) + .004 for a in np.linspace(0, 1, 9)], acc, PLATE, hb, 8)
            for a, l, dx in ((.3, .12, .8), (.55, .13, -.3), (.75, .09, .9)): k.tube([C(a), C(a) + np.array((sg * dx * l * .6, l * .7, .05)), C(a) + np.array((sg * dx * l, l * 1.1, .04))], [.011, .007, .002], acc, PLATE, hb, 6); k.lathe([(0, -.012), (.012, 0), (0, .02)], G, GLOW, hb, 6, None, C(a) + np.array((sg * dx * l, l * 1.1, .04)))
        r_ = np.random.default_rng(9)
        for j in range(60): u = r_.uniform(.7, math.tau - .7); v = r_.uniform(0, 1); d = np.array((math.sin(u), 0, math.cos(u))); o = np.array((0, ny + .03 - .24 * v, nk[2] - .02)) + d * (.1 + .13 * v) * (1.15, 0, .85); k.plate([(-.026, 0), (.026, 0), (.03, .05), (0, .12), (-.03, .05)], .005, ["#4f8a58", "#3a6b45", "#7ba35a", "#5f8f4a"][j % 4], CLOTH, sp, frame(unit((0, -1, 0) + d * .4 + r_.normal(0, .12, 3)), d), o, bevel=.003, edge=trim if j % 7 == 0 else None)
        k.lathe([(.055, 0), (.065, .03), (.06, .34), (.068, .36)], acc, PLATE, sp, 14, rot((0, 0, 1), 24), (.06, cy + .02, B_ - .08), False)
        for x, z in ((-.022, 0), (.022, .01), (0, -.024)): M = rot((0, 0, 1), 24); o = np.array((.06, cy + .02, B_ - .08)); k.tube([o + M @ np.array((x, .1, z)), o + M @ np.array((x, .56, z))], .007, "#6d5232", PLATE, sp, 6); k.lathe([(.018, 0), (.02, .03), (0, .13)], G, GLOW, sp, 5, M, o + M @ np.array((x, .55, z)))
        skirt(k, h, .44, [(.3, 1.4), (1.5, 2.9), (-1.4, -.3), (-2.9, -1.5)], main, CLOTH, .008, trim, .11)
# ── 武器
def grip(s, y0, y1, c, r=.0165, n=12): s.tube([(0, y, 0) for y in np.linspace(y0, y1, n)], [r + .002 * (j % 2) for j in range(n)], c, SUIT, W, 10)
def hammer(g):
    s = Skin(); dk, rd, st = "#2d292b", "#9a4238", "#9b938b"; grip(s, -.42, .3, dk, .018, 24); s.lathe([(0, -.49), (.024, -.48), (.032, -.45), (.022, -.42)], st, METAL, W, 10); s.lathe([(.024, .28), (.036, .3), (.036, .4), (.03, .43)], st, METAL, W, 12); c = np.array((0, .53, 0))
    s.block((.13, .15, .2), rd, PLATE, W, None, c, .16)
    for sz in (-1, 1): s.block((.17, .185, .075), dk, METAL, W, None, c + (0, 0, sz * .125), .2); s.block((.15, .16, .03), st, METAL, W, None, c + (0, 0, sz * .172), .2)
    for sx in (-1, 1):
        for z in (-.05, 0, .05): s.block((.006, .1, .018), (1, 1, 1), GLOW, W, None, c + (sx * .067, 0, z))
    s.torus(.03, .008, (1, 1, 1), GLOW, W, FZ, c + (0, .082, 0), 20, 6); [s.lathe([(.016, 0), (.012, .04), (0, .06)], st, METAL, W, 8, None, c + (x, .07, z)) for x in (-.04, .04) for z in (-.06, .06)]
    return s, dict(base=(0, .36, 0), tip=(0, .62, .1), muzzle=(0, .53, .2), grip2=((0, -.27, 0), (0, 1, 0), (0, 0, 1)), bones={}, r=.019)
def feathers(g):
    s = Skin(); wd, bn, st = "#6f8a4a", "#d9cfa8", "#c9ced0"; grip(s, -.06, .06, "#2c3328", .014, 8); s.lathe([(.016, .055), (.026, .07), (.02, .09)], st, METAL, W, 10)
    for j, a in enumerate((-26, -9, 9, 26)):
        M = MZ @ rot((0, 0, 1), a); s.plate([(-.008, .07), (.008, .07), (.03, .16), (.026, .3), (0, .4), (-.022, .27), (-.02, .15)], .007, wd if j % 2 else bn, PLATE, W, M, ((j - 1.5) * .006, 0, 0), bevel=.005, edge=st); s.plate([(-.003, .08), (.003, .08), (.002, .37), (-.002, .37)], .011, (1, 1, 1), GLOW, W, M, ((j - 1.5) * .006, 0, 0), bevel=.001)
    return s, dict(base=(0, .1, 0), tip=(0, .4, 0), muzzle=(0, .32, .06), grip2=((0, 0, 0), (0, 1, 0), (0, 0, 1)), bones={}, r=.015)
def halberd(g):
    s = Skin(); bl, st, dk = "#3f66ab", "#dfe6ef", "#1f2736"; s.tube([(0, y, 0) for y in np.linspace(-.7, .86, 28)], .0145, dk, PLATE, W, 10); [s.lathe([(.0165, y), (.02, y + .01), (.0165, y + .02)], st, METAL, W, 10) for y in (-.5, -.12, .14, .3, .56, .84)]; s.lathe([(0, -.8), (.02, -.74), (.02, -.68)], st, METAL, W, 8)
    q = Skin()
    q.lathe([(.017, .95), (.028, .97), (.028, 1.04), (.017, 1.06)], bl, METAL, W, 12); q.plate([(-.014, 1.05), (.014, 1.05), (.028, 1.13), (0, 1.36), (-.028, 1.13)], .016, st, METAL, W, MZ, bevel=.009, edge="#ffffff")
    out = [(.03 + .17 * math.sin(a), 1.02 + .19 * math.cos(a)) for a in np.linspace(.35, 2.8, 12)] + [(.05 + .07 * math.sin(a), 1.02 + .1 * math.cos(a)) for a in np.linspace(2.6, .6, 9)]; q.plate(out, .014, st, METAL, W, MZ, bevel=.012, edge="#ffffff")
    q.plate([(.07 + .1 * math.sin(a), 1.02 + .13 * math.cos(a)) for a in np.linspace(.6, 2.55, 9)] + [(.07 + .085 * math.sin(a), 1.02 + .115 * math.cos(a)) for a in np.linspace(2.5, .65, 9)], .02, (1, 1, 1), GLOW, W, MZ, bevel=.002); q.plate([(-.02, .97), (-.02, 1.05), (-.13, 1.09), (-.09, 1.01)], .014, st, METAL, W, MZ, bevel=.008); q.plate([(-.012, .9), (.012, .9), (.03, .74), (.0, .68), (-.03, .76)], .02, bl, CLOTH, W, MZ, bevel=.006)
    s.merge(q, np.eye(3) * 1.45, (0, -.56, 0))
    return s, dict(base=(0, .5, 0), tip=(0, 1.32, .12), muzzle=(0, .95, .15), grip2=((0, .42, 0), (0, 1, 0), (0, 0, 1)), bones={}, r=.016)
def sunstaff(g):
    s = Skin(); gd, wh, dk = "#d8a63a", "#f4eedc", "#4a3d2c"; grip(s, -.4, .3, wh, .0145, 18); s.lathe([(0, -.46), (.02, -.44), (.026, -.4), (.015, -.38)], gd, METAL, W, 10); s.lathe([(.016, .28), (.03, .3), (.022, .35), (.03, .37), (.016, .39)], gd, METAL, W, 12); c = np.array((0, .52, 0)); s.torus(.12, .012, gd, METAL, W, None, c, 40, 8); s.torus(.094, .006, (1, 1, 1), GLOW, W, None, c, 36, 6)
    s.lathe([(0, -.045), (.032, -.03), (.045, 0), (.032, .03), (0, .045)], (1, 1, 1), GLOW, W, 14, None, c)
    for j in range(12): a = j * math.pi / 6 + math.pi / 2; d = np.array((math.cos(a), math.sin(a), 0)); l = .1 if j % 2 == 0 else .055; (s.plate([(-.015, 0), (.015, 0), (0, l)], .012, gd if j % 2 else wh, METAL, W, frame(d, (0, 0, 1)), c + d * .128, bevel=.004, edge="#fff6d6") if j != 6 else None)
    return s, dict(base=(0, .4, 0), tip=(0, .74, 0), muzzle=(0, .52, .08), grip2=((0, -.25, 0), (0, 1, 0), (0, 0, 1)), bones={}, r=.016)
def talismans(g):
    s = Skin(); pp, rd, wd = "#f0e2a8", "#b5336a", "#5a3a2a"; grip(s, -.055, .055, wd, .014, 7); s.block((.05, .03, .05), rd, PLATE, W, None, (0, .07, 0)); [s.lathe([(.012, 0), (.012, .04), (0, .045)], "#d9b45a", METAL, W, 8, None, (0, y, 0)) for y in (-.1,)]
    for j, a in enumerate((-38, -19, 0, 19, 38)):
        M = MZ @ rot((0, 0, 1), a); p = ((j - 2) * .005, 0, 0); s.plate([(-.03, .08), (.03, .08), (.032, .31), (0, .325), (-.032, .31)], .003, pp, CLOTH, W, M, p, bevel=.002, edge="#c8a95a")
        for y, w in ((.14, .036), (.18, .024), (.22, .036), (.27, .018)): s.plate([(-w / 2, y), (w / 2, y), (w / 2, y + .008), (-w / 2, y + .008)], .008, (1, 1, 1), GLOW, W, M, p, bevel=.001)
        s.plate([(-.003, .13), (.003, .13), (.003, .285), (-.003, .285)], .008, (1, 1, 1), GLOW, W, M, p, bevel=.001)
    return s, dict(base=(0, .1, 0), tip=(0, .33, 0), muzzle=(0, .26, .06), grip2=((0, 0, 0), (0, 1, 0), (0, 0, 1)), bones={}, r=.015)
def lance(g):
    s = Skin(); st, dk, wh = "#aab5c6", "#2c333f", "#eef2f8"; grip(s, -.1, .1, dk, .018, 10); s.lathe([(0, -.42), (.028, -.4), (.034, -.3), (.026, -.12), (.022, -.1)], st, PLATE, W, 14); s.lathe([(.022, .12), (.115, .14), (.125, .16), (.1, .21), (.05, .3), (.04, .34)], st, METAL, W, 22, None, (0, 0, 0), False); s.torus(.121, .007, (1, 1, 1), GLOW, W, FZ, (0, .16, 0), 30, 6)
    s.lathe([(.045, .3), (.05, .34), (.038, .75), (.024, 1.15), (.012, 1.38), (0, 1.48)], wh, METAL, W, 14)
    for j in range(3): a = j * math.tau / 3; d = np.array((math.cos(a), 0, math.sin(a))); s.tube([d * .049 + (0, .36, 0), d * .038 + (0, .76, 0), d * .025 + (0, 1.13, 0), d * .012 + (0, 1.36, 0)], [.007, .006, .005, .002], (1, 1, 1), GLOW, W, 6); s.plate([(.03, .34), (.09, .3), (.04, .56)], .014, dk, METAL, W, np.column_stack([d, (0, 1, 0), np.cross(d, (0, 1, 0))]), bevel=.005, edge=st)
    return s, dict(base=(0, .4, 0), tip=(0, 1.45, 0), muzzle=(0, 1.3, .03), grip2=((0, -.24, 0), (0, 1, 0), (0, 0, 1)), bones={}, r=.019)
def javelin(g):
    s = Skin(); wd, gn, st = "#7a5a34", "#44734f", "#dfe9df"; b = "w_ammo"; s.tube([(0, y, 0) for y in np.linspace(-.62, .6, 20)], [.0125 + .0015 * math.sin(j * 1.7) for j in range(20)], wd, PLATE, b, 8); [s.torus(.0165, .004, gn, CLOTH, b, FZ, (0, y, 0), 14, 6) for y in np.linspace(-.05, .07, 8)]
    s.lathe([(.014, .57), (.026, .6), (.018, .66)], gn, METAL, b, 10); s.plate([(-.012, .64), (.012, .64), (.042, .74), (.02, .86), (0, .96), (-.02, .86), (-.042, .74)], .014, st, METAL, b, MZ, bevel=.011, edge="#ffffff"); s.plate([(-.004, .67), (.004, .67), (.004, .87), (0, .9), (-.004, .87)], .019, (1, 1, 1), GLOW, b, MZ, bevel=.001)
    for j in range(3): a = j * math.tau / 3; d = np.array((math.cos(a), 0, math.sin(a))); s.plate([(.01, -.6), (.055, -.64), (.05, -.5), (.01, -.44)], .006, gn, CLOTH, b, np.column_stack([d, (0, 1, 0), np.cross(d, (0, 1, 0))]), bevel=.003)
    return s, dict(base=(0, .5, 0), tip=(0, .95, 0), muzzle=(0, .85, 0), grip2=((0, -.2, 0), (0, 1, 0), (0, 0, 1)), bones={b: (W, (0, 0, 0))}, r=.014)
WEAPONS = [hammer, feathers, halberd, sunstaff, talismans, lance, javelin]
