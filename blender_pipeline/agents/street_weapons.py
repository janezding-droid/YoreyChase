"""街區其餘 17 位的武器。局部座標：原點＝握把中心，Y 沿握把朝上，Z 朝前（指節方向）。造型對應右鋭特攻首領的武器設定。"""
from weapons import *
G = (1, 1, 1); ST, WD, DK = "#b9c2ce", "#6e4a2c", "#26232b"
def info(base, tip, muzzle=None, g2=(0, -.25, 0), r=.017, bones=None): return dict(base=base, tip=tip, muzzle=muzzle or tip, grip2=(g2, (0, 1, 0), (0, 0, 1)), bones=bones or {}, r=r)
def pole(s, y0, y1, c, r=.0155, cap=None):
    n = max(10, int((y1 - y0) * 26)); s.tube([(0, y, 0) for y in np.linspace(y0, y1, n)], [r + .0018 * (j % 2) for j in range(n)], c, SUIT, W, 10)
    if cap: s.lathe([(0, y0 - .06), (r * 1.4, y0 - .045), (r * 1.7, y0 - .02), (r * 1.1, y0)], cap, METAL, W, 8)
def rock_mesh(s, r, c, col, seed, sy=1., glow=True, mat=PLATE):
    import bmesh as bmm
    bm = bmm.new(); bmm.ops.create_icosphere(bm, subdivisions=2, radius=1); q = np.random.default_rng(seed); v = np.array([tuple(p.co) for p in bm.verts]); f = [[p.index for p in a.verts] for a in bm.faces]; bm.free(); v *= (1 + q.uniform(-.13, .1, (len(v), 1))) * r * np.array((1, sy, 1)); s.add(v + c, f, [tuple(min(1, a * q.uniform(.75, 1.2)) for a in srgb(col)) for _ in f], mat, W)
    if glow:
        for _ in range(7): d = unit(q.standard_normal(3)); s.block((r * .4, r * .08, r * .14), G, GLOW, W, frame(d, (.3, .5, 1)), np.asarray(c) + d * (1, sy, 1) * r * .97)
def flame(s, c, h, r, n=7):
    for j in range(n):
        a = j * math.tau / max(1, n - 1); k = 0 if j == n - 1 else 1; o = np.array(c) + np.array((math.cos(a), 0, math.sin(a))) * r * .6 * k; l = h * (1 if not k else .55 + .25 * (j % 2))
        s.tube([o + np.array((math.cos(a) * r * .5 * k * math.sin(t * 2.6), l * t, math.sin(a) * r * .5 * k * math.sin(t * 2.6))) for t in np.linspace(0, 1, 6)], [r * .42 * q for q in (.7, 1, .85, .55, .28, .04)], G, GLOW, W, 6)
# ── 長柄與重武器
def ram(p):
    s = Skin(); m, a, t = p["main"], p["accent"], p["trim"]; pole(s, -.42, .2, DK, .02, t); s.tube([(0, y, 0) for y in np.linspace(.12, .98, 10)], [.062, .07, .07, .066, .07, .07, .066, .07, .07, .062], WD, PLATE, W, 12)
    for y in (.2, .46, .72, .95): s.torus(.073, .011, t, METAL, W, FZ, (0, y, 0), 22, 6)
    s.loft([[(x, y, z) for x, z in superring(0, 0, r, r * 1.1, r * 1.1, 16, 3)] for y, r in ((.94, .07), (.98, .1), (1.1, .098), (1.18, .06), (1.3, .012))], "#7f8896", METAL, W)
    for sx in (-1, 1): s.tube([(sx * (.09 + .11 * math.sin(u * 1.7)), 1.03 + .2 * u, .02 - .05 * u) for u in np.linspace(0, 1, 7)], [.028 * (1 - u) + .003 for u in np.linspace(0, 1, 7)], "#e6dcc4", METAL, W, 8); s.block((.006, .09, .03), G, GLOW, W, None, (sx * .1, 1.06, 0))
    return s, info((0, .4, 0), (0, 1.3, 0), g2=(0, -.24, 0), r=.021)
