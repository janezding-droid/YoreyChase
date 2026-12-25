"""前六把專屬武器。區域座標：原點為握把中心，Y 沿握把朝上，Z 為前方（指節方向）。"""
from kit import *
MZ = np.array([[0, 0, -1.], [0, 1, 0], [1, 0, 0]])      # 輪廓 (x,y)→(z,y)，厚度沿 X
FZ = np.array([[1, 0, 0], [0, 0, -1.], [0, 1, 0]])      # Y→Z（沿前方放樣）
W = "weapon"
def sword(g):
    s = Skin(); st, dk, tr = "#c9ced8", "#2a2d37", "#b8322f"
    s.tube([(0, y, 0) for y in np.linspace(-.13, .115, 12)], [.0155 + .0025 * (i % 2) for i in range(12)], dk, SUIT, W, 10)
    s.lathe([(.0, -.185), (.02, -.18), (.027, -.16), (.021, -.14), (.016, -.13)], tr, METAL, W, 8)
    s.plate([(-.1, .178), (-.045, .135), (.045, .135), (.13, .2), (.06, .172), (.034, .19), (-.034, .19), (-.06, .165)], .022, st, METAL, W, MZ, bevel=.012, edge="#eef1f7")
    s.plate([(-.022, .128), (.022, .128), (.016, .19), (-.016, .19)], .03, tr, PLATE, W, MZ, bevel=.006)
    # 劍身：中央鏤空能量槽，前刃較寬
    s.plate([(-.034, .2), (-.008, .2), (-.008, .9), (0, .98), (-.012, 1.05), (-.03, .92)], .015, st, METAL, W, MZ, bevel=.009, edge="#f4f7fd")
    s.plate([(.008, .2), (.046, .2), (.04, .34), (.05, .4), (.043, .86), (-.012, 1.06), (.002, .98), (.008, .9)], .017, st, METAL, W, MZ, bevel=.012, edge="#f4f7fd")
    s.plate([(-.0075, .2), (.0075, .2), (.0075, .895), (0, .965), (-.0075, .895)], .009, (1, 1, 1), GLOW, W, MZ, bevel=.002)
    return s, dict(base=(0, .22, 0), tip=(0, 1.05, -.01), muzzle=(0, .6, 0), grip2=((0, -.095, 0), (0, 1, 0), (0, 0, 1)), bones={}, r=.017)
def flail(g):
    s = Skin(); gd, dk, st = "#d9a441", "#2c2a2c", "#b9b4a8"
    s.tube([(0, y, 0) for y in np.linspace(-.2, .2, 14)], [.018 + .003 * (i % 2) for i in range(14)], dk, SUIT, W, 10)
    s.lathe([(.0, -.27), (.026, -.262), (.034, -.235), (.024, -.205), (.02, -.2)], gd, METAL, W, 10); s.lathe([(.022, .19), (.032, .2), (.034, .26), (.042, .275), (.042, .3), (.028, .325), (0, .33)], gd, METAL, W, 12)
    s.torus(.036, .006, (1, 1, 1), GLOW, W, FZ, (0, .25, 0), 20, 6)
    n, y, bones = 5, .335, {}
    for i in range(n):
        b = f"w_chain{i + 1}"; bones[b] = (W if i == 0 else f"w_chain{i}", (0, y, 0)); M = np.eye(3) if i % 2 else rot((0, 1, 0), 90); s.torus(.026, .0085, st, METAL, b, M, (0, y + .028, 0), 14, 7); y += .055
    b = "w_ball"; bones[b] = (f"w_chain{n}", (0, y, 0)); c = np.array((0, y + .15, 0)); R = .118
    s.lathe([(R * math.sin(a) or .001, -R * math.cos(a)) for a in np.linspace(.12, math.pi - .12, 11)], "#6d5f4c", METAL, b, 18, None, c)
    for M in (np.eye(3), rot((1, 0, 0), 90), rot((0, 0, 1), 90)): s.torus(R * 1.02, .016, gd, METAL, b, M, c, 28, 6)
    for i in range(18):
        a = i * 2.39996; h = 1 - 2 * (i + .5) / 18; q = math.sqrt(1 - h * h); d = np.array((q * math.cos(a), h, q * math.sin(a)))
        if h < -.9: continue
        s.lathe([(.03, 0), (.024, .012), (.0, .078)], st, METAL, b, 6, frame(d, (0, .1, 1) if abs(d[2]) < .9 else (1, 0, 0)), c + d * R * .93)
    for i in range(8):
        a = i * math.pi / 4 + math.pi / 8; d = np.array((math.cos(a), 0, math.sin(a))); s.block((.03, .05, .012), (1, 1, 1), GLOW, b, frame((0, 1, 0), d), c + d * (R + .003) + (0, .045 * (-1) ** i, 0))
    return s, dict(base=(0, .4, 0), tip=(0, y + .26, 0), muzzle=(0, y + .15, 0), grip2=((0, -.145, 0), (0, 1, 0), (0, 0, 1)), bones=bones, r=.02, tipbone=b)
