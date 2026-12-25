"""街區其餘 17 位：沿用特戰英灝的底模、骨架、動作與材質，配色與頭盔／武器／體型取自右鋭特攻的首領設定。
執行：MPFB_DATA=… YH_RAW=<輸出目錄> python3 street_roster.py [id…]"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import agents as A, motion as MO, roster as R, make_agents as MA, street_weapons as SW
from make_agents import Rig, Clip, armature, textures, socket, bake, tp_pose, chain_sim, DUR, FPS
G = (1, 1, 1)
# look＝軀幹甲胄基準（6 重甲、7 輕甲、8 中甲、9 細甲、10 長袍、11 騎士、12 林裝）；mo＝動作組（特戰英灝特務編號）
C_ = lambda id, name, main, accent, suit, trim, glow, look, mo, weapon, head, muscle=.6, weight=0., tall=1.82, sex="male", cape=False, left=None: dict(id=id, name=name, main=main, accent=accent, suit=suit, trim=trim, glow=glow, look=look, mo=mo, weapon=weapon, head=head, muscle=muscle, weight=weight, tall=tall, sex=sex, cape=cape, left=left)
P = R.prof
WIDE, SLIM, MID, TALL = P(1.16, 1.1, 1.08, 1.08, .95), P(1., 1.02, 1.05, 1.1, .66), P(1.05, 1.04, 1.06, 1.08, .75), P(1.02, 1., 1.02, 1.16, .7)
CAST = [
    C_("guancheng", "貫成", "#8a6a48", "#4a3a2c", "#33271d", "#d0a060", "#ffa53a", 6, 11, SW.ram, WIDE, 1., .55, 1.97),
    C_("junqin", "峻欽", "#7a8474", "#3f473e", "#2b302a", "#c0c8a8", "#cfe86a", 6, 10, SW.tower, WIDE, 1., .4, 1.93),
    C_("jinghua", "勁樺", "#8c5636", "#4a2e1c", "#33241a", "#d09a68", "#ff8c30", 6, 6, SW.axe, MID, 1., .8, 2.04),
    C_("zisong", "茈菘", "#6d4484", "#b98ad0", "#2c1c36", "#e6c8f6", "#cf74ff", 10, 9, SW.wisteria, SLIM, .2, -.3, 1.74, "female"),
    C_("honggang", "鴻罡", "#a8662c", "#5c3414", "#3a2616", "#ffcf7a", "#ffb030", 8, 6, SW.monkstaff, MID, 1., .15, 1.88),
    C_("zhipu", "緻璞", "#5c8a72", "#bfe0cc", "#2a3e34", "#d8f6e4", "#50f5a8", 12, 6, SW.maul, MID, .85, .35, 1.84),
    C_("changting", "裳婷", "#94335e", "#3e1424", "#2e1620", "#ffa8c8", "#ff4f98", 7, 0, SW.saber, SLIM, .4, -.35, 1.7, "female", True, SW.saber),
    C_("shaoyu", "哨虞", "#7a6038", "#3e3018", "#302818", "#e0c890", "#ffd95a", 12, 10, SW.bow, SLIM, .5, -.2, 1.8, cape=True),
    C_("shaoqi", "哨騎", "#6a6a48", "#3a3828", "#2c2a1e", "#d2c284", "#e8dc50", 11, 10, SW.horn, MID, .8, .1, 1.86, left=SW.saber),
    C_("juncheng", "郡埕", "#8a4468", "#4a2038", "#2e1824", "#e8a8c8", "#ff74b6", 11, 11, SW.spear, SLIM, .65, -.15, 1.83),
    C_("xinfu", "辛符", "#44446a", "#c4c0da", "#20202e", "#a8a8ee", "#7878ff", 10, 10, SW.tome, SLIM, .2, -.4, 1.8),
    C_("chongyi", "崇役", "#8c2836", "#c79a4a", "#341820", "#ffd06a", "#ffc23a", 6, 9, SW.scepter, WIDE, 1., .4, 1.98, cape=True),
    C_("dingyu", "鼎渝", "#2c6c86", "#143c4e", "#16303c", "#8ae0f0", "#46e0ff", 9, 0, SW.saber, SLIM, .55, -.25, 1.8, left=SW.saber),
    C_("huiling", "彙靈", "#2f5254", "#8a9a94", "#16282a", "#6ad0c0", "#38f0d0", 10, 1, SW.hookchain, SLIM, .3, -.45, 1.88),
    C_("hongyin", "虹胤", "#a03424", "#d8a040", "#3a1610", "#ffb050", "#ff6418", 11, 6, SW.beacon, MID, .9, .2, 1.92, cape=True),
    C_("yinhao", "陰嚎", "#4c4458", "#8a7448", "#241f2e", "#a898c0", "#a06aff", 6, 4, SW.handbell, WIDE, 1., .75, 2.08),
    C_("yingxiang", "鷹橡", "#7a5c34", "#d8cdb0", "#35291a", "#d8b070", "#b4e648", 12, 10, SW.bow, SLIM, .65, -.05, 1.84),
]
def fz(p): return A.FZ_()
def mcape(k, col, edge, x, w, w2, length, y, z, tag, lean=0.):
    S = lambda u, v: np.array((x + lean * v + u * (w + (w2 - w) * v) * .5, y - length * v, z - .03 - .05 * v - .012 * math.cos(u * 4) * v))
    def Wt(u, v): q = min(2.999, v * 3); a = int(q); f = q - a; o = {f"cape_{tag}{a + 1}": 1 - f}; b = f"cape_{tag}{min(3, a + 2)}"; o[b] = o.get(b, 0) + f; return o
    k.patch(lambda u, v: S(-u, 1 - v), -1, 1, 0, 1, 4, 14, .006, col, CLOTH, lambda u, v: Wt(u, 1 - v), edge=edge)
def dress(k, h, i, H, s, q):
    J, cy, ny, nk, front, back, by, pz = (q[x] for x in ("J", "cy", "ny", "nk", "front", "back", "by", "pz")); c = s["id"]; m, a, t, su = s["main"], s["accent"], s["trim"], s["suit"]; hb, sp = "head", "spine_03"; B_ = back(cy + .2); skirt = A.skirt; SIDE = R.SIDE; Z = R.FZ @ np.diag([1, -1, -1.])
    def slit(a0, a1, y, w_, tilt=0., off=.014, col=G, mat=GLOW): [k.patch(lambda u, v, sg=sg: H(sg * (a0 + (a1 - a0) * (u if sg > 0 else 1 - u)), y + tilt * (u if sg > 0 else 1 - u) + (v - .5) * w_), 0, 1, 0, 1, 8, 1, .006, col, mat, hb, off=off) for sg in (-1, 1)]
    def fin(pos, M, pts, th, col=m, e=t, bone=hb, mat=PLATE): k.plate(pts, th, col, mat, bone, M, pos, bevel=.005, edge=e)
    def dark(a1=1.02, y0=.26, y1=.66): k.patch(H, -a1, a1, y0, y1, 14, 5, .004, "#0f0e14", DARK, hb, off=.004)
    def brow(col=t, y=.7, d=.06): k.patch(lambda u, v: H(u, y + d * v), -math.pi, math.pi, 0, 1, 30, 2, .012, col, METAL, hb, off=.004, wrap=True)
    def crest(col=t, w=.13, y0=.6): k.patch(lambda u, v: H(u * w, y0 + (1.02 - y0) * v), -1, 1, 0, .97, 3, 9, .02, col, METAL, hb, off=.004)
    def grille(n=6, y0=.12, y1=.38): [k.patch(lambda u, v, x=x: H(x + .035 * u, y0 + (y1 - y0) * v), -1, 1, 0, 1, 1, 3, .008, "#0e0e10", DARK, hb, off=.018) for x in np.linspace(-.5, .5, n)]
    def horns(pts, r, col="#e6dcc4", u=1.45, y=.78):
        for sg in (-1, 1): o = H(sg * u, y); k.tube([o + np.array((sg * x, yy, z)) for x, yy, z in pts], [r * (1 - j / len(pts)) + .003 for j in range(len(pts))], col, METAL, hb, 10); k.lathe([(r * 1.5, -.01), (r * 1.6, .01), (r * 1.1, .024)], a, METAL, hb, 14, rot((0, 0, 1), -90 * sg), o)
    def hood(col, edge, th=.022):
        k.patch(lambda u, v: H(u, -.02 + 1.12 * v) * np.array((1, 1, 1)) + np.array((math.sin(u) * .012, .012 * v, -.012 - .05 * max(0, v - .7))), .95, math.tau - .95, 0, .93, 26, 9, th, col, CLOTH, hb, off=.016, edge=edge); k.patch(lambda u, v: H(u, .84 + .2 * v) + np.array((0, .02, .03 * (1 - v) * math.cos(u))), -.98, .98, 0, .85, 14, 4, th, col, CLOTH, hb, off=.016, edge=edge)
        k.patch(lambda u, v: np.array((math.sin(u) * (.1 + .15 * v), ny + .045 - .12 * v, nk[2] - .012 + math.cos(u) * (.1 + .1 * v))), -math.pi, math.pi, 1, 0, 28, 4, .01, col, CLOTH, sp, wrap=True, edge=edge)
    def collar(col, edge, h_=.1): k.patch(lambda u, v: np.array((.19 * math.sin(u), ny + h_ * v, nk[2] + .01 - .16 * math.cos(u))), 1.9, -1.9, 0, 1, 18, 3, .014, col, PLATE, sp, edge=edge)
    def fur(cols, n=74, seed=4, l=.1, low=.08):
        g = np.random.default_rng(seed)
        for _ in range(n): u = g.uniform(0, math.tau); v = g.uniform(0, 1); d = np.array((math.sin(u), 0, math.cos(u))); o = np.array((0, ny + .03 - low * v, nk[2] - .01)) + d * (.1 + .11 * v) * (1.25, 0, .9); k.lathe([(.022, 0), (.016, l * .4), (0, l)], cols[int(g.integers(len(cols)))], CLOTH, sp, 4, frame(unit(d + (0, -.75, 0) + g.normal(0, .22, 3)), (0, 1, .1)), o)
    def feathers(cols, rows=3, n=13):
        for r_ in range(rows):
            for j in range(n): u = -2. + 4. * j / (n - 1) + (.15 if r_ % 2 else 0); r = .13 + .045 * r_; d = np.array((math.sin(u + math.pi), 0, math.cos(u + math.pi))); o = np.array((0, ny + .015 - .055 * r_, nk[2])) + d * (r, 0, r * .85); k.plate([(-.03, .02), (.03, .02), (.034, -.07), (0, -.15), (-.034, -.07)], .006, cols[(r_ + j) % len(cols)], CLOTH, sp, frame((0, 1, 0) - d * .55, d), o, bevel=.004, edge=t)
    def quiver(tip=GLOW):
        M = rot((0, 0, 1), 24); k.lathe([(.055, 0), (.065, .03), (.06, .34), (.068, .36)], a, PLATE, sp, 14, M, (.06, cy + .02, B_ - .08), False)
        for x, z in ((-.024, 0), (.024, .012), (0, -.026), (0, .022)): o = np.array((.06, cy + .02, B_ - .08)); k.tube([o + M @ np.array((x, .1, z)), o + M @ np.array((x, .5, z))], .006, "#6e4a2c", PLATE, sp, 6); [k.plate([(0, .4), (.022, .39), (.022, .5), (0, .52)], .004, G if tip == GLOW else t, tip, sp, M @ rot((0, 1, 0), r_), o + M @ np.array((x, 0, z)), bevel=.001) for r_ in (0, 120, 240)]
    def banner(x, tilt, top=.86, w=.24, l=.44, col=m):
        M = rot((0, 0, 1), -tilt) @ rot((1, 0, 0), -10); o = np.array((x, cy + .1, B_ - .1)); sg = 1 if x > 0 else -1; k.tube([o, o + M @ np.array((0, top, 0))], .009, t, METAL, sp, 7); k.lathe([(.014, 0), (.018, .02), (0, .08)], G, GLOW, sp, 6, M, o + M @ np.array((0, top, 0)))
        k.patch(lambda u, v: o + M @ np.array((sg * w * (u if sg > 0 else 1 - u), top - .03 - l * (1 - v) - .05 * (u if sg > 0 else 1 - u) * (1 - v) * 0 + .03 * math.sin(6 * (u if sg > 0 else 1 - u)) * .3, -.012 + .025 * math.sin(5 * (u if sg > 0 else 1 - u)))), 0, 1, 0, 1, 7, 6, .005, col, CLOTH, sp, edge=t); k.plate([(-.03, 0), (0, .05), (.03, 0), (0, -.05)], .016, G, GLOW, sp, M, o + M @ np.array((sg * w * .5, top - .03 - l * .5, 0)), bevel=.003)
    def ring(R_, y, col=t, g=True, n=8, spikes=.1):
        o = np.array((0, y, B_ - .1)); k.torus(R_, .013, col, METAL, sp, None, o, 48, 8); (k.torus(R_ * .86, .006, G, GLOW, sp, None, o, 48, 6) if g else None); k.tube([(0, y - .1, B_), (0, y - R_ + .02, B_ - .1)], .014, col, METAL, sp)
        for j in range(n if spikes else 0): b = j * math.tau / n + math.tau / n / 2; d = np.array((math.cos(b), math.sin(b), 0)); k.plate([(-.02, 0), (.02, 0), (.013, spikes * .6), (0, spikes), (-.013, spikes * .6)], .014, col, METAL, sp, frame(d, (0, 0, 1)), o + d * R_, bevel=.004, edge=a)
        return o
    def beads(r=.026, n=15, col="#5a2c18"):
        for j in range(n): u = j * math.tau / n; k.lathe([(0, -r), (r * .8, -r * .55), (r, 0), (r * .8, r * .55), (0, r)], G if j == 0 else col, GLOW if j == 0 else PLATE, sp, 10, None, np.array((.165 * math.sin(u), ny - .02 - .1 * max(0, math.cos(u)), nk[2] + .015 + (.17 if math.cos(u) > 0 else .13) * math.cos(u))))
    def stole(col, w=.055, l=.6): k.patch(lambda u, v: np.array((w * u * (1 + .25 * v), by - .03 - l * v, pz[1] + .045 + .12 * v ** .8)), 1, -1, 0, 1, 2, 10, .006, col, CLOTH, lambda u, v: {"pelvis": 1 - .7 * v, "thigh_l": .35 * v, "thigh_r": .35 * v}, edge=t)
    TASSET = [(-.95, -.35), (.35, .95), (1.25, 1.95), (-1.95, -1.25), (2.35, 3.9)]; OPEN = [(.3, 1.4), (1.5, 3.05), (-1.4, -.3), (-3.05, -1.5)]; ROBE = [(.14, math.pi), (-math.pi, -.14)]
    if s["cape"]: [mcape(k, a if c != "chongyi" else m, t, sg * (.085 if c != "changting" else .06), .15 if c != "changting" else .07, .22 if c != "changting" else .09, .86, ny - .03, back(ny - .08) - .035, "a" if sg > 0 else "b", sg * .06) for sg in (-1, 1)]
    if c == "guancheng":   # 破陣重騎：全罩鐵盔＋馬鬃脊，背負備用撞槌
        k.patch(H, -1.15, 1.15, .02, .66, 16, 7, .014, m, PLATE, hb, off=.004, edge=t); slit(.1, .74, .55, .06, .0, .02); grille(); crest(t, .14, .56); collar(m, t)
        for j in range(7): u = j / 6; fin(H(0, .97) + (0, .02 - .035 * u * u, .05 - .2 * u), R.MZ, [(-.03, -.03), (.03, -.03), (.02, .07), (-.05, .1)], .022, "#3a2a20", a, mat=CLOTH)
        k.block((.36, .3, .12), a, PLATE, sp, None, (0, cy + .18, B_ - .06), .14); M = rot((0, 0, 1), 58); o = np.array((0, cy + .24, B_ - .17)); k.tube([o + M @ np.array((0, y, 0)) for y in np.linspace(-.34, .34, 6)], .055, "#6e4a2c", PLATE, sp, 12); [k.torus(.058, .01, t, METAL, sp, M @ R.FZ, o + M @ np.array((0, y, 0)), 20, 6) for y in (-.22, 0, .22)]; k.lathe([(.06, 0), (.08, .02), (.05, .12), (0, .2)], "#7f8896", METAL, sp, 14, M, o + M @ np.array((0, .33, 0))); skirt(k, h, .4, TASSET, m, PLATE, .015, t, .07)
    if c == "junqin":      # 斷崖守將：方頂塔盔、高護頸、岩板背甲
        k.patch(H, -1.2, 1.2, 0, .5, 16, 6, .016, m, PLATE, hb, off=.004, edge=t); k.patch(lambda u, v: H(u, .54 + .06 * v), -1., 1., 0, 1, 14, 1, .006, G, GLOW, hb, off=.01); brow(t, .66, .08); crest(a, .3, .72); k.patch(lambda u, v: H(u * .1, .04 + .46 * v), -1, 1, 0, 1, 2, 5, .012, t, METAL, hb, off=.02); collar(a, t, .15)
        for j, (x, y, w, l, r_) in enumerate(((-.12, .12, .2, .3, 6), (.13, .16, .2, .36, -8), (0, .3, .22, .3, 2))): k.block((w, l, .07), [a, m, "#6b7266"][j], PLATE, sp, rot((0, 0, 1), r_), (x, cy + y, B_ - .06 - .03 * j), .16); k.block((w * .6, .012, .01), G, GLOW, sp, rot((0, 0, 1), r_), (x, cy + y - .04, B_ - .1 - .03 * j))
        skirt(k, h, .46, TASSET, a, PLATE, .016, t, .06)
    if c == "jinghua":     # 負山巨斧：熊首盔、獸毛領、背負山岩
        k.patch(lambda u, v: H(u, .02 + .42 * v) + np.array((0, .01 * v, .07 * max(0, math.cos(u * 1.5)) ** 2)), -1., 1., 0, 1, 16, 6, .014, a, PLATE, hb, off=.004, edge=t); slit(.16, .6, .58, .065, .02, .012); crest(a, .24, .66)
        for sg in (-1, 1): o = H(sg * .95, .9); k.lathe([(.05, 0), (.055, .02), (.04, .05), (0, .062)], a, PLATE, hb, 14, frame(unit((sg * .8, .9, .1)), (0, 0, 1)), o); [k.lathe([(.011, 0), (0, -.06 if j == 0 else -.04)], "#f0e8d6", METAL, hb, 6, None, H(sg * (.16 + .2 * j), .08) + (0, 0, .055 - .02 * j)) for j in range(2)]
        fur(["#4a2e1c", "#7a5236", "#a57a52"], 100, 6, .13, .12); g = np.random.default_rng(8)
        import bmesh as bmm
        for (x, y, z, r) in ((-.13, .22, -.12, .16), (.13, .26, -.12, .18), (0, .44, -.12, .15), (.02, .1, -.13, .14)):
            bm = bmm.new(); bmm.ops.create_icosphere(bm, subdivisions=2, radius=1); v = np.array([tuple(p.co) for p in bm.verts]); f = [[p.index for p in e.verts] for e in bm.faces]; bm.free(); v *= (1 + g.uniform(-.14, .1, (len(v), 1))) * r * np.array((1, .9, .72)); k.add(v + (x, cy + y, B_ + z), f, [tuple(min(1, e * g.uniform(.7, 1.15)) for e in srgb("#8b8378")) for _ in f], PLATE, sp)
        [k.block((.012, .16, .012), G, GLOW, sp, rot((0, 0, 1), z), (x, cy + y, B_ - .24)) for x, y, z in ((-.12, .24, 30), (.12, .3, -24), (0, .12, 70))]; skirt(k, h, .4, [(-.55, .55), (.9, 2.1), (-2.1, -.9), (2.3, 3.98)], a, CLOTH, .012, t, .1)
    if c == "zisong":      # 紫藤咒醫：兜帽、花環、垂藤
        dark(); slit(.13, .56, .5, .05, .03, .012); hood(m, t); o = ring(.25, cy + .4, "#6a4a3a", False, 8, 0)
        for j in range(10): b = j * math.tau / 10; d = np.array((math.cos(b), math.sin(b), 0)); [k.plate([(-.014, 0), (.014, 0), (.024, .045), (0, .075), (-.024, .045)], .008, [m, a, t][e], CLOTH, sp, frame(unit(d + np.array((-d[1], d[0], 0)) * (e - 1) * .9), (0, 0, 1)), o + d * .25 - (0, 0, .012), bevel=.003, edge=t) for e in range(3)]; k.lathe([(0, -.012), (.013, 0), (0, .012)], G, GLOW, sp, 6, None, o + d * .27 - (0, 0, .03))
        for x in (-.2, -.1, .1, .2):
            for j in range(6): r = .024 * (1 - j / 8); k.lathe([(0, -r), (r, 0), (0, r)], G if j % 3 == 1 else [a, t][j % 2], GLOW if j % 3 == 1 else CLOTH, sp, 5, None, o + np.array((x, -math.sqrt(.0625 - x * x) - .03 - .036 * j, -.01)))
        skirt(k, h, .84, ROBE, m, CLOTH, .007, t, .14); stole(a, .06, .62)
    if c == "honggang":    # 天罡拳宗：光頭鐵面、佛珠、北斗背盤、巨拳甲
        k.patch(H, -1.1, 1.1, .0, .46, 16, 6, .013, a, PLATE, hb, off=.004, edge=t); slit(.12, .62, .58, .05, .07, .01); k.plate([(.028 * math.cos(u), .028 * math.sin(u)) for u in np.linspace(0, math.tau, 12, False)], .012, G, GLOW, hb, None, H(0, .8) + (0, 0, .01), bevel=.003); grille(4, .1, .3); beads()
        o = ring(.27, cy + .3, t, False, 0, 0); k.lathe([(.25, -.008), (.255, 0), (.25, .008), (0, .01)], "#2a1c12", METAL, sp, 40, Z, o); S = [(-.17, .13), (-.09, .15), (-.02, .1), (.05, .06), (.04, -.04), (.14, -.08), (.18, .02)]; pts = [o + np.array((x, y, -.018)) for x, y in S]; [k.tube([p_, q_], .004, G, GLOW, sp, 5) for p_, q_ in list(zip(pts, pts[1:])) + [(pts[6], pts[3])]]; [k.lathe([(0, -.018), (.018, 0), (0, .018)], G, GLOW, sp, 8, None, p_) for p_ in pts]
        for n_ in "lr": d_, e_ = h.head["lowerarm_" + n_], h.tail["lowerarm_" + n_]; ax = unit(e_ - d_); M = frame(ax, (0, 0, 1)); k.lathe([(.055, .1), (.085, .12), (.092, .2), (.078, .24)], m, PLATE, "lowerarm_" + n_, 12, M, d_, False); k.torus(.09, .009, t, METAL, "lowerarm_" + n_, M @ R.FZ, d_ + ax * .2, 24, 6)
        skirt(k, h, .5, [(-.42, .42), (.6, 1.5), (-1.5, -.6), (1.7, 2.9), (-2.9, -1.7)], m, CLOTH, .008, t, .09)
    if c == "zhipu":       # 玉璞匠師：匠笠、玉面、背負玉璧與鑿具
        k.patch(H, -1.05, 1.05, .04, .74, 16, 8, .01, "#d6ead9", PLATE, hb, off=.003, edge=t); slit(.16, .6, .5, .045, .02, .016); hy = H(0, .84)[1]; cz = H.c - .005; k.patch(lambda u, v: np.array((math.sin(u) * (.05 + .19 * v), hy + .1 * (1 - v) ** 1.6, cz + math.cos(u) * (.05 + .2 * v))), -math.pi, math.pi, 1, 0, 32, 6, .012, a if False else m, PLATE, hb, wrap=True, edge=t); k.lathe([(.055, 0), (.05, .035), (.0, .05)], t, PLATE, hb, 14, None, (0, hy + .09, cz)); k.torus(.19, .004, G, GLOW, hb, A.FZ_(), (0, hy + .004, cz), 40, 6)
        o = np.array((0, cy + .24, B_ - .08)); k.lathe([(.075, -.014), (.2, -.014), (.215, 0), (.2, .014), (.075, .014), (.06, 0)], "#9fd2b4", PLATE, sp, 36, Z, o, False); k.torus(.068, .008, G, GLOW, sp, None, o - (0, 0, .012), 26, 6); k.torus(.2, .008, t, METAL, sp, None, o - (0, 0, .01), 40, 6); [k.block((.03, .008, .006), G, GLOW, sp, rot((0, 0, 1), j * 45), o + np.array((.14 * math.cos(j * math.pi / 4), .14 * math.sin(j * math.pi / 4), -.018))) for j in range(8)]
        for x in (-.09, -.04, .04, .09): k.block((.018, .16, .018), "#6e4a2c", PLATE, "pelvis", rot((0, 0, 1), x * 60), (x, by - .04, pz[0] - .05)); k.plate([(-.012, -.08), (.012, -.08), (.016, -.16), (-.016, -.16)], .012, "#dff5e8", METAL, "pelvis", rot((0, 0, 1), x * 60), (x, by - .04, pz[0] - .05), bevel=.003)
        skirt(k, h, .5, [(-.5, .5)], "#6b4a30", CLOTH, .01, t, .06); skirt(k, h, .42, OPEN, m, CLOTH, .008, t, .11)
    if c == "changting":   # 綾羅刺客：薄紗兜帽、面罩、雙飄帶
        dark(1., .36, .66); slit(.14, .72, .52, .045, .07, .012); k.patch(H, -1.1, 1.1, .02, .36, 14, 5, .008, a, CLOTH, hb, off=.006, edge=t); hood(m, t, .012); k.plate([(0, .06), (.02, .015), (.055, 0), (.02, -.015), (0, -.05), (-.02, -.015), (-.055, 0), (-.02, .015)], .012, t, METAL, hb, None, H(0, .8) + (0, 0, .045), bevel=.003)
        for sg in (-1, 1): k.tube([np.array((sg * (.08 + .22 * math.sin(u * 2.2)), cy + .3 - .1 * u + .22 * math.sin(u * 3), B_ - .06 - .1 * u)) for u in np.linspace(0, 1, 12)], [.012 + .02 * math.sin(u * 3.1) for u in np.linspace(0, 1, 12)], t, CLOTH, sp, 6)
        skirt(k, h, .3, [(-.35, .35)], a, CLOTH, .007, t, .08); skirt(k, h, .6, [(1., 2.1), (-2.1, -1.)], m, CLOTH, .006, t, .16)
    if c in ("shaoyu", "juncheng", "shaoqi"):   # 羽翎盔三人：長翎、斥候護面、軍旗
        k.patch(H, -1.08, 1.08, .02, .44, 16, 6, .012, m, PLATE, hb, off=.004, edge=t); slit(.12, .74, .53, .055, .03 if c != "shaoqi" else 0, .01); brow(a, .66, .07); dark(1.0, .45, .62); n = {"shaoyu": 4, "juncheng": 7, "shaoqi": 5}[c]
        for j in range(n): u = j / (n - 1); fin(H(0, .98) + (0, .0 - .03 * u, .03 - .1 * u), R.MZ, [(-.012, -.02), (.02, -.02), (.05 + .12 * u, .16 + .05 * (1 - u)), (.12 + .16 * u, .3 - .14 * u), (.03 + .06 * u, .2 - .05 * u)] if c != "juncheng" else [(-.02, -.02), (.02, -.02), (.03 + .06 * u, .13), (.02 + .13 * u, .27 - .1 * u), (-.012 + .02 * u, .15)], .014, [m, t, a][j % 3] if c != "juncheng" else [t, m][j % 2], t, mat=CLOTH)
        if c == "shaoyu": quiver(); banner(-.13, -14, .8, .2, .34, a); skirt(k, h, .4, OPEN, m, CLOTH, .008, t, .1)
        if c == "shaoqi": collar(m, t, .08); banner(.13, 14, .92, .26, .4, m); banner(-.13, -14, .92, .26, .4, a); skirt(k, h, .42, TASSET, m, PLATE, .013, t, .07)
        if c == "juncheng":
            for j in range(5): b = math.radians(-44 + 22 * j); d = np.array((math.sin(b), math.cos(b), 0)); o = np.array((0, cy + .06, B_ - .07 - .008 * j)); k.tube([o - d * .1, o + d * .66], .009, "#2c1a24", PLATE, sp, 7); k.plate([(-.012, .64), (.012, .64), (.032, .72), (0, .88), (-.032, .72)], .014, "#c9ced8", METAL, sp, frame(d, (0, 0, 1)), o, bevel=.008, edge=t); k.plate([(-.004, .67), (.004, .67), (0, .82)], .02, G, GLOW, sp, frame(d, (0, 0, 1)), o, bevel=.001)
            k.lathe([(.07, -.02), (.085, 0), (.07, .02)], t, METAL, sp, 20, Z, (0, cy + .08, B_ - .09)); skirt(k, h, .5, [(-.42, .42), (.55, 1.5), (-1.5, -.55), (1.65, 2.9), (-2.9, -1.65)], m, PLATE, .012, t, .08)
    if c == "xinfu":       # 墨符祭司：深兜帽、垂符、交叉卷軸
        dark(); slit(.13, .5, .5, .05, .02, .012); hood(m, t); k.patch(lambda u, v: H(u * .26, .42) + np.array((0, -.2 * v, .03 + .03 * v)), 1, -1, 0, 1, 2, 5, .003, "#f0e8d2", CLOTH, hb, edge=t); [k.block(z, G, GLOW, hb, rot((1, 0, 0), -9), H(0, .42) + np.array((x, y, .046 - y * .15))) for x, y, z in ((0, -.05, (.05, .008, .003)), (0, -.09, (.034, .008, .003)), (0, -.13, (.05, .008, .003)), (0, -.09, (.008, .1, .003)))]
        for sg in (-1, 1): M = rot((0, 0, 1), sg * 42); o = np.array((0, cy + .22, B_ - .06 - .045 * (sg > 0))); k.lathe([(.042, -.24), (.042, .24)], "#ddd6c2", CLOTH, sp, 14, M, o); [k.lathe([(.03, e * .24), (.05, e * .25), (.05, e * .28), (.016, e * .29), (.016, e * .33), (0, e * .34)][::e], t, METAL, sp, 14, M, o) for e in (-1, 1)]; k.torus(.044, .007, G, GLOW, sp, M @ R.FZ, o, 20, 6)
        for j in range(6): u = -1.1 + 2.2 * j / 5; k.plate([(-.03, 0), (.03, 0), (.03, -.2), (0, -.215), (-.03, -.2)], .004, "#e8dfc6", CLOTH, "pelvis", rot((0, 1, 0), math.degrees(u)) @ rot((1, 0, 0), -10), (math.sin(u) * .2, by - .05, .02 + math.cos(u) * .17), bevel=.002, edge=t); k.block((.008, .12, .004), G, GLOW, "pelvis", rot((0, 1, 0), math.degrees(u)) @ rot((1, 0, 0), -10), (math.sin(u) * .207, by - .15, .02 + math.cos(u) * .195))
        skirt(k, h, .86, ROBE, m, CLOTH, .007, t, .12); stole("#e8dfc6", .05, .6)
    if c == "chongyi":     # 霸陣統帥：王冠重盔、雙帥旗、大氅
        k.patch(H, -1.15, 1.15, .02, .5, 16, 7, .014, m, PLATE, hb, off=.004, edge=t); dark(1.05, .5, .68); slit(.12, .74, .58, .06, .06, .012); grille(5); brow(t, .74, .1); collar(m, t, .13)
        for j in range(9): b = (j - 4) * .5; o = H(b, .84); l = .15 - .014 * abs(j - 4); k.plate([(-.026, 0), (.026, 0), (.012, l * .55), (0, l), (-.012, l * .55)], .014, t, METAL, hb, frame(unit((math.sin(b) * .35, 1, math.cos(b) * .35)), (math.sin(b), 0, math.cos(b))), o, bevel=.004, edge="#fff3c8"); (k.lathe([(0, -.013), (.013, 0), (0, .013)], G, GLOW, hb, 6, None, H(b, .79) + np.array((math.sin(b), 0, math.cos(b))) * .02) if j % 2 == 0 else None)
        banner(.16, 13, 1.06, .32, .52, m); banner(-.16, -13, 1.06, .32, .52, m); fur(["#f0e6d2", "#cbbfa8", "#8a7e6c"], 60, 3, .08, .06); skirt(k, h, .44, TASSET, m, PLATE, .015, t, .07)
    if c == "dingyu":      # 急流劍豪：束髮、額帶、半面甲、流水肩巾
        k.patch(H, -1.1, 1.1, .02, .42, 16, 6, .011, a, PLATE, hb, off=.004, edge=t); dark(1.0, .42, .62); slit(.13, .68, .52, .05, .04, .01); k.patch(H, .75, math.tau - .75, .3, 1.02, 22, 7, .014, "#16141c", CLOTH, hb, off=.006); k.patch(lambda u, v: H(u, .82 + .2 * v), -.8, .8, 0, .9, 12, 3, .014, "#16141c", CLOTH, hb, off=.006); brow(m, .68, .07)
        o = np.array((0, H(0, 1.)[1] + .015, H.c - .04)); k.lathe([(.03, -.02), (.034, 0), (.034, .02), (.05, .05), (.046, .09), (0, .11)], "#16141c", CLOTH, hb, 14, None, o); k.torus(.036, .008, G, GLOW, hb, A.FZ_(), o + (0, .012, 0), 20, 6); [k.tube([H(math.pi, .7) + np.array((sg * (.01 + .05 * u), .0 - .22 * u, -.02 - .1 * math.sin(u * 2.4))) for u in np.linspace(0, 1, 8)], [.012 * (1 - .6 * u) + .004 for u in np.linspace(0, 1, 8)], m, CLOTH, hb, 6) for sg in (-1, 1)]
        for j in range(3): k.patch(lambda u, v, j=j: np.array((math.sin(u) * (.1 + .05 * j + .05 * v), ny + .04 - .05 * j - .05 * v + .012 * math.sin(u * 5 + j), nk[2] - .01 + math.cos(u) * (.1 + .035 * j + .035 * v))), -math.pi, math.pi, 1, 0, 34, 2, .007, [m, t, a][j], CLOTH, sp, wrap=True, edge=t)
        for sg in (-1, 1): M = rot((0, 0, 1), sg * 38); o = np.array((0, cy + .16, B_ - .05 - .03 * (sg > 0))); k.block((.04, .52, .022), "#1b2a34", PLATE, sp, M, o); [k.torus(.026, .006, t, METAL, sp, M @ R.FZ, o + M @ np.array((0, y, 0)), 14, 5) for y in (-.18, .2)]
        skirt(k, h, .72, [(.18, 1.5), (1.6, 3.1), (-1.5, -.18), (-3.1, -1.6)], m, CLOTH, .007, t, .14)
    if c == "huiling":     # 冥渡鎖手：骷髏面、破兜帽、纏身鎖鏈、引魂燈
        bone = "#d9d2c0"; k.patch(H, -1., 1., .16, .84, 16, 8, .01, bone, PLATE, hb, off=.003); [k.patch(lambda u, v, sg=sg: H(sg * .36 + .2 * math.cos(u) * v, .52 + .1 * math.sin(u) * v), math.tau, 0, .001, 1, 14, 2, .004, "#0c0b10", DARK, hb, off=.014, wrap=True) for sg in (-1, 1)]; [k.patch(lambda u, v, sg=sg: H(sg * .36 + .08 * math.cos(u) * v, .52 + .042 * math.sin(u) * v), math.tau, 0, .001, 1, 10, 1, .005, G, GLOW, hb, off=.019, wrap=True) for sg in (-1, 1)]; k.patch(H, -.62, .62, .04, .2, 10, 3, .008, bone, PLATE, hb, off=.0); [k.patch(lambda u, v, x=x: H(x + .02 * u, .08 + .16 * v), -1, 1, 0, 1, 1, 2, .006, "#0c0b10", DARK, hb, off=.012) for x in np.linspace(-.45, .45, 6)]
        hood(m, t)
        for j in range(26): u = j / 25; b = u * math.tau * 1.0 + .6; d = np.array((math.sin(b) * .235, 0, .02 + math.cos(b) * .2)); k.torus(.024, .008, "#8d9a98", METAL, sp, frame((0, 1, .2) if j % 2 else (0, .2, 1), (math.cos(b), 0, -math.sin(b))), np.array((0, cy + .02 + .2 * abs(math.sin(b / 2 + .4)), 0)) + d, 12, 6)
        o = np.array((-.2, by - .16, .1)); k.lathe([(.03, -.05), (.036, -.03), (.036, .04), (.02, .06), (0, .08)], a, METAL, "pelvis", 8, None, o, False); k.lathe([(0, -.03), (.022, 0), (0, .035)], G, GLOW, "pelvis", 8, None, o)
        for j in range(9): b = -2.9 + 5.8 * j / 8; skirt(k, h, .62 + .2 * ((j * 7) % 5) / 5, [(b - .3, b + .3)], m if j % 2 else su, CLOTH, .006, t if j % 2 else m, .13)
    if c == "hongyin":     # 烽火將軍：焰冠、金面、背後火輪、赤氅
        k.patch(H, -1.12, 1.12, .02, .5, 16, 7, .013, a, METAL, hb, off=.004, edge=t); dark(1.02, .48, .66); slit(.12, .72, .57, .06, .06, .012); grille(5); brow(t, .7, .08)
        for j in range(7): b = (j - 3) * .42; o = H(b, .84); l = .24 - .035 * abs(j - 3); d = unit((math.sin(b) * .5, 1, math.cos(b) * .1 - .1)); k.plate([(-.026, 0), (.026, 0), (.034, l * .35), (.006, l * .62), (.014, l), (-.02, l * .66), (-.034, l * .3)], .012, G if j % 2 else t, GLOW if j % 2 else METAL, hb, frame(d, (math.sin(b), 0, math.cos(b))), o, bevel=.004, edge=t)
        o = ring(.24, cy + .3, t, True, 0, 0); [k.plate([(-.03, 0), (.03, 0), (.035, .06), (.0, .1), (.02, .17), (-.03, .1), (-.036, .05)], .01, G if j % 2 else m, GLOW if j % 2 else METAL, sp, frame((math.cos(j * math.pi / 5), math.sin(j * math.pi / 5), 0), (0, 0, 1)), o + np.array((math.cos(j * math.pi / 5), math.sin(j * math.pi / 5), 0)) * .245, bevel=.004, edge=t) for j in range(10)]; collar(m, t, .1); skirt(k, h, .46, TASSET, m, PLATE, .014, t, .08); stole(m, .065, .5)
    if c == "yinhao":      # 喪鐘巨人：骷髏巨盔、鐘形背負、鎖鏈
        bone = "#cfc8ba"; k.patch(H, -1.05, 1.05, .2, .88, 16, 8, .014, bone, PLATE, hb, off=.003, edge=a); [k.patch(lambda u, v, sg=sg: H(sg * .38 + .22 * math.cos(u) * v, .54 + .11 * math.sin(u) * v), math.tau, 0, .001, 1, 14, 2, .004, "#0c0b10", DARK, hb, off=.018, wrap=True) for sg in (-1, 1)]; [k.patch(lambda u, v, sg=sg: H(sg * .38 + .09 * math.cos(u) * v, .54 + .046 * math.sin(u) * v), math.tau, 0, .001, 1, 10, 1, .005, G, GLOW, hb, off=.023, wrap=True) for sg in (-1, 1)]; k.patch(H, -.75, .75, .0, .24, 12, 4, .012, bone, PLATE, hb, off=.004); [k.patch(lambda u, v, x=x: H(x + .02 * u, .06 + .2 * v), -1, 1, 0, 1, 1, 2, .008, "#0c0b10", DARK, hb, off=.018) for x in np.linspace(-.55, .55, 7)]
        horns([(0, 0, 0), (.06, -.01, .02), (.11, .02, .06), (.13, .08, .1), (.11, .14, .12)], .034, "#8a7448", 1.5, .72); collar(m, t, .1)
        o = np.array((0, cy + .5, B_ - .22)); k.lathe([(.0, 0), (.09, -.01), (.14, -.07), (.17, -.2), (.19, -.36), (.25, -.46), (.25, -.5), (.22, -.5), (.16, -.34), (0, -.3)], a, METAL, sp, 26, None, o, False); [k.torus(r, .012, "#c8ac68", METAL, sp, R.FZ, o + (0, y, 0), 34, 6) for y, r in ((-.09, .15), (-.3, .185))]; k.torus(.24, .011, G, GLOW, sp, R.FZ, o + (0, -.5, 0), 34, 6); k.torus(.04, .014, a, METAL, sp, None, o + (0, .04, 0), 18, 6); k.lathe([(0, -.62), (.045, -.58), (.045, -.54), (.015, -.5), (.015, -.36)], "#3a3440", METAL, sp, 12, None, o); [k.block((.014, .12, .012), G, GLOW, sp, frame((0, 1, 0), (math.sin(b), 0, math.cos(b))), o + np.array((math.sin(b) * .185, -.2, math.cos(b) * .185))) for b in np.linspace(1.9, 4.4, 5)]
        k.block((.3, .28, .1), su, PLATE, sp, None, (0, cy + .2, B_ - .04)); skirt(k, h, .5, TASSET, m, PLATE, .016, t, .06); skirt(k, h, .7, [(-.32, .32)], su, CLOTH, .008, t, .08)
    if c == "yingxiang":   # 荒野獵長：鷹首盔、羽披、箭袋、捕網
        k.patch(lambda u, v: H(u, .3 + .3 * v) + np.array((0, -.045 * (1 - v) * max(0, math.cos(u * 1.6)), .11 * max(0, math.cos(u * 1.6)) ** 3 * (.35 + .65 * v))), -1., 1., 0, 1, 18, 6, .012, "#e0a83a", PLATE, hb, off=.004, edge=t); slit(.24, .7, .68, .06, .06, .014); k.patch(H, -1.05, 1.05, .0, .3, 14, 4, .008, a, CLOTH, hb, off=.004, edge=t); k.patch(lambda u, v: H(u, .74 + .28 * v), -math.pi, math.pi, 0, .95, 28, 4, .01, m, PLATE, hb, off=.006, wrap=True, edge=a)
        for sg in (-1, 1): [fin(H(sg * (1.1 + .22 * j), .8 - .06 * j), SIDE(sg), [(0, -.022), (.07, -.014), (.24 - .03 * j, .05 + .045 * (1.5 - j)), (.1, .03), (-.01, .022)], .008, [a, m][j % 2], t, mat=CLOTH) for j in range(4)]
        for j in range(5): fin(H(0, .96) + (0, -.01 * j, .04 - .045 * j), R.MZ, [(-.012, -.02), (.02, -.02), (.09, .06), (.15, .1 - .02 * j), (.04, .09)], .012, [a, m][j % 2], t, mat=CLOTH)
        feathers([m, a, "#5a4022"]); quiver(); o = np.array((.2, by - .1, -.02)); [k.torus(.05 + .012 * j, .006, "#b8a888", CLOTH, "pelvis", rot((0, 1, 0), 80), o + (.01 * j, -.008 * j, 0), 18, 5) for j in range(4)]; skirt(k, h, .44, OPEN, m, CLOTH, .008, t, .11)
K, F = MO.K, MO.F; UP = (0, 1, 0); FWD = (0, 0, 1)
# 直接沿用會擋住臉的動作組：換一個較低的待機握姿，其餘關鍵影格照舊
REST = {"xinfu": ((.24, -.46, .42), (.1, .93, .34), (-.05, -.34, .93)), "shaoqi": ((.3, -.44, .36), (.05, .95, .2), (.1, -.2, .97)), "yinhao": ((.34, -.56, .4), (.3, .9, .3), (-.1, -.3, .95))}
def draw_bow():
    """右手持弓、左手扣弦；弓身全程直立"""
    r = lambda x, y, z, t=-.12: ((x, y, z), (t, .99, .05), (0, -.05, 1)); pull = lambda x, y, z: F((x, y, z), (.5, .25, .8), (.1, -.95, .25), .9); e = dict(slide=0, ammo=1, limb=0, spin=0); r0 = r(.14, -.3, .5, -.3); o = {}
    st = lambda: K(0, r0, "W", (6, 0, 0, 0, 0), **e); end = lambda t: K(t, r0, "W", (6, 0, 0, 0, 0), **e)
    o["Idle"] = [st(), K(1.2, r(.142, -.307, .497, -.3), "W", (7, 1, 0, .012, 0)), end(2.4)]
    o["Attack_1"] = [st(), K(.2, r(.05, -.1, .6), pull(-.02, -.1, .3), (22, 1, 0, .03, .12), "out"), K(.36, r(.05, -.08, .62), pull(-.05, -.09, .1), (34, 0, 0, .04, .15), "io"), K(.4, r(.05, -.06, .63, -.05), pull(-.12, -.06, -.02), (37, -2, 0, .04, .15), "in"), K(.54, None, None, None), end(.74)]
    o["Skill_Q"] = [st(), K(.24, r(.1, .1, .5, .1), pull(-.04, .02, .2), (16, -12, 0, 0, 0), "out"), K(.4, r(.08, .14, .52, .1), pull(-.12, .06, .02), (24, -16, 0, 0, .1), "in"), K(.62, None, None, None), end(.95)]
    o["Ult_Cast"] = [st(), K(.3, ((.1, -.34, .46), (-.5, .86, 0), FWD), "W", (0, 16, 0, .16, 0), "out"), K(.66, r(.05, -.04, .62), pull(-.02, -.05, .24), (26, -3, 0, .08, .25), "io"), K(.86, r(.05, -.03, .63), pull(-.07, -.05, .06), (38, -4, 0, .1, .3)), K(.92, r(.05, 0, .64, 0), pull(-.16, 0, -.06), (42, -8, 0, .1, .3), "in"), K(1.35, None, None, None), end(1.75)]
    o["Block"] = [st(), K(.05, ((.08, -.12, .46), (-.8, .6, .1), (0, -.1, 1)), F((-.2, -.06, .44), (.1, .9, .3), (.1, -.35, .95), .2), (8, 5, 0, .1, .05), "out"), K(.45, None, None, None), end(.6)]
    o["Hit"] = [st(), K(.05, r(.17, -.35, .42, -.3), "W", (12, -14, 6, .05, -.1), "out"), end(.28)]
    return o
def shield_wall():
    """右臂巨盾、左拳；盾面始終朝前"""
    r = lambda x, y, z, p=0.: ((x, y, z), (0, 1, -p), (-.08, p, 1)); fist = lambda x, y, z: F((x, y, z), (.3, .35, .9), (.85, -.3, -.2), 1.); e = dict(slide=0, ammo=1, limb=0, spin=0); r0, l0 = r(.17, -.34, .44), fist(-.24, -.3, .32); o = {}
    st = lambda: K(0, r0, l0, (0, 0, 0, .02, 0), **e); end = lambda t: K(t, r0, l0, (0, 0, 0, .02, 0), **e)
    o["Idle"] = [st(), K(1.2, r(.17, -.347, .437), l0, (0, 1, 0, .034, 0)), end(2.4)]
    o["Attack_1"] = [st(), K(.2, r(.24, -.26, .22), fist(-.2, -.24, .4), (-34, 4, 0, .1, 0), "out"), K(.32, r(.02, -.2, .68, .06), fist(-.28, -.34, .16), (24, 14, 0, .12, .5), "in"), K(.44, None, None, None), end(.72)]
    o["Skill_Q"] = [st(), K(.26, r(.08, -.1, .4), fist(-.3, -.1, .3), (0, -8, 0, 0, 0), "out"), K(.4, r(.06, -.42, .5), fist(-.24, -.36, .34), (0, 16, 0, .24, .25), "in"), K(.66, None, None, None), end(.95)]
    o["Ult_Cast"] = [st(), K(.3, r(.1, -.2, .34), fist(-.12, -.2, .4), (0, 12, 0, .18, 0), "out"), K(.72, ((.04, .24, .34), (0, .92, .4), (0, -.4, .92)), F((-.16, .2, .36), (.1, .9, .3), (.7, 0, .7), .5), (0, -18, 0, -.08, 0)), K(.86, ((.04, .27, .32), (0, .9, .45), (0, -.45, .9)), None, (0, -20, 0, -.08, 0)), K(.92, r(.02, -.52, .56, -.1), F((-.16, -.42, .5), (.2, .3, .9), (.8, 0, .5), .6), (0, 34, 0, .3, .55), "in"), K(1.35, None, None, None), end(1.75)]
    o["Block"] = [st(), K(.05, r(.0, -.2, .5), fist(-.2, -.2, .3), (4, 10, 0, .18, .1), "out"), K(.45, None, None, None), end(.6)]
    o["Hit"] = [st(), K(.05, r(.2, -.38, .34, .1), l0, (12, -14, 6, .05, -.1), "out"), end(.28)]
    return o
MOVES = {"shaoyu": draw_bow, "yingxiang": draw_bow, "junqin": shield_wall}
CLIPS = ("Idle", "Run_F", "Attack_1", "Skill_Q", "Ult_Cast", "Hit", "Block", "Death")
def make(s):
    MA.reset(); MA.bpy.context.scene.render.fps = FPS; L, mo = s["look"], s["mo"]; A.SPEC[L] = s; A.HEAD[L] = s["head"]; R.dress = dress; A.PAD[0] = .075 if L in A.BIG else .06; h = A.human(L); wsk, inf = s["weapon"](s); k = Skin(True); extra = []
    ny = h.head["neck_01"][1]; bk = h.fc[np.isin(h.bone, ("spine_03",)) & (h.fn[:, 2] < -.5), 2].min()
    if s["cape"]:
        for tag, x in (("a", .06), ("b", -.06)): extra += [(f"cape_{tag}{j + 1}", "spine_03" if j == 0 else f"cape_{tag}{j}", (x, ny - .01 - .27 * j, bk - .05)) for j in range(3)]
    rig = Rig(h, wsk, inf, False, extra); A.body(k, h, L); k.merge(wsk, rig.W0, rig.w0)
    if s["left"]: k.merge(s["left"](s)[0], rig.gl[0], rig.gl[1], w=lambda q: {"hand_l": 1.})
    arm = armature(rig, "Armature", dict(h.tail)); ob = build(k, "Body", textures(s), arm); at = lambda q: rig.W0 @ np.array(q) + rig.w0; tb = inf.get("tipbone", "weapon")
    socket(arm, "Weapon_Base", "weapon", at(inf["base"])); socket(arm, "Weapon_Tip", tb, at(inf["tip"])); socket(arm, "Muzzle_Socket", tb, at(inf["muzzle"])); socket(arm, "VFX_Chest", "spine_03", (0, h.head["spine_03"][1] + .17, .2)); socket(arm, "VFX_Root", "Root", (0, .02, 0))
    keep = MO.IDLE[mo]
    if s["id"] in REST: MO.IDLE[mo] = (REST[s["id"]], keep[1])
    cl = {n: Clip(rig, q) for n, q in (MOVES[s["id"]]() if s["id"] in MOVES else MO.clips(mo)).items()}; MO.IDLE[mo] = keep
    for n in CLIPS:
        ln = DUR.get(n) or {"Death": 1.2}.get(n) or cl[n].len; nf = max(2, round(ln * FPS)); fr = [tp_pose(rig, mo, n, f / nf * ln, cl.get(n), cl["Idle"]) for f in range(nf + 1)]
        if "w_ball" in rig.pos: chain_sim(rig, fr, 5, n in ("Idle", "Run_F"))
        bake(arm, rig, n, fr)
    print(s["name"], "faces", len(k.f), "bones", len(rig.order))
    MA.export(os.path.join(RAW, s["id"] + ".glb"), export_animation_mode="NLA_TRACKS", export_force_sampling=False, export_frame_range=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_def_bones=False, export_optimize_animation_size=True, export_skins=True, export_morph=False)
if __name__ == "__main__":
    pick = [x for x in sys.argv[1:] if not x.startswith("-")]
    for s in CAST:
        if not pick or s["id"] in pick: make(dict(s))