def axe(p):
    s = Skin(); t = p["trim"]; pole(s, -.46, .62, WD, .019, ST); s.lathe([(.03, .44), (.042, .47), (.042, .66), (.03, .7), (0, .78)], DK, METAL, W, 12)
    for sg, k in ((1, 1.), (-1, .82)):
        arc = [(sg * (.05 + .235 * k * math.sin(a)), .57 + .27 * k * math.cos(a)) for a in np.linspace(.18, 2.96, 13)]; s.plate([(sg * .02, .5), (sg * .02, .64)] + arc if sg > 0 else [(sg * .02, .64), (sg * .02, .5)] + arc[::-1], .026, ST, METAL, W, MZ, bevel=.016, edge="#f2f6fc")
        s.plate([(sg * (.05 + .16 * k * math.sin(a)), .57 + .17 * k * math.cos(a)) for a in np.linspace(.5, 2.64, 8)] + [(sg * (.05 + .145 * k * math.sin(a)), .57 + .15 * k * math.cos(a)) for a in np.linspace(2.6, .54, 8)], .032, G, GLOW, W, MZ, bevel=.002)
    for y in (.3, .36): s.torus(.024, .006, t, METAL, W, FZ, (0, y, 0), 16, 6)
    return s, info((0, .36, 0), (0, .6, .28), (0, .57, .3), r=.02)
def maul(p):
    s = Skin(); pole(s, -.44, .36, WD, .019, p["trim"]); c = np.array((0, .54, 0)); s.lathe([(.024, .3), (.036, .32), (.036, .4)], p["trim"], METAL, W, 12); rock_mesh(s, .15, c, "#74a78a", 5, .86)
    for M in (np.eye(3), rot((0, 1, 0), 90)): s.torus(.148, .012, p["trim"], METAL, W, M, c, 30, 6, .8)
    s.plate([(-.016, .1), (.016, .1), (.016, .3), (0, .36), (-.016, .3)], .01, "#e8fff4", METAL, W, FZ @ rot((0, 1, 0), 0), c, bevel=.004)
    return s, info((0, .34, 0), (0, .68, .1), (0, .54, .2), r=.02)
def spear(p):
    s = Skin(); t = p["trim"]; pole(s, -.78, .78, DK, .0145, t); s.lathe([(.016, .74), (.03, .77), (.022, .84), (.028, .87), (.014, .9)], t, METAL, W, 12)
    s.plate([(-.014, .88), (.014, .88), (.05, 1.0), (.024, 1.2), (0, 1.36), (-.024, 1.2), (-.05, 1.0)], .02, ST, METAL, W, MZ, bevel=.015, edge="#f6f8fd"); s.plate([(-.005, .93), (.005, .93), (.005, 1.2), (0, 1.26), (-.005, 1.2)], .026, G, GLOW, W, MZ, bevel=.001)
    for sg in (-1, 1): s.plate([(sg * .02, .86), (sg * .05, .9), (sg * .13, 1.03), (sg * .1, .9), (sg * .04, .82)][::sg], .014, ST, METAL, W, MZ, bevel=.006, edge="#ffffff")
    for j in range(9): a = j * .7; s.plate([(-.011, 0), (.011, 0), (.007, -.15), (0, -.18), (-.007, -.15)], .004, p["main"], CLOTH, W, frame((math.cos(a) * .22, 1, math.sin(a) * .22), (math.cos(a), 0, math.sin(a))), (.02 * math.cos(a), .8, .02 * math.sin(a)), bevel=.002, edge=t)
    return s, info((0, .4, 0), (0, 1.36, 0), g2=(0, -.3, 0), r=.016)