def crossbow(g):
    s = Skin(); wh, dk, cy = "#c5d0d8", "#262c36", "#3d8fa8"
    s.plate([(-.026, -.07), (.012, -.075), (.022, .035), (-.02, .035)], .032, dk, SUIT, W, MZ, bevel=.008)
    s.plate([(-.33, -.03), (-.31, .085), (-.12, .1), (.2, .1), (.36, .085), (.36, .055), (.12, .035), (-.06, .03), (-.17, .02), (-.28, -.05)], .05, wh, PLATE, W, MZ, bevel=.012, edge="#eef6fb")
    s.plate([(-.34, -.05), (-.31, -.045), (-.3, .09), (-.335, .09)], .06, dk, DARK, W, MZ, bevel=.006); s.plate([(.04, .03), (.3, .05), (.3, .065), (.04, .045)], .058, cy, PLATE, W, MZ, bevel=.004)
    s.block((.03, .03, .5), dk, METAL, W, None, (0, .112, .12)); s.block((.011, .008, .46), (1, 1, 1), GLOW, W, None, (0, .129, .13))
    s.plate([(.17, -.055), (.21, -.055), (.225, .045), (.16, .045)], .034, dk, SUIT, W, MZ, bevel=.007)          # 前握把
    s.torus(.02, .0045, dk, METAL, W, MZ, (0, .005, .035), 14, 6)
    # 瞄具
    s.loft([[(r * math.cos(a), .185 + r * math.sin(a), z) for a in np.linspace(0, math.tau, 14, False)] for r, z in ((.018, -.07), (.022, -.066), (.022, -.035), (.016, -.025), (.016, .05), (.024, .065), (.026, .1), (.021, .104))], dk, METAL, W); s.block((.02, .05, .03), dk, METAL, W, None, (0, .145, 0))
    s.lathe([(.0, 0), (.018, .001)], (1, 1, 1), GLOW, W, 14, FZ @ np.diag([1, 1, 1.]), (0, .185, .105), False)
    s.block((.075, .06, .07), dk, METAL, W, None, (0, .085, .37)); bones = {"w_slide": (W, (0, .13, .06)), "w_ammo": (W, (0, .135, .2))}
    for sx, b in ((1, "w_limb_l"), (-1, "w_limb_r")):
        bones[b] = (W, (sx * .035, .085, .38)); P = [np.array((sx * (.03 + .36 * t), .085 + .02 * math.sin(t * 3), .38 + .06 * math.sin(t * 2.4) - .1 * t * t)) for t in np.linspace(0, 1, 9)]
        s.loft([[p + np.array((0, y * (1 - .55 * i / 8), z * (1 - .5 * i / 8))) for y, z in ((-.024, -.013), (-.024, .013), (0, .02), (.024, .013), (.024, -.013), (0, -.018))] for i, p in enumerate(P)], wh, METAL, b)
        s.loft([[p + np.array((0, y * (1 - .4 * i / 7), .015 + z)) for y, z in ((-.006, 0), (-.006, .008), (.006, .008), (.006, 0))] for i, p in enumerate(P[1:])], (1, 1, 1), GLOW, b); s.lathe([(.016, -.03), (.02, -.01), (.02, .01), (.016, .03)], dk, METAL, b, 10, None, P[-1])
        e = P[-1]; s.tube([e, (0, .13, .06)], .0028, "#e7fbff", METAL, [{b: 1.}, {"w_slide": 1.}], 5)
    s.block((.05, .022, .035), cy, METAL, "w_slide", None, (0, .134, .055)); s.tube([(.03, .134, .055), (.062, .134, .055)], .007, dk, METAL, "w_slide", 8)
    b = "w_ammo"; s.lathe([(.006, 0), (.006, .3), (.017, .305), (.0, .37)], wh, METAL, b, 8, FZ.T.T @ np.eye(3), (0, .137, .08)); s.lathe([(.0095, .05), (.0095, .26)], (1, 1, 1), GLOW, b, 8, FZ, (0, .137, .08), False)
    return s, dict(base=(0, .1, -.2), tip=(0, .137, .46), muzzle=(0, .137, .47), grip2=((0, -.005, .19), (0, 1, .1), (0, -.1, 1)), bones=bones, r=.02)