def beacon(p):
    s = Skin(); t = p["trim"]; pole(s, -.52, .56, "#3a201a", .0175, t); s.lathe([(.02, .5), (.05, .54), (.1, .66), (.108, .7), (.092, .7), (.05, .58)], "#4a4246", METAL, W, 14, None, (0, 0, 0), False)
    for j in range(6): a = j * math.tau / 6; s.tube([(.045 * math.cos(a), .54, .045 * math.sin(a)), (.115 * math.cos(a), .68, .115 * math.sin(a)), (.095 * math.cos(a), .8, .095 * math.sin(a))], [.008, .009, .003], t, METAL, W, 6)
    flame(s, (0, .64, 0), .4, .085); s.plate([(.03, .44), (.1, .5), (.21, .47), (.17, .36), (.2, .25), (.09, .28), (.03, .34)], .02, ST, METAL, W, MZ, bevel=.013, edge="#ffffff"); s.plate([(-.03, .44), (-.14, .47), (-.1, .4), (-.03, .36)], .018, ST, METAL, W, MZ, bevel=.01, edge="#ffffff")
    return s, info((0, .36, 0), (0, .98, 0), (0, .8, .1), r=.018)
# ── 法杖與單手器
def wisteria(p):
    s = Skin(); v = "#6a4a3a"; t = p["trim"]; s.tube([(.008 * math.sin(y * 14), y, .008 * math.cos(y * 11)) for y in np.linspace(-.44, .34, 26)], [.0155 + .003 * math.sin(j * 1.9) for j in range(26)], v, PLATE, W, 8)
    C = [np.array((0, .34 + .26 * math.sin(a * 1.2), .15 * (1 - math.cos(a * 1.5)) - .02 * a)) for a in np.linspace(0, 1.9, 14)]; s.tube(C, [.017 * (1 - j / 16) for j in range(14)], v, PLATE, W, 8); e = C[-1]
    for k, o in enumerate((C[8], C[10], C[12], e)):
        for j in range(7): r = .026 * (1 - j / 9); y = -.02 - .034 * j; [s.lathe([(0, -r), (r, 0), (0, r)], G if (j + m) % 3 == 0 else [t, p["main"]][m % 2], GLOW if (j + m) % 3 == 0 else CLOTH, W, 5, None, o + np.array((.017 * math.cos(m * 2.1 + j), y, .017 * math.sin(m * 2.1 + j)))) for m in range(3)]
    s.lathe([(0, -.05), (.038, 0), (0, .05)], G, GLOW, W, 8, None, (0, .47, .07))
    return s, info((0, .36, 0), (0, .62, .1), (0, .5, .14), r=.017)
def monkstaff(p):
    s = Skin(); t = p["trim"]; pole(s, -.6, .6, "#5a2c18", .0175)
    for sg in (-1, 1): s.lathe([(.02, sg * .46), (.03, sg * .48), (.03, sg * .66), (.02, sg * .69), (0, sg * .7)][::sg], t, METAL, W, 14); [s.torus(.032, .006, "#fff0b8", METAL, W, FZ, (0, sg * y, 0), 18, 6) for y in (.5, .64)]; s.torus(.033, .007, G, GLOW, W, FZ, (0, sg * .57, 0), 18, 6)
    return s, info((0, .3, 0), (0, .7, 0), (0, .57, .06), g2=(0, -.27, 0), r=.019)
def saber(p, sx=1):
    s = Skin(); t = p["trim"]; s.tube([(0, y, 0) for y in np.linspace(-.11, .1, 10)], [.0145 + .002 * (j % 2) for j in range(10)], DK, SUIT, W, 10); s.lathe([(0, -.15), (.022, -.14), (.018, -.11)], t, METAL, W, 8); s.lathe([(.02, .1), (.052, .11), (.052, .122), (.02, .13)], t, METAL, W, 14)
    b = [(.03 - .02 * u + .19 * u * u, .13 + .74 * u) for u in np.linspace(0, 1, 9)]; a = [(-.022 + .02 * u + .19 * u * u - .022 * math.sin(u * 3.1), .13 + .72 * u) for u in np.linspace(0, .96, 9)]; bl = [(-z, y) for z, y in b] ; ak = [(-z, y) for z, y in a]
    s.plate(bl + ak[::-1], .014, "#dfe8ee", METAL, W, MZ, bevel=.009, edge="#ffffff"); m = [((x1 + x2) / 2, (y1 + y2) / 2) for (x1, y1), (x2, y2) in zip(bl, ak)][:-1]; s.plate([(x - .003, y) for x, y in m] + [(x + .004, y) for x, y in m[::-1]], .018, G, GLOW, W, MZ, bevel=.0005)
    return s, info((0, .16, 0), (0, .87, -.2), (0, .6, -.05), g2=(0, -.08, 0), r=.0155)