def launcher(g):
    s = Skin(); og, dk, st = "#c96a2b", "#33302f", "#8d8880"
    s.plate([(-.028, -.075), (.012, -.08), (.024, .03), (-.02, .03)], .036, dk, SUIT, W, MZ, bevel=.008)
    ring = lambda r, z, k=1.: [(r * math.cos(a), .15 + r * math.sin(a) * k, z) for a in np.linspace(0, math.tau, 20, False)]
    s.loft([ring(.07, -.3), ring(.095, -.27), ring(.095, -.12), ring(.08, -.1), ring(.08, .06), ring(.105, .1)], og, PLATE, W); s.loft([ring(.075, -.34), ring(.082, -.335), ring(.082, -.3)], dk, METAL, W)
    for z, r in ((-.2, .098), (-.02, .084)): s.torus(r, .012, dk, METAL, W, None, (0, .15, z), 24, 6)
    s.torus(.128, .024, og, PLATE, W, None, (0, .15, .15), 30, 10); s.torus(.15, .007, (1, 1, 1), GLOW, W, None, (0, .15, .15), 30, 6)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2; d = np.array((math.cos(a), math.sin(a), 0)); p = np.array((0, .15, 0)); s.plate([(.1, .05), (.17, .16), (.165, .34), (.13, .36), (.135, .22), (.1, .14)], .03, st, METAL, W, np.column_stack([d, (0, 0, 1), np.cross(d, (0, 0, 1))]), p, bevel=.008); s.tube([p + d * .1 + (0, 0, -.1), p + d * .115 + (0, 0, .08)], .012, st, METAL, W, 8)
    s.plate([(.13, -.03), (.17, -.03), (.18, .06), (.12, .06)], .036, dk, SUIT, W, MZ, bevel=.008); s.block((.05, .07, .3), dk, METAL, W, None, (0, .06, .02))
    # 熔岩巨礫
    import bmesh as bmm
    bm = bmm.new(); bmm.ops.create_icosphere(bm, subdivisions=2, radius=1); r = np.random.default_rng(3); v = np.array([tuple(p.co) for p in bm.verts]); f = [[p.index for p in q.verts] for q in bm.faces]; bm.free(); v *= (1 + r.uniform(-.14, .1, (len(v), 1))) * .098; c = np.array((0, .15, .25))
    s.add(v + c, f, [tuple(q * r.uniform(.75, 1.2) for q in srgb("#6b5d52")) for _ in f], PLATE, "w_ammo"); s.add(v * .955 + c, f, (1, 1, 1), GLOW, "w_ammo")
    for k in range(7): d = unit(r.standard_normal(3)); s.block((.03, .008, .018), (1, 1, 1), GLOW, "w_ammo", frame(d, (.3, .5, 1)), c + d * .094)
    return s, dict(base=(0, .15, -.2), tip=(0, .15, .3), muzzle=(0, .15, .36), grip2=((0, .015, .15), (0, 1, .1), (0, -.1, 1)), bones={"w_ammo": (W, tuple(c)), "w_slide": (W, (0, .15, -.3))}, r=.021)