def tome(p):
    s = Skin(); t = p["trim"]; s.block((.03, .15, .03), DK, SUIT, W, None, (0, 0, 0)); c = np.array((0, .17, .07))
    for sg in (-1, 1): M = rot((1, 0, 0), 62) @ rot((0, 1, 0), sg * 14); s.block((.17, .03, .23), "#e8dfcc", CLOTH, W, M, c + (sg * .088, .012, .0), .05); s.block((.185, .014, .25), p["main"], PLATE, W, M, c + (sg * .09, -.012, -.012), .1); [s.block((.11 if j % 2 else .08, .004, .008), G, GLOW, W, M, c + (sg * .088, .012, 0) + M @ np.array((0, .017, -.07 + .035 * j))) for j in range(5)]
    for j in range(5): a = j * math.tau / 5; M = rot((0, 0, 1), 20 * math.sin(a)); s.plate([(-.022, 0), (.022, 0), (.022, .09), (0, .1), (-.022, .09)], .003, "#f0e2a8", CLOTH, W, M, c + (.16 * math.cos(a), .15 + .05 * math.sin(a * 2), .1 + .09 * math.sin(a)), bevel=.002, edge=t); s.block((.006, .06, .006), G, GLOW, W, M, c + (.16 * math.cos(a), .2 + .05 * math.sin(a * 2), .1 + .09 * math.sin(a)))
    return s, info((0, .1, 0), (0, .36, .1), (0, .3, .16), g2=(0, 0, 0), r=.017)
def scepter(p):
    s = Skin(); t = p["trim"]; pole(s, -.42, .32, "#5a3a1a", .017, t); s.lathe([(.018, .28), (.045, .32), (.03, .36), (.05, .39), (.02, .42)], t, METAL, W, 14); c = np.array((0, .52, 0)); s.lathe([(0, -.075), (.05, -.04), (.062, 0), (.05, .04), (0, .085)], G, GLOW, W, 8, None, c)
    for j in range(6): a = j * math.tau / 6; d = np.array((math.cos(a), 0, math.sin(a))); s.plate([(.02, -.13), (.07, -.1), (.115, .0), (.1, .12), (.06, .2), (.075, .09), (.082, .0), (.05, -.07)], .016, t, METAL, W, np.column_stack([d, (0, 1, 0), np.cross(d, (0, 1, 0))]), c, bevel=.006, edge="#fff3c8")
    return s, info((0, .36, 0), (0, .74, 0), (0, .52, .13), r=.018)
def handbell(p):
    s = Skin(); br, t = "#8a7448", p["trim"]; pole(s, -.4, .3, "#3a2e2a", .019, br); s.lathe([(.022, .28), (.036, .3), (.036, .36), (.02, .38)], br, METAL, W, 12)
    c = np.array((0, .4, .02)); s.lathe([(.0, .3), (.06, .29), (.1, .24), (.125, .14), (.14, .02), (.17, -.1), (.215, -.17), (.215, -.2), (.19, -.2), (.15, -.1), (.12, .1), (0, .2)], br, METAL, W, 24, rot((1, 0, 0), -62), c + (0, .02, .12), False); M = rot((1, 0, 0), -62)
    for y, r in ((.17, .122), (.02, .145), (-.12, .182)): s.torus(r, .009, "#c8ac68", METAL, W, M @ FZ, c + (0, .02, .12) + M @ np.array((0, y, 0)), 32, 6)
    s.torus(.2, .01, G, GLOW, W, M @ FZ, c + (0, .02, .12) + M @ np.array((0, -.2, 0)), 32, 6)
    for j in range(6): a = j * math.tau / 6; d = M @ np.array((math.cos(a), 0, math.sin(a))); s.block((.012, .1, .01), G, GLOW, W, frame(M @ np.array((0, 1, 0)), d), c + (0, .02, .12) + d * .16 + M @ np.array((0, -.05, 0)))
    s.lathe([(0, -.02), (.036, .0), (.036, .06), (0, .09)], "#3a3440", METAL, "w_ammo", 12, M, c + (0, .02, .12) + M @ np.array((0, -.25, 0)))
    return s, info((0, .3, 0), (0, .55, .1), (0, .3, .4), g2=(0, -.27, 0), r=.02, bones={"w_ammo": (W, tuple(c + (0, .02, .12)))})
def bow(p):
    s = Skin(); t = p["trim"]; m = p["main"]; s.tube([(0, y, 0) for y in np.linspace(-.075, .075, 9)], [.0165 + .002 * (j % 2) for j in range(9)], DK, SUIT, W, 10)
    for sg in (-1, 1):
        P = [np.array((0, sg * (.07 + .56 * u), .05 * math.sin(u * 3.1) - .2 * u * u + .1 * max(0, u - .82) / .18 * .8)) for u in np.linspace(0, 1, 13)]; s.tube(P, [.02 * (1 - u * .72) for u in np.linspace(0, 1, 13)], WD, PLATE, W, 8); s.tube([q + (0, 0, .013) for q in P[2:10]], .0055, G, GLOW, W, 6)
        for u in (1, 4, 8): s.torus(.021 - .0012 * u, .005, t, METAL, W, FZ, P[u], 12, 5)
        s.plate([(.0, .1), (.055, .16), (.07, .3), (.03, .26)] if sg > 0 else [(.0, -.1), (.03, -.26), (.07, -.3), (.055, -.16)], .012, m, PLATE, W, MZ @ np.diag([-1., 1, -1]) if False else np.array([[0, 0, 1.], [0, 1, 0], [1, 0, 0]]), (0, 0, .01), bevel=.004, edge=t); s.tube([P[-1], (0, 0, -.2)], .0026, "#f3ead2", METAL, W, 5)
    s.tube([(0, 0, -.2), (0, 0, .34)], .0055, WD, PLATE, W, 6); s.lathe([(.017, 0), (0, .07)], G, GLOW, W, 6, FZ, (0, 0, .33)); [s.plate([(0, 0), (.022, -.02), (.022, .05), (0, .07)], .003, t, CLOTH, W, np.column_stack([(math.cos(a), math.sin(a), 0), (0, 0, 1), (math.sin(a), -math.cos(a), 0)]), (0, 0, -.19), bevel=.001) for a in (0, 2.09, 4.19)]
    return s, info((0, .1, 0), (0, 0, .4), (0, 0, .4), g2=(0, 0, -.18), r=.018)