def bell(g):
    s = Skin(); pu, dk, gd = "#6a4f8f", "#2b2735", "#c2a15a"
    s.tube([(0, y, 0) for y in np.linspace(-.42, .3, 20)], [.0155 + .002 * (i % 2) for i in range(20)], dk, SUIT, W, 10); s.lathe([(0, -.5), (.02, -.48), (.03, -.45), (.018, -.42)], gd, METAL, W, 8); s.lathe([(.02, .29), (.032, .3), (.036, .36), (.024, .37)], gd, METAL, W, 12)
    # 鐘口朝前的鐘槌頭
    c = np.array((0, .47, 0)); prof = [(0, -.17), (.035, -.165), (.06, -.14), (.075, -.09), (.082, -.02), (.096, .06), (.13, .125), (.142, .14), (.14, .152), (.125, .15), (.088, .06), (.07, -.05), (0, -.1)]
    s.lathe(prof, pu, METAL, W, 26, FZ, c, False)
    for r, z in ((.079, -.06), (.09, .035)): s.torus(r, .008, gd, METAL, W, None, c + (0, 0, z), 28, 6)
    s.torus(.129, .008, (1, 1, 1), GLOW, W, None, c + (0, 0, .153), 30, 6); s.lathe([(0, .02), (.07, .021)], (1, 1, 1), GLOW, W, 20, FZ, c, False); s.lathe([(0, .05), (.026, .06), (.03, .09), (.0, .115)], gd, METAL, "w_ammo", 12, FZ, c)
    s.lathe([(.035, 0), (.045, .03), (.03, .06), (0, .13)], gd, METAL, W, 10, FZ @ np.diag([1, -1, -1.]), c - (0, 0, .16))
    for sx in (-1, 1): s.plate([(0, .34), (.05, .38), (.11, .5), (.1, .62), (.08, .6), (.085, .5), (.03, .41)], .018, gd, METAL, W, np.array([[sx, 0, 0], [0, 1, 0], [0, 0, sx]], float), bevel=.005)
    return s, dict(base=(0, .35, 0), tip=(0, .62, 0), muzzle=(0, .47, .17), grip2=((0, -.27, 0), (0, 1, 0), (0, 0, 1)), bones={"w_ammo": (W, tuple(c + (0, 0, .02)))}, r=.017)
def halo(g):
    s = Skin(); wh, mt, dk = "#e4ebe6", "#54b89a", "#2b3438"
    s.tube([(0, y, 0) for y in np.linspace(-.075, .075, 9)], [.016 + .0025 * (i % 2) for i in range(9)], dk, SUIT, W, 10)
    for sy in (-1, 1): s.plate([(-.02, sy * .07), (.02, sy * .07), (.035, sy * .115), (0, sy * .15), (-.035, sy * .115)], .034, mt, PLATE, W, MZ, bevel=.006)
    M = MZ; s.torus(.165, .0145, wh, PLATE, W, M, (0, 0, 0), 44, 8, 1.3); b = "w_spin"; s.torus(.21, .009, (1, 1, 1), GLOW, b, M, (0, 0, 0), 48, 8)
    for k in range(8):
        a = k * math.pi / 4; R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); s.plate([(.196, -.055), (.222, -.06), (.275, .035), (.222, .02), (.196, .035)], .016, wh, METAL, b, M @ R, bevel=.007, edge="#ffffff"); s.block((.014, .05, .02), mt, PLATE, b, M @ R, M @ R @ np.array((.2, -.01, 0)))
    return s, dict(base=(0, 0, .15), tip=(0, 0, .28), muzzle=(0, 0, .3), grip2=((0, 0, 0), (0, 1, 0), (0, 0, 1)), bones={b: (W, (0, 0, 0))}, r=.018)
from roster import WEAPONS
MAKE = [sword, flail, crossbow, launcher, bell, halo] + WEAPONS