def horn(p):
    s = Skin(); t = p["trim"]; C = [np.array((0, .02 + .34 * math.sin(u * 1.9), -.13 + .52 * u * u)) for u in np.linspace(0, 1, 12)]; s.loft([[c + r * (np.array((1, 0, 0)) * math.cos(a) + unit(np.cross(unit(d), (1, 0, 0))) * math.sin(a)) for a in np.linspace(0, math.tau, 16, False)] for c, d, r in zip(C, np.gradient(np.array(C), axis=0), np.linspace(.013, 1, 12) ** 1.5 * .1 + .013)], "#d8c49a", PLATE, W)
    for j in (3, 7, 10): d = unit(C[j] - C[j - 1]); s.torus((j / 11) ** 1.5 * .1 + .019, .009, t, METAL, W, np.column_stack([(1, 0, 0), np.cross(d, (1, 0, 0)), d]), C[j], 22, 6)
    d = unit(C[-1] - C[-2]); s.torus(.112, .011, t, METAL, W, np.column_stack([(1, 0, 0), np.cross(d, (1, 0, 0)), d]), C[-1], 28, 6); s.lathe([(0, 0), (.095, .002)], G, GLOW, W, 20, frame(d, (1, 0, 0)), C[-1] + d * .002, False); s.tube([(0, y, 0) for y in np.linspace(-.07, .08, 7)], .017, DK, SUIT, W, 8)
    return s, info((0, .1, 0), tuple(C[-1]), g2=(0, 0, 0), r=.018)
def hookchain(p):
    s, i = flail("#fff"); s = Skin(); t = p["trim"]; g = "#8d9a98"; s.tube([(0, y, 0) for y in np.linspace(-.18, .2, 12)], [.017 + .003 * (j % 2) for j in range(12)], DK, SUIT, W, 10); s.lathe([(0, -.24), (.03, -.22), (.022, -.19)], t, METAL, W, 8); s.lathe([(.02, .19), (.034, .22), (.034, .28), (.02, .33)], t, METAL, W, 12); y = .335
    for j in range(5): s.torus(.028, .0095, g, METAL, f"w_chain{j + 1}", np.eye(3) if j % 2 else rot((0, 1, 0), 90), (0, y + .028, 0), 14, 7); y += .055
    b = "w_ball"; s.lathe([(.016, y), (.034, y + .02), (.034, y + .07), (.02, y + .1)], t, METAL, b, 12); s.torus(.037, .007, G, GLOW, b, FZ, (0, y + .045, 0), 18, 6)
    for a in (0, 120, 240): M = rot((0, 1, 0), a); s.tube([M @ np.array((0, y + .08 + .17 * math.sin(u * 1.7), .02 + .15 * (1 - math.cos(u * 2.3)))) for u in np.linspace(0, 1.5, 10)], [.017 * (1 - .085 * j) for j in range(10)], ST, METAL, b, 7)
    return s, i
def tower(p):
    s = Skin(); m, a, t = p["main"], p["accent"], p["trim"]; s.tube([(0, y, 0) for y in np.linspace(-.09, .09, 9)], .017, DK, SUIT, W, 8); [s.block((.03, .03, .08), DK, METAL, W, None, (0, y, .04)) for y in (-.1, .1)]
    S = lambda u, v: np.array((.27 * u * (1 - .28 * max(0, -v) ** 3), .52 * v - .06, .12 - .06 * u * u)); s.patch(S, -1, 1, -1, 1, 8, 12, .026, m, PLATE, W, edge=t); s.patch(lambda u, v: S(u * .66, v * .78), -1, 1, -1, 1, 6, 8, .014, a, PLATE, W, off=.027, edge=t)
    s.patch(lambda u, v: S(u * .07, v * .97), -1, 1, -1, 1, 2, 10, .014, t, METAL, W, off=.04); s.patch(lambda u, v: S(u * .95, .16 + v * .05), -1, 1, -1, 1, 8, 1, .014, t, METAL, W, off=.04); [s.plate([(r * math.cos(q), r * math.sin(q)) for q in np.linspace(.5236, 6.8068, 6, False)], .03, c, k, W, None, (0, .023, z), bevel=.006) for r, c, k, z in ((.095, "#3a3f3a", METAL, .175), (.06, G, GLOW, .186))]
    for sx in (-1, 1): [s.lathe([(.022, 0), (.014, .015), (0, .06)], ST, METAL, W, 6, FZ, S(sx * .8, v) + (0, 0, .026)) for v in (-.55, -.1, .45, .8)]
    return s, info((0, -.4, .12), (0, .46, .14), (0, .03, .25), g2=(0, 0, 0), r=.018)
